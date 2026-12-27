'use strict';
// Song-free coverage for the same sampler used by the room and offline players.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={};
const dir=path.join(__dirname,'../assets/meteor');
for(const file of ['mesh','shaders','materials','lighting','resolve','renderer']){
  vm.runInNewContext(fs.readFileSync(path.join(dir,file+'.js'),'utf8'),{window},{filename:file});
}
const api=window.MygoMeteor;
for(const name of ['create','loadShow','createMaterials','createResolve','sampleLighting']){
  assert.equal(typeof api[name],'function',name);
}
const channels=(intensity,eye)=>{
  const light=[0,3,4,intensity,1,.9,.8];
  return [...light,...light,...light,1,2,3,4,eye];
};
const sample=api.sampleLighting({
  cuts:[[0,2,'a',channels([.1,.3,.5],0)],[2,5,'b',channels(.8,[.25,.5,.75,1])]],
  end:5,fields:['ShadowPower'],extras:['eyesEmissivePower'],
  post:[[0,0,[.4]],[2,2,[1.2]]],channels:['bloom'],
  ambient:{sky:[1,1,1],equator:[.5,.5,.5],ground:[.2,.2,.2]}
});
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,JSON.stringify([a,b]));
const first=sample(.5/60);
close(first.intensity,.2);
close(first.direction[1],.6);
close(first.bgLight.direction[2],.8);
assert.equal(first.prop.ShadowPower,4);
assert.equal(first.face.ShadowPower,2);
assert.equal(sample(1.999/60).cut,'a');
assert.equal(sample(2/60).cut,'b');
close(sample(2/60).post.bloom,.4);
close(sample(3/60).post.bloom,.8);
close(sample(4/60).post.bloom,1.2);
close(sample(20).eyesEmissivePower,1);
close(sample(-1).intensity,.1);
assert.deepEqual(sample(.5/60),first);
console.log('Meteor lighting: cuts, interpolation, unit light vectors and reverse seeking passed');
