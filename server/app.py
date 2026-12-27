import argparse
import os
import ssl
import sqlite3
from collections.abc import Mapping
from dataclasses import dataclass, field
from ipaddress import ip_address
from pathlib import Path

from aiohttp import web

from .admin import AdminAccess, FixedRooms
from .bilibili import (
    bilibili_session,
    resolve_bilibili_live_title,
    resolve_bilibili_room,
    resolve_bilibili_vod,
    resolve_bilibili_vod_source,
    resolve_bilibili_vod_title,
)
from .chat_store import ChatStore
from .dashboard import create_dashboard_app
from .dashboard_tls import load_dashboard_tls
from .deployment import DeploymentStatus
from .douyu import add_douyu_routes
from .mayoiuta import register_concerts
from .realtime import DEFAULT_MAX_ROOM_PLAYERS, ROOM_CODE, RoomRelay


SITE_ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True, slots=True)
class DashboardListener:
    public_ip: str
    bind: str
    port: int
    password: str = field(repr=False)
    tls: ssl.SSLContext | None

    @classmethod
    def from_env(cls, env: Mapping[str, str], game_port: int) -> "DashboardListener | None":
        public_ip = env.get("MYGO_DASHBOARD_IP")
        password = env.get("MYGO_DASHBOARD_PASSWORD")
        if not public_ip and not password:
            return None
        if not public_ip or not password:
            raise ValueError("Set both MYGO_DASHBOARD_IP and MYGO_DASHBOARD_PASSWORD")

        address = ip_address(public_ip)
        if address.is_unspecified or address.is_multicast or "%" in public_ip:
            raise ValueError("MYGO_DASHBOARD_IP must be a usable IPv4 or IPv6 address")
        default_bind = str(address) if address.is_loopback else ("0.0.0.0" if address.version == 4 else "::")
        bind = ip_address(env.get("MYGO_DASHBOARD_BIND", default_bind))
        if bind.version != address.version or bind.is_multicast:
            raise ValueError("MYGO_DASHBOARD_BIND must use the same address family as MYGO_DASHBOARD_IP")
        port = int(env.get("MYGO_DASHBOARD_PORT", "8444"))
        if not 1 <= port <= 65535 or port == game_port:
            raise ValueError("Set MYGO_DASHBOARD_PORT to a separate valid TCP port")

        cert = env.get("MYGO_DASHBOARD_TLS_CERT")
        key = env.get("MYGO_DASHBOARD_TLS_KEY")
        if cert and key:
            tls = load_dashboard_tls(cert, key)
        elif not cert and not key and str(address) in {"127.0.0.1", "::1"} and bind.is_loopback:
            tls = None
        else:
            raise ValueError("Configure MYGO_DASHBOARD_TLS_CERT and MYGO_DASHBOARD_TLS_KEY for HTTPS")
        return cls(str(address), str(bind), port, password, tls)


async def index(request):
    return web.FileResponse(SITE_ROOT / "index.html", headers={"Cache-Control": "no-cache"})


async def health(request):
    return web.Response(text="ok\n", headers={"Cache-Control": "no-store"})


async def room_link(request):
    code = request.match_info["code"].lower()
    if ROOM_CODE.fullmatch(code) is None:
        raise web.HTTPNotFound()
    raise web.HTTPFound(location=f"/?room={code}")


async def response_headers(request, response):
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("X-Content-Type-Options", "nosniff")


