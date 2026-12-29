// Constraints for the supplied 60 Hz performance. All distances are metres.
// Corrections are computed from each newly sampled pose, never accumulated.
window.createMayoContacts = function (T) {
  'use strict';
  const V = () => new T.Vector3();
  const point = V();

  // Cache the lower part of each shoe once in the opening pose. Use skinned
  // positions so the near edge of a tilted heel sets the contact height.
  function shoeVertices(c) {
    const soles = [];
    for (const mesh of c.skins) {
      if (!mesh.name.startsWith('body_')) continue;
      const indices = [];
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.boneTransform(i, point).applyMatrix4(mesh.matrixWorld);
        if (point.y - c.group.position.y < 0.085) indices.push(i);
      }
      if (indices.length) soles.push({ mesh, indices });
    }
    return soles;
  }
  function plantFeet(c) {
    c.group.updateMatrixWorld(true);
    c.soles ??= shoeVertices(c);
    let lowest = Infinity;
    for (const { mesh, indices } of c.soles) {
      for (const i of indices) {
        mesh.boneTransform(i, point).applyMatrix4(mesh.matrixWorld);
        lowest = Math.min(lowest, point.y);
      }
    }
    // Move the whole group, including the instrument, onto its own deck.
    c.ground = Number.isFinite(lowest) ? T.MathUtils.clamp(c.group.position.y - lowest, -0.14, 0.045) : 0;
  }

  // The baked wrist can pull the whole picking hand through the soundboard.
  // Work in the guitar's coordinates, including when the performer turns.
  function makePickGuard() {
    const inv = new T.Matrix4(),
      m = new T.Matrix4(),
      delta = new T.Quaternion();
    const vec = () => new T.Vector3(),
      q = () => new T.Quaternion(),
      smooth = T.MathUtils.smoothstep;
    const a = vec(),
      b = vec(),
      h = vec(),
      axis = vec(),
      bend = vec(),
      target = vec(),
      elbow = vec(),
      u = vec(),
      v = vec();
    const parent = q(),
      upper = q(),
      lower = q(),
      wrist = q();
    const surface = { Soyo: 0.025, Anon: 0.029, Raana: 0.039 };
    const clamp = T.MathUtils.clamp,
      tip3 = vec(),
      face = vec().set(0, 0, 1);
    function move(A, B, H, dx, dz, front = 0, dy = 0) {
      // Project the original elbow onto the two-bone solution circle, retaining
      // both segment lengths and the absolute wrist orientation (including pick).
      const read = (bone, pos, rot) => {
        m.multiplyMatrices(inv, bone.matrixWorld);
        pos.setFromMatrixPosition(m);
        rot.setFromRotationMatrix(m).normalize();
      };
      read(A.parent, u, parent);
      read(A, a, upper);
      read(B, b, lower);
      read(H, h, wrist);
      const l = a.distanceTo(b),
        r = b.distanceTo(h);
      target.copy(h);
      target.x += dx;
      target.y += dy;
      target.z += dz;
      const cover = front
        ? smooth(h.y, 0, 0.1) * (1 - smooth(h.y, 0.29, 0.42)) * smooth(h.x, -0.19, -0.046)
        : 0;
      if (front) {
        target.z = Math.max(target.z, h.z + cover * Math.max(0, front + 0.012 - h.z));
        if (!cover && target.z === h.z) return;
      }
      axis.subVectors(target, a);
      // Keep an elbow bend near full extension. Slide in the plane rather than
      // through the instrument if the desired Z would straighten the arm.
      const reach = l + r,
        spare = Math.max(0, reach - h.distanceTo(a));
      const limit = reach - 0.5 * Math.min(spare, 0.022);
      if (axis.lengthSq() > limit * limit) {
        const planar = Math.sqrt(
          Math.max(0, limit * limit - axis.z * axis.z) / Math.max(1e-10, axis.x * axis.x + axis.y * axis.y)
        );
        axis.x *= planar;
        axis.y *= planar;
      }
      const d = T.MathUtils.clamp(axis.length(), Math.abs(l - r) + 1e-5, l + r - 1e-5);
      axis.normalize();
      target.copy(a).addScaledVector(axis, d);
      const along = (d * d + l * l - r * r) / (2 * d);
      bend.subVectors(b, a);
      bend.addScaledVector(axis, -bend.dot(axis));
      if (bend.lengthSq() < 1e-10) return 0;
      elbow
        .copy(a)
        .addScaledVector(axis, along)
        .addScaledVector(bend.normalize(), Math.sqrt(Math.max(0, l * l - along * along)));
      // Keep the forearm outside the top edge while the picking hand comes forward.
      if (cover) {
        const fraction = 0.5;
        const depth = front - T.MathUtils.lerp(target.z, elbow.z, fraction);
        if (depth > 0) {
          u.crossVectors(axis, bend);
          const radius = elbow.distanceTo(v.copy(a).addScaledVector(axis, along));
          const amount = depth / 0.052;
          const angle = cover * 0.43 * Math.tanh((amount * u.z) / (u.z * u.z + 0.11) / 0.43);
          elbow.copy(v).addScaledVector(bend.applyAxisAngle(axis, angle), radius);
        }
      }
      upper.premultiply(
        delta.setFromUnitVectors(u.subVectors(b, a).normalize(), v.subVectors(elbow, a).normalize())
      );
      lower.premultiply(
        delta.setFromUnitVectors(u.subVectors(h, b).normalize(), v.subVectors(target, elbow).normalize())
      );
      A.quaternion.multiplyQuaternions(parent.invert(), upper);
      B.quaternion.multiplyQuaternions(upper.invert(), lower);
      H.quaternion.multiplyQuaternions(lower.invert(), wrist);
      return target.x - h.x - dx;
    }
    return (c, f) => {
      const { LArm, LForeArm, LHand, LIndex3 } = c.byName;
      inv.copy(c.prop.matrix).invert().multiply(c.inv);
      LIndex3.updateWorldMatrix(true, false);
      // Ease the one-frame bass lift together with the fretting wrist.
      if (c.id === 'Soyo' && f > 512 && f < 521) {
        const lift = 0.036 * (smooth(f, 512, 521) - clamp(f - 516, 0, 1));
        u.set(0, lift, 0).applyQuaternion(delta.copy(c.prop.quaternion).invert());
        move(LArm, LForeArm, LHand, u.x, u.z, 0, u.y);
        c.prop.position.y += lift;
        c.prop.updateMatrix();
        updateStrap(c);
        inv.copy(c.prop.matrix).invert().multiply(c.inv);
        LIndex3.updateWorldMatrix(true, false);
      }
      tip3.setFromMatrixPosition(LIndex3.matrixWorld).applyMatrix4(inv);
      // The distal index joint sits just above the strings. Outliers in the
      // original wrist targets put the fretting hand through or off the neck.
      const fz = c.id === 'Soyo' ? 0.039 : 0.046;
      const dx = clamp(tip3.x, 0, 0.024) - tip3.x;
      const dz = clamp(tip3.z, fz - 0.008, fz + 0.011) - tip3.z;
      if (dx || dz) {
        const miss = move(LArm, LForeArm, LHand, dx, dz);
        // If the fret is outside arm reach, angle the neck about the bridge.
        if (miss < -0.00001 && tip3.y > 0.4) {
          const angle = Math.min(0.2, -miss / (tip3.y - 0.24));
          u.set(0, 0.24, 0).applyQuaternion(c.prop.quaternion);
          c.prop.quaternion.multiply(delta.setFromAxisAngle(face, angle));
          c.prop.position.add(u).sub(v.set(0, 0.24, 0).applyQuaternion(c.prop.quaternion));
          c.prop.updateMatrix();
          updateStrap(c);
          inv.copy(c.prop.matrix).invert().multiply(c.inv);
        }
      }
      const { RArm: A, RForeArm: B, RHand: H, RIndex2: index } = c.byName;
      const pick = c.pickMesh || (c.pickMesh = index.getObjectByName('pick_Base_obj'));
      if (!pick?.visible) return;
      pick.updateWorldMatrix(true, false);

      m.multiplyMatrices(inv, pick.matrixWorld);
      const p = m.elements;
      const weight =
        (1 - smooth(Math.abs(p[12]), 0.095, 0.14)) *
        smooth(p[13], 0.065, 0.13) *
        (1 - smooth(p[13], 0.35, 0.43));
      if (p[14] > 0.22 || p[14] < -0.065) return;
      const follow = smooth(p[14], -0.065, 0) * (1 - smooth(p[14], 0.13, 0.22));
      const pts = pick.geometry.attributes.position;
      let tip = Infinity;
      for (let i = 0; i < pts.count; i++)
        tip = Math.min(tip, p[2] * pts.getX(i) + p[6] * pts.getY(i) + p[10] * pts.getZ(i) + p[14]);
      let depth = surface[c.id] - tip;
      for (const name of ['RThumb3', 'RIndex3', 'RMiddle3', 'RRing3', 'RPinky3']) {
        const f = c.byName[name];
        f.updateWorldMatrix(true, false);
        u.setFromMatrixPosition(f.matrixWorld).applyMatrix4(inv);
        depth = Math.max(depth, surface[c.id] + 0.006 - u.z);
      }
      move(A, B, H, 0, Math.max(0, depth) * weight, (surface[c.id] + 0.019) * follow);
    };
  }
  const guardPick = makePickGuard();

  // Drum-local coordinates in metres. Rotate each arm and its stick as
  // one about the elbow so skin, fingers and instrument stay in contact.
  const axis = V(),
    pivot = V(),
    rot = new T.Quaternion(),
    invQ = new T.Quaternion(),
    tip = V(),
    grip = V();
  // These short sections switch between two elbow bends for nearly
  // identical hand targets. Interpolate the bend direction about the
  // shoulder-to-wrist axis while keeping the original wrist and stick.
  const elbowSpans = [
    [340, 349, [-0.943, 0.011, 0.332], [-0.276, -0.927, -0.254]],
    [484, 500, [-0.438, -0.358, -0.824], [-0.477, -0.867, -0.146]],
    [560, 568, [-0.301, -0.851, -0.431], [-0.304, -0.919, -0.251]],
  ];
  function steadyElbow(c, frame) {
    if (frame <= 340 || frame >= 568) return;
    for (const [lo, hi, from, to] of elbowSpans) {
      if (frame <= lo || frame >= hi) continue;
      const t = (frame - lo) / (hi - lo);
      const { RArm: arm, RForeArm: fore, RHand: hand } = c.byName;
      const shoulder = arm.getWorldPosition(V());
      const axis = hand.getWorldPosition(V()).sub(shoulder).normalize();
      const current = fore.getWorldPosition(V()).sub(shoulder).projectOnPlane(axis).normalize();
      const goal = V().fromArray(from).lerp(V().fromArray(to), t).projectOnPlane(axis).normalize();
      const parent = arm.parent.getWorldQuaternion(new T.Quaternion());
      const grip = hand.getWorldQuaternion(new T.Quaternion());
      const turn = new T.Quaternion().setFromUnitVectors(current, goal);
      arm.quaternion.premultiply(turn.multiply(parent).premultiply(parent.invert()));

      // Retain the forearm's roll between the two original keyframes.
      const offset = 3 + c.path.indexOf(fore) * 4;
      const read = f => new T.Quaternion().fromArray(c.pose, c.stride * f + offset).normalize();
      const ref = read(lo).slerp(read(hi), t);
      const nominal = hand.position.clone().normalize().applyQuaternion(ref);
      const actual = hand.position.clone().normalize().applyQuaternion(fore.quaternion);
      fore.quaternion.setFromUnitVectors(nominal, actual).multiply(ref);
      hand.quaternion.copy(fore.getWorldQuaternion(parent).invert().multiply(grip));
    }
  }

  function clearDrums(c) {
    for (let i = 0; i < 2; i++) {
      const stick = c.sticks[i],
        fore = c.byName[i ? 'LForeArm' : 'RForeArm'];
      grip.copy(stick.position).sub(c.prop.position);
      tip.set(0, 0, 1).applyQuaternion(stick.quaternion);
      const ramp = T.MathUtils.smoothstep;
      const contact = i
        ? ramp(0.91 - grip.y, 0, 0.01) * ramp(tip.z, -0.25, -0.23)
        : ramp(grip.x, 0.13, 0.14) * ramp(0.98 - grip.y, 0, 0.01) * ramp(tip.x, 0.5, 0.52);
      if (!contact) continue;
      fore.getWorldPosition(pivot).applyMatrix4(c.inv).sub(c.prop.position);
      let angle = 0;
      const tx = grip.x + tip.x * 0.324,
        ty = grip.y + tip.y * 0.324,
        tz = grip.z + tip.z * 0.324;
      const tom = ramp(tx, -0.028, 0.035) * ramp(tz, 0.464, 0.528),
        tom2 = ramp(ty, 0.674, 0.749);
      const hat = i ? ramp(ty, 0.725, 0.866) * ramp(tip.x, 0.24, 0.42) * ramp(0.393 - tz, 0, 0.095) : 1;
      // Sample the full shaft, including the heel behind the grip.
      for (let j = 0; j <= 24; j++) {
        const t = -0.074 + (0.398 * j) / 24;
        const x = grip.x + tip.x * t,
          y = grip.y + tip.y * t,
          z = grip.z + tip.z * t;
        let h = -1;
        if (i) {
          // Tilted snare and two rack toms, including the raised rims.
          const r = Math.hypot(x - 0.278, z - 0.374);
          h =
            0.604 +
            0.097 * x +
            0.128 * z +
            0.012 * T.MathUtils.smoothstep(r, 0.15, 0.17) -
            1.65 * Math.max(0, r - 0.187);
          h = Math.max(
            h,
            y -
              0.007 +
              (0.629 -
                0.159 * x +
                0.471 * z -
                2 * Math.max(0, Math.hypot(x - 0.204, z - 0.66) - 0.18) -
                y) *
                tom,
            0.575 +
              0.14 * x +
              0.361 * z -
              2 * Math.max(0, Math.hypot(x - 0.548, z - 0.556) - 0.166) -
              0.26 * (1 - tom2)
          );
        }
        // Hi-hat strikes from either hand.
        if (hat)
          h = Math.max(
            h,
            0.863 +
              0.15 * (x - 0.503) -
              1.65 * Math.max(0, Math.hypot(x - 0.7, z - 0.242) - 0.199) -
              0.26 * (1 - hat)
          );
        if (h + 0.007 > y)
          angle = Math.max(angle, (h + 0.007 - y) / Math.max(0.12, i ? z - pivot.z : x - pivot.x));
      }
      if (angle <= 0) continue;
      angle = contact * Math.min(angle + Math.max(0, angle - 0.3) * 0.41, i ? 0.59 : 0.17);
      axis.set(i ? -1 : 0, 0, i ? 0 : 1);
      rot.setFromAxisAngle(axis, angle);
      stick.position.sub(c.prop.position).sub(pivot).applyQuaternion(rot).add(pivot).add(c.prop.position);
      stick.quaternion.premultiply(rot);
      fore.parent.getWorldQuaternion(invQ).invert();
      fore.quaternion.premultiply(rot.setFromAxisAngle(axis.applyQuaternion(invQ), angle));
    }
  }

  // The left hand holds the microphone. Open its thumb only when the
  // pad, sampled 16 mm from the last joint, approaches the shaft.
  const micInv = new T.Matrix4(),
    pad = new T.Vector3();
  function avoidMic(c, f) {
    c.prop.updateWorldMatrix(true, false);
    micInv.copy(c.prop.matrixWorld).invert();
    c.byName.LThumb3.updateWorldMatrix(true, false);
    pad.set(0.016, 0, 0).applyMatrix4(c.byName.LThumb3.matrixWorld).applyMatrix4(micInv);
    const angle =
      T.MathUtils.clamp((0.022 - pad.y) * 12, 0, 0.185) *
      (1 - T.MathUtils.smoothstep(Math.abs(pad.z), 0.018, 0.03));
    c.byName.LThumb1.rotateY(-angle).rotateZ(0.52 * angle);
    // During two-handed phrases the free thumb crosses the mic axis.
    // Smooth 60 Hz contact windows avoid a reversal in the radial normal
    // at the centre of the grip. No previous-frame state survives seeks.
    const z = c.byName.RThumb1;
    const w = (a, b, k = 8) => T.MathUtils.smoothstep(f, a - k, a) - T.MathUtils.smoothstep(f, b, b + k);
    // Briefly open the little finger as the singer closes her grip.
    const open = w(865, 869, 6);
    c.byName.LPinky1.rotateY(0.2 * open).rotateZ(0.3 * open);
    c.byName.LPinky2.rotateZ(0.3 * open);
    const out =
      0.17 * w(1042, 1313) +
      0.25 * w(1328, 1344) +
      0.25 * w(1944, 1948, 7) +
      0.18 * w(1956, 2061, 7) +
      0.34 * w(2068, 2073) +
      0.17 * w(2549, 2604) +
      0.16 * w(2781, 2825) +
      0.1 * w(2977, 2977) +
      0.24 * w(3035, 3042) +
      0.23 * w(3174, 3209) +
      0.32 * w(3714, 3719) +
      0.11 * w(4091, 4093, 4) +
      0.14 * w(4114, 4157) +
      0.25 * w(4175, 4241) +
      0.32 * w(4319, 4390);
    const up = 0.397 * w(1933, 1940, 10) + 0.07 * w(1944, 1947, 5) + 0.33 * w(4082, 4089, 7);
    z.rotateY(up - 0.28 * out);
    z.rotateZ(-out);
  }

  return function correct(cast, t, stage = false) {
    const drummer = cast.Taki;
    // The push-in before the cut at frame 3043 offsets the player but not the kit.
    // The concert stage already anchors the player and shoes to the deck.
    if (!stage && t >= 3016 / 60 && t < 3043 / 60) {
      const shift = drummer.mesh.position;
      shift.x = -T.MathUtils.clamp(drummer.feet.x - drummer.prop.position.x - 0.25, 0, 0.22);
      shift.y = -T.MathUtils.clamp(drummer.feet.y - 0.116, 0, 0.11);
      for (const stick of drummer.sticks) stick.position.add(shift);
    }
    steadyElbow(drummer, t * 60);
    clearDrums(drummer);
    avoidMic(cast.Tomori, t * 60);
    for (const c of [cast.Anon, cast.Soyo, cast.Raana]) guardPick(c, t * 60);
    if (!stage) for (const c of [cast.Anon, cast.Soyo, cast.Raana, cast.Tomori]) plantFeet(c);
  };
};
