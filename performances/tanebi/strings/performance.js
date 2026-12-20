// Fretboard coordinates are metres in the native prop. +Y points to the nut,
// +X to the treble strings. The wire endpoints come from body_Base_obj.
createTanebiStrings = function(T,cast,score,source,left) {
 'use strict';
 const V=(...p)=>new T.Vector3(...p), Q=()=>new T.Quaternion();
 const {smoothstep:smooth,clamp,lerp}=T.MathUtils;
 const names=['Index','Middle','Ring','Pinky'];
 const instruments={
  Soyo:{nut:.969,bridge:.106,z:.029,top:.029,spacing:.019,small:.0103,x:.001,pick:.255},
  Anon:{nut:.830,bridge:.171,z:.0365,top:.031,spacing:.0103,small:.00735,x:0,pick:.269},
  Raana:{nut:.793,bridge:.163,z:.0443,top:.029,spacing:.0098,small:.00735,x:.0003,pick:.257}
 };
 // Top edges of the four modeled bass strings, measured at the neck
 // pickup and nut. Map the sweep continuously across their unequal heights.
 const bassWires=[
  [.02752,.02889, .01639,.02833],
  [.00953,.02936, .00590,.02932],
  [-.00904,.02966,-.00465,.02972],
  [-.02666,.03000,-.01494,.02941]
 ];
 function bassPoint(g,play){
  const y=g.pick+play.y, along=(y-.22538)/(.9692-.22538);
  const lane=g.center+(g.x-play.x)/g.spacing-1,i=clamp(Math.floor(lane),0,2);
  const wire=(k,axis)=>lerp(bassWires[k][axis],bassWires[k][axis+2],along);
  const x=lerp(wire(i,0),wire(i+1,0),lane-i);
  const z=lerp(wire(i,1),wire(i+1,1),clamp(lane-i,0,1));
  return V(x,y,z+play.lift-.00065-.00010);
 }
 const wp=b=>b.getWorldPosition(V()), wq=b=>b.getWorldQuaternion(Q());
 const find=(a,t)=>{let l=0,h=a.length;while(l<h){const m=(l+h)>>1;if(a[m].t<=t)l=m+1;else h=m}return l-1};
 const wire=(g,f)=>g.bridge+(g.nut-g.bridge)*2**(-f/12);
 function string(g,n,y) {
  const r=clamp((y-g.pick)/(g.nut-g.pick),0,1);
  return V(g.x+(g.center-n)*lerp(g.spacing,g.small,r),y,lerp(g.z,g.top,r));
 }
 function plan(id,g) {
  const list=[],strokes=[],chords=new Map();
  let dir=1,anchor=id==='Soyo'?4:5,last;
  // Explicit fingering takes priority. Retain a compact position over a
  // phrase, and hold the lower finger during hammer-ons and pull-offs.
  for(const e of score.tracks[id]){
   const notes=e.notes.filter(n=>n.fret>0&&!n.dead).sort((a,b)=>a.fret-b.fret||b.string-a.string);
   const chord=notes.map(n=>n.string+'-'+n.fret).join(',');
   if(notes.length>1&&notes.some(n=>n.finger))chords.set(chord,notes.map(n=>n.finger));
   const same=notes.length===1&&last?.notes.length===1&&last.notes[0].string===notes[0].string;
   const octave=id==='Raana'&&notes.length===2&&Math.abs(notes[1].pitch-notes[0].pitch)===12;
   let fingers=Array(4).fill(null);
   if(notes.length) {
    const base=notes[0].fret;
    if(notes.length>1||notes[0].finger)anchor=base-(notes[0].finger||1)+1;
    else if(!same||base<anchor||base>anchor+3||notes[0].slide)anchor=base;
    if(notes[0].hammer&&!notes[0].legato)anchor=base;
    const assigned=chords.get(chord);
    for(const [i,n] of notes.entries()){
     let f=(n.finger||(octave?(i===0?1:4):assigned?.[i])||0)-1;
     if(f<0)f=clamp(n.fret-anchor,0,3);
     if(fingers[f]&&fingers[f].fret===n.fret&&(n.finger||notes.length>4))continue;
     while(f<4&&fingers[f])f++;
     if(f>=4)f=fingers.findIndex(k=>!k);
     if(f>=0)fingers[f]=n;
    }
    if(notes[0].legato&&same)last.fingers.forEach((n,i)=>{if(n&&n.fret<base&&!fingers[i])fingers[i]=n});
   } else if(e.notes.some(n=>n.dead)&&last) fingers=last.fingers;
   const pads=fingers.map((n,i)=>{
    if(!n)return null;
    const by=wire(g,n.fret),up=wire(g,n.fret-1);
    const pair=fingers[i+1]?.fret===n.fret;
    let y=lerp(by,up,pair?.54:.32);
    // Stagger adjacent fingertips within a shared fret, even up the neck.
    if(id==='Raana' && (pair||fingers[i-1]?.fret===n.fret)){
     y=(by+up)*.5+(pair?1:-1)*Math.min(.006,(up-by)*.4);
    }
    const p=string(g,n.string,y);
    // Height of the pad proxy above the modelled wire. Calibrated against
    // Raana's skinned index/pinky surfaces, not the joint origins.
    p.z+=octave && (i===0||i===3)
      ? (i===0 ? (n.string===5?.00215:.00231)-.00004*n.fret : (n.string===2?.00132:.00154))
      : .0048;
    return p;
   });
   const known=pads.flatMap((p,i)=>p?[p.y+[0,.019,.036,.053][i]]:[]);
   const neck=known.length?known.reduce((a,b)=>a+b,0)/known.length:last?.neck??wire(g,anchor);
   const side=known.length?Math.min(...pads.filter(Boolean).map(p=>p.x)):last?.side??0;
   const event={...e,notes,fingers,pads,neck,side,octave};
   list.push(event);last=event;
   const hit=e.notes.filter(n=>!n.legato);
   if(!hit.length)continue;
   if(e.t-(strokes.at(-1)?.t??-10)>.29)dir=1;
   const xs=hit.map(n=>string(g,n.string,g.pick).x);
   const lo=Math.min(...xs),hi=Math.max(...xs);
   const range=hit.some(n=>n.accent)?.018:.012;
   strokes.push({t:e.t,a:(dir===1?lo:hi)-range*dir,b:(dir===1?hi:lo)+range*dir,
    mute:hit.some(n=>n.palmMute),dir,beat:e.beat,accent:hit.some(n=>n.accent),range});
   dir=-dir;
  }
  return {list,strokes};
 }
 function rotate(b,q) {
  const p=wq(b.parent);
  b.quaternion.premultiply(q.multiply(p).premultiply(p.invert())).normalize();
 }
 // Rotate about a joint, retaining the artist's twist. No bone is scaled.
 function aim(b,from,to){rotate(b,Q().setFromUnitVectors(from.normalize(),to.normalize()))}
 function two(A,B,H,target,pole,orientation) {
  const a=wp(A),b=wp(B),h=wp(H),l=a.distanceTo(b),r=b.distanceTo(h);
  const axis=target.clone().sub(a);
  const d=clamp(axis.length(),Math.abs(l-r)+1e-5,l+r-.00005);
  axis.normalize();
  const bend=(pole||b.clone().sub(a)).projectOnPlane(axis);
  if(bend.lengthSq()<1e-9)bend.set(0,-1,.3).projectOnPlane(axis);
  const span=(l*l+d*d-r*r)/(2*d);
  const elbow=axis.clone().multiplyScalar(span).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,l*l-span*span)));
  aim(A,b.sub(a),elbow);
  const p=wp(B);
  aim(B,wp(H).sub(p),a.addScaledVector(axis,d).sub(p));
  if(orientation)H.quaternion.copy(wq(B).invert().multiply(orientation));
 }
 const rigs=Object.entries(instruments).map(([id,g])=>{
  g.center=id==='Soyo'?2.5:3.5;
  const c=cast[id],b=c.byName;
  const digits=names.map(name=>[1,2,3].map(i=>b['L'+name+i]));
  const r={id,g,c,b,digits,...plan(id,g)};
  r.fret=createFretting(T,id,r.list,g,left[id]);
  // Seed the solver in instrument space from the native standing pose.
  // The moving torso and right hand must not make a held chord twitch.
  const inv=wq(c.prop).invert();
  r.mcp=wp(digits[0][0]).sub(wp(b.LHand)).applyQuaternion(inv);
  r.handPose=inv.multiply(wq(b.LHand));
  r.fingerPose=digits.map(f=>f.map(j=>j.quaternion.clone()));
  r.pick=createPicking(T,id,r.strokes,source[id]);
  return r;
 });
 function solve(r,t,beat){
  const {id,g,c,b,digits,list}=r,prop=c.prop;
  const tilt=id==='Soyo'?0:moveGuitarist(T,r,t,beat,two,rotate);
  const i=Math.max(0,find(list,t)),a=list[i];
  const {neck,edge,pads,mix,octave}=r.fret(t,i);
  prop.updateWorldMatrix(true,false);
  const inv=prop.matrixWorld.clone().invert(),world=p=>p.clone().applyMatrix4(prop.matrixWorld);
  const local=o=>wp(o).applyMatrix4(inv);
  const root=V(clamp(.043+edge*.54,.026,.049),neck,.018).sub(r.mcp);
  // Long-scale bass: pivot round the bridge on low frets so the wrist
  // remains inside the shoulder's actual reach, without stretching the arm.
  const shoulder=local(b.LArm),pivot=V(0,.235,0),z=V(0,0,1);
  const arm=wp(b.LArm).distanceTo(wp(b.LForeArm))+wp(b.LForeArm).distanceTo(wp(b.LHand));
  const reach=angle=>root.clone().sub(pivot).applyAxisAngle(z,angle).add(pivot).distanceTo(shoulder);
  let pivotAngle=tilt;
  if(reach(tilt)>arm-.007){
   let lo=tilt,hi=.32;
   for(let k=0;k<9;k++){const u=(lo+hi)*.5;if(reach(u)>arm-.007)lo=u;else hi=u}
   pivotAngle=hi;
  }
  if(pivotAngle){
   const center=pivot.clone().applyQuaternion(prop.quaternion);
   const change=Q().setFromAxisAngle(z,pivotAngle);
   prop.quaternion.multiply(change);prop.position.add(center).sub(pivot.clone().applyQuaternion(prop.quaternion));
   prop.updateWorldMatrix(true,false);
  }
  const delta=wq(prop).multiply(Q().setFromRotationMatrix(inv));
  const leftQ=wq(prop).multiply(r.handPose);
  const face=V(0,0,1).applyQuaternion(wq(prop));
  two(b.LArm,b.LForeArm,b.LHand,world(root),null,leftQ);
  const inverse=prop.matrixWorld.clone().invert();
  const errors=[],tips=[];
  digits.forEach(([A,B,D],j)=>{
   const p=a.pads[j],note=a.fingers[j];
   digits[j].forEach((bone,k)=>bone.quaternion.copy(r.fingerPose[j][k]));
   const base=wp(A).applyMatrix4(inverse);
   const loose=V(Math.max(-.003,base.x-.034),base.y,Math.max(.051,base.z+.020));
   if(id==='Raana'&&j===3)loose.add(V(.008,-.014,-.006));
   if(octave>0 && (j===1||j===2) && pads[0] && pads[3]){
    const y=lerp(base.y,lerp(pads[0].y,pads[3].y,j/3),.75);
    loose.lerp(V(j===1?-.003:.003,y,.045),octave);
   }
   const goal=loose.lerp(pads[j]||loose,mix[j]);
   if(note?.bend)goal.x-=.004*Math.sin(Math.PI*clamp((t-a.t)/a.d,0,1));
   const length=[.018,.020,.019,.017][j];
   const direction=V(-.78,clamp((goal.y-base.y)*12,-.35,.35),-.65).normalize().applyQuaternion(wq(prop));
   const joint=world(goal).addScaledVector(direction,-length);
   const arch=face.clone().addScaledVector(V(1,0,0).applyQuaternion(wq(prop)),.65);
   two(A,B,D,joint,arch);
   aim(D,V(1,0,0).applyQuaternion(wq(D)),direction);
   const actual=wp(D).addScaledVector(direction,length).applyMatrix4(inverse);
   tips.push(actual);
   if(p&&Math.abs(t-a.t)<.001)errors.push(actual.distanceTo(p));
  });
  prop.updateMatrix();updateStrap(c);
  // Use the actual pick mesh, with its native thumb/index grip and narrow
  // edge, to set the wrist depth. Leave space on the silent return.
  const play=r.pick.stroke(t),pick=c.pickMesh,bass=id==='Soyo';
  const {motion,weight}=play;
  if(bass){
   // Seated against the thumb and index pads. The native pose reloads
   // the pick's local attachment and finger rotations on every sample.
   pick.translateZ(-.003113);
   pick.quaternion.multiply(Q().setFromEuler(new T.Euler(.13,-.08,0)));
   b.RMiddle1.rotateY(-.06);
   b.RRing1.rotateY(-.09);
   b.RPinky1.rotateY(-.05);
  }
  const propQ=wq(prop);
  const wrist=Q().setFromAxisAngle(V(0,0,1),play.roll*(bass?.15:.70));
  wrist.premultiply(Q().slerp(motion.q,weight*(bass?.82:.36)));
  if(bass)wrist.premultiply(Q().setFromAxisAngle(V(0,1,0),.36));
  if(id==='Anon')wrist.premultiply(Q().setFromAxisAngle(V(1,0,0),-.138));
  const turn=propQ.clone().multiply(wrist).multiply(propQ.clone().invert()).multiply(delta);
  const q=turn.clone().multiply(wq(b.RHand)),pickPos=pick.geometry.attributes.position;
  pick.updateWorldMatrix(true,false);
  const old=wp(b.RHand),matrix=pick.matrixWorld;
  let low=Infinity,offset;
  const localRotation=wq(prop).invert();
  for(let j=0;j<pickPos.count;j++){
   const p=V().fromBufferAttribute(pickPos,j).applyMatrix4(matrix).sub(old).applyQuaternion(turn).applyQuaternion(localRotation);
   if(p.z<low){low=p.z;offset=p}
  }
  const pickAt=bass?bassPoint(g,play):V(play.x,g.pick+play.y,g.z+play.lift);
  const palm=pickAt.clone().sub(offset);
  // Keep the loose sleeve above the contour of the guitar on downstrokes.
  const pole=wp(b.RForeArm).sub(wp(b.RArm))
    .addScaledVector(motion.e.applyQuaternion(propQ),weight*.45);
  if(id==='Anon')pole.addScaledVector(face,.088+.040*smooth(palm.x,-.080,-.028));
  if(bass)pole.addScaledVector(face,.112);
  two(b.RArm,b.RForeArm,b.RHand,world(palm),pole,q);
  // The last attack rings out at 186.71. The pick stays in the raised hand.
  // The arm starts forward, clearing the bridge before moving upward.
  const sec=t+.038;
  const lift=id==='Raana'?(sec>280?[9077/30,9089/30,9123/30,9138/30]:[189.07,189.67,190.80,191.91]):
    id==='Anon'?[8983/30,8997/30,9029/30,9042/30]:null;
  const salute=!!(!originalTake&&lift&&sec>lift[0]&&sec<lift[3]);
  if(salute){
   // The free coda TAB has repeated backing attacks, but the visible
   // right hand temporarily comes off the strings on the source camera.
   const u=smooth(sec,lift[0],lift[1])*(1-smooth(sec,lift[2],lift[3])),shoulder=wp(b.RArm);
   const solo=id==='Raana'&&sec<200,anon=id==='Anon';
   // The sustained chord and the coda are different salutes. The first
   // stays upright through bar 152, then swings forward before coming down.
   const rise=smooth(sec,189.12,189.66),fall=smooth(sec,190.80,191.51);
   const sweep=solo?(1-rise)*1.45+fall*2.14:0;
   const extension=solo?smooth(sec,189.08,189.39)*(1-smooth(sec,191.36,191.91)):u;

   const ray=solo?V(-.039-.04*fall,.406*Math.cos(sweep),.031+.395*Math.sin(sweep)+.009*Math.sin((sec-189.67)*2.5)):
     V(...codaKeys.curve(codaKeys.salutes[id],sec*30));
   // During the repeat punches let the shoulder and wrist arc absorb the
   // recoil. Ease through the last centimetre instead of locking the elbow.
   if(!solo&&!anon){
     const len=ray.length(),lo=.4005*(.96+.04*smooth(sec*30,9084,9089));
     const dist=len>lo+.005?len:lo+Math.max(0,len-lo+.005)**2/.020;
     ray.multiplyScalar(dist/len);
   }
   const goal=wp(b.RHand).lerp(shoulder.clone().add(ray),extension);
   goal.z+=.084*Math.sin(extension*Math.PI);
   goal.x-=(solo?.055:.105)*Math.sin(extension*Math.PI);
   // Blend the elbow plane too. Replacing the pole at the first nonzero
   // frame otherwise snaps the elbow even while the wrist stays still.
   const elbow=wp(b.RForeArm).sub(shoulder).projectOnPlane(wp(b.RHand).sub(shoulder).normalize()).normalize();
   elbow.lerp(V(-1,-.24,-.25),smooth(extension,0,.66));
   // Ease into full reach. Clamping at the physical limit in a single
   // sample would snap the elbow straight as the fist clears the bridge.
   const joint=wp(b.RForeArm);
   const limit=shoulder.distanceTo(joint)+joint.distanceTo(wp(b.RHand))-.00005;
   const reach=goal.distanceTo(shoulder),margin=.022*smooth(extension,0,.045)*(1-smooth(extension,.7,1));
   if(margin>0&&Math.abs(reach-limit)<margin){
     const eased=limit-(limit+margin-reach)**2/(4*margin);
     goal.lerp(shoulder,1-eased/reach);
   }
   two(b.RArm,b.RForeArm,b.RHand,goal,elbow,q);
   // In this rig +X runs along the metacarpals and +Y is the back of the
   // hand. Rebuild that frame from the solved forearm, decoupling the
   // clenched fist from guitar tilt and the previous downstroke rotation.
   const axis=wp(b.RHand).sub(wp(b.RForeArm)).normalize();
   const back=V(-1,.08,.25).projectOnPlane(axis).normalize();
   const target=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,back,axis.clone().cross(back)));
   const blend=solo?smooth(sec,189.07,189.36)*(1-smooth(sec,191.42,191.91)):smooth(u,0,.7);
   b.RHand.quaternion.copy(wq(b.RForeArm).invert().multiply(q.clone().slerp(target,blend)));
   // Aim alone leaves the wrist free to twist about its long axis. This
   // rig's elbow and wrist offsets both run along local +X. Roll each
   // segment in place and counter-rotate its child to keep the elbow,
   // wrist and clenched hand exactly on their solved world transforms.
   const axial=joint=>{
     const {x,w}=joint.quaternion;
     return 2*Math.atan2(w<0?-x:x,Math.abs(w));
   };
   const twist=blend*.75*axial(b.RHand);
   const share=.59*twist+.20*blend*(axial(b.RForeArm)-axial(b.RArm));
   const roll=(joint,child,angle)=>{
     const delta=Q().setFromAxisAngle(V(1,0,0),angle);
     joint.quaternion.multiply(delta);
     child.quaternion.premultiply(delta.invert());
   };
   roll(b.RArm,b.RForeArm,share);
   roll(b.RForeArm,b.RHand,twist);
   // Keep the pick seated between thumb and index. Close only the other
   // three fingers, leaving the native index-mounted pick transform intact.
   for(const [joint,curl] of [[b.RMiddle1,.34],[b.RRing1,.26],[b.RPinky1,.19]])
     joint.rotateZ(-curl*blend);
  }
  // Singing break in the source. Both hands leave the strings; no note
  // occurs between the ringing chord and the pickup into the last chorus.
  if(!originalTake&&id==='Raana'&&t>215.95&&t<223.17){
   const u=smooth(t,215.95,217.04)*(1-smooth(t,222.15,223.17));
   const grille=wp(c.backing.head);
   for(const side of ['R','L']){
    const sign=side==='R'?-1:1,hand=b[side+'Hand'];
    const dest=grille.clone().add(V(sign*.083-.012,-.059,.029));
    const mid=wp(hand).lerp(dest,u);
    mid.z+=.155*Math.sin(u*Math.PI);
    const rot=Q().setFromUnitVectors(wp(b[side+'Middle1']).sub(wp(hand)).normalize(),V(-sign*.65,.72,-.19).normalize());
    const handQ=wq(hand);
    two(b[side+'Arm'],b[side+'ForeArm'],hand,mid,V(sign*.47,-1,.42),handQ.clone().slerp(rot.multiply(handQ),u));
   }
  }
  if(!originalTake&&id==='Anon'&&sec*30>9466){
   const f=sec*30,letGo=smooth(f,9466,9475);
   const offset=codaKeys.curve([[9466,.29,-.11,.22],[9472,.274,-.205,.225],
     [9476,.17,-.361,.06],[9482,.163,-.316,-.186],[9487,.127,-.353,-.148]],f);
   const root=wp(b.LArm),h=wp(b.LHand),e=wp(b.LForeArm);
   const target=h.clone().lerp(root.clone().add(V(...offset)),letGo);
   const plane=e.clone().sub(root).projectOnPlane(h.clone().sub(root).normalize()).normalize();
   const orientation=wq(b.LHand),oldAxis=h.sub(e).normalize();
   two(b.LArm,b.LForeArm,b.LHand,target,plane.lerp(V(.87,-.45,-.81),letGo),orientation);
   const axis=wp(b.LHand).sub(wp(b.LForeArm)).normalize();
   const align=Q().setFromUnitVectors(oldAxis,axis).multiply(orientation);
   const back=V(1,0,.12).projectOnPlane(axis).normalize();
   const loose=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,back,axis.clone().cross(back)));
   b.LHand.quaternion.copy(wq(b.LForeArm).invert().multiply(align.slerp(loose,letGo)));
   for(const finger of digits)for(const joint of finger)joint.quaternion.slerp(Q(),letGo*.54);
  }
  r.latest={event:a,errors,tips,salute,pickError:wp(b.RHand).distanceTo(world(palm)),pickAt,stroke:play};
 }
 const update=(t,beat)=>{for(const r of rigs)solve(r,t,beat)};
 update.rigs=rigs;
 return update;
};
