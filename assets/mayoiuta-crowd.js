// Use instanced limbs for the background rows. These follow the practice
// engine's pen poses, jumps, shoulder lifts and circle formation. The local
// player's articulated rig is independent of these crowd instances.
window.buildCrowdLimbs=(group,count,bodies,heads,pens)=>{
 const T=THREE,V=(...p)=>new T.Vector3(...p);
 const parts=new T.InstancedMesh(new T.CylinderGeometry(.82,1,1,7),
  new T.MeshLambertMaterial({color:0xffffff}),count*6);
 parts.frustumCulled=false;
 parts.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const up=V(0,1,0),scratch=new T.Object3D(),dir=V(),color=new T.Color();
 const shoulder=V(),wrist=V(),elbow=V(),hip=V(),ankle=V();
 bodies.geometry.dispose();heads.geometry.dispose();
 bodies.geometry=new T.LatheGeometry([
  [.138,.055],[.145,.14],[.118,.25],[.165,.515],[.174,.574],
  [.129,.615],[.059,.647],[.054,.734],[0,.738]
 ].map(p=>new T.Vector2(...p)),12);
 heads.geometry=new T.SphereGeometry(.123,12,9);
 parts.name='Audience silhouettes';
 for(let i=0;i<count;i++){
  color.setHSL(.598+(i%5)*.018,.31,.105+(i%7)*.009);
  bodies.setColorAt(i,color);
  heads.setColorAt(i,color.clone().multiplyScalar(.78));
  for(let k=0;k<6;k++)parts.setColorAt(i*6+k,color);
 }
 group.add(parts);
 // Only clear synthetic extras standing directly between the concert camera
 // and the player. Never change the user's rig, the band or the motion data.
 const zero=new T.Matrix4().makeScale(0,0,0),saved=new Map();
 const ray=V(),target=V(),centre=V();
 const meshes=[bodies,heads,pens,parts];
 const points=[];
 group.userData.avatars={points,hidden:saved,pens,original:[bodies,heads,parts],helpers:[]};
 function mask(i,hide){
  if(hide===saved.has(i))return;
  const row=saved.get(i)||[];
  for(const m of meshes){
   const n=m===parts?6:1;
   for(let j=0;j<n;j++){
    const k=i*n+j;
    if(hide){
     const mat=new T.Matrix4();m.getMatrixAt(k,mat);row.push(mat);
     m.setMatrixAt(k,zero);
    }else m.setMatrixAt(k,row.shift());
   }
   m.instanceMatrix.needsUpdate=true;
  }
  if(hide)saved.set(i,row);else saved.delete(i);
 }
 group.userData.clearView=(cam,player)=>{
  if(!cam||!group.visible||!player.headM.visible){
   for(const i of saved.keys())mask(i,false);
   return;
  }
  const head=player.headM.position;
  target.copy(head).project(cam);
  const inside=Math.max(Math.abs(target.x),Math.abs(target.y),Math.abs(target.z))<1;
  ray.subVectors(head,cam.position);
  const length=ray.length();ray.normalize();
  for(let i=0;i<count;i++){
   if(saved.has(i))centre.setFromMatrixPosition(saved.get(i)[1]);
   else centre.fromArray(heads.instanceMatrix.array,i*16+12);
   centre.sub(cam.position);
   const along=centre.dot(ray),near=centre.lengthSq()<1.2;
   centre.addScaledVector(ray,-along);
   mask(i,near||(inside&&along>0&&along<length&&centre.lengthSq()<.51*.51));
  }
 };
 function segment(i,start,end,r){
  dir.subVectors(end,start);
  const len=dir.length();
  scratch.position.addVectors(start,end).multiplyScalar(.5);
  scratch.scale.set(r,len+.018,r);
  scratch.quaternion.setFromUnitVectors(up,dir.normalize());
  scratch.updateMatrix();parts.setMatrixAt(i,scratch.matrix);
 }
 return (i,o,x,z,jump,held)=>{
  // The game just supplied fresh transforms for this instance.
  saved.delete(i);
  const state=points[i]||(points[i]={o});
  state.x=x;state.z=z;state.jump=jump;state.held=held;
  if(window.mayo?.enabled&&window.mayo?.fans)return;
  const h=o.h;
  const pen=pens.instanceMatrix.array,k=i*16;
  for(const s of [-1,1]){
   const j=6*i+(s>0?3:0);
   hip.set(x+.073*s,jump+.755*h,z);
   ankle.set(x+.111*s,jump,z+.045*s);
   segment(j,hip,ankle,.079);
   shoulder.set(x+.135*s,jump+1.212*h,z);
   const live=s===o.side&&held;
   if(live){
    wrist.set(pen[k+12]-.145*pen[k+4],pen[k+13]-.145*pen[k+5],pen[k+14]-.145*pen[k+6]);
    elbow.lerpVectors(shoulder,wrist,.49);
    elbow.x+=s*.086;elbow.z-=.137;
   }else{
    wrist.set(x+.19*s,jump+.757*h,z-.106);
    elbow.lerpVectors(shoulder,wrist,.49);
    elbow.x+=s*.027;elbow.z+=.084;
   }
   segment(j+1,shoulder,elbow,.057);segment(j+2,elbow,wrist,.043);
  }
  if(i===count-1)parts.instanceMatrix.needsUpdate=true;
 };
};
