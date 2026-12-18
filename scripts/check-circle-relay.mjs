// Regression for the relay-arbitrated 開圈 (circle): one room, one circle.
// Needs `python -m server.app` running and a full-access shell for Chrome.
// Usage: node scripts/check-circle-relay.mjs [pageRoot] [--solo]
//   pageRoot defaults to http://127.0.0.1:8781/
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find(existsSync) || 'google-chrome';
const ROOT = (process.argv[2] || 'http://127.0.0.1:8781/').replace(/\/+$/, '') + '/';
const PORT = process.argv.includes('--solo') ? 9342 : process.argv.includes('--legacy') ? 9343 : 9341;
const profile = mkdtempSync(join(tmpdir(), 'cdp-circle-'));
const chrome = spawn(CHROME, ['--headless=new', '--enable-gpu', '--disable-component-update',
  '--disable-background-networking', '--disable-sync', '--mute-audio', '--no-first-run', '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

// Wait for Chrome to finish flushing Preferences and other profile files.
const closed = new Promise(resolve => chrome.once('close', resolve));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errors = [];

async function waitJson(url, tries = 60, init = undefined) {
  for (let i = 0; i < tries; i++) {
    try {
      const response = await fetch(url, init);
      if (response.ok) return await response.json();
    } catch {}
    await sleep(300);
  }
  throw new Error('devtools not ready');
}

async function openPage(url) {
  const target = await waitJson(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, 60, { method: 'PUT' });
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') {
      errors.push(message.params?.exceptionDetails?.exception?.description || message.params?.exceptionDetails?.text);
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params?.type === 'error') {
      errors.push((message.params.args || []).map(arg => arg.value ?? arg.description ?? '').join(' '));
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const reply = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.error) throw new Error(JSON.stringify(reply.error));
    if (reply.result?.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description || reply.result.exceptionDetails.text);
    return reply.result?.result?.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  const until = async (expression, timeout = 15000, interval = 200) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      try {
        const value = await evaluate(expression);
        if (value) return value;
      } catch {}
      await sleep(interval);
    }
    throw new Error(`timeout waiting for: ${expression}\n${errors.join('\n')}`);
  };
  return { id: target.id, ws, evaluate, until, bringToFront: () => send('Page.bringToFront'), close: () => ws.close() };
}

function assert(condition, message) {
  if (!condition) throw new Error('FAIL: ' + message);
  console.log('ok -', message);
}

// The circle button listens for pointerdown/pointerup (tap vs long press), so a
// plain .click() would never reach it.
const pressCircle = (releaseOutside = false) => `(() => {
  const button = document.querySelector('#wotageiCircle');
  if (!button) return false;
  const { left, right, top, bottom } = button.getBoundingClientRect();
  const point = { bubbles: true, pointerId: 1, clientX: (left + right) / 2, clientY: (top + bottom) / 2 };
  button.dispatchEvent(new PointerEvent('pointerdown', point));
  button.dispatchEvent(new PointerEvent('pointerup', { ...point, clientX: ${releaseOutside ? 'right + 1' : 'point.clientX'} }));
  return true;
})()`;
const tapCircle = pressCircle();
const pressUpper = id => `document.getElementById(${JSON.stringify(id)}).dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}))`;
const legsFollowWall = `rig => rig.circlePose?.wall && rig.limbs.every((limb, index) => {
  const [x, y, z] = rig.circlePose.points[10 + index];
  return Math.hypot(x - limb.T.x, y - limb.T.y, z - limb.T.z) < .001;
})`;
const openWotageiMenu = "document.querySelector('#wotageiToggle').click()";

const state = `(() => ({
  inRoom: !!window.__inRoom?.(),
  active: !!(window.__session && window.__session.active),
  owner: window.__session?.initiator || null,
  members: window.__session ? [...window.__session.members] : [],
  npcs: window.__circle ? window.__circle.npcs.length : -1,
  me: window.__myPid,
  stat: document.querySelector('#roomStat')?.textContent || '',
  circleLabel: document.querySelector('#wotageiCircle')?.textContent || '',
  dissolveVisible: !!document.querySelector('#wotageiDissolve') && !document.querySelector('#wotageiDissolve').hidden,
  npcsPosed: window.__circle ? window.__circle.npcs.every(npc => !!npc.rig.circlePose || !!npc.rig.circleActor) : false,
}))()`;

