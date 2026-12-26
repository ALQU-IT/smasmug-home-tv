// main.js - TV Home's photo service, run by the TV's own Node.js (12 or newer
// on Tizen 6 and up) next to the Home page. Adapted from TV Home for LG.
//
// One small web server on port 8651 with two sides:
//   /tv/...   the Home page on this TV: photos, settings, and opening Samsung's
//             settings. Only from the TV
//             itself and only with the Home page's key.
//   the rest  the photo page for phones on the home network: add, reorder and
//             remove photos, and a few settings. It can do nothing else: no
//             apps, no launching.
//
// On a computer, for testing:  node app/service/main.js --dev [--data DIR] [--port N]
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var os = require('os');
var crypto = require('crypto');
var remote = null;
try { remote = require('./remote.js'); } catch (e) { log('no network remote: ' + e.message); }

var args = process.argv.slice(2);
function arg(name, def) { var i = args.indexOf(name); return i !== -1 && args[i + 1] ? args[i + 1] : def; }
var DEV = args.indexOf('--dev') !== -1;
var PORT = Number(arg('--port', 8651));
var PAGES = path.join(__dirname, '..', 'photos-ui'), LANG = path.join(__dirname, '..', 'lang.js');

var MAX_PHOTOS = 200;
var MAX_UPLOAD = 15 * 1024 * 1024;
var MAX_THUMB = 200 * 1024;
var MAX_TOTAL = 400 * 1024 * 1024;   // all photos together: a TV has little storage
var MAX_PIXELS = 3840 * 2400;        // a few KB can unpack to gigabytes: refused here, before the Home page has to show it
var MAX_UPLOADING = 2;               // each is held in memory

function log(line) { console.log('[tvhome] ' + line); }
function decode(s) { try { return decodeURIComponent(s); } catch (e) { return null; } }

