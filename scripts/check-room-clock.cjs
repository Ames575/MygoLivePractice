'use strict';
// Deterministic four-timestamp and player tests, no browser or private media.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const window = {};
let time = 0, localEpoch = 2000000;
const context = {window, performance: {now: () => time}, Date: {now: () => localEpoch + time}};
for (const name of ['room-clock.js', 'room-media.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets', name), 'utf8'), context);
}
const clock = window.RoomClock;
const server = 1700000000000;
function exchange(out, processing, back, epoch = server) {
  const sent = time, received = epoch + sent + out;
  time += out + processing + back;
  return clock.sample(sent, {received, sent: received + processing}, time);
}

assert.equal(clock.now(), localEpoch);
assert(exchange(40, 100, 40));
assert.equal(clock.now(), server + time);
assert.equal(clock.stats().rttMs, 80);
localEpoch += 3600000;
exchange(40, 0, 40);
exchange(15, 0, 230);
exchange(95, 0, 20);
exchange(40, 0, 40);
time += 160;
clock.bootstrap(server + time - 160);
assert.equal(clock.now(), server + time, 'snapshot delayed by 120 ms cannot move the clock');
assert(!exchange(0, 0, 5000));
assert(!clock.sample(time, {received:server, sent:server-1}, time));
assert(!clock.sample(time, {}, time));
assert.equal(clock.stats().samples, 5);

clock.refresh();
const behind = server - 100;
exchange(10, 5, 10, behind);
assert.equal(clock.now(), server + time, 'no immediate negative step');
let previous = clock.now();
for (let i = 0; i < 200; i++) {
  time += 10;
  assert(clock.now() > previous);
  previous = clock.now();
}
assert.equal(clock.now(), behind + time);
clock.refresh();
exchange(10, 5, 10, server + 60000);
assert.equal(clock.now(), behind + time);
exchange(10, 5, 10, server + 60000);
assert.equal(clock.now(), server + time + 60000, 'resume after suspended monotonic clock');
const beforeReconnect = clock.now();
clock.join(time - 400, {received: beforeReconnect-350, sent: beforeReconnect-350}, time);
assert.equal(clock.now(), beforeReconnect, 'asymmetric reconnect cannot rewind playback');
assert.equal(clock.stats().samples, 1);
clock.reset();
clock.join(time - 80, null, time);
assert(!clock.synced);
clock.bootstrap(server + time - 40);
assert.equal(clock.now(), server + time, 'legacy relay fallback');
clock.reset();
assert.equal(clock.now(), localEpoch + time);

const media = {currentTime: 0, playbackRate: 1, readyState: 4, duration: 100};
const sync = window.createRoomPlaybackSync(media);
for (const [error, rate] of [[.015,1], [.045,1.01], [-.045,.99], [.18,1.02], [-.18,.98]]) {
  media.currentTime = 5-error;
  sync.align(5);
  assert.equal(media.playbackRate, rate);
  assert.equal(media.currentTime, 5-error);
}
media.currentTime = 1;
for (const [key,value] of [['paused',true],['seeking',true],['ended',true],['readyState',2]]) {
  const before = media[key];
  media[key] = value;
  sync.align(6);
  assert.equal(media.currentTime, 1);
  assert.equal(media.playbackRate, 1);
  media[key] = before;
}
sync.align(6);
assert.equal(media.currentTime, 6);
time += 500;
sync.align(8);
assert.equal(media.currentTime, 6, 'automatic seek cooldown');
time += 1500;
sync.align(8);
assert.equal(media.currentTime, 8);
sync.align(10,true);
assert.equal(media.currentTime, 10, 'manual seek is immediate');
media.loop = true;
media.currentTime = 99.99;
sync.align(.005);
assert.equal(media.currentTime, 99.99);
assert.equal(media.playbackRate, 1);
console.log('Clock sampling, jitter rejection, slew, resume, legacy sync and media correction passed');

