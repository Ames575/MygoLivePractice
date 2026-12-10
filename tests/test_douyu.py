import asyncio
import unittest
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

from server.app import create_app


class DouyuAliasTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.lookups = []
        self.release_lookup = asyncio.Event()
        self.lookups_started = asyncio.Event()

        async def upstream(request):
            alias = request.match_info["alias"]
            self.lookups.append((request.method, alias))
            if alias == "45977":
                return web.Response(text="<head><title> 测试 &amp; 合奏   直播 </title></head>", content_type="text/html")
            if alias.startswith("slow"):
                if len(self.lookups) == 2:
                    self.lookups_started.set()
                await self.release_lookup.wait()
            redirects = {
                "yyf": "/45977",
                "slowone": "/45977",
                "slowtwo": "/45977",
                "external": "https://elsewhere.example/45977",
                "networkpath": "//www.douyu.com/45977",
                "query": "/45977?other=1234",
            }
            if alias in redirects:
                return web.Response(status=302, headers={"Location": redirects[alias]})
            if alias == "down":
                return web.Response(status=502)
            if alias == "notredirecting":
                return web.Response(status=200, headers={"Location": "/45977"})
            return web.Response(status=404)

        provider = web.Application()
        provider.router.add_route("*", "/{alias}", upstream)
        upstream_server = TestServer(provider)
        await upstream_server.start_server()
        self.addAsyncCleanup(upstream_server.close)
        self.enterContext(patch("server.douyu.DOUYU_ORIGIN", upstream_server.make_url("/").origin()))
        self.client = TestClient(TestServer(create_app()))
        self.addAsyncCleanup(self.client.close)
        await self.client.start_server()

    async def test_alias_comes_from_single_head_without_following_redirect(self):
        async with self.client.get("/douyu/live/yyf") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.json(), {"room_id": "45977"})
            self.assertEqual(response.headers["Cache-Control"], "public, max-age=60")
        self.assertEqual(self.lookups, [("HEAD", "yyf")])

    async def test_reads_title_from_a_numeric_room_page(self):
        async with self.client.get("/douyu/title/live/45977") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.json(), {"title": "测试 & 合奏 直播"})
        async with self.client.get("/douyu/title/live/yyf") as response:
            self.assertEqual(response.status, 404)
        self.assertEqual(self.lookups, [("GET", "45977")])

    async def test_rejects_non_aliases_before_upstream_lookup(self):
        for alias in ("12345", "-first", "zh%C4%81ng", "x%2Fy", "a" * 41):
            with self.subTest(alias=alias):
                async with self.client.get(f"/douyu/live/{alias}") as response:
                    self.assertEqual(response.status, 404)
        self.assertEqual(self.lookups, [])

    async def test_rejects_unresolved_or_non_room_redirect(self):
        for alias in ("missing", "external", "networkpath", "query", "notredirecting"):
            with self.subTest(alias=alias):
                async with self.client.get(f"/douyu/live/{alias}") as response:
                    self.assertEqual(response.status, 404)
        self.assertEqual(len(self.lookups), 5)

    async def test_upstream_error_returns_bad_gateway(self):
        async with self.client.get("/douyu/live/down") as response:
            self.assertEqual(response.status, 502)

    async def test_saturation_leaves_connection_capacity_for_other_platform(self):
        async def get_status(alias):
            async with self.client.get(f"/douyu/live/{alias}") as response:
                return response.status

        first = asyncio.create_task(get_status("slowone"))
        second = asyncio.create_task(get_status("slowtwo"))
        try:
            await asyncio.wait_for(self.lookups_started.wait(), timeout=1)
            self.assertEqual(await get_status("slowthree"), 503)
        finally:
            self.release_lookup.set()
            self.assertEqual(await asyncio.gather(first, second), [200, 200])
        self.assertNotIn(("HEAD", "slowthree"), self.lookups)
