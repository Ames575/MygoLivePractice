"""Run a short, loopback-only mixed room benchmark with a temporary SQLite DB.

Both ends share one event loop. Latency includes client scheduling, batching,
loopback transfer and one deliberately slow reader, but excludes audio codecs,
rendering and real network latency. No microphone or remote URL is used.
"""

import asyncio
from contextlib import ExitStack, closing
from dataclasses import dataclass, field
import json
import math
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
from time import perf_counter
from unittest.mock import patch

from aiohttp import TCPConnector, WSMsgType
from aiohttp.test_utils import TestClient, TestServer

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server.app import create_app
from server.realtime import _Peer
from server.voice import VOICE_FRAME_BYTES, _VoiceConnection


ROOM = "realtime:live_room_localbench"
SPEAKERS = 8
SECONDS = 3


@dataclass
class Stream:
    sent: list[float] = field(default_factory=list)
    received: list[float] = field(default_factory=list)

    def issue(self):
        self.sent.append(perf_counter())
        return len(self.sent) - 1

    def report(self, players):
        times = sorted(self.received)
        stats = {
            "sent": len(self.sent), "expected": len(self.sent) * (players - 1), "received": len(times),
        }
        for p in (95, 99):
            stats[f"p{p}_ms"] = round(times[math.ceil(len(times) * p / 100) - 1], 2) if times else None
        return stats


def observe_queues(stack):
    peak = {"game": 0, "voice": 0}

    def observe(kind, cls, method):
        original = getattr(cls, method)

        def send(peer, *args, **kwargs):
            original(peer, *args, **kwargs)
            peak[kind] = max(peak[kind], len(peer.outgoing))

        stack.enter_context(patch.object(cls, method, send))

    observe("game", _Peer, "_enqueue")
    observe("voice", _VoiceConnection, "send")
    return peak


async def join(client, index):
    pid = f"local{index}"
    headers = {"Origin": str(client.make_url("/").origin())}
    game = await client.ws_connect("/realtime", headers=headers)
    await game.send_json({"topic": ROOM, "event": "phx_join", "ref": "join", "payload": {
        "config": {"presence": {"key": pid}}, "capabilities": ["action_batch", "roster_delta", "voice_v1"],
    }})
    reply = await game.receive_json(timeout=3)
    ticket = reply["payload"]["response"]["voice_ticket"]
    await game.send_json({"topic": ROOM, "event": "presence", "payload": {"event": "track", "payload": {"n": pid}}})
    while (await game.receive_json(timeout=3))["event"] != "presence_state":
        pass
    voice = await client.ws_connect("/realtime", headers=headers)
    await voice.send_json({"event": "voice_join", "payload": {"ticket": ticket, "batch": True}})
    if (await voice.receive_json(timeout=3))["event"] != "voice_ready":
        raise RuntimeError("Voice join failed")
    await voice.send_json({"event": "voice_settings", "payload": {"mic": index < SPEAKERS, "listening": True}})
    return game, voice


def packets(message):
    if message.type == WSMsgType.BINARY:
        data = message.data
        offset = int(data[0] == 0)  # ADPCM bundles have a leading zero marker.
        while offset < len(data):
            offset += 1 + data[offset]
            # Keep the four-byte ADPCM header intact, then read the sequence ID.
            yield "voice", int.from_bytes(data[offset + 4:offset + 8], "little")
            offset += VOICE_FRAME_BYTES
        return
    if message.type != WSMsgType.TEXT:
        raise RuntimeError(f"Unexpected frame {message.type}")
    data = json.loads(message.data)
    if data["event"] == "player_actions":
        actions = data["payload"]["actions"]
    elif data["event"] == "broadcast":
        actions = [data["payload"]["payload"]]
    elif data["event"] == "voice_error":
        raise RuntimeError(data["reason"])
    else:
        return
    for action in actions:
        yield ("chat" if action["k"] == "msg" else "actions"), action["i"]


async def read(socket, streams, slow):
    pause_at = perf_counter() + 0.25
    seen = set()
    async for message in socket:
        if slow and perf_counter() >= pause_at:
            await asyncio.sleep(0.12)
            pause_at = perf_counter() + 0.25
        now = perf_counter()
        for kind, seq in packets(message):
            if (kind, seq) in seen:
                raise RuntimeError(f"Duplicate {kind} {seq}")
            seen.add((kind, seq))
            stream = streams[kind]
            stream.received.append((now - stream.sent[seq]) * 1000)


async def send(games, voices, streams):
    start = perf_counter()

    async def act(socket, kind, **data):
        seq = streams[kind].issue()
        await socket.send_json({"topic": ROOM, "event": "broadcast", "payload": {
            "event": "act", "payload": {"i": seq, **data},
        }})

    for tick in range(SECONDS * 25):
        await asyncio.sleep(max(0, start + tick / 25 - perf_counter()))
        for socket in voices[:SPEAKERS]:
            seq = streams["voice"].issue()
            await socket.send_bytes(bytes(4) + seq.to_bytes(4, "little") + bytes(VOICE_FRAME_BYTES - 8))
        if tick % 5 == 0:
            for socket in games:
                await act(socket, "actions", k="j0" if tick % 10 == 0 else "j1")
        if tick % 15 == 0:
            await act(games[tick // 15], "chat", k="msg", m=f"local check {tick}")
    return round(perf_counter() - start, 3)


async def benchmark(count, db):
    server = TestServer(create_app(max_room_players=count, chat_db_path=db), host="127.0.0.1")
    streams = {name: Stream() for name in ("actions", "chat", "voice")}
    async with TestClient(server, connector=TCPConnector(limit=count * 2 + 4)) as client:
        games, voices, readers = [], [], []
        try:
            for i in range(count):
                game, voice = await join(client, i)
                games.append(game)
                voices.append(voice)
                for socket in (game, voice):
                    readers.append(asyncio.create_task(read(socket, streams, i == count - 1)))
            await asyncio.sleep(0.1)
            with ExitStack() as stack:
                peak = observe_queues(stack)
                elapsed = await send(games, voices, streams)
                await asyncio.sleep(0.5)  # Let the delayed reader catch up.
                disconnects = sum(socket.closed for socket in games + voices)
            with closing(sqlite3.connect(db)) as sql:
                stored, = sql.execute("SELECT count(*) FROM chat_messages").fetchone()
            return {
                "players": count, "elapsed_s": elapsed, "closed_sockets": disconnects, "queue_peak": peak,
                "stored_chats": stored, **{name: stream.report(count) for name, stream in streams.items()},
            }
        finally:
            for task in readers:
                task.cancel()
            errors = await asyncio.gather(*readers, return_exceptions=True)
            await asyncio.gather(*(socket.close() for socket in games + voices))
            for error in errors:
                if isinstance(error, Exception):
                    raise error


async def main():
    ok = True
    for players in (32, 80, 108):
        with TemporaryDirectory() as folder:
            async with asyncio.timeout(30):
                result = await benchmark(players, Path(folder) / "chat.sqlite3")
        print(json.dumps(result), flush=True)
        ok &= result["closed_sockets"] == 0 and result["stored_chats"] == result["chat"]["sent"]
        ok &= all(result[k]["expected"] == result[k]["received"] for k in ("actions", "chat", "voice"))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
