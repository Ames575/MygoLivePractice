/* Right hand over left on the hi-hat. Beat zero is the downbeat, coordinates are local to the kit. */
(() => {
  'use strict';
  const T = window.THREE;
  const up = new T.Vector3(0,1,0);
  const length = .394, fulcrum = .280, tipRadius = .005;
  const axisAt = (yaw,pitch) => new T.Vector3(
    Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)
  );

  function makeStrike(kit) {
    // Measure the actual head / cymbal instead of treating its tilted mesh as a flat plane.
    // The bottom edge of the stick's end cap touches the surface, not the shaft centre.
    const ray = new T.Raycaster();
    // props.js bakes all part transforms into the vertex buffers. Cast against
    // shared, unparented geometry so camera/performer transforms never enter the score.
    const surfaces = kit.children.map(part=>new T.Mesh(part.geometry,part.material));
    function strike(x,z,yaw,pitch,energy) {
      ray.set(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
      const surface = ray.intersectObjects(surfaces,false)[0];
      const normal = surface.face.normal;
      const axis = axisAt(yaw,pitch);
      const support = tipRadius*Math.sqrt(Math.max(0,1-normal.dot(axis)**2));
      const center = surface.point.clone().addScaledVector(up,(support+.00015)/normal.y)
                                         .addScaledVector(axis,-fulcrum);
      return {center,yaw,pitch,energy};
    }
    return strike;
  }
  function score(kit) {
    const strike=makeStrike(kit);
    // Performer coordinates: +X is her left. The right stick reaches over
    // the left forearm and hits the near edge of the hi-hat on that side.
    const snare = strike(-.023,.378,-.745,-.210,.405);
    const ghost = strike( .005,.367,-.700,-.205,.18);
    const hat   = strike( .301,.296,1.347,-.139,.32);
    const tap   = strike( .305,.277,1.365,-.123,.21);
    const tomR  = strike(-.145,.532, .53,-.213,.44);
    const tomL  = strike( .134,.530,-.53,-.21,.455);
    const floor = strike(-.328,.288,.003,-.23,.48);
    const crashR= strike(-.315,.573,.092,.225,.50);

    // Eighth-note hi-hat, backbeats, ghost notes and two uncrossed fills.
    const right = [];
    const accents=new Map([[0,crashR],[6.5,tomR],[7,tomR],[7.5,floor],
                           [8,crashR],[14.5,tomR],[15,tomR],[15.5,floor]]);
    for(let half=0;half<32;half++){
      const time=half/2;
      right.push([time,accents.get(time) || (half%2 ? tap : hat)]);
    }
    const left = [
      [0,ghost],[1,snare],[2.5,ghost],[3,snare],[5,snare],
      [6.5,ghost],[7,tomL],[8,snare],[9,snare],[10.5,ghost],
      [11,snare],[13,snare],[14.5,snare],[15,tomL],[15.5,tomL]
    ];
    return [right,left].map(track=>[...track,[16,track[0][1]]]);
  }

  function smooth(x) {
    const u = Math.max(0,Math.min(1,x));
    return u*u*(3-2*u);
  }

  // Rotate about the grip. During longer rests let the stick rebound, settle,
  // then lead into the next attack without holding a high swing for two beats.
  function lift(after,before,a,b) {
    if(after+before<=.5){
      const u = after/(after+before);
      const arc = Math.sin(Math.PI*.5*(u<.62 ? u/.62 : (1-u)/.38));
      return arc*(.33*a+.67*b);
    }
    const rebound = after<.36 ? .35*a*Math.sin(Math.PI*after/.36) : 0;
    const rest = .21*smooth(after/.33)*smooth(before/.38);
    const prep = before<.20 ? Math.sin(Math.PI*.5*before/.20)
                            : 1-smooth((before-.20)/.48);
    return rebound+rest+prep*b*.84;
  }

  bandKit={makeStrike,axisAt,fulcrum,length};
  playKit = function(c,beat,t,grip) {
    if(!c.drumTracks)c.drumTracks=score(c.prop);
    const now = beat-Math.floor(beat/16)*16;
    for(let hand=0;hand<2;hand++){
      const lane = c.drumTracks[hand];
      let i=0;
      while(lane[i+1][0]<=now)i++;
      const [start,a] = lane[i], [end,b] = lane[i+1];
      const u = (now-start)/(end-start);
      const travel = smooth(u);
      const side = hand===0 ? -1 : 1;
      const elevation = lift(now-start,end-now,a.energy,b.energy);
      const center = a.center.clone().lerp(b.center,travel);
      center.y+=.066*elevation;
      center.x+=side*.020*elevation;
      center.z+=.018*elevation;
      const yaw = a.yaw+(b.yaw-a.yaw)*travel;
      const pitch = a.pitch+(b.pitch-a.pitch)*travel+elevation;
      const axis = axisAt(yaw,pitch);
      const stick = c.sticks[hand];
      stick.position.copy(center).addScaledVector(axis,fulcrum-length/2);
      stick.quaternion.setFromUnitVectors(up,axis);
      grip(side,center,axis,0);
    }
  };
})();
