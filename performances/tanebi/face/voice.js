// The score contains a guide melody, without phonemes. Blend the supplied
// あ / い mouth shapes at note boundaries, keeping tied notes continuous.
(() => {
'use strict';
const ease=THREE.MathUtils.smoothstep;
bandVoice=(c,beat,t,cue)=>{
 if(!cue||c.id!=='Tomori')return;
 const {events,time}=cue,a=c.mesh.morphTargetInfluences;
 let jaw=0,width=0,weight=0;
 for(let i=0;i<events.length;i++){
  const n=events[i],x=time-n.t;
  if(x<-.048)break;
  if(x>n.d+.075)continue;
  const pitch=n.notes[0].pitch,next=events[i+1];
  const joined=next&&next.t-n.t-n.d<.035;
  const repeat=joined&&pitch===next.notes[0].pitch;
  // Prepare the next vowel before its onset. Separate repeated syllables
  // more clearly than neighbouring pitches in a single legato run.
  const attack=ease(x,-.048,Math.min(.047,n.d*.34));
  const release=ease(x,n.d-Math.min(repeat?.066:.040,n.d*.42),
                        n.d+(repeat?.012:joined?.043:.075));
  const w=attack*(1-release);
  const high=ease(pitch,64,76),long=ease(n.d,.12,.62);
  const stress=Number.isInteger(n.beat)?1:0;
  const tail=ease(x,.05,n.d)*long;
  const open=.28+.22*high+.14*long+.08*stress;
  jaw+=w*open*(1-.18*tail);
  width+=w*(.046+.11*(1-long)+.065*(1-stress)+.09*tail);
  weight+=w;
 }
 const scale=1/Math.max(1,weight);
 a[1]=.014+jaw*scale;
 a[2]=width*scale;
 // The spoken passages and unscored calls use the recorded audio clock.
 // Keep the lead's mouth still during the other voices' responses.
 const clock=cue.audioTime??time;
 for(const line of cue.speech||[]){
  const u=clock-line.t;
  if(u<0)break;
  if(u>line.d)continue;
  const f=(u+.025)/line.step,i=Math.floor(f);
  const x=line.levels[i]||0,y=line.levels[i+1]||0;
  const level=(x+(y-x)*(f-i))/255;
  const mix=ease(u,0,.080)*(1-ease(u,line.d-.080,line.d));
  a[1]+=(.014+.68*level-a[1])*mix;
  a[2]+=(.58*level*(1-level)-a[2])*mix;
  break;
 }
 // Leave blink, expression, head and microphone IK under the pose rig.
};
})();
