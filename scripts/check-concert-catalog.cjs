'use strict';
// Static installs, injected concert metadata and ordinary MP3s share one player.
const assert = require('node:assert/strict');
global.window = {};
require('../assets/concert-catalog.js');
const {installedTracks, isSelectable, trackUrl, fistWindows} = window.concertCatalog;
assert.deepEqual(installedTracks(null), []);
const tracks = installedTracks([
  null, 'skip.txt', 'one.MP3', 'one.MP3',
  {file:'迷星叫.mp3', title:'迷星叫', version:'a b', performance:'mayoiuta', bpm:190},
  {file:'焚音打.mp3', title:'焚音打', version:'2', performance:'tanebi', bpm:190},
]);
assert.equal(tracks.length, 3);
assert.equal(tracks[0].title, 'one');
assert.equal(tracks[0].performance, undefined);
assert.equal(trackUrl(tracks[0]), './music/one.MP3');
assert.equal(trackUrl(tracks[1]), './music/' + encodeURIComponent('迷星叫.mp3') + '?v=a%20b');
assert.equal(tracks[2].performance, 'tanebi');
assert.equal(tracks[2].bpm, 190);
assert.deepEqual(tracks.filter(isSelectable), tracks.slice(0,2));
assert.equal(isSelectable({file:'焚音打.mp3'}), false);
assert.equal(isSelectable({file:'renamed.mp3', performance:'tanebi'}), false);
assert.equal(isSelectable({file:'焚音打.mp3', fileObj:{}}), true);
assert.equal(isSelectable({file:'FIRE BIRD.mp3', performance:'firebird'}), true);
assert.deepEqual(fistWindows.mayoiuta.map(cue=>cue.id), [0]);
assert.deepEqual(fistWindows.tanebi.map(cue=>cue.id), [1,2]);
for (const {show, send, meet, hide, end} of fistWindows.tanebi) {
  assert(show < send && send < meet && meet < hide && hide < end);
}
console.log('Concert catalogue, ordinary files, versions and fist windows passed');
