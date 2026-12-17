"""Build reduced WebP textures for the mobile stage, one image at a time."""

import base64
from io import BytesIO
import re

from PIL import Image


_MAX_SIDE = 1024
# The native runtime stores prop maps and the logo as quoted base64 values.
# RIFF, four size bytes and WEBP encode to UklGR......XRUJQ. Ignore unrelated
# binary data, including other RIFF formats, without parsing or rewriting JS.
_INLINE_WEBP = re.compile(rb'"(UklGR[A-Za-z0-9+/]{6}XRUJQ[A-Za-z0-9+/]*={0,2})"')


def resize_webp(data: bytes) -> bytes:
    """Keep small originals byte-for-byte so they share the desktop cache."""
    with Image.open(BytesIO(data), formats=["WEBP"]) as image:
        if max(image.size) <= _MAX_SIDE:
            return data
        if image.is_animated:
            raise ValueError("Expected a static stage texture")
        image.thumbnail((_MAX_SIDE, _MAX_SIDE), Image.Resampling.LANCZOS)
        output = BytesIO()
        image.save(output, format="WEBP", quality=93, method=2)
        return output.getvalue()


def shrink_inline_textures(runtime: bytes) -> bytes:
    """Resize embedded instrument and backdrop maps, leaving all other code intact."""
    def replace(match):
        data = base64.b64decode(match[1], validate=True)
        resized = resize_webp(data)
        if resized == data:
            return match[0]
        return b'"' + base64.b64encode(resized) + b'"'

    return _INLINE_WEBP.sub(replace, runtime)
