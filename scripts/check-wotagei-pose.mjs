import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Run with: node scripts/check-wotagei-pose.mjs
const asset = name => new URL('../assets/' + name, import.meta.url);
const makeElement = () => ({
  dataset: {},
  addEventListener() {}, append() {}, appendChild() {}, insertAdjacentElement() {}, setAttribute() {}, querySelectorAll: () => [],
  classList: { toggle() {}, add() {}, remove() {} },
});
const menuIds = [];
const extraMenu = { ...makeElement(), append(button) { menuIds.push(button.dataset.technique); } };
const menuStatus = makeElement();
let langChange;
const window = { addEventListener(type, fn) { if (type === 'langchange') langChange = fn; } };
const document = {
  body: makeElement(), head: makeElement(), documentElement: { lang: 'zh' },
  currentScript: { src: asset('wotagei.js').href },
  addEventListener() {}, createElement: makeElement, getElementById: makeElement, querySelector(selector) {
    if (selector === '#wotageiExtras') return extraMenu;
    if (selector === '#wotageiStatus') return menuStatus;
    return makeElement();
  },
};
runInNewContext(readFileSync(asset('wotagei-public-poses.js'), 'utf8'), { window });
runInNewContext(readFileSync(asset('wotagei-extra-poses.js'), 'utf8'), { window });
const extras = window.__WOTAGEI_POSES__.extra;
const rawSource = readFileSync(asset('wotagei.js'), 'utf8');
const source = rawSource.replace(/^\(\(\) => \{\s*'use strict';\s*/, '').replace(/\s*\}\)\(\);\s*$/, '');
let elapsedMs = 0;
class TestClock extends Date {
  static now() { return 10_000 + elapsedMs; }
}
const context = {
  window, document, THREE: { MeshLambertMaterial: class {} }, location: { hostname: 'localhost', href: 'http://localhost/' },
  Date: TestClock, performance: { now: () => elapsedMs }, URL, setTimeout: () => 0, clearTimeout, console,
};
runInNewContext(source + `
window.poseTest = {
  ready: loading,
  player(id, beat, x, z) {
    if (loadFailed) throw new Error("Pose loading failed");
    active = { id, ...poses[id] };
    elapsedBeats = beat;
    lastUpdate = 0;
    return pose(0, x, 0, z);
  },
  npc(id, beat, seat) {
    return npcTechniquePose(seat, { motion: poses[id], elapsed: beat });
  },
  remotePresence: rememberMotion,
  ownerNpc: (state, seat) => npcTechniquePose(seat, motionFrame(state, Date.now())),
  tempo: value => adoptTempo(value, performance.now()),
};
`, context);

const { ready, player, npc, remotePresence, ownerNpc, tempo } = window.poseTest;
await ready;
const seats = [
  { x: 0, z: 1.3, phase: 0 },
  { x: -1.8, z: 3.2, phase: .17 },
  { x: 1.8, z: 3.2, phase: .34 },
];

const epsilon = 1e-9;
const close = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < epsilon, message + ': ' + actual + ' vs ' + expected);

const techniques = Object.entries(extras.techniques).filter(([, motion]) => motion.root === 'feet');
assert.ok(techniques.length > 0);
for (const [id, motion] of techniques) {
  const hips = [];
  for (let i = 0; i < motion.frames.length; i++) {
    const beat = i === motion.frames.length - 1
      ? motion.beats - 1e-12
      : i / (motion.frames.length - 1) * motion.beats;
    for (const seat of seats) {
      const reference = player(id, beat, seat.x, seat.z);
      const result = npc(id, beat - seat.phase, seat);
      for (const key of ['hip', 'chest']) {
        result[key].forEach((value, axis) => close(value, reference[key][axis], id + ' ' + key + ' frame ' + i));
      }
      for (let joint = 0; joint < result.points.length; joint++) {
        result.points[joint].forEach((value, axis) =>
          close(value, reference.points[joint][axis], id + ' joint ' + joint + ' frame ' + i));
      }
      close((result.points[10][0] + result.points[11][0]) / 2, seat.x, id + ' foot anchor');
      close(result.points[10][0] - result.points[11][0],
        (motion.frames[i][11][0] - motion.frames[i][10][0]) * .59, id + ' step width');
      close(result.points[10][1] - result.points[11][1],
        (motion.frames[i][11][1] - motion.frames[i][10][1]) * .59, id + ' relative foot lift');
    }
    hips.push(player(id, beat, 0, 0).hip[0]);
  }
  assert.ok(Math.max(...hips) - Math.min(...hips) > .05, id + ' keeps the lateral weight shift');
  console.log(id + ' — ' + motion.frames.length + ' frames at ' + seats.length + ' seats');
}

