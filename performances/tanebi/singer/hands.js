// World-space contact poses for the 7th take. Seconds are on the presentation clock.
// The free hand has a signed roll path. Never derive that path from the two fists.
tanebiHands=function(T,c,rig){
 const {position:wp,orientation:wq,rotate,reach,grip,upper}=rig;
 const b=c.byName,V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),M=()=>new T.Matrix4();
 const ss=T.MathUtils.smoothstep,unitX=V(1,0,0),unitY=V(0,1,0);
 const key=(f,offset)=>Q().fromArray(c.pose,f*c.stride+offset).normalize();
 const fingerKeys=upper.filter(x=>/^R(Thumb|Index|Middle|Ring|Pinky)/.test(x.node.name))
    .map(({node,offset})=>({node,open:key(3761,offset),closed:key(4940,offset),l:b['L'+node.name.slice(1)]}));
 const mirror=q=>Q().set(-q.x,-q.y,q.z,q.w);
 const seat=grip.clone().invert(),handInMic=Q().setFromRotationMatrix(seat);
 const local=V().setFromMatrixPosition(seat);
 const frame=(x,z)=>{x.normalize();z.projectOnPlane(x).normalize();
   return Q().setFromRotationMatrix(M().makeBasis(x,z.clone().cross(x),z))};
 // The forearm's local X is the ulna. Transfer axial rotation to the forearm;
 // wrist flexion is the swing between the forearm direction and palm direction.
 function arm(s,target,rot,pole,w){
   const u=b[s+'Arm'],e=b[s+'ForeArm'],h=b[s+'Hand'];
   const final=wq(h).slerp(rot,w);
   reach(u,e,h,wp(h).lerp(target,w),pole);
   const axis=wp(h).sub(wp(e)).normalize();
   const fore=Q().setFromUnitVectors(unitX.clone().applyQuaternion(final),axis).multiply(final);
   const diff=fore.multiply(wq(e).invert());
   rotate(e,Q().slerp(diff,w));
   h.quaternion.copy(wq(e).invert().multiply(final));
 }
 // X along the fingers, Z from index to pinky. Palm-up passes thumb-first
 // through the vertical plane, then the knuckles tip over the top of the fist.
 function palm(pitch,roll,yaw=0){
   const x=V(0,Math.sin(pitch),Math.cos(pitch)),z=unitX.clone().applyAxisAngle(x,roll);
   return Q().setFromAxisAngle(unitY,yaw).multiply(frame(x,z));
 }
 return (t,beat)=>{
   const mix=(a,z)=>ss(t,a,z),win=(a,x,y,z)=>mix(a,x)-mix(y,z);
   const intro=win(14.56,15.84,22.42,23.59),last=win(275.32,276.37,292.65,294.34);
   const bridge=win(180.83,181.63,192.34,194.5),chorus=win(257.34,257.89,260.93,261.81);
   const w=intro+last+bridge+chorus;
   if(!w)return false;
   const wave=Math.sin(t*2.1),lift=Math.sin(beat*Math.PI/2);
   const early=intro>0,late=last>0,change=bridge>0;

   const release=win(182.33,182.75,190.82,191.59);
   const handed=win(182.39,182.66,191.27,191.59);
   // A constant upper-body reference prevents the throat and wrist from
   // inheriting a conflicting raised-arm pose mid-transition.
   if(!change){
     const incoming=early?1-mix(16.17,18.16):0;
     const front=V(.018*wave-.028*incoming,late?.035+.034*wave:chorus?.061+.04*wave:-.034*incoming,1).normalize();
     const left=front.clone().cross(unitY).normalize();
     const face=Q().setFromRotationMatrix(M().makeBasis(left.clone().cross(front),front.negate(),left));
     const align=w*(early?incoming:1);
     rotate(b.Head,Q().slerp(face.multiply(wq(b.Head).invert()),align));
   }
   const mouth=wp(b.UTeeth),sternum=wp(b.Spine2);
   const high=late?win(284.52,285.28,292.6,294.23):0;
   const axis=change?V(-.13,-1,.13):V(early?.044:.115+.04*wave,-.16+.024*lift+.106*high,1);
   const mic=frame(axis,change?V(.97,-.06,-.16):V(1,-.28,0));
   const ball=change?sternum.clone().add(V(.034,.132,.181)):mouth.clone().add(V(.002,-.018+.002*wave,.057));
   const origin=ball.clone().addScaledVector(axis,.06);
   const part=(x,y,z)=>V(x,y,z).applyQuaternion(mic).add(origin);
   const shift=change?.031:.026;
   const left=part(local.x+shift,local.y,local.z);
   const leftQ=mic.clone().multiply(handInMic);
   const handoff=change?win(182.245,182.435,191.49,191.81):0;
   const elbow=V(.86,-.74,-.23);
   if(change){
     // F5528-5543: slide from the temple to the left monitor. The next
     // shot is on guitar, so carry the contact in head space across the cut.
     const head=wq(b.Head),side=(x,y,z)=>V(y,-z,-x).applyQuaternion(head);
     const slide=mix(184.23,184.8);
     const wrist=wp(b.Head).add(side(.0935-.003*slide,-.031-.023*slide,.062-.007*slide));
     const lift=Math.sin(Math.PI*release);
     left.add(V(.026*handoff,.006*handoff,.073*handoff)).lerp(wrist,release)
         .add(V(.099*lift,.012*lift,0));
     // For the LEFT hand +Z is the thumb edge and -Y the palm normal.
     leftQ.slerp(frame(side(.144,1,-.51),side(.234,0,-1)),release);
     elbow.lerp(V(.235,-1,.21),release);
   }
   arm('L',left,leftQ,elbow,w);
   // The right hand either lies over the existing grip, or takes the lower
   // portion of the handle, with a separate interval for the earpiece.
   let right,pose,bend,pole=V(-.57,-1,-.21);
   const assist=part(.052,.081,-.084);
   const brace=mic.clone().multiply(Q().set(.5,-.5,.5,-.5));
   if(change){
     const shiftR=.106-.069*handed;
     right=part(local.x+shiftR,local.y,-local.z);
     pose=mic.clone().multiply(mirror(handInMic));
     pole.set(-1,-.65,-.12);
     bend=0;
   }else if(early){
     const extend=mix(16.04,17.83),punch=mix(17.79,18.19);
     const ready=win(15.85,16.52,17.49,17.89);
     right=assist.clone().add(V(-.035*extend,.003*ready,.064*extend))
       .lerp(wp(b.Head).add(V(-.122,-.051,.346)),extend)
       .lerp(wp(b.Head).add(V(-.103+.003*wave,-.01+.032*mix(18.52,21.33),.431)),punch);
     const pitch=1.10-.56*extend-.48*punch;
     const roll=-1.31+.93*extend-2.71*mix(17.74,18.13);
     pose=brace.clone().slerp(palm(pitch,roll,.06),mix(15.9,16.62));
     bend=.55-.49*mix(15.91,16.87)+.94*mix(17.75,18.06);
     pole.lerp(V(-1,-.12,0),punch);
   }else if(late){
     const open=1-mix(279.15,279.65),withdraw=mix(284.24,284.73),strike=mix(284.85,285.39);
     right=assist.clone().lerp(wp(b.RArm).add(V(.04,.155,.368)),open)
       .add(V(-.064*Math.sin(Math.PI*open),.037*Math.sin(Math.PI*open),0))
       .lerp(sternum.clone().add(V(-.127,-.047,.261)),withdraw)
       .lerp(wp(b.RArm).add(V(.005,.139,.382)),strike);
     right.x-=.051*Math.sin(Math.PI*strike);
     pose=brace.clone().slerp(palm(.47,-.64,.10),open)
       .slerp(palm(.58,-1.39,.14),withdraw)
       .slerp(palm(.32,-3.07,.02),mix(284.75,285.34));
     bend=.55-.47*open+.45*mix(284.39,284.73);
     pole.lerp(V(-1,-.17,.03),strike);
   }else{
     const press=win(257.82,258.43,260.13,260.78);
     right=assist.clone().lerp(sternum.clone().add(V(-.118,-.041,.173)),1-press);
     pose=brace.clone().slerp(palm(.91,-1.4,.53),1-press);
     bend=.55-.18*(1-press);
   }
   if(early)rig.fit?.arm(t,right);
   arm('R',right,pose,pole,w);
   for(const {node,open,closed,l} of fingerKeys){
     const finger=change?mirror(l.quaternion):open.clone().slerp(closed,bend);
     node.quaternion.slerp(finger,w);
   }
   if(change){
     // First open the thumb and distal phalanges, then peel the palm off
     // the back of the shaft. The return follows this path in reverse.
     const tip=win(182.09,182.24,191.82,192.02);
     const mid=win(182.13,182.27,191.78,191.99);
     const base=win(182.19,182.32,191.72,191.93);
     const twist=axis.clone().applyQuaternion(mic.clone().multiply(handInMic).invert()).applyQuaternion(leftQ);
     const spin=(joint,amount)=>rotate(joint,Q().setFromAxisAngle(joint.name.startsWith("R")?axis:twist,amount*w));
     spin(b.RThumb1,-.061);
     spin(b.LThumb1,.91*tip);
     for(const n of ['Index','Middle','Ring','Pinky']){
       spin(b['L'+n+3],-.81*tip);
       spin(b['L'+n+2],-.85*mid);
       spin(b['L'+n+1],-.39*base);
     }
     // Rest the pads on the hair. Use individual MCP, PIP and DIP
     // angles, keeping the thumb separate from the four extended fingers.
     const ear=win(182.35,182.71,190.94,191.54);
     if(ear){
       const curl=(joint,y,z)=>joint.quaternion.slerp(joint.userData.restQ.clone()
         .multiply(Q().setFromEuler(new T.Euler(0,y,z))),ear);
       for(const [n,splay,middle,tip] of [
         ['Index',.054,.19,.13],['Middle',.008,.24,.15],
         ['Ring',-.032,.245,.17],['Pinky',-.062,.27,.178]
       ]){
         curl(b['L'+n+1],splay,-.139);
         curl(b['L'+n+2],0,-middle);
         curl(b['L'+n+3],0,-tip);
       }
       curl(b.LThumb1,.04,-.39);
       curl(b.LThumb2,-.11,-.125);
       curl(b.LThumb3,-.12,-.07);
     }
   }
   // Shaft sits deeper at the thinner end. During handoff the world-space
   // contact frame is retained after the left hand leaves the prop.
   b.LHand.updateWorldMatrix(true,false);
   const standard=b.LHand.matrixWorld.clone().multiply(grip);
   const mat=c.prop.parent.matrixWorld.clone().invert().multiply(M().compose(
      V().setFromMatrixPosition(standard).lerp(origin,w),
      Q().setFromRotationMatrix(standard).slerp(mic,w),V(1,1,1)));
   mat.decompose(c.prop.position,c.prop.quaternion,c.prop.scale);
   return true;
 };
};
