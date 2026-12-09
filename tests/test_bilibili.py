import json
import unittest

from server.bilibili import room_id_from_page


class BilibiliLivePageTests(unittest.TestCase):
    def test_event_url_uses_main_broadcast_and_keeps_explicit_feed(self):
        event = {"layerTree": [{"slots": [{"children": [
            {"name": "EraImage", "props": {"roomId": "1234"}},
            {"name": "EraLiveNonRevenuePlayer", "props": {"roomsConfig": [
                {"roomId": "21622811", "tabText": None},
                {"roomId": "21622808", "tabText": "纯净流"},
            ]}},
        ]}]}]}
        page = f"<script>window.__BILIACT_EVAPAGEDATA__ = {json.dumps(event)}\nwindow.other = {{}}</script>"
        self.assertEqual(room_id_from_page(page, "35"), "21622811")
        self.assertEqual(room_id_from_page(page, "21622808"), "21622808")

    def test_normal_room_resolves_short_url_to_room_id(self):
        room = {"roomInitRes": {"code": 0, "data": {"short_id": 1234, "room_id": 9196015}}}
        page = f"<script>window.__NEPTUNE_IS_MY_WAIFU__={json.dumps(room)}</script>"
        self.assertEqual(room_id_from_page(page, "1234"), "9196015")

    def test_unavailable_metadata_has_no_room_id(self):
        page = '<script>window.__NEPTUNE_IS_MY_WAIFU__={"roomInitRes":{"code":-404}}</script>'
        self.assertIsNone(room_id_from_page(page, "35"))
