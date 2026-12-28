import asyncio
import base64
from functools import partial
import gzip
from hashlib import sha256
from pathlib import Path
from shutil import rmtree
from tempfile import TemporaryDirectory
import threading
import unittest
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

from server import concert_assets as assets
from server import stage_integrity
from tests.test_concert_assets import bundle
from tests.test_mobile_textures import webp


class StageRecoveryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.object(assets, "TemporaryDirectory", partial(TemporaryDirectory, dir=self.root)))
        self.bundle = self.root / "mayoiuta.local.js"
        self.bundle.write_bytes(bundle())
        app = web.Application()
        self.manifest = assets.register_stage_assets(app, self.bundle)
        self.client = await self.enterAsyncContext(TestClient(TestServer(app)))
        self.out, = self.root.glob("mygo-stage-*")
        self.texture = self.manifest["textures"][0]
        self.script = self.manifest["script"]
        self.motion = self.manifest["motion"][0]

    def path(self, url):
        return self.out / Path(url).name

    async def check_part(self, url):
        async with self.client.get(url) as response:
            self.assertEqual(response.status, 200)
            self.assertIn("immutable", response.headers["Cache-Control"])
            self.assertIn(sha256(await response.read()).hexdigest()[:24], url)

    def block_build(self):
        # Hold the worker while the loop handles other requests and cancellation.
        loop = asyncio.get_running_loop()
        started = asyncio.Event()
        proceed = threading.Event()
        original = assets._build

        def slow_build(source, out):
            loop.call_soon_threadsafe(started.set)
            if not proceed.wait(timeout=4):
                raise TimeoutError("Rebuild blocked the event loop")
            return original(source, out)

        self.addCleanup(proceed.set)
        mock = self.enterContext(patch.object(assets, "_build", side_effect=slow_build))
        return started, proceed, mock

    async def test_missing_directory_concurrent_requests_share_one_repair(self):
        original = {f.name: f.read_bytes() for f in self.out.iterdir()}
        rmtree(self.out)
        started, proceed, build = self.block_build()
        requests = asyncio.gather(*(self.check_part(url) for url in [self.script, self.texture, self.motion] * 5))
        try:
            await asyncio.wait_for(started.wait(), 2)
            async with self.client.get("/assets/concert/bad") as response:
                self.assertEqual(response.status, 404)
            self.assertFalse(requests.done())
        finally:
            proceed.set()
        await requests
        build.assert_called_once()
        self.assertEqual({f.name: f.read_bytes() for f in self.out.iterdir()}, original)
        self.assertEqual(self.bundle.read_bytes(), bundle())
        self.assertFalse(list(self.root.glob("mygo-repair-*")))

    async def test_missing_file_and_missing_gzip_are_both_repaired(self):
        path = self.path(self.script)
        original = path.stat().st_ino
        self.path(self.texture).unlink()
        await self.check_part(self.texture)
        self.path(self.script + ".gz").unlink()
        async with self.client.get(self.script, headers={"Accept-Encoding": "gzip"},
                                   auto_decompress=False) as response:
            self.assertEqual(response.headers.get("Content-Encoding"), "gzip")
            self.assertEqual(gzip.decompress(await response.read()), path.read_bytes())
        self.assertEqual(path.stat().st_ino, original)

    async def test_same_length_damage_repaired_including_precompressed_script(self):
        for url in (self.motion, self.texture, self.script, self.script + ".gz"):
            with self.subTest(url=url):
                path = self.path(url)
                original = path.read_bytes()
                path.write_bytes(bytes([original[0] ^ 1]) + original[1:])
                await self.check_part(url.removesuffix(".gz"))
                self.assertEqual(path.read_bytes(), original)

    async def test_equal_length_damage_no_cache_when_source_unavailable(self):
        path = self.path(self.motion)
        path.write_bytes(b"x" * path.stat().st_size)
        self.bundle.write_bytes(b"invalid")
        async with self.client.get(self.motion) as response:
            self.assertEqual(response.status, 503)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertEqual(response.headers["Retry-After"], "1")
        await self.check_part(self.texture)
        self.bundle.write_bytes(bundle())
        await self.check_part(self.motion)

    def test_same_tick_overwrite_is_detected_even_on_a_late_first_request(self):
        path = self.path(self.motion)
        original = path.read_bytes()
        stamp = stage_integrity._stamp(path)
        now = max(stamp[3:])
        with patch.object(stage_integrity, "_stamp", return_value=stamp), \
                patch.object(stage_integrity, "time_ns", return_value=now) as clock:
            for early_read in (False, True):
                with self.subTest(early_read=early_read):
                    clock.return_value = now
                    path.write_bytes(original)
                    part = stage_integrity.PublishedPart.capture(path)
                    if early_read:
                        self.assertTrue(part.matches(path))
                    path.write_bytes(b"x" * len(original))
                    clock.return_value += 2_000_000_000
                    self.assertFalse(part.matches(path))
                    path.write_bytes(original)
                    with patch.object(stage_integrity, "_digest", wraps=stage_integrity._digest) as digest:
                        self.assertTrue(part.matches(path))
                        self.assertTrue(part.matches(path))
                        digest.assert_called_once_with(path)

    async def test_mobile_script_and_textures_restore_together(self):
        source = base64.b64encode(webp((2048, 1024)))
        self.bundle.write_bytes(bundle(texture=source) + b'const props={"face":"' + source + b'"};')
        app = web.Application()
        stage = assets.register_stage_assets(app, self.bundle)
        mobile = stage["mobile"]
        self.assertNotEqual(mobile["textures"], stage["textures"])
        client = await self.enterAsyncContext(TestClient(TestServer(app)))
        folder, = [item for item in self.root.glob("mygo-stage-*") if item != self.out]
        reduced = folder / Path(mobile["textures"][0]).name
        script = folder / Path(mobile["script"]).name
        inline = base64.b64encode(reduced.read_bytes())
        for data in [mobile["textures"][0].encode(), inline]:
            self.assertIn(data, script.read_bytes())
        self.assertNotIn(source, script.read_bytes())
        self.assertIn(source, (folder / Path(stage["script"]).name).read_bytes())
        reduced.unlink()
        script.unlink()
        with patch.object(assets, "_build", wraps=assets._build) as build:
            for url in [mobile["textures"][0], mobile["script"], stage["textures"][0]]:
                async with client.get(url) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn(sha256(await response.read()).hexdigest()[:24], url)
            build.assert_called_once()

    async def test_desktop_only_install_remains_repairable(self):
        app = web.Application()
        with patch.object(assets, "_mobile_layout", side_effect=OSError("encoder unavailable")):
            original = assets.register_stage_assets(app, self.bundle)
        self.assertNotIn("mobile", original)
        client = await self.enterAsyncContext(TestClient(TestServer(app)))
        folder, = [item for item in self.root.glob("mygo-stage-*") if item != self.out]
        rmtree(folder)
        with patch.object(assets, "_mobile_layout") as mobile:
            async with client.get(original["script"]) as response:
                self.assertEqual(response.status, 200)
                self.assertIn(sha256(await response.read()).hexdigest()[:24], original["script"])
            mobile.assert_not_called()

    async def test_unlisted_404_is_not_cached_or_a_repair_trigger(self):
        url = "/assets/concert/" + "a" * 24 + ".bin"
        self.path(url).write_bytes(b"not published")
        self.path(self.texture).unlink()
        with patch.object(assets, "_build") as build:
            for unknown in [url, self.script + ".gz", self.texture.replace(".webp", ".bin")]:
                async with self.client.get(unknown) as response:
                    self.assertEqual(response.status, 404)
                    self.assertEqual(response.headers.get("Cache-Control"), "no-store")
            await self.check_part(self.motion)
            build.assert_not_called()

    async def test_failed_repair_preserves_current_urls_and_is_retryable(self):
        self.path(self.texture).unlink()
        before = {f.name: f.read_bytes() for f in self.out.iterdir()}
        for data in [b"", b"bad loader", bundle(pose=b"different")]:
            self.bundle.write_bytes(data)
            async with self.client.get(self.texture) as response:
                self.assertEqual(response.status, 503)
                self.assertEqual(response.headers.get("Cache-Control"), "no-store")
            await self.check_part(self.motion)
            self.assertEqual({f.name: f.read_bytes() for f in self.out.iterdir()}, before)
        self.bundle.write_bytes(bundle())
        await self.check_part(self.texture)

    async def test_disconnect_and_cleanup_wait_for_repair(self):
        rmtree(self.out)
        started, proceed, build = self.block_build()
        request = asyncio.create_task(self.check_part(self.script))
        await asyncio.wait_for(started.wait(), 2)
        request.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await request
        close = asyncio.create_task(self.client.close())
        try:
            await asyncio.sleep(.05)
            self.assertFalse(close.done())
        finally:
            proceed.set()
        await asyncio.wait_for(close, 3)
        build.assert_called_once()
        self.assertFalse(self.out.exists())
        self.assertFalse(list(self.root.glob("mygo-repair-*")))
