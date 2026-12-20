// Sample the native 60 Hz clips once. Only the progress of each gesture
// transfers between songs. The destination is always on Tanebi's fretboard.
captureFretting = function(T,cast) {
  'use strict';
  const clips = {
    Anon:  [[3685,3696],[1271,1283],[1578,1588],[4338,4328],[4575,4583],[2890,2900]],
    Raana: [[4007,4018],[2994,3004],[2909,2917],[4927,4918],[2898,2907],[3778,3784]],
    Soyo:  [[2644,2664],[3137,3153],[4430,4436],[3357,3364],[3371,3364],[3371,3364]]
  };
  const names=['Index','Middle','Ring','Pinky'];
  function curve(c,[first,last],j) {
    const samples=[], dir=Math.sign(last-first);
    for(let f=first;f!==last+dir;f+=dir) {
      applyLivePose(f/60,cast);
      c.prop.updateWorldMatrix(true,false);
      const inv=c.prop.matrixWorld.clone().invert();
      if(j<0) {
        samples.push(c.byName.LHand.getWorldPosition(new T.Vector3()).applyMatrix4(inv).y);
      } else {
        const tip=c.byName['L'+names[j]+'3'];
        tip.updateWorldMatrix(true,false);
        const pad=new T.Vector3([.018,.020,.019,.017][j],0,0);
        samples.push(pad.applyMatrix4(tip.matrixWorld).applyMatrix4(inv).z);
      }
    }
    // Monotone cubic interpolation, at rest at the start and end.
    const n=samples.length-1;
    const v=samples.map(x=>(x-samples[0])/(samples[n]-samples[0]));
    const slopes=v.map((x,i)=>{
      if(!i||i===n)return 0;
      const a=x-v[i-1], b=v[i+1]-x;
      return a*b>0 ? 2*a*b/(a+b) : 0;
    });
    return t=>{
      if(t<=0)return 0;
      if(t>=1)return 1;
      const i=Math.floor(t*n),u=t*n-i;
      return T.MathUtils.lerp(v[i],v[i+1],u*u*(3-2*u))+
        u*(1-u)*((1-u)*slopes[i]-u*slopes[i+1]);
    };
  }
  const result={};
  for(const [id,ranges] of Object.entries(clips)){
    const [towardBody,towardNut,...lift]=ranges.map((range,i)=>curve(cast[id],range,i-2));
    result[id]={towardBody,towardNut,lift};
  }
  return result;
};
