// Native PR drum kit. All strike coordinates are metres from the fixed kit
// origin, with +X towards the player's left, +Y upwards and +Z downstage.
createTanebiDrums = function (T, c, score) {
  'use strict';
  const V = (...p) => new T.Vector3(...p), Q = () => new T.Quaternion();
  const {smoothstep: smooth, lerp, clamp} = T.MathUtils;
  const cue = {events: score.tracks.Taki, time: 0};
  const angles = new T.Euler(), orientation = Q(), down = V(0, -1, 0);
  const rotation = (yaw, pitch, roll) => orientation.setFromEuler(angles.set(-pitch, yaw, roll, 'YXZ'));
  const kit = c.prop, b = c.byName;
  let plan;

  // Raycast only on first use, after the native performance has placed
  // the kit. Account for the rounded bead rather than the shaft centre.
  function targets() {
    kit.updateWorldMatrix(true, true);
    const origin = kit.getWorldPosition(V()), ray = new T.Raycaster();
    const geometry = c.sticks[0].getObjectByProperty('isMesh', true).geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const bead = geometry.attributes.position, length = geometry.boundingBox.max.z;
    function hit(x, z, yaw, pitch, roll, lift) {
      ray.set(V(x, 2, z).add(origin), down);
      const contact = ray.intersectObject(kit, true)[0];
      const normal = contact.face.normal.clone().transformDirection(contact.object.matrixWorld);
      const center = contact.point.clone().sub(origin);
      const q = rotation(yaw, pitch, roll), point = V();
      let offset = -Infinity;
      for (let i = 0; i < bead.count; i++) {
        if (bead.getZ(i) < length - .020) continue;
        point.fromBufferAttribute(bead, i).z -= length;
        offset = Math.max(offset, -point.applyQuaternion(q).dot(normal));
      }
      center.add(V(0, 0, -length).applyQuaternion(q));
      center.y += (offset + .00025) / normal.y;
      return {center, yaw, pitch, roll, lift};
    }
    const pads = {
      open:   [hit(.548, .291, 1.31, -.09, 1.40, .34)],
      closed: [hit(.542, .278, 1.34, -.09, 1.40, .26)],
      crash:  [hit(-.450, .540, -.78, .045, 2.02, .44)],
      ride:   [hit(-.174, .535, -.46, -.13, 1.74, .35)],
      snare:  [hit(.207, .420, .52, -.38, 1.82, .36), hit(.302, .427, -.26, -.21, -1.54, .40)],
      high:   [hit(.443, .524, .76, -.17, 1.66, .38), hit(.487, .505, .17, -.21, -1.66, .38)],
      mid:    [hit(.141, .590, .41, -.16, 1.89, .39), hit(.219, .590, -.245, -.16, -1.79, .40)],
      floor:  [hit(-.202, .326, -.32, -.24, 1.78, .40), hit(-.139, .297, -1, -.46, -1.5, .39)]
    };
    // score-kit.js shares its arrangement between hands and both pedals.
    // Supplying native pad centres also lets it price travel on this kit.
    c.kitScore = {pads};
    scorePedal(c, cue, -1);
    return c.kitScore;
  }

  // One continuous right-hand rebound, Mayoiuta source frames 773–791
  // (60 Hz). Remove the difference between the two impact heights before
  // retiming the stick centre and the bead separately onto a score interval.
  const centreY = [.730,.763,.819,.865,.892,.898,.880,.839,.784,.751];
  const beadY = [.849,.919,1.034,1.113,1.154,1.163,1.144,1.097,.993,.885];
  function trace(values) {
    const h=values.map((v,i)=>v-lerp(values[0],values.at(-1),i/(values.length-1)));
    const top=Math.max(...h);
    return t=>{
      const f=clamp(t,0,1)*(h.length-1),i=Math.min(h.length-2,Math.floor(f));
      const u=f-i,a=h[i],b=h[i+1];
      const m=(b-h[Math.max(0,i-1)])*.5,n=(h[Math.min(i+2,h.length-1)]-a)*.5;
      return (lerp(a,b,u*u*(3-2*u))+u*(1-u)*(m*(1-u)-n*u))/top;
    };
  }
  const wristCurve=trace(centreY),tipCurve=trace(beadY);
  function strength(hit) {
    return ({crash:1,ride:.69,snare:.78,open:.53,closed:.35,floor:.82,mid:.8,high:.72})[hit.kind];
  }
  function swing(lane, time, home) {
    let i = 0, j = lane.length;
    while (i < j) {
      const k = (i + j) >> 1;
      if (lane[k].t <= time) i = k + 1;
      else j = k;
    }
    const a = lane[i - 1], d = lane[i];
    const after = a ? time - a.t : Infinity, before = d ? d.t - time : Infinity;
    const span = after + before;
    let clearance = 0, forward = 0, raise = 0;
    let from = a?.pad || home, to = d?.pad || home, u, arc;
    if (span < .55) {
      const t = after / span;
      u = smooth(t, 0, 1);
      // Accent peaks slightly after the midpoint, then accelerates down.
      arc = Math.sin(Math.PI * .5 * (t < .58 ? t / .58 : (1 - t) / .42));
      arc *= lerp(from.lift, to.lift, .65) * clamp(span / .175, .5, 1);
      // Free the right stick before the left rebounds from the snare.
      if ((a.kind === 'open' || a.kind === 'closed') && d.kind === 'snare') {
        u = smooth(t, 0, .73);
        clearance = .065 * Math.sin(Math.PI * t);
      }
      // Keep the left rebound under the right on the way to the high tom,
      // but lift it enough to clear the raised rim even on a sixteenth.
      if (a.hand && (a.kind === 'high' && d.kind === 'snare' || a.kind === 'snare' && d.kind === 'high')) {
        arc *= (a.kind === 'high' ? .39 : .32) / clamp(span / .155, .44, 1);
      }
      // Stagger lateral travel in descending rolls and the return trip.
      if (a.kind === 'high' && d.kind === 'floor') u = smooth(t, 0, .78);
      if (a.kind === 'high' && d.kind === 'mid' && a.hand) u = smooth(t, .48, 1);
      if (a.kind === 'floor' && d.kind === 'snare' && span > .11) u = a.hand ? smooth(t, 0, .53) : smooth(t, .45, 1);
      if (!a.hand && a.kind === 'floor' && (d.kind === 'snare' || d.kind === 'open')) {
        arc += .235 * Math.sin(Math.PI * t);
        if (d.kind === 'open') {
          clearance = .075 * Math.sin(Math.PI * t);
          forward = .14 * Math.sin(Math.PI * t);
        }
      }
      if (a.hand && a.kind === 'floor' && d.kind === 'snare') clearance = .018 * Math.sin(Math.PI * t);
      if (!originalTake) {
        const crossTom=a.hand && (a.kind==='high'||d.kind==='high');
        const crossHat=a.hand && a.kind==='snare' && d.kind==='snare';
        const gain=(crossTom?.24:crossHat?.67:1)*(.54*strength(a)+.46*strength(d))
          *clamp((span-.046)/.218,.12,1);
        // The forearm leads. Wrist snap contributes the final angular speed.
        raise=.141*gain*wristCurve(t);
        arc+=.48*gain*tipCurve(t);
      }
    } else {
      const prev = after < before, dt = Math.min(after, before);
      if (prev) to = home;
      else from = home;
      const release = smooth(dt, .045, .265);
      u = prev ? release : 1 - release;
      const peak = Math.sin(Math.PI * .5 * Math.min(dt / .09, 1));
      arc = lerp(peak * (prev ? from : to).lift, .19, release);
      if (!originalTake && dt<.265) {
        const gain=peak*(1-release)*strength(prev?a:d);
        raise=.152*gain;
        arc+=.48*gain;
      }
    }
    const grip = from.center.clone().lerp(to.center, u);
    grip.y += .082 * arc + clearance + raise;
    grip.z += forward;
    const yaw = lerp(from.yaw, to.yaw, u), pitch = lerp(from.pitch, to.pitch, u) + arc;
    return {grip, yaw, q: rotation(yaw, pitch, lerp(from.roll, to.roll, u)).clone()};
  }

  const arms = ['R', 'L'].map((side, i) => ({
    arm: b[side + 'Arm'], elbow: b[side + 'ForeArm'], hand: b[side + 'Hand'],
    foot: b[side + 'Foot'], stick: c.sticks[i], sign: i ? 1 : -1
  }));

  function socket({hand, stick}, q) {
    // Read the inverse of the native hand-to-stick socket before solving.
    // The idle clip already poses the fingers around the shaft. Keeping this
    // complete transform also preserves roll and the length behind the grip.
    const delta = q.clone().multiply(stick.quaternion.clone().invert());
    const wristOffset = hand.getWorldPosition(V()).applyMatrix4(c.inv).sub(stick.position).applyQuaternion(delta);
    const wristQ = delta.multiply(hand.getWorldQuaternion(Q()));
    return {wristQ,wristOffset};
  }

  function move({arm, elbow, hand, stick, sign}, {grip, yaw, q}, {wristQ,wristOffset}) {
    const shoulder = arm.getWorldPosition(V()).applyMatrix4(c.inv);
    const direction = grip.add(kit.position).add(wristOffset).sub(shoulder);
    // Two-link solve. Lift the right elbow across the hi-hat and let the
    // lower arm take the hand's twist, keeping both wrists in matched grip.
    const ab = elbow.position.length(), bc = hand.position.length();
    const reach = clamp(direction.length(), Math.abs(ab - bc) + .001, ab + bc - .0001);
    direction.normalize();
    const along = (ab * ab - bc * bc + reach * reach) / (2 * reach);
    const palm = V(1, 0, 0).applyQuaternion(wristQ);
    const cross = sign < 0 ? smooth(yaw, .29, 1.18) : smooth(-yaw, .45, 1);
    const pole = V(sign * .89, -.37 + .39 * cross, -.70 + .31 * cross).addScaledVector(palm, -.65);
    pole.addScaledVector(direction, -pole.dot(direction)).normalize();
    const upper = direction.clone().multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, ab * ab - along * along)));
    const lower = direction.multiplyScalar(reach).sub(upper);
    const armQ = arm.getWorldQuaternion(Q());
    armQ.premultiply(Q().setFromUnitVectors(elbow.position.clone().applyQuaternion(armQ).normalize(), upper.normalize()));
    const foreQ = Q().setFromUnitVectors(hand.position.clone().applyQuaternion(wristQ).normalize(),
      lower.normalize()).multiply(wristQ);
    if(!originalTake){
      // Both links can still roll about their solved long axes. Applying
      // the old shoulder roll while deriving the forearm from the stick
      // independently pinched the elbow skin at nearly 180 degrees.
      // Parallel-transport the bind rotations from each end of the chain.
      const neutral=arm.parent.getWorldQuaternion(Q()).multiply(arm.userData.restQ);
      neutral.premultiply(Q().setFromUnitVectors(elbow.position.clone().normalize().applyQuaternion(neutral),upper));
      const relaxed=foreQ.clone().multiply(elbow.userData.restQ.clone().invert());
      relaxed.premultiply(Q().setFromUnitVectors(elbow.position.clone().normalize().applyQuaternion(relaxed),upper));
      // Share the twist across the shoulder, elbow and wrist. Keep the
      // hand and stick orientations exact even in the raised-stick cue.
      armQ.copy(neutral).slerp(relaxed,.44);
      const aligned=armQ.clone().multiply(elbow.userData.restQ);
      aligned.premultiply(Q().setFromUnitVectors(hand.position.clone().normalize().applyQuaternion(aligned),lower));
      foreQ.slerp(aligned,.30);
    }
    arm.quaternion.copy(arm.parent.getWorldQuaternion(Q()).invert()).multiply(armQ);
    elbow.quaternion.copy(armQ.invert()).multiply(foreQ);
    hand.quaternion.copy(foreQ.invert()).multiply(wristQ);
    stick.quaternion.copy(q);
    stick.position.copy(hand.getWorldPosition(V()).applyMatrix4(c.inv)).sub(wristOffset);
    stick.updateMatrix();
  }

  // Retain native spine rotations over the same stroke. Remove slow pose drift
  // between both ends, then use the original 60 Hz deltas between accents.
  const torso = [b.Spine,b.Spine1,b.Spine2].map(node=>{
    const offset=3+4*c.path.indexOf(node);
    const sample=f=>Q().fromArray(c.pose,f*c.stride+offset).normalize();
    const keys=Array.from({length:19},(_,i)=>
      sample(773).slerp(sample(791),i/18).invert().multiply(sample(773+i)));
    return {node,keys};
  });
  const accents=cue.events.filter(e=>e.notes.some(n=>[38,40,49,57].includes(n.pitch)));
  // Restore the camera-clock head accents before solving both arms. The
  // track is intentionally sparse; missing joints and off-camera sections
  // fall back to the score-driven native stroke. No state on seek.
  function followHead(master,mute) {
    const f=master*30;
    if (!mute) return;
    for (const [start,frontal,keys] of taki7th) {
      const a=f-start,last=keys.length-1;
      if(a<0||a>last)continue;
      const i=Math.min(last-1,Math.floor(a)),t=a-i;
      const value=j=>lerp(keys[i][j],keys[i+1][j],t);
      const weight=mute*smooth(Math.min(a,last-a),0,7.5);
      const turn=(bone,axis,radians)=>{
        const parent=bone.parent.getWorldQuaternion(Q());
        axis.applyQuaternion(parent.invert());
        bone.quaternion.premultiply(Q().setFromAxisAngle(axis,radians*weight));
      };
      const chest=b.Neck.getWorldPosition(V()).sub(b.Spine.getWorldPosition(V())).normalize();
      const bend=(value(0)-Math.atan2(chest.z,chest.y))*.79;
      turn(b.Spine,V(1,0,0),bend*.68);
      turn(b.Spine2,V(1,0,0),bend*.32);
      if(frontal)turn(b.Spine,V(0,0,1),-value(3)*.7);
      const front=V(0,-1,0).applyQuaternion(b.Head.getWorldQuaternion(Q()));
      const pitch=Math.asin(-clamp(front.y,-1,1));
      const axis=V(front.z,0,-front.x).normalize();
      const delta=clamp((value(1)-pitch)*.91,-.78,.67);
      turn(b.Neck,axis.clone(),delta*.68);
      turn(b.Head,axis,delta*.32);
      const yaw=frontal?(value(2)-Math.atan2(front.x,front.z))*.86:clamp(value(2),-.11,.11);
      turn(b.Neck,V(0,1,0),yaw*.6);
      turn(b.Head,V(0,1,0),yaw*.4);
      if(frontal)turn(b.Head,front,value(4)*.61);
      return;
    }
  }

  function body(time,salute) {
    const master=time+(score.delay??.038);
    const mute=1-(c.backing?.approach(master)||0);
    const bow=smooth(master,12.68,13.4)-smooth(master,13.48,14.03);
    const ending=smooth(master,303.91,304.29)-smooth(master,305.49,305.95);
    let lo=0,hi=accents.length;
    while(lo<hi){const m=(lo+hi)>>1;if(accents[m].t<time)lo=m+1;else hi=m}
    // Follow the strongest local attack, without summing every note in a roll.
    let push=0,up=0,active=0;
    for(let i=Math.max(0,lo-6);i<Math.min(accents.length,lo+6);i++){
      const e=accents[i],dt=time-e.t;
      const force=e.notes.some(n=>n.pitch===49||n.pitch===57)?1:e.beat%1===0?.76:.42;
      const env=(p,w)=>Math.exp(-(((dt-p)/w)**2));
      push=Math.max(push,force*env(.042,.108));up=Math.max(up,force*env(-.132,.1));
      active=Math.max(active,env(0,.37));
    }
    const a=accents[lo-1],d=accents[lo];
    if(a&&d&&d.t-a.t>.22&&d.t-a.t<.8){
      const f=18*(time-a.t)/(d.t-a.t),j=clamp(Math.floor(f),0,17);
      for(const {node,keys} of torso)
        node.quaternion.multiply(Q().slerp(keys[j].clone().slerp(keys[j+1],f-j),.62*mute));
    }
    const tilt=.075*active+.186*push-.089*up+.158*bow-.04*salute;
    const yaw=.045*Math.sin(time*4.9)*active+.109*ending;
    const roll=.055*Math.cos(time*4.9)*active-.087*salute-.10*ending;
    const rotate=(node,x,y,z)=>{
      const parent=node.parent.getWorldQuaternion(Q());
      const delta=Q().setFromEuler(new T.Euler(x*mute,y*mute,z*mute));
      node.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
    };
    rotate(b.Spine,tilt*.71,yaw,roll);
    rotate(b.Spine2,tilt*.29,0,0);
    rotate(b.Neck,.06*push-.055*up+.3*bow-.17*ending,0,-.034*ending);
    followHead(master,mute);
    // The torso leads a stroke. Key the delayed response before stick IK.
    if(master>=294.35){
      const {curve,drum}=codaKeys,rad=Math.PI/180;
      const [x,y,z]=curve(drum,master*30),[a,h,r]=curve(drum,master*30-2.9);
      rotate(b.Spine2,x*.56*rad,y*.74*rad,z*.7*rad);
      rotate(b.Neck,(a-.38*x)*rad,h*.72*rad,(r-.46*z)*rad);
      if(castMotion){
        const links=[[9123,0,0],[9138,-2.2,-.9],[9151,-3.7,.5],[9168,0,0],
          [9285,0,0],[9310,-2.3,1.4],[9356,-3.8,-.8],[9376,-2.5,-1.3],
          [9388,-1,1.3],[9398,0,0],[9440,0,0]];
        const [face,bend]=curve(links,master*30);
        rotate(b.Spine2,bend*rad,face*rad,0);
        rotate(b.Neck,-bend*.5*rad,-face*.34*rad,0);
      }
    }
  }

  return function update(seconds) {
    cue.time = seconds;
    if (!plan) plan = targets();
    const swings=arms.map((arm,i)=>swing(plan.hands[i],seconds,plan.pads.snare[i]));
    // The opening shot shows the right stick held above the head, before
    // the first drum entry. It must return to the kit before the pickup.
    const master=seconds+(score.delay??.038);
    const salute=originalTake?0:smooth(master,2.7,3.68)-smooth(master,6.11,7.2);
    if(salute){
      const s=swings[0];
      s.grip.lerp(V(-.235,1.394,.13),salute);
      s.q.slerp(rotation(-.7,1.16,1.89),salute);
      s.yaw=lerp(s.yaw,-.7,salute);
    }
    // Save both attachment transforms before the shoulders move.
    const sockets=arms.map((arm,i)=>socket(arm,swings[i].q));
    if(!originalTake)body(seconds,salute);
    for (let i = 0; i < 2; i++) {
      const arm = arms[i];
      move(arm,swings[i],sockets[i]);
      const {angle} = scorePedal(c, cue, arm.sign);
      const inv = arm.foot.parent.getWorldQuaternion(Q()).invert();
      const hinge = (i ? V(.37, 0, -.93) : V(1, 0, 0)).normalize().applyQuaternion(inv);
      arm.foot.quaternion.premultiply(Q().setFromAxisAngle(hinge, angle));
    }
  };
};