async function checkSolo() {
  const page = await openPage(ROOT);
  const phase = "document.querySelector('#wotageiWall').dataset.phase";
  const tapWall = "document.querySelector('#wotageiWall').click()";
  await page.until('!!window.mygoWotagei && !!window.__scene');
  await page.evaluate("document.querySelector('#snEnterBtn')?.click(); document.querySelector('#heroSkip')?.click(); document.querySelector('#tutSkip')?.click()");
  await page.evaluate(`${openWotageiMenu}; ${tapCircle}`);
  await page.until('window.__session.active');
  assert(await page.evaluate("document.querySelector('#wotageiWall').disabled"), 'one person cannot start a wall');
  const malformed = await page.evaluate(`CrowdMoves.deathwall.assign([
    { angle: NaN, at: NaN, extent: undefined, distance: Infinity },
    { angle: 0, at: 0, extent: 1.6, distance: 1.6 }
  ]).every(slot => [slot.x, slot.z, slot.run, slot.arrives].every(Number.isFinite))`);
  assert(malformed, 'malformed timing data cannot stall the layout search');
  await page.evaluate(tapCircle);
  await page.until('window.__circle.npcs.some(npc => npc.target && npc.shown)');
  const wallStarted = await page.evaluate(`${tapWall}; Date.now()`);
  await page.until(phase + " === 'running'");

  const core = `(() => {
    const { center, npcs } = window.__circle;
    return npcs.every(npc => Math.hypot(npc.x - center.x, npc.z - center.z) < 1.65)
      && !!window.__playerRig.circlePose;
  })()`;
  await page.until(core);
  const stayedInCore = await page.evaluate(`(async () => {
    const realNow = Date.now;
    try {
      const tempo = document.getElementById('bpm');
      const before = tempo.value;
      Date.now = () => ${wallStarted} + 26000;
      const render = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const point = () => window.__circle.npcs.map(npc => [npc.x, npc.z]);
      await render();
      const first = point();
      tempo.value = '180';
      tempo.dispatchEvent(new Event('input', { bubbles: true }));
      await render();
      const second = point();
      tempo.value = before;
      tempo.dispatchEvent(new Event('input', { bubbles: true }));
      return ${core} && second.every(([x, z], i) => Math.hypot(x - first[i][0], z - first[i][1]) < .001);
    } finally {
      Date.now = realNow;
    }
  })()`);
  assert(stayedInCore, 'the wall keeps moving independently of stage BPM');
  await page.evaluate(`document.querySelector('[data-technique="raisnake"]').click()`);
  await page.until(`(() => {
    const rig = window.__circle.npcs[0].rig;
    const upper = rig.circleUpperPose;
    if (!upper || !(${legsFollowWall})(rig)) return false;
    const expected = upper.chest.map((n, i) => n - upper.hip[i]);
    return Math.hypot(rig.chest.x - rig.hip.x - expected[0],
      rig.chest.y - rig.hip.y - expected[1], rig.chest.z - rig.hip.z - expected[2]) < .02;
  })()`);
  assert(true, 'NPC plays the chosen technique in its torso while its legs still follow the wall');

  await page.evaluate(pressUpper('cPeacock'));
  await page.until(`[window.__playerRig, window.__circle.npcs[0].rig].every(rig =>
    (${legsFollowWall})(rig) && rig.peacocks[1].g.visible && rig.limbs[1].W.y - rig.chest.y > .35)`);
  assert(true, 'player and NPC raise the peacock without replacing the wall legs');
  await page.evaluate(pressUpper('cPeacock'));
  await page.evaluate(pressUpper('cUo'));
  await page.until(`[window.__playerRig, window.__circle.npcs[0].rig].every(rig =>
    (${legsFollowWall})(rig) && rig.uoRigs.every(prop => prop.g.visible)) && window.__circle.npcs[0].state.ug > .05`);
  assert(true, 'player and NPC spin UO while their feet are driven by the wall');
  const movement = await page.evaluate(`(() => {
    const move = CrowdMoves.deathwall;
    const ring = { x: 0, z: 0 };
    const approaches = Array.from({ length: 20 }, (_, i) => ({
      angle: i * 2.399963, at: i === 19 ? 6600 : 0, extent: 3.6, distance: 3.6,
    }));
    const slots = move.assign(approaches);
    const actors = slots.map((slot, index) => {
      const { angle, at } = approaches[index];
      return { index, slot, at, origin: {
        x: 3.6 * Math.cos(angle), z: 3.6 * Math.sin(angle), yaw: 0,
      }};
    });
    const age = 10000;
    const sample = (actor, ms) => move.sample(actor, ring, age + ms);
    const scatter = (actor, ms) => move.scatter(actor, ring, age, ms, actor.origin);
    const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const center = actors[0], outer = actors.filter(actor => actor.slot.radius >= 1.45);
    const zero = move.sample(center, ring, 0);
    const firstStep = move.sample(center, ring, 55);
    const jumpOnly = actors.every(actor => {
      const samples = Array.from({ length: 145 }, (_, i) => sample(actor, 15 * i));
      return samples.some(p => p.stance.liftL > .11)
        && samples.every((p, i) => p.stance.liftL === p.stance.liftR
          && (!i || p.stance.liftL || samples[i - 1].stance.liftL || distance(p, samples[i - 1]) < .001));
    });
    const flights = actor => {
      const arcs = [];
      let arc = [];
      for (let ms = 0; ms <= 2600; ms += 12) {
        const p = sample(actor, ms);
        if (p.stance.liftL > .005) arc.push(p);
        else if (arc.length) {
          if (arc.length >= 16) arcs.push(arc);
          arc = [];
        }
      }
      return arcs;
    };
    const arcs = outer.flatMap(flights);
    const inwardBounces = arcs.filter(arc => {
      const start = distance(arc[0], ring), end = distance(arc.at(-1), ring);
      const impact = Math.min(...arc.slice(4, -4).map(p => distance(p, ring)));
      return start - impact > .077 && end - impact > .059;
    });
    const acceleratingImpact = actors.slice(0, 7).every(actor => {
      const runMs = actor.slot.run / .00165;
      const at = ms => move.sample(actor, ring, actor.at + ms);
      const early = distance(at(runMs * .12), at(runMs * .23));
      const late = distance(at(runMs * .78), at(runMs * .89));
      const before = distance(at(runMs - 12), at(runMs));
      const contact = distance(at(runMs), at(runMs + 12));
      const load = at(runMs + 79);
      const airborne = at(runMs + 173);
      return late > early * 1.7 && contact > before * .8
        && load.crouch > at(runMs - 12).crouch + .17
        && load.stance.liftL < .008 && load.stance.liftR < .008
        && airborne.stance.liftL > .04 && airborne.stance.liftR > .04
        && distance(at(runMs + 80), at(runMs + 96)) > .006;
    });
    const chargeIntoJump = actors.slice(0, 7).every(actor => {
      const frames = Array.from({ length: 140 }, (_, i) => move.sample(actor, ring, i * 10));
      const firstFlight = frames.findIndex(p => p.stance.liftL > .07 && p.stance.liftR > .07);
      if (firstFlight < 12) return false;
      const steps = frames.slice(firstFlight - 12, firstFlight).map((p, i) =>
        distance(p, frames[firstFlight - 11 + i]));
      return Math.min(...steps) > .001 && Math.max(...steps) < .12;
    });
    const allArcs = flights(outer[0]);
    const variedJumps = new Set(allArcs.map(arc => arc.length)).size >= 3
      && new Set(allArcs.map(arc => Math.max(...arc.map(p => p.stance.liftL)).toFixed(2))).size >= 3;
    const sizes = [1.6, 3.6];
    const runs = sizes.map(extent => move.assign([{ angle: 0, at: 0, extent, distance: extent }])[0].run);
    const durations = sizes.map(move.scatterDuration);
    const kicks = sizes.map((extent, index) => {
      const slot = move.assign([{ angle: 0, at: 0, extent, distance: extent }])[0];
      const actor = { index: 0, at: 0, slot, origin: { x: extent, z: 0, yaw: -Math.PI / 2 } };
      const runMs = runs[index] / .00165;
      const speed = elapsed => {
        const pose = move.sample(actor, ring, elapsed);
        return Math.hypot(pose.vx, pose.vz) * 1.65;
      };
      return { start: speed(0), acceleration: (speed(runMs * .8) - speed(runMs * .2)) / (runMs * .0006) };
    });
    const strongerTakeoff = kicks.every(kick => kick.start > .95 && kick.acceleration > 4.35)
      && kicks[0].acceleration > kicks[1].acceleration * 1.5;
    const routes = sizes.map(extent => {
      const a = { index: 0, at: 0, slot: move.assign([{ angle: 0, at: 0, extent, distance: extent }])[0],
        origin: { x: extent, z: 0, yaw: -Math.PI / 2 } };
      return move.scatter(a, ring, age, durations[0], a.origin, move.scatterDuration(extent));
    });
    const sizeControlsTime = runs[1] - runs[0] > .65
      && durations[0] === 1700 && durations[1] === 3000
      && distance(routes[0], { x: sizes[0], z: 0 }) < .001 && distance(routes[1], {x: sizes[1], z: 0}) > .12;
    const before = actors.map(a => sample(a, 0)), after = actors.map(a => sample(a, 2450));
    const relativePositionsChange = actors.some((a, i) => actors.some((b, j) => {
      return j > i && Math.abs(distance(before[i], before[j]) - distance(after[i], after[j])) > .7;
    }));
    const swaps = actors.filter(actor => actor.slot.exchange);
    const assignedSwap = swaps.some(a => {
      const b = swaps.find(p => p !== a && p.slot.exchange === a.slot.exchange);
      const point = actors.find(p => p !== a && p !== b);
      if (!b || !point) return false;
      const orientation = offset => {
        const p = sample(a, offset), q = sample(b, offset), r = sample(point, offset);
        return (p.x - r.x) * (q.z - r.z) - (p.z - r.z) * (q.x - r.x);
      };
      const signs = Array.from({ length: 32 }, (_, i) => orientation(i * 160));
      return Math.min(...signs) < -.35 && Math.max(...signs) > .35;
    });
    const groupRadius = elapsed => {
      const points = actors.slice(0, -1).map(actor => move.sample(actor, ring, elapsed));
      const x = points.reduce((sum, point) => sum + point.x, 0) / points.length;
      const z = points.reduce((sum, point) => sum + point.z, 0) / points.length;
      return Math.max(...points.map(point => distance(point, { x, z })));
    };
    const contactRadius = Math.min(...Array.from({ length: 38 }, (_, i) => groupRadius(895 + 8 * i)));
    const coreSizes = Array.from({ length: 16 }, (_, i) => groupRadius(3850 + 180 * i)).sort((a, b) => a - b);
    const reboundRadius = coreSizes[coreSizes.length >> 1];
    const compactImpact = contactRadius > .63 && contactRadius < .95
      && contactRadius < reboundRadius * .58 && reboundRadius < 2.1;
    const raise = actor => {
      for (let ms = 0; ms <= 1000; ms += 10) if (scatter(actor, ms).armRaise > .1) return ms;
      return Infinity;
    };
    const raisedAt = actors.map(actor => ({ actor, time: raise(actor), radius: distance(sample(actor, 0), ring) }));
    const staggered = raisedAt.some(a => raisedAt.some(b => a.radius > b.radius + .35 && a.time < b.time - 35));
    const raising = raise(center);
    const stillMoving = actors.every(actor => {
      const ms = Math.max(0, raise(actor) - 55);
      return distance(sample(actor, ms), scatter(actor, ms)) < .001;
    });
    const retreating = actors.filter(actor => {
      const onset = raise(actor);
      const halfway = scatter(actor, onset + 105);
      return halfway.armRaise > .35 && halfway.armRaise < 1
        && distance(halfway, sample(actor, onset + 105)) > .07;
    });
    const independent = retreating.some(actor => raise(actor) + 105 < Math.max(...raisedAt.map(a => a.time)));
    const irregular = new Set(slots.map(slot => slot.radius.toFixed(2))).size >= 15;
    const faceInward = pose => {
      const radius = distance(pose, ring);
      return radius < .85 || (-pose.x * Math.sin(pose.yaw) + pose.z * Math.cos(pose.yaw)) / radius > .8;
    };
    const raisedPose = CrowdMoves.pose(scatter(center, raising + 240));
    const returning = actors.every(actor => distance(scatter(actor, move.scatterMs), actor.origin) < .001)
      && distance(scatter(center, move.scatterMs - 460), center.origin) > .025;
    const lookingInward = outer.every(actor => faceInward(sample(actor, 0))
      && [450, 750, 1200, 1800].every(ms => faceInward(scatter(actor, ms))));
    const late = actors.at(-1);
    const entry = move.sample(late, ring, late.at + late.slot.run / .00165 * .73);
    const approach = (late.origin.x * entry.x + late.origin.z * entry.z)
      / (distance(late.origin, ring) * distance(entry, ring));
    return {
      immediate: distance(zero, center.origin) < .001
        && distance(firstStep, zero) > .04,
      stillMoving,
      staggered,
      jumpOnly,
      variedJumps,
      sizeControlsTime,
      strongerTakeoff,
      relativePositionsChange,
      assignedSwap,
      inwardBounces: arcs.length > 15 && inwardBounces.length / arcs.length > .75,
      acceleratingImpact,
      compactImpact,
      chargeIntoJump,
      irregular,
      independent,
      retreatsWhileRaising: retreating.length >= 12,
      lookingInward,
      highX: [4, 5].every(joint => raisedPose.points[joint][1] > raisedPose.chest[1] + .39),
      nearEntry: approach > .72 && distance(entry, ring) < distance(late.origin, ring) * .63
        && move.assign(approaches.slice(0, -1)).every((slot, i) => distance(slot, slots[i]) < .001),
      traveling: outer.some(actor => distance(sample(actor, 0), sample(actor, 2200)) > .70),
      returning,
    };
  })()`);
  for (const [label, passed] of Object.entries(movement)) assert(passed, 'wall movement: ' + label);

  await page.evaluate(tapCircle);
  await page.until(`(() => {
    const npc = window.__circle.npcs[1];
    const points = npc?.rig.circlePose?.points;
    return points && Date.now() < npc.plan.finish && points[4][0] > points[5][0];
  })()`);
  assert(true, 'an NPC added during the wall uses its charge pose before the ordinary walk finishes');
  for (let i = 2; i < 19; i++) await page.evaluate(tapCircle);
  const packed = await page.until(`(() => {
    const { center, npcs } = window.__circle;
    if (npcs.length !== 19 || !window.__playerRig.circlePose) return false;
    if (Date.now() - Math.max(...npcs.map(npc => npc.plan.at)) < 1400) return false;
    const [x, , z] = window.__playerRig.circlePose.hip;
    const points = [{x, z}, ...npcs];
    const radius = Math.max(...points.map(p => Math.hypot(p.x - center.x, p.z - center.z)));
    if (radius > 2.60 || radius < 1.28) return false;
    let minGap = Infinity;
    points.forEach((a, i) => points.slice(i + 1).forEach(b => {
      minGap = Math.min(minGap, Math.hypot(a.x - b.x, a.z - b.z));
    }));
    return minGap > .24 && { radius, minGap };
  })()`);
  assert(packed, '20 actors retain spacing in the moving core: ' + JSON.stringify(packed));
  const baseline = await page.evaluate('window.__circle.npcs.map(({x, z}) => [x, z])');
  await page.until(`window.__circle.npcs.some((npc, i) =>
    Math.hypot(npc.x - ${JSON.stringify(baseline)}[i][0], npc.z - ${JSON.stringify(baseline)}[i][1]) > .70)`);
  assert(true, 'the rendered group keeps changing positions inside the smaller core');

  await page.evaluate(pressUpper('cPeacock'));
  await page.until("window.__playerRig.peacocks[1].g.visible");
  const stoppedAt = Date.now();
  await page.evaluate(tapWall);
  await page.until(phase + " === 'scattering'");
  await page.until(`(() => {
    const rig = window.__playerRig;
    return (${legsFollowWall})(rig) && rig.circlePose.armRaise > .65
      && rig.limbs[0].W.x > rig.limbs[1].W.x && !rig.peacocks[1].g.visible;
  })()`);
  assert(true, 'scatter gives the X gesture priority while keeping the wall legs');
  await page.until(phase + " === 'idle'", 4000, 40);
  const fullScatter = Date.now() - stoppedAt;
  assert(fullScatter >= 2900 && fullScatter < 3200, '20 actors take longer to return (' + fullScatter + ' ms)');
  assert(await page.evaluate('!window.__playerRig.circlePose && !window.__deathwallRunning()'),
    'solo scatter releases the player pose');
  await page.until("window.__playerRig.peacocks[1].g.visible");
  assert(true, 'the active peacock returns after the X gesture');
  await page.evaluate(pressUpper('cPeacock'));
  await page.evaluate(tapWall);
  await page.until(phase + " === 'running'");
  await page.evaluate("document.querySelector('#wotageiDissolve').click()");
  assert(await page.evaluate("!window.__deathwallRunning() && document.querySelector('#wotageiWall').hidden"),
    'dissolving an active solo wall clears the state');
  await page.close();
}

