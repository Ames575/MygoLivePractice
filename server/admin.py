"""Server administrator sessions and persistent public room definitions."""

import asyncio
import hashlib
import json
import os
import re
import secrets
import tempfile
import time
from collections import deque
from pathlib import Path
from types import MappingProxyType
from unicodedata import category
from urllib.parse import urlsplit

from aiohttp import web


ROOM_CODE = re.compile(r"[a-z0-9]{4,12}")
MAX_FIXED_ROOMS = 32
MAX_ROOM_NAME = 32
_MAX_ROOM_FILE = 32 * 1024
_COOKIE = "__Host-mygo-admin"
_SESSION_AGE = 8 * 60 * 60
_MAX_SESSIONS = 32
_MAX_LOGIN_REQUESTS = 12
_LOGIN_WINDOW = 60
_MAX_LOGIN_BODY = 1024
_NO_STORE = {"Cache-Control": "no-store"}


def _admin_origin(request: web.Request) -> bool:
    origins = request.headers.getall("Origin", [])
    if len(origins) != 1:
        return False
    try:
        origin = urlsplit(origins[0])
        secure = origin.scheme == "https" or (
            origin.scheme == "http" and origin.hostname in {"localhost", "127.0.0.1", "::1"}
        )
        return (
            secure
            and origin.netloc.lower() == request.host.lower()
            and origin.hostname is not None
            and origin.username is None
            and not (origin.path or origin.query or origin.fragment)
        )
    except ValueError:
        return False


class AdminAccess:
    def __init__(
        self,
        key: str | None,
        *,
        cookie_name: str = _COOKIE,
        key_name: str = "MYGO_ADMIN_KEY",
        shared_key: str | None = None,
    ):
        if key and not re.fullmatch(r"[!-~]{32,128}", key):
            raise ValueError(f"{key_name} must contain 32–128 printable ASCII characters without spaces")
        if shared_key is not None and not re.fullmatch(r"[!-~]{32,128}", shared_key):
            raise ValueError("MYGO_SHARED_ADMIN_KEY must contain 32–128 printable ASCII characters without spaces")
        keys = (key, shared_key) if key else ()
        self._key_digests = tuple(hashlib.sha256(value.encode("ascii")).digest() for value in keys if value is not None)
        self._cookie_name = cookie_name
        self._sessions: dict[str, float] = {}
        self._login_attempts: deque[float] = deque()

    @property
    def enabled(self) -> bool:
        return bool(self._key_digests)

    def is_active(self, session: str | None) -> bool:
        return session is not None and self._sessions.get(session, 0) > time.monotonic()

    def session(self, request: web.Request) -> str | None:
        session = request.cookies.get(self._cookie_name)
        return session if self.is_active(session) else None

    def is_admin(self, request: web.Request) -> bool:
        return self.session(request) is not None

    def require_admin(self, request: web.Request) -> None:
        if not self.is_admin(request) or not _admin_origin(request):
            raise web.HTTPForbidden(headers=_NO_STORE)

    def _status(self, authenticated: bool) -> web.Response:
        return web.json_response({"enabled": self.enabled, "authenticated": authenticated}, headers=_NO_STORE)

    async def status(self, request: web.Request) -> web.Response:
        return self._status(self.is_admin(request))

    async def login(self, request: web.Request) -> web.Response:
        if not self.enabled:
            raise web.HTTPNotFound(headers=_NO_STORE)
        if not _admin_origin(request):
            raise web.HTTPForbidden(headers=_NO_STORE)
        if request.content_type != "application/json":
            raise web.HTTPUnsupportedMediaType(headers=_NO_STORE)

        now = time.monotonic()
        while self._login_attempts and now - self._login_attempts[0] >= _LOGIN_WINDOW:
            self._login_attempts.popleft()
        if len(self._login_attempts) >= _MAX_LOGIN_REQUESTS:
            retry_after = max(1, int(_LOGIN_WINDOW - (now - self._login_attempts[0]) + 1))
            raise web.HTTPTooManyRequests(headers={**_NO_STORE, "Retry-After": str(retry_after)})
        self._login_attempts.append(now)

        body = bytearray()
        try:
            async with asyncio.timeout(5):
                async for chunk in request.content.iter_chunked(_MAX_LOGIN_BODY):
                    body.extend(chunk)
                    if len(body) > _MAX_LOGIN_BODY:
                        raise web.HTTPRequestEntityTooLarge(
                            max_size=_MAX_LOGIN_BODY, actual_size=len(body), headers=_NO_STORE,
                        )
        except TimeoutError:
            raise web.HTTPRequestTimeout(headers=_NO_STORE) from None
        try:
            payload = json.loads(body)
        except (ValueError, RecursionError):
            raise web.HTTPBadRequest(headers=_NO_STORE) from None

        key = payload.get("key") if isinstance(payload, dict) else None
        if not isinstance(key, str) or not re.fullmatch(r"[!-~]{32,128}", key):
            raise web.HTTPUnauthorized(headers=_NO_STORE)
        key_digest = hashlib.sha256(key.encode("ascii")).digest()
        matched = False
        for digest in self._key_digests:
            matched |= secrets.compare_digest(key_digest, digest)
        if not matched:
            raise web.HTTPUnauthorized(headers=_NO_STORE)

        now = time.monotonic()
        previous_session = request.cookies.get(self._cookie_name)
        self._sessions = {
            session: expiry for session, expiry in self._sessions.items()
            if session != previous_session and expiry > now
        }
        if len(self._sessions) >= _MAX_SESSIONS:
            del self._sessions[next(iter(self._sessions))]
        session = secrets.token_urlsafe(32)
        self._sessions[session] = now + _SESSION_AGE
        response = self._status(True)
        response.set_cookie(
            self._cookie_name, session, max_age=_SESSION_AGE, path="/", secure=True, httponly=True, samesite="Strict",
        )
        return response

    async def logout(self, request: web.Request) -> web.Response:
        if not _admin_origin(request):
            raise web.HTTPForbidden(headers=_NO_STORE)
        self._sessions.pop(request.cookies.get(self._cookie_name), None)
        response = self._status(False)
        response.set_cookie(self._cookie_name, "", max_age=0, path="/", secure=True, httponly=True, samesite="Strict")
        return response


