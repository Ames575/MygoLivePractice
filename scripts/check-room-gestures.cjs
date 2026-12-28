'use strict';
// Exercise the simulator's actual peer physics without joining or modifying a room.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = new URL(process.argv[2] || process.env.SIM_URL || 'http://127.0.0.1:18771/');
assert.equal(base.protocol, 'http:');
assert.equal(base.hostname, '127.0.0.1');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args: ['--mute-audio', '--disable-background-networking', '--disable-component-update']
  });
  try {
    const page = await browser.newPage({serviceWorkers: 'block'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
    // Capture the existing simulator/transport seam. No socket is opened.
    await page.addInitScript(() => {
      Object.defineProperty(window, 'createRoomConnection', {
        configurable: true,
        set(factory) {
          Object.defineProperty(window, 'createRoomConnection', {
            value(options) { window.testRoom = options; return factory(options); }
          });
        }
      });
    });
    await page.goto(base.origin, {waitUntil: 'domcontentloaded'});
    const result = await page.evaluate(async () => {
      const {room, onJoin, onMessage} = window.testRoom;
      const ids = ['delayed', 'preset', 'held'];
      const epoch = 1700000000000, start = 10000;
      let ms = 0;
      const frame = () => new Promise(requestAnimationFrame);
      const state = id => room.peers.get(id).S;
      function receive(f, k, at, data = {}) {
        const act = {f, k, ...data};
        if (at !== undefined) act.at = epoch + at;
        onMessage({event: 'player_actions', payload: {actions: [act]}});
      }
      Object.defineProperty(performance, 'now', {configurable: true, value: () => start + ms});
      try {
        window.RoomClock.join(start, {received: epoch, sent: epoch}, start);
        room.joined = true;
        onJoin({capabilities: ['room_clock']});
        const upserts = [room.myPid, ...ids].map((pid, seq) => ({pid, seq, n: pid}));
        onMessage({event: 'players_delta', payload: {upserts}});
        await frame();
        // The same jump with a known 40 ms press, and a jump held throughout.
        receive('preset', 'j0', 0, {d: .04});
        receive('held', 'j0', 0);
        let first;
        for (ms = 8; ms <= 200; ms += 8) {
          if (ms === 80) receive('preset', 'sw', 80, {s: -1, d: .42});
          if (ms === 96) receive('preset', 'cl', 96, {d: .19});
          if (ms === 120) {
            receive('delayed', 'j0', 0);
            receive('delayed', 'sw', 80, {s: -1, d: .42});
            receive('delayed', 'cl', 96, {d: .19});
          }
          // A late release rewinds the jump only. Neither arm should jump forward.
          if (ms === 184) receive('delayed', 'j1', 40);
          await frame();
          if (ms === 120) first = state('delayed').y;
        }
        const a = state('delayed'), b = state('preset');
        const sample = {
          first, jump: a.y, preset: b.y, held: state('held').y, press: a.simT,
          swing: a.swVL, swingError: Math.abs(a.swVL - b.swVL),
          gap: a.clGap, clapError: Math.abs(a.clGap - b.clGap)
        };
        function clapAge(at) {
          receive('delayed', 'cl', at);
          return Math.round(performance.now() - a.clT * 1000);
        }
        sample.legacy = clapAge(undefined);
        sample.future = clapAge(500);
        sample.stale = clapAge(-60000);
        const sent = [];
        room.ws = {readyState: 1, send: raw => sent.push(JSON.parse(raw).payload.payload)};
        window.__emitAct('j0');
        window.__emitAct('wmotion', {motion: {at: 123}});
        sample.stamped = sent[0].at === epoch + ms;
        sample.motionIntact = !('at' in sent[1]) && sent[1].motion.at === 123;
        window.RoomClock.reset();
        sample.unsynced = clapAge(0);
        return sample;
      } finally {
        room.ws = null;
        delete performance.now;
      }
    });
    console.log(JSON.stringify(result));
    assert.deepEqual(errors, []);
    assert(result.first > .38 && result.first < .44);
    assert(Math.abs(result.press - .04) < 1e-6);
    assert(Math.abs(result.jump - result.preset) < .035);
    assert(result.jump < result.held - .1);
    assert(result.swing > .95 && result.swingError < 1e-6);
    assert(result.gap > 0 && result.gap < 1 && result.clapError < 1e-6);
    assert.deepEqual([result.legacy, result.future, result.stale, result.unsynced], [0, 0, 1000, 0]);
    assert(result.stamped && result.motionIntact);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