def create_app(
    max_room_players: int = DEFAULT_MAX_ROOM_PLAYERS,
    *,
    admin_key: str | None = None,
    shared_admin_key: str | None = None,
    fixed_rooms_path: Path | str | None = None,
    chat_db_path: Path | str | None = None,
    dashboard: DashboardListener | None = None,
    deployment_request_file: Path | str | None = None,
    mayoiuta_dir: Path | str | None = None,
    tanebi_dir: Path | str | None = None,
    shows_dir: Path | str | None = None,
):
    app = web.Application()
    music = SITE_ROOT / "music"
    song_files = frozenset(
        path.name for path in music.glob("*") if path.suffix.lower() == ".mp3" and path.is_file() and not path.is_symlink()
    )
    if mayoiuta_dir:
        song_files |= register_concerts(
            app, music / "playlist.js", Path(mayoiuta_dir), Path(tanebi_dir) if tanebi_dir else None,
            Path(shows_dir) if shows_dir else None,
        )
    fixed_rooms = FixedRooms(fixed_rooms_path)
    admin = AdminAccess(admin_key if fixed_rooms.enabled else None, shared_key=shared_admin_key)
    if chat_db_path is None and fixed_rooms_path:
        chat_db_path = Path(fixed_rooms_path).with_name("room-chat.sqlite3")
    chat_store = ChatStore(chat_db_path, fixed_rooms.rooms.keys())
    relay = RoomRelay(
        max_room_players, song_files=song_files, fixed_rooms=fixed_rooms.rooms,
        admin=admin, chat_store=chat_store,
    )

    async def chat_database(_app):
        try:
            yield
        finally:
            await chat_store.close()

    async def room_directory(request):
        return web.json_response({"rooms": relay.active_rooms()}, headers={"Cache-Control": "no-store"})

    async def admin_login(request):
        previous = admin.session(request)
        response = await admin.login(request)
        if previous is not None:
            await relay.revoke_admin(previous)
        return response

    async def admin_logout(request):
        session = admin.session(request)
        response = await admin.logout(request)
        if session is not None:
            await relay.revoke_admin(session)
        return response

    async def open_fixed_room(request):
        admin.require_admin(request)
        headers = {"Cache-Control": "no-store"}
        if request.content_type != "application/json":
            raise web.HTTPUnsupportedMediaType(headers=headers)
        try:
            data = await request.json()
        except (ValueError, RecursionError):
            raise web.HTTPBadRequest(headers=headers) from None
        admin.require_admin(request)
        code = data.get("code") if isinstance(data, dict) else None
        if not isinstance(code, str) or not ROOM_CODE.fullmatch(code):
            raise web.HTTPBadRequest(headers=headers)
        if relay.room_exists(code):
            raise web.HTTPConflict(headers=headers)
        try:
            fixed_rooms.add(code, data.get("name", ""))
        except ValueError:
            raise web.HTTPBadRequest(headers=headers) from None
        except OSError:
            raise web.HTTPServiceUnavailable(headers=headers) from None
        name = fixed_rooms.rooms[code]
        relay.open_fixed_room(code, name)
        return web.json_response({"code": code, "name": name}, status=201, headers=headers)

    async def close_room(code: str) -> None:
        headers = {"Cache-Control": "no-store"}
        if not ROOM_CODE.fullmatch(code):
            raise web.HTTPNotFound(headers=headers)
        if code in fixed_rooms.rooms:
            try:
                fixed_rooms.remove(code)
            except OSError:
                raise web.HTTPServiceUnavailable(headers=headers) from None
        try:
            closed = await relay.close_room(code)
        except sqlite3.Error:
            raise web.HTTPServiceUnavailable(headers=headers) from None
        if not closed:
            raise web.HTTPNotFound(headers=headers)

    async def admin_close_room(request):
        admin.require_admin(request)
        await close_room(request.match_info["code"])
        return web.Response(status=204, headers={"Cache-Control": "no-store"})

    async def room_video(request):
        code = request.match_info["code"].lower()
        if not ROOM_CODE.fullmatch(code):
            raise web.HTTPNotFound()
        state = relay.room_video_state(code)
        if state is None:
            raise web.HTTPNotFound()
        return web.json_response(state, headers={"Cache-Control": "no-store"})

    async def room_video_source(request):
        code = request.query.get("room", "").lower()
        if not ROOM_CODE.fullmatch(code):
            raise web.HTTPNotFound()

        def selected_source_matches():
            state = relay.room_video_state(code)
            video = state["video"] if state else None
            return (
                video is not None and video["type"] == "vod"
                and video.get("bv") == request.match_info["bvid"]
                and str(video.get("p")) == request.match_info["page"]
            )

        if not selected_source_matches():
            raise web.HTTPNotFound()
        response = await resolve_bilibili_vod_source(request)
        if not selected_source_matches():
            raise web.HTTPNotFound()
        return response

    app.cleanup_ctx.append(chat_database)
    app.cleanup_ctx.append(bilibili_session)
    app.on_response_prepare.append(response_headers)
    app.on_shutdown.append(relay.shutdown)
    app.router.add_get("/", index)
    app.router.add_get("/index.html", index)
    app.router.add_get("/healthz", health)
    app.router.add_get("/rooms", room_directory)
    app.router.add_get("/rooms/{code}/video", room_video, allow_head=False)
    app.router.add_get("/admin/session", admin.status, allow_head=False)
    app.router.add_post("/admin/session", admin_login)
    app.router.add_delete("/admin/session", admin_logout)
    app.router.add_post("/admin/rooms", open_fixed_room)
    app.router.add_delete("/admin/rooms/{code}", admin_close_room)
    app.router.add_get("/r/{code}", room_link)
    app.router.add_get("/realtime", relay.handle, allow_head=False)
    app.router.add_get("/bilibili/live/{id}", resolve_bilibili_room, allow_head=False)
    app.router.add_get("/bilibili/vod/{bvid}/{page}", resolve_bilibili_vod, allow_head=False)
    app.router.add_get("/bilibili/vod/{bvid}/{page}/source", room_video_source, allow_head=False)
    add_douyu_routes(app)
    app.router.add_get("/bilibili/title/vod/{bvid}", resolve_bilibili_vod_title, allow_head=False)
    app.router.add_get("/bilibili/title/live/{id}", resolve_bilibili_live_title, allow_head=False)
    app.router.add_static("/assets/", SITE_ROOT / "assets")
    app.router.add_static("/music/", music)
    if dashboard is not None:
        panel = create_dashboard_app(
            relay, dashboard.password, dashboard.public_ip, close_room=close_room,
            allow_loopback_http=dashboard.tls is None,
            shared_admin_key=shared_admin_key,
            deployment=DeploymentStatus(deployment_request_file),
        )

        async def serve_dashboard(_app):
            runner = web.AppRunner(panel, access_log=None)
            await runner.setup()
            try:
                site = web.TCPSite(runner, dashboard.bind, dashboard.port, ssl_context=dashboard.tls)
                await site.start()
                yield
            finally:
                await runner.cleanup()

        app.cleanup_ctx.append(serve_dashboard)
    return app


