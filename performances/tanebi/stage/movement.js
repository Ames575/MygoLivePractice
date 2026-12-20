// The side shot shows a pause, two short pivots and a settling step.
// Footfalls outside that shot are inferred. All times are source seconds.
createTurnSteps=(T,c)=>{
 const b=c.byName,V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion();
 const wp=o=>o.getWorldPosition(V()),wq=o=>o.getWorldQuaternion(Q());
 const ss=T.MathUtils.smoothstep,up=V(0,1,0),yaw=a=>Q().setFromAxisAngle(up,a);
 const steps=[
  ['R',97.34,97.82,.131,.115,.89],['L',97.85,98.36,.302,-.081,1.23],
  ['R',99.05,99.54,.392,-.192,2.22],['L',99.66,100.08,.152,-.343,2.97],
  ['R',100.13,100.51,.245,-.518,3.19],['L',100.56,100.96,-.092,-.514,3.14],
  ['R',101.22,101.66,.126,-.541,3.02],
  ['L',106.09,106.62,-.047,-.649,2.45],['R',106.71,107.18,.215,-.381,1.54],
  ['L',107.27,107.78,.32,-.208,1.18],['R',107.86,108.42,.014,-.153,.44],
  ['L',108.56,109.14,.11,.013,0],['R',109.32,109.89,-.11,.013,0]
 ];
 const rotate=(o,q)=>{const p=wq(o.parent);o.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p))};
 return t=>{
   if(t<=97.21||t>=110.31)return;
   const blend=ss(t,97.21,97.34)-ss(t,109.89,110.31);
   const foot={},weights={L:0,R:0};
   for(const s of ['R','L']){
     const sign=s==='R'?-1:1;
     const joint=b[s+'Foot'],start=wp(joint);
     let x=start.x,z=start.z,a=0,h=0;
     for(const [side,begin,end,X,Z,A] of steps){
       if(s!==side||t<=begin)continue;
       const u=ss(t,begin,end),air=Math.sin(Math.PI*u);
       const returning=begin>=108.56;
       x+=((returning?start.x:X)-x)*u;z+=((returning?start.z:Z)-z)*u;a+=(A-a)*ss(t,begin,end-.034);
       h=air*.049;weights[s]=Math.sin(Math.PI*ss(t,begin-.118,end+.045));
     }
     foot[s]={joint,angle:a,sign,p:start.clone().lerp(V(x,s==='R'?.0838:.0831,z),blend).add(V(0,h,0)),q:yaw(a).multiply(wq(joint))};
   }
   const angle=(foot.R.angle+foot.L.angle)*.5;
   const middle=foot.R.p.clone().lerp(foot.L.p,.5);
   middle.lerp(foot.L.p,.24*weights.R).lerp(foot.R.p,.24*weights.L);
   middle.y=0;
   const rest=wp(b.LFoot).lerp(wp(b.RFoot),.5);rest.y=0;
   const launched=ss(t,97.34,97.82)-ss(t,109.32,109.89);
   middle.sub(rest.lerp(V(0,0,.013).applyQuaternion(yaw(angle)),launched));
   // Solve in the pre-turn frame, then apply the single common transform.
   const inv=yaw(-angle);
   let drop=.012*blend+.013*(weights.L+weights.R);
   for(const s of ['R','L']){
     const f=foot[s],a=b[s+'UpLeg'],k=b[s+'Leg'],p=wp(a),e=wp(k),l=wp(f.joint);
     const reach=e.distanceTo(p)+l.distanceTo(e)-.0002;
     f.p.sub(middle).applyQuaternion(inv);
     const horizontal=(f.p.x-p.x)**2+(f.p.z-p.z)**2;
     drop=Math.max(drop,p.y-f.p.y-Math.sqrt(Math.max(.01,reach*reach-horizontal)));
   }
   for(const s of ['R','L']){
     const f=foot[s],a=b[s+'UpLeg'],k=b[s+'Leg'],p=wp(a),e=wp(k),l=wp(f.joint);
     const upper=p.distanceTo(e),lower=e.distanceTo(l);
     const axis=f.p.add(V(0,drop,0)).sub(p),d=axis.length();axis.normalize();
     const along=(upper*upper-lower*lower+d*d)/(2*d);
     const pole=e.clone().sub(p).projectOnPlane(l.sub(p).normalize()).normalize()
       .lerp(V(.16*f.sign,0,1).applyQuaternion(yaw((f.angle-angle)*.58)),blend)
       .projectOnPlane(axis).normalize();
     const knee=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
     rotate(a,Q().setFromUnitVectors(e.sub(p).normalize(),knee.normalize()));
     rotate(k,Q().setFromUnitVectors(wp(f.joint).sub(wp(k)).normalize(),axis.multiplyScalar(d).add(p).sub(wp(k)).normalize()));
     f.joint.quaternion.copy(wq(k).invert().multiply(inv).multiply(f.q));
   }
   c.group.position.add(middle);c.group.position.y-=drop;c.group.rotation.y=angle;
 };
};

