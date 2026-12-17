import base64
from io import BytesIO
import unittest

from PIL import Image

from server.mobile_textures import resize_webp, shrink_inline_textures


def webp(size):
    image = Image.new("RGBA", size, (220, 100, 80, 0))
    image.paste((20, 100, 225, 134), (size[0] // 2, 0, size[0], size[1]))
    data = BytesIO()
    image.save(data, format="WEBP", lossless=True)
    return data.getvalue()


class MobileTextureTests(unittest.TestCase):
    def test_small_images_keep_original_content_hash(self):
        for size in ((1024, 1024), (320, 480)):
            data = webp(size)
            self.assertEqual(resize_webp(data), data)

    def test_resize_preserves_alpha_and_aspect_ratio(self):
        for original, target in [((2048, 2048), (1024, 1024)),
                                 ((1064, 504), (1024, 485)),
                                 ((300, 1200), (256, 1024))]:
            with self.subTest(original=original):
                data = webp(original)
                result = resize_webp(data)
                self.assertEqual(result, resize_webp(data))
                with Image.open(BytesIO(result)) as image:
                    self.assertEqual(image.format, "WEBP")
                    self.assertEqual(image.size, target)
                    self.assertEqual(image.mode, "RGBA")
                    self.assertEqual(image.getpixel((1, 1))[3], 0)
                    self.assertEqual(image.getpixel((image.width - 2, 1))[3], 134)

    def test_only_inline_webp_values_change(self):
        large = webp((2048, 512))
        small = base64.b64encode(webp((32, 64)))
        wav = base64.b64encode(b"RIFF\x10\x00\x00\x00WAVEfmt ")
        template = (
            b'const kit={"textures":{"PR_mic":"%s","PR_bass":"%s"}};\n'
            b'window.mayoSet={"logo": "%s"};\nconst data="%s";\n'
            b"const url='data:image/webp;base64,'+assets.tex[key];"
        )
        source = base64.b64encode(large)
        reduced = base64.b64encode(resize_webp(large))
        self.assertNotEqual(source, reduced)
        self.assertEqual(
            shrink_inline_textures(template % (source, small, source, wav)),
            template % (reduced, small, reduced, wav),
        )

    def test_rejects_invalid_webp(self):
        with self.assertRaises(OSError):
            resize_webp(b"RIFF\x00\x00\x00\x00WEBP")
