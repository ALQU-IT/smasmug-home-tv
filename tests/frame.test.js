// Framing a photo on the phone page: what is in the frame is what arrives.
'use strict';
const assert = require('assert').strict, fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFileSync } = require('child_process');
const { chromium } = require('playwright');
const SHOTS = process.argv[2], PORT = 8653, data = fs.mkdtempSync(path.join(os.tmpdir(), 'tvhome-frame-'));
(async () => {
  // Dark at the top, bright at the bottom: the grey of a row tells where it was. And one of a phone, stored sideways.
  const tall = path.join(data, 'tall.png'), wide = path.join(data, 'wide.png'), exif = path.join(data, 'exif.jpg'), bad = path.join(data, 'bad.jpg');
  execFileSync('convert', ['-size', '1800x3200', 'gradient:black-white', tall]);
  execFileSync('convert', ['-size', '1200x6000', 'gradient:black-white', '-rotate', '270', wide]);   // left to right
  execFileSync('convert', ['-size', '1800x3200', 'gradient:black-white', '-rotate', '270', exif]);
  const raw = fs.readFileSync(exif), tag = Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000', 'hex');   // orientation 6: turn it a quarter right
  fs.writeFileSync(exif, Buffer.concat([raw.slice(0, 2), tag, raw.slice(2)]));
  fs.writeFileSync(bad, 'no picture');
  const service = spawn(process.env.TV_NODE || 'node', [path.join(__dirname, '../app/service/main.js'), '--dev', '--data', data, '--port', String(PORT)]);
  await new Promise(ok => service.stdout.on('data', d => /http:/.test(d) && ok()));
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); ctx.setDefaultTimeout(8000);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:' + PORT + '/');
    const count = () => page.evaluate(() => fetch('/api/photos').then(r => r.json()).then(j => j.photos.length));
    const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 5, what + ': ' + a + ', expected ' + b);
    // Pick, frame, add; then the greys at the middle of each edge of the photo on the TV: top, bottom, left, right.
    const add = async (file, act) => {
      const n = await count();
      await page.setInputFiles('#file', file); await page.waitForSelector('#framer[open]');
      if (act) await act();
      await page.click('#frame-add'); await page.waitForFunction(() => !busy);
      assert.equal(await count(), n + 1);
      return page.evaluate(async () => {
        const all = (await (await fetch('/api/photos')).json()).photos, img = new Image();
        img.src = '/photos/' + all[all.length - 1].name; await img.decode();
        const c = document.createElement('canvas'), w = c.width = img.width, h = c.height = img.height, g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const at = (x, y) => g.getImageData(x, y, 1, 1).data[0];
        return { size: [w, h], top: at(w >> 1, 1), bottom: at(w >> 1, h - 2), left: at(1, h >> 1), right: at(w - 2, h >> 1) };
      });
    };
    const box = () => page.$eval('#frame', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const grey = row => row / 3200 * 255, H = 1800 * 9 / 16;

    let p = await add(tall);
    assert.deepEqual(p.size, [1800, 1013]); near(p.top, grey((3200 - H) / 3), 'a third from the top'); near(p.bottom, grey((3200 - H) / 3 + H), 'bottom');
    p = await add(exif); near(p.top, grey((3200 - H) / 3), 'a phone photo, turned upright');
    p = await add(tall, () => page.click('#frame-centre')); near(p.top, grey((3200 - H) / 2), 'centred');
    p = await add(tall, async () => { const b = await box(); await page.mouse.move(b.x + 100, b.y + 50); await page.mouse.down(); await page.mouse.move(b.x + 100, b.y + 50 + b.h * .5, { steps: 5 }); await page.mouse.up(); });
    near(p.top, grey((3200 - H) / 3 - H / 2), 'dragged down by half a frame');
    p = await add(tall, async () => { const b = await box(); for (let i = 0; i < 4; i++) { await page.mouse.move(b.x + 100, b.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 100, b.y + 190); await page.mouse.up(); } });
    near(p.top, 0, 'not past the edge');
    p = await add(tall, async () => { await page.click('#frame-centre'); await page.$eval('#zoom', z => { z.value = 50; z.dispatchEvent(new Event('input')); }); });
    assert.deepEqual(p.size, [900, 506]); near(p.top, grey(1600 - H / 4), 'zoomed to twice the size');
    p = await add(tall, async () => {                                     // two fingers, apart by twice as much
      await page.click('#frame-centre');
      const b = await box(), cdp = await ctx.newCDPSession(page), y = b.y + b.h / 2, x = b.x + b.w / 2;
      const touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }] : [] });
      await touch('touchStart', 40); for (let d = 45; d <= 80; d += 5) await touch('touchMove', d); await touch('touchEnd');
    });
    assert.ok(Math.abs(p.size[0] - 900) < 25, 'pinched to twice the size: ' + p.size); near(p.top, grey(1600 - H / 4), 'pinched around the middle');
    p = await add(tall, () => page.click('#frame-turn')); assert.deepEqual(p.size, [2080, 1170]); near(p.left, 255, 'turned, left'); near(p.right, 0, 'turned, right');
    p = await add(wide); assert.deepEqual(p.size, [2080, 1170]); near(p.left, (6000 - 1200 * 16 / 9) / 2 / 6000 * 255, 'a panorama, its middle');
    if (SHOTS) { await page.setInputFiles('#file', path.join(__dirname, '../app/photos/03-dusk.jpg')); await page.waitForSelector('#framer[open]'); await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOTS, 'frame-phone.jpg'), type: 'jpeg', quality: 88 }); await page.click('#frame-cancel'); await page.waitForFunction(() => !busy); }

    // Several: one that is no picture is named, cancelling keeps the ones before, Add all asks no more.
    let n = await count();
    await page.setInputFiles('#file', [tall, bad, tall, tall]); await page.waitForSelector('#framer[open]'); await page.click('#frame-add');
    await page.waitForFunction(() => document.querySelector('#framer[open] h2') && document.getElementById('framer-title').textContent === 'Photo 3 of 4');
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !busy);
    assert.equal(await count(), n + 1); assert.match(await page.textContent('#notice'), /bad\.jpg: cannot read this picture/); assert.equal(await page.textContent('#progress-label'), '1 of 2 added');
    n = await count();
    await page.setInputFiles('#file', [tall, tall, tall]); await page.waitForSelector('#framer[open]'); await page.click('#frame-all'); await page.waitForFunction(() => !busy);
    assert.equal(await count(), n + 3);
    await page.setInputFiles('#file', tall); await page.waitForSelector('#framer[open]'); assert.ok(await page.isHidden('#frame-all')); await page.click('#frame-cancel'); await page.waitForFunction(() => !busy);
    assert.equal(await count(), n + 3);
    // Fifteen from a phone that takes the files back while the first is being framed: all arrive, and the page shows them.
    const lent = Array.from({ length: 15 }, (_, i) => path.join(data, 'lent' + i + '.jpg')); lent.forEach(f => fs.copyFileSync(path.join(__dirname, '../app/photos/03-dusk.jpg'), f));
    await page.setInputFiles('#file', lent); await page.waitForSelector('#framer[open]'); await page.waitForTimeout(500); lent.forEach(f => fs.unlinkSync(f));
    await page.click('#frame-all'); await page.waitForFunction(() => !busy);
    assert.equal(await page.textContent('#notice'), ''); assert.equal(await count(), n + 18); await page.waitForFunction(k => document.querySelectorAll('.deck-card').length === k, n + 18);
    // A HEIC photo says so.
    const heic = path.join(data, 'a.heic'); fs.writeFileSync(heic, Buffer.concat([Buffer.from('\0\0\0\x18ftypheic'), Buffer.alloc(40)]));
    await page.setInputFiles('#file', heic); await page.waitForFunction(() => /a HEIC photo/.test(document.getElementById('notice').textContent) && !busy);
    assert.deepEqual(errors, []);
    console.log('PASS frame');
  } finally { await browser.close(); service.kill(); fs.rmSync(data, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
