import base64
import gzip
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import zlib

from aiohttp.test_utils import TestClient, TestServer

from server.app import create_app


WEBP = b"UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA"
POSE = zlib.compress(b"pose")


def bundle(pose=POSE, texture=WEBP):
    return (
        b'/* 489 */\nwindow.nativeSource={"actors":{"Test":{"pose":"' + base64.b64encode(pose) +
        b'"}},"tex":{"materials/face.webp":"' + texture + b'"}};\n'
        b"const maps={},loader=new T.TextureLoader();\n"
        b"const unpack=txt=>{return atob(txt)};\n"
        b"const image=key=>'data:image/webp;base64,'+assets.tex[key];\n"
    )


class ConcertAssetTests(unittest.IsolatedAsyncioTestCase):
    async def install(self, data):
        directory = Path(self.enterContext(TemporaryDirectory()))
        (directory / "mayoiuta.local.js").write_bytes(data)
        (directory / "迷星叫.mp3").write_bytes(b"ID3")
        app = create_app(mayoiuta_dir=directory)
        client = await self.enterAsyncContext(TestClient(TestServer(app)))
        async with client.get("/music/playlist.js") as response:
            manifest = await response.text()
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            track = json.loads(manifest.split("const tracks = ")[1].split(";")[0])[0]
        # Even an optimized installation must serve the unaltered legacy bundle.
        async with client.get("/assets/mayoiuta.local.js?v=" + track["version"]) as response:
            self.assertEqual(await response.read(), data)
            self.assertIn("immutable", response.headers["Cache-Control"])
        return client, track.get("stage")

    async def test_content_addressed_parts_and_gzip(self):
        client, stage = await self.install(bundle())
        texture, = stage["textures"]
        motion, = stage["motion"]
        script = stage["script"]
        for url, expected in [(texture, base64.b64decode(WEBP)), (motion, POSE), (script, None)]:
            async with client.get(url, headers={"Accept-Encoding": "identity"}) as response:
                self.assertEqual(response.status, 200)
                data = await response.read()
                self.assertIn(sha256(data).hexdigest()[:24], url)
                if expected is not None:
                    self.assertEqual(data, expected)
                else:
                    self.assertNotIn(WEBP, data)
                    self.assertNotIn(base64.b64encode(POSE), data)
                    plain = data
                self.assertIn("immutable", response.headers["Cache-Control"])
                tag = response.headers["ETag"]
            async with client.get(url, headers={"Accept-Encoding": "identity", "If-None-Match": tag}) as response:
                self.assertEqual(response.status, 304)
        async with client.get(script, headers={"Accept-Encoding": "gzip"}, auto_decompress=False) as response:
            self.assertEqual(response.headers["Content-Encoding"], "gzip")
            self.assertIn("Accept-Encoding", response.headers["Vary"])
            self.assertEqual(gzip.decompress(await response.read()), plain)

    async def test_only_new_content_gets_a_new_url(self):
        _, first = await self.install(bundle())
        _, same = await self.install(bundle())
        _, changed = await self.install(bundle(pose=zlib.compress(b"new pose")))
        self.assertEqual(first, same)
        self.assertNotEqual(first["motion"], changed["motion"])
        self.assertEqual(first["textures"], changed["textures"])

    async def test_only_listed_parts_are_public(self):
        client, stage = await self.install(bundle())
        for url in (stage["script"] + ".gz", stage["textures"][0].replace(".webp", ".bin"),
                    "/assets/concert/" + "a" * 24 + ".bin", "/assets/concert/face.webp"):
            async with client.get(url) as response:
                self.assertEqual(response.status, 404, url)

    async def test_unknown_or_damaged_bundle_uses_original_only(self):
        for data in (b"/* different loader */", bundle(texture=b"YWJj"), bundle(texture=b"A"),
                     bundle().replace(b'{"materials/face.webp"', b'{"bad.webp":"!","materials/face.webp"')):
            with self.subTest(data=data[:20]):
                client, stage = await self.install(data)
                self.assertIsNone(stage)
                async with client.get("/assets/concert/" + sha256(POSE).hexdigest()[:24] + ".bin") as response:
                    self.assertEqual(response.status, 404)