// 7th, Tomori's side-stage turn. Feet are visible around 98.4–101.4 s.
// The return behind the drum cut is inferred. All clocks are source seconds.
createTurnFlow=(T,c)=>{
 const b=c.byName,V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion();
 const wp=o=>o.getWorldPosition(V()),wq=o=>o.getWorldQuaternion(Q());
 const {smoothstep:ss,clamp,lerp}=T.MathUtils,{sin,cos,PI}=Math,up=V(0,1,0),yaw=a=>Q().setFromAxisAngle(up,a);
 // Side, heel lift, contact, ankle X/Z, heading, clearance, outside arc.
 // Keep the two shoes on separate lanes on the two quarter turns.
 const steps=[
  ['R',97.34,97.82,-.011,.159,.87,.056,.028],['L',97.85,98.36,.296,-.117,1.47,.062,.027],
  ['R',99.05,99.54,.396,.032,1.86,.065,.044],['L',99.66,100.08,.154,-.293,2.97,.059,.019],
  ['R',100.13,100.51,.318,-.463,3.19,.067,.029],['L',100.56,100.96,-.092,-.514,3.14,.063,.021],
  ['R',101.22,101.66,.126,-.541,3.02,.048,.013],
  ['L',106.09,106.62,-.047,-.649,2.45,.046,.022],['R',106.71,107.18,.171,-.269,1.54,.062,.026],
  ['L',107.27,107.78,.35,-.347,1.18,.064,.066],['R',107.86,108.42,-.055,-.146,.234,.053,.038],
  ['L',108.56,109.14,.1002,-.0255,0,.053,.034],['R',109.32,109.89,-.1183,-.0189,0,.047,.014]
 ];
 // Centre line and yaw are keyed through contacts, not recomputed from
 // whichever foot last crossed a phase boundary. Preserve the two holds.
 const path=[
  [97.21,0,0,0],[97.46,.036,-.014,.14],[97.87,.083,.057,.64],[98.03,.111,.073,.87],
  [98.47,.200,.012,1.06],[98.82,.204,.010,1.06],[99.05,.232,-.017,1.22],
  [99.42,.314,-.047,1.71],[99.66,.339,-.021,2.08],[99.83,.323,-.070,2.40],
  [100.11,.215,-.198,2.74],[100.51,.192,-.38,3.03],[100.72,.197,-.432,3.146],
  [101.03,.073,-.488,3.16],[101.28,.012,-.505,3.11],[101.73,.0162,-.5145,3.08],
  [105.96,.0162,-.5145,3.08],[106.36,.055,-.544,2.89],[106.68,.031,-.568,2.58],
  [106.89,.023,-.555,2.28],[107.18,.078,-.484,1.93],[107.48,.18,-.377,1.50],
  [107.83,.256,-.297,1.20],[108.19,.223,-.231,.881],[108.46,.151,-.178,.638],
  [108.87,.105,-.127,.345],[109.31,.054,-.067,.165],[109.55,.037,-.045,.067],
  [109.92,.004,-.007,.005],[110.31,0,0,0]
 ];
 function footAt(side,t){
   const sign=side==='R'?-1:1;
   let x=sign<0?-.1183:.1002,z=sign<0?-.0189:-.0255,a=0;
   for(const [id,start,end,X,Z,A,clearance,arc] of steps){
     if(side!==id)continue;
     if(t<=start)break;
     if(t>=end){x=X;z=Z;a=A;continue}
     const phase=(t-start)/(end-start),u=ss(phase,0,1),w=sin(PI*phase)**2;
     a=lerp(a,A,ss(phase,0,.95));
     x=lerp(x,X,u)+sign*arc*w*cos(a);
     z=lerp(z,Z,u)-sign*arc*w*sin(a);
     const roll=cos(PI*phase);
     return {x,z,a,h:w*(clearance+.015*roll),pitch:.35*w*roll};
   }
   return {x,z,a,h:0,pitch:0};
 }
 // Broad load shifts and a small anticipatory knee bend on the long
 // diagonals. Smooth the reach envelope before the actual two-bone IK.
 const hz=120,origin=96.53,rows=[];
 const gate=t=>ss(t,97.21,97.54)-ss(t,109.86,110.31);
 for(let j=0;j<1740;j++){
   const t=origin+j/hz;
   let i=1;
   while(i<path.length-1&&t>path[i][0])i++;
   const l=path[i-1],r=path[i],u=clamp((t-l[0])/(r[0]-l[0]),0,1);
   const x=lerp(l[1],r[1],u),z=lerp(l[2],r[2],u),a=lerp(l[3],r[3],u);
   let lateral=0,load=0;
   for(const [id,start,end] of steps){
     const s=(t-start+.12)/(end-start+.24);
     if(s<=0||s>=1)continue;
     const w=sin(PI*s)**2;
     lateral+=w*(id==='L'?-1:1);
     load+=.014*w*cos(2*PI*s);
   }
   let drop=.019+load;
   for(const id of ['R','L']){
     const sign=id==='L'?1:-1,f=footAt(id,t);
     const dx=f.x-x-sign*.074*cos(a)+.003*sin(a),dz=f.z-z+sign*.074*sin(a)+.003*cos(a);
     const need=.7695-f.h-Math.sqrt(Math.max(.1,.761**2-dx*dx-dz*dz));
     drop=Math.max(drop,need);
   }
   // Long crossing steps load the supporting knee before the next
   // boot lifts. Round the approach instead of locking the knee at reach.
   drop+=.012*Math.exp(-(((t-100.13)/.135)**2))+.006*Math.exp(-(((t-107.27)/.16)**2));
   rows.push([x,z,a,drop,lateral]);
 }
 function smooth(t,col,width){
   let value=0,total=0;
   const p=(t-origin)*hz,span=width*hz,mid=Math.round(p),k=Math.ceil(span*4.5);
   for(let j=mid-k;j<=mid+k;j++){
     const w=Math.exp(-.5*((j-p)/span)**2);
     value+=w*rows[j][col];total+=w;
   }
   return value/total;
 }
 const rotate=(o,q)=>{
   const p=wq(o.parent);
   o.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p));
 };
 return t=>{
   if(t<=97.21||t>=110.31)return;
   const blend=gate(t),angle=blend*smooth(t,2,.133),inv=yaw(-angle);
   const middle=V(smooth(t,0,.094),0,smooth(t,1,.094)).multiplyScalar(blend);
   const feet=[];
   let drop=smooth(t,3,.080)*blend;
   for(const side of ['R','L']){
     const f=footAt(side,t),sign=side==='L'?1:-1;
     const joint=b[side+'Foot'],a=b[side+'UpLeg'],k=b[side+'Leg'];
     const p=wp(a),e=wp(k),l=wp(joint),u=e.distanceTo(p),v=l.distanceTo(e);
     const target=l.clone().lerp(V(f.x,(sign<0?.0842:.0838)+f.h,f.z),blend).sub(middle).applyQuaternion(inv);
     const q=yaw(f.a*blend).multiply(Q().setFromAxisAngle(V(1,0,0),f.pitch*blend)).multiply(wq(joint));
     const horizontal=(target.x-p.x)**2+(target.z-p.z)**2;
     const limit=p.y-target.y-Math.sqrt(Math.max(.01,(u+v-.0002)**2-horizontal));
     const band=.009*blend;
     drop=Math.max(drop,limit)+(Math.abs(drop-limit)<band?(band-Math.abs(drop-limit))**2/(4*band):0);
     feet.push({sign,joint,a,k,p,e,l,u,v,target,q,heading:f.a*blend});
   }
   for(const {sign,joint,a,k,p,e,l,u,v,target,q,heading} of feet){
     const axis=target.add(V(0,drop,0)).sub(p),d=axis.length();axis.normalize();
     const along=(u*u-v*v+d*d)/(2*d);
     const pole=e.clone().sub(p).projectOnPlane(l.sub(p).normalize()).normalize()
       .lerp(V(.16*sign,0,1).applyQuaternion(yaw((heading-angle)*.58)),blend)
       .projectOnPlane(axis).normalize();
     const knee=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-along*along)));
     rotate(a,Q().setFromUnitVectors(e.sub(p).normalize(),knee.normalize()));
     rotate(k,Q().setFromUnitVectors(wp(joint).sub(wp(k)).normalize(),axis.multiplyScalar(d).add(p).sub(wp(k)).normalize()));
     joint.quaternion.copy(wq(k).invert().multiply(inv).multiply(q));
   }
   // The singer already looks into the first pivot. Let the chest catch up
   // before the hips on the return, while the held microphone and both hands
   // share the torso transform. Keep the existing head/lip offsets intact.
   const lead=(smooth(t+.08,2,.133)-smooth(t,2,.133))*blend;
   const sway=smooth(t-.036,4,.068)*blend;
   const q=Q().setFromEuler(new T.Euler(.026*Math.abs(lead)+.012*sway,
     .36*lead+.031*sway,-.036*sway,'YXZ'));
   const pivot=wp(b.Spine).applyMatrix4(c.inv);
   c.prop.position.sub(pivot).applyQuaternion(q).add(pivot);
   c.prop.quaternion.premultiply(q);rotate(b.Spine,q);
   c.group.position.add(middle);c.group.position.y-=drop;c.group.rotation.y=angle;
 };
};

