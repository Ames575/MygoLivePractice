'use strict';
// Deterministic socket events and virtual deadlines. No remote connections.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const moduleSource = fs.readFileSync(path.join(__dirname, '../assets/room-connection.js'), 'utf8');
const direct = 'wss://direct.invalid:8443/realtime';
const origin = 'https://local.invalid';
const fallback = 'wss://local.invalid/realtime';

function fixture(admin = false, configured = direct) {
  let time = 0, next = 0, active = false;
  const sockets = [], ends = [], reports = [], timers = new Map();
  const room = {topic: 'realtime:live_room_local', myPid: 'me', refN: 0};
  function setTimer(fn, ms) {
    timers.set(++next, {fn, at: time + ms});
    return next;
  }
  function advance(ms) {
    const target = time + ms;
    for (;;) {
      const task = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!task || task[1].at > target) break;
      timers.delete(task[0]);
      time = task[1].at;
      task[1].fn();
    }
    time = target;
  }
  class Socket {
    static OPEN = 1;
    constructor(url) {
      this.url = url.href;
      this.readyState = 0;
      sockets.push(this);
    }
    send(data) {
      assert.equal(this.readyState, Socket.OPEN);
      this.last = JSON.parse(data);
    }
    open() {
      this.readyState = Socket.OPEN;
      this.onopen();
      assert.equal(this.last.event, 'phx_join');
    }
    packet(event, payload, ref = null) {
      this.onmessage({data: JSON.stringify({topic: room.topic, event, payload, ref})});
    }
    join(capabilities = ['room_media']) {
      this.packet('phx_reply', {status: 'ok', response: {capabilities}}, this.last.ref);
    }
    roster() { this.packet('presence_state', {me: {metas: [{pid: 'me'}]}}); }
    media() { this.packet('room_media_state', {revision: 0}); }
    close(code = 1000) {
      this.readyState = 3;
      this.onclose({code});
    }
  }
  const window = {dispatchEvent: e => reports.push(e.detail)};
  vm.runInNewContext(moduleSource, {
    window, WebSocket: Socket, URL, location: new URL(origin), performance: {now: () => time},
    CustomEvent: class { constructor(_, {detail}) { this.detail = detail; } },
    document: {querySelector: () => ({content: configured})},
    setTimeout: setTimer, clearTimeout: id => timers.delete(id),
    setInterval: setTimer, clearInterval: id => timers.delete(id),
  });
  const link = window.createRoomConnection({
    room, capabilities: ['room_media'], inRoom: () => active, isAdmin: () => admin,
    onJoin() { active = true; }, onRetry() {}, onDisconnect() {}, onMessage() {},
    onEnd(reason) { active = false; ends.push(reason); link.close(true); },
  });
  link.start(link.directEndpoint());
  return {sockets, ends, link, reports, timers, advance};
}

const faults = {
  'handshake-error': ws => ws.onerror(),
  'handshake-timeout': (ws, advance) => advance(1800),
  'join-timeout': (ws, advance) => { ws.open(); advance(5000); },
  'roster-timeout': (ws, advance) => { ws.open(); ws.join(); ws.media(); advance(5000); },
  'media-timeout': (ws, advance) => { ws.open(); ws.join(); ws.roster(); advance(5000); },
  'disconnected': ws => { ws.open(); ws.join(); ws.roster(); ws.media(); ws.close(1006); },
};
for (const [name, fault] of Object.entries(faults)) {
  for (let i = 0; i < 20; i++) {
    const {sockets, ends, link, reports, timers, advance} = fixture();
    const first = sockets[0];
    assert.equal(first.url, direct);
    fault(first, advance);
    assert.equal(sockets.length, 2, name);
    assert.equal(sockets[1].url, fallback);
    assert.equal(first.readyState, 3);
    assert.equal(link.directEndpoint(), null);
    first.close(4410); // Stale events must not affect the new socket.
    first.onopen();
    first.roster();
    advance(i + 1);
    sockets[1].open();
    advance(20 - i);
    sockets[1].join();
    sockets[1].roster();
    assert.equal(link.ready, false);
    sockets[1].media();
    advance(8001);
    assert.equal(link.ready, true);
    assert.deepEqual(ends, []);
    assert.equal(reports.at(-1).result, 'ready');
    assert.equal(reports.at(-1).elapsed, 21);
    assert.equal(sockets.length, 2);
    link.close(true);
    assert.equal(timers.size, 0);
  }
}
{
  const {sockets, link, advance} = fixture();
  sockets[0].onerror();
  link.close(true);
  advance(299999);
  assert.equal(link.directEndpoint(), null);
  link.start(link.directEndpoint());
  assert.equal(sockets[2].url, fallback);
  link.close(true);
  advance(1);
  link.start(link.directEndpoint());
  assert.equal(sockets[3].url, direct);
  link.close(true);
}
{
  const {sockets, link} = fixture(false, '');
  assert.equal(sockets[0].url, fallback);
  assert.equal(link.directEndpoint(), null);
  link.close(true);
}
{
  // A lost direct reply can leave a registered player on the relay briefly.
  const {sockets, link, ends, advance} = fixture();
  sockets[0].open();
  advance(5000);
  sockets[1].open();
  sockets[1].packet('phx_reply', {status: 'error', response: {reason: 'player_in_use'}}, sockets[1].last.ref);
  advance(1500);
  sockets[2].open();
  sockets[2].join();
  sockets[2].roster();
  sockets[2].media();
  assert(link.ready);
  assert.deepEqual(ends, []);
  link.close(true);
}
for (const reason of ['room_kicked', 'room_closed', 'room_full', 'server_full']) {
  const {sockets, ends, advance, link} = fixture();
  const ws = sockets[0];
  ws.open();
  ws.packet('phx_reply', {status: 'error', response: {reason}}, ws.last.ref);
  assert.equal(link.directEndpoint().href, direct);
  advance(60000);
  assert.deepEqual(ends, [reason]);
  assert.equal(sockets.length, 1);
}
for (const code of [4003, 4410, 4411]) {
  const {sockets, ends, advance, link} = fixture();
  sockets[0].open();
  sockets[0].join();
  sockets[0].close(code);
  assert.equal(link.directEndpoint().href, direct);
  advance(60000);
  assert.equal(ends.length, 1);
  assert.equal(sockets.length, 1);
}
{
  const {sockets, link, advance, timers} = fixture(true);
  const ws = sockets[0];
  assert.equal(ws.url, fallback);
  ws.open();
  ws.join([]); // Legacy relay has no media snapshot.
  ws.roster();
  advance(8001);
  assert(link.ready);
  ws.close(1006);
  link.close(true);
  advance(8001);
  assert.equal(sockets.length, 1);
  assert.equal(timers.size, 0);
}
console.log('Room fallback passed 6 scenarios × 20 virtual runs, cooldown, terminal errors, same-origin, administrator and legacy routes');
