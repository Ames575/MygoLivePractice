// One instance per host renderer and cast. No DOM, animation loop or song-specific paths.
(() => {
'use strict';
const api=window.MygoMeteor ||= {};

function textureCache(T,load){
  const cache=new Map(), owned=[];
  async function decode(path){
    const blob=await (await load(path)).blob();
    // Do not premultiply away the RGB in zero-alpha control texels.
    let texture;
    if(typeof createImageBitmap==='function'){
      const bitmap=await createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});
      texture=new T.Texture(bitmap);
      texture.flipY=false;
      texture.addEventListener('dispose',()=>bitmap.close());
    }else{
      const url=URL.createObjectURL(blob);
      try{texture=await new T.TextureLoader().loadAsync(url)}
      finally{URL.revokeObjectURL(url)}
    }
    texture.name=path;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.anisotropy=4;
    texture.needsUpdate=true;
    owned.push(texture);
    return texture;
  }
  return {
    read(path){
      if(!cache.has(path))cache.set(path,decode(path));
      return cache.get(path);
    },
    dispose(){for(const texture of owned)texture.dispose();cache.clear()}
  };
}

api.create=async function(options){
  const {T,renderer,cast,catalog,lightAt=()=>({}),grade,load=path=>fetch(path)}=options;
  const cache=textureCache(T,load);
  let materials,resolve;
  try{
    materials=await api.createMaterials(T,cast,catalog,options.readTexture||cache.read,options);
    resolve=api.createResolve(T,renderer,materials,grade,options.oit!==false);
  }catch(error){
    materials?.dispose();cache.dispose();throw error;
  }
  const size=new T.Vector2();
  let stamp,light,prepared=false,disposed=false;
  function update(t,override){
    if(disposed)throw Error('Meteor renderer disposed');
    materials.setEnabled(true);
    light=override??lightAt(t);
    materials.update(light);
    stamp=t;
    prepared=true;
    return light;
  }
  function resize(w,h){
    materials.state.screenSize.value.set(w,h);
    resolve.resize(w,h);
  }
  function render(scene,camera,t){
    if(!prepared || t!==stamp)update(t);
    prepared=false;
    renderer.getDrawingBufferSize(size);
    if(!size.equals(materials.state.screenSize.value))resize(size.x,size.y);
    resolve.render(scene,camera,t,light);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    resolve.dispose();
    materials.dispose();
    cache.dispose();
  }
  function suspend(){
    prepared=false;
    if(disposed)return;
    materials.setEnabled(false);
    // Keep decoded textures for quick song changes, release full-size HDR
    // buffers while a different cast or the lightweight renderer is active.
    resize(1,1);
  }
  return {materials,render,resize,update,suspend,dispose,
    get oit(){return resolve.oit},get hdr(){return resolve.hdr},
    get event(){return resolve.event},get depth(){return resolve.depth}};
};

// Adapter for local performance packages. Hosts may instead inject catalog,
// loader, lightAt and grade via create() to use their own asset service.
api.loadShow=async function({T,renderer,cast,load=path=>fetch(path),base='data/meteor/',grade=false,...options}){
  async function get(path){
    const response=await load(path);
    if(!response.ok)throw Error('Could not load '+path+' ('+response.status+')');
    return response;
  }
  const [catalog,timeline,profiles,curves]=await Promise.all([
    get(base+'catalog.json').then(r=>r.json()),get(base+'lighting.json').then(r=>r.json()),
    grade&&get(grade.profiles).then(r=>r.json()),grade&&get(grade.curves).then(r=>r.arrayBuffer())
  ]);
  return api.create({...options,T,renderer,cast,catalog,load:get,lightAt:api.sampleLighting(timeline),
    grade:grade?{...profiles,curves}:null});
};
})();