// ---- storage ----------------------------------------------------------------------
// The app's own data folder; where that is differs between TVs, so the first
// place that can really be written is used.
var DATA = null;
function findStorage() {
  var app = path.resolve(__dirname, '..', '..', '..'), pkg = path.basename(app);   // <app>/res/wgt/service
  var places = DEV ? [path.resolve(arg('--data', path.join(__dirname, '..', '..', 'dev-data')))]
    : ['/opt/usr/home/owner/apps_rw/' + pkg + '/data', path.join(app, 'data'), '/opt/usr/home/owner/share/tvhome'];
  for (var i = 0; i < places.length; i++) {
    try {
      var dir = path.join(places[i], 'tvhome'), probe = path.join(dir, '.probe');
      fs.mkdirSync(path.join(dir, 'photos', '.thumbs'), { recursive: true });
      fs.writeFileSync(probe, 'x'); fs.unlinkSync(probe);
      DATA = dir;
      log('data in ' + dir);
      return;
    } catch (e) { log('not writable: ' + places[i] + ' (' + e.code + ')'); }
  }
}
function photoDir() { return path.join(DATA || '/nonexistent', 'photos'); }
function thumbDir() { return path.join(photoDir(), '.thumbs'); }
// Whole or not at all, also when the TV is unplugged meanwhile; readable by this app only.
function writeAtomic(file, data) {
  var part = file + '.part';
  try {
    var fd = fs.openSync(part, 'w', 384);   // 0600
    try { fs.writeFileSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(part, file);
  } catch (e) { try { fs.unlinkSync(part); } catch (x) {} throw e; }
}
function removeParts() {                    // left by a power cut
  [DATA, photoDir(), thumbDir()].forEach(function (dir) {
    fs.readdirSync(dir).forEach(function (n) { if (/\.part$/.test(n)) try { fs.unlinkSync(path.join(dir, n)); } catch (e) {} });
  });
}

// settings: name, lang ('' = as the device, en, it), inputs, photoSeconds, photoOrder, photoPassword (a hash), tvKey (a hash), remoteToken
var settings = {};
// Damaged settings may have held a password: the photo page then stays locked
// (nothing matches this one) until it is removed on the TV.
function loadSettings() {
  var file = path.join(DATA, 'settings.json');
  if (!fs.existsSync(file)) return;
  try { settings = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { settings = null; }
  if (!settings || typeof settings !== 'object') { log('settings damaged'); settings = { photoPassword: 'lost$' + crypto.randomBytes(32).toString('hex') }; }
}
function saveSettings() {
  rev++;
  if (!DATA) throw new Error('no storage on this TV');
  writeAtomic(path.join(DATA, 'settings.json'), JSON.stringify(settings, null, 2));
}
var rev = Date.now();        // changes with every change the Home page must hear about
var shownPhoto = '', wantedPhoto = null;

// ---- photos -----------------------------------------------------------------------
function photoNames() {
  var names;
  try { names = fs.readdirSync(photoDir()).filter(function (n) { return /^[^.].*\.(jpg|png|webp)$/i.test(n); }).sort(); } catch (e) { return []; }
  var order = (settings.photoOrder || []).filter(function (n) { return names.indexOf(n) !== -1; });
  return order.concat(names.filter(function (n) { return order.indexOf(n) === -1; }));
}
function photoBytes() {
  return photoNames().reduce(function (sum, n) { try { return sum + fs.statSync(path.join(photoDir(), n)).size; } catch (e) { return sum; } }, 0);
}
function saveOrder(names) { settings.photoOrder = names; saveSettings(); }
function magicExt(b) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return '.jpg';
  if (b.length > 8 && b.toString('hex', 0, 8) === '89504e470d0a1a0a') return '.png';
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  return '';
}
// Width and height from a picture's header; null if they are not there.
function pictureSize(b) {
  var ext = magicExt(b);
  if (ext === '.png') return b.length > 24 ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
  if (ext === '.webp') {
    var kind = b.toString('ascii', 12, 16);
    if (b.length < 30) return null;
    if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (kind === 'VP8L') { var v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, (v >>> 14 & 0x3fff) + 1]; }
    return null;
  }
  for (var i = 2; ext === '.jpg' && i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    var m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += m === 0x01 || (m >= 0xd0 && m <= 0xd8) ? 2 : 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
function fits(b, max) { var s = pictureSize(b); return !!s && s[0] > 0 && s[1] > 0 && s[0] * s[1] <= max; }
function lanAddress() {
  var nets = os.networkInterfaces(), found = '';
  Object.keys(nets).sort(function (a, b) {   // wired before wireless
    var rank = function (n) { return /^e/.test(n) ? 0 : /^wl/.test(n) ? 1 : 2; };
    return rank(a) - rank(b);
  }).forEach(function (n) {
    nets[n].forEach(function (x) { if (!found && (x.family === 'IPv4' || x.family === 4) && !x.internal) found = x.address; });
  });
  return found;
}

// ---- http helpers -----------------------------------------------------------------
var TYPES = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
function send(res, code, body, headers) {
  var h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  Object.keys(headers || {}).forEach(function (k) { h[k] = headers[k]; });
  res.writeHead(code, h);
  res.end(JSON.stringify(body));
}
function sendFile(res, file, headers) {
  fs.readFile(file, function (err, data) {
    if (err) return send(res, 404, { error: 'not found' });
    var h = { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' };
    Object.keys(headers || {}).forEach(function (k) { h[k] = headers[k]; });
    res.writeHead(200, h);
    res.end(data);
  });
}
// The request body, at most max bytes; null if it is bigger, breaks off or takes
// longer than two minutes (a phone that left the Wi-Fi must not hold its place).
function rawBody(req, max, cb) {
  var chunks = [], size = 0, done = false, late = setTimeout(function () { finish(null); req.destroy(); }, 120000);
  function finish(v) { if (!done) { done = true; clearTimeout(late); cb(v); } }
  req.on('data', function (c) { size += c.length; if (size > max) { finish(null); req.destroy(); } else if (!done) chunks.push(c); });
  req.on('end', function () { finish(Buffer.concat(chunks)); });
  req.on('error', function () { finish(null); });
  req.on('close', function () { finish(null); });
}
function jsonBody(req, res, cb) {
  rawBody(req, 65536, function (b) {
    var o = null;
    try { o = JSON.parse(b.toString() || '{}'); } catch (e) {}
    if (!o || typeof o !== 'object') return send(res, 400, { error: 'JSON needed' });
    try { cb(o); } catch (e) { log(e.message); if (!res.headersSent) send(res, 500, { error: 'cannot save: ' + e.message }); }
  });
}
function hash(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function same(a, b) { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); }

// ---- the Home page's side ---------------------------------------------------------
// The Home page makes itself a key and hands it over when it starts this
// service. The first key seen counts until the Home page brings another that
// way: a web page in the TV's browser has none, and can ask for nothing.
function fromThisTv(req) {
  var a = String(req.socket.remoteAddress || '').replace(/^::ffff:/i, '');
  if (a === '::1' || /^127\./.test(a)) return true;
  var nets = os.networkInterfaces();
  return Object.keys(nets).some(function (n) { return nets[n].some(function (x) { return x.address === a; }); });
}
function setKey(k) {
  if (!/^[0-9a-f]{32}$/.test(k || '') || settings.tvKey === hash(k)) return;
  settings.tvKey = hash(k);
  try { saveSettings(); } catch (e) { log(e.message); }
}
function language() { return settings.lang === 'it' || settings.lang === 'en' ? settings.lang : ''; }
function tvState() {
  return { rev: rev, name: settings.name || '', lang: language(), inputs: settings.inputs || {}, seconds: settings.photoSeconds || 30, password: !!settings.photoPassword,
    photos: photoNames(), ip: lanAddress(), port: PORT };
}
function tvSide(req, res, url, query) {
  var cors = { 'Access-Control-Allow-Origin': '*' };   // a packaged page has no origin of its own; the key is what counts
  if (!fromThisTv(req)) return send(res, 403, { error: 'only on the TV itself' });
  if (!settings.tvKey) setKey(query.k);
  if (!settings.tvKey || !same(hash(query.k || ''), settings.tvKey)) return send(res, 403, { error: 'key' }, cors);
  if (req.method === 'GET' && url === '/tv/state') return send(res, 200, tvState(), cors);
  if (req.method === 'GET' && url === '/tv/photo') {
    if (photoNames().indexOf(query.name) === -1) return send(res, 404, { error: 'no such photo' }, cors);
    var small = path.join(thumbDir(), query.name + '.jpg');
    return sendFile(res, query.small && fs.existsSync(small) ? small : path.join(photoDir(), query.name), cors);
  }
  if (req.method === 'POST' && url === '/tv/heartbeat') {
    return jsonBody(req, res, function (b) {
      shownPhoto = String(b.photo || '');
      var show = wantedPhoto; wantedPhoto = null;
      send(res, 200, { ok: true, state: b.rev === rev ? null : tvState(), show: show }, cors);
    });
  }
  if (req.method === 'POST' && url === '/tv/lang') {
    return jsonBody(req, res, function (b) { settings.lang = b.lang; settings.lang = language(); saveSettings(); send(res, 200, tvState(), cors); });
  }
  if (req.method === 'POST' && url === '/tv/samsung-settings') {
    if (!remote) return send(res, 200, { ok: false }, cors);
    return remote.menu([Number(arg('--remote', 8002)), Number(arg('--remote-plain', 8001))], settings.remoteToken, query.quick ? 4000 : 30000, function (err, token) {
      if (token && token !== settings.remoteToken) { settings.remoteToken = token; saveSettings(); }
      if (err) log('network remote: ' + err.message);
      send(res, 200, { ok: !err, why: err ? err.message : '' }, cors);
    });
  }
  if (req.method === 'POST' && url === '/tv/password') {   // forgotten: removed with the remote
    return jsonBody(req, res, function (b) {
      if (b.remove === true) { delete settings.photoPassword; saveSettings(); }
      send(res, 200, tvState(), cors);
    });
  }
  send(res, 404, { error: 'not found' }, cors);
}

// ---- the photo page's password ----------------------------------------------------
// Only a hash is kept. Signing in gives a cookie signed with a key made from
// that hash: it survives restarts and ends when the password changes.
var SESSION_DAYS = 30, ITERATIONS = 100000;
var LOGIN_MAX_FAILS = 5, LOGIN_WINDOW = 15 * 60 * 1000;   // per address
var loginFails = {}, checking = 0;

function hashPassword(pw, cb) {
  var salt = crypto.randomBytes(16);
  crypto.pbkdf2(Buffer.from(pw), salt, ITERATIONS, 32, 'sha256', function (err, k) {
    cb(err, err ? '' : ['pbkdf2-sha256', ITERATIONS, salt.toString('base64'), k.toString('base64')].join('$'));
  });
}
function checkPassword(pw, stored, cb) {
  var p = stored.split('$'), want = Buffer.from(p[3] || '', 'base64');
  if (p.length !== 4 || want.length < 16) return cb(false);
  crypto.pbkdf2(Buffer.from(pw), Buffer.from(p[2], 'base64'), Number(p[1]), want.length, 'sha256', function (err, got) { cb(!err && crypto.timingSafeEqual(got, want)); });
}
function signature(exp) { return crypto.createHmac('sha256', hash('tvhome-session|' + settings.photoPassword)).update(String(exp)).digest('hex'); }
function sessionCookie(on) {
  var exp = Date.now() + SESSION_DAYS * 86400000;
  return { 'Set-Cookie': 'tvhome_s=' + (on ? exp + '.' + signature(exp) : '') + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + (on ? SESSION_DAYS * 86400 : 0) };
}
function signedIn(req) {
  if (!settings.photoPassword) return true;
  var m = /(?:^|;\s*)tvhome_s=(\d{1,15})\.([0-9a-f]{64})/.exec(String(req.headers.cookie || ''));
  return !!m && Number(m[1]) > Date.now() && same(m[2], signature(m[1]));
}
function recentFails(ip) {
  var now = Date.now(), list = (loginFails[ip] || []).filter(function (t) { return now - t < LOGIN_WINDOW; });
  if (list.length) loginFails[ip] = list; else delete loginFails[ip];
  return list.length;
}
function login(req, res) {
  var ip = String(req.socket.remoteAddress || '');
  jsonBody(req, res, function (b) {
    if (!settings.photoPassword) return send(res, 200, { ok: true });
    if (recentFails(ip) >= LOGIN_MAX_FAILS) return send(res, 429, { error: 'Too many wrong passwords. Try again in 15 minutes.' });
    if (checking >= 2) return send(res, 503, { error: 'busy, try again in a moment' });   // hashing shares its threads with reading the photos
    checking++;
    // Counted before the answer is known: guesses sent at the same time count, too.
    (loginFails[ip] = loginFails[ip] || []).push(Date.now());
    checkPassword(String(b.password || '').slice(0, 256), settings.photoPassword, function (ok) {
      checking--;
      if (!ok) return send(res, 401, { error: 'Wrong password.' });
      delete loginFails[ip];
      send(res, 200, { ok: true }, sessionCookie(true));
    });
  });
}

// ---- the photo page (home network) --------------------------------------------------
// Other websites cannot use it: no CORS headers, a POST's Origin must be this
// page, and only IP addresses, localhost and *.local are answered (no DNS rebinding).
function hostAllowed(req) {
  var h = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.indexOf(':') !== -1 || h === 'localhost' || /\.local$/.test(h);
}
function sameOrigin(req) { var o = req.headers.origin; return !o || o === 'http://' + req.headers.host; }

function info() {
  return { photos: photoNames().map(function (n) {
    var small = fs.existsSync(path.join(thumbDir(), n + '.jpg'));
    return { name: n, thumb: (small ? '/thumbs/' : '/photos/') + encodeURIComponent(n) };
  }), shown: shownPhoto, seconds: settings.photoSeconds || 30, max: MAX_PHOTOS, password: !!settings.photoPassword,
    name: settings.name || '', lang: language(), inputs: settings.inputs || {}, storage: !!DATA };
}
function text(v, max) { return (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max); }

function phoneSide(req, res, url, query) {
  if (!hostAllowed(req)) return send(res, 403, { error: 'use the TV\'s IP address' });
  if (req.method !== 'GET' && !sameOrigin(req)) return send(res, 403, { error: 'cross-origin request refused' });
  var type = String(req.headers['content-type'] || ''), json = /^application\/json/.test(type), binary = /^application\/octet-stream/.test(type);

  if (req.method === 'GET' && url === '/login') {
    if (settings.photoPassword) return sendFile(res, path.join(PAGES, 'login.html'));
    res.writeHead(302, { Location: '/' }); return res.end();
  }
  if (req.method === 'GET' && url === '/lang.js') {          // the sign-in page needs it, too
    return fs.readFile(LANG, 'utf8', function (err, js) {
      if (err) return send(res, 404, { error: 'not found' });
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' });
      res.end('var LANG_CHOSEN = ' + JSON.stringify(language()) + ';\n' + js);
    });
  }
  if (req.method === 'POST' && url === '/api/login' && json) return login(req, res);
  if (!signedIn(req)) {
    if (req.method === 'GET' && url === '/') { res.writeHead(302, { Location: '/login' }); return res.end(); }
    return send(res, 401, { error: 'sign in first', login: true });
  }

  if (req.method === 'GET') {
    if (url === '/') return sendFile(res, path.join(PAGES, 'index.html'));
    if (url === '/api/photos') return send(res, 200, info());
    var m = /^\/(photos|thumbs)\/(.+)$/.exec(url);
    if (m && photoNames().indexOf(m[2]) !== -1) return sendFile(res, m[1] === 'photos' ? path.join(photoDir(), m[2]) : path.join(thumbDir(), m[2] + '.jpg'));
    return send(res, 404, { error: 'not found' });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'GET or POST' });

  // A photo, already scaled by the page. octet-stream: a form on another site cannot send that.
  if (url === '/api/photos') {
    var len = Number(req.headers['content-length']);
    if (!binary || !len) return send(res, 415, { error: 'send the photo as application/octet-stream' });
    if (!DATA) return send(res, 507, { error: 'this TV gives TV Home no storage' });
    if (len > MAX_UPLOAD) return send(res, 413, { error: 'photo too big (15 MB at most)' });
    if (uploading >= MAX_UPLOADING) return send(res, 503, { error: 'busy, try again in a moment' });
    if (photoNames().length + uploading >= MAX_PHOTOS) return send(res, 409, { error: 'at most ' + MAX_PHOTOS + ' photos' });
    if (photoBytes() + len > MAX_TOTAL) return send(res, 507, { error: 'no room: remove some photos first' });
    uploading++;
    return rawBody(req, MAX_UPLOAD, function (buf) {
      uploading--;
      if (!buf) return send(res, 400, { error: 'the photo did not arrive whole' });
      var ext = magicExt(buf);
      if (!ext) return send(res, 415, { error: 'not a JPEG, PNG or WebP picture' });
      if (!fits(buf, MAX_PIXELS)) return send(res, 413, { error: 'the picture is damaged or has too many pixels (3840 x 2400 at most)' });
      var name = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15) + '-' + crypto.randomBytes(3).toString('hex') + ext;
      try { writeAtomic(path.join(photoDir(), name), buf); saveOrder(photoNames()); } catch (e) { return send(res, 500, { error: 'cannot save: ' + e.message }); }
      send(res, 200, { ok: true, name: name });
    });
  }
  if (url === '/api/thumb') {
    if (!binary) return send(res, 415, { error: 'application/octet-stream' });
    if (photoNames().indexOf(query.name) === -1) return send(res, 404, { error: 'no such photo' });
    return rawBody(req, MAX_THUMB, function (buf) {
      if (!buf || magicExt(buf) !== '.jpg' || !fits(buf, 640 * 640)) return send(res, 415, { error: 'a small JPEG of at most 200 KB' });
      try { writeAtomic(path.join(thumbDir(), query.name + '.jpg'), buf); } catch (e) { return send(res, 500, { error: e.message }); }
      send(res, 200, { ok: true });
    });
  }

  if (!json) return send(res, 415, { error: 'application/json' });
  if (url === '/api/logout') return send(res, 200, { ok: true }, sessionCookie(false));
  jsonBody(req, res, function (b) {
    var names = photoNames();
    if (url === '/api/photos/order' && Array.isArray(b.order)) {
      var order = b.order.filter(function (n, i) { return names.indexOf(n) !== -1 && b.order.indexOf(n) === i; });
      saveOrder(order.concat(names.filter(function (n) { return order.indexOf(n) === -1; })));
      return send(res, 200, info());
    }
    if (url === '/api/photos/delete' || url === '/api/photos/show') {
      if (names.indexOf(b.name) === -1) return send(res, 404, { error: 'no such photo' });
      if (url === '/api/photos/show') { wantedPhoto = b.name; return send(res, 200, { ok: true }); }
      fs.unlinkSync(path.join(photoDir(), b.name));
      try { fs.unlinkSync(path.join(thumbDir(), b.name + '.jpg')); } catch (e) {}
      saveOrder(photoNames());
      return send(res, 200, info());
    }
    if (url === '/api/settings') {
      if ('photoSeconds' in b) {
        var s = Math.round(Number(b.photoSeconds));
        if (!(s >= 5 && s <= 86400)) return send(res, 400, { error: 'photoSeconds: 5 to 86400' });
        settings.photoSeconds = s;
      }
      if ('lang' in b) { settings.lang = b.lang; settings.lang = language(); }
      if ('name' in b) settings.name = text(b.name, 40);
      if (b.inputs && typeof b.inputs === 'object') {
        settings.inputs = {};
        [1, 2, 3, 4].forEach(function (n) { var v = text(b.inputs[n], 24); if (v) settings.inputs[n] = v; });
      }
      saveSettings();
      return send(res, 200, info());
    }
    if (url === '/api/password') {
      var pw = typeof b.password === 'string' ? b.password : '?';   // '?': too short, refused
      if (!pw) { delete settings.photoPassword; saveSettings(); return send(res, 200, info(), sessionCookie(false)); }
      if (pw.length < 4 || pw.length > 256) return send(res, 400, { error: 'at least 4 characters' });
      return hashPassword(pw, function (err, h) {
        try { if (err) throw err; settings.photoPassword = h; saveSettings(); } catch (e) { return send(res, 500, { error: e.message }); }
        send(res, 200, info(), sessionCookie(true));   // every other device has to sign in again
      });
    }
    send(res, 404, { error: 'not found' });
  });
}
var uploading = 0;

var server = http.createServer(function (req, res) {
  var parts = String(req.url || '/').split('?'), url = decode(parts[0]), query = {};
  if (url === null) return send(res, 400, { error: 'bad address' });
  (parts[1] || '').split('&').forEach(function (kv) { var i = kv.indexOf('='), v = i > 0 ? decode(kv.slice(i + 1)) : null; if (v !== null) query[kv.slice(0, i)] = v; });
  if (url.indexOf('/tv/') === 0) tvSide(req, res, url, query); else phoneSide(req, res, url, query);
});
server.setTimeout(30000);   // idle connections; newer Node versions would keep them for ever
server.on('error', function (e) {
  log(e.message);
  if (e.code === 'EADDRINUSE') setTimeout(listen, 10000);   // the version before this one may still be closing
});
function listen() { if (!server.listening) server.listen(PORT, '0.0.0.0'); }

// ---- the TV starts and asks -------------------------------------------------------------
var started = false;
function start() {
  if (!started) { started = true; findStorage(); if (DATA) { removeParts(); loadSettings(); } listen(); }
  // The Home page's key, if this start brings one.
  try {
    var data = tizen.application.getCurrentApplication().getRequestedAppControl().appControl.data;
    for (var i = 0; i < data.length; i++) if (data[i].key === 'tvhome_key') setKey(data[i].value[0]);
  } catch (e) {}
}
module.exports.onStart = start;
module.exports.onRequest = start;
module.exports.onStop = module.exports.onExit = function () { server.close(); };
if (DEV) { start(); server.on('listening', function () { log('http://127.0.0.1:' + PORT + '/'); }); }
