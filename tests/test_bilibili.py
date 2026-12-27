import asyncio
import json
import time
import unittest
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

from server.app import create_app
from server.bilibili import MAX_PAGE_BYTES, room_ids_from_page


def event_page():
    event = {"layerTree": [{"slots": [{"children": [
        {"name": "EraImage", "props": {"roomId": "1234"}},
        {"name": "EraLiveNonRevenuePlayer", "props": {"roomsConfig": [
            {"roomId": "8301201", "tabText": None},
            {"roomId": "8301202", "tabText": "纯净流"},
        ]}},
    ]}]}]}
    return f"<script>window.__BILIACT_EVAPAGEDATA__ = {json.dumps(event)}\nwindow.other = {{}}</script>"


class BilibiliLivePageTests(unittest.TestCase):
    def test_event_page_returns_configured_live_rooms_in_order(self):
        self.assertEqual(room_ids_from_page(event_page()), ["8301201", "8301202"])

    def test_normal_room_resolves_short_url_to_room_id(self):
        room = {"roomInitRes": {"code": 0, "data": {"short_id": 1234, "room_id": 9196015}}}
        page = f"<script>window.__NEPTUNE_IS_MY_WAIFU__={json.dumps(room)}</script>"
        self.assertEqual(room_ids_from_page(page), ["9196015"])

    def test_unavailable_metadata_has_no_room_id(self):
        page = '<script>window.__NEPTUNE_IS_MY_WAIFU__={"roomInitRes":{"code":-404}}</script>'
        self.assertEqual(room_ids_from_page(page), [])


class BilibiliLiveResolverTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.activity_requests = []

        async def room_init(request):
            if request.query.get("id") != "521":
                raise web.HTTPNotFound()
            return web.json_response({"code": 0, "data": {"short_id": 521, "room_id": 9567001}})

        async def serve_event(request):
            public_id = request.match_info["id"]
            self.activity_requests.append(public_id)
            redirect = {"8301201": "/431", "8301202": "/64091", "64091": "/432"}.get(public_id)
            if redirect:
                raise web.HTTPFound(redirect)
            if public_id in {"431", "432", "433"}:
                return web.Response(text=event_page(), content_type="text/html")
            raise web.HTTPNotFound()

        async def room_info(request):
            if request.query.get("room_id") != "9567001":
                return web.json_response({"code": 1, "message": "not found"})
            return web.json_response({"code": 0, "data": {"room_id": 9567001, "title": "  MyGO!!!!! 特別生放送  "}})

        async def vod_view(request):
            if request.query.get("bvid") != "BV1xx411c7mD":
                return web.json_response({"code": -404, "message": "nothing found"})
            return web.json_response({
                "code": 0,
                "data": {
                    "title": "MyGO!!!!! 6th LIVE「見つけた景色、たずさえて」",
                    "pages": [
                        {"page": 1, "part": "DAY1"},
                        {"page": 2, "part": "DAY2 往欄印"},
                    ],
                },
            })

        provider = web.Application()
        provider.router.add_get("/room/v1/Room/room_init", room_init)
        provider.router.add_get("/room/v1/Room/get_info", room_info)
        provider.router.add_get("/x/web-interface/view", vod_view)
        provider.router.add_get("/{id}", serve_event)
        upstream = TestServer(provider)
        await upstream.start_server()
        self.addAsyncCleanup(upstream.close)
        origin = upstream.make_url("/").origin()
        self.enterContext(
            patch.multiple("server.bilibili", VOD_API_ORIGIN=origin, LIVE_ORIGIN=origin, LIVE_API_ORIGIN=origin)
        )
        self.client = TestClient(TestServer(create_app()))
        self.addAsyncCleanup(self.client.close)
        await self.client.start_server()

    async def assert_resolved(self, public_id, room_id):
        async with self.client.get(f"/bilibili/live/{public_id}") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.json(), {"room_id": room_id})

    async def test_distinguishes_aliases_that_return_identical_activity_pages(self):
        await self.assert_resolved("431", "8301201")
        await self.assert_resolved("432", "8301202")

    async def test_resolves_uncatalogued_short_room_with_room_init_api(self):
        await self.assert_resolved("521", "9567001")
        self.assertEqual(self.activity_requests, [])

    async def test_preserves_explicit_canonical_feed(self):
        await self.assert_resolved("8301202", "8301202")

    async def test_uses_first_feed_when_no_candidate_redirects_to_activity_page(self):
        await self.assert_resolved("433", "8301201")

    async def test_resolves_vod_title_and_multi_page_part(self):
        async with self.client.get("/bilibili/title/vod/BV1xx411c7mD") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.json(), {"title": "MyGO!!!!! 6th LIVE「見つけた景色、たずさえて」"})

        async with self.client.get("/bilibili/title/vod/BV1xx411c7mD?p=2") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(
                await response.json(),
                {"title": "MyGO!!!!! 6th LIVE「見つけた景色、たずさえて」", "part": "DAY2 往欄印"},
            )

        async with self.client.get("/bilibili/title/vod/invalid") as response:
            self.assertEqual(response.status, 404)
        for page in ("0", "01", "10000", "first"):
            with self.subTest(page=page):
                async with self.client.get("/bilibili/title/vod/BV1xx411c7mD", params={"p": page}) as response:
                    self.assertEqual(response.status, 404)

    async def test_resolves_live_room_title(self):
        async with self.client.get("/bilibili/title/live/9567001") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.json(), {"title": "MyGO!!!!! 特別生放送"})

        async with self.client.get("/bilibili/title/live/9999999") as response:
            self.assertEqual(response.status, 404)

class BilibiliVodResolverTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.bvids = []
        self.playback_requests = []
        self.video_url = f"https://node.bilivideo.com/video.mp4?token=test%2Bsignature&deadline={int(time.time()) + 600}"
        self.playback = {"code": 0, "data": {"format": "mp4", "durl": [{"url": self.video_url}]}}
        self.room_video = {"type": "vod", "bv": "BV1B7411m7LV", "p": 2}
        self.metadata = {"code": 0, "data": [
            {"page": 1, "duration": 590, "cid": 100},
            {"page": 2, "duration": 62, "cid": 200},
        ]}

        async def pagelist(request):
            self.bvids.append(request.query.get("bvid"))
            return web.json_response(self.metadata)

        async def playurl(request):
            self.playback_requests.append(dict(request.query))
            self.assertNotIn("Cookie", request.headers)
            self.assertNotIn("Referer", request.headers)
            return web.json_response(self.playback)

        provider = web.Application()
        provider.router.add_get("/x/player/pagelist", pagelist)
        provider.router.add_get("/x/player/playurl", playurl)
        upstream = TestServer(provider)
        await upstream.start_server()
        self.addAsyncCleanup(upstream.close)
        self.enterContext(patch("server.bilibili.VOD_API_ORIGIN", upstream.make_url("/").origin()))
        self.enterContext(patch("server.app.RoomRelay.room_video_state", side_effect=lambda code: (
            {"video": self.room_video} if code == "room01" else None
        )))
        self.client = TestClient(TestServer(create_app()))
        self.addAsyncCleanup(self.client.close)
        await self.client.start_server()

    async def test_returns_exact_part_duration(self):
        async with self.client.get("/bilibili/vod/BV1B7411m7LV/2") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.json(), {"duration": 62})
        self.assertEqual(self.bvids, ["BV1B7411m7LV"])

    async def test_source_requests_720p_for_exact_part_and_preserves_signed_url(self):
        self.playback["data"]["format"] = "mp4720"
        async with self.client.get("/bilibili/vod/BV1B7411m7LV/2/source?room=room01") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers.get("Cache-Control"), "no-store")
            self.assertEqual(await response.json(), {"src": self.video_url, "duration": 62})
        self.assertEqual(self.playback_requests, [{
            "bvid": "BV1B7411m7LV", "cid": "200", "qn": "64", "fnval": "1", "platform": "html5",
        }])

    async def test_source_rejects_incompatible_formats_and_untrusted_urls(self):
        for playback in (
            {"format": "dash", "durl": []},
            {"format": "mp4", "durl": [{"url": self.video_url}, {"url": self.video_url}]},
            {"format": "mp4", "durl": [{"url": "http://node.bilivideo.com/video.mp4"}]},
            {"format": "mp4", "durl": [{"url": "https://node.bilivideo.com.example.net/video.mp4"}]},
            {"format": "mp4", "durl": [{"url": "https://node.bilivideo.com:444/video.mp4"}]},
            {"format": "mp4", "durl": [{"url": "https://user@node.bilivideo.com/video.mp4"}]},
        ):
            with self.subTest(playback=playback):
                self.playback = {"code": 0, "data": playback}
                async with self.client.get("/bilibili/vod/BV1B7411m7LV/2/source?room=room01") as response:
                    self.assertEqual(response.status, 502)
        self.playback = {"code": 0, "data": {"format": "mp4", "durl": [{"url": self.video_url}]}}
        async with self.client.get("/bilibili/vod/BV1B7411m7LV/2/source?room=room01") as response:
            self.assertEqual(response.status, 200)

    async def test_source_unknown_part_does_not_request_playback_metadata(self):
        self.room_video["p"] = 3
        async with self.client.get("/bilibili/vod/BV1B7411m7LV/3/source?room=room01") as response:
            self.assertEqual(response.status, 404)
        self.assertEqual(self.bvids, ["BV1B7411m7LV"])
        self.assertEqual(self.playback_requests, [])

    async def test_source_requires_matching_room_video_before_upstream(self):
        for path in (
            "/bilibili/vod/BV1B7411m7LV/2/source",
            "/bilibili/vod/BV1B7411m7LV/2/source?room=otherroom",
            "/bilibili/vod/BV1B7411m7LV/1/source?room=room01",
            "/bilibili/vod/BV1Q541167Qg/2/source?room=room01",
        ):
            with self.subTest(path=path):
                async with self.client.get(path) as response:
                    self.assertEqual(response.status, 404)
        self.assertEqual(self.bvids, [])

    async def test_source_coalesces_concurrent_and_recent_matching_requests(self):
        async def requested_source():
            async with self.client.get("/bilibili/vod/BV1B7411m7LV/2/source?room=room01") as response:
                self.assertEqual(response.status, 200)
                return await response.json()

        want = {"src": self.video_url, "duration": 62}
        self.assertEqual(await asyncio.gather(*(requested_source() for _ in range(8))), [want] * 8)
        self.assertEqual(await requested_source(), want)
        self.assertEqual(self.bvids, ["BV1B7411m7LV"])
        self.assertEqual(len(self.playback_requests), 1)

    async def test_source_rejects_expired_cdn_address(self):
        self.playback["data"]["durl"][0]["url"] = "https://node.bilivideo.com/video.mp4?deadline=1"
        async with self.client.get("/bilibili/vod/BV1B7411m7LV/2/source?room=room01") as response:
            self.assertEqual(response.status, 502)

    async def test_unknown_part_and_video_return_not_found(self):
        async with self.client.get("/bilibili/vod/BV1B7411m7LV/3") as response:
            self.assertEqual(response.status, 404)
        self.metadata = {"code": -404}
        async with self.client.get("/bilibili/vod/BV1B7411m7LV/1") as response:
            self.assertEqual(response.status, 404)

    async def test_rejects_invalid_video_id_and_page_before_requesting_metadata(self):
        for suffix in ("invalid/1", "BV1B7411m7LV/0", "BV1B7411m7LV/10000", "BV1B7411m7LV/1e2"):
            with self.subTest(suffix=suffix):
                async with self.client.get(f"/bilibili/vod/{suffix}") as response:
                    self.assertEqual(response.status, 404)
        self.assertEqual(self.bvids, [])

    async def test_upstream_errors_return_bad_gateway(self):
        for metadata in (
            {"code": -412},
            {"code": 0, "data": {"1": 590}},
            {"code": 0, "data": [{"page": 1, "duration": -1}]},
            {"code": 0, "data": [], "padding": " " * MAX_PAGE_BYTES},
        ):
            with self.subTest(code=metadata["code"], data=metadata.get("data")):
                self.metadata = metadata
                async with self.client.get("/bilibili/vod/BV1B7411m7LV/1") as response:
                    self.assertEqual(response.status, 502)
