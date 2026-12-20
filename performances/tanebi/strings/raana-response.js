createRaanaResponse=function(T,track,{V,Q,wp,wq,rotate,solve,curve,ss,clamp,lerp,path,transfer,accents}){
  const {sin,cos,PI}=Math,rad=PI/180;
  const weight=t=>ss(t,306.08,306.51)*ss(314.29-t,0,.49);
  const pulse=(f,a,b,c,d)=>ss(f,a,b)-ss(f,c,d);
  // Share derivatives across footfalls even when two adjacent beats differ.
  // The extra endpoint samples keep the first and last contact in motion.
  const steps=track.segments.filter(s=>s.stop>=305&&s.start<315).map(s=>{
    const times=accents.get(s.start)?.[1]??Array.from({length:s.count},(_,i)=>i+1);
    const keys=[[0,0],...times.map((p,i)=>[p,i+1])];
    keys.unshift([-times[0],-1]);
    keys.push([2*s.count-keys.at(-2)[0],s.count+1]);
    return {...s,keys};
  });
  const contact=t=>{
    const s=steps.find(k=>t>=k.start&&t<=k.stop);
    if(!s)return [0,0,0,0,0,0];
    const {jog,pace,turn,start,stop,dt,keys,lead}=s;
    const p=curve(keys,(t-start)/dt)[0],a=2*PI*p;
    const u=ss(t,start,start+.66*dt)*ss(stop-t,0,.74*dt)*clamp(.34+pace*.7+turn*.14,.4,1);
    // The last running step transfers into a single airborne gesture.
    const w=u*(1-pulse(t*30,9373,9379,9392,9404));
    const impact=cos(a-1.32),swing=-lead*cos(.5*a-.24);
    const soften=1-.28*pulse(t*30,9275,9287,9300,9325);
    const depth=w*(jog?.025+.022*impact*soften:.003+.009*impact);
    const lateral=w*swing*(jog?.014:.012);
    const wind=-lead*w*cos(.5*a-.51)*(jog?.094:.068);
    const fore=w*(jog?-.0018:.0008)*sin(a-.25);
    const tilt=(jog?.071:.030*pace)*u+(jog?.017:.008)*w*cos(a-2.03);
    return [depth,lateral,wind,fore,tilt,-lateral*1.68];
  };
  // The first stop is a bow. The gaze finds the return lane before the hips
  // rotate. The neck of the guitar is still catching up as she turns away.
  // f, chest pitch/yaw, head pitch/yaw, guitar pitch in its face plane,
  // guitar yaw relative to the player, bridge fore/aft and height (mm).
  const accents7=[
    [9190,0,0,0,0,0,0,0,0],[9213,1,-1,-1,-3,0,0,-1,0],
    [9224,2,0,-1,0,-.7,.3,-2,1],[9245,0,0,0,0,.2,0,0,0],
    [9274,0,0,0,0,0,0,0,0],[9284,-1.6,1,1,4,.9,0,1,1],
    [9290,2.4,3,-1,2,-.6,-1,6,4],[9294,4.1,2,-3,1,-2.2,-1,8,-3],
    [9300,-.6,0,2,0,.65,.5,1,-3],[9305,-1,0,1,-4,.4,0,0,0],
    [9310,0,-3,-2,-9,-.6,1,1,1],[9317,2,-5,-4,-11,-1.4,2.9,2,0],
    [9324,2,-4,-2,-3,.8,3.6,3,-1],[9330,.5,0,2,6,1.9,1.9,1,2],
    [9336,2,1,-1,5,.4,-1.8,-1,1],[9342,2,0,-2,0,-1.2,-1.2,-2,-2],
    [9353,0,-1,0,0,.3,.4,0,0],[9369,0,0,0,0,0,0,0,0],
    [9376,1.8,0,-2,0,-1.3,.7,1,3],[9382,-1.5,-2,2,-3,1.6,1,1,-5],
    [9387,.3,1,3,1,2,-.7,5,4],[9392,3.4,1,-2,1,-2.3,-1.1,7,1],
    [9397,.5,0,-3,0,-.7,-.3,3,-3],[9401,-.8,0,2,0,1.4,.3,0,-1],
    [9407,0,0,0,0,0,0,0,0]
  ];
  // Height of the hip and lift shared by both boots in the final bound.
  // F9382 is the visible apex. The soles are occluded during the landing.
  const bound=[[9372,.85,0],[9375.9,.807,0],[9377,.814,0],[9379.5,.871,.024],
    [9382.3,.906,.056],[9384,.893,.044],[9386.6,.839,.006],[9388.2,.820,0],
    [9390.2,.812,0],[9396,.777,0],[9400,.773,0],[9404,.803,0]];
  // A compact time-domain filter, sampled in seconds even during random seeks.
  // The turn and start/stop use the same path anchors as the planted feet.
  const raw=t=>{
    const {x,z,a}=path(track,t),d=transfer(track,t);
    const [depth,lat,wind,fore,tilt,bank]=contact(t);
    return [x+d.x+lat*cos(a)+fore*sin(a),z+d.z-lat*sin(a)+fore*cos(a),a,
        depth,wind,tilt,bank,...curve(accents7,t*30),...curve(bound,t*30)];
  };
  const rate=120,start=305.66,end=314.70,cache=[];
  for(let j=0;j<=Math.ceil((end-start)*rate);j++)cache.push(raw(start+j/rate));
  // Blend adjacent taps once. Cubic reconstruction between taps gives the same
  // positions and speeds at 30, 60 and 120 Hz, including fractional seeks.
  function filter(sigma){
    const m=Math.ceil(3.7*rate*sigma),w=Array.from({length:2*m+1},(_,i)=>Math.exp(-.5*((i-m)/rate/sigma)**2));
    const sum=w.reduce((x,y)=>x+y,0);
    const rows=cache.map((_,j)=>{
      const result=new Float64Array(cache[0].length);
      for(let i=0;i<w.length;i++){
        const s=cache[clamp(j+i-m,0,cache.length-1)],k=w[i]/sum;
        for(let l=0;l<s.length;l++)result[l]+=k*s[l];
      }
      return result;
    });
    return t=>{
      const p=(t-start)*rate,i=Math.floor(p),u=p-i,z=1-u;
      const a=rows[i-1],b=rows[i],c=rows[i+1],d=rows[i+2];
      return b.map((v,j)=>v+(c[j]-v)*u*u*(3-2*u)+.5*u*z*(z*(c[j]-a[j])-u*(d[j]-v)));
    };
  }
  const soft=filter(.024),route=filter(.047);
  function pose(t){
    const now=soft(t),pathFrame=route(t),chest=soft(t-.024),guitar=soft(t-.055),head=soft(t-.038);
    const phase=now[3],trail=phase-chest[3],drag=phase-guitar[3];
    const [pitch,yaw,nod,look,roll,lag,forward,up]=now.slice(7,15);
    const turn=route(t+.074)[2]-pathFrame[2];
    // Flex the neck during loading, then counter-rotate the skull to keep
    // the line of sight stable. No bone translations or scale changes.
    const flex=clamp(-3.05*(phase-head[3])-.67*(phase-chest[3]),-.058,.058);
    return {x:pathFrame[0],z:pathFrame[1],a:pathFrame[2],depth:phase,twist:chest[4],
      lean:chest[5]+pitch*rad-1.45*trail,flex,bank:chest[6],lead:.213*Math.tanh(turn/.213)+yaw*rad,
      nod:nod*rad+(head[5]-chest[5])*.86,look:look*rad,
      hip:now[15],flight:now[16],bound:pulse(t*30,9373,9377,9392,9398),
      shrug:clamp(5.5*trail,-.072,.072),
      bridge:clamp(.49*drag+up*.001,-.013,.013),forward:forward*.001,
      roll:roll*rad+.16*(guitar[4]-chest[4])-.33*drag,
      yaw:lag*rad+.33*(guitar[4]-chest[4]),pitch:.57*(guitar[5]-chest[5])};
  }
  // One transform for both wrists, every finger and the instrument. Restrict
  // that transform to the intersection of both arm workspaces before IK.
  function carry(c,r,weight){
    const b=c.byName,instrument=c.prop;
    instrument.updateWorldMatrix(true,false);
    const axis=V(0,0,1).applyQuaternion(wq(instrument));
    const pivot=V(0,.235,0).applyMatrix4(instrument.matrixWorld);
    const local=pivot.clone().applyMatrix4(c.inv);
    const rotation=Q().setFromEuler(new T.Euler(r.pitch,r.yaw,0,'YXZ'))
        .multiply(Q().setFromAxisAngle(axis,r.roll));
    const offset=V(0,r.bridge,r.forward);
    const arms=['L','R'].map((name,i)=>{
      const A=b[name+'Arm'],E=b[name+'ForeArm'],H=b[name+'Hand'],S=b[name+'Shoulder'];
      const a=wp(A),e=wp(E),h=wp(H),q=wq(H);
      const reach=Math.max(a.distanceTo(h),a.distanceTo(e)+e.distanceTo(h)-.005);
      return {A,E,H,S,h,q,reach,pole:e.sub(a),base:S.quaternion.clone(),angle:r.shrug*(i?-1:1)};
    });
    function candidate(w){
      const q=Q().slerp(rotation,w),d=offset.clone().multiplyScalar(w);
      for(const arm of arms){
        arm.S.quaternion.copy(arm.base);
        rotate(arm.S,Q().setFromAxisAngle(V(0,0,1),w*arm.angle));
        arm.goal=arm.h.clone().sub(pivot).applyQuaternion(q).add(pivot).add(d);
        if(wp(arm.A).distanceTo(arm.goal)>arm.reach+.000001)return false;
      }
      return {q,d};
    }
    let action=candidate(weight);
    if(!action){
      let lo=0,hi=weight;
      for(let k=0;k<12;k++){const mid=(lo+hi)/2;if(candidate(mid))lo=mid;else hi=mid}
      action=candidate(lo);
    }
    const {q,d}=action;
    instrument.position.sub(local).applyQuaternion(q).add(local).add(d);
    instrument.quaternion.premultiply(q);
    for(const {A,E,H,goal,pole,q:ori} of arms)solve(A,E,H,goal,pole,q.clone().multiply(ori));
  }
  return {pose,carry,weight};
};

// 7th, bars 234–250. Shots 124–130 determine the direction of travel,
// the crossings and the bows. The feet and paths behind cuts are inferred.
// Stage +X is audience right. The rear riser starts at Z=-1.95.