def _room_definition(code: str, name: str) -> str:
    if not isinstance(code, str) or not ROOM_CODE.fullmatch(code):
        raise ValueError("A room code must contain 4–12 lowercase letters or digits")
    if not isinstance(name, str) or any(category(char) in {"Cc", "Cs"} for char in name):
        raise ValueError("Invalid room name")
    name = name.strip()
    if len(name) > MAX_ROOM_NAME:
        raise ValueError(f"A room name can contain at most {MAX_ROOM_NAME} characters")
    return name


class FixedRooms:
    def __init__(self, path: Path | str | None):
        self._path = Path(path) if path else None
        self._rooms = self._load()

    @property
    def enabled(self) -> bool:
        return self._path is not None

    @property
    def rooms(self):
        return MappingProxyType(self._rooms)

    def _load(self) -> dict[str, str]:
        if self._path is None:
            return {}
        try:
            with self._path.open("rb") as file:
                data = file.read(_MAX_ROOM_FILE + 1)
        except FileNotFoundError:
            return {}
        try:
            rooms = json.loads(data) if len(data) <= _MAX_ROOM_FILE else None
            if not isinstance(rooms, dict) or len(rooms) > MAX_FIXED_ROOMS:
                raise ValueError("Invalid fixed-room definitions")
            return {code: _room_definition(code, name) for code, name in rooms.items()}
        except (ValueError, RecursionError):
            raise ValueError("MYGO_FIXED_ROOMS_FILE does not contain valid fixed-room definitions") from None

    def add(self, code: str, name: str = "") -> None:
        name = _room_definition(code, name)
        if code in self._rooms:
            raise FileExistsError(code)
        if len(self._rooms) >= MAX_FIXED_ROOMS:
            raise ValueError(f"At most {MAX_FIXED_ROOMS} fixed rooms are supported")
        self._save({**self._rooms, code: name})

    def remove(self, code: str) -> None:
        rooms = self._rooms.copy()
        del rooms[code]
        self._save(rooms)

    def _save(self, rooms: dict[str, str]) -> None:
        if self._path is None:
            raise ValueError("Fixed-room storage is disabled")
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="w", encoding="utf-8", dir=self._path.parent, prefix=".mygo-rooms-", delete=False,
            ) as file:
                tmp = Path(file.name)
                json.dump(rooms, file, ensure_ascii=False, sort_keys=True)
                file.write("\n")
                file.flush()
                os.fsync(file.fileno())
            os.replace(tmp, self._path)
        finally:
            if tmp is not None:
                tmp.unlink(missing_ok=True)
        self._rooms = rooms