async function checkLegacyRelay() {
  const page = await openPage(ROOT);
  await page.until('!!window.mygoWotagei && !!window.__scene && window.__mygoBackend === true');
  await page.evaluate(`(() => {
    const app = window.mygoWotagei;
    const receive = app.peerAct;
    app.peerAct = (pid, kind, act) => {
      if (pid === 'server' && kind === 'cstate') window.legacyRound = act.round;
      return receive(pid, kind, act);
    };
    document.querySelector('#snEnterBtn')?.click();
    document.querySelector('#heroSkip')?.click();
    document.querySelector('#roomMake').click();
  })()`);
  await page.until('!!window.__inRoom?.()');
  await page.evaluate(`${openWotageiMenu}; ${tapCircle}`);
  await page.until('!!window.legacyRound?.id && window.__session.active');
  assert(await page.evaluate("document.querySelector('#wotageiWall').hidden"),
    'an old relay can open a circle without exposing unsupported wall controls');

  await page.evaluate(tapCircle);
  await page.until('window.__circle.npcs.length === 1');
  await page.evaluate(`window.__emitAct('cintent', { op: 'wallStart',
    id: window.legacyRound.id, request: crypto.randomUUID() })`);
  await page.until("typeof window.legacyRound?.wall?.members?.[0] === 'string'");
  assert(await page.evaluate('window.__session.active && !window.__deathwallRunning()'),
    'an old wall snapshot leaves the circle active and responsive');
  await page.evaluate(tapCircle);
  await page.until('window.__circle.npcs.length === 2');
  assert(true, 'adding another NPC still works after receiving the old wall snapshot');
  await page.close();
}

