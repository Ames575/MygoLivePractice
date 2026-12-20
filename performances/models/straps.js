(() => {
 'use strict';
 const T=THREE, V=(...p)=>new T.Vector3(...p);
const mounts={"Soyo":[[-0.11289474368095398,0.5021652579307556,0.0020942629780620337],[0.0007408633828163147,0.011294245719909668,-2.857297658920288e-05]],"Anon":[[-0.0871300995349884,0.48778387904167175,0.007841086015105247],[-0.00027739256620407104,0.013369053602218628,0.007894948124885559]],"Raana":[[-0.09117218852043152,0.44509023427963257,0.005163802299648523],[-3.1795352697372437e-06,0.011332621797919273,0.006754547357559204]]};
 const steps=48;
 // Narrow selvedges and a slightly lighter woven centre, all in one draw call.
 const lanes=[-1,-.92,-.84,.84,.92,1];
 const colors=[0x101116,0x42434c,0x23242c,0x22232a,0x41424b,0x101116];
 function create(c){
  const geo=new T.BufferGeometry(),indices=[],tints=[];
  const count=lanes.length;
  for(let i=0;i<=steps;i++){
   for(let j=0;j<count;j++){
    tints.push(...new T.Color(colors[j]).toArray());
    const k=i*count+j;
    if(i&&j)indices.push(k-count-1,k-count,k,k-count-1,k,k-1);
   }
  }
  const position=new T.BufferAttribute(new Float32Array(tints.length),3);
  position.setUsage(T.DynamicDrawUsage);
  geo.setIndex(indices);
  geo.setAttribute('position',position);
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  mesh.name='Strap_'+c.id;mesh.frustumCulled=false;
  c.group.add(mesh);
  const loose=c.id==='Raana',bass=c.id==='Soyo';
  // Shoulder-local guides pass over the clavicle, behind the back, then under
  // the opposite arm. The jacket and the turtleneck need different clearances.
  const guides=[
   V(),V(),V(.055,bass?-.007:-.022,loose?.145:.133),
   V(.055,.031,.066),V(.052,.05,.016),V(.046,.048,-.030),
   V(.020,-.008,loose?-.104:-.073),V(-.09,-.099,loose?-.145:-.074),
   V(loose?-.212:-.182,-.176,loose?-.088:-.053),
   V(-.244,-.228,.022),V(),V()
  ];
  const curve=new T.CatmullRomCurve3(guides.map(()=>V()));
  return {position,guides,curve,frame:new T.Matrix4(),points:Array.from({length:steps+1},()=>V())};
 }
 window.updateStrap=function(c){
  const {position,guides,curve,frame,points}=c.strap||(c.strap=create(c));
  const [horn,tail]=mounts[c.id],p=curve.points;
  const shoulder=c.byName.LShoulder;
  shoulder.updateWorldMatrix(true,false);
  frame.multiplyMatrices(c.inv,shoulder.matrixWorld).multiply(c.shoulderRest);
  for(let i=2;i<10;i++)p[i].copy(guides[i]).applyMatrix4(frame);
  p[0].fromArray(horn).applyMatrix4(c.prop.matrix);
  p[1].set(horn[0]-.014,horn[1]+.009,horn[2]-.009).applyMatrix4(c.prop.matrix);
  p[10].set(tail[0]-.017,tail[1]-.014,tail[2]-.046).applyMatrix4(c.prop.matrix);
  p[11].fromArray(tail).applyMatrix4(c.prop.matrix);
  for(let i=0;i<=steps;i++)curve.getPoint(i/steps,points[i]);
  // Transport the width direction along the ribbon so the edge never flips.
  const width=V(1,0,0).transformDirection(frame),tangent=V(),v=V();
  for(let i=0;i<=steps;i++){
   tangent.subVectors(points[Math.min(i+1,steps)],points[Math.max(0,i-1)]).normalize();
   width.addScaledVector(tangent,-width.dot(tangent)).normalize();
   const half=.009+.014*T.MathUtils.smoothstep(Math.min(i,steps-i),0,6);
   for(let j=0;j<lanes.length;j++){
    v.copy(points[i]).addScaledVector(width,half*lanes[j]);
    position.setXYZ(i*lanes.length+j,v.x,v.y,v.z);
   }
  }
  position.needsUpdate=true;
 };
})();
