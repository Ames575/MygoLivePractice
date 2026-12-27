// Meteor material stages for the project's Three.js r128 shader chunks.
// Input color textures are unpremultiplied sRGB. Control and normal maps are data.
(() => {
'use strict';
const api=window.MygoMeteor ||= {};
const vert=`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
varying vec2 vUV;

varying vec3 vN;
varying vec3 vP;
#ifdef TBN_ATTR
  attribute vec4 tangent;
  varying vec3 vT;
#endif
#ifdef INK
 attribute vec3 inkNormal;
 uniform vec2 screenSize;
 uniform float width;
 uniform float zBias;
 uniform sampler2D edgeMap;
#endif
void main(){
 vUV=uv;
 #include <beginnormal_vertex>
 #include <morphnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <morphtarget_vertex>
 #include <skinning_vertex>
 #include <project_vertex>
 vP=mvPosition.xyz;

 vN=normalize(normalMatrix*objectNormal);
 #ifdef TBN_ATTR
 vec3 t=tangent.xyz;
 #ifdef USE_SKINNING
 t=mat3(skinMatrix)*t;
 #endif
 vT=normalize(mat3(modelViewMatrix)*t);
 #endif
 #ifdef INK
 vec3 norm=inkNormal;
 #ifdef USE_SKINNING
 norm=mat3(skinMatrix)*norm;
 #endif
 vec3 edgeN=normalize(normalMatrix*norm);
 float range=min(-vP.z,1.);
 float fovy=degrees(2.*atan(1./abs(projectionMatrix[1][1])));
 float scale=isPerspectiveMatrix(projectionMatrix)?range*fovy:50.*min(1.,1./abs(projectionMatrix[1][1]));
 vec3 expanded=vP+edgeN*(.000015*width*scale);
 gl_Position=projectionMatrix*vec4(expanded,1.);
 float push=.0001+.1*zBias*texture2D(edgeMap,vUV).a;
 vec4 z=projectionMatrix*vec4(expanded.xy,expanded.z-push,1.);
 gl_Position.z=z.z*gl_Position.w/z.w;
 #elif defined(FACE_OFFSET)
 // Move depth only. Preserve the original pixel position, including through the fringe.
 vec4 z=projectionMatrix*vec4(vP.xy,min(vP.z+.05,-.001),1.);
 gl_Position.z=z.z*gl_Position.w/z.w;
 #endif
}
`;
const ink=`
varying vec2 vUV;
uniform sampler2D baseMap,shadeMap,edgeMap;
uniform vec3 inkColor,inkStyle;
void main(){
 vec3 c=inkStyle.x<.5?sRGBToLinear(texture2D(shadeMap,vUV)).rgb:
        (inkStyle.x<1.5?sRGBToLinear(texture2D(baseMap,vUV)).rgb:sRGBToLinear(texture2D(edgeMap,vUV)).rgb);
 vec3 line=inkColor;
 if(inkStyle.y==3.)line=c*inkColor;
 if(inkStyle.y==4.)line=max(vec3(0.),vec3(1.)-(1.-c)/max(inkColor,vec3(.00001)));
 gl_FragColor=vec4(line*inkStyle.z,1.);
 #include <encodings_fragment>
}`;
const offsetFrag=`
varying vec2 vUV;
uniform sampler2D baseMap;
uniform vec3 baseTint,ambient;
uniform float faceAlpha;
void main(){
 gl_FragColor=vec4(sRGBToLinear(texture2D(baseMap,vUV)).rgb*baseTint*ambient,faceAlpha);
 #include <encodings_fragment>
}`;
const frag=`
#include <common>
varying vec3 vN,vP;
varying vec2 vUV;

uniform sampler2D baseMap,shadeMap,controlMap,bumpMap,capMap;
uniform vec3 lightDir,keyColor,shadowColor,rimColor,specColor,frontAxis,rightAxis,baseTint;
uniform vec4 lobes,params,flags;
uniform float normalGain,capBlur,clipLevel,opacity,glow,shadowGain,shadeScale;
uniform sampler2D geometryDepth;
uniform vec2 screenSize;
uniform vec3 rimBack;
uniform vec2 rimSide;
#ifdef TBN_ATTR
varying vec3 vT;
#endif
#ifdef WEIGHTED
layout(location=0) out highp vec4 accumulation;
layout(location=1) out highp vec4 transmission;
#endif
uniform vec3 ambient,faceBias,blendModes;
uniform vec4 ctlRange;
uniform float maskMode,baseAlpha;
uniform bool useKey;
vec3 sampleCap(vec2 uv){
 #if __VERSION__ >= 300
  return sRGBToLinear(textureLod(capMap,uv,capBlur)).rgb;
 #else
  return sRGBToLinear(texture2D(capMap,uv,capBlur)).rgb;
 #endif
}
vec3 detailed(vec3 n){
 #ifdef TBN_ATTR
 vec3 t=vT-n*dot(vT,n);
 if(dot(t,t)<1.e-8)return n;
 t=normalize(t);
 // Mirroring X during export reverses the cross product. The sampled Y is still in the source basis.
 vec3 b=cross(t,n);
 vec3 map=(texture2D(bumpMap,vUV).rgb-.5)*2.;
 return normalize(mix(n,mat3(t,b,n)*map,normalGain));
 #else
 return n;
 #endif
}
// Modes present in this material catalog: normal, add and screen.
vec3 blendColor(vec3 c,vec3 sampleColor,float mode,float amount){
 vec3 b=clamp(sampleColor,0.,1.);
 if(mode==1.)return c+amount*b;
 if(mode==7.)return c+amount*b*(1.-c);
 return mix(c,b,amount);
}
float band(float value,float high,float soft){
 return smoothstep(high-max(soft,.0001),high,value);
}
float litBand(vec3 n,vec3 l,float red){
 float bias=1.-saturate((red-ctlRange.x)/max(.0001,ctlRange.y-ctlRange.x));
 float gate=ctlRange.z<.001?1.:saturate(red/max(ctlRange.z,.0001));
 float shift=-bias*ctlRange.w;
 if(flags.y>.5){
  vec3 worldN=n*mat3(viewMatrix);
  vec2 h=lightDir.xz/max(.0001,length(lightDir.xz));
  vec2 right=rightAxis.xz/max(.0001,length(rightAxis.xz));
  vec2 front=frontAxis.xz/max(.0001,length(frontAxis.xz));
  float side=step(0.,dot(worldN.xz,right));
  float sunSide=step(0.,dot(h,right));
  float high=saturate((red-ctlRange.y)/max(.0001,1.-ctlRange.y));
  float away=high*faceBias.x-bias*faceBias.y;
  float toward=bias*faceBias.z;
  float oblique=1.-pow(saturate(abs(dot(h,front))),5.);
  shift=oblique*mix(toward,away,abs(side-sunSide));
 }
 float lo=params.x-params.y;
 return gate*smoothstep(lo,max(lo+.0001,params.x+params.y),dot(n,l)+shift);
}
void main(){
 vec4 raw=sRGBToLinear(texture2D(baseMap,vUV));
 if(raw.a*baseAlpha<clipLevel)discard;
 float alpha=opacity<0. ? 1. : clamp(raw.a*baseAlpha,0.,1.);
 vec3 base=raw.rgb*baseTint;
 vec4 painted=sRGBToLinear(texture2D(shadeMap,vUV));
 vec3 shade=painted.rgb;
 vec3 N=normalize(vN);
 vec3 V=normalize(-vP);
 float facing=saturate(dot(N,V));
 vec3 col=base;

 vec4 mask=flags.x>.5?texture2D(controlMap,vUV):vec4(1.);
   if(normalGain>0.)N=detailed(N);
   vec3 L=normalize(mat3(viewMatrix)*lightDir);
   float ndl=dot(N,L),halfLambert=ndl*.5+.5;
   float front=gl_FrontFacing?1.:0.;
   float sun=litBand(N,L,mask.r);

   vec3 dark=mix(raw.rgb,shade,shadowGain)*saturate(shadowColor);
   vec3 illumination=useKey?max(ambient,saturate(keyColor)):ambient;
   col=mix(base,mix(dark,base,sun*front),shadeScale)*illumination;
   col+=raw.rgb*(saturate(glow)*exp2(clamp(glow,0.,5.))*painted.a);
   float shine=0.,edge=0.;
   if(lobes.y>0.){
     vec3 H=normalize(L+V);
     float d=dot(N,H)*.5+.5;
     float threshold=1.-pow(min(.95,lobes.y),5.);
     float g=mix(mask.g,1.,maskMode);
     shine=band(d*g,threshold,params.z*.05)*mix(1.,mask.g,maskMode)*sun;
     col=blendColor(col,specColor,blendModes.x,shine);
   }
   if(lobes.x>0.){
     float d=saturate(params.w-dot(N,V));
     float limit=1.-pow(d,exp2(3.*(1.-lobes.x)));
     edge=band(d,limit,flags.w)*mask.b*front;
     float k=smoothstep(rimSide.x-rimSide.y,rimSide.x+rimSide.y,halfLambert);
     col=blendColor(col,mix(rimBack,rimColor,k),blendModes.y,edge);
   }
   if(lobes.z>0.){
     vec2 mc=vN.xy*.5+.5;
     vec3 cap=sampleCap(mc);
     col=blendColor(col,cap,blendModes.z,mask.a*lobes.z);
   }
 #ifdef WEIGHTED
 if(gl_FragCoord.z>texture2D(geometryDepth,gl_FragCoord.xy/screenSize).r+.000001)discard;
 float shape=.005*gl_FragCoord.z*gl_FragCoord.w;
 float hot=max(col.r,max(col.g,col.b));
 float energy=max(alpha,min(1.,hot*alpha));
 // A common scale cancels on resolve and keeps RGBA16F sums finite.
 float w=alpha*energy*max(.01,.03/(.00001+pow(shape,4.)))/32.;
 accumulation=vec4(col*w,1.);
 transmission=vec4(0.,w,w,alpha);
 #else
 gl_FragColor=vec4(max(col,vec3(0.)),alpha);
 #include <encodings_fragment>
 #endif
}`;
api.shaders=Object.freeze({vert,frag,ink,offsetFrag});
})();
