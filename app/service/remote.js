// remote.js - presses the Menu key through the TV's own network remote (the one
// phone apps use, ports 8002 and 8001 on this TV). It opens Samsung's full
// settings; starting org.tizen.menu, all an app can do, shows the small bar on
// many TVs. The TV asks once to allow "TV Home" and then gives a token.
// How it talks: APL Launcher (github.com/Knikt/APL-Launcher-for-TizenOS, MIT).
'use strict';

var net = require('net');
var tls = require('tls');
var crypto = require('crypto');

var NAME = Buffer.from('TV Home').toString('base64');
var MENU = JSON.stringify({ method: 'ms.remote.control', params: { Cmd: 'Click', DataOfCmd: 'KEY_MENU', Option: 'false', TypeOfRemote: 'SendRemoteKey' } });

// A text message as a browser sends it: masked, and shorter than 65536 bytes.
function frame(text) {
  var data = Buffer.from(text), mask = crypto.randomBytes(4), long = data.length > 125, head = Buffer.alloc(long ? 4 : 2);
  head[0] = 0x81;
  head[1] = 0x80 | (long ? 126 : data.length);
  if (long) head.writeUInt16BE(data.length, 2);
  for (var i = 0; i < data.length; i++) data[i] ^= mask[i % 4];
  return Buffer.concat([head, mask, data]);
}
// One message off the front of what has arrived: { text, rest }, or null when it is not all there yet.
function unframe(b) {
  if (b.length < 2) return null;
  var n = b[1] & 127, at = 2;
  if (n === 126) { if (b.length < 4) return null; n = b.readUInt16BE(2); at = 4; }
  else if (n === 127) { if (b.length < 10) return null; n = b.readUInt32BE(2) * 4294967296 + b.readUInt32BE(6); at = 10; }
  if (b.length < at + n) return null;
  return { text: (b[0] & 15) === 1 ? b.slice(at, at + n).toString() : '', rest: b.slice(at + n) };
}

// cb(error, token): the key was sent; token: a new one to keep, or null.
function one(secure, port, token, ms, cb) {
  var got = Buffer.alloc(0), open = false, sent = false, done = false, fresh = null, s;
  var timer = setTimeout(function () { finish(new Error('no answer')); }, ms);
  function finish(err) { if (done) return; done = true; clearTimeout(timer); if (s) s.destroy(); cb(sent ? null : err, fresh); }
  function hello() {
    s.write('GET /api/v2/channels/samsung.remote.control?name=' + encodeURIComponent(NAME) + (token ? '&token=' + token : '') + ' HTTP/1.1\r\nHost: 127.0.0.1:' + port +
      '\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ' + crypto.randomBytes(16).toString('base64') + '\r\n\r\n');
  }
  function data(d) {
    got = Buffer.concat([got, d]);
    if (got.length > 1048576) return finish(new Error('too much'));
    if (!open) {
      var end = got.indexOf('\r\n\r\n');
      if (end === -1) return;
      if (!/^HTTP\/1\.1 101/.test(got.toString('latin1', 0, 12))) return finish(new Error('refused'));
      open = true; got = got.slice(end + 4);
    }
    for (var m = unframe(got); m && !done; m = unframe(got)) { got = m.rest; message(m.text); }
  }
  function message(text) {
    var m = {};
    try { m = JSON.parse(text) || {}; } catch (e) {}
    if (m.event === 'ms.channel.unauthorized') return finish(new Error('not allowed'));
    if (m.event === 'ms.channel.timeOut') return finish(new Error('no answer'));
    if (m.event !== 'ms.channel.connect' || sent) return;
    if (m.data && /^\w{1,64}$/.test(m.data.token)) fresh = String(m.data.token);
    s.write(frame(MENU)); sent = true;
    setTimeout(finish, 400, null);          // closed at once, the TV drops the key
  }
  // This TV's own certificate is signed by nobody; the connection never leaves the TV.
  s = secure ? tls.connect({ host: '127.0.0.1', port: port, rejectUnauthorized: false }, hello) : net.connect(port, '127.0.0.1', hello);
  s.on('data', data);
  s.on('error', finish);
  s.on('close', function () { finish(new Error('closed')); });
}

exports.menu = function (ports, token, ms, cb) {
  one(true, ports[0], token, ms, function (err, fresh) {
    if (!err || err.message === 'no answer') return cb(err, fresh);
    one(false, ports[1], '', ms, function (e, f) { cb(e && err, f); });
  });
};
