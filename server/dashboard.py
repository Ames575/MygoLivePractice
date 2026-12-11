"""IP-only operations dashboard on its own listener."""

import re
import sqlite3
import time
from collections.abc import Awaitable, Callable
from ipaddress import ip_address
from pathlib import Path

from aiohttp import web

from .admin import ROOM_CODE, AdminAccess
from .deployment import DeploymentStatus, valid_sha
from .metrics import ServerMetrics


UI_ROOT = Path(__file__).resolve().with_name("dashboard_ui")
DASHBOARD_COOKIE = "__Host-mygo-dashboard"
_HISTORY_CURSOR = re.compile(r"[1-9][0-9]{0,18}")
_ROOM_GENERATION = re.compile(r'"([a-f0-9]{32})"')
_AUTHORITY = re.compile(r"(\[[0-9A-Fa-f:.]+\]|[0-9.]+)(?::([0-9]{1,5}))?")
_HEADERS = {
    "Cache-Control": "no-store",
    "Content-Security-Policy": (
        "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; "
        "form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
    ),
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
}


def _request_ip(request: web.Request):
    hosts = request.headers.getall("Host", [])
    if len(hosts) != 1:
        return None
    authority = _AUTHORITY.fullmatch(hosts[0])
    if not authority:
        return None
    host, port = authority.groups()
    if port is not None and not 1 <= int(port) <= 65535:
        return None
    try:
        address = ip_address(host.strip("[]"))
    except ValueError:
        return None
    return address if (address.version == 6) == host.startswith("[") else None


def _loopback_peer(request: web.Request) -> bool:
    try:
        return ip_address(request.remote or "").is_loopback
    except ValueError:
        return False


async def _prepare_response(_request: web.Request, response: web.StreamResponse) -> None:
    response.headers.update(_HEADERS)


