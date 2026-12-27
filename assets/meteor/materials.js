// Material state is per actor. Geometry, skeletons, morph arrays and clocks stay with the host.
(() => {
'use strict';
const api=window.MygoMeteor ||= {};
const u=value=>({value});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

api.createMaterials=async function(T,cast,catalog,readTexture,options={}){
 const {smoothShell,rebuildTangents}=api.mesh;
 const {vert,frag,ink,offsetFrag}=api.shaders;
 const vec=(...v)=>new T.Vector3(...v);
 const state={lightDir:u(vec(-.55,.38,.78).normalize()),keyColor:u(vec(1,1,1)),
   screenSize:u(new T.Vector2()),ambient:u(vec(.48,.48,.50)),geometryDepth:u(null)};
 const empty=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1);
 empty.needsUpdate=true;
 const actors=[],entries=[],parts=[],overlays=[],transparentScene=new T.Scene();
 const savedAttributes=new Map(),directions=vec();
 const actorList=Object.values(cast);
 if(!actorList.length)throw Error('Empty cast');
 function attach(mesh,material,name){
   const sub=mesh.isSkinnedMesh?new T.SkinnedMesh(mesh.geometry,material):new T.Mesh(mesh.geometry,material);
   if(mesh.isSkinnedMesh){sub.bindMode=mesh.bindMode;sub.bind(mesh.skeleton,mesh.bindMatrix)}
   if(mesh.morphTargetInfluences)sub.morphTargetInfluences=mesh.morphTargetInfluences;
   sub.name=name;
   sub.frustumCulled=false;
   sub.layers.mask=mesh.layers.mask;
   return sub;
 }
 function ownGeometry(g){
   if(savedAttributes.has(g))return;
   savedAttributes.set(g,{inkNormal:g.attributes.inkNormal,tangent:g.attributes.tangent});
 }
 async function entry(mesh,old,axes){
   const m=catalog[old.name];
   if(!m)throw Error('Unbound Meteor material '+old.name);
   const f=m.floats,c=m.colors,kw=s=>m.keywords.includes('_USE_'+s);
   const tex=async key=>m.maps[key]?readTexture(m.maps[key].texture):empty;
   const [clean,shade,control,cap,bump,outline]=await Promise.all([
     '_MainTex','_ShadowMap','_ShadingControlMap','_MatCapMap','_NormalMap','_OutlineZOffsetMask'
   ].map(tex));
   if(clean===empty)throw Error('Missing base texture '+old.name);
   const cat=/hair_/i.test(m.name)?'hair':/eye[LR]?_|face_/i.test(m.name)?'face':'body';
   const skin=cat==='face',face=kw('FACE_SHADING'),offset=m.name.includes('face_Offset');
   const blend=m.alpha==='BLEND',clip=m.alpha==='MASK'||kw('ALPHACLIP');
   const v=(name,d=[1,1,1])=>vec(...(c[name]||d).slice(0,3));
   ownGeometry(mesh.geometry);
   const tangent=kw('NORMALMAP')&&await rebuildTangents(T,mesh.geometry,options.mikk??api.mikk);
   const uniforms={
    faceAlpha:u(f._GlobalOpacity??.2),baseAlpha:u(c._BaseColor?.[3]??1),useKey:u(kw('MAIN_LIGHT_COLOR')),
    maskMode:u(f._SpecularMaskMode||0),
    ctlRange:u(new T.Vector4(f._ShadingControlLowPoint??0,f._ShadingControlMidPoint??.5,f._ShadingControlBlendLimit??0,f._ShadingControlBias??1)),
    faceBias:u(vec(f._ShadingLightBias??1,f._ShadingShadowBias??1,f._ShadingShadowLightBias??0)),
    blendModes:u(vec(f._SpecularColorBlendMethod||0,f._RimLightColorBlendMethod||0,f._MatCapBlendMethod||0)),
    inkStyle:u(vec(f._OutlineColorMode??0,f._OutlineColorBlendMethod??0,f._OutlineColorRatio??1)),...state,...axes,baseMap:u(clean),shadeMap:u(shade===empty?clean:shade),controlMap:u(control),capMap:u(cap),bumpMap:u(bump),edgeMap:u(outline),
    params:u(new T.Vector4(f._CelShadeMidPoint??-.3,f._CelShadeSoftness??.03,f._SpecularSoftness??.3,f._RimLightBias??.85)),
    lobes:u(new T.Vector4(f._RimLightPower||0,0,0,0)),flags:u(new T.Vector4(+kw('SHADING_CONTROL'),+face,+skin,f._RimLightSoftness||.1)),
    shadowColor:u(v('_ShadowColor')),specColor:u(v('_SpecularColor')),rimColor:u(v('_RimLightFrontColor')),baseTint:u(v('_BaseColor')),
    normalGain:u(0),capBlur:u(f._MatCapBlurLevel||0),width:u(1),zBias:u(f._OutlineZOffset||0),inkColor:u(v('_OutlineColor')),
    clipLevel:u(clip?f._GlobalOpacity??.5:0),opacity:u(blend?f._GlobalOpacity??1:-1),
    shadeScale:u(1),shadowGain:u(1),glow:u(kw('EMISSION')?f._EmissivePower||0:0)};

   uniforms.rimBack=u(v('_RimLightBackColor'));uniforms.rimSide=u(new T.Vector2(.5,.15));
   const shared={uniforms,vertexShader:vert,skinning:!!mesh.isSkinnedMesh,
     morphTargets:!!mesh.morphTargetInfluences,toneMapped:false};
   const main={...shared,name:m.name,defines:tangent?{TBN_ATTR:1}:{},fragmentShader:frag,
     side:blend||f._Cull===0?T.DoubleSide:f._Cull===1?T.BackSide:T.FrontSide,transparent:blend,depthWrite:!blend};
   const material=new T.ShaderMaterial(main);
   // Other hosts may inspect .map for avatar thumbnails.
   material.map=old.map||clean;
   let shell,offsetMat,weighted;
   if(kw('OUTLINE_MASK')&&outline!==empty){
     if(!mesh.geometry.attributes.inkNormal)smoothShell(T,mesh.geometry,m.name);
     shell=new T.ShaderMaterial({...shared,name:m.name+'_Ink',defines:{INK:1},fragmentShader:ink,side:T.BackSide});
   }
   if(offset){
     offsetMat=new T.ShaderMaterial({...shared,name:m.name+'_Offset',defines:{FACE_OFFSET:1},
       fragmentShader:offsetFrag,side:T.FrontSide,depthWrite:true,blending:T.CustomBlending,
       blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});
   }
   if(blend){
     weighted=new T.ShaderMaterial({...main,name:'Weighted '+m.name,glslVersion:T.GLSL3,
       defines:{...main.defines,WEIGHTED:1},depthTest:false,blending:T.CustomBlending,
       blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor});
   }
   const order=m.queue>=0?m.queue:blend?3000:clip?2450:offset?2010:2000;
   const e={mesh,old,m,material,weighted,offsetMat,shell,uniforms,cat,kw,order};
   entries.push(e);
   return e;
 }
 // Finish loading before mutating any host materials. A rejected texture
 // cannot leave the first few actors on a different rendering path.
 const tasks=[];
 for(const actor of actorList){
   const head=actor.byName.Head;
   const axes={frontAxis:u(vec(0,0,1)),rightAxis:u(vec(-1,0,0))};
   actor.group.updateWorldMatrix(true,true);
   const rest=(options.headRest?.get(head)?.clone()||head.getWorldQuaternion(new T.Quaternion())).invert();
   actors.push({axes,head,rest,rotation:new T.Quaternion()});
   for(const mesh of actor.skins){
     const old=mesh.material, list=[].concat(old);
     const part={mesh,old,order:mesh.renderOrder,entries:[],children:[]};
     parts.push(part);
     list.forEach((mat,i)=>tasks.push(entry(mesh,mat,axes).then(e=>{part.entries[i]=e})));
   }
 }
 const loaded=await Promise.allSettled(tasks);
 const failed=loaded.find(x=>x.status==='rejected');
 if(failed){dispose();throw failed.reason}
 for(const part of parts){
   const {mesh,entries:list,children}=part;
   const select=key=>Array.isArray(part.old)?list.map(e=>e[key]):list[0][key];
   part.current=mesh.material=select('material');
   part.queue=mesh.renderOrder=Math.min(...list.map(e=>e.order));
   for(const [key,order] of [['shell',2499],['offsetMat',2501],['weighted',3000]]){
     if(!list.some(e=>e[key]))continue;
     const child=attach(mesh,select(key),mesh.name+'_'+key);
     child.renderOrder=order;
     children.push(child);
     if(key==='weighted'){
       child.matrixAutoUpdate=false;
       transparentScene.add(child);
       overlays.push({mesh,child,list});
     }else mesh.add(child);
   }
 }
 function update(light={},cfg=options){
   state.lightDir.value.fromArray(light.direction||[-.55,.38,.78]).normalize();
   state.ambient.value.fromArray(cfg.ambient??[.48,.48,.5]);
   state.keyColor.value.fromArray(light.color||[1,1,1]).multiplyScalar(light.intensity??1);
   const fill=cfg.fill;
   if(fill){
     const primary=Math.max(.001,state.keyColor.value.x);
     state.lightDir.value.multiplyScalar(primary).addScaledVector(directions.fromArray(fill.direction).normalize(),fill.intensity*fill.color[0]).normalize();
     state.keyColor.value.addScaledVector(directions.fromArray(fill.color),fill.intensity);
   }else state.keyColor.value.addScalar(.28);
   // The simulator can extend facial morph sets when another song loads.
   // Its replacement buffer geometry shares positions but has a new VAO.
   for(const {mesh,children} of parts)for(const child of children){
     if(child.geometry!==mesh.geometry){
       ownGeometry(mesh.geometry);
       child.geometry=mesh.geometry;
     }
     child.morphTargetInfluences=mesh.morphTargetInfluences;
     child.layers.mask=mesh.layers.mask;
   }
   for(const {head,axes,rest,rotation} of actors){
     // Both project rigs mirror X. Remove the bind-pose rotation independently.
     head.getWorldQuaternion(rotation).multiply(rest);
     axes.frontAxis.value.set(0,0,1).applyQuaternion(rotation);
     axes.rightAxis.value.set(-1,0,0).applyQuaternion(rotation);
   }
  for(const {uniforms:g,shell,offsetMat,cat,m,kw} of entries){
   const f=m.floats,part=light[cat]||{};
   const val=k=>part[k]??f['_'+k]??0;
   g.params.value.set(val('CelShadeMidPoint'),val('CelShadeSoftness'),val('SpecularSoftness'),val('RimLightBias'));
   g.flags.value.w=val('RimLightSoftness');
   g.rimColor.value.fromArray(part.RimLightFrontColor||m.colors._RimLightFrontColor||[.5,.5,.5]);
   g.rimBack.value.fromArray(part.RimLightBackColor||m.colors._RimLightBackColor||[.5,.5,.5]);
   g.rimSide.value.set(val('RimLightFrontBackMidPoint'),Math.max(.01,val('RimLightFrontBackSoftness')));
   g.specColor.value.fromArray(part.SpecularColor||m.colors._SpecularColor||[.4,.4,.4]);
   g.shadowColor.value.fromArray(part.ShadowColor||m.colors._ShadowColor||[1,1,1]);
   g.glow.value=kw('EMISSION')?clamp(light.eyesEmissivePower??f._EmissivePower??0,0,5):0;
   g.shadeScale.value=kw('SHADING')?(cfg.shade??1):0;
   g.shadowGain.value=clamp(part.ShadowPower??f._ShadowPower??1,0,1);
   g.lobes.value.set(kw('RIMLIGHT')?val('RimLightPower')*(cfg.rim??1):0,kw('SPECULAR')?val('SpecularPower')*(cfg.detail??1):0,kw('MATCAP')?val('MatCapPower')*(cfg.detail??1):0,0);
   g.normalGain.value=kw('NORMALMAP')?(f._NormalMapPower||0)*(cfg.detail??1):0;
   if(shell){
     g.width.value=val('OutlineWidth')*(cfg.line??1);
     shell.visible=g.width.value>.01;
   }
   if(offsetMat)offsetMat.visible=cfg.faceOffset!==false;
  }
 }
 let enabled=true;
 function setEnabled(value){
   if(enabled===value)return;
   enabled=value;
   for(const part of parts){
     part.mesh.material=value?part.current:part.old;
     part.mesh.renderOrder=value?part.queue:part.order;
     for(const child of part.children)child.visible=value;
   }
 }
 function beginOpaque(){
   for(const {list} of overlays)for(const e of list)if(e.weighted)e.material.visible=false;
 }
 function endOpaque(){
   for(const {list} of overlays)for(const e of list)if(e.weighted)e.material.visible=true;
 }
 function drawTransparent(renderer,camera,depth){
   state.geometryDepth.value=depth;
   for(const {mesh,child} of overlays){
     let object=mesh;
     while(object&&object.visible)object=object.parent;
     child.visible=!object;
     child.layers.mask=mesh.layers.mask;
     child.matrix.copy(mesh.matrixWorld);
     child.matrixWorldNeedsUpdate=true;
   }
   renderer.render(transparentScene,camera);
 }
 function dispose(){
   for(const {mesh,old,order,children} of parts){
     mesh.material=old;
     mesh.renderOrder=order;
     for(const child of children)child.parent?.remove(child);
   }
   for(const {material,weighted,offsetMat,shell} of entries){
     for(const m of [material,weighted,offsetMat,shell])m?.dispose();
   }
   for(const [g,before] of savedAttributes)for(const key of Object.keys(before)){
     if(!before[key])g.deleteAttribute(key);
   }
   empty.dispose();
 }
 return {actors,entries,overlays,setEnabled,update,state,beginOpaque,endOpaque,drawTransparent,dispose};
};
})();
