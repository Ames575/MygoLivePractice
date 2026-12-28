'use strict';
// Only this module maps local monotonic milliseconds to the relay's epoch.
// Animation intervals and UI timeouts keep using the local monotonic clock.
window.RoomClock = (() => {
  const maxAge = 90000;
  let samples = [], base = null, target, updatedAt, fallbackLag = 0;

  function offsetAt(t) {
    // Slew by at most 5 ms per 100 ms. Even a negative correction cannot
    // rewind the clock between two reads.
    const step = Math.max(0, t - updatedAt) * .05;
    return base + Math.max(-step, Math.min(step, target - base));
  }
  function now() {
    const t = performance.now();
    return base === null ? Date.now() : t + offsetAt(t);
  }
  function reset() {
    base = null;
    fallbackLag = 0;
    samples = [];
  }
  function sample(t1, clock, t4) {
    const t2 = clock?.received, t3 = clock?.sent;
    if (!Number.isFinite(t1) || !Number.isFinite(t4) || t4 < t1 ||
        !Number.isSafeInteger(t2) || !Number.isSafeInteger(t3) || t2 <= 0 || t3 < t2) return false;
    // Both client timestamps are performance.now(), both server timestamps
    // are Unix ms. Remove processing and outbound queue time before ranking.
    const rtt = (t4 - t1) - (t3 - t2);
    if (rtt < -2 || t4 - t1 > 3000) return false; // allow for ms rounding
    const offset = ((t2 - t1) + (t3 - t4)) / 2;
    samples = samples.filter(s => t4 - s.at < maxAge).slice(-7);
    samples.push({at: t4, rtt: Math.max(0, rtt), offset});
    const best = [...samples].sort((a, b) => a.rtt - b.rtt).slice(0, 3);
    const estimate = best.length < 3 ? best[0].offset : best.sort((a, b) => a.offset - b.offset)[1].offset;
    const current = base === null ? estimate : offsetAt(t4);
    // A suspended monotonic clock can lose minutes during system sleep.
    // Require a second observation before stepping forward on resume.
    const resumed = estimate - current > 500 &&
      best.filter(s => Math.abs(s.offset - estimate) < 100).length >= 2;
    base = resumed ? estimate : current;
    target = estimate;
    updatedAt = t4;
    return true;
  }
  function join(t1, clock, t4) {
    // Reconnecting to the same room invalidates network samples, but a
    // single slow join reply must not rewind an already playing song.
    samples = [];
    fallbackLag = Math.min(1000, (t4 - t1) / 2);
    sample(t1, clock, t4);
  }
  function bootstrap(serverNow) {
    // Legacy relays have no clock reply. Seed once, never re-anchor on a
    // delayed announcement, song change or other unsolicited snapshot.
    if (base !== null || !Number.isFinite(serverNow)) return;
    updatedAt = performance.now();
    base = target = serverNow + fallbackLag - updatedAt;
  }
  return {
    now, join, sample, bootstrap, reset,
    refresh() { samples = []; },
    get synced() { return base !== null; },
    stats() {
      const t = performance.now();
      return {
        samples: samples.length,
        rttMs: samples.length ? Math.min(...samples.map(s => s.rtt)) : null,
        ageMs: base === null ? null : t - updatedAt,
        remainingMs: base === null ? null : target - offsetAt(t),
      };
    },
  };
})();
