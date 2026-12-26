// The photo service on its own: who may use it, photos, settings, password.
'use strict';
const assert = require('assert').strict, fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), https = require('https'), { spawn, execFileSync } = require('child_process');
const PORT = 18651, KEY = 'a'.repeat(32), data = fs.mkdtempSync(path.join(os.tmpdir(), 'tvhome-'));
// Pictures as far as the service looks at them: a header with a size, then anything.
const jpg = (w, h) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3]), Buffer.alloc(500, 7)]);
const png = (w, h) => { const b = Buffer.alloc(60); Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(b); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const webp = (w, h) => { const b = Buffer.alloc(60); b.write('RIFF'); b.write('WEBPVP8X', 8); b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b; };
const JPG = jpg(480, 270);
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
const start = () => new Promise(ok => { const p = spawn(process.env.TV_NODE || 'node', [path.join(__dirname, '../app/service/main.js'), '--dev', '--port', PORT, '--data', data, '--remote', PORT + 1, '--remote-plain', PORT + 2]); p.stdout.on('data', d => /http:/.test(d) && ok(p)); p.stderr.pipe(process.stderr); });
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
    await call('POST', '/api/thumb?name=' + names[0], Buffer.concat([JPG, JPG]));
    for (const [u, n] of [['/thumbs/' + names[0], 2], ['/tv/photo?small=1&k=' + KEY + '&name=' + names[0], 2], ['/tv/photo?small=1&k=' + KEY + '&name=' + names[1], 1], ['/tv/photo?k=' + KEY + '&name=' + names[0], 1]]) assert.equal((await call('GET', u)).size, n * JPG.length, u);
    for (const bad of ['/photos/..%2fsettings.json', '/photos/../settings.json', '/thumbs/..%2f..%2fsettings.json', '/tv/photo?k=' + KEY + '&name=..%2fsettings.json']) assert.equal((await call('GET', bad)).status, 404, bad);
    assert.equal((await call('GET', '/%')).status, 400);
    assert.equal((await call('POST', '/api/photos/delete', { name: names[1] })).json.photos.length, 2);

    // Pictures that would unpack to more than the TV has memory for, whatever their type; damaged ones; big thumbnails.
    for (const big of [jpg(20000, 20000), png(20000, 20000), webp(16000, 16000), png(0, 5), jpg(1, 1).slice(0, 9)]) assert.equal((await call('POST', '/api/photos', big)).status, 413);
    for (const fine of [png(1920, 1080), webp(3840, 2160)]) await call('POST', '/api/photos/delete', { name: (await call('POST', '/api/photos', fine)).json.name });
    assert.equal((await call('POST', '/api/thumb?name=' + names[0], jpg(4000, 4000))).status, 415);
    assert.equal(fs.statSync(path.join(data, 'tvhome/settings.json')).mode & 0o777, 0o600);
    assert.equal((await call('POST', '/api/settings', { name: { toString: 1 } })).json.name, '');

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
    // The language file is there before signing in, too: the texts and the choice, nothing else.
    const lang = () => new Promise(ok => http.get({ port: PORT, host: '127.0.0.1', path: '/lang.js' }, r => { let t = ''; r.on('data', d => t += d); r.on('end', () => ok(t.split('\n')[0])); }));
    assert.equal(await lang(), 'var LANG_CHOSEN = "";');
    assert.equal((await call('POST', '/tv/lang?k=' + KEY, { lang: 'it' })).json.lang, 'it'); assert.equal(await lang(), 'var LANG_CHOSEN = "it";');
    assert.equal((await call('POST', '/tv/lang?k=' + KEY, { lang: '";alert(1)//' })).json.lang, ''); assert.equal(await lang(), 'var LANG_CHOSEN = "";');
    assert.equal((await call('POST', '/tv/lang?k=' + 'c'.repeat(32), { lang: 'it' })).status, 403);
    assert.equal((await call('GET', '/api/photos', null, { cookie })).status, 200);
    assert.ok(!fs.readFileSync(path.join(data, 'tvhome/settings.json'), 'utf8').includes('secret1'));
    assert.equal((await call('POST', '/api/login', { password: 'secret1' })).status, 200);

    // Everything survives a restart, also the sign-in.
    const restart = async () => { p.kill(); await new Promise(r => p.on('exit', r)); p = await start(); };
    const part = path.join(data, 'tvhome/photos/x.jpg.part'); fs.writeFileSync(part, 'x');   // as after a power cut
    await restart(); assert.ok(!fs.existsSync(part));
    assert.equal((await call('GET', '/api/photos', null, { cookie })).json.photos.length, 2);
    assert.equal((await call('GET', '/tv/state?k=' + 'b'.repeat(32))).status, 403);
    await call('POST', '/api/password', { password: 'secret2' }, { cookie });
    assert.equal((await call('GET', '/api/photos', null, { cookie })).status, 401);
    // Five wrong ones, also when they come at the same time.
    let wrong = 0;
    for (let i = 0; i < 4; i++) wrong += (await Promise.all([1, 2, 3, 4, 5, 6].map(() => call('POST', '/api/login', { password: 'no' })))).filter(r => r.status === 401).length;
    assert.equal(wrong, 5);
    assert.equal((await call('POST', '/api/login', { password: 'secret2' })).status, 429);
    s = (await call('POST', '/tv/password?k=' + KEY, { remove: true })).json; assert.equal(s.password, false);
    assert.equal((await call('GET', '/api/photos')).status, 200);

    // Samsung's settings: the Menu key through the TV's network remote, which gives a token once.
    const keys = [], asked = []; let answer = { event: 'ms.channel.connect', data: { token: '12345678' } };
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=tv', '-days', '2', '-keyout', path.join(data, 'k'), '-out', path.join(data, 'c')], { stdio: 'ignore' });
    const tv = https.createServer({ key: fs.readFileSync(path.join(data, 'k')), cert: fs.readFileSync(path.join(data, 'c')) }).on('upgrade', (q, s) => {
      asked.push(q.url); const t = Buffer.from(JSON.stringify(answer) + ' '.repeat(200)), h = Buffer.from([0x81, 126, t.length >> 8, t.length & 255]);
      s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n'); s.write(Buffer.concat([h, t.slice(0, 9)])); setTimeout(() => s.write(t.slice(9)), 30);   // in two pieces
      s.on('data', b => { const n = b[1] & 127, at = n === 126 ? 4 : 2, m = b.slice(at, at + 4); keys.push(JSON.parse(b.slice(at + 4).map((x, i) => x ^ m[i % 4]).toString()).params.DataOfCmd); }); s.on('error', () => {});
    });
    await new Promise(r => tv.listen(PORT + 1, '127.0.0.1', r));
    assert.equal((await call('POST', '/tv/samsung-settings')).status, 403); assert.equal(asked.length, 0);
    assert.deepEqual((await call('POST', '/tv/samsung-settings?k=' + KEY)).json, { ok: true });
    assert.deepEqual((await call('POST', '/tv/samsung-settings?quick=1&k=' + KEY)).json, { ok: true });
    assert.deepEqual(keys, ['KEY_MENU', 'KEY_MENU']); assert.ok(!/token/.test(asked[0]) && /&token=12345678$/.test(asked[1]), asked.join());
    assert.ok(!/12345678/.test(JSON.stringify([(await call('GET', '/tv/state?k=' + KEY)).json, (await call('GET', '/api/photos')).json])));
    answer = { event: 'ms.channel.unauthorized' }; assert.deepEqual((await call('POST', '/tv/samsung-settings?k=' + KEY)).json, { ok: false });
    tv.close(); assert.deepEqual((await call('POST', '/tv/samsung-settings?k=' + KEY)).json, { ok: false }); assert.equal(keys.length, 2);

    // Damaged settings do not open the photo page; the TV can.
    fs.writeFileSync(path.join(data, 'tvhome/settings.json'), ''); await restart();
    assert.equal((await call('GET', '/api/photos')).status, 401);
    assert.equal((await call('POST', '/api/login', { password: 'lost' })).status, 401);
    await call('POST', '/tv/password?k=' + KEY, { remove: true }); assert.equal((await call('GET', '/api/photos')).status, 200);

    // Two phones that went away in the middle of a photo: others can upload again.
    const net = require('net'), gone = [1, 2].map(() => { const s = net.connect(PORT, '127.0.0.1'); s.on('error', () => {}); s.write('POST /api/photos HTTP/1.1\r\nHost: 127.0.0.1:' + PORT + '\r\nContent-Type: application/octet-stream\r\nContent-Length: 1000\r\n\r\nabc'); return s; });
    await new Promise(r => setTimeout(r, 300)); assert.equal((await call('POST', '/api/photos', JPG)).status, 503);
    await new Promise(r => setTimeout(r, 31000)); assert.equal((await call('POST', '/api/photos', JPG)).status, 200); gone.forEach(s => s.destroy());
    console.log('PASS service');
  } finally { p.kill(); fs.rmSync(data, { recursive: true }); }
})().catch(e => { console.error(e); process.exit(1); });
