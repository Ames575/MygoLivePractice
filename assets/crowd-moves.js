/* 开圈死墙：程序化动作和 12 点骨架。舞台在 -z，yaw=0 面向舞台。 */
window.CrowdMoves = (() => {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
  const heading = (dx, dz) => Math.atan2(dx, -dz);
  // 每个人一套固定随机数：同一人每一帧算出来一样，但人和人之间错开
  function hash01(i, salt) {
    const x = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // ---------------------------------------------------------------------------
  // 身体尺寸与姿态求解
  // ---------------------------------------------------------------------------
  const BODY = {
    hip: 0.92, torso: 0.52, shoulder: 0.185, hipHalf: 0.085,
    upper: 0.29, fore: 0.27, thigh: 0.42, shin: 0.40,
  };

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // 两骨 IK：给根、目标、骨长和极向量，返回中间关节
  function ik2(root, target, l1, l2, pole) {
    const d = sub(target, root);
    const raw = len(d) || 1e-4;
    const reach = clamp(raw, 0.08, l1 + l2 - 0.004);
    const dir = mul(d, 1 / raw);
    const a = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    let p = sub(pole, mul(dir, dot(pole, dir)));
    if (len(p) < 1e-4) p = [0, 0, 1];
    p = norm(p);
    return add(add(root, mul(dir, a)), mul(p, h));
  }

  // 手掌相对肩的位置：[右, 上, 前]（米）。左手第一项为负。
  const HANDS = {
    down: [[-.26, -.60, .02], [.26, -.60, .02]],
    cross: [[.29, -.10, .17], [-.29, -.10, .17]],
    braceL: [[.10, -.20, .27], [-.27, -.11, .17]],
    braceR: [[.27, -.11, .17], [-.10, -.20, .27]],
  };

  function handsMix(a, b, t) {
    t = clamp(t, 0, 1);
    return [
      [lerp(a[0][0], b[0][0], t), lerp(a[0][1], b[0][1], t), lerp(a[0][2], b[0][2], t)],
      [lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)],
    ];
  }

  // d: {x,z,yaw,crouch,lean,side,bob,stance:{spread,fwdL,fwdR,liftL,liftR},hands}
  // 返回 {points[12][3], hip, chest, yaw, head}，points 顺序与游戏骨架一致：
  // 0/1 肩 2/3 肘 4/5 腕 6/7 胯 8/9 膝 10/11 脚
  function pose(d) {
    const yaw = d.yaw || 0;
    const r = [Math.cos(yaw), 0, Math.sin(yaw)];
    const f = [Math.sin(yaw), 0, -Math.cos(yaw)];
    const u = [0, 1, 0];
    const crouch = clamp(d.crouch || 0, 0, 1);
    const lean = d.lean || 0;
    const side = d.side || 0;
    const bob = d.bob || 0;
    const hipY = BODY.hip - crouch * 0.52 + bob;
    const hipC = [d.x, hipY, d.z];
    const chest = add(hipC, add(
      mul(f, Math.sin(lean) * BODY.torso),
      add(mul(u, Math.cos(lean) * BODY.torso), mul(r, Math.sin(side) * BODY.torso))));
    const shL = add(chest, mul(r, -BODY.shoulder));
    const shR = add(chest, mul(r, BODY.shoulder));
    const hipL = add(hipC, mul(r, -BODY.hipHalf));
    const hipR = add(hipC, mul(r, BODY.hipHalf));

    const st = d.stance || {};
    const spread = st.spread == null ? 0.14 : st.spread;
    const base = [d.x, 0, d.z];
    const footL = add(base, add(mul(r, -spread), add(mul(f, st.fwdL || 0), [0, st.liftL || 0, 0])));
    const footR = add(base, add(mul(r, spread), add(mul(f, st.fwdR || 0), [0, st.liftR || 0, 0])));
    const kneeL = ik2(hipL, footL, BODY.thigh, BODY.shin, add(f, mul(r, -0.22)));
    const kneeR = ik2(hipR, footR, BODY.thigh, BODY.shin, add(f, mul(r, 0.22)));

    const hands = d.hands || HANDS.down;
    const wr = (sh, h) => {
      let target = add(sh, add(mul(r, h[0]), add([0, h[1], 0], mul(f, h[2]))));
      const v = sub(target, sh);
      const dist = len(v);
      if (dist > 0.545) target = add(sh, mul(v, 0.545 / dist));
      return target;
    };
    const wrL = wr(shL, hands[0]);
    const wrR = wr(shR, hands[1]);
    const elbowY = lerp(-1, .6, d.armRaise ?? 0);
    const elL = ik2(shL, wrL, BODY.upper, BODY.fore, add(mul(r, -0.9), [0, elbowY, 0]));
    const elR = ik2(shR, wrR, BODY.upper, BODY.fore, add(mul(r, 0.9), [0, elbowY, 0]));

    return {
      points: [shL, shR, elL, elR, wrL, wrR, hipL, hipR, kneeL, kneeR, footL, footR],
      hip: hipC, chest, yaw, head: d.head || 0, headYaw: yaw, spatial: true,
    };
  }

  // ---------------------------------------------------------------------------
  // 场地与座位
  // ---------------------------------------------------------------------------
  function polar(ring, a, radius) {
    return { x: ring.x + Math.cos(a) * radius, z: ring.z + Math.sin(a) * radius };
  }
  function faceCenter(ring, x, z) { return heading(ring.x - x, ring.z - z); }

  function base(seat, over) {
    return Object.assign({
      x: seat.x, z: seat.z, yaw: seat.yaw, crouch: 0, lean: 0, side: 0, bob: 0,
      head: 0, hands: HANDS.down,
      stance: { spread: 0.14, fwdL: 0.02, fwdR: 0.02, liftL: 0, liftR: 0 },
    }, over || {});
  }

  const WALL_SCATTER_MS = 3000;
  const WALL_MIN_SCATTER_MS = 1700;
  const WALL_RATE = .00165;
  const MIN_SPACING = .74;
  const CORE_SCALE = .70;
  const IMPACT_SCALE = .59;
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
  const time = ms => ms * WALL_RATE;
  const IMPACT_TIME = time(88);
  const IMPACT_CARRY = .23;
  const X_LIFT = [[-.12, .38, .22], [.12, .38, .20]];
  const X_CROSS = [[.44, .69, .13], [-.44, .64, .22]];
  const turn = (from, to, t) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
  const circleScale = radius => clamp((radius - 1.6) / 2, 0, 1);
  const scatterDuration = radius => Math.round(WALL_MIN_SCATTER_MS + (WALL_SCATTER_MS - WALL_MIN_SCATTER_MS) * circleScale(radius));
  const sprintDuration = (index, radius, distance) =>
    395 + 485 * circleScale(radius) + 125 * clamp(distance - radius, 0, 3.8) + 125 * hash01(index, 2);

  function drift(beat) {
    const blend = ease(beat / 2);
    return {
      x: (.24 * Math.sin(beat * .49) + .16 * Math.sin(beat * .94)) * blend,
      z: (.21 * Math.sin(beat * .33) - .16 * Math.sin(beat * .79)) * blend,
    };
  }

  function coreAt(ring, beat, weight = 1) {
    const offset = drift(beat);
    return { x: ring.x + offset.x * weight, z: ring.z + offset.z * weight };
  }

  function flowAngle({ radius, angle }, beat) {
    return angle + .075 * beat + .31 * Math.sin(beat * .50)
      + .20 * Math.sin(beat * .53 + radius * .62) + .09 * Math.sin(angle * 2 + beat * .49);
  }

  // Pack individual points by distance, without assigning people to rings.
  // The scored angle is where a candidate will be when this actor arrives.
  function assign(approaches) {
    const slots = [];
    const lanes = [];
    approaches.forEach((approach, index) => {
      const angle = Number.isFinite(approach.angle) ? approach.angle : index * GOLDEN_ANGLE;
      const at = Number.isFinite(approach.at) ? approach.at : 0;
      const extent = Number.isFinite(approach.extent) ? approach.extent : 1.6;
      const distance = Number.isFinite(approach.distance) ? approach.distance : extent;
      let best;
      let bestCost = Infinity;
      const run = time(sprintDuration(index, extent, distance));
      const arrives = time(at) + run;
      for (let j = 0; j < 1024; j++) {
        const baseRadius = .26 * Math.sqrt(j + 1);
        if (baseRadius - .07 > bestCost) break;
        const radius = baseRadius + (hash01(j, 21) - .5) * .14;
        const candidate = { radius, angle: j * GOLDEN_ANGLE + (hash01(j, 22) - .5) * .8 };
        const point = polar({ x: 0, z: 0 }, candidate.angle, radius);
        if (slots.some(slot => Math.hypot(point.x - slot.x, point.z - slot.z) < MIN_SPACING)
          || lanes.some(mark => Math.hypot(point.x - mark.x, point.z - mark.z) < .56)) continue;
        const alignment = 1 - Math.cos(flowAngle(candidate, arrives) - angle);
        const cost = radius + alignment * Math.min(radius, .83) + hash01(j, 23) * .12;
        if (cost < bestCost) { best = { ...candidate, ...point }; bestCost = cost; }
      }
      if (!best) {
        const radius = Math.max(0, ...slots.map(slot => slot.radius),
          ...lanes.map(mark => Math.hypot(mark.x, mark.z))) + MIN_SPACING;
        best = { radius, angle, ...polar({ x: 0, z: 0 }, angle, radius) };
      }
      const startSlope = lerp(.38, .33, circleScale(extent));
      const a = { ...best, run, arrives, startSlope };
      // Reserve the two curved lanes before more people are added. Later
      // arrivals can use the surrounding space without changing the exchange.
      let peer, center, lane, closest = 1.34;
      for (const b of slots) {
        const gap = Math.hypot(a.x - b.x, a.z - b.z);
        if (b.exchange || gap >= closest) continue;
        const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        const dx = a.x - mid.x, dz = a.z - mid.z;
        const paths = [];
        for (let step = 1; step < 8; step++) {
          if (step === 4) continue;
          const angle = step * Math.PI / 4;
          paths.push({
            x: mid.x + dx * Math.cos(angle) - dz * Math.sin(angle) * .72,
            z: mid.z + dz * Math.cos(angle) + dx * Math.sin(angle) * .72,
          });
        }
        if (paths.some(p => slots.some(slot => slot !== b && Math.hypot(p.x - slot.x, p.z - slot.z) < .60)
          || lanes.some(mark => Math.hypot(p.x - mark.x, p.z - mark.z) < .41))) continue;
        peer = b;
        center = mid;
        closest = gap;
        lane = paths;
      }
      if (peer) {
        const begin = Math.max(a.arrives, peer.arrives) + 1.4 + hash01(index, 17) * 1.5;
        const period = 3.9 + hash01(index, 19) * 1.55;
        a.exchange = peer.exchange = { ...center, at: begin, period };
        lanes.push(...lane);
      }
      slots.push(a);
    });
    return slots;
  }

  function changedPlace(slot, beat) {
    const turn = slot.exchange;
    if (!turn || beat <= turn.at) return slot;
    const cycle = (beat - turn.at) / turn.period;
    const pass = Math.floor(cycle);
    const sweep = (pass + ease((cycle - pass) / .71)) * Math.PI;
    const x = slot.x - turn.x;
    const z = slot.z - turn.z;
    const cos = Math.cos(sweep), sin = Math.sin(sweep);
    return { x: turn.x + x * cos - z * sin * .72, z: turn.z + z * cos + x * sin * .72 };
  }

  function flow(actor, ring, beat) {
    const { index, slot } = actor;
    const center = coreAt(ring, beat);
    const place = changedPlace(slot, beat);
    const bearing = Math.atan2(place.z, place.x);
    const offset = Math.hypot(place.x, place.z);
    const angle = flowAngle({ radius: offset, angle: bearing }, beat);
    const surge = .055 * Math.sin(beat * 1.23 + slot.angle * 2.1 + slot.radius);
    const lunge = .07 * Math.max(0, Math.sin(beat * (2.5 + hash01(index, 7) * 1.6) + index));
    const radius = Math.max(.105, offset + surge - lunge);
    const x = radius * Math.cos(angle), z = radius * Math.sin(angle);
    const pinch = .13 * Math.sin(beat * .57 + .7 * z);
    const shear = .13 * Math.sin(beat * .39 + x * .69);
    return {
      x: center.x + CORE_SCALE * (x * (1 + pinch) + z * shear),
      z: center.z + CORE_SCALE * (z * (1 - pinch) + x * shear * .55),
    };
  }

  function landingSpot(actor, ring, beat, step) {
    const spot = flow(actor, ring, beat);
    const core = coreAt(ring, beat);
    const edge = Math.atan2(spot.z - core.z, spot.x - core.x);
    const slide = (hash01(actor.index, 143 + step) - .5) * .33 * CORE_SCALE;
    return { x: spot.x - Math.sin(edge) * slide, z: spot.z + Math.cos(edge) * slide };
  }

  function jump(actor, ring, beat, launch, first) {
    const { index } = actor;
    const period = .63 + hash01(index, 3) * .22;
    const start = step => launch + (step + (step ? (hash01(index, 31 + step) - .5) * .44 : 0)) * period;
    beat = Math.max(beat, launch);
    let step = Math.floor((beat - launch) / period);
    if (beat < start(step)) step--;
    else if (beat >= start(step + 1)) step++;
    const at = start(step), next = start(step + 1);
    const cycle = (beat - at) / (next - at);
    const gather = step ? .018 + hash01(index, 71 + step) * .075 : 0;
    const airTime = .71 + hash01(index, 83 + step) * .16;
    const flight = clamp((cycle - gather) / airTime, 0, 1);
    const arc = Math.sin(Math.PI * flight) ** 1.28;
    const progress = step ? ease(flight) : flight * (1 + flight - flight * flight);
    const takeoff = step ? landingSpot(actor, ring, at, step) : first;
    const landing = landingSpot(actor, ring, next, step + 1);
    const core = coreAt(ring, at);
    const dx = core.x - takeoff.x, dz = core.z - takeoff.z;
    const distance = Math.hypot(dx, dz);
    const inward = Math.min(distance * .68, CORE_SCALE * (.38 + hash01(index, 47 + step) * .30));
    const bend = Math.atan2(dz, dx) + (hash01(index, 57 + step) - .5) * .62;

    // The first part of the arc carries the body inward. The second part
    // lets it rebound onto a new landing point without a turn at the apex.
    const weight = 2 * progress * (1 - progress);
    // The first leap starts with the same velocity as the end of contact.
    const carry = airTime * (next - at) / 2;
    const bendX = step ? Math.cos(bend) * inward : first.vx * carry;
    const bendZ = step ? Math.sin(bend) * inward : first.vz * carry;
    return {
      x: lerp(takeoff.x, landing.x, progress ** 2) + bendX * weight,
      z: lerp(takeoff.z, landing.z, progress ** 2) + bendZ * weight,
      lift: arc * (.115 + hash01(index, 18 + step) * .144),
      load: 1 - ease(Math.min(cycle, 1 - cycle) / (.12 + hash01(index, 97 + step) * .11)),
      hit: Math.sin(Math.PI * clamp((flight - .10) / .70, 0, 1)) ** 2,
    };
  }

  function charge(actor, ring, beat, at, run, rhythm) {
    const { index, origin } = actor;
    const core = coreAt(ring, beat);
    const arrival = coreAt(ring, at + run);
    const rebound = flow(actor, ring, at + run);
    // The first contact is much tighter than the sustained rebound area.
    const target = {
      x: lerp(arrival.x, rebound.x, IMPACT_SCALE),
      z: lerp(arrival.z, rebound.z, IMPACT_SCALE),
    };
    const lead = heading(target.x - origin.x, target.z - origin.z);
    const t = clamp((beat - at) / run, 0, 1);
    const startSlope = actor.slot.startSlope;
    const acceleration = 1 - startSlope;
    const progress = t * (startSlope + acceleration * t);
    const velocity = (startSlope + 2 * acceleration * t) / run;
    const arcSize = (hash01(index, 12) - .5) * .54;
    const arc = Math.sin(Math.PI * progress) * arcSize;
    const arcSlope = Math.PI * Math.cos(Math.PI * progress) * arcSize;
    const stride = Math.sin(progress * TAU * (1.55 + hash01(index, 5) * .65) + rhythm);
    const x = lerp(origin.x, target.x, progress) + Math.cos(lead) * arc;
    const z = lerp(origin.z, target.z, progress) + Math.sin(lead) * arc;
    return base(origin, {
      x, z, yaw: faceCenter(core, x, z), crouch: .12 + .05 * Math.abs(stride), lean: .19 + t * .25,
      vx: ((target.x - origin.x) + Math.cos(lead) * arcSlope) * velocity,
      vz: ((target.z - origin.z) + Math.sin(lead) * arcSlope) * velocity,
      side: stride * .05, bob: .035 * Math.abs(stride), hands: HANDS.cross, head: .12,
      stance: {
        spread: .16, fwdL: stride * .34, fwdR: -stride * .34,
        liftL: Math.max(0, stride) * .22, liftR: Math.max(0, -stride) * .22,
      },
    });
  }

  function contact(ring, chargeEnd, starts, beat) {
    const t = clamp((beat - starts) / IMPACT_TIME, 0, 1);
    const loss = 1 - IMPACT_CARRY;
    const carry = IMPACT_TIME * t * (1 - loss * t / 2);
    const x = chargeEnd.x + chargeEnd.vx * carry;
    const z = chargeEnd.z + chargeEnd.vz * carry;
    const load = ease(t);
    const plant = 1 - ease(t / .60);
    const { stance } = chargeEnd;
    return {
      ...chargeEnd,
      x, z, yaw: faceCenter(coreAt(ring, beat), x, z),
      vx: chargeEnd.vx * (1 - loss * t),
      vz: chargeEnd.vz * (1 - loss * t),
      crouch: lerp(chargeEnd.crouch, .40, load),
      lean: lerp(chargeEnd.lean, .57, load),
      bob: chargeEnd.bob * plant,
      stance: { ...stance, fwdL: lerp(stance.fwdL, .12, load),
        fwdR: lerp(stance.fwdR, -.05, load), liftL: stance.liftL * plant, liftR: stance.liftR * plant },
    };
  }

  function sample(actor, ring, elapsed) {
    const { index, origin } = actor;
    const beat = time(elapsed);
    const at = time(actor.at);
    const run = actor.slot.run;
    const impact = at + run;
    const launch = impact + IMPACT_TIME;
    const rhythm = hash01(index, 11) * TAU;
    if (beat < impact) return charge(actor, ring, beat, at, run, rhythm);

    // The body is still moving through the compression that follows contact.
    // That loaded pose and remaining momentum feed into the first jump.
    let first = null;
    if (beat < launch + 1.08) {
      const chargeEnd = charge(actor, ring, impact, at, run, rhythm);
      first = contact(ring, chargeEnd, impact, Math.min(beat, launch));
      if (beat < launch) return first;
    }
    const { x, z, lift, load, hit } = jump(actor, ring, beat, launch, first);
    const shoulder = Math.sin(beat * 1.75 + rhythm);
    const recovery = handsMix(HANDS.braceL, HANDS.braceR, (shoulder + 1) / 2);
    const stance = { spread: .16 + load * .025, fwdL: .055, fwdR: .035, liftL: lift, liftR: lift };
    const jumpPose = base(origin, {
      x, z, yaw: faceCenter(coreAt(ring, beat), x, z),
      crouch: .13 + load * .22, lean: .19 + hit * .29, side: shoulder * (.08 + hit * .15),
      bob: lift, head: .10 + hit * .08,
      hands: handsMix(recovery, HANDS.cross, .42 + hit * .58),
      stance,
    });
    const blend = ease((beat - launch) / .16);
    if (blend < 1) {
      for (const key of ['crouch', 'lean', 'side', 'bob', 'head']) jumpPose[key] = lerp(first[key], jumpPose[key], blend);
      for (const key of Object.keys(stance)) stance[key] = lerp(first.stance[key], stance[key], blend);
      jumpPose.hands = handsMix(first.hands, jumpPose.hands, blend);
    }
    return jumpPose;
  }

  function scatter(actor, ring, stop, realElapsed, seat, duration = WALL_SCATTER_MS) {
    const { index } = actor;
    const scale = duration / WALL_SCATTER_MS;
    const elapsed = realElapsed / scale;
    const stopped = sample(actor, ring, stop);
    const center = drift(time(stop));
    const radius = Math.hypot(stopped.x - ring.x - center.x, stopped.z - ring.z - center.z);
    const spread = ease((radius - .35) / 1.8);
    const jitter = hash01(index, 8 + Math.floor(stop / 250) * 17);
    // Slight outward bias, but the individual overlap is larger than it.
    const raiseAt = 35 + spread * 92 + jitter * 251;
    const rising = elapsed - raiseAt;
    if (rising <= 0) return sample(actor, ring, stop + Math.max(0, realElapsed));

    // The X is laid over live jumps. Only after the cross is formed
    // do we blend out the jump and absorb the last landing.
    const crossedAt = 235;
    const brake = 125 + hash01(index, 9) * 38;
    const braking = clamp((rising - crossedAt) / brake, 0, 1);
    const liveMs = Math.min(rising, crossedAt) + brake * braking * (1 - braking / 2);
    const from = sample(actor, ring, stop + (raiseAt + liveMs) * scale);
    const lift = ease(rising / 160);
    const cross = ease((rising - 66) / (crossedAt - 66));
    const walkAt = raiseAt;
    const walkEnd = WALL_SCATTER_MS - hash01(index, 13) * 125;
    const walkElapsed = Math.max(0, elapsed - walkAt);
    const t = clamp(walkElapsed / (walkEnd - walkAt), 0, 1);
    // Get the first outward step on screen while the arms are still rising.
    const progress = 1 - (1 - t) ** 2.02;
    const lowerAt = Math.max(walkAt + 75, raiseAt + 285);
    const lower = ease((elapsed - lowerAt) / (135 + jitter * 90));
    const stepMix = ease(walkElapsed / lerp(245, 145, spread));
    const stride = Math.sin(walkElapsed * (.015 + jitter * .004) + hash01(index, 11) * TAU)
      * ease(walkElapsed / 48) * Math.min(1, (1 - progress) * 8);
    const land = (1 - ease(braking)) * (1 - stepMix);
    const focus = coreAt(ring, time(stop + realElapsed), 1 - ease((elapsed - 570) / (WALL_SCATTER_MS - 570)));
    // Peel out around the core while facing inward. The feet step backwards
    // as the path opens toward the person's original circle seat.
    const fromAngle = Math.atan2(from.z - focus.z, from.x - focus.x);
    const seatAngle = Math.atan2(seat.z - focus.z, seat.x - focus.x);
    const angle = turn(fromAngle, seatAngle, progress * (.55 + .45 * progress));
    const fromRadius = Math.hypot(from.x - focus.x, from.z - focus.z);
    const toRadius = Math.hypot(seat.x - focus.x, seat.z - focus.z);
    const { x, z } = polar(focus, angle, lerp(fromRadius, toRadius, 1 - (1 - progress) ** 1.35));
    const raised = handsMix(handsMix(from.hands, X_LIFT, lift), X_CROSS, cross);
    return base(seat, {
      x, z, yaw: faceCenter(focus, x, z),
      crouch: from.crouch * land + Math.abs(stride) * .07,
      lean: from.lean * land + Math.abs(stride) * .10,
      side: from.side * land, bob: from.bob * land + Math.abs(stride) * .025,
      head: lerp(from.head, -.12, lift) * (1 - lower),
      hands: handsMix(raised, HANDS.down, lower),
      armRaise: lift * (1 - lower),
      stance: {
        spread: lerp(from.stance.spread, .14, 1 - land),
        fwdL: from.stance.fwdL * land + stride * .20,
        fwdR: from.stance.fwdR * land - stride * .20,
        liftL: from.stance.liftL * land + Math.max(0, stride) * .12,
        liftR: from.stance.liftR * land + Math.max(0, -stride) * .12,
      },
    });
  }

  return { pose, deathwall: { assign, sample, scatter, scatterDuration, scatterMs: WALL_SCATTER_MS } };
})();
