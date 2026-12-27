// Three r128 has no WebGLMultipleRenderTargets. Keep the one version of
// Three used by the host, and pair two of its RGBA16F textures on WebGL2.
(() => {
'use strict';
const api=window.MygoMeteor ||= {};
function weightedTargets(T,renderer){
  const gl=renderer.getContext();
  const target=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const sum=target(),transmission=target();
  const clearSum=new Float32Array(4),clearTrans=new Float32Array([0,0,0,1]);
  let attached=null;
  function resize(w,h){
    sum.setSize(w,h);
    transmission.setSize(w,h);
  }
  function ready(){
    // Setting the target initializes Three's GL resources. The handles change
    // after a resize or context restoration, even when the JS objects survive.
    renderer.setRenderTarget(transmission);
    renderer.setRenderTarget(sum);
    const handle=renderer.properties.get(transmission.texture).__webglTexture;
    if(!handle)return false;
    if(handle===attached)return true;
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,handle,0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false;
    attached=handle;
    return true;
  }
  function clear(){
    renderer.setRenderTarget(sum);
    renderer.state.buffers.color.setMask(true);
    gl.clearBufferfv(gl.COLOR,0,clearSum);
    gl.clearBufferfv(gl.COLOR,1,clearTrans);
  }
  return {sum,transmission,resize,ready,clear,dispose(){sum.dispose();transmission.dispose()}};
}

api.createResolve=function(T,renderer,materials,grade,wantOIT){
  const gl=renderer.getContext();
  const hdr=renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
  const depth=renderer.capabilities.isWebGL2||renderer.extensions.has('WEBGL_depth_texture');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  const frame=new T.WebGLRenderTarget(1,1,{type});
  if(depth)frame.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const canAccumulate=hdr && wantOIT && materials.overlays.length &&
    gl.getParameter(gl.MAX_DRAW_BUFFERS)>=2 && gl.getParameter(gl.MAX_COLOR_ATTACHMENTS)>=2;
  const mrt=canAccumulate?weightedTargets(T,renderer):null;
  const target=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type});
  const flat=mrt?target():null;
  let oit=false,grading=-1;
  const rows=grade?grade.curves.byteLength/256:1;
  const table=grade?new Uint8Array(grade.curves):Uint8Array.from({length:256},(_,i)=>i);
  const curves=new T.DataTexture(table,256,rows,T.LuminanceFormat);
  curves.magFilter=curves.minFilter=T.LinearFilter;
  curves.needsUpdate=true;
  const levels=[target(),target(),target()],temp=target(),passes=[];
  const cam=new T.OrthographicCamera(-1,1,1,-1,0,2), plane=new T.PlaneGeometry(2,2);
  const vertexShader='varying vec2 p; void main(){p=uv; gl_Position=vec4(position.xy,0.,1.);}';
  function pass(source,uniforms){
    const material=new T.ShaderMaterial({vertexShader,fragmentShader:source,depthTest:false,depthWrite:false,
      uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,value])=>[k,{value}]))});
    passes.push(material);
    const mesh=new T.Mesh(plane,material);
    mesh.frustumCulled=false;
    return {uniforms:material.uniforms,draw(target){renderer.setRenderTarget(target);renderer.render(mesh,cam)}};
  }
  const composite=mrt && pass(`
    varying vec2 p;
    uniform sampler2D image,accumulation,transmission;
    void main(){
      vec4 under=texture2D(image,p);
      vec3 sum=texture2D(accumulation,p).rgb;
      vec4 weights=texture2D(transmission,p);
      vec3 over=sum/max(weights.g,.00001);
      gl_FragColor=mix(vec4(over,1.),under,clamp(weights.a,0.,1.));
    }`,{image:frame.texture,accumulation:mrt?.sum.texture,transmission:mrt?.transmission.texture});
  const blur=pass(`
    varying vec2 p;
    uniform sampler2D image;
    uniform vec2 tap;
    uniform float threshold;
    vec3 light(vec2 at) {
      vec3 v=texture2D(image,at).rgb;
      if(threshold<0.)return v;
      float l=max(v.r,max(v.g,v.b));
      float knee=threshold*.5, d=l-threshold;
      float ramp=clamp(d+knee,0.,2.*knee);
      return v*max(d,ramp*ramp/(4.*knee+.0001))/max(.0001,l);
    }
    void main(){
      vec2 d=tap, s=vec2(tap.x,-tap.y);
      vec3 sum=light(p)*4.+light(p-d)+light(p+d)+light(p-s)+light(p+s);
      gl_FragColor=vec4(sum*.125,1.);
    }`,{image:null,tap:new T.Vector2(),threshold:0});
  // The horizontal kernel samples alternate texels. Paired linear samples
  // cover the same vertical weights with five reads.
  const gaussian=pass(`
    varying vec2 p;
    uniform sampler2D image;
    uniform vec2 stepUV;
    vec3 pairAt(float i){
      return texture2D(image,p+stepUV*i).rgb+texture2D(image,p-stepUV*i).rgb;
    }
    void main(){
      vec3 sum=texture2D(image,p).rgb*.227027;
      if(stepUV.y==0.) {
        sum+=pairAt(2.)*.194595+pairAt(4.)*.121622+pairAt(6.)*.054054+pairAt(8.)*.016216;
      } else {
        sum+=pairAt(1.384615)*.316216+pairAt(3.230769)*.070270;
      }
      gl_FragColor=vec4(sum,1.);
    }`,{image:null,stepUV:new T.Vector2()});
  const combine=pass(`
    varying vec2 p;
    uniform sampler2D image,depthMap,curves,small,mid,wide;
    uniform vec2 pixel,nearFar;
    uniform vec3 focus,bloom,shade,high,brightness,lens;
    uniform vec4 vignette,vigColor,split,darkEnd,brightEnd,axis,flare,flareSize;
    uniform float curve, saturation, exposure, contrast;
    uniform bool profile;
    float lum(vec3 a){return dot(a,vec3(.2126,.7152,.0722));}
    float remap(float x){return texture2D(curves,vec2((clamp(x,0.,1.)*255.+.5)/256.,curve)).r;}
    vec3 resolve(vec2 uv) {
      vec3 base=texture2D(image,uv).rgb;
      float z=texture2D(depthMap,uv).x;
      float meters=nearFar.x*nearFar.y/(nearFar.y-z*(nearFar.y-nearFar.x));
      float radius=clamp(abs(1.-focus.x/max(meters,.025))*focus.y,0.,focus.z);
      // Smooth hard silhouette edges and limit depth blur on the focus plane.
      vec2 a=pixel*.55;
      vec3 nw=texture2D(image,uv+a).rgb;
      vec3 se=texture2D(image,uv-a).rgb;
      a.y=-a.y;
      vec3 ne=texture2D(image,uv+a).rgb;
      vec3 sw=texture2D(image,uv-a).rgb;
      float delta=abs(lum(nw-se))+abs(lum(ne-sw));
      vec3 aa=mix(base,(nw+se+ne+sw)*.25,.60*smoothstep(.12,.48,delta));
      if(radius<.36)return aa;
      vec3 sum=aa*2.;
      for(int i=0;i<12;i++){
        float phi=float(i)*2.399963;
        vec2 d=vec2(cos(phi),sin(phi))*sqrt((float(i)+.65)/12.);
        sum+=texture2D(image,uv+d*radius*pixel).rgb;
      }
      return mix(aa,sum/14.,smoothstep(.36,1.3,radius));
    }
    void main(){
      vec2 r=(p-lens.yz);
      vec2 uv=clamp(p+r*(dot(r,r)-.2)*lens.x*.21,0.,1.);
      vec3 x=resolve(uv);
      vec3 glow=texture2D(small,uv).rgb*.16+texture2D(mid,uv).rgb*.30+texture2D(wide,uv).rgb*.54;
      x=(x+glow*bloom)*exposure;
      vec2 v=(p-vignette.xy)*vec2(vigColor.w,1.);
      v*=vignette.z*1.6;
      float fall=1.-pow(max(0.,1.-dot(v,v)),max(.01,vignette.w*5.));
      x=mix(x,sRGBToLinear(vec4(vigColor.rgb,1.)).rgb,fall);
      x=mix(vec3(lum(x)),x,1.+saturation*.004);
      x=max(vec3(0.),(x-.18)*contrast+.18);
      vec3 excess=max(x-.86,vec3(0.));
      x=min(x,vec3(.86))+.14*(1.-exp(-excess/.14));
      x=LinearTosRGB(vec4(x,1.)).rgb;
      float alpha=clamp(texture2D(image,uv).a,0.,1.);
      if(!profile){gl_FragColor=vec4(x,alpha);return;}
      float l=lum(x);

      float sh=1.-smoothstep(.0,.46,l), hi=smoothstep(.54,1.,l);
      x*=1.+dot(brightness,vec3(sh,1.-sh-hi,hi))*.55;
      vec3 color=mix(shade,high,smoothstep(.05,.98,l+split.x));
      x+=.36*(color-.5)*clamp(4.*x*(1.-x),0.,1.);
      x=mix(x,vec3(remap(x.r),remap(x.g),remap(x.b)),.66);
      vec2 xy=2.*p-1.;
      float sun=.18*exp(-dot(xy-axis.zw,xy-axis.zw)*.78);
      float floorMask=.14*exp(-dot(xy-axis.xy,xy-axis.xy)*.76);
      x+=brightEnd.rgb*sun-(1.-darkEnd.rgb)*floorMask*x;
      vec2 diff=(xy-flareSize.xy)/max(vec2(.001),flareSize.zw);
      x+=flare.rgb*flare.a*exp(-dot(diff,diff));
      gl_FragColor=vec4(x,alpha);
    }`,{image:frame.texture,depthMap:frame.depthTexture||frame.texture,curves,
      small:levels[0].texture,mid:levels[1].texture,wide:levels[2].texture,
      nearFar:new T.Vector2(),pixel:new T.Vector2(),curve:0,saturation:0,exposure:1,contrast:1,profile:!!grade,
      focus:new T.Vector3(),bloom:new T.Vector3(),shade:new T.Vector3(),high:new T.Vector3(),
      brightness:new T.Vector3(),vignette:new T.Vector4(),vigColor:new T.Vector4(),split:new T.Vector4(),
      darkEnd:new T.Vector4(),brightEnd:new T.Vector4(),axis:new T.Vector4(),lens:new T.Vector3(),
      flare:new T.Vector4(),flareSize:new T.Vector4()
    });

  const resize=(w,h)=>{
    frame.setSize(w,h);
    mrt?.resize(w,h);
    flat?.setSize(w,h);
    levels.forEach((level,i)=>level.setSize(Math.ceil(w/(2<<i)),Math.ceil(h/(2<<i))));
    temp.setSize(levels[1].width,levels[1].height);
    combine.uniforms.pixel.value.set(1/w,1/h);
  };
  function profilesAt(t){
    const {profiles,events}=grade;
    let i=events.length-1;
    while(i>0&&events[i][0]>t+1e-7)i--;
    grading=i;
    return profiles[events[i][2]];
  }
  function applyGrade(g,camera,u){
    const d=g.DepthOfField,v=g.Vignette,s=g.SplitToning;
    const a=g.ShadowsMidtonesHighlights,para=g.Paraffin;
    u.curve.value=(g.curve+.5)/rows;
    const f=d.focalLength;
    const coc=f*f/(Math.max(1,d.focusDistance*1000-f)*d.aperture);
    u.focus.value.set(d.focusDistance,depth?coc*frame.height/95:0,Math.min(6,frame.height*.0055));
    u.nearFar.value.set(camera.near,camera.far);

    u.shade.value.fromArray(s.shadows);
    u.high.value.fromArray(s.highlights);
    u.split.value.x=s.balance/100;

    u.brightness.value.set(a.shadows[3],a.midtones[3],a.highlights?.[3]||0);
    u.vignette.value.set(v.center[0],1-v.center[1],v.intensity,v.smoothness);
    u.vigColor.value.set(...v.color.slice(0,3),v.rounded?frame.width/frame.height:1);
    u.darkEnd.value.fromArray(para.ParaffinDarkColor);
    u.brightEnd.value.fromArray(para.ParaffinBrightColor);
    u.axis.value.set(para.DarkPosX,para.DarkPosY,para.BrightPosX,para.BrightPosY);
    const l=g.LensDistortion,h=g.Flare;
    u.lens.value.set(l?.intensity||0,...(l?.center||[.5,.5]));
    u.flare.value.fromArray(h?.FlareColor||[0,0,0,0]);
    u.flareSize.value.set(h?.FlareCenterX||0,h?.FlareCenterY||0,h?.FlareSizeX||1,h?.FlareSizeY||1);
  }
  function finish(t,camera,light,image){
    const post=light.post||{}, u=combine.uniforms;
    grading=light.postIndex??-1;
    const g=grade&&light.grade!==false?profilesAt(t):null;
    u.profile.value=!!g;
    const b=g?.Bloom??{threshold:post.threshold??.5,scatter:post.scatter??.8,intensity:post.bloom??.85,tint:[1,1,1]};
    u.bloom.value.fromArray(b.tint).multiplyScalar(.22*b.intensity);
    u.saturation.value=post.saturation??g?.ColorAdjustments?.saturation??0;
    u.contrast.value=1+(post.contrast??0)*.004;
    u.exposure.value=2**(post.postExposure??0);
    u.image.value=image.texture;
    u.nearFar.value.set(camera.near,camera.far);
    if(g)applyGrade(g,camera,u);
    else{
      // A shared cast can leave a graded show without rebuilding its pass.
      u.focus.value.set(0,0,0);
      u.lens.value.set(0,.5,.5);
      u.vignette.value.set(post.vignetteX??.5,1-(post.vignetteY??.5),post.vignette??0,post.vignetteSmoothness??.5);
      u.vigColor.value.set(0,0,0,frame.width/frame.height);
    }
    let src=image;
    levels.forEach((level,i)=>{
      blur.uniforms.image.value=src.texture;
      blur.uniforms.threshold.value=i===0?b.threshold:-1;
      const k=i===0?.87:1.55*b.scatter;
      blur.uniforms.tap.value.set(k/src.width,k/src.height);
      blur.draw(level);
      if(i===1){
        const scale=.65+1.35*b.scatter;
        const {image,stepUV}=gaussian.uniforms;
        image.value=level.texture;
        stepUV.value.set(scale*.52/level.width,0);
        gaussian.draw(temp);
        image.value=temp.texture;
        stepUV.value.set(0,scale/temp.height);
        gaussian.draw(level);
      }
      src=level;
    });
    combine.draw(null);
  }
  function render(scene,camera,t,light){
    const old=renderer.getRenderTarget(),auto=renderer.autoClear;
    try{
      oit=!!mrt&&mrt.ready();
      renderer.autoClear=true;
      renderer.setRenderTarget(frame);
      if(oit)materials.beginOpaque();
      try{renderer.render(scene,camera)}
      finally{if(oit)materials.endOpaque()}
      if(oit){
        renderer.autoClear=false;
        mrt.clear();
        materials.drawTransparent(renderer,camera,frame.depthTexture);
        renderer.autoClear=true;
        composite.draw(flat);
      }
      finish(t,camera,light,oit?flat:frame);
    }finally{
      renderer.autoClear=auto;
      renderer.setRenderTarget(old);
    }
  }
  function dispose(){
    for(const resource of [frame,mrt,flat,...levels,temp,curves,plane,...passes])resource?.dispose();
  }
  return {resize,render,dispose,get event(){return grading},get oit(){return oit},hdr,depth};
};
})();
