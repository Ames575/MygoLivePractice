// Plan from score time, so seeks and slow-motion use the exact same fingering.
// A compact VI-position grip. Keep the index close during the 7 and 9,
// and prepare the little finger over the D string before the coming B.
// The notes come from the performance score. Never add pick strokes here.
shapeSolo143 = function(T,id,list,g,hand) {
 if(id!=='Raana')return;
 const run=list.filter(e=>e.bar===143||e.bar===144);
 if(!run.length||!run.every(e=>e.notes.length===1&&e.notes[0].finger))return;
 const at=(bar,eighth)=>run.find(e=>e.bar===bar&&e.beat%4===eighth/2);
 const anchor=at(143,2).pads[0].y;
 const add=(e,from,j)=>{
   e.fingers[j]=from.fingers[j];
   e.pads[j]=from.pads[j].clone();
 };
 for(const e of run){
   const n=e.notes[0], h=hand[list.indexOf(e)];
   if(n.fret===5)continue;
   // Fingers spread a little farther than the neutral pose at fret 9.
   h.neck=anchor-(n.fret===9?.010:n.fret===7?.005:0);
   h.edge=n.string===4?-.007:.001;
 }
 add(at(143,5),at(143,2),0);
 add(at(143,7),at(143,2),0);
 add(at(143,7),at(143,5),1);
 add(at(144,1),at(144,3),0);
 add(at(144,5),at(144,3),0);
 add(at(144,6),at(144,3),0);
 add(at(144,6),at(144,5),1);
};

