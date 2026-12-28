import asyncio
import unittest
from unittest.mock import patch

from aiohttp import WSMsgType, WSServerHandshakeError
from aiohttp.test_utils import TestClient, TestServer

from server.app import create_app


ROOM = "realtime:live_room_blue01"
OTHER_ROOM = "realtime:live_room_red02"


class ServerTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = TestClient(TestServer(create_app()))
        self.addAsyncCleanup(self.client.close)
        await self.client.start_server()
        self.origin = str(self.client.make_url("/").origin())

    async def connect(self):
        return await self.client.ws_connect("/realtime", headers={"Origin": self.origin})

    async def send(self, ws, topic, event, payload, ref):
        await ws.send_json({"topic": topic, "event": event, "payload": payload, "ref": ref})

    async def next_event(self, ws, event, topic):
        message = await ws.receive_json(timeout=3)
        self.assertEqual(message["event"], event, message)
        if topic is not None:
            self.assertEqual(message["topic"], topic, message)
        return message

    async def assert_reply(self, ws, topic, ref, status="ok"):
        message = await self.next_event(ws, "phx_reply", topic)
        self.assertEqual(message["ref"], ref)
        self.assertEqual(message["payload"]["status"], status)

    async def join(self, ws, player, topic=ROOM, status="ok"):
        payload = {
            "config": {
                "broadcast": {"ack": False, "self": False},
                "presence": {"key": player},
                "private": False,
            }
        }
        await self.send(ws, topic, "phx_join", payload, "1")
        await self.assert_reply(ws, topic if status == "ok" else None, "1", status)

    async def track(self, ws, player, name, topic=ROOM):
        payload = {
            "type": "presence",
            "event": "track",
            "payload": {"pid": player, "n": name, "c": "#77bbdd", "t0": 1000},
        }
        await self.send(ws, topic, "presence", payload, "2")

    async def assert_presence(self, ws, names, topic=ROOM):
        message = await self.next_event(ws, "presence_state", topic)
        state = message["payload"]
        self.assertEqual(set(state), set(names))
        for player, name in names.items():
            self.assertEqual(len(state[player]["metas"]), 1)
            metadata = state[player]["metas"][0]
            self.assertEqual(metadata["pid"], player)
            self.assertEqual(metadata["n"], name)
            self.assertEqual(metadata["c"], "#77bbdd")

    async def heartbeat(self, ws, ref):
        await self.send(ws, "phoenix", "heartbeat", {}, ref)
        await self.assert_reply(ws, "phoenix", ref)

    async def test_clock_negotiation_and_heartbeat(self):
        for capabilities in ((), ("room_clock",)):
            ws = await self.connect()
            joined = await self.join_circle(ws, "modern" if capabilities else "legacy", capabilities)
            await self.send(ws, "phoenix", "heartbeat", {"received": -1, "sent": -1}, "sync")
            reply = await self.next_event(ws, "phx_reply", "phoenix")
            self.assertEqual(reply["ref"], "sync")
            for result in (joined, reply["payload"]["response"]):
                if capabilities:
                    clock = result["clock"]
                    self.assertGreater(clock["received"], 0)
                    self.assertGreaterEqual(clock["sent"], clock["received"])
                else:
                    self.assertNotIn("clock", result)

    async def test_synced_actions_and_late_join_share_one_phase(self):
        capabilities = ("circle_v2", "room_clock")
        host, guest = await self.open_room(capabilities)
        motion = {"id": "call-offbeat-hop", "at": 4930, "start": 4700, "bpm": 140, "clock": "room"}

        async def relay(action):
            await self.send(host, ROOM, "broadcast", {"event": "act", "payload": action}, "act")
            return await self.wait_circle(guest, action["k"])

        with patch("server.realtime.now_ms", return_value=5000):
            for at, expected in [(4880, 4880), (8000, 5000), (1000, 5000), ("invalid", 5000)]:
                self.assertEqual((await relay({"k": "j0", "at": at}))["at"], expected)
            live = await relay({"k": "wmotion", "motion": motion})
        self.assertEqual(live["motion"], {**motion, "at": 5000})
        # First guest arrives before the sender's delayed presence flush.
        late = await self.connect()
        await self.join_circle(late, "late", capabilities)
        await self.track_player(late, "late")
        snapshot = await self.next_event(late, "presence_state", ROOM)
        self.assertEqual(snapshot["payload"]["phost"]["metas"][0]["motion"], live["motion"])
        await self.send(host, ROOM, "presence", {
            "event": "track", "payload": {"n": "updated", "motion": motion},
        }, "track")
        snapshot = await self.next_event(late, "presence_state", ROOM)
        self.assertEqual(snapshot["payload"]["phost"]["metas"][0]["motion"], live["motion"])

    async def test_legacy_presence_uses_duration_only(self):
        ws = await self.connect()
        await self.join_circle(ws, "old")
        motion = {"id": "raisnake", "at": 900000, "start": 899750, "bpm": 140}
        with patch("server.realtime.now_ms", return_value=10000):
            await self.send(ws, ROOM, "presence", {"event": "track", "payload": {"motion": motion}}, "2")
            state = await self.next_event(ws, "presence_state", ROOM)
        self.assertEqual(state["payload"]["old"]["metas"][0]["motion"], {
            **motion, "at": 10000, "start": 9750, "clock": "room",
        })

    async def test_circle_action_and_late_join_snapshot(self):
        host, guest = await self.connect(), await self.connect()
        motion = {"id": "raisnake", "at": 3100, "start": 3000, "bpm": 140, "circleId": "round-1"}
        round_state = {
            "id": "round-1", "rev": 1, "by": "phost", "owner": "phost", "name": "Host",
            "members": ["phost"], "count": 1, "spawns": [3000], "acks": ["open-1"],
            "arrivals": [{"at": 3000, "angle": 1, "x": 1, "z": 4, "distance": 2, "finish": 3500}],
            "run": motion, "runOwner": "phost", "baseline": 0,
        }
        for ws, player in ((host, "phost"), (guest, "pguest")):
            config = {"config": {"presence": {"key": player}}, "capabilities": ["circle_v1"]}
            await self.send(ws, ROOM, "phx_join", config, "1")
            reply = await self.next_event(ws, "phx_reply", ROOM)
            self.assertIn("circle_v1", reply["payload"]["response"]["capabilities"])
            room_meta = {"motion": motion, "round": round_state} if player == "phost" else {}
            await self.send(ws, ROOM, "presence", {
                "event": "track", "payload": {"pid": player, "n": player, **room_meta},
            }, "2")
            state = await self.next_event(ws, "presence_state", ROOM)
            self.assertEqual(state["payload"]["phost"]["metas"][0]["round"], round_state)
            if player == "pguest":
                await self.next_event(host, "presence_state", ROOM)

        cut = {**motion, "id": "romance", "at": 3200, "start": 3200}
        await self.send(host, ROOM, "broadcast", {
            "event": "act", "payload": {"k": "wmotion", "motion": cut},
        }, "3")
        action = await self.next_event(guest, "broadcast", ROOM)
        relayed = action["payload"]["payload"]
        self.assertEqual(relayed["k"], "wmotion")
        self.assertEqual(relayed["f"], "phost")
        # The relay rebases the leader's timestamps onto its own clock and
        # announces that clock, so a viewer with a skewed clock can convert.
        self.assertIsInstance(relayed["snow"], int)
        self.assertEqual(relayed["motion"]["at"], relayed["snow"])
        self.assertEqual(relayed["motion"]["start"] - cut["start"], relayed["snow"] - cut["at"])
        self.assertEqual(relayed["motion"]["id"], cut["id"])

    async def test_static_page_and_health(self):
        async with self.client.get("/") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.content_type, "text/html")
            self.assertIn("<!doctype html>", (await response.text()).lower())
        async with self.client.get("/healthz") as response:
            self.assertEqual(response.status, 200)

    async def test_directory_lists_only_rooms_with_tracked_players(self):
        async with TestClient(TestServer(create_app(2))) as client:
            origin = str(client.make_url("/").origin())
            host, guest, pending = [await client.ws_connect("/realtime", headers={"Origin": origin}) for _ in range(3)]

            async def assert_rooms(expected):
                async with client.get("/rooms") as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.headers["Cache-Control"], "no-store")
                    self.assertEqual(await response.json(), {"rooms": expected})

            blue = {"code": "blue01", "players": 1, "max_players": 2}
            red = {"code": "red02", "players": 1, "max_players": 2}
            await self.join(host, "phost")
            await self.join(guest, "pguest")
            await self.join(pending, "pother", OTHER_ROOM)
            await assert_rooms([])

            await self.track(host, "phost", "Host")
            await self.assert_presence(host, {"phost": "Host"})
            await self.assert_presence(guest, {"phost": "Host"})
            await assert_rooms([blue])

            await self.track(guest, "pguest", "Guest")
            names = {"phost": "Host", "pguest": "Guest"}
            await self.assert_presence(host, names)
            await self.assert_presence(guest, names)
            await self.track(pending, "pother", "Other", OTHER_ROOM)
            await self.assert_presence(pending, {"pother": "Other"}, OTHER_ROOM)
            await assert_rooms([{**blue, "players": 2}, red])

            await guest.close()
            await self.assert_presence(host, {"phost": "Host"})
            await assert_rooms([blue, red])

            await self.send(host, ROOM, "phx_leave", {}, "3")
            self.assertEqual((await host.receive(timeout=3)).type, WSMsgType.CLOSE)
            await assert_rooms([red])

    async def test_directory_join_rejects_missing_or_untracked_rooms(self):
        config = {"config": {"presence": {"key": "pguest"}}, "join_existing": True}

        async def assert_room_closed():
            guest = await self.connect()
            await self.send(guest, ROOM, "phx_join", config, "1")
            reply = await self.next_event(guest, "phx_reply", ROOM)
            self.assertEqual(reply["payload"], {"status": "error", "response": {"reason": "room_closed"}})
            await guest.close()

        await assert_room_closed()
        host = await self.connect()
        await self.join(host, "phost")
        await assert_room_closed()

        await self.track(host, "phost", "Host")
        await self.assert_presence(host, {"phost": "Host"})
        guest = await self.connect()
        await self.send(guest, ROOM, "phx_join", config, "1")
        await self.assert_reply(guest, ROOM, "1")

    async def test_websocket_rejects_missing_or_foreign_origin(self):
        for headers in ({}, {"Origin": "https://example.com"}):
            with self.subTest(headers=headers):
                with self.assertRaises(WSServerHandshakeError) as result:
                    await self.client.ws_connect("/realtime", headers=headers)
                self.assertEqual(result.exception.status, 403)

    async def test_invalid_join_is_rejected(self):
        for topic, player in (("realtime:unrelated", "palice"), (ROOM, "")):
            with self.subTest(topic=topic, player=player):
                ws = await self.connect()
                await self.join(ws, player, topic, status="error")
                await ws.close()

    async def test_action_and_presence_are_scoped_to_the_room(self):
        alice, bob, outsider = [await self.connect() for _ in range(3)]
        await self.join(alice, "palice")
        await self.join(bob, "pbob")
        await self.join(outsider, "poutsider", OTHER_ROOM)
        await self.track(outsider, "poutsider", "Outsider", OTHER_ROOM)
        await self.assert_presence(outsider, {"poutsider": "Outsider"}, OTHER_ROOM)

        await self.track(alice, "palice", "Alice")
        await self.assert_presence(alice, {"palice": "Alice"})
        await self.assert_presence(bob, {"palice": "Alice"})

        await self.track(bob, "pbob", "Bob")
        names = {"palice": "Alice", "pbob": "Bob"}
        await self.assert_presence(alice, names)
        await self.assert_presence(bob, names)
        await self.heartbeat(bob, "3")
        await self.heartbeat(outsider, "3")

        action = {"f": "palice", "k": "j0", "p": 1.2, "d": 0.25}
        payload = {"type": "broadcast", "event": "act", "payload": action}
        await self.send(alice, ROOM, "broadcast", payload, "4")
        message = await self.next_event(bob, "broadcast", ROOM)
        self.assertEqual(message["payload"], payload)

        # A heartbeat reply must be the next frame on connections outside the relay.
        await self.heartbeat(alice, "5")
        await self.heartbeat(outsider, "5")

    async def test_leave_and_disconnect_update_presence(self):
        alice, bob, casey = [await self.connect() for _ in range(3)]
        expected_names = {}
        joined = []
        for ws, player, name in ((alice, "palice", "Alice"), (bob, "pbob", "Bob"), (casey, "pcasey", "Casey")):
            await self.join(ws, player)
            await self.track(ws, player, name)
            joined.append(ws)
            expected_names[player] = name
            for participant in joined:
                await self.assert_presence(participant, expected_names)

        await self.send(bob, ROOM, "phx_leave", {}, "3")
        await self.assert_presence(alice, {"palice": "Alice", "pcasey": "Casey"})
        await self.assert_presence(casey, {"palice": "Alice", "pcasey": "Casey"})

        await casey.close()
        await self.assert_presence(alice, {"palice": "Alice"})

    async def test_configured_room_capacity_above_twenty(self):
        limit = 22
        async with TestClient(TestServer(create_app(limit))) as client:
            origin = str(client.make_url("/").origin())

            async def try_join(player):
                ws = await client.ws_connect("/realtime", headers={"Origin": origin})
                config = {"config": {"presence": {"key": player}}}
                await self.send(ws, ROOM, "phx_join", config, "1")
                return (await self.next_event(ws, "phx_reply", ROOM))["payload"]

            for index in range(limit):
                self.assertEqual(await try_join(f"p{index}"), {
                    "status": "ok", "response": {"max_players": limit},
                })
            self.assertEqual((await try_join("overflow"))["response"]["reason"], "room_full")
            self.assertEqual((await try_join("p0"))["response"]["reason"], "player_in_use")

    async def join_circle(self, ws, player, capabilities=("circle_v2",)):
        config = {"config": {"presence": {"key": player}}, "capabilities": list(capabilities)}
        await self.send(ws, ROOM, "phx_join", config, "1")
        reply = await self.next_event(ws, "phx_reply", ROOM)
        self.assertEqual(reply["payload"]["status"], "ok")
        return reply["payload"]["response"]

    async def track_player(self, ws, player, name=None):
        await self.send(ws, ROOM, "presence", {
            "event": "track", "payload": {"pid": player, "n": name or player, "c": "#77bbdd", "t0": 1000},
        }, "2")

    async def wait_circle(self, ws, kind, tries=24):
        for _ in range(tries):
            message = await ws.receive_json(timeout=3)
            if message["event"] != "broadcast" or message["topic"] != ROOM:
                continue
            act = message["payload"]["payload"]
            if act.get("k") == kind:
                return act
        raise AssertionError(f"no {kind} circle frame")

    async def intent(self, ws, op, request, **fields):
        payload = {"k": "cintent", "op": op, "request": request, **fields}
        await ws.send_json({
            "topic": ROOM, "event": "broadcast",
            "payload": {"type": "broadcast", "event": "act", "payload": payload},
            "ref": "9",
        })

    async def open_room(self, capabilities=("circle_v2",)):
        host, guest = await self.connect(), await self.connect()
        await self.join_circle(host, "phost", capabilities)
        await self.track_player(host, "phost", "Host")
        await self.next_event(host, "presence_state", ROOM)
        await self.join_circle(guest, "pguest", capabilities)
        await self.track_player(guest, "pguest", "Guest")
        await self.next_event(host, "presence_state", ROOM)
        await self.next_event(guest, "presence_state", ROOM)
        return host, guest

    async def test_circle_wall_is_shared_and_scatter_is_idempotent(self):
        host, guest = await self.open_room()

        async def state_for_both():
            first = (await self.wait_circle(host, "cstate"))["round"]
            second = (await self.wait_circle(guest, "cstate"))["round"]
            self.assertEqual(first, second)
            return first

        await self.intent(host, "open", "open-wall", name="Host")
        await state_for_both()
        await self.intent(host, "wallStart", "empty-wall", id="open-wall")
        self.assertEqual((await self.wait_circle(host, "cdeny"))["reason"], "wall_empty")
        await self.intent(guest, "wallStart", "outsider-wall", id="open-wall")
        self.assertEqual((await self.wait_circle(guest, "cdeny"))["reason"], "not_member")

        await self.intent(guest, "join", "join-wall", id="open-wall")
        await state_for_both()
        await self.intent(guest, "wallStart", "guest-wall", id="open-wall")
        self.assertEqual((await self.wait_circle(guest, "cdeny"))["reason"], "not_owner")
        await self.intent(host, "wallStart", "wall-1", id="open-wall")
        started = (await state_for_both())["wall"]
        self.assertEqual([entry["pid"] for entry in started["members"]], ["phost"])
        self.assertNotIn("bpm", started)
        self.assertIsNone(started["stopAt"])

        late = await self.connect()
        await self.join_circle(late, "plate")
        await self.track_player(late, "plate", "Late")
        self.assertEqual((await self.wait_circle(late, "cstate"))["round"]["wall"], started)

        await self.intent(guest, "wallStop", "guest-stop", id="open-wall", wallId="wall-1")
        self.assertEqual((await self.wait_circle(guest, "cdeny"))["reason"], "not_owner")
        await self.intent(host, "wallStop", "wrong-wall", id="open-wall", wallId="older")
        self.assertEqual((await state_for_both())["wall"], started)

        await self.intent(guest, "wallJoin", "guest-opts-in", id="open-wall", wallId="wall-1")
        joined = (await state_for_both())["wall"]
        self.assertEqual([entry["pid"] for entry in joined["members"]], ["phost", "pguest"])
        self.assertIsNone(joined["members"][1]["leftAt"])
        await self.intent(guest, "wallLeave", "guest-opts-out", id="open-wall", wallId="wall-1")
        left = (await state_for_both())["wall"]
        self.assertIsNone(left["stopAt"])
        self.assertIsNone(left["members"][0]["leftAt"])
        self.assertIsNotNone(left["members"][1]["leftAt"])
        await self.intent(guest, "wallJoin", "guest-rejoins", id="open-wall", wallId="wall-1")
        rejoined = (await state_for_both())["wall"]
        self.assertIsNone(rejoined["members"][1]["leftAt"])
        self.assertEqual(rejoined["members"][1]["slotAt"], joined["members"][1]["slotAt"])
        await self.intent(host, "wallStop", "stop-wall", id="open-wall", wallId="wall-1")
        stopped = await state_for_both()
        self.assertGreaterEqual(stopped["wall"]["stopAt"], started["at"])
        self.assertEqual(stopped["wall"]["scatterMs"], 1700)
        await self.intent(host, "wallStop", "stop-wall", id="open-wall", wallId="wall-1")
        self.assertEqual((await self.wait_circle(host, "cstate"))["round"], stopped)
        await self.intent(guest, "wallLeave", "guest-leaves-during-scatter", id="open-wall", wallId="wall-1")
        guest_left = (await state_for_both())["wall"]
        self.assertEqual(guest_left["stopAt"], stopped["wall"]["stopAt"])
        self.assertIsNotNone(guest_left["members"][1]["leftAt"])
        await self.intent(host, "wallStart", "too-early", id="open-wall")
        self.assertEqual((await state_for_both())["wall"], guest_left)
        await self.intent(host, "dissolve", "dissolve-wall", id="open-wall")
        self.assertNotIn("wall", await state_for_both())

    async def test_circle_sway_consent_late_arrival_and_stop(self):
        host, guest = await self.open_room()
        await self.intent(host, "open", "open-1", name="Host")
        await self.wait_circle(host, "cstate")
        await self.wait_circle(guest, "cstate")
        await self.intent(guest, "swayStart", "not-in-circle", id="open-1")
        self.assertEqual((await self.wait_circle(guest, "cdeny"))["reason"], "not_member")

        await self.intent(host, "swayStart", "sway-1", id="open-1")
        sway = (await self.wait_circle(host, "cstate"))["round"]["sway"]
        self.assertEqual(sway["owner"], "phost")
        self.assertEqual(sway["yes"], ["phost"])
        self.assertGreater(sway["until"], sway["at"])

        await self.intent(guest, "join", "join-1", id="open-1", walk=True)
        joined = (await self.wait_circle(host, "cstate"))["round"]
        self.assertEqual(joined["walking"], ["pguest"])
        self.assertEqual(joined["sway"]["yes"], ["phost", "pguest"])
        self.assertEqual(joined["sway"]["arrivals"], ["pguest"])
        self.assertEqual(joined["sway"]["at"], sway["at"])
        await self.intent(guest, "arrived", "arrived-1", id="open-1")
        self.assertEqual((await self.wait_circle(host, "cstate"))["round"]["walking"], [])

        await self.intent(guest, "swayLeave", "stop-1", id="open-1")
        self.assertEqual((await self.wait_circle(host, "cstate"))["round"]["sway"]["yes"], ["phost"])
        await self.intent(guest, "swayJoin", "rejoin-1", id="open-1")
        self.assertEqual((await self.wait_circle(host, "cstate"))["round"]["sway"]["yes"], ["phost", "pguest"])
        await self.intent(host, "swayStop", "stop-2", id="open-1")
        self.assertIsNone((await self.wait_circle(host, "cstate"))["round"]["sway"])

    async def test_circle_sway_taps_accelerate_without_resetting_phase(self):
        host, guest = await self.open_room()
        await self.intent(host, "open", "open-1", name="Host")
        await self.wait_circle(host, "cstate")
        await self.intent(host, "swayTap", "tap-1", id="open-1")
        first = (await self.wait_circle(host, "cstate"))["round"]["sway"]
        self.assertAlmostEqual(first["speed"], 5.2)
        await asyncio.sleep(.16)
        await self.intent(host, "swayTap", "tap-2", id="open-1")
        second = (await self.wait_circle(host, "cstate"))["round"]["sway"]
        self.assertGreater(second["speed"], first["speed"])
        self.assertEqual(second["at"], first["at"])
        self.assertGreater(second["phase"], 0)
        self.assertGreater(second["end"], first["end"])
        self.assertGreater(second["until"], first["until"])
        await asyncio.sleep(.15)
        await self.intent(host, "swayTap", "tap-3", id="open-1")
        third = (await self.wait_circle(host, "cstate"))["round"]["sway"]
        self.assertGreater(third["speed"], second["speed"])
        self.assertGreater(third["phase"], second["phase"])

    async def test_circle_is_arbitrated_by_the_relay(self):
        host, guest = await self.open_room()

        await self.intent(host, "open", "open-1", name="Host")
        opened = await self.wait_circle(host, "cstate")
        self.assertEqual(opened["f"], "server")
        self.assertEqual(opened["round"]["id"], "open-1")
        self.assertEqual(opened["round"]["owner"], "phost")
        self.assertEqual(opened["round"]["members"], ["phost"])
        self.assertEqual(opened["round"]["rev"], 1)
        self.assertEqual(opened["round"]["by"], "server")
        self.assertEqual((await self.wait_circle(guest, "cstate"))["round"]["rev"], 1)

        # A second opener cannot fork the room into two circles.
        await self.intent(guest, "open", "open-2", name="Guest")
        denied = await self.wait_circle(guest, "cdeny")
        self.assertEqual(denied["reason"], "circle_exists")
        self.assertEqual(denied["request"], "open-2")

        await self.intent(guest, "join", "join-1", id="open-1", walk=True)
        joined = await self.wait_circle(host, "cstate")
        self.assertEqual(joined["round"]["members"], ["phost", "pguest"])
        self.assertEqual(joined["round"]["walking"], ["pguest"])

        await self.intent(guest, "add", "add-1", id="open-1")
        self.assertEqual((await self.wait_circle(guest, "cdeny"))["reason"], "not_owner")

        await self.intent(host, "add", "add-2", id="open-1",
                          arrival={"at": 1, "angle": 0.5, "x": 1.0, "z": 4.0, "distance": 2.0, "finish": 500})
        added = await self.wait_circle(guest, "cstate")
        self.assertEqual(added["round"]["count"], 1)
        self.assertEqual(len(added["round"]["spawns"]), 1)
        self.assertGreaterEqual(added["round"]["spawns"][0], 1)
        self.assertEqual(added["round"]["arrivals"][0]["angle"], 0.5)

        await self.intent(host, "dissolve", "dissolve-1", id="open-1")
        closed = await self.wait_circle(guest, "cstate")
        self.assertIsNone(closed["round"]["id"])
        self.assertGreater(closed["round"]["rev"], added["round"]["rev"])

    async def test_circle_retry_is_idempotent_and_stale_intents_are_rejected(self):
        host, guest = await self.open_room()

        await self.intent(host, "open", "open-1", name="Host")
        first = await self.wait_circle(host, "cstate")
        await self.intent(host, "open", "open-1", name="Host")
        replay = await self.wait_circle(host, "cstate")
        self.assertEqual(replay["round"]["rev"], first["round"]["rev"])

        await self.intent(guest, "join", "join-stale", id="another-circle")
        self.assertEqual((await self.wait_circle(guest, "cdeny"))["reason"], "stale_circle")

    async def test_circle_late_join_and_owner_handoff(self):
        host, guest = await self.open_room()
        await self.intent(host, "open", "open-1", name="Host")
        await self.wait_circle(host, "cstate")
        await self.wait_circle(guest, "cstate")
        await self.intent(guest, "join", "join-1", id="open-1")
        await self.wait_circle(host, "cstate")
        await self.wait_circle(guest, "cstate")

        late = await self.connect()
        await self.join_circle(late, "plate")
        await self.track_player(late, "plate", "Late")
        await self.next_event(host, "presence_state", ROOM)
        snapshot = await self.wait_circle(late, "cstate")
        self.assertEqual(snapshot["round"]["members"], ["phost", "pguest"])
        self.assertEqual(snapshot["round"]["owner"], "phost")

        await self.send(host, ROOM, "phx_leave", {}, "3")
        handed = await self.wait_circle(guest, "cstate")
        self.assertEqual(handed["round"]["owner"], "pguest")
        self.assertNotIn("phost", handed["round"]["members"])

    async def test_held_motion_release_survives_relay_and_late_join(self):
        host, guest = await self.open_room()
        await self.intent(host, "open", "held-circle", name="Host")
        await self.wait_circle(host, "cstate")
        await self.wait_circle(guest, "cstate")

        pressed = {
            "id": "call-offbeat-hop", "circleId": "held-circle",
            "at": 1000, "start": 1000, "bpm": 140,
        }
        released = {**pressed, "at": 1080, "releasedAfter": 80}
        async def send_motion(motion):
            await self.send(host, ROOM, "broadcast", {"event": "act", "payload": {
                "k": "wmotion", "motion": motion,
            }}, "motion")

        with patch("server.realtime.now_ms", return_value=5000):
            await send_motion(pressed)
            down = await self.wait_circle(guest, "wmotion")
            self.assertEqual(down["motion"]["at"], 5000)
            self.assertEqual(down["sourceAt"], 1000)

            await send_motion({**released, "releasedAfter": -5})
            await send_motion(released)
            up = await self.wait_circle(guest, "wmotion")
            self.assertEqual(up["motion"]["releasedAfter"], 80)
            self.assertEqual(up["sourceAt"], 1080)
            self.assertEqual(up["snow"], 5000)
            self.assertGreater(up["motion"]["at"], down["motion"]["at"])
            self.assertEqual(up["motion"]["at"] - up["motion"]["start"], 80)

            await send_motion(pressed)
            await self.heartbeat(host, "processed")
            await self.heartbeat(guest, "no-stale-frame")

        late = await self.connect()
        await self.join_circle(late, "plate")
        await self.track_player(late, "plate", "Late")
        await self.next_event(host, "presence_state", ROOM)
        snapshot = await self.wait_circle(late, "cstate")
        self.assertEqual(snapshot["round"]["run"], up["motion"])

    async def test_circle_validation_security_and_clock_rebase(self):
        # Reserved sender id "server" cannot join.
        spoof = await self.connect()
        await self.send(spoof, ROOM, "phx_join", {"config": {"presence": {"key": "server"}}}, "1")
        reply = await self.next_event(spoof, "phx_reply", ROOM)
        self.assertEqual(reply["payload"]["status"], "error")
        self.assertEqual(reply["payload"]["response"]["reason"], "invalid_join")

        host, guest = await self.open_room()
        await self.intent(host, "open", "open-1", name="Host")
        await self.wait_circle(host, "cstate")
        await self.wait_circle(guest, "cstate")

        # Non-member cannot commit arrived.
        await self.intent(guest, "arrived", "arr-out", id="open-1")
        self.assertEqual((await self.wait_circle(guest, "cdeny"))["reason"], "not_member")

        # Invalid arrival payload is denied; valid arrival is rebased onto relay clock.
        await self.intent(host, "add", "add-bad", id="open-1", arrival={"evil": 1})
        self.assertEqual((await self.wait_circle(host, "cdeny"))["reason"], "invalid_intent")
        await self.intent(host, "add", "add-ok", id="open-1",
                          arrival={"at": 100, "angle": 0.5, "x": 1.0, "z": 4.0, "distance": 2.0, "finish": 599})
        await self.wait_circle(host, "cstate")
        added = await self.wait_circle(guest, "cstate")
        self.assertEqual(added["round"]["arrivals"][0]["at"], added["round"]["spawns"][0])
        self.assertEqual(added["round"]["arrivals"][0]["finish"] - added["round"]["arrivals"][0]["at"], 499)

        # Malformed wmotion frames are dropped cleanly without crashing the socket.
        for bad in ({"at": 1000}, {"at": 1000, "start": "bad"}, {"at": True, "start": None}):
            await self.send(host, ROOM, "broadcast", {"event": "act", "payload": {"k": "wmotion", "motion": bad}}, "4")

        # Valid wmotion is rebased onto relay clock and stored in round.run without srcAt.
        good = {"id": "raisnake", "at": 10_000, "start": 9_500, "bpm": 140, "circleId": "open-1"}
        await self.send(host, ROOM, "broadcast", {"event": "act", "payload": {"k": "wmotion", "motion": good}}, "5")
        relayed = await self.wait_circle(guest, "wmotion")
        self.assertEqual(relayed["motion"]["at"], relayed["snow"])
        self.assertEqual(relayed["motion"]["at"] - relayed["motion"]["start"], 500)

        # Late joiner receives rebased run on relay clock without disallowed srcAt key.
        late = await self.connect()
        await self.join_circle(late, "plate", ("circle_v1", "circle_v2"))
        await self.track_player(late, "plate", "Late")
        await self.next_event(host, "presence_state", ROOM)
        snapshot = await self.wait_circle(late, "cstate")
        self.assertIsNotNone(snapshot["round"]["run"])
        self.assertNotIn("srcAt", snapshot["round"]["run"])
        self.assertEqual(snapshot["round"]["run"]["at"], relayed["snow"])
        self.assertEqual(snapshot["round"]["baseline"], relayed["snow"])

        # Client-sent cdeny and legacy circle_v1 cstate are blocked in a circle_v2 room.
        legacy = await self.connect()
        await self.join_circle(legacy, "plegacy", ("circle_v1",))
        await self.track_player(legacy, "plegacy", "Legacy")
        await self.next_event(host, "presence_state", ROOM)
        await self.wait_circle(legacy, "cstate")
        await self.send(legacy, ROOM, "broadcast", {
            "event": "act", "payload": {"k": "cdeny", "reason": "not_owner", "request": "spoof"},
        }, "6")
        await self.send(legacy, ROOM, "broadcast", {
            "event": "act", "payload": {"k": "cstate", "round": {"id": None, "rev": 9999, "by": "plegacy", "acks": []}},
        }, "7")

        # Owner leaving while sole remaining member is walking clears walking on handoff.
        await self.intent(guest, "join", "join-walk", id="open-1", walk=True)
        walking_state = await self.wait_circle(guest, "cstate")
        self.assertEqual(walking_state["f"], "server")
        self.assertEqual(walking_state["round"]["id"], "open-1")
        self.assertIn("pguest", walking_state["round"]["walking"])
        await self.send(host, ROOM, "phx_leave", {}, "8")
        handed = await self.wait_circle(guest, "cstate")
        self.assertEqual(handed["round"]["owner"], "pguest")
        self.assertEqual(handed["round"]["walking"], [])