// A device can report seeked immediately but hold the requested playhead
// while refilling its output buffer. Simulate that delay on every seek.
function delayedPlayer(costMs) {
  let position = 0, resume = 0, rate = 1;
  const writes = [];
  const player = {
    duration: 100, costMs, readyState: 4,
    buffered: {length: 1, start: () => 0, end: () => 100},
    get playbackRate() { return rate; },
    set playbackRate(value) {
      position = this.currentTime;
      resume = Math.max(time, resume);
      rate = value;
    },
    get currentTime() { return position + rate * Math.max(0, time - resume) / 1000; },
    set currentTime(value) {
      position = value;
      resume = time + this.costMs;
      writes.push(value);
    },
  };
  const control = window.createRoomPlaybackSync(player);
  control.align(10, true);
  time += 50;
  control.align(10.05);
  assert.equal(writes.length, 1, 'ignore a transient playhead immediately after seek');
  assert.equal(player.playbackRate, 1);
  time += 450;
  control.align(10.5);
  // Allow the first measurement to settle and the automatic seek cooldown to expire.
  time += 500;
  control.align(11);
  time += 2500;
  return {player, control, writes};
}

for (const cost of [0, 65, 200, 250]) {
  const {player, control, writes} = delayedPlayer(cost);
  assert.equal(writes.length, cost > 120 ? 2 : 1);
  player.currentTime = 12.7; // guest loses 800 ms
  control.align(13.5);
  assert(Math.abs(writes.at(-1) - 13.5 - cost/1000) < .001);
  time += 500;
  control.align(14);
  assert(Math.abs(player.currentTime - 14) < .001);
  assert.equal(player.playbackRate, 1);
  player.paused = true;
  control.align(22, true);
  assert.equal(player.currentTime, 22, 'explicit position is exact');
}
for (const [initial, next] of [[0,200], [200,0], [65,200], [200,65], [200,430]]) {
  const {player, control, writes} = delayedPlayer(initial);
  player.costMs = next;
  player.currentTime = 12.7;
  const before = writes.length;
  for (let i = 0; i <= 12; i++) {
    const target = 13.5 + .5*i;
    control.align(target);
    assert.equal(writes.length - before, i < 4 ? 1 : 2, 'bounded retries with a 2 s cooldown');
    if (i >= 5 && next < 300) {
      assert(Math.abs(player.currentTime - target) < .001, 'latency changed from ' + initial + ' to ' + next);
    }
    time += 500;
  }
  player.currentTime = 19;
  const beforeNext = writes.length;
  control.align(20);
  assert.equal(writes.length - beforeNext, 1, 'an independent stall can be corrected');
}
// A long rebuffer at the second correction must not leave the player
// catching up at 1.02x for minutes. Wait until the destination is buffered.
{
  const {player, control, writes} = delayedPlayer(0);
  player.costMs = 430;
  player.currentTime = 12.7;
  for (let i = 0; i < 4; i++) {
    control.align(13.5 + i*.5);
    time += 500;
  }
  player.costMs = 10000;
  control.align(15.5);
  const count = writes.length;
  player.readyState = 2;
  time += 10000;
  control.align(25.5);
  assert.equal(writes.length, count);
  player.readyState = 4;
  player.buffered.end = () => 20;
  control.align(25.5);
  assert.equal(writes.length, count, 'no retry into unbuffered data');
  player.buffered.end = () => 100;
  player.costMs = 0;
  time += 500;
  control.align(26);
  assert.equal(writes.at(-1), 26, 'recover exactly after long buffering');
  time += 500;
  control.align(26.5);
  assert.equal(player.currentTime, 26.5);
  assert.equal(player.playbackRate, 1);
}
for (const mode of ['reset', 'gap', 'end', 'stale']) {
  const {player, control, writes} = delayedPlayer(mode === 'stale' ? 450 : 200);
  if (mode === 'reset') control.reset();
  if (mode === 'gap') player.buffered.end = () => 13.55;
  if (mode === 'end') player.duration = 13.7;
  player.currentTime = 12.7;
  control.align(13.5);
  assert.equal(writes.at(-1), 13.5, mode + ' must not lead a seek');
}
console.log('Seek latency changes, bounded retries, exact pauses, slow buffering, source reset and end guards passed');