createFretting = function (T, id, list, g, source) {
  'use strict';
  const V = (...xyz) => new T.Vector3(...xyz);
  const {lerp, smoothstep: ease, clamp} = T.MathUtils;
  const offsets = [0, .019, .036, .053];
  const first = fingers => fingers.findIndex(Boolean);
  const only = e => e.notes.length === 1 && e.notes[0];

  // Among unmarked single notes, score the whole phrase rather than moving
  // the index to each new string. Fixed chord and legato shapes are anchors.
  const paths = [];
  for (let i = 0; i < list.length; i++) {
    const e = list[i], note = only(e);
    if (!e.notes.length) continue;
    const choices = note && !note.finger && !note.hammer && !note.legato
      ? [0, 1, 2, 3] : [first(e.fingers)];
    const prev = paths.at(-1);
    const states = choices.map(j => {
      const neck = choices.length > 1 ? e.pads.find(Boolean).y + offsets[j] : e.neck;
      let cost = Infinity, from = null;
      if (prev) {
        const p = only(prev.e), gap = e.t - prev.e.t;
        for (const s of prev.states) {
          let step = Math.abs(s.neck - neck) * 90;
          if (note && p) {
            if (p.string === note.string && p.fret === note.fret && s.j !== j) step += 10;
            if (p.string === note.string && (p.slide & 3) && s.j !== j) step += 10;
            if (p.string !== note.string && (p.letRing || note.letRing) && s.j === j) step += 3;
            if (p.fret !== note.fret && (p.fret - note.fret) * (s.j - j) <= 0 && !p.slide) step += .6;
          }
          const total = s.cost + step * Math.min(1, .29 / gap);
          if (total < cost) {cost = total; from = s}
        }
      } else cost = 0;
      return {neck, j, from, cost: cost + [0, .08, .11, .24][j]};
    });
    paths.push({e, states});
  }
  if (!paths.length) throw Error('Empty fretting track');
  let best = paths.at(-1).states.reduce((a,b) => a.cost < b.cost ? a : b);
  for (let i = paths.length - 1; i >= 0; i--, best = best.from) {
    const {e, states} = paths[i];
    if (states.length === 1) continue;
    const pad = e.pads.find(Boolean);
    e.fingers = offsets.map((_, j) => j === best.j ? e.notes[0] : null);
    e.pads = offsets.map((_, j) => j === best.j ? pad : null);
    e.neck = best.neck;
  }
  for (let i = 1; i < list.length; i++) {
    const e = list[i], p = list[i - 1];
    if (e.notes.length) continue;
    if (e.fingers.some(Boolean)) {
      e.fingers = p.fingers;
      e.pads = p.pads;
    }
    e.neck = p.neck;
    e.side = p.side;
  }

  // A let-ring arpeggio is one grip built up in time. Keep earlier notes
  // depressed, and leave open strings clear. Re-fretting a string within
  // the bar or an explicit fingering takes precedence over this inference.
  for (let start = 0, end; start < list.length; start = end) {
    end = start + 1;
    while (list[end]?.bar === list[start].bar) end++;
    const bar = list.slice(start, end);
    if (!bar.every(e => !e.notes.length || (only(e) && only(e).letRing && !only(e).finger))) continue;
    const pitches = new Map();
    for (const e of bar) if (only(e)) {
      const n = only(e);
      pitches.set(n.pitch, {n, pad: e.pads.find(Boolean).clone()});
    }
    const shape = [...pitches.values()].sort((a,b) => a.n.fret - b.n.fret || b.n.string - a.n.string);
    if (shape.length < 2 || shape.length > 4 || new Set(shape.map(x => x.n.string)).size !== shape.length) continue;
    let previous = -1, neck = 0;
    for (const [k, x] of shape.entries()) {
      const reach = x.n.fret - shape[0].n.fret + (x.n.string >= 5 && k > 0 ? 1 : 0);
      x.j = clamp(reach, previous + 1, 4 - shape.length + k);
      previous = x.j;
      if (x.n.fret === shape[k+1]?.n.fret) x.pad.y += (x.pad.y - g.bridge) * (id==='Raana' ? .026 : .012);
      if (id==='Raana' && x.n.fret === shape[k-1]?.n.fret) x.pad.y -= (x.pad.y - g.bridge) * .007;
      neck += (x.pad.y + offsets[x.j]) / shape.length;
    }
    const side = Math.min(...shape.map(x => x.pad.x));
    const fingers = Array(4).fill(null), pads = fingers.slice();
    for (const e of bar) {
      const n = only(e);
      if (n) {
        const {j, pad} = pitches.get(n.pitch);
        fingers[j] = n;
        pads[j] = pad;
      }
      e.fingers = fingers.slice();
      e.pads = pads.slice();
      e.neck = neck;
      e.side = side;
    }
  }

  // Keep the palm in one position over nearby notes. The fingertips can
  // cover small changes of fret and string without dragging the wrist.
  const hand = list.map((e,i) => {
    if (e.octave) return {neck:e.neck,edge:e.side};
    let y = 0, x = 0, weight = 1;
    for (let k = Math.max(i - 2, 0); k <= Math.min(i + 2, list.length - 1); k++) {
      const q = list[k];
      if (k === i || !q.notes.length) continue;
      const w = (1 - ease(Math.abs(e.t - q.t), .14, .46))
        * (1 - ease(Math.abs(q.neck - e.neck), .015, .042));
      y += (q.neck - e.neck) * w;
      x += (q.side - e.side) * w;
      weight += w;
    }
    const free = !e.notes.length && !e.fingers.some(Boolean);
    const pinky = (e.fingers[3]?.string || 0) >= (id === 'Soyo' ? 4 : 5);
    const reach = free ? .02 : only(e) && e.side > -.016 && !pinky ? .011 : .002;
    return {
      neck: e.neck + clamp(y / weight, -reach, reach),
      edge: pinky ? e.side - .009 : e.side + clamp(x / weight, -.008, e.side < -.016 ? 0 : .004)
    };
  });

  shapeSolo143?.(T,id,list,g,hand);
  // A picked repetition is not a new left-hand gesture. Keep one grip,
  // independent of the note duration and of how far into a run we seek.
  const same = (a,b) => a.pads.every((p,j) =>
    p ? b.pads[j] && p.equals(b.pads[j]) : !b.pads[j]);
  for (let i=1;i<list.length;i++) {
    if (same(list[i-1],list[i])) hand[i]=hand[i-1];
  }
  return function fret(t,i) {
    const a = list[i], b = list[i + 1] || a;
    const u = hand[i], v = hand[i + 1] || u;
    const dist = Math.abs(v.neck - u.neck);
    const span = Math.min((b.t - a.t) * .91, .106 + Math.min(.153, dist * .98));
    const progress = span > 0 ? clamp(1 - (b.t-t)/span,0,1) : 0;
    const move = (v.neck < u.neck ? source.towardBody : source.towardNut)(progress);
    const neck = lerp(u.neck,v.neck,move), edge = lerp(u.edge,v.edge,move);
    const pads = [], mix = [];
    for (let j = 0; j < 4; j++) {
      const p = a.pads[j], q = b.pads[j];
      const note = a.fingers[j], next = b.fingers[j];
      if (p && q) {
        const d = p.distanceTo(q);
        const slide = note.string === next.string && (note.slide || next.slide);
        const pad = p.clone().lerp(q,move);
        // Move an octave as one shape, lifting just clear of the strings.
        if (!slide) pad.z += .004 * ease(d,.002,.016) * Math.sin(Math.PI*move)**2;
        pads[j] = pad;
        mix[j] = 1;
      } else if (p || q) {
        // Release and land relative to the moving wrist, avoiding a reach
        // back across the neck during a large position change.
        pads[j] = (p || q).clone();
        const from = p ? u : v;
        pads[j].x += (edge - from.edge)*.54;
        pads[j].y += neck - from.neck;
        pads[j].z += (from.neck - neck)*.029;
        const phase = p ? progress : 1-progress;
        const legato = p ? a.notes.some(n=>n.legato) : next.legato;
        const duration = legato ? Math.min(.055,span) : span*.72;
        const lift = legato && duration>0
          ? (p ? 1-(b.t-t)/duration : (b.t-t)/duration) : phase/.72;
        mix[j] = 1-source.lift[j](lift);
      } else {
        pads[j] = null;
        mix[j] = 0;
      }
    }
    const octave = lerp(+a.octave,+b.octave,ease(move,0,.6));
    return {neck,edge,pads,mix,octave};
  };
};
