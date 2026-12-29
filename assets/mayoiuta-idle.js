// Pose transitions only. Camera, audio, lights and player cues keep their own timeline.
window.createMayoMotion = function (T, cast, correctContacts) {
  'use strict';
  const profiles = [
    // Member, breath period, phase, glance, side lean. Angles are radians.
    ['Tomori', 4.6, 0.2, 0.115, 0.083],
    ['Anon',   3.8, 2.5, 0.091, 0.103],
    ['Soyo',   5.2, 4.9, 0.132, 0.078],
    ['Raana',  4.2, 1.4, 0.165, 0.093],
    ['Taki',   4.8, 3.7, 0.148, 0.067],
  ];
  const pivot = new T.Vector3(), parent = new T.Quaternion();
  const turn = new T.Quaternion(), angles = new T.Euler();

  // Rotate in stage axes. Carry the prop through exactly the same arc as
  // the bone, even though the prop is a sibling of the skinned character.
  function carry(prop) {
    prop.position.sub(pivot).applyQuaternion(turn).add(pivot);
    prop.quaternion.premultiply(turn);
    prop.updateMatrix();
  }
  function rotate(c, bone, x, y, z, prop) {
    turn.setFromEuler(angles.set(x, y, z));
    if (prop) {
      bone.getWorldPosition(pivot).applyMatrix4(c.inv);
      if (Array.isArray(prop)) prop.forEach(carry);
      else carry(prop);
    }
    bone.parent.getWorldQuaternion(parent);
    bone.quaternion.premultiply(turn.multiply(parent).premultiply(parent.invert()));
  }

  const smooth = T.MathUtils.smoothstep;
  const actors = Object.values(cast);
  const idleFrame = clock => 207 - 16 * Math.cos(clock * 1.4);

  function breathe(clock, weight) {
    for (const [id, period, phase, glance, lean] of profiles) {
      const c = cast[id], b = c.byName;
      const beat = clock * 2 * Math.PI / period + phase;
      const breath = Math.sin(beat) * weight;
      const sway = Math.sin(beat * 0.72 + phase) * weight;
      const look = Math.sin(beat * 0.5 + phase + 0.45) * weight;
      // Keep the feet and drum kit planted. Move both sticks with Taki's
      // shoulders, and let the head counter-rotate against the weight shift.
      rotate(c, b.Spine, (c.sticks ? 0.022 : 0.046) * breath,
        0.048 * look, lean * sway, c.sticks || c.prop);
      if (c.strap) updateStrap(c);
      const nod = 0.066 * Math.sin(beat - 0.55) * weight;
      rotate(c, b.Neck, nod, glance * look, 0.032 * Math.cos(beat) * weight - lean * sway * 0.43);
      const blink = 1 - T.MathUtils.smoothstep(Math.abs(beat % (2 * Math.PI) - Math.PI), 0.012, 0.145);
      for (const {skin, active} of c.faces) {
        for (let i = 0; i < active.length; i++) {
          if (active[i] === 0 || active[i] === 1) skin.morphTargetInfluences[i] = blink * weight;
        }
      }
    }
  }

  // Keep sticks and hands clear of the skirt until the first lift.
  function restArms(frame) {
    const c = cast.Taki;
    const outward = smooth(frame, 332, 342) * (1 - smooth(frame, 343, 352));
    const lift = 0.22 + 0.26 * smooth(frame, 329, 344);
    rotate(c, c.byName.RForeArm, -0.36 * (1 - smooth(frame, 341, 355)), -0.10 * outward, 0, c.sticks[0]);
    rotate(c, c.byName.LForeArm, -lift * (1 - smooth(frame, 348, 353)), 0, 0, c.sticks[1]);
  }

  // The generic beat loop is a different take with a wider stance.
  // Capture the outgoing pose once. Blend each stick relative to its hand
  // so the wrist can follow an arc while the fingers retain their grip.
  function capturePracticeStart(c) {
    const hips = c.byName.Hips.position.clone(), feet = c.feet.clone();
    const rotations = c.path.map(b => b.quaternion.clone());
    const props = [[c.prop]];
    if (c.pickMesh) props.push([c.pickMesh]);
    if (c.sticks) props.push([c.sticks[0], c.byName.RHand], [c.sticks[1], c.byName.LHand]);
    const transforms = props.map(([obj, hand]) => {
      const p = new T.Vector3(), q = new T.Quaternion();
      function read() {
        p.copy(obj.position);
        q.copy(obj.quaternion);
        if (hand) {
          hand.updateWorldMatrix(true, false);
          hand.worldToLocal(c.group.localToWorld(p));
          q.premultiply(hand.getWorldQuaternion(parent).invert());
        }
      }
      read();
      const fromP = p.clone(), fromQ = q.clone();
      return {
        read,
        blend(w) {
          p.lerp(fromP, w);
          q.slerp(fromQ, w);
          if (hand) {
            hand.updateWorldMatrix(true, false);
            c.group.worldToLocal(hand.localToWorld(p));
            q.premultiply(hand.getWorldQuaternion(parent));
          }
          obj.position.copy(p);
          obj.quaternion.copy(q);
          obj.updateMatrix();
        }
      };
    });
    return w => {
      for (const prop of transforms) prop.read();
      c.byName.Hips.position.lerp(hips, w);
      c.feet.lerp(feet, w);
      for (let i = 0; i < c.path.length; i++) c.path[i].quaternion.slerp(rotations[i], w);
      for (const prop of transforms) prop.blend(w);
      if (c.strap) updateStrap(c);
    };
  }

  function load(t) {
    for (const c of actors) {
      c.mesh.position.set(0, 0, 0);
      c.group.updateWorldMatrix(true, false);
      c.inv.copy(c.group.matrixWorld).invert();
    }
    applyLivePose(t, cast);
    for (const c of actors) {
      const [left, right] = c.markers;
      c.feet.copy(left.v).lerp(right.v, 0.5).sub(c.mark);
    }
  }

  function pose(t, startWeight = 0, stage = false) {
    load(t);
    if (startWeight && start) for (const blend of start) blend(startWeight);
    correctContacts(cast, t, stage);
  }

  let previous, previousBeat, origin = 0, start;
  pose(0); // Cache the shoe samples in the original opening stance.
  return function sampleMotion(clock, position, beat, stage = false) {
    if (position === null) {
      origin = clock;
      pose(idleFrame(clock) / 60);
      breathe(clock, 1);
      restArms(0);
      previous = null;
      return;
    }
    // The stage can have sampled a different take for the monitor or a cut
    // between two draws at the same paused time.
    if (!stage && previous === position && previousBeat === beat) return;
    if (previous === null) {
      start = null;
      if (beat !== null && position < 0.8) {
        // The sticks are already adjusted for the skirt. For guitars, mix
        // the raw playing poses and solve both wrists only once afterwards.
        const sticks = capturePracticeStart(cast.Taki);
        load(idleFrame(origin) / 60);
        breathe(origin, 1);
        start = actors.map(c => c.sticks ? sticks : capturePracticeStart(c));
      }
      origin = clock - position;
    }
    previous = position;
    previousBeat = beat;
    if (beat !== null) {
      pose((896 - 10 * Math.cos(beat * Math.PI / 2)) / 60, 1 - smooth(position, 0, 0.8));
      return;
    }

    // The silent wide shot has a different pose at both ends: the right
    // wrist jumps 44 cm at the first cut. Ease through the quiet take into
    // its first frame, keeping all subsequent song frames in place.
    const frame = position * 60;
    if (frame < 108) {
      const w = 1 - smooth(frame, 0, 108), phase = origin + position;
      pose((108 + (idleFrame(phase) - 108) * w) / 60);
      breathe(phase, w);
    } else pose(position, 0, stage);
    if (frame < 355) restArms(frame);
  };
};
