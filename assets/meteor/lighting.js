/* Scene clock in seconds, sampled at 60 Hz. Each cut owns its final
   interpolation sample so the next shot never leaks into the current one. */
(window.MygoMeteor ||= {}).sampleLighting = function (timeline) {
  const {cuts, post, end, ambient, fields, extras, channels} = timeline;
  function index(rows, frame) {
    let low = 0, high = rows.length;
    while (high - low > 1) {
      const mid = (low + high) >>> 1;
      if (rows[mid][0] <= frame + 1e-8) low = mid;
      else high = mid;
    }
    return low;
  }

  function at(seconds) {
    const frame = Math.min(end, Math.max(0, Number.isFinite(seconds) ? seconds * 60 : 0));
    const [start, stop, cut, values] = cuts[index(cuts, frame)];
    const phase = Math.max(0, frame - start);
    const j = Math.min(Math.floor(phase), stop - start - 1);
    let column = 0;
    function take() {
      const data = values[column++];
      if (typeof data === 'number') return data;
      return data[j] + (data[j + 1] - data[j]) * (phase - j);
    }
    function light() {
      const x = take(), y = take(), z = take(), length = Math.hypot(x, y, z) || 1;
      return {direction: [x / length, y / length, z / length],
              intensity: take(), color: [take(), take(), take()]};
    }
    function read(keys) {
      const result = {};
      for (const key of keys) {
        result[key] = key.endsWith('Color') ? [take(), take(), take(), take()] : take();
      }
      return result;
    }
    const event = index(post, frame);
    const [onset, blend, profile] = post[event];
    const fade = event > 0 && blend > 0 ? Math.min(1, Math.max(0, (frame - onset) / blend)) : 1;
    const grade = {};
    for (let k = 0; k < channels.length; k++) {
      const v = profile[k];
      const prev = fade === 1 ? v : post[event - 1][2][k];
      grade[channels[k]] = prev + (v - prev) * fade;
    }
    return {
      cut, start: start / 60, end: stop / 60,
      ...light(), propLight: light(), bgLight: light(),
      body: read(fields), face: read(fields), hair: read(fields), prop: read(fields),
      ...read(extras), post: grade, postIndex: event,
      ambient: {...ambient, sky: [...ambient.sky], equator: [...ambient.equator], ground: [...ambient.ground]}
    };
  }
  at.duration = end / 60;
  at.cuts = cuts.map(([a, b, cut]) => ({start: a / 60, end: b / 60, cut}));
  return at;
};
