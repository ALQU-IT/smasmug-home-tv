// The photo service on its own: who may use it, photos, settings, password.
'use strict';
const assert = require('assert').strict, fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const PORT = 18651, KEY = 'a'.repeat(32), data = fs.mkdtempSync(path.join(os.tmpdir(), 'tvhome-'));
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7)]);
function call(method, url, body, headers, host) {
  return new Promise((ok, no) => {
    const raw = Buffer.isBuffer(body), b = raw ? body : body ? Buffer.from(JSON.stringify(body)) : null;
    const h = Object.assign(b ? { 'content-type': raw ? 'application/octet-stream' : 'application/json', 'content-length': b.length } : {}, headers);
    const r = http.request({ host: host || '127.0.0.1', port: PORT, method, path: url, headers: h }, res => {
      const c = []; res.on('data', x => c.push(x)); res.on('end', () => { const t = Buffer.concat(c); let j = null; try { j = JSON.parse(t); } catch (e) {} ok({ status: res.statusCode, headers: res.headers, json: j, size: t.length }); });
    });
    r.on('error', no); r.end(b);
  });
}
const start = () => new Promise(ok => { const p = spawn(process.env.TV_NODE || 'node', [path.join(__dirname, '../app/service/main.js'), '--dev', '--port', PORT, '--data', data]); p.stdout.on('data', d => /http:/.test(d) && ok(p)); p.stderr.pipe(process.stderr); });
(async () => {
  let p = await start();
  try {
    // The Home page's side: the first key counts, others are refused; never from another device.
    assert.equal((await call('GET', '/tv/state')).status, 403);
    assert.equal((await call('GET', '/tv/state?k=' + KEY)).status, 200);
    assert.equal((await call('GET', '/tv/state?k=' + 'b'.repeat(32))).status, 403);
    assert.equal((await call('GET', '/tv/state')).status, 403);

    // Photos: only pictures, in order, never outside the folder.
    assert.equal((await call('POST', '/api/photos', Buffer.from('<html>not a photo'))).status, 415);
    const names = [];
    for (let i = 0; i < 3; i++) { const r = await call('POST', '/api/photos', JPG); assert.equal(r.status, 200); names.push(r.json.name); }
    assert.equal((await call('POST', '/api/thumb?name=' + names[0], JPG)).status, 200);
    assert.equal((await call('POST', '/api/thumb?name=../../x', JPG)).status, 404);
    const order = [names[2], names[0], names[1]];
    assert.deepEqual((await call('POST', '/api/photos/order', { order })).json.photos.map(x => x.name), order);
    assert.equal((await call('GET', '/photos/' + names[0])).size, JPG.length);
    assert.equal((await call('GET', '/thumbs/' + names[0])).size, JPG.length);
    for (const bad of ['/photos/..%2fsettings.json', '/photos/../settings.json', '/thumbs/..%2f..%2fsettings.json', '/tv/photo?k=' + KEY + '&name=..%2fsettings.json']) assert.equal((await call('GET', bad)).status, 404, bad);
    assert.equal((await call('GET', '/%')).status, 400);
    assert.equal((await call('POST', '/api/photos/delete', { name: names[1] })).json.photos.length, 2);

    // Other websites: a foreign Origin, a rebound host name, a form's content type.
    assert.equal((await call('POST', '/api/settings', { name: 'x' }, { origin: 'http://evil.example' })).status, 403);
    assert.equal((await call('POST', '/api/settings', { name: 'x' }, { origin: 'null' })).status, 403);
    assert.equal((await call('GET', '/api/photos', null, { host: 'evil.example:' + PORT })).status, 403);
    assert.equal((await call('POST', '/api/settings', { name: 'x' }, { 'content-type': 'text/plain' })).status, 415);
    assert.equal((await call('GET', '/api/photos')).headers['access-control-allow-origin'], undefined);

    // The Home page hears about changes, once.
    let s = (await call('GET', '/tv/state?k=' + KEY)).json;
    const beat = rev => call('POST', '/tv/heartbeat?k=' + KEY, { rev, photo: names[2] }).then(r => r.json);
    assert.equal((await beat(s.rev)).state, null);
    await call('POST', '/api/settings', { name: ' Sam\n', inputs: { 1: 'PS5', 9: 'x', 2: '' }, photoSeconds: 60 });
    await call('POST', '/api/photos/show', { name: names[0] });
    let b = await beat(s.rev);
    assert.equal(b.state.name, 'Sam'); assert.deepEqual(b.state.inputs, { 1: 'PS5' }); assert.equal(b.state.seconds, 60); assert.equal(b.show, names[0]);
    b = await beat(b.state.rev); assert.equal(b.state, null); assert.equal(b.show, null);
    assert.equal((await call('GET', '/api/photos')).json.shown, names[2]);

    // Password: set, needed for everything, wrong ones limited, ends old sign-ins, removed on the TV.
    assert.equal((await call('POST', '/api/password', { password: 'abc' })).status, 400);
    const set = await call('POST', '/api/password', { password: 'secret1' });
    const cookie = set.headers['set-cookie'][0].split(';')[0];
    assert.match(set.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/);
    for (const u of ['/api/photos', '/photos/' + names[0], '/thumbs/' + names[0]]) assert.equal((await call('GET', u)).status, 401, u);
    assert.equal((await call('POST', '/api/password', { password: '' })).status, 401);
    assert.equal((await call('GET', '/')).headers.location, '/login');
    assert.equal((await call('GET', '/api/photos', null, { cookie })).status, 200);
    assert.ok(!fs.readFileSync(path.join(data, 'tvhome/settings.json'), 'utf8').includes('secret1'));
    assert.equal((await call('POST', '/api/login', { password: 'secret1' })).status, 200);

    // Everything survives a restart, also the sign-in.
    p.kill(); await new Promise(r => p.on('exit', r)); p = await start();
    assert.equal((await call('GET', '/api/photos', null, { cookie })).json.photos.length, 2);
    assert.equal((await call('GET', '/tv/state?k=' + 'b'.repeat(32))).status, 403);
    await call('POST', '/api/password', { password: 'secret2' }, { cookie });
    assert.equal((await call('GET', '/api/photos', null, { cookie })).status, 401);
    for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/api/login', { password: 'no' })).status, 401);
    assert.equal((await call('POST', '/api/login', { password: 'secret2' })).status, 429);
    s = (await call('POST', '/tv/password?k=' + KEY, { remove: true })).json; assert.equal(s.password, false);
    assert.equal((await call('GET', '/api/photos')).status, 200);
    console.log('PASS service');
  } finally { p.kill(); fs.rmSync(data, { recursive: true }); }
})().catch(e => { console.error(e); process.exit(1); });
