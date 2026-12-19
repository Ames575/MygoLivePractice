from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[1]


class InterfaceCopy(HTMLParser):
    """Mirror the initial UI text and attribute bindings in language-static.js."""

    def __init__(self):
        super().__init__()
        self.copy = set()
        self.body = False
        self.ignore_until = None

    def add(self, text):
        if text and re.search(r"[\u3400-\u9fff]", text):
            self.copy.add(text.strip())

    def handle_starttag(self, tag, attrs):
        if tag == "body":
            self.body = True
        if not self.body or self.ignore_until:
            return
        if tag in ("noscript", "script", "style") or dict(attrs).get("id") in ("chatQuick", "langBtn"):
            self.ignore_until = tag
            return
        for key, value in attrs:
            if key in ("title", "alt", "placeholder", "aria-label", "aria-description", "label"):
                self.add(value)

    def handle_endtag(self, tag):
        if tag == self.ignore_until:
            self.ignore_until = None
        if tag == "body":
            self.body = False

    def handle_data(self, data):
        if self.body and not self.ignore_until:
            self.add(data)


class LanguageTests(unittest.TestCase):
    def test_japanese_static_copy(self):
        parser = InterfaceCopy()
        parser.feed((ROOT / "index.html").read_text(encoding="utf-8"))
        module = (ROOT / "assets/language-static.js").read_text(encoding="utf-8")
        labels, _ = json.JSONDecoder().raw_decode(module.split("const labels = ", 1)[1])
        self.assertIn("设置", parser.copy)
        shared = {"左手", "右手", "🦚 孔雀", "迷子でもいい、迷子でも進め。"}
        shared.update(f"{beats} 拍" for beats in ("—", 2, 4, 8, 16, 32))
        self.assertEqual(sorted(parser.copy - shared - labels.keys()), [], "Missing Japanese labels")
        self.assertTrue(all(value.strip() for value in labels.values()))
