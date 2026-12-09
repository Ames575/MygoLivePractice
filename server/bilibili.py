"""Resolve ordinary rooms and event pages using Bilibili's public page metadata."""

import asyncio
import json
import re

from aiohttp import ClientError, ClientSession, DummyCookieJar, TCPConnector, web
from yarl import URL

from .media import LIVE_ROOM_ID


LIVE_ORIGIN = URL("https://live.bilibili.com")
MAX_PAGE_BYTES = 512 * 1024
BILIBILI_SESSION = web.AppKey("bilibili_session", ClientSession)


def _page_data(html: str, name: str) -> dict:
    assignment = re.search(rf"\bwindow\.{name}\s*=\s*", html)
    if assignment is not None:
        try:
            data, _ = json.JSONDecoder().raw_decode(html, assignment.end())
            if isinstance(data, dict):
                return data
        except (ValueError, RecursionError):
            pass
    return {}


def _room_id(value: object) -> str | None:
    if type(value) in (str, int):
        room_id = str(value)
        if LIVE_ROOM_ID.fullmatch(room_id):
            return room_id
    return None


def room_id_from_page(html: str, public_id: str) -> str | None:
    room = _page_data(html, "__NEPTUNE_IS_MY_WAIFU__").get("roomInitRes")
    if isinstance(room, dict) and room.get("code") == 0:
        data = room.get("data")
        if isinstance(data, dict) and (room_id := _room_id(data.get("room_id"))):
            return room_id

    event = _page_data(html, "__BILIACT_EVAPAGEDATA__")
    # An activity page has its own URL ID and an ordered list of broadcast rooms.
    nodes = [event.get("layerTree")]
    while nodes:
        node = nodes.pop()
        if isinstance(node, list):
            nodes.extend(reversed(node))
        elif isinstance(node, dict):
            if node.get("name") == "EraLiveNonRevenuePlayer":
                props = node.get("props")
                rooms = props.get("roomsConfig") if isinstance(props, dict) else None
                if isinstance(rooms, list):
                    room_ids = [
                        room_id for entry in rooms
                        if isinstance(entry, dict) and (room_id := _room_id(entry.get("roomId")))
                    ]
                    if room_ids:
                        return public_id if public_id in room_ids else room_ids[0]
            nodes.extend((node.get("children"), node.get("slots")))
    return None


async def bilibili_session(app):
    headers = {"User-Agent": "MygoLivePractice/1.0 (+https://github.com/Ames575/MygoLivePractice)", "Accept": "text/html"}
    async with ClientSession(connector=TCPConnector(limit=4), cookie_jar=DummyCookieJar(), headers=headers) as session:
        app[BILIBILI_SESSION] = session
        yield


async def resolve_bilibili_room(request):
    public_id = request.match_info["id"]
    if not LIVE_ROOM_ID.fullmatch(public_id):
        raise web.HTTPNotFound()

    url = LIVE_ORIGIN / public_id
    session = request.app[BILIBILI_SESSION]
    try:
        async with asyncio.timeout(4):
            for _ in range(3):
                async with session.get(url, allow_redirects=False) as response:
                    if response.status in (301, 302, 303, 307, 308) and "Location" in response.headers:
                        url = url.join(URL(response.headers["Location"]))
                        if url.origin() != LIVE_ORIGIN or url.user is not None:
                            break
                        if not LIVE_ROOM_ID.fullmatch(url.path.strip("/")):
                            break
                        continue
                    if response.status >= 400 and response.status != 404:
                        raise web.HTTPBadGateway()
                    if response.status != 200:
                        break
                    try:
                        await response.content.readexactly(MAX_PAGE_BYTES + 1)
                    except asyncio.IncompleteReadError as page:
                        room_id = room_id_from_page(page.partial.decode("utf-8", errors="replace"), public_id)
                        if room_id:
                            return web.json_response({"room_id": room_id}, headers={"Cache-Control": "max-age=60"})
                    break
    except (ClientError, TimeoutError, ValueError):
        raise web.HTTPBadGateway() from None
    raise web.HTTPNotFound()
