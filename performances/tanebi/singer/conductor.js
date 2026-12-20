// 7th camera residuals. All time values use source frames, never score delay.
(()=>{
 const clip=(data,t)=>{
   const f=t*30,i=f-data[0],a=data[1];
   if(i<-.00001||i>a.length-1+.00001)return;
   const j=Math.max(0,Math.min(a.length-2,Math.floor(i))),u=i-j;
   return a[j].map((v,k)=>(v+(a[j+1][k]-v)*u)*.0001);
 };
 const active=(table,t)=>table.find(d=>t*30>=d[0]-.00001&&t*30<=d[0]+d[1].length-1+.00001);
 const source=vocal7;
 vocalConductor=(t,right)=>{
   const row=clip(source.end,t);if(!row)return;
   const ss=THREE.MathUtils.smoothstep,f=t*30;
   // The side camera sees the shoulder and elbow overlap at the recovery.
   // Use two measured extensions with a bent elbow in between.
   const [forward,height]=row,w=ss(f,9340,9345);
   const spread=ss(f,9383,9389),fold=ss(f,9351,9361)-ss(f,9383,9388);
   const v=right.clone().set(.025+.099*fold+.006*spread,
     THREE.MathUtils.clamp(height,-.275,.117),
     THREE.MathUtils.clamp(forward+.118+.011*fold,.127,.395));
   v.clampLength(.166,.402);
   right.lerp(v,w*(.76+.16*spread));
 };
 vocalCorrection=(T,c,rig)=>{
   const {rotate,reach,position:wp,orientation:wq}=rig,b=c.byName;
   const V=(...p)=>new T.Vector3(...p),Q=()=>new T.Quaternion(),ss=T.MathUtils.smoothstep;
   function upper(t){
     const d=active(source.eyes,t);if(!d)return;
     const [roll,neck]=clip(d,t),axis=V(...d[2]).normalize();
     rotate(b.Spine,Q().setFromAxisAngle(axis,roll));
     rotate(b.Neck,Q().setFromAxisAngle(axis,neck*.42));
     rotate(b.Head,Q().setFromAxisAngle(axis,neck*.58));
   }
   function arm(t,point){
     const d=active(source.arms,t);if(!d)return;
     const shift=V(...clip(d,t));
     if(point){point.add(shift);return}
     const u=b.RArm,e=b.RForeArm,h=b.RHand;
     const wrist=wp(h),from=wp(u);
     const dest=wrist.clone().add(shift).sub(from).clampLength(.09,.404).add(from);
     // Preserve the twist and the existing elbow side, including thumb-up.
     const orientation=wq(h),pole=wp(e).sub(from).projectOnPlane(wrist.sub(from).normalize());
     if(pole.lengthSq()<1e-7)return;
     reach(u,e,h,dest,pole.normalize());
     h.quaternion.copy(wq(e).invert().multiply(orientation));
   }
   function stance(t){
     // The legs are visible together in shot 37. Each shoe moves during
     // its own short lift under the cut, then stays on a fixed stage mark.
     if(t<67.53||t>=74.57)return;
     const feet=[],hips=b.Hips;
     let down=0;
     for(const s of ['L','R']){
       const left=s==='L',delta=left?.348:0;
       const open=ss(t,67.53+delta,67.875+delta),close=ss(t,73.45+delta,73.84+delta);
       const w=open-close;if(!w)continue;
       const u=b[s+'UpLeg'],k=b[s+'Leg'],a=b[s+'Foot'],p=wp(a),hip=wp(u);
       const next=p.clone();next.x+=(c.mark.x+(left?1:-1)*source.width/2-p.x)*w;
       next.y+=.041*Math.sin(Math.PI*w);
       const len=wp(k).distanceTo(hip)+wp(k).distanceTo(p)-.0015;
       const off=(next.x-hip.x)**2+(next.z-hip.z)**2;
       down=Math.max(down,hip.y-next.y-Math.sqrt(Math.max(.1,len*len-off)));
       feet.push({u,k,a,next,w,left});
     }
     const weight=ss(t,67.53,68.17)-ss(t,73.45,74.19);
     down+=.008*weight;
     hips.position.add(V(0,-down,0).applyQuaternion(wq(hips.parent).invert()));
     for(const s of ['L','R']){
       let f=feet.find(f=>f.left===(s==='L'));
       if(!f){if(!down)continue;
         f={u:b[s+'UpLeg'],k:b[s+'Leg'],a:b[s+'Foot'],next:wp(b[s+'Foot']).add(V(0,down,0)),w:0,left:s==='L'};}
       const {u,k,a,next,w,left}=f;
       const pole=wp(k).sub(wp(u)).projectOnPlane(wp(a).sub(wp(u)).normalize()).normalize();
       pole.lerp(V(left?.24:-.24,0,1),w);
       reach(u,k,a,next,pole);
     }
   }
   return {upper,arm,stance};
 };
})();