def main():
    parser = argparse.ArgumentParser(description="Serve MyGO!!!!! Live Practice and its rooms")
    parser.add_argument("--host", default=os.environ.get("MYGO_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=os.environ.get("MYGO_PORT", "8080"))
    parser.add_argument(
        "--max-room-players",
        type=int,
        default=os.environ.get("MYGO_MAX_ROOM_PLAYERS", DEFAULT_MAX_ROOM_PLAYERS),
    )
    args = parser.parse_args()
    try:
        app = create_app(
            args.max_room_players,
            admin_key=os.environ.get("MYGO_ADMIN_KEY"),
            shared_admin_key=os.environ.get("MYGO_SHARED_ADMIN_KEY"),
            fixed_rooms_path=os.environ.get("MYGO_FIXED_ROOMS_FILE"),
            chat_db_path=os.environ.get("MYGO_CHAT_DB"),
            dashboard=DashboardListener.from_env(os.environ, args.port),
            deployment_request_file=os.environ.get("MYGO_LIVE_DEPLOY_REQUEST_FILE"),
            mayoiuta_dir=os.environ.get("MYGO_MAYOIUTA_DIR"),
            tanebi_dir=os.environ.get("MYGO_TANEBI_DIR"),
            shows_dir=os.environ.get("MYGO_SHOWS_DIR"),
        )
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.error(str(error))
    web.run_app(app, host=args.host, port=args.port, access_log=None)


if __name__ == "__main__":
    main()