// All poses are reproducible at an arbitrary source timestamp. No integration
// across render calls. Side +1 means the performer's anatomical left.
makeStageWalks=function(T,tracks,{path,transfer,curve,ss,lerp,clamp,V}){
  const {PI,cos,sin,exp}=Math,rad=PI/180;
  const start=293.8,rate=90,n=Math.ceil((316.62-start)*rate);
  const gauss=(x,m,s)=>exp(-.5*((x-m)/s)**2);
  const windowed=(x,a,b,c,d)=>ss(x,a,b)-ss(x,c,d);
  // Transfer weight across support changes without restarting the torso
  // clock between two step groups. A raised boot contributes to the next
  // support; the previous one still contributes as its heel peels off.
  function build(track,id){
    const gain=id==='Tomori'?.92:id==='Soyo'?.78:1;
    const taps=track.steps.map(q=>{
      const duration=q.end-q.begin;
      return [q.end,duration,q.side,gain*clamp(.46+q.lift*7,.58,1.14)];
    });
    const src=Array.from({length:n},(_,index)=>{
      const t=start+index/rate,{x,z,a}=path(track,t),fix=transfer(track,t);
      let depth=0,side=0,yaw=0,lean=0,forward=0,bank=0;
      for(const [end,dt,sign,g] of taps){
        const k=(t-end)/dt;
        if(k < -2.3 || k>2.3)continue;
        depth+=g*(.014*gauss(k,.115,.207)-.009*gauss(k,-.39,.232));
        side+=sign*g*.019*gauss(k,.25,.36);
        yaw+=sign*g*.106*gauss(k,.20,.369);
        bank-=sign*g*.034*gauss(k,.30,.327);
        forward+=g*.002*(gauss(k,-.24,.19)-gauss(k,.13,.19));
        lean+=g*(.012*gauss(k,.18,.29)+.009*gauss(k,-.2,.42));
      }
      // Smooth the path separately from the stance constraint. Carry some
      // horizontal speed through adjacent segments even as the heading changes.
      const mx=x+fix.x*.76+side*cos(a)+forward*sin(a);
      const mz=z+fix.z*.76-side*sin(a)+forward*cos(a);
      return [mx,mz,a,depth,yaw,lean,bank];
    });
    const windows=[.072,.072,.064,.036,.047,.048,.048].map(std=>{
      const h=Math.ceil(std*3.55*rate);
      const taps=Array.from({length:2*h+1},(_,i)=>gauss((i-h)/rate,0,std));
      const sum=taps.reduce((u,v)=>u+v);
      return taps.map(v=>v/sum);
    });
    const samples=src.map((p,j)=>p.map((_,q)=>{
      const ws=windows[q],h=ws.length>>1;
      let v=0;
      for(let i=0;i<ws.length;i++)v+=ws[i]*src[clamp(j+i-h,0,n-1)][q];
      return v;
    }));
    return t=>{
      const p=(t-start)*rate,k=clamp(Math.floor(p),1,n-3),u=clamp(p-k,0,1);
      return samples[k].map((b,i)=>{
        const a=samples[k-1][i],c=samples[k+1][i],d=samples[k+2][i];
        return b+(c-b)*u*u*(3-2*u)+.5*u*(1-u)*((1-u)*(c-a)-u*(d-b));
      });
    };
  }
  const at=Object.fromEntries(Object.entries(tracks).map(([id,t])=>[id,build(t,id)]));
  // f, chest pitch/yaw, gaze pitch/yaw, instrument roll, heel of palm lead mm.
  // Walk and turn cues are aligned with shots 124–130. Feet hidden by the
  // audience, and the entire optional fifth part, are choreography.
  const cues={
    Tomori:[[8827,0,0,0,0,0,0],[8843,1,4,-1,4,0,0],[8870,1,-2,-2,-3,0,0],
      [8928,-1,0,0,3,0,0],[8957,0,-1,2,-3,0,0],[8993,0,-2,0,0,0,0],
      [9058,1,2,0,2,0,0],[9110,0,0,0,0,0,0],[9182,0,0,0,2,0,0],
      [9196,2,3,-2,5,0,0],[9206,1,4,-2,4,0,0],[9217,-1,-2,1,-5,0,0],
      [9227,1,0,1,1,0,0],[9260,0,1,0,-2,0,0],[9294,1,-1,0,-1,0,0],
      [9335,0,3,-2,4,0,0],[9350,-1,0,0,0,0,0],[9374,-1,-2,2,-2,0,0],
      [9386,2,1,-1,3,0,0],[9400,0,0,0,0,0,0]],
    Anon:[[8827,0,0,0,0,0,0],[8847,2,-1,-1,-3,1,-2],[8883,1,3,-1,2,-.8,2],
      [8924,0,0,1,-1,.3,1],[8968,1,1,0,3,0,0],[8993,0,0,0,0,0,0],
      [9032,-1,2,1,6,.6,0],[9049,2,4,-1,6,-1,-2],[9063,-1,0,1,-4,1,3],
      [9089,1,-1,0,-3,-1,0],[9115,0,0,0,0,0,0],[9162,1,4,0,6,1.1,-2],
      [9185,2,1,-1,1,-.6,1],[9269,-1,2,1,3,1,0],[9285,2,0,-1,1,-1,4],
      [9296,-1,0,1,0,.8,2],[9308,0,0,0,0,0,0],[9325,0,-2,-2,-3,-1,0],
      [9348,1,0,1,0,.7,1],[9366,0,3,-2,4,-.4,1],[9381,1,2,-1,0,.9,-2],
      [9396,0,0,0,0,0,0],[9439,0,-3,-1,-2,.6,1],[9467,0,0,0,0,0,0]],
    Raana:[[8827,0,0,0,0,0,0],[8867,1,1,-2,2,.6,0],[8911,0,-3,0,-4,-1,2],
      [8962,0,0,0,0,0,0],[9016,1,-3,-2,-5,-1,1],[9057,-1,2,1,3,.7,0],
      [9130,0,-4,-2,-7,0,0],[9150,1,-2,0,2,1,1],[9193,0,0,0,0,0,0],
      [9410,0,1,-1,2,0,0],[9440,1,2,0,2,.4,0],[9486,0,0,0,0,0,0]],
    Soyo:[[8830,0,0,0,0,0,0],[8860,2,-4,1,-5,.8,1],[8904,0,4,-1,5,-.5,0],
      [8965,1,0,1,0,.2,1],[9019,0,3,0,5,-.6,0],[9070,1,0,0,-3,1,-1],
      [9157,1,2,0,4,-.7,0],[9240,0,3,-2,6,1,0],[9310,3,1,3,3,0,2],
      [9378,-1,-3,0,-2,.7,0],[9398,4,2,1,4,-1.5,4],[9436,0,0,0,0,0,0]]
  };
  function pose(id,t){
    const sample=at[id],p=sample(t),chest=sample(t-.029),hand=sample(t-.068),later=sample(t+.087);
    const lead=.221*Math.tanh((later[2]-p[2])/.221);
    const [pitch,yaw,nod,look,roll,advance]=curve(cues[id],t*30);
    const trail=p[3]-chest[3],drag=p[3]-hand[3];
    return {x:p[0],z:p[1],a:p[2],depth:p[3],twist:chest[4],lean:chest[5]+pitch*rad-1.15*trail,
      bank:chest[6],lead:lead+yaw*rad,nod:nod*rad,look:look*rad,flex:-3.3*trail,
      shrug:clamp(5.2*trail,-.065,.065),roll:roll*rad+.22*(hand[4]-chest[4])-.27*drag,
      bridge:clamp(.52*drag,-.011,.011),forward:.001*advance,
      yaw:clamp(.29*(hand[4]-chest[4])-.21*lead,-.052,.052),pitch:.60*(hand[5]-chest[5]),
      hip:0,flight:0,bound:0};
  }
  // Shoe-off and landing frames, takeoff hip height, compression, lead foot.
  // Raana's rise is visible; neither sole is readable under the water table.
  // The other jumps are artistic additions timed to the music, not tracking.
  const jumps={Tomori:[8938.5,8946.15,.864,.065,1],Anon:[9015.85,9023.1,.851,.064,-1],
    Raana:[9377.9,9386.5,.844,.051,-1],Soyo:[9106.7,9113.9,.865,.053,1]};
  function jump(id,t){
    const [a,b,h,load,side]=jumps[id],f=t*30;
    if(f<=a-12||f>=b+14)return null;
    const u=clamp((f-a)/(b-a),0,1),T=(b-a)/30;
    const v=9.81*T/2;
    const hermite=(p,q,va,vb,k,d)=>p+(q-p)*k*k*(3-2*k)+k*(1-k)*d*((1-k)*va-k*vb);
    const pre=windowed(f,a-12,a-5,a-5,a);
    const hit=windowed(f,b,b+4.5,b+4.5,b+14);
    const air=sin(PI*u)**2;
    const target=f<a?hermite(h-load,h,0,v,clamp((f-a+5)/5,0,1),5/30):
      f>b?hermite(h,h-load*.94,-v,0,clamp((f-b)/4.5,0,1),4.5/30):h+.5*9.81*T*T*u*(1-u);
    const push=windowed(f,a-3.3,a+.4,b-.6,b+2.9);
    return {air,pre,hit,push,side,target,weight:windowed(f,a-12,a-5,b+4.5,b+14),
      lift:.49*9.81*T*T*.25*air,load:pre+.92*hit,launch:windowed(f,a-3,a+.8,a+1.3,a+4)};
  }
  return {pose,jump};
};

