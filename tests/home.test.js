// The Home screen in Chromium, driven by the remote's keys, against a stand-in
// for the TV's Tizen API and the real photo service.
//   node tests/home.test.js [folder for screenshots]
'use strict';
const assert = require('assert').strict, fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFileSync } = require('child_process');
const { chromium } = require('playwright');
const SHOTS = process.argv[2], data = fs.mkdtempSync(path.join(os.tmpdir(), 'tvhome-'));
const PAGE = 'file://' + path.join(__dirname, '../app/index.html');
const wait = ms => new Promise(r => setTimeout(r, ms));

// What the TV answers. Kept: launched apps, the chosen source, the service start.
function fakeTizen(o) {
  const app = (id, name, show, iconPath) => ({ id, name, packageId: id.split('.')[0], iconPath: iconPath || '', show: show !== false });
  const log = window.LOG = { launched: [], source: null, service: [] };
  window.INSTALLED = [app('TVHomeS001.home', 'TV Home'), app('org.tizen.netflix-app', 'Netflix'), app('9Ur5IzDKqV.TizenYouTube', 'YouTube'),
    app('com.samsung.tv.cobalt-yt', 'com.samsung.tv.cobalt-yt', false), app('rJeHak5zRg.Spotify', 'Spotify', true, o.icon), app('MCmYXNxgcu.DisneyPlus', 'Disney+'),
    app('AprZAARz4r.Jellyfin', 'Jellyfin'), app('org.tizen.browser', 'browser'), app('com.samsung.tv.store', 'store', false), app('com.samsung.tv.csfs', 'csfs', false),
    app('vetrotvapp.app', 'Vetro'), app('klciSQIYEM.ContinueWatchingService', 'Plex Service'), app('com.samsung.tv.adplayer', 'Ads'), app('abcdefghij.Hidden', 'Background', false),
    app('aaaaaaaaaa.One', 'Alpha', true, o.generic), app('bbbbbbbbbb.Two', 'Beta', true, o.generic), app('cccccccccc.Weather', 'Weather Channel')];
  window.tizen = {
    ApplicationControl: function (op, u, m, c, data) { this.data = data; }, ApplicationControlData: function (k, v) { this.key = k; this.value = v; },
    application: {
      getCurrentApplication: () => ({ appInfo: { id: 'TVHomeS001.home', packageId: 'TVHomeS001' } }),
      getAppsInfo: (ok, no) => o.appsFail-- > 0 ? no(new Error('busy')) : setTimeout(() => ok(window.INSTALLED), 20),
      launch: (id, ok, no) => id === 'com.samsung.tv.home.media' || id === window.REFUSE ? no(new Error('NotFoundError')) : (log.launched.push(id), ok()),
      launchAppControl: (c, id, ok) => { (id === 'org.tizen.tv-viewer' ? log.viewer = c.data.map(d => d.key + '=' + d.value[0]) : log.service.push([id, c.data[0].key, c.data[0].value[0]])); ok(); }
    },
    package: { setPackageInfoEventListener: l => { window.PKG = l; }, getPackageInfo: (id, ok, no) => no(new Error('no')) },
    systeminfo: { getPropertyValue: (p, ok, no) => p === 'VIDEOSOURCE' ? window.MUTE ? no(new Error(window.MUTE)) : ok({ connected: [{ type: 'HDMI', number: 1 }, { type: 'TV', number: 1 }], disconnected: [{ type: 'HDMI', number: 2 }] }) : p === 'WIFI_NETWORK' ? ok({ ipAddress: '192.168.1.50' }) : no(new Error('no')) },
    tvwindow: { setSource: (s, ok, no, type) => { if (window.MUTE) return no(new Error('no')); log.source = s.type + s.number + type; ok(); } },
    time: { getTimeFormat: () => 'h:m:s ap' }
  };
}
(async () => {
  const icon = path.join(data, 'spotify.png'), generic = path.join(data, 'generic.png'), user = path.join(data, 'mine.jpg');
  execFileSync('convert', ['-size', '512x423', 'xc:#101418', '-fill', '#1ed760', '-draw', 'circle 256,211 256,90', icon]);
  execFileSync('convert', ['-size', '256x256', 'gradient:red-blue', generic]);
  execFileSync('convert', ['-size', '3000x2000', 'gradient:#204060-#e0a060', user]);
  const service = spawn(process.env.TV_NODE || 'node', [path.join(__dirname, '../app/service/main.js'), '--dev', '--data', data]);
  await new Promise(ok => service.stdout.on('data', d => /http:/.test(d) && ok()));
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'en-GB' }); ctx.setDefaultTimeout(8000);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => { if (!/wrt:service/.test(e.message)) errors.push(e.message); });
    await page.clock.install({ time: new Date('2026-12-25T21:46:10') }); await page.clock.resume();
    await page.addInitScript(fakeTizen, { icon, generic, appsFail: 1 });
    const key = async (code, ms) => { await page.evaluate(c => { const e = new Event('keydown', { bubbles: true, cancelable: true }); e.keyCode = c; document.dispatchEvent(e); }, code); if (ms) await wait(ms);
      await page.evaluate(c => { const e = new Event('keyup', { bubbles: true }); e.keyCode = c; document.dispatchEvent(e); }, code); if (code === 13) await wait(200); };
    const L = 37, U = 38, R = 39, D = 40, OK = 13, BACK = 10009, HOLD = 800;
    const dock = () => page.$$eval('#dockRow .label', a => a.map(x => x.textContent)), grid = id => page.$$eval('#' + id + ' .label', a => a.map(x => x.textContent));
    const focus = () => page.$eval('.tile.focus .label', x => x.textContent), menu = () => page.$$eval('.menu-back.show .menu-item', a => a.map(x => x.textContent));
    const toast = () => page.$eval('#toast', x => x.textContent), log = () => page.evaluate(() => window.LOG);
    const pick = async text => { const i = (await menu()).indexOf(text); assert.ok(i >= 0, text + ' in ' + await menu()); const at = await page.$$eval('.menu-item', a => a.findIndex(x => x.classList.contains('focus'))); for (let k = at; k < i; k++) await key(D); await key(OK); };
    const shot = async n => { if (SHOTS) { await wait(2600); await page.screenshot({ path: path.join(SHOTS, n + '.jpg'), quality: 90, type: 'jpeg' }); } };

    // The TV is still busy (the first answer fails): the dock is never empty, then the apps come.
    await page.goto(PAGE);
    assert.deepEqual(await dock(), ['TV Home']);
    await page.waitForFunction(() => document.querySelectorAll('#dockRow .tile').length === 7);
    assert.deepEqual(await dock(), ['Netflix', 'YouTube', 'Disney+', 'Spotify', 'Jellyfin', 'HDMI 1', 'Settings']);   // HDMI 1: something is connected
    await page.waitForFunction(() => document.querySelectorAll('#gridApps .tile').length);   // built a moment after the dock
    assert.deepEqual(await grid('gridApps'), ['Netflix', 'YouTube', 'Disney+', 'Spotify', 'Jellyfin', 'Internet', 'Vetro', 'Apps', 'Alpha', 'Beta', 'Weather Channel', 'Settings', 'Samsung Home', 'TV Home']);
    assert.deepEqual(await grid('gridInputs'), ['Live TV', 'HDMI 1', 'HDMI 2']);
    assert.equal(await page.textContent('#clock'), '21:46'); assert.equal(await page.textContent('#greet'), 'Good evening');
    assert.equal(await page.textContent('#date'), 'Friday 25 December');
    // The dock's glass is round without being clipped (Samsung TVs do not clip it): its picture's corners are empty.
    assert.deepEqual(await page.evaluate(() => { const c = document.getElementById('dockGlass'), g = c.getContext('2d'), a = (x, y) => g.getImageData(x, y, 1, 1).data[3], w = c.width - 1, h = c.height - 1;
      return [a(0, 0), a(w, 0), a(0, h), a(w, h), a(12, 12), a(16, 16), a(w >> 1, 0), a(0, h >> 1), c.width === c.parentNode.offsetWidth]; }), [0, 0, 0, 0, 0, 255, 255, 255, true]);

    // Icons: one with its own background fills the tile; the TV's stand-in picture does not count.
    await page.waitForSelector('#dockRow .tile:nth-child(4) .face.fill img');
    await wait(300);
    assert.equal(await page.$$eval('#gridApps .face img', a => a.length), 1, 'only Spotify has a real icon');

    assert.deepEqual(await page.evaluate(() => APPS[1].ids), ['com.samsung.tv.cobalt-yt', '9Ur5IzDKqV.TizenYouTube']);

    // The service answers this page's key.
    await page.waitForFunction(() => /Photos {2}http/.test(document.getElementById('address').textContent));

    // Moving and opening; a repeated or paired OK while held opens the options, not the app.
    await key(R); await key(R); await key(R); assert.equal(await focus(), 'Spotify'); await shot('home');
    await key(OK); assert.deepEqual((await log()).launched, ['rJeHak5zRg.Spotify']); assert.equal(await page.textContent('#toastText'), 'Opening Spotify');
    for (let i = 0; i < 9; i++) { await page.evaluate(() => ['keydown', 'keyup'].forEach(t => { const e = new Event(t); e.keyCode = 13; document.dispatchEvent(e); })); await wait(100); }
    await wait(200);
    assert.deepEqual(await menu(), ['Move', 'Remove from dock', 'Hide', 'Cancel']); await shot('options');
    await pick('Move'); await key(L); await key(L); await key(L); await key(L);
    assert.deepEqual((await dock()).slice(0, 3), ['Spotify', 'Netflix', 'YouTube']);
    await key(OK); assert.equal((await log()).launched.length, 1, 'dropping a tile opens nothing');

    // A refused start says so.
    await page.evaluate(() => { window.REFUSE = 'rJeHak5zRg.Spotify'; }); await key(OK); assert.match(await toast(), /Could not open Spotify/); await page.evaluate(() => { window.REFUSE = ''; });

    // All apps: hide, show again, add to the dock.
    await key(D); assert.equal(await focus(), 'Netflix'); await shot('all-apps');
    await key(D); assert.equal(await focus(), 'Apps'); await key(R); await key(OK, HOLD); await pick('Hide');
    assert.deepEqual(await grid('gridHidden'), ['Alpha']);
    for (let i = 0; i < 4; i++) await key(D); assert.equal(await focus(), 'Alpha'); await key(OK, HOLD); await pick('Show again');
    assert.deepEqual(await grid('gridHidden'), []);
    assert.equal(await focus(), 'HDMI 2'); await key(L); await key(OK, HOLD); await pick('Remove from dock'); await key(OK, HOLD); await pick('Add to dock'); await key(L); await key(OK);
    assert.deepEqual(await dock(), ['Spotify', 'Netflix', 'YouTube', 'Disney+', 'Jellyfin', 'HDMI 1', 'Settings']);
    await key(OK); assert.equal((await log()).source, 'HDMI1MAIN'); assert.equal((await log()).launched.pop(), 'org.tizen.tv-viewer');

    // The TV's settings; a TV that refuses says what to do instead.
    const page1 = ['org.tizen.menu', 'menuitem', 'networksettings'];
    await key(R); assert.equal(await focus(), 'Settings'); await key(OK); assert.deepEqual((await log()).service.pop(), page1);
    const way = async name => { await key(OK, HOLD); await pick('Open in another way'); await pick(name); await wait(300); };
    await way("The remote's Menu key"); assert.equal(await toast(), "Could not open Settingsthe TV's network remote is off");   // not kept
    await key(OK); assert.deepEqual((await log()).service.pop(), page1);
    await way("Samsung's settings app"); await key(OK); assert.deepEqual((await log()).launched.splice(-2), ['com.samsung.tv.coba.setting', 'com.samsung.tv.coba.setting']);   // kept
    await page.evaluate(() => { window.REFUSE = 'com.samsung.tv.coba.setting'; }); await key(OK); assert.equal((await log()).launched.pop(), 'org.tizen.menu');
    await page.evaluate(() => { window.REFUSE = ''; }); await way('Small settings bar'); await page.evaluate(() => { window.REFUSE = 'org.tizen.menu'; });
    await key(OK); assert.equal(await toast(), 'Could not open Settingsuse the settings button on the remote'); await page.evaluate(() => { window.REFUSE = ''; });

    // Samsung's Home: the first of its ids that starts.
    await key(D); await page.evaluate(() => { drawerIndex = drawerList().findIndex(t => t.name === 'Samsung Home'); focus(); }); await key(OK); assert.equal((await log()).launched.pop(), 'com.samsung.tv.csfs');
    await key(BACK); await key(U); assert.ok(await page.evaluate(() => document.body.classList.contains('photo-only'))); await shot('photos-only'); await key(R); await key(OK); assert.equal(await page.evaluate(() => area), 'dock');

    // The phone: a photo, the names. The Home screen takes them by itself.
    const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true })).newPage();
    phone.on('pageerror', e => errors.push('phone: ' + e.message));
    phone.on('dialog', d => d.accept());
    await phone.goto('http://127.0.0.1:8651/');
    await phone.setInputFiles('#file', [user, path.join(__dirname, '../app/photos/03-dusk.jpg')]);
    // The first is framed by hand, the second goes along.
    await phone.waitForSelector('#framer[open]'); assert.equal(await phone.textContent('#framer-title'), 'Photo 1 of 2'); await wait(300);
    if (SHOTS) await phone.screenshot({ path: path.join(SHOTS, 'frame.jpg'), type: 'jpeg', quality: 88 });
    await phone.click('#frame-all');
    await phone.waitForFunction(() => document.querySelectorAll('.deck-card').length === 2);
    await phone.fill('#name', 'Sam'); await phone.fill('#in1', 'PS5'); await phone.click('#settings .save');
    await page.waitForFunction(() => document.getElementById('greet').textContent === 'Good evening, Sam', null, { timeout: 9000 });
    assert.ok((await dock()).includes('PS5 · HDMI 1'));
    await page.waitForFunction(() => /\/tv\/photo/.test((document.querySelector('.bg.on img') || {}).src));
    const size = await phone.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.src = '/photos/' + photos[0].name; }));
    assert.deepEqual(size, [2080, 1170]);   // cut to the screen's shape
    await phone.fill('#pw', 'secret1'); await phone.click('#pwform .save'); await phone.waitForSelector('#pw-remove:not([hidden])');
    if (SHOTS) { await phone.waitForSelector('.deck-card.current'); await wait(2500); await phone.screenshot({ path: path.join(SHOTS, 'phone.jpg'), fullPage: true, type: 'jpeg', quality: 88 }); }

    // TV Home's own menu: the clock, and the way out of a forgotten password.
    await page.waitForFunction(() => CONFIG.password === true, null, { timeout: 9000 });
    await key(D); await page.evaluate(() => { drawerIndex = drawerList().indexOf(OWN); focus(); }); await key(OK);
    assert.deepEqual(await menu(), ['Clock: 24-hour', 'Moving photos: on', 'Language: English', 'Remove photo page password', 'Close']); await shot('settings');
    await key(OK); assert.equal(await page.textContent('#clock'), '9:46'); assert.equal((await menu())[0], 'Clock: 12-hour'); await key(OK);
    await pick('Remove photo page password'); await page.waitForFunction(() => CONFIG.password === false);

    // Italian: chosen on the TV, the phone page follows; and the other way round.
    await key(OK); await pick('Language: English'); assert.deepEqual(await menu(), ['Orologio: 24 ore', 'Foto in movimento: sì', 'Lingua: Italiano', 'Chiudi']); await shot('it-menu'); await key(BACK); await key(BACK);
    assert.equal(await page.textContent('#greet'), 'Buonasera, Sam'); assert.equal(await page.textContent('#date'), 'Venerdì 25 dicembre');
    assert.ok((await dock()).includes('Impostazioni')); assert.deepEqual(await page.$$eval('.drawer h2', a => a.map(x => x.textContent)), ['App', 'Ingressi', 'Nascoste']); await shot('it-home');
    await page.waitForFunction(() => /^Indirizzo IP .* Foto {2}http/.test(document.getElementById('address').textContent)); await key(D); await shot('it-apps'); await key(BACK);
    await phone.reload(); await phone.waitForFunction(() => /^2 foto · 30 s ciascuna/.test(document.getElementById('summary').textContent));
    assert.equal(await phone.textContent('h1'), 'Foto'); assert.equal(await phone.inputValue('#lang'), 'it'); assert.equal(await phone.getAttribute('#name', 'placeholder'), 'nessuno');
    if (SHOTS) { await wait(1500); await phone.screenshot({ path: path.join(SHOTS, 'it-phone.jpg'), fullPage: true, type: 'jpeg', quality: 88 }); }
    await phone.fill('#name', 'Alex'); await phone.selectOption('#lang', 'en'); await phone.waitForFunction(() => document.querySelector('h1').textContent === 'Photos');
    assert.equal(await phone.inputValue('#name'), 'Alex', 'what is being typed stays'); assert.match(await phone.textContent('#summary'), /^2 photos/);
    await page.waitForFunction(() => document.getElementById('greet').textContent === 'Good evening, Sam', null, { timeout: 9000 });

    // Home pressed again, and coming back from an app: always the dock. A new app shows up, a missing one keeps its place.
    await page.evaluate(() => window.dispatchEvent(new Event('appcontrol'))); assert.equal(await page.evaluate(() => area), 'dock');
    const before = await dock();
    await page.evaluate(() => { window.NETFLIX = APPS_(); function APPS_() { const i = window.INSTALLED.findIndex(a => /netflix/.test(a.id)); return window.INSTALLED.splice(i, 1)[0]; } window.INSTALLED.push({ id: 'dddddddddd.New', name: 'New App', packageId: 'dddddddddd', show: true }); window.PKG.oninstalled(); });
    await wait(200); assert.ok((await grid('gridApps')).includes('New App')); assert.ok(!(await dock()).includes('Netflix'));
    await key(OK, HOLD); await pick('Move'); await key(R); await key(OK);
    await page.evaluate(() => { window.INSTALLED.push(window.NETFLIX); window.PKG.onupdated(); }); await wait(200);
    assert.ok((await dock()).includes('Netflix'), 'Netflix is back in the dock'); assert.equal((await dock()).length, before.length);
    const saved = await dock();
    await page.reload(); await wait(400); assert.deepEqual(await dock(), saved, 'the dock is kept');
    assert.equal(await page.textContent('#greet'), 'Good evening, Sam');

    // Nothing changed: coming back rebuilds no tile. Photos that failed once come back.
    await page.waitForFunction(() => linked === true, null, { timeout: 9000 });
    await wait(1500);   // the live list after the reload
    await page.evaluate(() => { document.querySelector('#dockRow .tile').kept = true; document.dispatchEvent(new Event('visibilitychange')); }); await wait(400);
    assert.ok(await page.evaluate(() => document.querySelector('#dockRow .tile').kept === true), 'the tiles were not rebuilt');
    await page.evaluate(() => { const f = TV.photoUrl; TV.photoUrl = () => 'http://127.0.0.1:8651/tv/none'; Photos.set(['a', 'b']); TV.photoUrl = f; });
    await page.waitForFunction(() => Photos.current() === '');
    await page.clock.fastForward(61000);
    await page.waitForFunction(() => /^2/.test(Photos.current()), null, { timeout: 9000 });

    // The service goes away: Home keeps working and starts it again, with its key.
    await page.waitForFunction(() => linked === true, null, { timeout: 9000 });
    service.kill(); await wait(300);
    for (let i = 0; i < 3; i++) { await page.evaluate(() => heartbeat()); await wait(200); }   // three without an answer
    await page.waitForFunction(() => window.LOG.service.length > 0, null, { timeout: 40000 });
    const [id, k, v] = (await log()).service[0]; assert.equal(id, 'TVHomeS001.svc'); assert.equal(k, 'tvhome_key'); assert.match(v, /^[0-9a-f]{32}$/);
    await key(R); assert.ok(await focus());

    // A dock arranged with 1.0 gets the Settings tile and the inputs in use once; removed, it stays away.
    const old = await browser.newPage(); await old.goto(PAGE);
    await old.evaluate(() => { localStorage.clear(); localStorage.setItem('tvhome.dock', '["org.tizen.netflix-app","org.tizen.browser"]'); }); await old.reload();
    const keys = () => old.evaluate(() => dockKeys().join()); assert.equal(await keys(), 'org.tizen.netflix-app,org.tizen.browser,tv-settings,input:hdmi1,input:hdmi2');
    await old.evaluate(() => setDock(dockKeys().slice(0, 2))); await old.reload(); assert.equal(await keys(), 'org.tizen.netflix-app,org.tizen.browser'); await old.close();

    // An Italian TV, nothing chosen; without the photo service a choice is kept for later.
    const italy = await (await browser.newContext({ locale: 'it-IT' })).newPage(); await italy.addInitScript(fakeTizen, { icon, generic, appsFail: 0 }); await italy.goto(PAGE);
    await italy.waitForFunction(() => /Impostazioni/.test(document.getElementById('dockRow').textContent)); assert.match(await italy.textContent('#greet'), /^Buon/); assert.match(await italy.textContent('.more'), /Tutte le app/);
    await italy.waitForFunction(() => document.querySelectorAll('#gridInputs .tile').length);
    assert.equal((await italy.$$eval('#gridInputs .label', a => a.map(x => x.textContent)))[0], 'TV in diretta');
    await italy.evaluate(() => chooseLang('en')); await italy.reload(); assert.match(await italy.textContent('#greet'), /^Good/); assert.equal(await italy.evaluate(() => TV.store('lang-wait')), 'en');
    await italy.evaluate(() => { TV.post = (p, d) => { window.SENT = [p, d.lang]; }; applyState({ rev: 1, name: '', lang: '', inputs: {}, seconds: 30, photos: [], ip: '1.2.3.4', port: 8651 }); });
    assert.deepEqual(await italy.evaluate(() => [window.SENT, Lang.now()]), [['/tv/lang', 'en'], 'en']); await italy.close();

    // A TV that does not name its inputs: HDMI 1 to 4 all the same, opened the other way; asked again, it does.
    const mute = await (await browser.newContext({ locale: 'en-GB' })).newPage(); await mute.addInitScript(fakeTizen, { icon, generic, appsFail: 0 }); await mute.addInitScript(() => { if (!localStorage.said) window.MUTE = 'NotSupportedError'; }); await mute.goto(PAGE);
    const row = id => mute.$$eval('#' + id + ' .label', a => a.map(x => x.textContent));
    await mute.waitForFunction(() => document.querySelectorAll('#dockRow .tile').length === 10);
    await mute.evaluate(() => { go('drawer'); go('dock'); });   // opened before it was built: built then
    assert.deepEqual(await row('gridInputs'), ['Live TV', 'HDMI 1', 'HDMI 2', 'HDMI 3', 'HDMI 4']); assert.deepEqual((await row('dockRow')).slice(5), ['HDMI 1', 'HDMI 2', 'HDMI 3', 'HDMI 4', 'Settings']);
    await mute.evaluate(() => { dockIndex = 6; focus(); options(); }); assert.match(await mute.textContent('#menuSub'), /^HDMI 2 · not reported by the TV \(/); await mute.evaluate(() => { closeMenu(); open(); });
    assert.deepEqual(await mute.evaluate(() => window.LOG.viewer), ['change_source=14', 'sourceType=14', 'sourceName=HDMI 2', 'sourceIcon=/usr/apps/com.samsung.tv.theme-resource/shared/res/org.tizen.menu/Settings_Popup/device_icon/r_icon_device_s_hdmi2.webp', 'mbrIndex=-2']);
    await mute.evaluate(() => { tizen.tvwindow.getVideoSource = ok => ok({ connected: [{ type: 'HDMI', number: 3 }], disconnected: [{ type: 'HDMI', number: 1 }] }); });
    await mute.waitForFunction(() => document.querySelectorAll('#dockRow .tile').length === 7, null, { timeout: 9000 }); assert.deepEqual(await row('gridInputs'), ['HDMI 1', 'HDMI 3']); assert.equal((await row('dockRow'))[5], 'HDMI 3');
    // Opening All apps asks again, too.
    await mute.evaluate(() => { tizen.systeminfo.getPropertyValue = (p, ok) => ok({ connected: [{ type: 'HDMI', number: 3 }, { type: 'HDMI', number: 4 }], disconnected: [] }); go('drawer'); }); await wait(100); assert.deepEqual(await row('gridInputs'), ['HDMI 3', 'HDMI 4']);
    // A dock arranged before gets them once.
    await mute.evaluate(() => { localStorage.clear(); localStorage.setItem('said', 1); localStorage.setItem('tvhome.dock', '["org.tizen.netflix-app"]'); localStorage.setItem('tvhome.settings-tile', 'true'); }); await mute.reload();
    await mute.waitForFunction(() => dockKeys().join() === 'org.tizen.netflix-app,input:hdmi1'); await mute.evaluate(() => setDock(['org.tizen.netflix-app'])); await mute.reload(); await mute.waitForFunction(() => INPUTS.length === 3);
    assert.equal(await mute.evaluate(() => dockKeys().join()), 'org.tizen.netflix-app'); await mute.close();

    // As demo in a plain browser, and with twelve apps in the dock.
    const demo = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await demo.goto(PAGE); await demo.waitForFunction(() => document.querySelectorAll('#dockRow .tile').length === 8);
    await demo.evaluate(() => { setDock(tiles().slice(0, 12).map(t => t.key)); render(); });
    const box = await demo.$eval('#dock', d => { const r = d.getBoundingClientRect(); return [r.left, r.right]; }); assert.ok(box[0] >= 60 && box[1] <= 1220, 'twelve tiles fit: ' + box);
    if (SHOTS) { await wait(2500); await demo.screenshot({ path: path.join(SHOTS, 'twelve.jpg'), type: 'jpeg' }); }
    assert.deepEqual(errors, []);
    console.log('PASS home');
  } finally { await browser.close(); service.kill(); fs.rmSync(data, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