const offbeat = 'call-offbeat-strike';
const hop = 'call-offbeat-hop';
const quick = 'call-quick-swing';
const presets = window.mygoWotagei.catalog().filter(action => action.category === 'call');
assert.deepEqual(Array.from(presets, action => [action.id, action.label, action.hold]), [
  [offbeat, '里打', true], [hop, '里跳', true], [quick, '快挥', true],
]);
assert.ok(menuIds.includes('extra-村正式诸刃'), 'extra techniques remain in the menu');
for (const { id } of presets) {
  assert.ok(!menuIds.includes(id), id + ' belongs only to the call controls');
}
const initial = window.mygoWotagei.catalog();
document.documentElement.lang = 'ja';
langChange();
const localized = window.mygoWotagei.catalog();
assert.deepEqual(localized.map(({id})=>id), initial.map(({id})=>id));
assert.ok(localized.every(action=>action.label===action.ja && action.label!==action.zh));
assert.deepEqual(Array.from(localized.filter(action => action.category === 'call'),
  action => action.label), ['裏打ち', '裏跳び', '速振り']);
assert.deepEqual(['extra-二步','extra-电波蛇','extra-功夫蛇'].map(id=>localized.find(action=>action.id===id).label),
  ['ツーステップ','電波スネーク','カンフースネーク']);
document.documentElement.lang = 'zh';
langChange();
assert.deepEqual(window.mygoWotagei.catalog(), initial);
console.log('Japanese technique names, call presets and stable action IDs passed');

const actions = window.mygoWotagei;
const self = () => actions.pose(elapsedMs, 0, 0, 0);
const feet = () => self().points[10][1];
const peer = (id = 'player') => actions.peerPose(id, 0, 0, 0);
const relay = (motion, sourceOffset = 0, playerId = 'player') => {
  const skew = 3000;
  actions.peerAct(playerId, 'wmotion', {
    motion: { ...motion, at: motion.at + skew, start: motion.start + skew },
    snow: TestClock.now() + skew, sourceAt: motion.at + sourceOffset,
  });
};

tempo(120);
for (const [id, hitAfter] of [[offbeat, 200], [quick, 100]]) {
  const start = elapsedMs;
  assert.equal(actions.pressTechnique(id), true);
  assert.equal(menuStatus.value, '', 'a held call does not appear in the technique menu');
  const rest = self();
  elapsedMs += hitAfter;
  const hit = self();
  for (const joint of [4, 5]) {
    assert.ok(hit.points[joint][2] < rest.points[joint][2] - .07, id + ' reaches forward');
    assert.ok(hit.points[joint][1] > hit.points[joint - 4][1], id + ' strikes above the shoulders');
  }
  close(hit.points[10][1], rest.points[10][1], id + ' stays grounded');
  assert.ok(Math.abs(hit.hip[1] - 1.10) < .002, id + ' keeps the standing hip height');
  assert.ok(Math.abs(hit.chest[1] - 1.68) < .002, id + ' keeps the standing chest height');
  elapsedMs = start + 480;
  assert.deepEqual(self(), rest, id + ' returns before the next beat');
  elapsedMs = start + 500 + hitAfter;
  assert.deepEqual(self(), id === offbeat ? rest : hit, id + ' follows its cadence on beat two');
  elapsedMs = start + 1000 + hitAfter;
  assert.deepEqual(self(), hit, id + ' strikes on beat three');
  elapsedMs = start + 2000 + hitAfter;
  assert.deepEqual(self(), hit, id + ' keeps repeating while held');
  assert.equal(actions.pressTechnique(id), false, id + ' rejects a repeated press');
  const held = actions.roomPresence().motion;
  remotePresence('player', held);
  assert.deepEqual(peer(), hit, id + ' a late join receives the held pose');
  assert.equal(actions.releaseTechnique(id), true);
  const released = actions.roomPresence().motion;
  assert.equal(released.releasedAfter, 2000 + hitAfter);
  relay(released);
  remotePresence('player', held);
  assert.deepEqual(self(), hit, id + ' release starts from the current strike');
  elapsedMs += 50;
  const returning = self();
  assert.ok(returning.points[4][2] > hit.points[4][2], id + ' returns on release');
  assert.deepEqual(peer(), returning, id + ' an older presence cannot restore the hold');
  const origin = { x: 0, z: 0, phase: .17 };
  assert.deepEqual(ownerNpc(released, origin), returning,
    id + ' circle NPC uses the same transition without a BPM offset');
  elapsedMs += 200;
  assert.equal(self(), null);
  assert.equal(peer(), null);
}

