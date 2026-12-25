// build.js - packs app/ into dist/TV-Home-<version>.wgt, for Apps2Samsung.
//   node build.js
// Not signed: Apps2Samsung signs it for your TV when it installs it.
'use strict';

const fs = require('fs'), path = require('path'), zlib = require('zlib');
const APP = path.join(__dirname, 'app');

function files(dir, rel) {
  return fs.readdirSync(dir, { withFileTypes: true }).filter(f => !f.name.startsWith('.')).sort((a, b) => (a.name < b.name ? -1 : 1))
    .reduce((all, f) => all.concat(f.isDirectory() ? files(path.join(dir, f.name), rel + f.name + '/') : [rel + f.name]), []);
}
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(b) { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function zip(entries) {
  const DATE = (46 << 9) | (1 << 5) | 1;   // a fixed date: the same files give the same package
  const parts = [], central = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const packed = zlib.deflateRawSync(data, { level: 9 }), small = packed.length < data.length;
    const body = small ? packed : data, n = Buffer.from(name), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(small ? 8 : 0, 8); h.writeUInt16LE(DATE, 12);
    h.writeUInt32LE(crc32(data), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(offset, 42);
    parts.push(h, n, body); central.push(c, n);
    offset += 30 + n.length + body.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat(parts.concat([dir, end]));
}

const names = files(APP, '').sort((a, b) => (a === 'config.xml' ? -1 : b === 'config.xml' ? 1 : 0));
const config = fs.readFileSync(path.join(APP, 'config.xml'), 'utf8');
const version = /<widget[^>]*\sversion="([\d.]+)"/.exec(config)[1];
const out = path.join(__dirname, 'dist', 'TV-Home-' + version + '.wgt');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, zip(names.map(n => [n, fs.readFileSync(path.join(APP, n))])));
console.log(path.relative(process.cwd(), out) + '  ' + Math.round(fs.statSync(out).size / 1024) + ' KB, ' + names.length + ' files');
