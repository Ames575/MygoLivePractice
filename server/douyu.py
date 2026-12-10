"""Resolve public Douyu room aliases from official page redirects."""

import asyncio
import re
from html import unescape

from aiohttp import ClientError, web
from yarl import URL

from .bilibili import BILIBILI_SESSION, REDIRECT_STATUSES
from .media import LIVE_ROOM_ID


DOUYU_ORIGIN = URL("https://www.douyu.com")
ROOM_ALIAS = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,39}")
ALIAS_SLOTS = web.AppKey("douyu_alias_slots", asyncio.Semaphore)
LOOKUP_TIMEOUT = 2.5
TITLE_PREFIX_LIMIT = 64 * 1024
TITLE_TAG = re.compile(r"<title[^>]*>([^<]+)</title\s*>", re.IGNORECASE)


async def resolve_douyu_room(request: web.Request) -> web.Response:
    alias = request.match_info["alias"]
    if not ROOM_ALIAS.fullmatch(alias):
        raise web.HTTPNotFound()

    # Keep some capacity in the shared client for Bilibili lookups.
    slots = request.app[ALIAS_SLOTS]
    if slots.locked():
        raise web.HTTPServiceUnavailable()
    try:
        async with slots, asyncio.timeout(LOOKUP_TIMEOUT):
            session = request.app[BILIBILI_SESSION]
            async with session.head(DOUYU_ORIGIN / alias, allow_redirects=False) as response:
                if response.status >= 500 or response.status in (401, 403, 429):
                    raise web.HTTPBadGateway()
                location = response.headers.get("Location", "") if response.status in REDIRECT_STATUSES else ""
    except (ClientError, TimeoutError):
        raise web.HTTPBadGateway() from None

    if not location.startswith("/") or not LIVE_ROOM_ID.fullmatch(location[1:]):
        raise web.HTTPNotFound()
    return web.json_response({"room_id": location[1:]}, headers={"Cache-Control": "public, max-age=60"})



async def resolve_douyu_title(request: web.Request) -> web.Response:
    room_id = request.match_info["id"]
    if not LIVE_ROOM_ID.fullmatch(room_id):
        raise web.HTTPNotFound()
    slots = request.app[ALIAS_SLOTS]
    if slots.locked():
        raise web.HTTPServiceUnavailable()

    try:
        async with slots, asyncio.timeout(LOOKUP_TIMEOUT):
            session = request.app[BILIBILI_SESSION]
            async with session.get(DOUYU_ORIGIN / room_id, allow_redirects=False) as response:
                if response.status == 404:
                    raise web.HTTPNotFound()
                if response.status != 200:
                    raise web.HTTPBadGateway()
                prefix = bytearray()
                async for chunk in response.content.iter_chunked(4096):
                    prefix.extend(chunk[:TITLE_PREFIX_LIMIT - len(prefix)])
                    match = TITLE_TAG.search(prefix.decode("utf-8", errors="replace"))
                    if match:
                        title = " ".join(unescape(match[1]).split())[:120]
                        if title:
                            return web.json_response({"title": title}, headers={"Cache-Control": "max-age=60"})
                        break
                    if len(prefix) >= TITLE_PREFIX_LIMIT:
                        break
    except (ClientError, TimeoutError):
        raise web.HTTPBadGateway() from None
    raise web.HTTPNotFound()

def add_douyu_routes(app: web.Application) -> None:
    app[ALIAS_SLOTS] = asyncio.Semaphore(2)
    app.router.add_get("/douyu/live/{alias}", resolve_douyu_room, allow_head=False)
    app.router.add_get("/douyu/title/live/{id}", resolve_douyu_title, allow_head=False)