assert.equal(actions.pressTechnique(hop), true);
const grounded = feet();
elapsedMs += 220;
const lifted = feet();
assert.ok(lifted > grounded + .3, 'the hop raises both feet');
const oldHold = actions.roomPresence().motion;
const clockOffset = 30_000;
remotePresence('player', { ...oldHold, at: oldHold.at + clockOffset, start: oldHold.start + clockOffset });
assert.equal(actions.releaseTechnique(hop), true);
close(feet(), lifted, 'quick landing starts from the exact release height');
const releasedHop = actions.roomPresence().motion;
relay(releasedHop, clockOffset);
elapsedMs += 75;
assert.ok(feet() < lifted && feet() > grounded, 'quick landing descends without snapping');
assert.deepEqual(peer(), self(), 'a rebased release wins over the earlier source-clock state');
elapsedMs += 51;
close(feet(), grounded, 'early release lands within 125 ms');
elapsedMs += 80;
assert.equal(self(), null);
assert.equal(peer(), null);

assert.equal(actions.pressTechnique(hop), true);
const hopRest = self();
elapsedMs += 200;
const firstHop = self();
assert.ok(firstHop.points[4][1] > firstHop.points[0][1] + .3, 'sticks go up with the first hop');
elapsedMs += 250;
close(feet(), grounded, 'a held hop lands before the next beat');
elapsedMs += 250;
assert.deepEqual(self(), hopRest, 'holding rests for beat two');
elapsedMs += 500;
assert.deepEqual(self(), firstHop, 'holding repeats the hop on beat three');
assert.equal(actions.pressTechnique(quick), true);
assert.equal(actions.releaseTechnique(hop), false, 'releasing a prior action cannot end the new one');
elapsedMs += 100;
const swing = self();
elapsedMs += 500;
assert.deepEqual(self(), swing, 'the new action remains held after a stale release');
actions.stopTechnique();
assert.equal(self(), null);

assert.equal(actions.pressTechnique(hop), true);
elapsedMs += 200;
const atChange = self();
tempo(200);
const newTempo = actions.roomPresence().motion;
assert.equal(newTempo.bpm, 200, 'held action publishes the new tempo');
assert.deepEqual(self(), atChange, 'retiming holds the current pose');
relay(newTempo, 0, 'tempo-player');
assert.deepEqual(peer('tempo-player'), atChange, 'the observer preserves its beat on retiming too');
elapsedMs += 300;
assert.deepEqual(self(), hopRest, 'the resting beat starts at the new tempo');
tempo(150);
assert.deepEqual(self(), hopRest, 'retiming preserves the full two-beat phase during the rest');
elapsedMs += 400;
close(feet(), atChange.points[10][1], 'beat three hops at the new tempo');
assert.equal(actions.releaseTechnique(hop), true);
const frozen = actions.roomPresence().motion;
tempo(120);
assert.equal(actions.roomPresence().motion, frozen, 'tempo changes leave the release trajectory intact');
elapsedMs += 126;
close(feet(), grounded, 'release while fast lands before the next held beat');
elapsedMs += 300;
assert.equal(self(), null, 'released action never starts another stroke');

