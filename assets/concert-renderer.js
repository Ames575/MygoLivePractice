// The simulator owns the renderer and the rigs. Preserve their bind axes across
// switches, including late loads after a member has started moving.
import {loadMeteor} from './meteor/index.js';

const neutral={grade:false,post:{bloom:.28,threshold:.78}};

export function showBase(track){
  const base=new URL(track.show.base,location.href);
  if(base.origin!==location.origin||!base.pathname.startsWith('/shows/')||!base.pathname.endsWith('/')){
    throw Error('Unexpected stage origin');
  }
  return base;
}

// Existing self-contained HD packs expose color and shade through the original
// material shader. Reuse those textures when no full control maps are installed.
function embeddedMaterials(T,cast){
  const catalog=Object.create(null);
  for(const actor of Object.values(cast))for(const skin of actor.skins){
    for(const m of [].concat(skin.material)){
      if(catalog[m.name])continue;
      const program={uniforms:{},fragmentShader:''};
      m.onBeforeCompile(program);
      const {inkTone,celInfo}=program.uniforms;
      const cel=celInfo?.value;
      catalog[m.name]={
        name:m.name,alpha:m.transparent?'BLEND':m.alphaTest?'MASK':'OPAQUE',
        maps:{_MainTex:{texture:m.map},_ShadowMap:{texture:inkTone?.value||m.map}},
        keywords:['_USE_SHADING','_USE_MAIN_LIGHT_COLOR','_USE_RIMLIGHT'],
        colors:{_RimLightFrontColor:[.41,.61,.83]},
        floats:{_Cull:m.side===T.DoubleSide?0:2,_CelShadeMidPoint:cel?.x??-.3,
          _CelShadeSoftness:cel?.y??.03,_RimLightPower:cel?.z??0,_RimLightBias:cel?.w??.85,
          _RimLightSoftness:.1,_GlobalOpacity:m.alphaTest||m.opacity}
      };
    }
  }
  return {catalog,readTexture:texture=>texture};
}

export async function createCastPass(host,track){
  const meteor=await loadMeteor();
  if(track?.show){
    const base=showBase(track);
    try{
      return await meteor.loadShow({...host,load:key=>fetch(new URL(key,base)),
        grade:track.performance==='mayoiuta'&&{profiles:'data/grade.json',curves:'data/curves.bin'}});
    }catch(error){
      if(track.performance!=='mayoiuta')throw error;
      console.warn('Using embedded HD textures',error);
    }
  }
  return meteor.create({...host,...embeddedMaterials(host.T,host.cast)});
}

// A single MyGO pass follows the rig through practice, videos and Tanebi.
// Only the matching performance may sample its light and grading timelines.
export function createBandRenderer(host,track){
  let pass=null,custom=null,pending=null,failed=false,replacing=false;
  function start(renderer,load){
    host.renderer=renderer;
    if(load&&!pass&&!pending&&!failed&&!custom&&!replacing){
      pending=createCastPass(host,track).then(instance=>{
        pass=instance;
        pass.suspend();
      }).catch(error=>{
        failed=true;
        console.warn('HD pipeline unavailable',error);
      }).finally(()=>{pending=null});
    }
    return pending;
  }
  async function replace(create,performance){
    if(create&&!host.renderer)throw Error('Wait for the first stage frame');
    if(replacing)throw Error('A stage renderer is already loading');
    replacing=true;
    try{
      await pending;
      (custom?.instance||pass)?.dispose();
      pass=custom=null;
      failed=false;
      if(!create)return null;
      const instance=await create(host);
      custom={instance,performance};
      return instance;
    }finally{replacing=false}
  }
  function select(performance){
    return custom?(performance===custom.performance?custom.instance:null):pass;
  }
  function practice(performance,scene,camera,time){
    const current=select(performance);
    if(!current){
      custom?.instance.suspend();
      return host.renderer.render(scene,camera);
    }
    if(!custom)current.update(time,neutral);
    current.render(scene,camera,time);
  }
  return {start,replace,select,practice,suspend:()=> (custom?.instance||pass)?.suspend()};
}