// 7th, bars 234–250. Shots 124–130 determine the direction of travel,
// the crossings and the bows. The feet and paths behind cuts are inferred.
// Stage +X is audience right. The rear riser starts at Z=-1.95.
createCastOutro=function(T,cast) {
  const V=(...a)=>new T.Vector3(...a), Q=()=>new T.Quaternion();
  const wp=o=>o.getWorldPosition(V()),wq=o=>o.getWorldQuaternion(Q());
  const {sin,cos,PI}=Math,{smoothstep:ss,clamp,lerp}=T.MathUtils;
  const up=V(0,1,0),yaw=a=>Q().setFromAxisAngle(up,a);
  const rotate=(o,q)=>{
    const p=wq(o.parent);
    o.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p));
  };
  // Each cue gives the time to lift off, settle, number of steps, final
  // centre, heading and the leading foot (+1 left, -1 right).
  const paths={
    // Optional five-person arrangement only. Keep the bass on the riser.
    Soyo:[
      [294.62,296.5,4,-2.70,-3.04,-.59,-1],
      [296.54,298.09,3,-2.75,-2.65,.12,-1],
      [299.78,301.27,3,-2.38,-2.74,.62,1],
      [301.33,302.77,3,-2.14,-3.05,.29,-1],
      [304.37,306.22,4,-2.45,-3.31,-.55,-1],
      [306.26,308.03,4,-2.72,-2.81,.25,-1],
      [309.57,311.8,5,-2.35,-2.62,.85,-1],
      [311.83,312.58,2,-2.13,-2.66,1.05,1],
      [314.22,316.18,4,-2.2,-3.4,.08,1]
    ],
    Anon:[
      [294.36,295.18,2,-3.85,-.19,-.46,-1],
      [295.2,296.48,4,-4.85,-.16,-1.07,-1],
      [296.48,297.89,3,-4.92,.81,-.39,-1],
      [298.11,299.64,3,-4.90,1.25,-.26,-1],
      [300.84,301.61,2,-4.85,1.51,.87,1],
      [301.68,303.82,6,-3.22,1.03,1.54,1],
      [304.11,305.68,3,-2.31,.87,.92,1],
      [305.77,306.42,2,-2.31,.87,2.27,-1],
      [306.47,309.54,8,-1.64,-1.04,2.10,-1],
      [310.80,9371/30,3,-1.39,-.029,1.82,-1],
      [9371/30,9388/30,1,-1.235,.19,2.47,1],
      [9442/30,316.22,3,-.75,-.26,2.35,-1]
    ],
    Raana:[
      [294.45,295.37,2,4.03,-.06,.72,1],
      [295.4,296.11,2,4.26,.53,.63,1],
      [296.23,298.29,4,4.92,1.34,.75,1],
      [299.24,300.35,2,4.89,1.61,-.28,-1],
      [300.53,302.39,3,4.57,1.29,-.74,-1],
      [302.52,303.35,2,4.48,1.47,-.21,1],
      [304.08,305.23,3,4.18,.99,-2.64,-1],
      // Take the upstage lane behind Tomori, then reverse after the unison bow.
      [305.29,307.39,6,3.66,-.85,-1.72,-1],
      [307.39,309.72,8,-.68,-1.21,-1.65,-1],
      [309.73,310.1,1,-.77,-1.16,-1.06,1],
      // 7th frames 9338–9347: the lead shoe takes the load as the rear
      // heel peels away. R/L labels are provisional under the crossover.
      [9312/30,9339/30,4,-.56,-1.23,-4.57,-1],
      [9339/30,9391/30,6,2.55,-1.33,-4.66,-1],
      // No walk through the dip at 9393–9401. Resume after recovery.
      [9407/30,314.61,2,3.17,-1.34,-3.95,1],
      [314.7,316.1,3,3.55,-1.48,-3.03,-1]
    ],
    Tomori:[
      [294.36,295.57,3,.4,.36,.58,1],
      [295.81,297.68,4,.67,.89,.21,1],
      [298.72,300.81,3,.31,.85,-.34,-1],
      [302.07,304.11,3,.07,.48,-.08,-1],
      [306.50,307.61,3,.34,.29,2.75,1],
      [307.67,309.54,4,.7,-.33,2.78,-1],
      [310.93,311.89,2,.485,-.095,2.46,1],
      [9369/30,9386/30,1,.585,-.235,2.7,-1]
    ]
  };
  const {curve,poses}=codaKeys,rad=PI/180;
  // phase, forward travel, shoe height, ankle pitch. The heel rises early,
  // the knee passes, then the toe lifts to expose the heel at contact.
  const swingKeys={
    // Peel off the toe. Keep the heel behind the knee on recovery,
    // then draw the boot back a fraction before planting under the hip.
    run:[[0,0,0,0],[.13,0,.135,.37],[.26,.047,.78,.80],[.36,.145,1,.90],
        [.50,.40,.85,.66],[.64,.717,.58,.30],[.8,.95,.275,.055],
        [.923,1.009,.068,-.047],[1,1,0,0]],
    launch:[[0,0,0,0],[.18,0,.29,.53],[.40,.092,.814,.93],[.54,.247,.744,.82],
        [.73,.65,.413,.43],[.891,.943,.146,.075],[1,1,0,0]],
    // A different recovery for the loaded foot. Slow the reach of the
    // last airborne stride so the knee can stay bent through the apex.
    push:[[0,0,0,0],[.115,0,.24,.38],[.199,.014,.525,.68],[.265,.070,.73,.79],[.36,.145,.783,.78],
         [.5,.40,.85,.65],[.64,.717,.58,.30],[.8,.95,.275,.055],[.923,1.009,.068,-.047],[1,1,0,0]],
    rise:[[0,0,0,0],[.12,0,.135,.37],[.23,.047,.78,.80],[.32,.145,1,.90],
         [.48,.40,.9,.66],[.64,.69,.64,.30],[.75,.81,.52,.136],[.84,.938,.37,.06],
         [.93,.988,.093,-.022],[1,1,0,0]],
    pivot:[[0,0,0,0],[.14,.018,.218,.149],[.3,.127,.797,.34],[.43,.322,1,.303],
           [.62,.708,.788,.048],[.78,.913,.365,-.118],[.906,.987,.084,-.052],[1,1,0,0]],
    walk:[[0,0,0,0],[.12,.014,.174,.119],[.30,.127,.798,.34],[.43,.322,1,.303],
          [.62,.708,.818,.048],[.79,.923,.424,-.172],[.92,.995,.177,-.144],[1,1,0,0]]
  };
  // Individually timed passing contacts for the two runs and the turn.
  const accents=new Map([
    [307.39, [[.90,1.04,1.06,.92,1.07,1,.98,.86],[.89,1.98,2.95,3.98,5.09,6.1,7.04,8]]],
    [9339/30,[[1,.94,1.05,.92,.86,.74],[1.18,2.14,3.1,4.08,5.38,6]]],
    [306.5,[[.82,.97,.77],[.94,1.83,3]]],
    [310.8,[[.83,1,.94],[.83,1.88,3]]]
  ]);
  // Keep the route independent of foot swing. Ease into/out of each
  // move over part of a step, then carry velocity across every footfall.
  const ease=(u,r=.19)=>u<r?.5*u*u/(r*(1-r)):u>1-r?1-.5*(1-u)**2/(r*(1-r)):(u-r*.5)/(1-r);
  const tracks={};
  function path(track,t){
    let {x,z}=track.origin,a=0;
    for(const {start,stop,X,Z,A,ramp} of track.segments){
      if(t<=start)break;
      if(t>=stop){x=X;z=Z;a=A;continue}
      const u=(t-start)/(stop-start),k=ease(u,ramp);
      const arc=start===9312/30?.085*sin(PI*u)**2:0;
      return {x:lerp(x,X,k),z:lerp(z,Z,k)-arc,a:lerp(a,A,ss(u,0,1))+(start===301.68?.29:start===306.47?.34:0)*sin(PI*u)**2};
    }
    return {x,z,a};
  }
  for(const [id,cues] of Object.entries(paths)){
    const track=tracks[id]={id,origin:cast[id].mark,segments:[],steps:[]};
    let {x,z}=track.origin,a=0;
    for(const [start,stop,count,X,Z,A,lead] of cues){
      const dt=(stop-start)/count,pace=Math.hypot(X-x,Z-z)/(stop-start);
      const jog=pace>1.4,turn=Math.abs(A-a)/(stop-start);
      if(stop<=start||stop-start>5||count<1)throw Error("Invalid step duration for "+id);
      track.segments.push({start,stop,X,Z,A,dt,count,lead,pace,jog,turn,ramp:jog?.09:.16});
      x=X;z=Z;a=A;
    }
    const last={};
    for(const s of track.segments){
      const {start,dt,count,pace,lead,jog,turn}=s;
      const runBack=id==='Raana'&&start===9339/30;
      for(let i=0;i<count;i++){
        const accent=accents.get(start);
        // Keep the lead from the reference around the final cross and
        // change feet on close successive walks in the obscured wide shot.
        const moving=track.steps.at(-1),canJoin=start<306&&id!=='Raana';
        const next=canJoin&&moving&&start-moving.end<.38?-moving.side:lead;
        const side=canJoin?(i?-moving.side:next):(i%2?-lead:lead),end=start+(accent?accent[1][i]:i+1)*dt;
        const rise=runBack&&i===4,push=runBack&&i===1;
        const span=rise?1.805:jog?1.565:.96;
        // The first accelerating boot starts peeling as the last walking
        // foot comes down. Give its ankle room to unfold before the crossing.
        const peel=id==='Raana'&&start===307.39&&i===0?.076:0;
        const begin=Math.max(start-peel,end-span*dt,(last[side]?.end??0)+.045,runBack&&i===1?9344.00/30:0);
        const legacy=id==='Raana'&&start>=305.29&&start<314.7;
        const to=path(track,Math.min(s.stop,end+dt*(jog?.235:legacy?.58:.46)));
        // Place the shoes along the crossing lane even while the chest
        // finishes turning towards the other player.
        if(jog)to.a=s.A;
        const width=side*(jog?.085:.103);
        let x=to.x+width*cos(to.a),z=to.z-width*sin(to.a);
        const other=last[-side];
        if(other){
          // Keep the two shoes apart on lateral steps and on the reverse.
          const a=(other.heading+to.a)*.5,dx=side*cos(a),dz=-side*sin(a);
          const adjust=Math.max(0,.148-dx*(x-other.x)-dz*(z-other.z));
          x+=adjust*dx;z+=adjust*dz;
          const spread=Math.hypot(x-other.x,z-other.z),cap=jog?.805:.677;
          if(spread>cap){
            x=lerp(other.x,x,cap/spread);z=lerp(other.z,z,cap/spread);
          }
        }
        // Shot 130. One stationary shoe at a time, including the bow.
        // The passing boot is nearer the camera. Lock the ankle in world
        // space until the next launch instead of following the pan in X.
        const launch=runBack&&i===0;
        let lift=launch?.17:jog?.225:clamp(.029+.042*pace+.012*turn,.033,.099);
        // Shorten the two diagonal reaches where a straight knee would
        // otherwise pull the pelvis down before the other foot takes over.
        if(id==='Anon'&&start===296.48){
          [x,z]=[[-5.055,.174],[-4.81,.547],[-5.055,.819]][i];
        }
        if(id==='Raana'&&start===305.29&&i===1){x=3.81;z=.267}
        if(id==='Raana'&&start===305.29&&i===3){x=3.615;z=-.328}
        // Give the inside shoe room when its toe still points across
        // the next shoe's path. Do not rotate a planted boot in place.
        if(id==='Anon'&&start===305.77&&i===0){x=-2.27;z=1.027;to.a=1.79}
        if(id==='Tomori'&&start===306.5&&i===1){x=.417;z=.485;to.a=2.06}
        if(id==='Anon'&&start===310.80&&i===0)x=-1.441;
        if(id==='Anon'&&start===310.80&&i===1){x=-1.637;z=-.343}
        if(id==='Anon'&&start===310.80&&i===2){x=-1.059;z=.036}
        if(id==='Anon'&&start===9371/30){x=-1.441;z=.353;lift=.118}
        if(id==='Tomori'&&start===310.93){
          x=i===0?.417:.621;z=i===0?-.078:-.166;
        }
        if(id==='Tomori'&&start===9369/30){x=.835;z=-.296;lift=.134}
        if(id==='Raana'&&start===305.29&&i===5){x=3.55;z=-.59}
        // Open the planted toe in the direction of the next pivot, so
        // neither knee has to dive across the other boot at the half-turn.
        if(start===9312/30&&i===0){x=-.55;z=-1.335;to.a=-2.52}
        if(start===9312/30&&i===1){x=-.835;z=-1.385;to.a=-3.20}
        if(start===9312/30&&i===2){x=-.79;z=-1.17;to.a=-4.32}
        if(start===9312/30&&i===3){x=-.40;z=-1.285}
        // The dark boot on screen right lifts first. Side assignment
        // inferred from the back view. Preserve both final bow contacts.
        if(launch){x=.09;z=-1.187}
        if(runBack&&i===4){x=2.554451;z=-1.2451166}
        if(runBack&&i===5){x=2.4029387;z=-1.4102978}
        if(accent)lift*=accent[0][i];
        const step={begin,end,side,x,z,heading:to.a,jog,lift,launch,
          arc:id==='Anon'&&start===296.48&&i===0?.090:.013,
          swing:launch?swingKeys.launch:push?swingKeys.push:rise?swingKeys.rise:jog?swingKeys.run:swingKeys.walk};
        track.steps.push(step);last[side]=step;
      }
    }
  }
  // Analytic two-link IK, in the original (pre-travel) stage frame.
  function solve(upper,lower,tip,target,pole,q){
    const a=wp(upper),e=wp(lower),p=wp(tip),axis=target.sub(a);
    const u=e.distanceTo(a),v=e.distanceTo(p);
    const d=clamp(axis.length(),Math.abs(u-v)+.001,u+v-.0001);
    axis.normalize();
    const l=(u*u-v*v+d*d)/(2*d);
    const knee=pole.projectOnPlane(axis).normalize().multiplyScalar(Math.sqrt(Math.max(0,u*u-l*l))).addScaledVector(axis,l);
    rotate(upper,Q().setFromUnitVectors(e.sub(a).normalize(),knee.normalize()));
    const k=wp(lower);
    rotate(lower,Q().setFromUnitVectors(wp(tip).sub(k).normalize(),axis.multiplyScalar(d).add(a).sub(k).normalize()));
    tip.quaternion.copy(wq(lower).invert().multiply(q));
  }
  // A foot can start following its next target before the other heel
  // lands when jogging. Use absolute clocks so seeks never integrate drift.
  function footAt(track,side,t,p){
      let angle=0,height=0,pitch=0;
      for(const step of track.steps){
        if(step.begin>=t)break;
        if(step.side!==side)continue;
        if(t>=step.end){p.x=step.x;p.z=step.z;angle=step.heading;continue}
        const phase0=(t-step.begin)/(step.end-step.begin),jog=step.jog;
        const walk=!jog;
        const phase=walk?lerp(phase0,ss(phase0,0,1),.15):phase0;
        const [travel,clearance,flex]=curve(walk?swingKeys.pivot:step.swing,phase);
        // Give the longer strides time to follow through.
        // Toe-off trails the knee; dorsiflex before heel strike.
        const u=jog?travel:lerp(ss(phase,0,1),travel,.79);
        const swing=Math.sin(PI*phase)**2*(jog?ss(phase,.15,.48):1);
        angle=lerp(angle,step.heading,ss(phase,jog?.15:0,1));
        p.x=lerp(p.x,step.x,u)+side*step.arc*swing*cos(angle);
        p.z=lerp(p.z,step.z,u)-side*step.arc*swing*sin(angle);
        // In the rear projection the boot narrows toward the centreline
        // before it is occluded at f9349. Depth is inferred.
        if(step.launch)p.z-=.037*(ss(phase,.597,.818)-ss(phase,.818,1));
        pitch=flex*clamp(step.lift/.066,.65,1);
        height=Math.max(step.lift*clearance,.095*sin(pitch)+.084*(cos(pitch)-1),-.046*sin(pitch));
        // Raana's boot overhangs the toe marker by roughly 6 cm.
        if(jog||walk){
          const tip=track.id==='Raana'?.156:.166,ankle=.083;
          const floor=Math.max(tip*sin(pitch)+ankle*(cos(pitch)-1),-.066*sin(pitch));
          const gap=step.lift*clearance-floor;
          // A rounded, one-sided envelope never cuts through the toe or
          // heel. It collapses to zero on the exact plant and launch frames.
          const radius=.020*ss(phase,0,.18)*ss(1-phase,0,.26);
          height=floor+Math.max(0,gap)+(Math.abs(gap)<radius?(radius-Math.abs(gap))**2/(4*radius):0);
          if(walk){
            // Rotate the ankle around the toe during lift and the heel
            // during contact, keeping the support point on the stage.
            const pivot=pitch>0?tip:-.066;
            const rock=(pivot*(1-cos(pitch))-ankle*sin(pitch))*
              (1-ss(phase,.10,.36)+ss(phase,.70,.93));
            p.x+=rock*sin(angle);p.z+=rock*cos(angle);
          }
          if(jog){
            // Ease off the toe in one arc rather than switching abruptly
            // from the sole envelope to the calf recovery trajectory.
            if(phase<.39&&step.swing!==swingKeys.push&&!step.launch){
              const support=tip*sin(pitch)+ankle*(cos(pitch)-1);
              height=lerp(support+.57*step.lift*ss(phase,.085,.35),height,ss(phase,.23,.39));
            }
            const offset=(tip*(1-cos(pitch))-ankle*sin(pitch))*(1-ss(phase,.16,.39));
            p.x+=offset*sin(angle);p.z+=offset*cos(angle);
          }
        }
        break;
      }
      return {angle,height,pitch};
  }
  function balance(track,t){
    const route=path(track,t),pos=V(route.x,0,route.z);
    const d=V(cos(route.a),0,-sin(route.a));
    for(const side of [-1,1]){
      const p=V(track.origin.x+.105*side,0,track.origin.z);
      footAt(track,side,t,p);
      const delta=p.sub(pos).addScaledVector(d,-.071*side);
      const dist=delta.length(),reach=.211;
      if(dist>reach)pos.addScaledVector(delta,(dist-reach)*ss(dist,reach,.355)/dist);
    }
    const jog=track.segments.find(s=>s.jog&&t>s.start&&t<s.stop);
    const strength=jog?1-ss(t,jog.start,jog.start+.18)*ss(jog.stop-t,0,.18):1;
    return pos.sub(V(route.x,0,route.z)).multiplyScalar(strength);
  }
  // Filter only the support correction, keeping the continuous root speed
  // on the long crossings. Both foot targets stay fixed during stance.
  function transfer(track,t){
    const shift=V();let sum=0;
    for(let i=-7;i<=7;i++){
      const w=Math.exp(-i*i/13);
      shift.addScaledVector(balance(track,t+i*.035),w);sum+=w;
    }
    return shift.multiplyScalar(1/sum);
  }
  const response=createRaanaResponse(T,tracks.Raana,{V,Q,wp,wq,rotate,solve,curve,ss,clamp,lerp,path,transfer,accents});
  const flow=makeStageWalks(T,tracks,{path,transfer,curve,ss,lerp,clamp,V});
  const keysSoyo=[[8826,0,0,0,0,0,0,0,0],[9487,0,0,0,0,0,0,0,0]];
  function travel(id,t,bend){
    const c=cast[id],b=c.byName,track=tracks[id],{segments}=track;
    const onset=ss(t,segments[0].start,segments[0].start+.405);
    const w=lerp(onset,ss(onset,0,1),.62);
    if(!w)return;
    const mix=id==='Raana'?response.weight(t):0;
    const r=flow.pose(id,t),jump=flow.jump(id,t);
    if(mix){
      const run=response.pose(t);
      for(const k of Object.keys(r))r[k]=lerp(r[k],run[k],mix);
    }
    const heading=r.a*w,inv=yaw(-heading);
    const cushion=.017*Math.exp(-(((t*30-9211.1)/3.9)**2))*mix;
    let drop=.024*w+bend+r.depth+cushion,twist=r.twist*w,lean=r.lean,bank=r.bank;
    if(jump){
      const {air,launch,load,side,hit}=jump;
      lean+=.104*load-.065*air;
      bank+=side*(.030*air-.017*hit);
      r.nod+=.09*load-.042*launch;
      r.shrug+=.052*launch-.028*hit;
      r.bridge+=.006*load-.007*launch;
      r.forward+=.003*hit;
      r.roll+=side*(.034*air-.026*hit);
    }
    // Side shot, pose7 image markers in 960×540. The torso rolls into
    // the retreat, straightens near 9364, then rises with the guitar
    // around 9381–9385. Use only relative lift: the camera also pans.
    const f=t*30,leadGuitar=id==='Raana';
    const [sit,load,rib,turn,roll,nod,spot,cant]=curve(poses[id]||keysSoyo,f).map(v=>v*w);
    drop+=sit*.001; lean=lean*w+rad*rib; bank=bank*w+rad*roll;
    if(leadGuitar){
      // Coil on the supporting leg, let the chest lead the first two
      // steps out and release the extra lean before the rise at 9382.
      lean+=.088*(ss(f,9324,9338)-ss(f,9345,9362));
      drop+=.03*(ss(f,9326,9339)-ss(f,9342,9348));
      bank-=.171*(ss(f,9331,9339)-ss(f,9340,9365));
      bank+=.065*(ss(f,9374,9380)-ss(f,9384,9389));
    }
    if(id==='Anon')bank-=.079*(ss(f,9336,9348)-ss(f,9373,9386));
    const lat=load*.001;
    const mid=V(lerp(c.mark.x,r.x,w)+lat*cos(heading),0,lerp(c.mark.z,r.z,w)-lat*sin(heading));
    const lead=r.lead*w;
    const spine=b.Spine,hip=b.Hips;
    const pelvis=yaw(-twist*.5-.19*turn*rad),upper=Q().setFromEuler(new T.Euler(lean,twist+lead*.52+turn*rad,bank,'YXZ'));
    const pivot=wp(spine);
    rotate(hip,pelvis);
    rotate(spine,upper.clone().multiply(pelvis.clone().invert()));
    c.prop.position.sub(pivot.applyMatrix4(c.inv)).applyQuaternion(upper).add(wp(spine).applyMatrix4(c.inv));
    c.prop.quaternion.premultiply(upper);
    if(id!=='Tomori'){
      // Do not send the free arm back to the strings on the fist cues.
      const hold=id==='Anon'?1-ss(f,8981,8988)+ss(f,9039,9046)-ss(f,9427,9437):
                 id==='Raana'?1-ss(f,9069,9077)+ss(f,9138,9146):1;
      if(hold>0)response.carry(c,r,w*hold);
    }else{
      // Shoulder swing only when the hand mic is down. The stand is fixed.
      const loose=ss(f,8880,8900)-ss(f,8950,8975);
      if(loose>0){
        const left=wp(b.LShoulder),right=b.RShoulder;
        const a=loose*(.84*r.twist+.045*sin(f*.17)+(jump?.air||0)*.25);
        const q=Q().setFromAxisAngle(V(1,0,0),a);
        rotate(b.LShoulder,q);
        rotate(right,Q().setFromAxisAngle(V(1,0,0),-a-(jump?.air||0)*.27));
        const pivot=left.applyMatrix4(c.inv);
        c.prop.position.sub(pivot).applyQuaternion(q).add(pivot);c.prop.quaternion.premultiply(q);
      }
    }
    // The head leads a change of direction but settles later than the shoulders.
    const nx=-.37*lean+nod*rad+w*(r?.nod||0),ny=lead*.30-.68*twist+spot*rad+w*(r?.look||0),nz=cant*rad-bank*.43;
    rotate(b.Neck,Q().setFromEuler(new T.Euler(nx*.48+w*(r?.flex||0),ny*.55,nz*.57,'YXZ')));
    rotate(b.Head,Q().setFromEuler(new T.Euler(nx*.52-.57*w*(r?.flex||0),ny*.45,nz*.43,'YXZ')));
    const feet=[];
    for(const side of [-1,1]){
      const key=side===1?'L':'R',foot=b[key+'Foot'],hip=b[key+'UpLeg'],knee=b[key+'Leg'];
      const p=wp(foot),q=wq(foot),toe=wp(b[key+'Toe']).sub(p);
      let {angle,height,pitch}=footAt(track,side,t,p);
      // Anon's boot rolls on the heel. Keep the heel at its contact point
      // while the toe rises, then roll off into the last step after F9442.
      if(id==='Anon'&&side===-1&&f>9386&&f<9457){
        const [toeUp]=curve([[9386,0],[9395,18],[9403,22],[9416,18],[9436,15],[9447,24],[9457,0]],f);
        const a=toeUp*rad,d=.045*(cos(a)-1)-.084*sin(a);
        p.x+=d*sin(angle);p.z+=d*cos(angle);
        height+=.045*sin(a)+.084*(cos(a)-1);pitch-=a;
      }
      if(jump){
        // Toe roll brackets take-off. Knees fold asymmetrically in flight.
        const trailing=side!==jump.side;
        const extra=(trailing?.20:.135)*jump.push+(trailing?.155:.065)*jump.air;
        const slip=(.16*(1-cos(extra))-.083*sin(extra))*jump.push;
        const back=jump.air*(trailing?-.07:.023);
        const lateral=.019*side*jump.air;
        p.x+=(slip+back)*sin(angle)+lateral*cos(angle);
        p.z+=(slip+back)*cos(angle)-lateral*sin(angle);
        height+=.166*sin(extra)+.083*(cos(extra)-1)+jump.air*(trailing?.044:.008);
        pitch+=extra;
      }
      // The standing loop has a slightly different neutral pitch per shoe.
      // Seat its toe marker above the floor before adding the swing.
      const axis=V(1,0,0);
      const seat=Math.atan2(toe.y,toe.z)+Math.asin(clamp(.083/Math.hypot(toe.y,toe.z),-1,1));
      const roll=Q().setFromAxisAngle(axis,pitch+w*seat);
      const floor=lerp(p.y,c.mark.y+(id==='Anon'&&side===1?.08635:.084),w);
      p.y=Math.max(floor+height,c.mark.y+.0003-toe.applyQuaternion(roll).y);
      q.premultiply(roll).premultiply(yaw(angle-heading));
      feet.push({side,foot,hip,knee,p,q,angle});
    }
    const lift=jump?.lift||0;
    if(jump)drop=lerp(drop,wp(hip).y-c.mark.y+lift-jump.target,jump.weight);
    for(const f of feet){
      const p=wp(f.hip),e=wp(f.knee),l=wp(f.foot);
      const reach=e.distanceTo(p)+l.distanceTo(e)-lerp(.0001,.003,w);
      f.p.sub(mid).applyQuaternion(inv).add(c.mark);
      f.p.y-=c.mark.y;
      const h2=(f.p.x-p.x)**2+(f.p.z-p.z)**2;
      // A soft reach limit prevents a knee locking for a single sample.
      const min=p.y-f.p.y-Math.sqrt(Math.max(.01,reach*reach-h2));
      const margin=.048*(1-mix)*w;
      const delta=Math.abs(min-drop);
      drop=Math.max(drop,min)+(delta<margin?(margin-delta)**2/(4*margin):0);
    }
    for(const f of feet){
      const pole=V(.13*f.side,0,1).applyQuaternion(yaw((f.angle-heading)*.62));
      if(w<1){
        const a=wp(f.hip),ray=wp(f.foot).sub(a).normalize();
        const native=wp(f.knee).sub(a).projectOnPlane(ray).normalize();
        pole.copy(native.lerp(pole.clone(),w));
      }
      solve(f.hip,f.knee,f.foot,f.p.add(V(0,drop,0)),pole,f.q);
    }
    // Strap guides live in the player's frame, before the stage move.
    // The shoulder and both guitar buttons now include the final trunk arc.
    if(c.strap){c.prop.updateMatrix();updateStrap(c)}
    c.group.position.x=mid.x;c.group.position.z=mid.z;
    c.group.position.y+=lift-drop;c.group.rotation.y=heading;
  }
  function look(c,angle,elevation,weight){
    if(!weight)return;
    const f=V(sin(angle),elevation,cos(angle)).normalize(),left=f.clone().cross(up).normalize();
    const face=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(left.clone().cross(f),f.negate(),left));
    const h=c.byName.Head;
    h.quaternion.slerp(wq(h.parent).invert().multiply(face),weight);
  }
  return t=>{
    if(t<294.35)return;
    const env=(a,b,c,d)=>ss(t,a,b)-ss(t,c,d);
    const pair=env(309.53,310.12,310.58,311.16);
    // Unison cut-off. Different releases for the two players.
    const [dip,bow]=curve([[9383,0,0],[9387,.045,.149],[9396,.995,.966],[9401,.90,1],
      [9407,.27,.929],[9413,0,.61],[9420,0,.114],[9425,0,0]],t*30);
    const run=env(305.05,306.27,309.58,310.09)+env(310.63,311.49,313.13,313.58);
    for(const id of ['Anon','Raana']){
      const c=cast[id],b=c.byName,lead=id==='Raana';
      const wave=lead?env(302.41,302.96,304.03,304.62):env(299.26,299.76,301.06,301.68);
      const hit=lead?dip:bow;
      const brace=lead?env(309.53,310.12,310.34,311.09):pair;
      // Anon's projected neck-to-hip angle changes from about 5 degrees
      // at f9384 to 53 at f9396. Turn and bow together, then release.
      const pitch=lead?.13*run+.59*brace+.80*hit:.88*pair+1.05*hit-.16*env(314.02,314.28,315.04,315.47);
      const turn=lead?-.29*wave:.29*wave;
      // Preserve both solved hands and every point on the neck as one rigid
      // frame about the spine. The stand and the rear platform stay fixed.
      const q=Q().setFromEuler(new T.Euler(pitch,turn,0,'YXZ'));
      const pivot=wp(b.Spine).applyMatrix4(c.inv);
      c.prop.position.sub(pivot).applyQuaternion(q).add(pivot);c.prop.quaternion.premultiply(q);
      rotate(b.Spine,q);
      look(c,turn*.9,.085,.84*wave);
      travel(id,t,(lead?.107:.074)*brace+(lead?.069:.059)*hit);
    }
    look(cast.Tomori,0,.015,env(305.4,305.65,306.34,306.83));
    outroArmKeys(T,cast.Tomori,t,{V,Q,ss,wp,wq,rotate,solve,curve});
    travel('Tomori',t,0);
    travel('Soyo',t,0);
    const smile=env(303.8,304.16,305.45,305.91),watch=env(309.62,310.08,312.5,313.16);
    look(cast.Taki,-.52*watch-.36*smile+.17*sin(5*t),.08*smile-.12*watch,Math.max(smile,watch)*.85);
  };
};
