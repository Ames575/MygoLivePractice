// Times are score seconds. Interleave silent, off-string passes between
// syncopated rhythm chords. Legato notes never create a pick attack.
createPicking = function(T,id,strokes,source) {
  'use strict';
  const {abs,min,max,sin,PI} = Math;
  const {clamp,lerp,smoothstep:smooth} = T.MathUtils;
  const rhythm = id === 'Anon',bass = id === 'Soyo';
  const passes = [];
  for (const s of strokes) {
    const prev = passes.at(-1);
    const x = (s.a+s.b)/2, half = (abs(s.b-s.a)-s.range*2)/2;
    const chord = half > .002;
    // Rhythm: continuous down/up eighths, including the silent backstroke.
    // Lead: shorter alternate strokes and a reset between separated notes.
    const gap = prev ? s.t-prev.t : Infinity;
    let dir = gap > .41 ? 1 : -prev.dir;
    if (prev && gap < .41 && gap > .215 && (rhythm || chord ||
        // D4 is held across the fourth beat in the 7th solo. Return
        // silently so the following E and the next phrase keep their strokes.
        (id==='Raana'&&s.beat===142*4+3.5&&prev.beat===142*4+2.5)) &&
        abs(s.beat-prev.beat-1) < .01) {
      dir = prev.dir;
      passes.push({t:(s.t+prev.t)/2,x:(x+prev.x)/2,half:0,
        dir:-dir,ghost:true,mute:s.mute && prev.mute,
        width:min(.041,prev.width*.76),strength:0});
    }
    const downbeat = s.beat % 2 === 0;
    const gain = s.mute ? .51 : s.accent ? 1.17 : downbeat ? 1.06 : dir===1 ? .97 : .85;
    const width = half + gain * (chord ? rhythm ? .042 : .032 : rhythm ? .022 : bass ? .017 : .0145);
    passes.push({t:s.t,x,half,dir,width,mute:s.mute,beat:s.beat,
      strength:(s.accent ? 1 : chord ? .68 : .38) * (s.mute?.56:1)});
  }

  // A stroke is a crossing with nonzero velocity. Only the extremes of the
  // arc are turning points. Shared tangents remove the old mid-stroke stops.
  const knots = [];
  function point(t,x,lift,mute,speed=0,phase=null,chord=0) {
    knots.push({t,x,lift,mute:+mute,speed,phase,chord});
  }
  for(let i=0; i<passes.length; i++){
    const s=passes[i], p=passes[i-1], n=passes[i+1];
    const entry=!p || s.t-p.t>.41, release=!n || n.t-s.t>.41;
    const before=entry?.105:min(.124,(s.t-p.t)*.5);
    const after=release?.111:min(.124,(n.t-s.t)*.5);
    const chord=+(s.half>.002),top=s.dir===1?0:2;
    if(entry){
      point(s.t-.227,bass?-.016:.004,bass?.023:.032,false);
      point(s.t-before,s.x-s.dir*s.width,.018,s.mute,0,top,chord);
    }
    const speed = s.dir * s.width * 3.1 / (before+after);
    point(s.t,s.x,s.ghost?.021:.00065,s.mute,speed,top+1,chord);
    if(release){
      point(s.t+after,s.x+s.dir*s.width,.018,s.mute,0,2-top,chord);
      // Let a ringing chord carry the hand away from the strings.
      point(s.t+min(.34,n?(n.t-s.t)*.42:.34),bass?-.012:.021,bass?.022:.033,false);
    }else{
      const mid=(s.x+n.x)*.5;
      const amp=(s.width+n.width)*.5+abs(n.x-s.x)*.32;
      point((s.t+n.t)*.5,mid+s.dir*amp,
        (s.mute&&n.mute?.006:.009)+amp*.092,(+s.mute + +n.mute)/2,
        0,2-top,(chord + +(n.half>.002))/2);
    }
  }

  function index(array,t) {
    let lo=0,hi=array.length;
    while(lo<hi){const m=(lo+hi)>>1;if(array[m].t<=t)lo=m+1;else hi=m}
    return lo-1;
  }
  function stroke(t) {
    const i=clamp(index(knots,t),0,knots.length-2), a=knots[i],b=knots[i+1];
    const dt=b.t-a.t, u=clamp((t-a.t)/dt,0,1), h=u*u*(3-2*u);
    const dx=b.x-a.x;
    let x=a.x+dx*h+u*(1-u)*dt*((1-u)*a.speed-u*b.speed);
    // Align the source's two string crossings to the tab. Retain the
    // authored roll and forearm lead even when chord width changes.
    const phaseA=a.phase??b.phase??0,phaseB=a.phase===3?4:b.phase??phaseA;
    const phase=lerp(phaseA,phaseB,u);
    const weight=lerp(+(a.phase!==null),+(b.phase!==null),h);
    const chord=lerp(a.chord,b.chord,h);
    const motion=source.single(phase);
    if(chord>0 && source.chord){
      const sweep=source.chord(phase);
      motion.q.slerp(sweep.q,chord);
      motion.e.lerp(sweep.e,chord);
      motion.x=lerp(motion.x,sweep.x,chord);
      motion.y=lerp(motion.y,sweep.y,chord);
    }
    if(a.speed||b.speed){
      const step=[motion.x+1,motion.x,1-motion.x,-motion.x][phaseA];
      x=lerp(x,a.x+dx*step,2.5*u*(1-u));
    }
    // Past the treble strings, let the wrist roll through the stroke
    // instead of pulling Anon's elbow straight at full extension.
    if(rhythm&&x>.028)x=.028+.016*Math.tanh((x-.028)/.016);
    const velocity=dx*6*u*(1-u)/dt+(1-u)*(1-3*u)*a.speed+u*(3*u-2)*b.speed;
    const mute=lerp(a.mute,b.mute,h);
    const arc=x-(rhythm?-.008:.004);
    // The wrist leads the tip slightly on the attack. On the return the
    // pick rotates back under the wrist, clearing the strings in depth.
    const roll=clamp(-arc*(rhythm?4.9:6.1)+.036*velocity,-.32,.32);
    const y=-(rhythm?.030:.024)*mute - arc*arc*1.5 + .0035*sin(3.9*t)+motion.y*weight*(bass?.44:.14);
    const lift=lerp(a.lift,b.lift,h);
    return {x,roll,y,lift,velocity,mute,motion,weight};
  }

  function phrasing(t) {
    let push=0,energy=0;
    // Overlapping bell curves let each accent push the shoulder before
    // the hand crosses. Longer rests relax the entire stance.
    for(let j=max(0,index(passes,t-.49)); j<passes.length && passes[j].t<t+.43; j++){
      const e=passes[j];
      const u=t-e.t;
      push+=e.strength*(1-smooth(abs(u-.045),0,.177));
      energy+=e.strength*(1-smooth(abs(u-.045),0,.42));
    }
    return {push,drive:min(1,energy*.55)};
  }
  return {stroke,phrasing,passes};
};
