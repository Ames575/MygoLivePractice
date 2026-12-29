#!/usr/bin/env bash
# No browser, production service or private performance files required.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
python=${PYTHON:-python3}
if [[ -z "${PYTHON:-}" && -x .venv/bin/python ]]; then
    python=.venv/bin/python
fi

for file in deploy/*.sh scripts/*.sh; do
    bash -n "$file"
done

# Check classic scripts in browser script mode (no CommonJS wrapper) and
# route module scripts to Node's module parser. Never execute inline code.
node <<'JS'
const fs = require('node:fs');
const {Script} = require('node:vm');
const {execFileSync} = require('node:child_process');
const read = path => fs.readFileSync(path, 'utf8');
function check(source, filename, module, lineOffset = 0) {
  if (!module) return new Script(source, {filename, lineOffset});
  try {
    execFileSync(process.execPath, ['--input-type=module', '--check'], {input: source});
  } catch (error) {
    console.error('Module syntax error in ' + filename);
    throw error;
  }
}
for (const file of ['assets/concert-renderer.js','assets/concert-shows.js','assets/concert-practice.js',
                   'assets/concert-contacts.js','assets/concert-stage.js','assets/concert-video.js','assets/GLTFLoader.js']) {
  check(read(file), file, true);
}
// HD stage modules are loaded dynamically and do not appear in index.html.
for (const file of fs.readdirSync('assets/meteor').filter(name=>name.endsWith('.js'))) {
  const path='assets/meteor/'+file;
  check(read(path), path, true);
}
for (const [page, folder] of [['index.html', ''], ['server/dashboard_ui/index.html', 'server/dashboard_ui/']]) {
  const html = read(page);
  for (const [, url] of html.matchAll(/<link\b[^>]*\bhref=["']([^"'?#]+\.css)(?:[?#][^"']*)?["']/gi)) {
    if (/^(?:[a-z]+:|\/\/)/i.test(url)) continue;
    const file = folder + url.replace(/^\.?\//, '');
    if (!fs.existsSync(file)) throw Error('Missing stylesheet ' + file);
  }
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const [, attrs, inline] = match;
    const type = attrs.match(/\btype=["']([^"']+)["']/i)?.[1];
    const src = attrs.match(/\bsrc=["']([^"'?#]+)[^"']*["']/i)?.[1];
    if (type === 'application/ld+json') {
      JSON.parse(inline);
    } else if (src) {
      const file = folder + src.replace(/^\.?\//, '');
      if (!fs.existsSync(file)) throw Error('Missing script ' + file);
      if (file !== 'assets/three.min.js') check(read(file), file, type === 'module');
    } else {
      check(inline, page, type === 'module', html.slice(0, match.index).split('\n').length - 1);
    }
  }
}
JS
for file in scripts/*.cjs scripts/*.mjs scripts/*.js; do
    node --check "$file"
done
"$python" -B scripts/build-performances.py --check
node scripts/check-wotagei-pose.mjs
node scripts/check-room-clock.cjs
node scripts/check-room-connection.cjs
node scripts/check-concert-catalog.cjs
node scripts/check-meteor-lighting.cjs
"$python" -B -m unittest discover -s tests
