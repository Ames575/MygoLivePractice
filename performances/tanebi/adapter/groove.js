 function indexOf(arr,t,at){
   let i=0,j=arr.length;
   while(i<j){const m=(i+j)>>1;if(at(arr[m])<=t)i=m+1;else j=m}
   return Math.max(0,i-1)
 }
 const byBeat=x=>x,byTime=x=>x.t,byBar=x=>x[0];
 function grid(t){
   const i=indexOf(score.beats,t,byBeat),start=score.beats[i];
   const dur=(score.beats[i+1]??start+.31579)-start;
   return i+clamp((t-start)/dur,0,1);
 }
 const tints={Anon:.3,Soyo:1.5,Raana:3.4,Taki:4.3};
 // The player's sway and the instrument rotate about one common pivot.
 // Feet stay planted, then both arms are re-solved for the new posture.
 function groove(beat,t){
   for(const id in tints){
    const c=cast[id],arm=c.byName.Spine,neck=c.byName.Neck,phi=tints[id];
    const n=Math.sin(beat*Math.PI+phi*.14),s=Math.sin(beat*Math.PI*.25+phi);
    const env=(a,z)=>T.MathUtils.smoothstep(t+.038,a-.39,a)-T.MathUtils.smoothstep(t+.038,z,z+.33);
    const calm=original?0:env(189.7,235.48);
    const nod=(.055*n+.046*Math.sin(t*2+phi))*(1-.88*calm);
    if(!original&&id==='Taki')c.byName.Head.rotateZ(-.23*env(153.8,154.89));
    if(id==='Soyo'){
      const turn=new T.Quaternion().setFromEuler(new T.Euler(.036*n*(1-calm),.068*s*(1-.8*calm),(.049*s+.018*n)*(1-.85*calm)));
      const hip=arm.getWorldPosition(V()).applyMatrix4(c.inv);
      c.prop.position.sub(hip).applyQuaternion(turn).add(hip);c.prop.quaternion.premultiply(turn);
      const q=arm.parent.getWorldQuaternion(new T.Quaternion());
      arm.quaternion.premultiply(turn.multiply(q).premultiply(q.invert()));
    }
    if(id==='Soyo'||id==='Taki'){
     const p=neck.parent.getWorldQuaternion(new T.Quaternion()),nodQ=new T.Quaternion().setFromEuler(new T.Euler(nod,s*.095,.03*s));
     neck.quaternion.premultiply(nodQ.multiply(p).premultiply(p.invert()));
    }
    if(!original&&id==='Taki'){
      const near=c.backing.approach(t+delay);
      c.backing.align(t+delay,near);
      const look=(1-near)*Math.max(env(3.75,5.2),env(11.96,13.37),env(22.25,23.08),env(78.28,79.53),
        env(105.57,107.24),env(153.79,154.96),env(170.08,171.18),env(241.39,242.74),env(271.24,272.63),env(304.09,305.64));
      if(look){
        const head=c.byName.Head,front=V(.23*s,.035+.062*n,1).normalize(),left=front.clone().cross(V(0,1,0)).normalize();
        const face=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(left.clone().cross(front),front.negate(),left));
        head.quaternion.slerp(head.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(face),look);
      }
    }
    const blink=1-T.MathUtils.smoothstep(Math.abs((t+phi)%(3.54+phi*.18)-1.5),.012,.097);
    for(const face of c.faces)face.active.forEach((a,i)=>{if(a<2)face.skin.morphTargetInfluences[i]=blink});
   }
 }
