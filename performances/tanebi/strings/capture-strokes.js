// Capture one up/down cycle in instrument coordinates, before setting the
// standing pose. This samples the bundled Mayoiuta IK once at load time.
captureStrokes = function(T,cast) {
  'use strict';
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
  const {lerp}=T.MathUtils;
  function cycle(id,first,turn,end) {
    const c=cast[id],b=c.byName, samples=[];
    for(let f=first;f<=end;f++){
      applyLivePose(f/60,cast);
      const pick=b.RIndex2.getObjectByName('pick_Base_obj');
      c.prop.updateWorldMatrix(true,false);
      pick.updateWorldMatrix(true,false);
      const inv=c.prop.matrixWorld.clone().invert();
      const pm=inv.clone().multiply(pick.matrixWorld),pos=pick.geometry.attributes.position;
      const tip=V().setZ(Infinity),v=V();
      for(let j=0;j<pos.count;j++){
        v.fromBufferAttribute(pos,j).applyMatrix4(pm);
        if(v.z<tip.z)tip.copy(v);
      }
      const wrist=Q().setFromRotationMatrix(inv).multiply(b.RHand.getWorldQuaternion(Q()));
      const elbow=b.RForeArm.getWorldPosition(V()).applyMatrix4(inv);
      samples.push({tip,wrist,elbow});
    }
    // Remove the gradual change of stance across the take. Both ends
    // must coincide, so repeated eighth notes can wrap without a pop.
    const a=samples[0],z=samples.at(-1),last=end-first,k=turn-first;
    const relative=samples.map(({tip,wrist,elbow},i)=>({
      p:tip.clone().sub(a.tip.clone().lerp(z.tip,i/last)),
      q:wrist.clone().multiply(a.wrist.clone().slerp(z.wrist,i/last).invert()),
      e:elbow.clone().sub(a.elbow.clone().lerp(z.elbow,i/last))
    }));
    const p0=relative[k].p.clone().multiplyScalar(.5);
    const q0=Q().slerp(relative[k].q,.5).invert(),e0=relative[k].e.clone().multiplyScalar(.5);
    for(const v of relative){v.p.sub(p0);v.q.multiply(q0);v.e.sub(e0)}
    function crossing(i,up) {
      while(i+1<last && (up?relative[i+1].p.x>0:relative[i+1].p.x<0))i++;
      return i+relative[i].p.x/(relative[i].p.x-relative[i+1].p.x);
    }
    const frames=[0,crossing(0,false),k,crossing(k,true),last];
    return phase=>{
      const sector=Math.min(3,Math.floor(phase));
      const f=lerp(frames[sector],frames[sector+1],phase-sector);
      const i=Math.min(last-1,Math.floor(f)),u=f-i,s=relative[i],t=relative[i+1];
      return {x:lerp(s.p.x,t.p.x,u)/p0.x, y:lerp(s.p.y,t.p.y,u),
        q:s.q.clone().slerp(t.q,u),e:s.e.clone().lerp(t.e,u)};
    };
  }
  return {
    Anon:{chord:cycle('Anon',3003,3012,3023),single:cycle('Anon',2456,2461,2466)},
    Raana:{chord:cycle('Raana',3155,3164,3174),single:cycle('Raana',2321,2330,2339)},
    Soyo:{single:cycle('Soyo',1977,1987,1996)}
  };
};
