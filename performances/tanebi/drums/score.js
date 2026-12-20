// GM percussion -> two hand lanes and two foot controls. All motion is
// evaluated at the score's time, including a seek into the middle of a fill.
(() => {
'use strict';
const T=window.THREE, up=new T.Vector3(0,1,0);
const {smoothstep:smooth,clamp,lerp}=T.MathUtils;
const {makeStrike,axisAt,fulcrum,length}=bandKit;
const kinds={35:'kick',36:'kick',38:'snare',40:'snare',41:'floor',43:'floor',
 42:'closed',44:'pedal',45:'mid',46:'open',47:'mid',48:'high',50:'high',
 49:'crash',51:'ride',53:'ride',57:'crash'};

function targets(kit){
 const hit=makeStrike(kit);
 // Different landing points on the same head leave room for the other
 // stick in a fast roll. +X is the drummer's left.
 return {
  open:[hit(.301,.296,1.347,-.139,.32)],
  closed:[hit(.305,.277,1.365,-.123,.25)],
  crash:[hit(-.315,.573,.092,.225,.39)],
  ride:[hit(-.477,.409,-.31,.048,.37)],
  snare:[hit(-.068,.365,.62,-.210,.37),hit(-.023,.378,-.745,-.210,.405)],
  high:[hit(.095,.531,.79,-.21,.41),hit(.142,.532,-.345,-.210,.415)],
  mid:[hit(-.145,.532,.53,-.213,.44),hit(-.101,.522,-.795,-.21,.41)],
  floor:[hit(-.350,.288,.090,-.23,.39),hit(-.292,.245,-1.31,-.22,.39)]
 };
}

// Prefer the crossed right-hand hi-hat and left-hand backbeat. A short
// dynamic program chooses sticking through runs of sixteenths and triplets.
function arrange(events,pads){
 const kicks=[],hats=[];
 let states=[{cost:0,last:[null,null]}];
 for(const e of events){
  const hits=[];
  for(const note of e.notes){
   const pitch=note.pitch,kind=kinds[pitch];
   if(!kind)continue;
   const item={t:e.t,pitch,kind};
   if(kind==='kick'){kicks.push(item);continue}
   if(kind==='open'||kind==='closed'||kind==='pedal')hats.push(item);
   if(kind!=='pedal')hits.push(item);
  }
  if(!hits.length)continue;
  const next=new Map();
  for(const state of states)for(const first of [0,1]){
   const last=state.last.slice(),stroke=[];
   let cost=state.cost;
   for(let i=0;i<hits.length;i++){
    const {kind,t}=hits[i],hand=i^first,pad=pads[kind][hand];
    if(!pad)break;
    const prev=last[hand];
    if(prev){
     const dt=t-prev.t;
     const speed=prev.pad.center.distanceTo(pad.center)/Math.max(.06,dt);
     cost+=.085*speed*speed+8*Math.max(0,1-dt/.144)**2;
    }
    if(kind==='snare'&&!hand)cost+=.56;
    if(kind==='floor'&&hand)cost+=.85;
    if(kind==='high'&&!hand||kind==='mid'&&hand)cost+=.13;
    last[hand]={...hits[i],pad,hand};
    stroke.push(last[hand]);
   }
   if(stroke.length!==hits.length)continue;
   const key=last.map(h=>h?.t).join('/');
   if(!next.has(key)||next.get(key).cost>cost)next.set(key,{last,cost,stroke,prev:state});
  }
  if(next.size)states=[...next.values()].sort((a,b)=>a.cost-b.cost).slice(0,6);
 }
 const hands=[[],[]];
 for(let s=states[0];s.prev;s=s.prev)for(const h of s.stroke)hands[h.hand].push(h);
 hands.forEach(lane=>lane.reverse());
 return {events,pads,hands,kicks,hats};
}

function plan(c,cue){
 if(c.kitScore?.events!==cue.events)
  c.kitScore=arrange(cue.events,c.kitScore?.pads||targets(c.prop));
 return c.kitScore;
}
function index(lane,time){
 let lo=0,hi=lane.length;
 while(lo<hi){
  const mid=(lo+hi)>>1;
  if(lane[mid].t>time)hi=mid;
  else lo=mid+1;
 }
 return lo;
}

function swing(lane,time,hand,home){
 const i=index(lane,time),a=lane[i-1],b=lane[i];
 const after=a?time-a.t:Infinity,before=b?b.t-time:Infinity;
 let start=a?.pad||home,end=b?.pad||home,travel,elevation,clearance=0;
 if(after+before<=.54){
  const span=after+before,u=after/span;
  travel=smooth(u,0,1);
  // Uncross early when leaving the hat, but keep the right stick above
  // the left stick's rebound until it reaches its own side of the snare.
  if((a.kind==='open'||a.kind==='closed')&&b.kind==='snare'){
   travel=smooth(u,0,.76);
   clearance=.062*Math.sin(Math.PI*u);
  }
  // In a descending roll, make room on the next head before the second
  // hand travels there. The left hand leads the return from the floor tom.
  if(a.kind==='high'&&b.kind==='mid'&&hand)travel=smooth(u,.42,1);
  if(a.kind==='high'&&b.kind==='floor'&&!hand)travel=smooth(u,0,.79);
  if(a.kind==='floor'&&b.kind==='snare')travel=hand?smooth(u,0,.5):smooth(u,.46,1);
  if(a.kind==='floor'&&b.kind==='open')travel=smooth(u,.23,1);
  const arc=Math.sin(Math.PI*.5*(u<.59?u/.59:(1-u)/.41));
  const energy=.33*start.energy+.67*end.energy;
  elevation=arc*energy*clamp(span/.174,.48,1);
 }else{
  // Rebound, lower both sticks over the snare during rests, then prepare
  // the next accent. Neither hand should hover over a cymbal for 40 bars.
  const previous=after<before,dt=Math.min(after,before);
  if(previous)end=home;else start=home;
  const active=previous?start:end;
  const release=smooth(dt,.05,.265);
  travel=previous?release:1-release;
  const arc=Math.sin(Math.PI*.5*clamp(dt/.088,0,1));
  elevation=lerp(arc*active.energy,.19,release);
 }
 const center=start.center.clone().lerp(end.center,travel);
 center.y+=.066*elevation+clearance;
 center.x+=(hand?1:-1)*.020*elevation;
 center.z+=.018*elevation;
 const yaw=lerp(start.yaw,end.yaw,travel),pitch=lerp(start.pitch,end.pitch,travel)+elevation;
 const axis=axisAt(yaw,pitch);
 // Pivot about the moving tip to keep the butt of the left stick inside
 // the hi-hat rim as the forearm comes up to the high tom.
 if(hand&&a?.kind!==b?.kind&&(a?.kind==='high'||b?.kind==='high')){
  center.addScaledVector(axis,fulcrum);
  axis.copy(axisAt(yaw+.09*Math.sin(Math.PI*travel),pitch));
  center.addScaledVector(axis,-fulcrum);
 }
 return {center,axis};
}

playScoreKit=function(c,beat,t,grip,cue){
 const {hands,pads}=plan(c,cue);
 for(let i=0;i<2;i++){
  const {center,axis}=swing(hands[i],cue.time,i,pads.snare[i]);
  const stick=c.sticks[i];
  stick.position.copy(center).addScaledVector(axis,fulcrum-length/2);
  stick.quaternion.setFromUnitVectors(up,axis);
  grip(i?1:-1,center,axis,0);
 }
};

// Rise relative to the original 92 mm ankle target. Keep the heel at the
// pedal surface while lifting the toes, then press exactly on the kick.
scorePedal=function(c,cue,side){
 const kit=plan(c,cue),kick=side<0,lane=kick?kit.kicks:kit.hats;
 const t=cue.time,i=index(lane,t),last=lane[i-1],next=lane[i];
 const after=last?t-last.t:Infinity,before=next?next.t-t:Infinity;
 const open=event=>event?.kind==='open'?1:0;
 const awake=1-smooth(Math.min(after,before),.15,.5);
 const angle=awake*(kick?-.17*smooth(after,.014,.087)*smooth(before,0,.064):
  -.078*lerp(open(last),open(next),1-smooth(before,0,.067)));
 // Sole clearances measured over the steel plate and sloped hi-hat pedal.
 return {rise:(kick?.0272:.0241)-.044*angle,angle};
};
})();
