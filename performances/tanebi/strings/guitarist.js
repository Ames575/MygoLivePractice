// One timing source for the full body and the pick. The ankles keep their
// authored position and orientation as the player's weight shifts.
moveGuitarist = function(T,r,t,beat,two,rotate) {
  'use strict';
  const {id,b,c,pick,list}=r;
  const {sin,cos,PI,abs,max}=Math, {smoothstep:smooth}=T.MathUtils;
  const V=(...xyz)=>new T.Vector3(...xyz),wp=o=>o.getWorldPosition(V());
  const rot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));
  const lead=id==='Raana',phase=lead?2.37:.43;
  // 7th video seconds. Pose onsets and releases interpolate across cuts.
  // Keep the authored beat and the event times untouched.
  const s=t+.038;
  const phrase=(a,b,c,d)=>smooth(s,a,b)*(1-smooth(s,c,d));
  const focus=lead?
      .63*phrase(152.53,153.04,153.84,154.36)
    + .82*phrase(165.72,166.69,168.61,169.43)
    + .7*phrase(177.65,178.41,179.68,180.78)
    + phrase(184.13,184.97,185.43,186.79):0;
  const audience=lead?phrase(171.63,172.84,174.85,175.81):
      phrase(154.78,155.45,155.66,156.12)+.72*phrase(168.8,169.31,169.73,170.4);
  const harmony=c.backing.approach(s);
  // 7th frame clock, independent of the TAB. Each clip is filtered
  // separately. Fade its contribution to zero before/after the shot,
  // and hand the full pose back to the fixed-microphone IK on approach.
  const measured=[0,0,0,0,0],frame=s*30;
  for(const [start,end,curve] of guitarPose7[id]){
    if(frame<=start-9||frame>=end+9)continue;
    const weight=(1-smooth(harmony,0,.6))*smooth(frame,start-9,start+3)*(1-smooth(frame,end-3,end+9));
    const t=Math.max(0,Math.min(curve.length-1,(frame-start)*.5));
    const i=Math.floor(t),f=t-i,pt=k=>curve[Math.max(0,Math.min(curve.length-1,i+k))];
    const a=pt(-1),b=pt(0),c=pt(1),d=pt(2);
    for(let j=0;j<5;j++){
      const m=(c[j]-a[j])*.5,n=(d[j]-b[j])*.5;
      measured[j]+=weight*.001*(b[j]+(c[j]-b[j])*f*f*(3-2*f)+f*(1-f)*((1-f)*m-f*n));
    }
  }
  // Last attack 186.71; raise the instrument as the chord sustains,
  // then return to rest during the isolated vocal. Feet remain constrained.
  const raise=lead?(.57*smooth(s,186.49,187.61)+.43*smooth(s,187.49,188.77))
      *(1-smooth(s,190.01,191.54)):0;
  const brace=lead?phrase(186.99,188.3,190.77,191.95):0;
  const {drive,push}=pick.phrasing(t);
  const wave=beat*PI;
  // Repeated accents sit on the downstrokes. The player's body settles
  // just behind the wrist, with a slower weight transfer across the phrase.
  const sway=sin(wave/4+phase+.35*sin(wave/13));
  const step=sin(wave/8+phase*.72);
  const bounce=.5+.5*cos(wave-.67+(lead?.29:0));
  const weight=(.62*sway+.38*step)*(.32+.68*drive)*(1-.73*harmony-.65*raise);
  const air=sin(t*2.22+phase);
  const drop=.004+drive*(.006+(lead?.011:.016)*bounce)+.004*push+.002*air;
  const shift=V(weight*(lead?.033:.043)+.023*focus-.027*brace,
      -drop-.012*focus-.021*brace,.009*weight-.006*drive+.018*focus+.011*brace);
  const legs=['L','R'].map(s=>{
    const thigh=b[s+'UpLeg'],knee=b[s+'Leg'],foot=b[s+'Foot'];
    const pole=wp(knee).sub(wp(thigh)).projectOnPlane(wp(foot).sub(wp(thigh)).normalize()).normalize();
    pole.x+=s==='L'?.11:-.11;
    return [thigh,knee,foot,wp(foot),pole,foot.getWorldQuaternion(new T.Quaternion())];
  });
  b.Hips.position.add(shift);
  for(const leg of legs)two(...leg);
  // Rotate the torso and strap mounts together about the lumbar spine.
  const driveBeat=drive*cos(wave-.62);
  const pitch=.012+.016*air+(lead?.071:.042)*drive+.033*driveBeat+.022*push
    +.133*focus-.09*audience-.23*brace;
  const yaw=.105*weight+.042*step+.02*push+.128*focus+.155*brace;
  const tilt=-.072*weight+.022*driveBeat-.048*focus+.043*brace;
  const q=rot(pitch+measured[0],yaw,tilt+measured[1]),pivot=wp(b.Spine).applyMatrix4(c.inv);
  c.prop.position.add(shift).sub(pivot).applyQuaternion(q).add(pivot);
  c.prop.quaternion.premultiply(q);
  // Carry the bridge upwards too; rotating the neck in isolation would
  // drag the guitar across the face and leave the fretting wrist behind.
  if(raise)c.prop.position.add(V(.028,.132,.021).multiplyScalar(raise));
  rotate(b.Spine,q);

  // A glance starts ahead of a long shift. Interpolate a continuous gaze
  // envelope to avoid snapping the face on repeated chord changes.
  let look=0;
  let i=1,j=list.length;
  while(i<j){const m=(i+j)>>1;if(list[m].t<t-.7)i=m+1;else j=m}
  for(;i<list.length&&list[i].t<t+.7;i++){
    const distance=abs(list[i].neck-list[i-1].neck);
    const near=1-smooth(abs(t-list[i].t+.12),.065,.51);
    look=max(look,near*smooth(distance,.066,.154));
  }
  const solo=lead?smooth(beat,516,523)*(1-smooth(beat,580,592)):0;
  look=(look*(1-.6*solo)+.63*solo)*(1-.96*audience-.94*harmony-.96*brace);
  const nod=drive*(lead?.086:.066)*cos(wave-1.14)+.031*air;
  const turn=(lead?-.094:.082)*sin(wave/8+.32+phase)-yaw*.47;
  const glance=.184*focus-.164*audience-.31*brace-.104*harmony;
  rotate(b.Neck,rot(.174*look+nod*(1-.68*harmony)+.025+glance*.68,
    turn+.205*look+.095*focus+.21*brace,.042*sway+.065*audience));
  rotate(b.Head,rot(.079*look+.022*drive*sin(wave-.4)+glance*.32,
    .088*look+.023*air+.092*brace,-.036*step));

  if(measured.some(x=>x)){
    rotate(b.Neck,rot(measured[2]*.64,measured[3]*.53,measured[4]*.72));
    rotate(b.Head,rot(measured[2]*.36,measured[3]*.47,measured[4]*.28));
  }
  c.backing.align(s,harmony);
  // Let the neck of the instrument move through a smaller delayed arc.
  // Applied before evaluating either arm, around the bridge in prop space.
  return (.045*sin(wave/4+phase-.96)+.019*cos(wave-1.08))*drive+.035*solo-.02*push
    -.098*focus+.036*audience+.729*raise
    +(s>294.35?codaKeys.curve(codaKeys.guitar[id],s*30)[0]*PI/180:0);
};
