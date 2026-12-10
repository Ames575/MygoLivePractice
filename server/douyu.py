"""Resolve public Douyu room aliases from official page redirects."""

import asyncio
import re

from aiohttp import ClientError, web
from yarl import URL

from .bilibili import BILIBILI_SESSION, REDIRECT_STATUSES
from .media import LIVE_ROOM_ID


DOUYU_ORIGIN = URL("https://www.douyu.com")
ROOM_ALIAS = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,39}")
ALIAS_SLOTS = web.AppKey("douyu_alias_slots", asyncio.Semaphore)
LOOKUP_TIMEOUT = 2.5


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


def add_douyu_routes(app: web.Application) -> None:
    app[ALIAS_SLOTS] = asyncio.Semaphore(2)
    app.router.add_get("/douyu/live/{alias}", resolve_douyu_room, allow_head=False)
