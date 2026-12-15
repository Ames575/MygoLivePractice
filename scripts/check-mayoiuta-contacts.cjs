// Offline regression for the installed 60 Hz performance. No WebGL or network.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const zlib = require('node:zlib');
const T = require('../assets/three.min.js');

// Use the browser bundle's actual meshes, keyframes and IK. Only texture
// decoding and the browser-global decompressor need stand-ins under Node.
global.window = global.self = global;
global.THREE = T;
global.fflate = {unzlibSync: bytes => new Uint8Array(zlib.inflateSync(bytes))};
T.TextureLoader.prototype.load = function(url, done) {
  const texture = new T.Texture();
  done(texture);
  return texture;
};
const directory = process.env.MYGO_MAYOIUTA_DIR || path.join(__dirname, '../assets');
require(path.resolve(directory, 'mayoiuta.local.js'));
require('../assets/mayoiuta-contact.js');
require('../assets/mayoiuta-idle.js');

const frames = 6229;
const surfaces = {Soyo: .025, Anon: .029, Raana: .039}; // soundboard Z in metres
const fingers = ['RThumb3', 'RIndex3', 'RMiddle3', 'RRing3', 'RPinky3'];
const point = new T.Vector3(), inverse = new T.Matrix4(), matrix = new T.Matrix4();

function checkStrings(c, where) {
  inverse.copy(c.prop.matrixWorld).invert();
  point.setFromMatrixPosition(c.byName.LIndex3.matrixWorld).applyMatrix4(inverse);
  assert(Math.abs(point.x) <= .03 && point.z >= .025 && point.z <= .06, where + ' fretting hand');

  const pick = c.byName.RIndex2.getObjectByName('pick_Base_obj');
  assert(pick && pick.parent === c.byName.RIndex2, where + ' pick attachment');
  matrix.multiplyMatrices(inverse, pick.matrixWorld);
  point.setFromMatrixPosition(matrix);
  // Ignore raised hands and flourishes outside the main string area.
  if (!pick.visible || Math.abs(point.x) >= .095 || point.y <= .13 || point.y >= .35) return;
  const surface = surfaces[c.id], vertices = pick.geometry.attributes.position;
  let depth = -Infinity;
  for (let i = 0; i < vertices.count; i++) {
    point.fromBufferAttribute(vertices, i).applyMatrix4(matrix);
    depth = Math.max(depth, surface - point.z);
  }
  for (const name of fingers) {
    point.setFromMatrixPosition(c.byName[name].matrixWorld).applyMatrix4(inverse);
    depth = Math.max(depth, surface + .006 - point.z);
  }
  assert(depth <= .005, where + ' picking hand depth ' + depth);
  c.pickingFrames++;
}

function checkFeet(c, where) {
  let lowest = Infinity;
  for (const {mesh, indices} of c.soles) {
    for (const index of indices) {
      mesh.boneTransform(index, point).applyMatrix4(mesh.matrixWorld);
      lowest = Math.min(lowest, point.y);
    }
  }
  // Placement adds c.ground to the group after sampling the pose.
  const gap = lowest - c.group.position.y + c.ground;
  assert(Math.abs(gap) < .002, where + ' sole gap ' + gap);
}

const ray = new T.Raycaster(), direction = new T.Vector3();
function stickHitsKit(stick, kit) {
  // Test only the actual shaft length, including the butt behind the grip.
  const box = stick.getObjectByProperty('isMesh', true).geometry.boundingBox;
  point.set(0, 0, box.min.z).applyMatrix4(stick.matrixWorld);
  direction.set(0, 0, 1).transformDirection(stick.matrixWorld);
  ray.set(point, direction);
  ray.far = box.max.z - box.min.z;
  return ray.intersectObject(kit, true).length > 0;
}