def create_dashboard_app(
    relay,
    password: str,
    public_ip: str,
    *,
    close_room: Callable[[str], Awaitable[None]],
    allow_loopback_http: bool = False,
    shared_admin_key: str | None = None,
    deployment: DeploymentStatus | None = None,
) -> web.Application:
    if not isinstance(password, str) or not password:
        raise ValueError("MYGO_DASHBOARD_PASSWORD is required")
    try:
        address = ip_address(public_ip)
    except ValueError:
        raise ValueError("MYGO_DASHBOARD_IP must be an IP address") from None
    if not isinstance(public_ip, str) or "%" in public_ip or address.is_unspecified or address.is_multicast:
        raise ValueError("MYGO_DASHBOARD_IP must be an IP address clients can use")
    if allow_loopback_http and str(address) not in {"127.0.0.1", "::1"}:
        raise ValueError("Plain HTTP requires dashboard IP 127.0.0.1 or ::1")

    admin = AdminAccess(
        password, cookie_name=DASHBOARD_COOKIE, key_name="MYGO_DASHBOARD_PASSWORD", shared_key=shared_admin_key,
    )
    deployment = deployment if deployment is not None else DeploymentStatus()
    metrics = ServerMetrics()

    @web.middleware
    async def dashboard_origin(request, handler):
        if _request_ip(request) != address:
            raise web.HTTPForbidden()
        if not request.secure and not (allow_loopback_http and _loopback_peer(request)):
            raise web.HTTPForbidden()
        if request.method in {"POST", "DELETE"}:
            expected = f"{request.scheme}://{request.host}"
            if request.headers.getall("Origin", []) != [expected]:
                raise web.HTTPForbidden()
        return await handler(request)

    async def index(_request):
        return web.FileResponse(UI_ROOT / "index.html")

    async def stylesheet(_request):
        return web.FileResponse(UI_ROOT / "dashboard.css")

    async def script(_request):
        return web.FileResponse(UI_ROOT / "dashboard.js")

    def require_session(request):
        if not admin.is_admin(request):
            raise web.HTTPUnauthorized()

    def require_current_room(request, code):
        values = request.headers.getall("If-Match", [])
        if not values:
            return
        match = _ROOM_GENERATION.fullmatch(values[0]) if len(values) == 1 else None
        if match is None:
            raise web.HTTPBadRequest()
        current = relay.dashboard_generation(code)
        if current is None:
            raise web.HTTPNotFound()
        if current != match[1]:
            raise web.HTTPPreconditionFailed()

    def metrics_payload():
        return {"updated_at": time.time_ns() // 1_000_000, "server": metrics.snapshot()}

    async def status(request):
        require_session(request)
        return web.json_response({**relay.dashboard_snapshot(), **metrics_payload()})

    async def server_metrics(request):
        require_session(request)
        return web.json_response(metrics_payload())

    async def deployment_status(request):
        require_session(request)
        snapshot = await deployment.snapshot(refresh=request.query.get("refresh") == "1")
        require_session(request)
        return web.json_response(snapshot)

    async def publish_deployment(request):
        require_session(request)
        if request.content_type != "application/json":
            raise web.HTTPUnsupportedMediaType()
        try:
            data = await request.json()
        except (ValueError, RecursionError):
            raise web.HTTPBadRequest() from None
        sha = data.get("sha") if isinstance(data, dict) else None
        if not valid_sha(sha):
            return web.json_response({"error": "invalid_sha"}, status=400)
        await deployment.snapshot()
        require_session(request)
        error = deployment.request_publish(sha)
        if error:
            status = 503 if error in {"publish_unavailable", "github_unavailable"} else 409
            return web.json_response({"error": error}, status=status)
        return web.json_response({"pending_sha": sha}, status=202)

    async def delete_room(request):
        require_session(request)
        code = request.match_info["code"]
        require_current_room(request, code)
        await close_room(code)
        return web.Response(status=204)

    async def moderate_room(request):
        require_session(request)
        code = request.match_info["code"]
        if not ROOM_CODE.fullmatch(code):
            raise web.HTTPNotFound()
        if request.content_type != "application/json":
            raise web.HTTPUnsupportedMediaType()
        try:
            payload = await request.json()
        except (ValueError, RecursionError):
            raise web.HTTPBadRequest() from None
        if not isinstance(payload, dict):
            raise web.HTTPBadRequest()
        require_session(request)
        require_current_room(request, code)
        reason = relay.admin_moderate(code, payload)
        if reason in ("room_missing", "player_missing"):
            raise web.HTTPNotFound()
        if reason == "moderation_limit":
            raise web.HTTPConflict()
        if reason is not None:
            raise web.HTTPBadRequest()
        return web.Response(status=204)

    def history_cursor(request) -> int | None:
        cursors = request.query.getall("before", [])
        if not cursors:
            return None
        if len(cursors) != 1 or not _HISTORY_CURSOR.fullmatch(cursors[0]):
            raise web.HTTPBadRequest()
        before = int(cursors[0])
        if before > 2**63 - 1:
            raise web.HTTPBadRequest()
        return before

    async def global_chat(request):
        require_session(request)
        before = history_cursor(request)
        try:
            page = await relay.dashboard_global_chat(before)
        except sqlite3.Error:
            raise web.HTTPServiceUnavailable() from None
        require_session(request)
        return web.json_response(page)

    async def live_sources(request):
        require_session(request)
        before = history_cursor(request)
        try:
            page = await relay.dashboard_live_sources(before)
        except sqlite3.Error:
            raise web.HTTPServiceUnavailable() from None
        require_session(request)
        return web.json_response(page)

    async def room_chat(request):
        require_session(request)
        code = request.match_info["code"]
        before = history_cursor(request)
        require_current_room(request, code)
        try:
            page = await relay.dashboard_chat(code, before)
        except sqlite3.Error:
            raise web.HTTPServiceUnavailable() from None
        require_session(request)
        require_current_room(request, code)
        if page is None:
            raise web.HTTPNotFound()
        return web.json_response(page)

    async def stop_circle(request):
        require_session(request)
        code = request.match_info["code"]
        require_current_room(request, code)
        reason = relay.dashboard_stop_circle(code, request.match_info["circle_id"])
        if reason == "room_missing":
            raise web.HTTPNotFound()
        if reason == "stale_circle":
            raise web.HTTPConflict()
        return web.Response(status=204)

    app = web.Application(middlewares=[dashboard_origin], client_max_size=1024)
    app.on_response_prepare.append(_prepare_response)
    app.router.add_get("/", index)
    app.router.add_get("/dashboard.css", stylesheet)
    app.router.add_get("/dashboard.js", script)
    app.router.add_get("/api/session", admin.status, allow_head=False)
    app.router.add_post("/api/session", admin.login)
    app.router.add_delete("/api/session", admin.logout)
    app.router.add_get("/api/status", status, allow_head=False)
    app.router.add_get("/api/metrics", server_metrics, allow_head=False)
    app.router.add_get("/api/deployment", deployment_status, allow_head=False)
    app.router.add_post("/api/deployment/publish", publish_deployment)
    app.router.add_get("/api/chat", global_chat, allow_head=False)
    app.router.add_get("/api/live-sources", live_sources, allow_head=False)
    app.router.add_delete("/api/rooms/{code}", delete_room)
    app.router.add_post("/api/rooms/{code}/moderation", moderate_room)
    app.router.add_get("/api/rooms/{code}/chat", room_chat, allow_head=False)
    app.router.add_delete("/api/rooms/{code}/circle/{circle_id}", stop_circle)
    return app
