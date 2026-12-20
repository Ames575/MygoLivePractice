// All keys are presentation frames, independent of the tempo and the 38 ms attack correction.
createLiveCamera=function(T,camera,cast,root,score,stageRoot){
 const V=(...p)=>new T.Vector3(...p), {lerp,smoothstep:ss,clamp}=T.MathUtils;
 const edit=liveEdit,eye=V(),aim=V(),up=V(0,1,0);
 const at=(o)=>o.getWorldPosition(V());
 // A fixed stage. The rear camera looks out across the floor rather than through the kit.
 // @empty
 // A dim proscenium gives the distant shots a fixed horizon. Keep it
 // outside the camera path and do not scale the band with the framing.
 const hall=new T.Group();root.add(hall);
 const box=(w,h,d,x,y,z,color)=>{
   const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}));
   m.position.set(x,y,z);hall.add(m);
 };
 for(const sign of [-1,1]){
   box(1.6,9,8,sign*9.65,3,-2,0x18131b);
   for(let i=0;i<18;i++)box(.047,8,.05,sign*(8.92+i*.084),3,2.05,0x32272b);
   for(let i=0;i<6;i++)box(.13,.13,.08,sign*(8.89-i*.14),6.14-i*.14,1.91,0xfed492);
 }
 box(20.92,.45,8,0,7.25,-2,0x2e2729);
 box(26,5,1,0,9.98,1,0x070914);
 for(const z of [-5,-2.3,.4]) {
   box(17.75,.28,2.45,0,6.95,z,0x443537);
   for(let x=-6;x<=6;x+=3) box(.31,.05,.28,x,6.795,z,0xffdfa4);
 }
 const lamps=[],sills=[],directional=[];
 // Dimmer chases on the rear truss, with a warm wash for the full band.
 const wash=new T.Group();root.add(wash);
 const bulbs=[],colors=[new T.Color(),new T.Color(),new T.Color()];

 const tex=document.createElement('canvas');tex.width=tex.height=96;
 const g=tex.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48);
 for(const [n,a] of [[0,1],[.08,.84],[.24,.29],[.55,.07],[1,0]])r.addColorStop(n,'rgba(255,255,255,'+a+')');
 g.fillStyle=r;g.fillRect(0,0,96,96);const texture=new T.CanvasTexture(tex);
 const railMat=new T.MeshBasicMaterial({color:0x101322});
 for(const h of [.75,2.28]){
   const rail=new T.Mesh(new T.BoxGeometry(19,.062,.09),railMat);rail.position.set(0,h,-6.62);wash.add(rail);
   for(let i=-13;i<=13;i++) {
    const x=i*.68;
    const l=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false,blending:T.AdditiveBlending}));
    l.position.set(x,h,-6.51);l.scale.setScalar(h>1?1.73:1.15);
    const dot=new T.Mesh(new T.SphereGeometry(.064,12,7),new T.MeshBasicMaterial());
    dot.position.set(x,h,-6.49);wash.add(dot,l);bulbs.push({i,h,l,dot});
   }
 }
 for(const x of [-8,-5.46,-2.72,2.72,5.46,8]){
    const pole=new T.Mesh(new T.BoxGeometry(.063,4,.075),railMat);
    pole.position.set(x,2,-6.66);wash.add(pole);
 }
 const wall=[];stageRoot.traverse(o=>{
   if(o.material?.uniforms?.back&&!o.material.uniforms.brand){
      const shader=o.material;
      shader.uniforms.amber={value:0};wall.push(shader.uniforms.amber);
      shader.fragmentShader='uniform float amber;\n'+shader.fragmentShader.replace('gl_FragColor=vec4(c*','c=mix(c,c.bgr*vec3(1.04,.62,.98)+vec3(.016,.012,.029),amber);gl_FragColor=vec4(c*');
   }
 });
 stageRoot.traverse(o=>{
  if(o.isDirectionalLight)directional.push(o);
  if(o.isSprite)(o.scale.x>1?lamps:sills).push(o);
 });
 const beams=[];stageRoot.traverse(o=>{if(o.material?.uniforms?.color?.value?.isColor)beams.push(o)});
 const upWhite=new T.Color(0xffffff),hot=new T.Color(0xff914f),pink=new T.Color(0xff397c),cold=new T.Color(0x348dff),blue=new T.Color(0x526bff);
 // The rear practical comes into view between grille and sleeve in shots 64 and 67.
 const rim=new T.Sprite(new T.SpriteMaterial({map:texture,color:0xffdea3,depthWrite:false,blending:T.AdditiveBlending}));
 rim.visible=false;root.add(rim);
 function light(t,beat,on,wide){
   rim.visible=on&&((t>=120+22/30&&t<123.6)||(t>=128+11/30&&t<130.2));
   if(rim.visible){
     rim.material.opacity=t<124?.46+.92*ss(t,123.01,123.59):1.28+.28*Math.sin(t*11);
     rim.scale.setScalar(1.55);rim.position.set(-1.91,1.22,-1.17);
   }
   wash.visible=on;
   for(const x of wall)x.value=0;
   if(!on||!wide)hall.visible=false;
   if(!on){if(directional[0])directional[0].color.set(0xfff5ed);return}
   const warm=ss(t,21.96,23.17)-ss(t,185.75,190.3)+ss(t,236.75,238.4);
   const hush=ss(t,188,191)-ss(t,235,237.4);
   const burst= Math.exp(-Math.abs(t-143.8)*2.1)+Math.exp(-Math.abs(t-237.3)*1.7);
   for(const x of wall)x.value=.81*warm;
   colors[0].copy(cold).lerp(hot,warm);colors[1].copy(blue).lerp(pink,warm);colors[2].copy(cold).lerp(new T.Color(0xffcf87),warm);
   for(const {i,h,l,dot} of bulbs){
      const power=(.74+.19*Math.sin(beat*Math.PI*.5+i*.71)+burst*.22)*(1-hush*.68)*(.21+.79*ss(t,21.82,23.17));
      l.material.color.copy(colors[Math.abs(i)%3]);l.material.opacity=power;
      dot.material.color.copy(l.material.color).lerp(upWhite,.57).multiplyScalar(power*1.55);
   }
   for(const [i,l] of lamps.entries()){
     const color=l.material.color.copy(i%3?cold:blue).lerp(i%3?hot:pink,warm);
     l.material.opacity*=.88+burst*.4-hush*.37;
     if(beams[i])beams[i].material.uniforms.color.value.copy(color).multiplyScalar(.61+.1*Math.cos(beat*Math.PI+i)+burst*.36-hush*.37);
   }
   for(const l of sills)l.material.color.copy(cold).lerp(pink,warm);
   if(directional[0])directional[0].color.set(0xfff5ed).lerp(cold,.36*hush);
   directional.forEach(l=>l.intensity*=1-.27*hush+.11*burst);
 }
 // Per-shot starting azimuth, height offset, dolly distance, vertical coverage.
 const frame={
  Y:[.67,.13,-2.51,.94],I:[0,.05,1.82,.46],M:[-.11,.04,1.72,.61],R:[1.28,.04,1.51,.72],L:[-.19,.02,1.97,.86],
  U:[-.51,-.11,2.12,1.07],V:[-.49,.03,2.35,1.53],F:[-.7,-.18,3.4,2.27],
  B:[-.56,.29,-1.81,1.43],G:[-1.03,-.33,2.28,1.22],A:[.93,-.09,2.46,1.25],
  g:[-.43,.116,1.34,.60],a:[.66,.016,1.6,.91],K:[-.58,.09,1.74,.93],
  C:[-.88,.24,1.18,.77],D:[-1.12,1.28,1.38,1.51],J:[-2.64,-.45,4.52,2.66],
  Q:[-.94,-.61,2.64,1.93],P:[1.73,-.48,2.88,2.03]
 };
 function live(t){
   const f=t*30+1e-6;
   let k=0,j=edit.length;
   while(k+1<j){const m=(k+j)>>1;if(edit[m][0]<=f)k=m;else j=m}
   const [start,code,move,target]=edit[k],end=edit[k+1]?.[0]??score.length*30;
   const v=clamp((f-start)/(end-start),0,1),u=.43*v+.57*v*v*(3-2*v);
   const slide=move==='<'?-1:move==='>'?1:0;
   const phase=u-.5,zoom=(move==='+'?-1:move==='-'?1:0);
   const ratio=camera.aspect;
   let span,roll=0;hall.visible=false;
   if(target==='All'){
     const high=code==='H',sweep=slide*phase;
     const push=zoom*phase;
     aim.set(.34*sweep,1.38+.57*push,-1.05);
     eye.set((high?((k%2?1:-1)*3.5):.18)+(high?4.7:3.3)*sweep,high?3.38+1.12*phase:2.22+.72*push,11.4+3.4*push);
     span=Math.max(5.65,10.75/ratio)*(1.15+push*.29);
     if(code==='S'){
       // Guitar at camera left, vocal upstage right. No front wide fallback.
       eye.set(-6.16+.49*u,1.23,4.44-.49*u);
       aim.set(-1.72+.06*u,1.03,-.31);span=Math.max(2.73,4.94/ratio);
       if(t>170){eye.set(-7.7,1.3,3.7);aim.x=-1.55;span=3.52}
     }else if(code==='X'||t<.8||(t>23&&t<23.87)||(t>72.9&&t<75.41)||(t>143.7&&t<148.77)||(t>237.1&&t<241.4)){
       hall.visible=true;
       eye.set(.08,4.56,21.7-1.4*u);aim.set(0,3.29,-1.13);
       span=Math.max(10.5,18.6/ratio)*(code==='X'?1.86:1.15-.10*u);
       roll=code==='X'?-.32*(1-ss(t,91.32,92.97)):t>72&&t<76?-.11*u:0;
     }
     if(t>294&&t<300){eye.set(.14,2.36,13);aim.set(0,1.65,-.53);span=Math.max(6.79,12.7/ratio)}
     if(start===3708){
       eye.set(.05,2.68,12.2-.43*u);aim.set(0,1.93,-.55);span=Math.max(5.75-.15*u,10.7/ratio);
     }
     if(t>=310){
       // Reproject the reconstructed hips, necks and supporting toes. The
       // track is continuous through both numbered sections 129 and 130.
       const pan=ss(t,310,316.24);eye.set(-7-.23*pan,1.235,-2.8);
       aim.set(.2,1.251+.091*pan,-1.614+.010*pan);span=Math.max(3.36,5.973/ratio);
     }
   }else{
     const c=cast[target],b=c.byName;
     const [ax,ay,az,h]=frame[code];
     const head=at(b.Head),chest=at(b.Spine2);
     if(target==='Tomori'){
       aim.copy(head).lerp(chest,({Y:.74,I:1,M:.14,R:.21,L:.48,U:.67,V:1,F:1.56,B:1.06})[code]);
       aim.y+=.042;
       if('ULRM'.includes(code)){
        const hand=at(b.RHand);
        aim.x+=clamp(hand.x-head.x,-.56,.56)*.23;
        aim.y+=clamp(hand.y-head.y,0,.5)*.33;
       }
     }else if(target==='Taki'){
       aim.copy(head).lerp(chest,code==='D'?.84:.42);
       aim.z+=code==='D'?.26:.09;
     }else if(code==='g'){
       aim.copy(at(b.RHand)).lerp(at(b.LHand),.50).lerp(c.mark.clone().add(V(.12,.985,.2)),.53);
     }else{
       aim.copy(head).lerp(chest,'aK'.includes(code)?.58:1);
       aim.x+=.08;aim.z+=.045;
       if('PQJ'.includes(code))aim.copy(t>294?c.group.position:c.mark).add(V(.065,code==='J'?.96:1.16,.10));
     }
     const depth=1+zoom*.14*phase;
     eye.copy(aim).add(V(ax+slide*phase*(code==='B'?1.15:.81),ay-.085*phase,az*depth));
     const breathe=1+zoom*.25*phase;
     span=h*breathe;
     if(code==='U'&&t>=276){
       span=1.02-.27*ss(t,279.5,281)+.14*ss(t,284.1,285.7);
       aim.y-=.019;eye.x=aim.x-1.22+.34*u;
     }
     if(code==='R'&&t>255)eye.x=aim.x-1.09;
     // @empty
     if(code==='L'&&t>305){
       const [drift]=codaKeys.curve([[9169,0],[9190,.005],[9207,.105],[9226,.199],[9248,.171],[9266,.073],[9299,.006]],t*30);
       eye.set(head.x-.13-drift*.4,1.46,head.z+1.88);aim.x-=drift;aim.y+=.087;
       span=.596+.076*ss(t,306.3,308.28);
     }
     if(code==='P'){eye.x=aim.x-2.78-.62*u;eye.z=aim.z+1.17-1.41*u;span=1.75}
     if(code==='Q'&&t>300){aim.y+=.07;span=1.74;eye.x=aim.x-1.32+1.98*u}
     if(code==='G'&&t<4)span=1.52-.34*u;
     if(code==='M'||code==='L'||code==='R'){
       const h0=head.clone().add(V(0,.086,0)).y;
       aim.y=Math.max(aim.y,h0+.198-.50*span);
     }
     if(code==='K'&&t<223){aim.y+=.075;eye.x=aim.x+.26;span=.86}
     if(code==='R'&&t>200&&t<210)aim.x+=.14;
     if(code==='R'&&t>=93&&t<97)span+=.21;
     if(code==='U'&&t>=276){
       eye.x=aim.x-1.43+.11*u;aim.x+=.13;aim.y+=.017;
       span=.67-.135*ss(t,279.38,280.04)+.082*ss(t,284.32,285.11)
     }
     if(code==='Y'){
       aim.copy(head).add(V(.093-.18*u,-.088,.027));eye.copy(aim).add(V(-.72+.1*u,.17,-2.48));
       span=.892;
     }
     if(code==='F'&&t>79&&t<81)roll=-.54+.04*u;
     if(code==='B'&&t>85&&t<86.56)span=2.11+.53*u;
     if(code==='B'&&t>96&&t<98)eye.x=aim.x-.92;
     if(code==='I'){aim.copy(at(b.Spine2)).add(V(0,.029,.10));eye.copy(aim).add(V(-.15,.03,1.88));span=.414+.061*u}
     if(code==='G'||code==='A')aim.y+=.054;
     if(code==='Q'&&t>184&&t<192){
       const shift=ss(t,186.2,188.9),up=ss(t,188.88,189.74),down=ss(t,190.98,191.57);
       aim.copy(c.mark).add(V(.037,1.12+.161*shift+.024*up-.071*down,.112));
       eye.copy(aim).add(V(-1.12-1.04*shift,-.49-.16*shift,2.63-.91*shift));
       span=1.31-.21*shift+.081*up;
     }
     if(code==='L'&&t>=13&&t<23){
       const settle=ss(t,16.74,18.17);
       span=.69-.228*ss(t,13.7,18.3);
       aim.y+=.055;aim.x-=.072;
       aim.lerp(V(-.082,1.337,.07),settle);
       eye.lerp(V(-.024,1.409,2.06),settle);
     }
     if(code==='U'&&t>52&&t<56){aim.x-=.105;eye.x=aim.x+.10;aim.y+=.054;span=.69}
     if(code==='L'&&t>43&&t<48){
       const pan=ss(t,45.79,46.84);
       aim.set(-.074,1.235-.288*pan,.11);eye.set(-.04,1.48-.23*pan,2.59);span=.73;
     }
     if(code==='L'&&t>80&&t<83){
       aim.set(-.137,1.226,.10);eye.set(-.09,1.32,2.75);span=.671;
     }
     if(code==='M'&&t>88&&t<92){aim.set(-.05,1.336-.07*ss(t,90.48,91.01),.09);eye.set(-.04,1.42,2.64);span=.464}
     if(code==='R'&&t>93&&t<96.24){
       const pan=ss(t,93.15,93.87)-ss(t,94,94.94);
       aim.y=1.346-.165*pan;eye.y=1.44-.17*pan;eye.x=aim.x-.265;aim.x-=.027;span=.486;
     }
     if(code==='G'&&t>118&&t<121){eye.x=aim.x+.19-.28*u;eye.y=aim.y+.085;aim.y+=.058;span=1.04}
     if(code==='G'&&((t>75&&t<76.6)||(t>97&&t<98.41)||(t>135.8&&t<137.1)||t>242)){eye.x=aim.x+.1;eye.y=aim.y+.07}
     if(code==='a'&&t<90){eye.x=aim.x-.85;eye.y=aim.y+.08;span=.741}
     if(code==='K'&&t>266){eye.x=aim.x+.34;eye.y=aim.y+.11}
     if(target==='Tomori'){
       if(start===3378){aim.copy(head).add(V(-.103,.005-.06*u,.058));eye.copy(head).add(V(-1.18,.054,1.72));span=.45+.18*u}
       if(start===3622||start===3851){
         const tight=start===3851;
         aim.copy(head).add(V(-.063,.021,.086));
         eye.copy(head).add(V(1.63+.09*u,.012,1.37));span=tight?.439-.038*u:.72-.105*u;
       }
       if(start===183){span=.50-.062*u;aim.y+=.043}
       if(start===1845){eye.x=aim.x+1.89;aim.x-=.044}
       if(start===2067){eye.x=aim.x-.21;aim.x+=.18*u}
       if(start===4950){aim.y+=.037;aim.x-=.061;span=.541}
       if(start===973){span=1.11;aim.y+=.092}
       if(start===1510){span=1.29-.19*u;aim.y+=.227}
       if([1950,2067,2141,2386].includes(start)){span=1.79-.13*u;aim.y+=.083}
       if(start===4148){span=1.03-.18*u;aim.y+=.071}
       if(start===4685||start===5247){span=.66-.115*u;aim.y+=.08}
       if(start===5528){span=1.14;aim.y+=.13}
       if(start===5914){span=1.79-.42*u;aim.y+=.085}
       if(start===6107){span=.62;aim.y+=.043}
       if(code==='L'&&t>247&&t<253){span=.573;aim.y+=.092;eye.x=aim.x-.16}
       if(start===6947){span=.516+.065*u;aim.y+=.05}
       if(start===7737){span=.46-.055*u;aim.y+=.054;aim.x+=.052}
       if(start===8206){eye.x=aim.x+1.36;span=.69+.095*u}
     }
     if(target==='Taki'){
       if([3168,9123].includes(start)){eye.copy(head).add(V(.17-.24*u,.093,1.72));aim.copy(head).add(V(.008,-.023,.045));span=.57}
       if(start===112){eye.copy(head).add(V(-.25,.09,1.53));aim.copy(head).add(V(-.055,.054,.048));span=.77}
       if(start===7242){eye.copy(head).add(V(.51,.01,1.67));aim.copy(head).add(V(.054,.034,.033));span=.50}
       if([359,2350,8123,5103].includes(start)){eye.copy(head).add(V(-1.17,.48,1.81));aim.copy(head).add(V(.014,-.162,.14));span=start===359?.89:1.16}
     }
     if(target==='Taki'&&[943,1560,5504].includes(start)){
       // Preserve the dip against a static composition. The old elevated
       // camera followed the skull and cancelled part of the downstroke.
       aim.copy(c.mark).add(V(.032,1.137,.148));
       eye.copy(aim).add(V(-1.49+.08*phase,.276,1.27));
       span=1.053;
     }
     if(code==='G'&&t>60&&t<65.1){eye.x=aim.x+.05;eye.y=aim.y+.075;aim.y+=.07;span=1.03}
     if(code==='A'&&t>58&&t<61){eye.x=aim.x-.93;aim.y+=.058;span=1.03}
     span=Math.max(span,(code==='g'?1.1:code==='D'?1.67:code==='C'?1.06:h*.91)/ratio);
   }
   camera.position.copy(eye);camera.up.copy(up);
   camera.fov=360/Math.PI*Math.atan(.5*span/aim.distanceTo(eye));camera.lookAt(aim);camera.rotateZ(roll);camera.updateProjectionMatrix();
   return {target,code,k,wide:'WBXY'.includes(code)};
 }
 return {live,light};
};