// Exercise the exact sampler used by the stage, including transitions a
// raw song-frame scan misses. Measure in the same space as the practice camera.
function checkOpenings(cast, correct) {
  const sample = createMayoMotion(T, cast, correct);
  for (const bpm of [null, 80, 140, 220]) {
    let before;
    for (let f = -1; f <= (bpm ? 80 : 355); f++) {
      const t = f / 60;
      sample(4.1 + t, f < 0 ? null : t, f < 0 || !bpm ? null : t * bpm / 60);
      const points = [], label = (bpm || 'concert') + ' frame ' + f;
      for (const c of Object.values(cast)) {
        const mark = c.sticks ? c.prop.position : c.feet;
        c.group.position.set(-mark.x, c.ground, -mark.z);
        c.group.updateMatrixWorld(true);
        if (!c.sticks) checkFeet(c, label);
        if (surfaces[c.id]) checkStrings(c, label);
        for (const key of ['Head', 'LHand', 'RHand', 'LForeArm', 'RForeArm', 'LFoot', 'RFoot']) {
          points.push(c.byName[key].getWorldPosition(new T.Vector3()));
        }
        points.push(c.prop.getWorldPosition(new T.Vector3()));
        for (const stick of c.sticks || []) {
          assert(!stickHitsKit(stick, c.prop), label + ' stick intersects kit');
          points.push(new T.Vector3(0, 0, .324).applyMatrix4(stick.matrixWorld));
        }
      }
      if (before) {
        const step = Math.max(...points.map((p, i) => p.distanceTo(before[i])));
        assert(Number.isFinite(step), label);
        if (!f || (!bpm && f === 108)) assert(step < .005, label + ' transition ' + step);
        if (!bpm && f < 108) assert(step < .02, label + ' opening ' + step);
      }
      before = points;
    }
  }
  console.log('Idle, opening shot, first cut and practice starts passed');
}

async function run() {
  assert.equal(Math.round(liveDuration * 60), frames);
  const cast = {}, correct = createMayoContacts(T);
  for (const id of ['Tomori', ...Object.keys(surfaces), 'Taki']) {
    const c = cast[id] = await bandFactory.person(id);
    c.mark = new T.Vector3(...liveMarks[id]);
    c.feet = new T.Vector3();
    c.ground = 0;
    c.prop = gameProp(id);
    c.group.add(c.prop);
    c.pickingFrames = 0;
    if (id === 'Taki') {
      c.sticks = ['Stick_R', 'Stick_L'].map(gameProp);
      c.group.add(...c.sticks);
      assert(c.prop.getObjectByName('Drum_Base_obj')?.isMesh, 'Missing drum kit');
      for (const stick of c.sticks) stick.getObjectByProperty('isMesh', true).geometry.computeBoundingBox();
    }
    c.group.position.copy(c.mark).add(new T.Vector3(0, 1.04, -2.65));
    c.group.updateWorldMatrix(true, false);
    c.inv = c.group.matrixWorld.clone().invert();
  }
  await readyGameProps();
  const drummer = cast.Taki, hands = [drummer.byName.RHand, drummer.byName.LHand];
  const grip = i => hands[i].worldToLocal(drummer.sticks[i].getWorldPosition(point));
  const contacts = [0, 0], actors = Object.values(cast);
  for (let frame = 0; frame < frames; frame++) {
    const t = frame / 60;
    drummer.mesh.position.set(0, 0, 0);
    applyLivePose(t, cast);
    for (const c of actors) c.feet.copy(c.markers[0].v).lerp(c.markers[1].v, .5).sub(c.mark);
    drummer.group.updateMatrixWorld(true);
    const before = [grip(0).clone(), grip(1).clone()];
    correct(cast, t);
    for (const c of actors) {
      const where = c.id + ' frame ' + frame;
      c.group.updateMatrixWorld(true);
      for (const bone of c.bones) {
        if (!bone.matrixWorld.elements.every(Number.isFinite)) assert.fail(where + ' invalid ' + bone.name);
      }
      for (const face of c.faces) {
        assert(face.skin.morphTargetInfluences.every(Number.isFinite), where + ' invalid expression');
      }
      assert(c.prop.matrixWorld.elements.every(Number.isFinite), where + ' invalid prop');
      if (c !== drummer) checkFeet(c, where);
      if (surfaces[c.id]) checkStrings(c, where);
    }
    for (const [i, stick] of drummer.sticks.entries()) {
      assert(stick.visible && grip(i).distanceTo(before[i]) < .0001, stick.name + ' grip drift at ' + frame);
      if (stickHitsKit(stick, drummer.prop)) contacts[i]++;
    }
  }
  for (const id of Object.keys(surfaces)) {
    assert(cast[id].pickingFrames > 100, id + ' missing picking poses');
    console.log(id, cast[id].pickingFrames, 'picking poses checked');
  }
  // Count stick-frames, not unique strikes. This includes shafts through
  // cymbals and rims as well as slight overlaps during otherwise valid hits.
  console.log(frames, 'frames, drumstick axis intersections (R/L)', contacts);
  assert(contacts[0] <= 20 && contacts[1] <= 2, 'Too many drumstick intersections');
  checkOpenings(cast, correct);
}

run().catch(error => { console.error(error); process.exitCode = 1; });
