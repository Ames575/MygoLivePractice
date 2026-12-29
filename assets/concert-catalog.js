// The player and the audience read from the same concert definitions.
window.concertCatalog = (() => {
  'use strict';
  // These are presentation seconds. The score's 38 ms offset only applies to notes.
  // Arm the receiving side slightly early so room clock skew cannot lose a tap.
  const fistWindows={
    mayoiuta:[{id:0,show:4555/60,hide:4785/60,end:4836/60}],
    tanebi:[
      {id:1,show:16.74,send:17.79,meet:18.19,hide:22.29,end:23.59},
      {id:2,show:283.24,send:284.85,meet:285.39,hide:292.60,end:294.34}
    ]
  };

  function trackUrl(track) {
    const version = track.version ? "?v=" + encodeURIComponent(track.version) : "";
    return "./music/" + encodeURIComponent(track.file) + version;
  }

  function installedTracks(list) {
    if (!Array.isArray(list)) return [];
    const tracks = [];
    list.forEach(item => {
      if (!item) return;
      const file = typeof item === "string" ? item : item.file;
      if (!file || !/\.mp3$/i.test(file)) return;
      const key = "dir:" + file;
      if (tracks.some(t => t.key === key)) return;
      const title = (typeof item === "object" && item.title) ? item.title : file.replace(/\.mp3$/i, "");
      const bpm = (typeof item === "object" && Number.isFinite(+item.bpm)) ? +item.bpm : null;
      tracks.push({ key, file, title, bpm, fileObj: null, shared: true,
                    performance: item.performance, version: item.version });
    });
    return tracks;
  }

  // Hide the retired built-in song, including directory listings without metadata.
  // User-imported files are independent of the server catalog.
  function isSelectable(track) {
    return !!track.fileObj || (track.performance !== 'tanebi' && track.file !== '焚音打.mp3');
  }

  return {installedTracks, isSelectable, trackUrl, fistWindows};
})();
