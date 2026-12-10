import argparse
import os
from pathlib import Path

from aiohttp import web

from .admin import AdminAccess, FixedRooms
from .bilibili import bilibili_session, resolve_bilibili_room, resolve_bilibili_vod, resolve_bilibili_vod_source
from .douyu import add_douyu_routes
from .realtime import DEFAULT_MAX_ROOM_PLAYERS, ROOM_CODE, RoomRelay


SITE_ROOT = Path(__file__).resolve().parents[1]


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
    fixed_rooms_path: Path | str | None = None,
):
    app = web.Application()
    music = SITE_ROOT / "music"
    song_files = frozenset(
        path.name for path in music.glob("*") if path.suffix.lower() == ".mp3" and path.is_file() and not path.is_symlink()
    )
    fixed_rooms = FixedRooms(fixed_rooms_path)
    admin = AdminAccess(admin_key if fixed_rooms.enabled else None)
    relay = RoomRelay(max_room_players, song_files=song_files, fixed_rooms=fixed_rooms.rooms, admin=admin)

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

    async def close_fixed_room(request):
        admin.require_admin(request)
        headers = {"Cache-Control": "no-store"}
        code = request.match_info["code"]
        try:
            fixed_rooms.remove(code)
        except KeyError:
            raise web.HTTPNotFound(headers=headers) from None
        except OSError:
            raise web.HTTPServiceUnavailable(headers=headers) from None
        await relay.close_fixed_room(code)
        return web.Response(status=204, headers=headers)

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
                and video["bv"] == request.match_info["bvid"]
                and str(video["p"]) == request.match_info["page"]
            )

        if not selected_source_matches():
            raise web.HTTPNotFound()
        response = await resolve_bilibili_vod_source(request)
        if not selected_source_matches():
            raise web.HTTPNotFound()
        return response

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
    app.router.add_delete("/admin/rooms/{code}", close_fixed_room)
    app.router.add_get("/r/{code}", room_link)
    app.router.add_get("/realtime", relay.handle, allow_head=False)
    app.router.add_get("/bilibili/live/{id}", resolve_bilibili_room, allow_head=False)
    app.router.add_get("/bilibili/vod/{bvid}/{page}", resolve_bilibili_vod, allow_head=False)
    app.router.add_get("/bilibili/vod/{bvid}/{page}/source", room_video_source, allow_head=False)
    add_douyu_routes(app)
    app.router.add_static("/assets/", SITE_ROOT / "assets")
    app.router.add_static("/music/", music)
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
            fixed_rooms_path=os.environ.get("MYGO_FIXED_ROOMS_FILE"),
        )
    except (OSError, ValueError) as error:
        parser.error(str(error))
    web.run_app(app, host=args.host, port=args.port, access_log=None)


if __name__ == "__main__":
    main()