async function checkRoom() {
  const host = await openPage(ROOT);
  await host.until('!!window.mygoWotagei');
  await host.until("!!document.querySelector('#roomMake')");
  await host.until('window.__mygoBackend === true');
  await host.evaluate("document.querySelector('#roomMake').click()");
  await host.until('!!window.__inRoom?.()');
  const invite = await host.evaluate("document.querySelector('#roomUrl').value");
  assert(/[?&]room=[a-z0-9]{4,12}/.test(invite), `host created a room (${invite})`);

  const guest = await openPage(invite);
  await guest.until('!!window.mygoWotagei');
  await guest.until("!document.querySelector('#roomJoin').hidden");
  await guest.evaluate("document.querySelector('#roomEnter').click()");
  await guest.until('!!window.__inRoom?.()');
  await host.until("document.querySelector('#roomStat')?.textContent.includes('2')");
  assert(true, 'guest joined the same room');

  // Both open a circle at the same moment: the relay must keep exactly one.
  await host.until("!!document.querySelector('#wotageiCircle')");
  await Promise.all([
    host.evaluate(`${openWotageiMenu}; ${tapCircle}`),
    guest.evaluate(`${openWotageiMenu}; ${tapCircle}`),
  ]);
  await sleep(1500);
  const hostAfterOpen = await host.evaluate(state);
  const guestAfterOpen = await guest.evaluate(state);
  console.log('host after open:', hostAfterOpen);
  console.log('guest after open:', guestAfterOpen);
  assert(hostAfterOpen.active && guestAfterOpen.active, 'both clients see an open circle');
  assert(hostAfterOpen.owner && hostAfterOpen.owner === guestAfterOpen.owner, 'one owner won the race');
  const winner = hostAfterOpen.owner === hostAfterOpen.me ? host : guest;
  const loser = winner === host ? guest : host;

  // The winner adds NPCs; both clients must render them.
  await winner.evaluate(tapCircle);
  await sleep(900);
  await winner.evaluate(tapCircle);
  await sleep(900);
  const withNpcs = await winner.evaluate(state);
  const guestNpcs = await loser.evaluate(state);
  console.log('npcs:', withNpcs.npcs, guestNpcs.npcs, 'labels:', withNpcs.circleLabel, guestNpcs.circleLabel);
  assert(withNpcs.npcs >= 2, 'owner added two NPCs');
  assert(guestNpcs.npcs === withNpcs.npcs, 'guest renders the same NPC count');

  // The other player joins the ring.
  await loser.until("document.querySelector('#wotageiCircle').textContent.includes('加入')");
  await loser.evaluate(tapCircle);
  await sleep(1200);
  const hostJoined = await host.evaluate(state);
  const guestJoined = await guest.evaluate(state);
  console.log('members:', hostJoined.members, guestJoined.members);
  assert(hostJoined.members.length === 2 && guestJoined.members.length === 2, 'both clients agree on circle members');
  assert(hostJoined.members.includes(hostJoined.me) && guestJoined.members.includes(guestJoined.me), 'both players are on the ring');

  // A captured release outside the control cancels the press.
  await loser.evaluate(pressCircle(true));
  await sleep(400);
  const afterCancelledPress = await loser.evaluate(state);
  assert(afterCancelledPress.members.includes(afterCancelledPress.me), 'release outside the button kept the guest on the ring');

  // A joined guest can leave by pressing the same button they used to join.
  await loser.evaluate(tapCircle);
  await Promise.all([winner, loser].map(page =>
    page.until('window.__session.active && window.__session.members.size === 1 && window.__inRoom()')
  ));
  const afterGuestExit = await loser.evaluate(state);
  assert(!afterGuestExit.members.includes(afterGuestExit.me), 'guest left the circle and stayed in the room');
  await loser.evaluate(tapCircle);
  await Promise.all([winner, loser].map(page => page.until('window.__session.members.size === 2')));

  // The owner starts a technique; NPCs follow on the other client. A headless
  // background tab pauses requestAnimationFrame, so bring it to the front.
  await winner.evaluate(`document.querySelector('[data-technique="raisnake"]').click()`);
  await loser.bringToFront();
  await sleep(1400);
  assert((await loser.evaluate(state)).npcsPosed, 'guest NPCs follow the owner technique');

  const wallPhase = "document.querySelector('#wotageiWall').dataset.phase";
  const tapWall = "document.querySelector('#wotageiWall').click()";
  await winner.until("!document.querySelector('#wotageiWall').disabled");
  await winner.evaluate(tapWall);
  await Promise.all([winner, loser].map(page => page.until(wallPhase + " === 'running'")));
  await loser.bringToFront();
  assert(await loser.evaluate("!window.__deathwallParticipating() && !window.__playerRig.circlePose"),
    'the guest is not enrolled when the owner starts');
  await loser.until("document.querySelector('#wotageiWall').textContent === '加入死墙'");
  await loser.evaluate(tapWall);
  await loser.until('window.__deathwallParticipating()');
  const core = `(() => {
    const { center } = window.__circle;
    const close = point => Math.hypot(point[0] - center.x, point[2] - center.z) < 1.7;
    return close(window.__playerRig.circlePose?.hip ?? [99, 0, 99])
      && window.__circle.npcs.every(npc => close([npc.x, 0, npc.z]));
  })()`;
  await loser.until(core);
  await winner.bringToFront();
  await winner.until(core);
  assert(true, 'the owner and opted-in guest both reach the core');
  await winner.evaluate(pressUpper('cPeacock'));
  await loser.bringToFront();
  await loser.until(`window.__circle.npcs.every(({ rig }) =>
    (${legsFollowWall})(rig) && rig.peacocks[1].g.visible && rig.limbs[1].W.y - rig.chest.y > .30)`);
  assert(true, 'the guest sees the wall NPCs inherit the owner’s raised peacock');
  await winner.evaluate(pressUpper('cPeacock'));
  await loser.evaluate(tapWall);
  await loser.until("!window.__deathwallParticipating() && document.querySelector('#wotageiWall').textContent === '加入死墙'");
  assert(await winner.evaluate('window.__deathwallRunning() && window.__deathwallParticipating()'),
    'the guest leaves only their own wall participation');
  await loser.until('!window.__playerRig.circlePose');
  assert(true, 'the guest returns to the ring after opting out');
  await loser.evaluate(tapWall);
  await loser.until('window.__deathwallParticipating()');
  await winner.evaluate(tapCircle);
  await loser.bringToFront();
  await loser.until('window.__circle.npcs.length === 3');
  await loser.until(core);
  assert(true, 'a mid-wall NPC charges into the center on the other client');

  const stopAt = Date.now();
  await winner.evaluate(tapWall);
  await Promise.all([winner, loser].map(page => page.until(wallPhase + " === 'scattering'")));
  await Promise.all([winner, loser].map(page => page.until('!window.__deathwallRunning()', 2500, 35)));
  const scatterMs = Date.now() - stopAt;
  assert(scatterMs >= 1660 && scatterMs < 1900, 'both clients finish the small-circle scatter (' + scatterMs + ' ms)');
  const returned = `(() => {
    const { npcs } = window.__circle;
    return npcs.every(npc => Math.hypot(npc.x - npc.target.x, npc.z - npc.target.z) < 0.1)
      && !window.__playerRig.circlePose;
  })()`;
  for (const page of [winner, loser]) {
    await page.bringToFront();
    await page.until(wallPhase + " === 'idle'");
    assert(await page.until(returned), 'return to current ring seats and release the player pose');
  }

  await winner.evaluate(tapWall);
  await winner.until(wallPhase + " === 'running'");
  // Only the owner may dissolve.
  assert(withNpcs.dissolveVisible, 'dissolve button is visible for the owner');
  await winner.evaluate("document.querySelector('#wotageiDissolve').click()");
  await sleep(1200);
  const hostClosed = await host.evaluate(state);
  const guestClosed = await guest.evaluate(state);
  assert(!hostClosed.active && !guestClosed.active, 'dissolve closed the circle on both clients');
  assert(hostClosed.npcs === 0 && guestClosed.npcs === 0, 'NPCs removed after dissolve');

  await host.close();
  await guest.close();
}

try {
  if (process.argv.includes('--solo')) await checkSolo();
  else if (process.argv.includes('--legacy')) await checkLegacyRelay();
  else await checkRoom();
  const relevant = errors.filter(text => text && !/favicon/i.test(text));
  console.log('page errors:', relevant);
  assert(relevant.length === 0, 'no page errors during the circle session');
} finally {
  chrome.kill();
  await closed;
  rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
}
