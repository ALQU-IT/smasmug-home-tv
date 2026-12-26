// Every text TV Home shows has its Italian one, with the same {0} in it.
'use strict';
const assert = require('assert').strict, fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '../app', f), 'utf8');
const { italian, t, set } = new Function('navigator', read('lang.js') + '; return Lang;')({ language: 'de-CH' });
const pages = ['index.html', 'photos-ui/index.html', 'photos-ui/login.html'], used = new Set(), plain = s => s.replace(/\\'/g, "'");
for (const f of ['app.js', 'tv.js', ...pages]) {
  const src = read(f);
  for (const m of src.matchAll(/\bT\(([^)]*)/g)) for (const s of m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) used.add(plain(s[1]));
  for (const m of src.matchAll(/new Error\('((?:[^'\\]|\\.)*)'\)|hint: '([^']*)'/g)) used.add(plain(m[1] || m[2]));
  for (const l of src.replace(/=== '[^']*'/g, '').split('\n')) if (/failed\(|r\.why ===|ways = /.test(l)) for (const m of l.matchAll(/'([^'"]* [^'"]*)'|"([^"]+)"/g)) if (/^\w[\w ',:]+$/.test(m[1] || m[2])) used.add(m[1] || m[2]);
  if (!/html$/.test(f)) continue;
  const body = src.replace(/<!--[^]*?-->|<style>[^]*?<\/style>|<script[^]*?<\/script>/g, '');
  for (const m of body.matchAll(/>([^<]+)</g)) used.add(m[1].trim());
  for (const m of body.matchAll(/placeholder="([^"]*)"/g)) used.add(m[1]);
}
// What the photo service can answer to someone using the page as it is (the others need a hand-made request).
const service = [...read('service/main.js').matchAll(/error: '((?:[^'\\]|\\.)*)'/g)].map(m => plain(m[1]));
const internal = /^(JSON needed|only on the TV itself|key|not found|use the TV's IP address|cross-origin.*|GET or POST|send the photo as.*|at most |application\/.*|a small JPEG.*|photoSeconds.*|bad address|cannot save: )$/;
service.filter(s => !internal.test(s)).forEach(s => used.add(s));
const same = /^(TV Home|HTTP|HDMI( \d)?|JPG|PNG|WEBP|HEIC|English|Italiano|[^A-Za-z]*|\d+ (s|min)|input)$/;
const missing = [...used].filter(s => !same.test(s) && !Object.prototype.hasOwnProperty.call(italian, s));
assert.deepEqual(missing, []);
const holes = s => (s.match(/\{\d\}/g) || []).sort();
for (const k of Object.keys(italian)) assert.deepEqual(holes(italian[k]), holes(k), k);
assert.equal(t('Opening {0}', '$& {0}'), 'Opening $& {0}');
set('it'); assert.equal(t('Opening {0}', 'Netflix'), 'Apro Netflix'); assert.equal(t('something new'), 'something new');
assert.equal(t('cannot save: no storage on this TV'), 'impossibile salvare: nessuno spazio su questa TV');
console.log('PASS lang (' + used.size + ' texts)');