for (const id of [offbeat, hop]) {
  assert.equal(actions.pressTechnique(id), true);
  const neutral = self();
  elapsedMs += 700;
  assert.deepEqual(self(), neutral, id + ' is at rest on beat two');
  assert.equal(actions.releaseTechnique(id), true);
  const playerId = 'resting-' + id;
  relay(actions.roomPresence().motion, 0, playerId);
  elapsedMs += 500;
  assert.equal(self(), null, id + ' cannot repeat after release on the resting beat');
  assert.equal(peer(playerId), null, id + ' does not repeat for an observer after the release');
}
console.log('Call presets — one- and two-beat cadence, standing pose, continuous retiming and release, late-join poses');

// Use the real room clock with deliberately unrelated device time and a
// symmetric 80 ms trip. The transition starts offline, before joining a room.
runInNewContext(readFileSync(asset('room-clock.js'), 'utf8'), context);
const clock = window.RoomClock;
const roomEpoch = 1_700_000_000_000;
const relayNow = () => roomEpoch + elapsedMs;
elapsedMs += 10;
assert.equal(actions.pressTechnique(hop), true);
const holdBegan = relayNow();
elapsedMs += 200;
clock.join(elapsedMs - 3500, { received: relayNow() - 40, sent: relayNow() - 40 }, elapsedMs);
window.__inRoom = () => true;
let transmitted;
window.__emitAct = (kind, data) => { if (kind === 'wmotion') transmitted = data.motion; };
actions.useServerCircle(['circle_v2', 'room_clock']);
const beforeSync = actions.roomPresence().motion;
assert.equal(beforeSync.clock, undefined);
assert.equal(beforeSync.at, elapsedMs - 200, 'a stale join sample cannot publish device wall time');
clock.sample(elapsedMs - 80, { received: relayNow() - 40, sent: relayNow() - 40 }, elapsedMs);
const heldInRoom = actions.roomPresence().motion;
assert.equal(heldInRoom.clock, 'room');
assert.equal(heldInRoom.start, holdBegan);
assert.equal(heldInRoom.at, holdBegan);
actions.peerAct('delayed', 'wmotion', {
  motion: { ...heldInRoom, at: holdBegan + 40 },
  snow: holdBegan + 40, sourceAt: holdBegan + 30_000,
});
actions.roomRoster([{ pid: 'me' }, { pid: 'late', motion: heldInRoom }, { pid: 'delayed', motion: heldInRoom }]);
assert.deepEqual(peer('delayed'), self(), 'a delayed room action keeps its server phase');
assert.deepEqual(peer('late'), self(), 'the roster and live action share the same clock');
assert.equal(actions.releaseTechnique(hop), true);
const releaseInRoom = actions.roomPresence().motion;
assert.deepEqual(transmitted, releaseInRoom, 'live and presence send the same transition');
assert.equal(releaseInRoom.start, holdBegan);
actions.roomRoster([{ pid: 'me' }, { pid: 'delayed', motion: releaseInRoom }]);
elapsedMs += 70;
assert.deepEqual(peer('delayed'), self(), 'server revision wins over unrelated source-clock time');
// A late snapshot must not restart a wall that finished while in transit.
actions.peerAct('server', 'cstate', {
  now: holdBegan + 140,
  round: { id: 'circle', rev: 1, owner: 'me', members: ['me'], count: 0, spawns: [],
    wall: { id: 'wall', at: holdBegan - 5000, stopAt: holdBegan - 2800, scatterMs: 3000,
      members: [{ pid: 'me', at: holdBegan - 5000, slotAt: holdBegan - 5000 }] } },
});
assert.equal(window.__session.active, true);
assert.equal(window.__deathwallRunning(), false, 'a late snapshot has already completed scattering');
actions.useServerCircle(['circle_v2']);
assert.equal(Object.hasOwn(actions.roomPresence().motion, 'clock'), false, 'older servers reject extra fields');
actions.leaveRoom();
clock.reset();
assert.equal(actions.roomPresence().motion.start, TestClock.now() - 270, 'leaving preserves phase');
console.log('Room-clock poses — skewed device, pre-join hold, live delay, late roster, release and leave');
