// Tomori's lower body stays on the shared stage marks. These pairs map score
// beats to upper-body poses, never playing through a cut in the source take.
createTanebiSinger = function (T, cast, score) {
  'use strict';
  const c = cast.Tomori, b = c.byName, {smoothstep: smooth, clamp} = T.MathUtils;
  const V = (...p) => new T.Vector3(...p), Q = () => new T.Quaternion();
  const position = node => node.getWorldPosition(V()), orientation = node => node.getWorldQuaternion(Q());
  const TAU = Math.PI * 2;
  const poses = [
    // Intro, spoken opening, then leave the stage to the two guitars.
    [0,205],[9,890],[13,205],[16,1402],[24,1700],[31,2190],[39,1548],
    [47,2278],[55,3446],[63,1402],[69,1548],[72,1610],[76,890],[88,205],
    [98,890],[108,4960],[119,5360],[128,205],[133,890],
    // Verse and first chorus. The response after the sustained note belongs
    // to the crowd, so bring the free hand up and lower the mic.
    [136,1402],[148,3446],[158,1700],[166,2278],[176,2190],[183,1548],
    [192,3360],[200,1402],[206,3446],[213,2278],[218,1610],[224,1548],
    [229,1700],[232,2278],[237,1548],[243,3446],[249,2190],[253,1700],
    [258,2278],[263,3740],[267,1610],[274,1402],[279,1548],[285,2278],
    [291,3740],[296,4468],[301,4550],[304,4468],[309,4830],[317,4960],
    [324,5360],[335,205],[344,890],[353,205],[357,890],
    // Second verse builds towards the high notes in bars 115–125.
    [360,2190],[369,1402],[379,2278],[386,1700],[394,3446],[401,1402],
    [407,1548],[412,1610],[418,2190],[425,2278],[432,3446],[439,1402],
    [446,1700],[451,1548],[454,2190],[456,2278],[461,3740],[465,1548],
    [468,1610],[472,3446],[476,1700],[480,2278],[483,4468],[487,4550],
    [491,4468],[495,3740],[500,1548],[505,2190],[510,3446],[515,1402],
    [520,2278],[524,1548],[529,890],[535,205],[543,890],[549,2278],
    [553,1548],[560,1610],[565,890],[578,205],[590,4960],[600,5360],
    [611,205],[618,890],
    // Call and response, full band return and the final rising refrain.
    [622,1402],[627,3446],[635,2278],[640,1548],[647,2190],[655,1402],
    [661,1700],[668,3740],[672,1548],[680,3446],[686,2278],[692,1610],
    [700,3740],[705,2278],[713,1402],[720,1548],[728,1700],[733,4468],
    [739,4614],[743,4468],[748,1402],[752,2278],[758,3740],[764,1548],
    [772,3446],[780,2190],[786,2278],[793,3740],[797,4468],[803,4550],
    [808,4468],[814,1548],[820,1402],[828,2278],[834,3740],[842,3446],
    [850,1700],[856,2278],[861,4468],[866,4614],[871,4550],[877,4468],
    [882,1548],[890,2190],[897,1402],[906,3446],[912,2278],[919,1610],
    // Last spoken line and release.
    [924,890],[933,205],[944,890],[950,1402],[957,3446],[965,1548],
    [970,890],[978,4960],[987,5360],[992,890],[998,205],
  ];
  // 7th recording seconds, not grid downbeats. Use the native take only as
  // a pose library. Wide shots and cuts between visible gestures are inferred.
  const delay = score.delay ?? .038;
  function beatAt(seconds) {
    const t = seconds - delay, beats = score.beats;
    const j = beats.findIndex(v => v > t);
    if (j <= 0) throw new RangeError('Vocal cue beyond the beat grid');
    return j-1 + (t-beats[j-1])/(beats[j]-beats[j-1]);
  }
  function replace(entries) {
    const rows = entries.map(([sec, frame])=>[beatAt(sec),frame]);
    // Discard pre-existing transitions within half a second of either end.
    const startBeat=beatAt(entries[0][0]-.50), stopBeat=beatAt(entries.at(-1)[0]+.50);
    const i = poses.findIndex(([x])=>x>=startBeat);
    const stop = poses.findIndex(([x])=>x>stopBeat);
    poses.splice(i, (stop<0?poses.length:stop)-i, ...rows);
  }
  // In the opening call the hand unfolds before the forward fist.
  replace([[13.68,1548],[15.96,1548],[16.98,3761],[17.65,3761],[18.235,4676],[22.29,4676],[23.41,1548]]);
  replace([[43.17,1548],[47.51,1548],[49.37,2190]]);
  replace([[51.45,3095],[52.55,3761],[55.22,3761],[56.35,1548]]);
  replace([[60.92,2190],[61.69,3761],[62.67,3761],[63.47,1548]]);
  replace([[65.03,1548],[67.16,1548],[67.85,890],[68.92,3761],[69.48,3761],[70.12,4676],[70.55,4676],[71.3,3761],[71.86,3761],[72.52,890],[72.96,1548]]);
  replace([[79.46,1548],[80.18,1548],[80.62,3761],[81.99,3761],[82.23,890],[82.64,1548]]);
  replace([[88.03,2190],[89.95,2190],[90.65,1548],[91.58,1548],[93.13,3761],[94.3,3761],[95.05,890],[96.29,1548],[98.34,1548],[100.5,1548],[102.0787895,5360],[105.5524737,205],[108.3945789,890]]);
  replace([[122.95,1548],[123.52,3761],[125.61,3761],[126.57,1548]]);
  replace([[174.97,3761],[175.62,3761],[176.96,3446],[177.78,3446],[178.44,1548]]);
  // Palm to ear, fold into the downbeat, then release into the wide.
  replace([[138.72,4468],[139.31,1548],[140.35,3446],[141.15,2660],
    [142.27,2660],[143.04,1700],[143.45,1700],[144.19,1548],[145.63,3740]]);
  replace([[154.78,1548],[156.13,2660],[158.90,2660],[159.83,1548]]);
  // Quiet vocal entrance: hand to abdomen, return to sternum, then open.
  replace([[197.87,1548],[199.22,1402],[201.38,1402],[202.74,1548],
    [203.56,1548],[205.08,1700],[206.55,1548],[209.04,1610],[210.79,1402],
    [212.79,1548],[215.86,1548],[217.14,3740]]);
  replace([[231.61,2190],[233.37,2190],[234.26,2190],[236.28,2190],
    [236.96,4468],[237.86,3740]]);
  replace([[247.75,1700],[248.86,1548],[251.18,1548],[252.72,2278],[253.72,1548]]);
  replace([[258.1,3740],[258.74,3095],[260.18,3095],[260.91,1548],[262.26,1700]]);
  // Final address: reach, return, then one sustained closed hand. Do not
  // loop the raised-arm pose on each measure during the audience response.
  replace([[273.52,2190],[274.93,1700],[275.84,2190],[276.69,3761],
    [279.08,3761],[279.75,3761],[284.19,3761],[284.47,3761],[285.34,4676],
    [292.77,4676],[294.30,1548]]);
  const voice = {id: c.id, mesh: {morphTargetInfluences: [0, 0, 0]}};
  const cue = {events: score.tracks.Tomori, speech: score.speech, time: 0, audioTime: 0};
  const upper = c.path.flatMap((node, i) =>
    /^(Spine|Neck|Head|[LR](Shoulder|Arm|ForeArm|Hand|Wrist|Eye)|R(Thumb|Index|Middle|Ring|Pinky))/.test(node.name)
      ? [{node, offset: 3 + i * 4}] : []);

  // The native mic is a sibling of the character. Seat the handle between
  // the palm and the curled fingers using the measured mic-local offset.
  b.LHand.updateWorldMatrix(true, false);
  c.prop.updateWorldMatrix(true, false);
  const grip = b.LHand.matrixWorld.clone().invert().multiply(c.prop.matrixWorld);
  const seat = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, .1725, .10));
  grip.multiply(seat.setPosition(-.00075, .00075, .0025));
  // Small local rotations about each phalanx's Y and Z axes keep skin clear
  // of the shaft. The reference grip stays identical across cuts and seeks.
  const fingers = [
    [b.LThumb1,-.01,.01],[b.LIndex1,.035,.12],
    [b.LMiddle1,.025,.10],[b.LMiddle2,0,.10],[b.LMiddle3,0,.03],
    [b.LRing1,.025,.07],[b.LRing2,.01,.10],[b.LRing3,0,.05],
    [b.LPinky1,.09,.14],[b.LPinky2,.03,.135],[b.LPinky3,.01,.06],
  ].map(([node, y, z]) => [node, node.quaternion.clone().multiply(Q().setFromEuler(new T.Euler(0,y,z)))]);
  const grille = V(-.060, 0, 0).applyMatrix4(grip);
  const local = new T.Matrix4(), q = Q();
  const rotate = (bone, delta) => {
    const parent = orientation(bone.parent);
    bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
  };
  const tilt = (bone, x, y, z) => rotate(bone, Q().setFromEuler(new T.Euler(x, y, z)));

  // Preserve the take's elbow plane and the wrist's world rotation.
  function reach(arm, forearm, wrist, target, bend) {
    const a = position(arm), e = position(forearm), w = position(wrist);
    const hand = orientation(wrist);
    const l = a.distanceTo(e), r = e.distanceTo(w);
    const axis = target.clone().sub(a);
    const d = clamp(axis.length(), Math.abs(l - r) + .001, l + r - .001);
    axis.normalize();
    const along = (l*l + d*d - r*r) / (2*d);
    const pole = e.clone().sub(a).projectOnPlane(axis).normalize();
    if (bend) pole.copy(bend).projectOnPlane(axis).normalize();
    const elbow = axis.clone().multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, l*l - along*along)));
    rotate(arm, Q().setFromUnitVectors(e.sub(a).normalize(), elbow.clone().normalize()));
    const next = position(forearm);
    rotate(forearm, Q().setFromUnitVectors(position(wrist).sub(next).normalize(), axis.multiplyScalar(d).sub(elbow).normalize()));
    wrist.quaternion.copy(orientation(forearm).invert().multiply(hand));
  }

  const fit=vocalCorrection(T,c,{position,orientation,rotate,reach});
  const stageHands=tanebiHands(T,c,{position,orientation,rotate,reach,grip,fingers,upper,fit});
  // Aim just below the lip line, allowing for the mic's 23 mm radius.
  function followMouth(weight, beat) {
    const offset = grille.clone().applyQuaternion(orientation(b.LHand));
    const forward = V(0, -1, 0).applyQuaternion(orientation(b.Head));
    const lift = .03 * forward.y;
    forward.y = 0;
    const target = position(b.UTeeth).addScaledVector(forward.normalize(), .078);
    target.y += lift - .043 - .006 * Math.sin(beat * Math.PI / 2);
    target.sub(offset).lerp(position(b.LHand), 1 - weight);
    reach(b.LArm, b.LForeArm, b.LHand, target);
  }

  // Wrist offsets measured against the jacket triangles in the chest poses.
  const clearance = {1548:.019, 2190:.010, 3360:.043, 3446:.050, 4960:.031};
  const phrases = [[16,72],[136,304],[360,524],[549,560],[622,919],[950,965]];
  const blinks = [2.4,7.8,12,16.1,25.2,30.3,34.7,39.3,42,46,51.6,56.8,61,66.2,71.6,
    75.5,80.4,84,89.1,94,99.4,104.5,110,114,118.1,122.5,126.7,131.8,136.2,141.4,146.2,
    151.9,156.8,161,167.2,171.8,177.5,183.2,188.2,194.6,200.1,205.3,209,214.2,220,224.3,
    229.8,235.2,241,245.4,250.7,256.1,261,266.6,272.1,276.2,282.4,286.9,292,297.6,303,309.1,314];

  return function update(t, beat) {
    let i = 0;
    while (i < poses.length - 2 && beat > poses[i+1][0]) i++;
    const [begin, a] = poses[i], [end, z] = poses[i+1];
    const u = smooth(beat, begin, end);
    for (const {node, offset} of upper) {
      node.quaternion.fromArray(c.pose, a * c.stride + offset).normalize()
        .slerp(q.fromArray(c.pose, z * c.stride + offset).normalize(), u);
    }
    let singing = 0;
    for (const [start, stop] of phrases)
      singing += smooth(beat, start - 2.5, start) - smooth(beat, stop, stop + 2.5);
    const sec = t + delay;
    const envelope = (a,b,c,d) => smooth(sec,a,b) - smooth(sec,c,d);
    // Independently timed descents. The camera catches up after the movement.
    const deep=envelope(45.22,45.94,47.23,48.49);
    const lean=envelope(71.82,72.14,72.48,72.99);
    const dip=envelope(81.09,81.385,81.49,81.99);
    const hit=envelope(90.05,90.36,90.46,90.98);
    const rise=envelope(92.47,93.09,93.29,94.57);
    const drop=.105*deep+.056*lean+.108*dip+.119*hit+.124*rise;
    if(drop){
      const legs=['R','L'].map((s,j)=>{
        const foot=b[s+'Foot'],leg=b[s+'Leg'],thigh=b[s+'UpLeg'];
        const axis=position(foot).sub(position(thigh)).normalize();
        const bend=position(leg).sub(position(thigh)).projectOnPlane(axis).normalize();
        return [thigh,leg,foot,position(foot),bend.lerp(V(j?.29:-.29,0,1),smooth(drop,0,.048))];
      });
      const shift=V(.059*lean,-drop,-drop*.53).applyQuaternion(orientation(b.Hips.parent).invert());
      b.Hips.position.add(shift);
      for(const leg of legs)reach(...leg);
    }
    fit.stance(sec);
    tilt(b.Spine,.96*deep+.35*lean+.45*dip+.23*hit+.57*rise, .1*lean,-.18*lean+.07*deep);
    tilt(b.Neck,.17*deep+.055*lean+.14*dip-.09*hit+.18*rise,0,0);
    const ear = envelope(140.35,141.15,142.27,143.04) + envelope(154.78,156.13,158.9,159.83);
    const bow = envelope(142.33,142.99,143.33,144.13);
    const breath = envelope(204.01,204.72,205.31,205.95);
    const chin = envelope(232.34,233.05,233.71,234.27)
      + envelope(247.33,247.88,248.04,248.76) + envelope(274.20,274.92,275.22,275.8);
    const call=envelope(17.65,18.235,22.29,23.41);
    const square=envelope(16.74,18.17,22.29,23.36);
    const fist = envelope(284.47,285.34,292.77,294.30)+call;
    const still = envelope(193,196,235.92,237.19) + envelope(284.42,285.74,292.77,294.30);
    const phase = beat * TAU, sway = Math.sin(phase / 8);
    const pulse = Math.cos((phase - .4) / 2) * (1-.85*still);
    tilt(b.Spine, .019 * pulse + .012 * Math.sin(t * 1.6), .045 * sway, .026 * Math.sin(phase / 4));
    tilt(b.Neck, .022 * pulse, .056 * Math.sin(phase / 16), .03 * sway);
    tilt(b.Spine, .46*bow+.105*chin+.04*breath+.095*fist, -.035*ear, .04*chin);
    tilt(b.Neck, .185*bow+.185*chin+.15*breath, -.06*ear, .066*ear);
    // The original raised fist goes vertically overhead. Direct it toward
    // the crowd by rotating shoulder to knuckles together, retaining grip.
    if (fist) {
      tilt(b.RArm, 1.04*fist+.39*call, -.09*fist+.14*call, .065*fist);
      for (const {node, offset} of upper) if (/^R(Thumb|Index|Middle|Ring|Pinky)/.test(node.name))
        node.quaternion.slerp(q.fromArray(c.pose, 4940 * c.stride + offset).normalize(), fist);
    }
    const side=envelope(52.07,52.91,55.22,56.35)+envelope(123.34,123.64,125.57,126.36);
    const palm=envelope(15.95,16.89,17.65,18.235);
    tilt(b.Head,.36*fist+.22*palm+.3*side-.115*dip,-.13*call,.24*call);
    if(square){
      // Neutralize the leaned, raised-arm source pose at the lumbar spine.
      // Local head axes on the supplied rig are X up, -Y forward, -Z right.
      const align=(bone,delta)=>rotate(bone,Q().slerp(delta,square));
      const shoulders=position(b.LArm).sub(position(b.RArm));
      align(b.Spine,Q().setFromAxisAngle(V(0,1,0),Math.atan2(shoulders.z,shoulders.x)*.82));
      const torso=position(b.Neck).sub(position(b.Spine)).normalize();
      align(b.Spine,Q().setFromUnitVectors(torso,V(.007+.009*sway,1,.066+.009*pulse).normalize()));
      const neck=position(b.Head).sub(position(b.Neck)).normalize();
      align(b.Neck,Q().setFromUnitVectors(neck,V(0,1,.022+.012*pulse).normalize()));
      const look=V(-.024,1.409,2.06).sub(position(b.Head).add(V(0,.073,.073))).normalize();
      const left=look.clone().cross(V(0,1,0)).normalize();
      const up=left.clone().cross(look).normalize();
      const face=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(up,look.negate(),left));
      align(b.Head,face.multiply(orientation(b.Head).invert()));
      for(const eye of [b.LEye_Ctrl,b.REye_Ctrl,b.LEye_0_0,b.REye_0_0])
        if(eye?.userData.restQ)eye.quaternion.slerp(eye.userData.restQ,square);
    }
    const refrain=envelope(87.46,88.02,102.32,103.19);
    const release=smooth(sec,95.66,96.15);
    const high=envelope(94.23,94.96,95.67,96.17);
    const turnLead=envelope(97.13,97.75,98.3,98.91)+envelope(98.87,99.22,99.94,100.51);
    if(refrain){
      const axis=(bone,delta)=>rotate(bone,Q().slerp(delta,refrain));
      const shoulders=position(b.LArm).sub(position(b.RArm));
      axis(b.Spine,Q().setFromAxisAngle(V(0,1,0),Math.atan2(shoulders.z,shoulders.x)+.21*turnLead+.15*high));
      const lean=.088+.215*hit+.685*rise+.016*pulse;
      axis(b.Spine,Q().setFromUnitVectors(position(b.Neck).sub(position(b.Spine)).normalize(),
        V(-.024*hit+.021*sway,Math.cos(lean),Math.sin(lean)).normalize()));
      axis(b.Neck,Q().setFromUnitVectors(position(b.Head).sub(position(b.Neck)).normalize(),V(.009,1,.18+rise*.46).normalize()));
      const gaze=.014+.07*hit+.55*rise-.165*high+.022*pulse;
      const facing=V(.03+.39*high+.42*turnLead+.08*release,-gaze,1).normalize();
      const left=facing.clone().cross(V(0,1,0)).normalize();
      const face=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(left.clone().cross(facing),facing.negate(),left));
      axis(b.Head,face.multiply(orientation(b.Head).invert()));
    }
    // Keep the singer facing the audience through the two opposing side shots.
    const verse=envelope(111.71,112.56,130.26,131.37);
    const rest=envelope(118.04,118.48,119.94,120.61);
    const forward=V(.042*sway-.11*envelope(120,120.75,123.2,123.66),.018*pulse-.23*rest,1).normalize();
    if(verse){
      const align=(bone,delta)=>rotate(bone,Q().slerp(delta,verse));
      const shoulders=position(b.LArm).sub(position(b.RArm));
      align(b.Spine,Q().setFromAxisAngle(V(0,1,0),Math.atan2(shoulders.z,shoulders.x)));
      align(b.Spine,Q().setFromUnitVectors(position(b.Neck).sub(position(b.Spine)).normalize(),V(.017*sway,1,.084+.015*pulse).normalize()));
      const left=forward.clone().cross(V(0,1,0)).normalize();
      const face=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(left.clone().cross(forward),forward.clone().negate(),left));
      align(b.Head,face.multiply(orientation(b.Head).invert()));
    }
    const pass=envelope(181.18,182.16,191.92,194.25);

    const folded=envelope(30.1,31.98,35.96,37.84)+envelope(101.33,103.13,106.68,109.8)+pass;
    const eyesDown=envelope(103.76,104.28,105.67,106.21);
    tilt(b.Head,.42*eyesDown+.32*envelope(80.29,80.59,81.87,82.41)+.22*dip+.25*rise+.36*deep,0,0);
    if(folded){
      const center=position(b.Spine2).add(V(.008,.043,.162));
      reach(b.LArm,b.LForeArm,b.LHand,position(b.LHand).lerp(center.clone().add(V(.013,-.024,.070)),folded),V(.44,-1,.13));
      reach(b.RArm,b.RForeArm,b.RHand,position(b.RHand).lerp(center.clone().add(V(-.067,.011,.013)),folded),V(-.44,-1,.13));
      for(const [s,k] of [['L',-1],['R',1]]){
        const dir=position(b[s+'Middle1']).sub(position(b[s+'Hand'])).normalize();
        rotate(b[s+'Hand'],Q().slerp(Q().setFromUnitVectors(dir,V(k,.36,-.1).normalize()),folded));
      }
    }
    if(folded){
      const micDir=V(-1,0,0).transformDirection(grip).applyQuaternion(orientation(b.LHand));
      rotate(b.LHand,Q().slerp(Q().setFromUnitVectors(micDir,V(-.09,1,.09).normalize()),folded));
      for(const {node,offset} of upper)if(/^R(Thumb|Index|Middle|Ring|Pinky)/.test(node.name))
        node.quaternion.slerp(q.fromArray(c.pose,4940*c.stride+offset).normalize(),.76*folded);
    }
    const sweep=envelope(80.28,80.65,81.94,82.18);
    const offer=envelope(61.25,61.74,62.85,63.36);
    const brow=envelope(176.8,177.41,178.18,178.64);
    const spread=envelope(71.36,71.64,71.72,72.18);

    if (sweep || offer || brow || spread) {
      const extend=smooth(sec,80.72,81.12),release=smooth(sec,81.52,81.86);
      const aim=brow?position(b.Head).add(V(-.056,.084,.128)):
        position(b.RArm).add(offer?V(-.215,.026,.332):spread?V(-.345,.135-.52*smooth(sec,71.67,72.12),.142):
         V(-.11-.113*extend-.14*release,-.022+.082*extend-.115*release,.166+.07*extend-.145*release));
      const w=sweep+offer+brow+spread;
      reach(b.RArm,b.RForeArm,b.RHand,position(b.RHand).lerp(aim,w),V(-.25,-1,0));
      const axis=position(b.RMiddle1).sub(position(b.RHand)).normalize();
      const dir=brow?V(.23,1,-.16):offer?V(-.82,.4,.32):spread?V(-1,.25,.31):V(-.32-.68*release,1-.66*release,.23);
      rotate(b.RHand,Q().slerp(Q().setFromUnitVectors(axis,dir.normalize()),w));
      for(const {node, offset} of upper) if (/^R(Middle|Ring|Pinky)/.test(node.name))
        node.quaternion.slerp(q.fromArray(c.pose,4940*c.stride+offset).normalize(),.60*sweep*(1-release)+.23*offer);
    }
    if (ear) reach(b.RArm,b.RForeArm,b.RHand,position(b.RHand).add(V(-.012*ear,-.048*ear,-.023*ear)));
    fit.upper(sec);
    if (singing) followMouth(singing*(1-folded), beat);
    const duet=envelope(50.08,50.44,51.77,52.41)+envelope(164.28,164.99,165.62,166.39)+envelope(279.32,279.84,284.04,284.53);
    if(duet){
      const grasp=position(b.LHand).add(V(-.10,.018,.04));
      reach(b.RArm,b.RForeArm,b.RHand,position(b.RHand).lerp(grasp,duet),V(-.48,-1,0));
      const dir=position(b.RMiddle1).sub(position(b.RHand)).normalize();
      rotate(b.RHand,Q().slerp(Q().setFromUnitVectors(dir,V(1,.4,-.25).normalize()),duet));
      for(const {node,offset} of upper) if(/^R(Thumb|Index|Middle|Ring|Pinky)/.test(node.name))
        node.quaternion.slerp(q.fromArray(c.pose,4940*c.stride+offset).normalize(),.72*duet);
    }
    const up=envelope(275.91,276.32,279.12,279.65);
    if(up){
      const goal=position(b.RArm).add(V(.043,.14,.369));
      reach(b.RArm,b.RForeArm,b.RHand,position(b.RHand).lerp(goal,up),V(-.38,-1,0));
      const dir=position(b.RMiddle1).sub(position(b.RHand)).normalize();
      rotate(b.RHand,Q().slerp(Q().setFromUnitVectors(dir,V(.19,.41,1).normalize()),up));
    }
    const out = T.MathUtils.lerp(clearance[a] || 0, clearance[z] || 0, u);
    if (out) {
      const front = position(b.LArm).sub(position(b.RArm)).cross(position(b.Spine2).sub(position(b.Spine))).normalize();
      reach(b.RArm, b.RForeArm, b.RHand, position(b.RHand).addScaledVector(front, out));
    }
    // The wide-angle cues use a lateral palm, independent of the two fists.
    if (side) {
      const wrist=position(b.RHand), shoulder=position(b.RArm);
      reach(b.RArm,b.RForeArm,b.RHand,wrist.lerp(shoulder.add(V(-.41,-.006,.041)),side),V(-.24,-1,0));
      const axis=position(b.RMiddle1).sub(position(b.RHand)).normalize();
      rotate(b.RHand,Q().slerp(Q().setFromUnitVectors(axis,V(-1,.035,.04).normalize()),side));
    }
    // The grille and all fingers share a single grip frame through the close-ups.
    const tuck=envelope(164.91,165.13,165.82,166.42);

    const stable=Math.max(envelope(106.28,107.56,112.62,113.18),verse+envelope(164.41,164.94,165.89,166.6)+envelope(5.65,6.08,8,8.53)+envelope(13.3,13.66,15.8,16.45)
      +envelope(60.93,61.48,63,63.49)+envelope(64.57,65,73.17,73.71)
      +envelope(137.91,138.25,142.32,142.9)+envelope(155.66,156.13,158.79,159.3)
      +envelope(174.46,174.89,178.19,178.62)+envelope(196.48,197.12,216.76,217.34)
      +envelope(231.16,231.56,237.17,237.76)+envelope(247.34,247.72,252.87,253.28)
      +envelope(257.38,257.89,262.46,262.94)+envelope(273.1,273.5,276.59,277.1)
      +envelope(81.7,82.06,82.83,83.44));
    if(stable){
      if(tuck)tilt(b.Head,.31*tuck,-.08*tuck,-.12*tuck);
      const axis=V(0,-1,0).applyQuaternion(orientation(b.Head));
      axis.x+=.11;axis.y=clamp(axis.y-.16,-.46,.04);
      axis.normalize().lerp(V(.16,-.93,.31),rest).normalize();
      const lateral=V(1,-.64,0).projectOnPlane(axis).normalize();
      const hold=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,lateral.clone().cross(axis),lateral))
        .multiply(Q().setFromRotationMatrix(grip).invert());
      const goal=position(b.UTeeth).addScaledVector(axis,.054).add(V(0,-.013,0))
        .lerp(position(b.Spine2).add(V(.046,.076,.19)),rest);

      goal.lerp(position(b.Head).add(V(-.119,.039,.137)),tuck*smooth(sec,165.06,165.59));
      const wrist=goal.clone().sub(grille.clone().applyQuaternion(hold));
      const hand=orientation(b.LHand).slerp(hold,stable);
      reach(b.LArm,b.LForeArm,b.LHand,position(b.LHand).lerp(wrist,stable),V(.48,-1,-.24));
      b.LHand.quaternion.copy(orientation(b.LForeArm).invert().multiply(hand));
      const free=(target,dir,weight,curl)=>{
        if(weight<=0)return;
        reach(b.RArm,b.RForeArm,b.RHand,position(b.RHand).lerp(target,weight),V(-.57,-1,-.16));
        const delta=Q().setFromUnitVectors(position(b.RMiddle1).sub(position(b.RHand)).normalize(),dir.normalize());
        rotate(b.RHand,Q().slerp(delta,weight));
        for(const {node,offset} of upper) if(/^R(Thumb|Index|Middle|Ring|Pinky)/.test(node.name)){
          const open=Q().fromArray(c.pose,3761*c.stride+offset).normalize();
          node.quaternion.slerp(open.slerp(Q().fromArray(c.pose,4940*c.stride+offset).normalize(),curl),weight);
        }
      };
      const chest=position(b.Spine2),shoulder=position(b.RArm);
      if(verse){
        const open=envelope(113.34,114.08,114.52,115.41);
        const wave=envelope(120.13,120.68,120.86,121.76);
        const extend=envelope(127.54,128.22,128.45,128.79);
        const right=chest.clone().add(V(-.064,-.023,.169))
          .lerp(chest.clone().add(V(-.106,-.061,.258)),open)
          .lerp(shoulder.clone().add(V(-.012,.102,.277)),wave)
          .lerp(shoulder.clone().add(V(-.135,.023,.381)),extend);
        const dir=V(1,.56,-.12).lerp(V(.37,1,.21),open).lerp(V(.21,1,-.08),wave).lerp(V(-.3,.35,1),extend);
        free(right,dir,verse*(1-side),.34-.24*(wave+extend));
      }
      const trace=envelope(68.89,69.36,70.41,70.96);
      const fan=smooth(sec,69.72,70.43);
      free(shoulder.clone().add(V(.05-.23*fan,.093-.084*fan,.346)),V(-.13-.48*fan,.98,.31),trace,.09);
      free(goal.clone().addScaledVector(axis,.097).add(V(-.075,-.013,.024)),V(.94,.54,-.18),
        envelope(164.62,164.97,165.92,166.4),.62);
      const draw=envelope(275.2,275.84,275.96,276.29);
      free(chest.clone().add(V(-.204,.025,.31)).lerp(goal.clone().add(V(-.09,-.092,.052)),draw),
        V(-.32,.75,.83),envelope(273.1,273.53,275.89,276.23),.69-.52*draw);
      const pump=envelope(138.43,138.69,138.81,139.26);
      free(chest.clone().add(V(-.15,.018,.176)).lerp(shoulder.clone().add(V(-.085,.313,.091)),pump),
        V(.64,1,0),envelope(137.84,138.25,139.58,140.35),.9);
      const riseHand=envelope(175.24,176.58,176.86,177.4);
      free(shoulder.clone().add(V(.033,-.149+.267*riseHand,.364)),V(.16,.17+.27*riseHand,1),
        envelope(174.48,174.9,176.81,177.43),.13);
      const arc=envelope(235.88,236.54,236.66,237.14),open=smooth(sec,235.64,236.59);
      free(chest.clone().add(V(-.232,.036,.18)).lerp(shoulder.clone().add(V(-.18,.157,.204)),arc)
        .lerp(goal.clone().addScaledVector(axis,.106).add(V(-.085,-.031,.017)),smooth(sec,236.66,237.11)),
        V(.09,1,.17).lerp(V(-.69,.75,.15),arc),envelope(232.43,233.39,237.17,237.56),.56-.49*open);
      free(goal.clone().addScaledVector(axis,.114).add(V(-.084,-.04,.034)),V(.91,.58,-.18),
        envelope(257.88,258.37,260.19,260.87),.55);
    }
    if(refrain){
      // Use one rigid transform for the entire mic, with the wrist on the
      // outside of the handle. Neither sleeve has to pass through the shaft.
      const chest=position(b.Spine2),mouth=position(b.UTeeth);
      const axis=V(.12+.64*high+.16*turnLead,-.32-.61*rise+.30*high,1).normalize()
        .lerp(V(.14,-.976,.206),release).normalize();
      const side=V(1,-.64,0).projectOnPlane(axis).normalize();
      const mic=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,side.clone().cross(axis),side));
      const hold=mic.multiply(Q().setFromRotationMatrix(grip).invert());
      const grilleGoal=mouth.add(V(.007+.023*high,-.021-.03*rise,.052))
         .lerp(chest.clone().add(V(.028,.117+.02*sway,.171)),release);
      const wrist=grilleGoal.clone().sub(grille.clone().applyQuaternion(hold));
      const hand=orientation(b.LHand).slerp(hold,refrain);
      reach(b.LArm,b.LForeArm,b.LHand,position(b.LHand).lerp(wrist,refrain),V(.48,-1,-.24));
      b.LHand.quaternion.copy(orientation(b.LForeArm).invert().multiply(hand));
      const ungrip=smooth(sec,89.89,90.085),lower=smooth(sec,90.09,90.68);
      const extend=envelope(92.16,93.27,94.24,95.06);
      const cue=envelope(96.08,96.47,96.77,97.27)+envelope(99.85,100.4,101.04,101.54);
      const gather=smooth(sec,101.33,102.48);
      const right=grilleGoal.clone().addScaledVector(axis,.11).add(V(-.087,-.031,.017))
         .lerp(position(b.Head).add(V(-.15,-.038,.123)),ungrip)
         .lerp(chest.clone().add(V(-.067,-.166,.16)),lower)
         .lerp(position(b.RArm).add(V(-.246,-.135,.251)),extend)
         .lerp(position(b.RArm).add(V(-.053,-.375,.053)),smooth(sec,94.49,95.42))
         .lerp(chest.clone().add(V(-.135,.068,.25)),cue)
         .lerp(chest.clone().add(V(-.064,.01,.177)),gather);
      reach(b.RArm,b.RForeArm,b.RHand,position(b.RHand).lerp(right,refrain),V(-.63,-1,-.26));
      const dir=V(1,.36,-.13).lerp(V(.09,1,-.16),ungrip).lerp(V(1,.09,-.135),lower)
         .lerp(V(-.72,-.17,.64),extend).lerp(V(-.16,-1,.15),smooth(sec,94.49,95.42))
         .lerp(V(.06,1,.13),cue).lerp(V(1,.35,.06),gather).normalize();
      rotate(b.RHand,Q().slerp(Q().setFromUnitVectors(position(b.RMiddle1).sub(position(b.RHand)).normalize(),dir),refrain));
      for(const {node,offset} of upper) if(/^R(Thumb|Index|Middle|Ring|Pinky)/.test(node.name)){
        const bend=.18+.59*(1-ungrip)+.42*cue+.38*gather;
        const open=Q().fromArray(c.pose,3761*c.stride+offset).normalize();
        node.quaternion.slerp(open.slerp(Q().fromArray(c.pose,4940*c.stride+offset).normalize(),bend),refrain);
      }
    }
    // Upright mic for the chest hold. Keep the elbows on opposite sides of
    // the shaft. Walk rotation is applied later to the entire rig and prop.
    const vertical=envelope(30.48,32.35,36.67,37.74)+envelope(101.34,102.92,107.89,110.25)+envelope(181.15,181.9,192.82,194.34);
    if(vertical){
      const axis=V(.055,-1,.095).normalize(),across=V(1,0,-.52).projectOnPlane(axis).normalize();
      const hold=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,across.clone().cross(axis),across))
        .multiply(Q().setFromRotationMatrix(grip).invert());
      const goal=position(b.Spine2).add(V(.006,.115,.204));
      const wrist=goal.clone().sub(grille.clone().applyQuaternion(hold));
      const hand=orientation(b.LHand).slerp(hold,vertical);
      reach(b.LArm,b.LForeArm,b.LHand,position(b.LHand).lerp(wrist,vertical),V(.91,-1,-.15));
      b.LHand.quaternion.copy(orientation(b.LForeArm).invert().multiply(hand));
      const right=goal.clone().addScaledVector(axis,.059).add(V(-.086,-.016,.035));
      reach(b.RArm,b.RForeArm,b.RHand,position(b.RHand).lerp(right,vertical),V(-.86,-1,-.27));
      const dir=position(b.RMiddle1).sub(position(b.RHand)).normalize();
      rotate(b.RHand,Q().slerp(Q().setFromUnitVectors(dir,V(1,.26,-.31).normalize()),vertical));
    }
    for (const [node, gripPose] of fingers) node.quaternion.copy(gripPose);
    c.prop.parent.updateWorldMatrix(true, false);
    if(!stageHands(sec,beat)){
      fit.arm(sec);
      b.LHand.updateWorldMatrix(true,false);
      local.copy(c.prop.parent.matrixWorld).invert().multiply(b.LHand.matrixWorld).multiply(grip);
      local.decompose(c.prop.position,c.prop.quaternion,c.prop.scale);
    }
    c.prop.visible = true;

    // The guide melody has no lyrics. The original recorded speech envelopes
    // override it on spoken lines and silence Tomori on the crowd's replies.
    cue.time = t;
    cue.audioTime = sec;
    bandVoice(voice, beat, t, cue);
    const [, jaw, width] = voice.mesh.morphTargetInfluences;
    const open = Math.max(0, jaw - .014), round = .5 + .5 * Math.sin(phase / 3);
    const vowels = [open * (1.08 - .28 * round), width * .68, width * .26 * round,
      width * .50 * (1 - round), open * .28 * round];
    let blink = 0;
    for (const time of blinks) if (Math.abs(time-t) < .1) blink = 1 - smooth(Math.abs(time-t), .014, .095);
    blink = Math.max(blink, .96*breath, .97*chin, .90*bow,
      .93*envelope(158.05,158.20,158.83,159.04), .96*envelope(280.86,281.19,281.72,282.06));
    for (const {skin, active} of c.faces) for (let j = 0; j < active.length; j++) {
      const k = active[j];
      let value = (c.facial[a*32+k]*(1-u) + c.facial[z*32+k]*u) / 32000;
      if (k === 0 || k === 1) value = Math.max(blink, Math.min(value, .32));
      if (k >= 14 && k <= 18) value = vowels[k-14];
      skin.morphTargetInfluences[j] = value;
    }
  };
};
