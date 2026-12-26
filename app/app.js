// app.js - TV Home's Home screen: the dock, All apps, the options menu, the
// clock and the remote. It behaves as TV Home on LG does.
'use strict';

var TILE_W = 224, TILE_H = 134, GAP = 44, RADIUS = 26, COLS = 7;
var DOCK_SPACE = 1920 - 2 * 110 - 92;     // stage - side margins - dock padding
var DOCK_SIZE = 6, DOCK_MAX = 12;         // tiles in the dock at first / at most
var HOLD_MS = 650, UP_GRACE = 140;

var $ = function (id) { return document.getElementById(id); };
var APPS = [], INPUTS = [];               // tiles from the TV
var DOCK = TV.store('dock');              // keys in the dock, in order; null: see firstDock
// The Settings tile came with 1.1: once into a dock that was arranged before.
if (DOCK && DOCK.length && DOCK.length < DOCK_MAX && !TV.store('settings-tile')) { DOCK.push('tv-settings'); TV.store('dock', DOCK); }
TV.store('settings-tile', true);
var HIDDEN = TV.store('hidden') || [];
var CONFIG = TV.store('config') || {};    // from the photo page: name, inputs, seconds, password
var hour24 = TV.store('hour24'), still = TV.store('still') === true;
if (hour24 === null) hour24 = TV.clock24();
var OWN = { key: 'tvhome', id: '', name: 'TV Home', kind: 'app', svg: ICONS.sliders, color: '#4a515e' };

var area = 'dock';                        // dock | drawer | photo (Up: only the photos)
var dockIndex = 0, drawerIndex = 0;
var lifted = false;                       // a dock tile is being moved
var menu = null;                          // { options: [[label, function, stay open]], index }

// ---- lists ---------------------------------------------------------------------------
function tiles() { return APPS.concat([OWN], INPUTS); }
function byKey(k) { return tiles().filter(function (t) { return t.key === k; })[0]; }
function isHidden(t) { return HIDDEN.indexOf(t.key) !== -1; }
function visible(list) { return list.filter(function (t) { return !isHidden(t); }); }
function firstDock() {                    // until it is changed: the first apps, and Settings
  var all = visible(APPS).map(function (t) { return t.key; }), last = all.filter(function (k) { return k === 'tv-settings'; });
  return all.filter(function (k) { return k !== 'tv-settings'; }).slice(0, DOCK_SIZE - last.length).concat(last);
}
function dockKeys() {
  var keys = DOCK && DOCK.length ? DOCK : firstDock();
  keys = keys.filter(function (k) { var t = byKey(k); return t && !isHidden(t); });
  return keys.length ? keys : [OWN.key];  // never an empty dock
}
function dockList() { return dockKeys().map(byKey); }
function inDock(t) { return dockKeys().indexOf(t.key) !== -1; }
// Keys the TV does not list right now (still starting, app being updated) keep their place in the saved dock.
function setDock(keys) {
  DOCK = keys.concat((DOCK || []).filter(function (k) { return keys.indexOf(k) === -1 && !byKey(k); }));
  TV.store('dock', DOCK);
}
function setHidden(keys) { HIDDEN = keys; TV.store('hidden', HIDDEN); }

function sections() {
  return [[visible(APPS.concat([OWN])), 'gridApps'], [visible(INPUTS), 'gridInputs'], [tiles().filter(isHidden), 'gridHidden']];
}
function drawerList() { return sections().reduce(function (all, s) { return all.concat(s[0]); }, []); }
function drawerLayout() {                 // the row and column of every tile, over all sections
  var out = [], row = 0;
  sections().forEach(function (s) {
    s[0].forEach(function (t, i) { out.push({ row: row + Math.floor(i / COLS), col: i % COLS }); });
    row += Math.ceil(s[0].length / COLS);
  });
  return out;
}
function current() { return area === 'dock' ? dockList()[dockIndex] : area === 'drawer' ? drawerList()[drawerIndex] : null; }
function label(t) { return t.sub ? t.name + ' · ' + t.sub : t.name; }

// The names given on the photo page: "PS5" instead of "HDMI 1".
function nameInputs() {
  INPUTS.forEach(function (t) {
    if (!t.port) { t.svg = ICONS.tv; return; }
    var given = (CONFIG.inputs || {})[t.port];
    t.name = given || 'HDMI ' + t.port;
    t.sub = given ? 'HDMI ' + t.port : '';
    t.svg = /ps ?\d|play|xbox|switch|wii|nintendo|sega|game|deck|konsole|console/i.test(given || '') ? ICONS.gamepad : ICONS.hdmi;
  });
}

// ---- tiles -----------------------------------------------------------------------------
function face(t) {
  var f = document.createElement('div');
  f.className = 'face';
  f.style.background = t.color || brandColor(t);
  if (t.svg) { f.innerHTML = t.svg; return f; }
  var word = document.createElement('div'), longest = Math.max.apply(null, t.name.split(/\s+/).map(function (w) { return w.length; }));
  word.className = 'word';
  word.textContent = t.name;
  word.style.setProperty('--fs', String(Math.min(.24, 2.1 / Math.max(longest, 1)).toFixed(3)));
  f.appendChild(word);
  TV.icon(t, function (i) {
    if (!i) {                             // none, or it turned out to be Samsung's stand-in picture
      f.className = 'face'; f.style.background = brandColor(t); f.innerHTML = ''; f.appendChild(word);
      return;
    }
    var img = new Image();
    img.src = i.src; img.alt = '';
    if (i.background) { f.style.background = i.background; f.classList.add('fill'); }
    if (i.plain) f.classList.add('plain');
    f.innerHTML = ''; f.appendChild(img);
  });
  return f;
}
function tile(t, where, i) {
  var el = document.createElement('div'), lab = document.createElement('div');
  el.className = 'tile';
  el.appendChild(face(t));
  lab.className = 'label';
  lab.textContent = label(t);
  el.appendChild(lab);
  pointer(el, where, i);
  return el;
}
// A mouse or a pointing remote: hover focuses, click opens, a long press = options.
function pointer(el, where, i) {
  var timer = null, held = false;
  function here() { area = where; if (where === 'dock') dockIndex = i; else drawerIndex = i; focus(); }
  el.addEventListener('mousemove', function () { if (!lifted && !menu && !el.classList.contains('focus')) here(); });
  el.addEventListener('mousedown', function () { held = false; timer = setTimeout(function () { held = true; if (!lifted) { here(); options(); } }, HOLD_MS); });
  el.addEventListener('mouseup', function () { clearTimeout(timer); });
  el.addEventListener('mouseleave', function () { clearTimeout(timer); });
  el.addEventListener('click', function () {
    if (held) { held = false; return; }
    if (lifted) return drop();
    if (!menu) { here(); open(); }
  });
}

// Rebuilt only when something in it changed: the TV answers with the same list
// every time Home comes back.
var drawn = '';
function render() {
  var dl = dockList(), n = dl.length, row = $('dockRow'), at = 0;
  var now = JSON.stringify([dl].concat(sections().map(function (s) { return s[0]; })).map(function (list) {
    return list.map(function (t) { return [t.key, t.name, t.sub, t.iconPath]; }); }));
  if (now === drawn) return focus();
  drawn = now;
  // More tiles than fit at full size get narrower.
  var w = Math.min(TILE_W, Math.floor((DOCK_SPACE - (n - 1) * GAP) / n)), k = w / TILE_W, dock = $('dock');
  dock.style.setProperty('--w', w + 'px');
  dock.style.setProperty('--h', Math.round(TILE_H * k) + 'px');
  dock.style.setProperty('--r', Math.round(RADIUS * Math.max(k, .6)) + 'px');
  dock.style.setProperty('--gap', Math.round(GAP * Math.max(k, .7)) + 'px');
  row.innerHTML = '';
  dl.forEach(function (t, i) { row.appendChild(tile(t, 'dock', i)); });
  sections().forEach(function (s) {
    var grid = $(s[1]);
    grid.innerHTML = '';
    grid.previousElementSibling.style.display = grid.style.display = s[0].length ? '' : 'none';
    s[0].forEach(function (t) { grid.appendChild(tile(t, 'drawer', at++)); });
  });
  dockIndex = Math.max(0, Math.min(dockIndex, n - 1));
  drawerIndex = Math.max(0, Math.min(drawerIndex, at - 1));
  // The dock's glass shows the part of the blurred photo that is behind it.
  var frost = $('dockFrost');
  frost.style.left = -dock.offsetLeft + 'px';
  frost.style.top = -($('dockWrap').offsetTop + dock.offsetTop) + 'px';
  focus();
}

function focus() {
  var old = document.querySelectorAll('.tile.focus, .tile.lifted'), i;
  for (i = 0; i < old.length; i++) old[i].classList.remove('focus', 'lifted');
  if (area === 'photo') return;
  var el = area === 'dock' ? $('dockRow').children[dockIndex] : document.querySelectorAll('.drawer .tile')[drawerIndex];
  if (!el) return;
  el.classList.add('focus');
  if (lifted) el.classList.add('lifted');
  if (area === 'drawer') {                // keep the row in view, with room for the name and the address
    var bottom = el.offsetTop + el.offsetHeight + 130;
    $('drawerScroll').style.transform = 'translateY(' + -Math.max(0, bottom - (1080 - 96)) + 'px)';
  }
}

function go(to) {
  area = to;
  if (to === 'drawer') drawerIndex = Math.max(0, Math.min(dockIndex, COLS - 1, drawerList().length - 1));
  document.body.classList.toggle('drawer-open', to === 'drawer');
  document.body.classList.toggle('photo-only', to === 'photo');
  focus();
}

// ---- opening -------------------------------------------------------------------------------
var toastTimer = null;
function toast(text, sub) {
  $('toastText').textContent = text;
  $('toastSub').textContent = sub || '';
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { $('toast').classList.remove('show'); }, 3000);
}
function open() {
  var t = current();
  if (!t) return;
  if (t === OWN) return ownMenu(0);
  toast((t.kind === 'input' ? 'Switching to ' : 'Opening ') + t.name);
  (t.kind === 'input' ? TV.openInput : TV.launch)(t, function (err) {
    if (err) toast('Could not open ' + t.name, t.hint || err.message || err.name || '');
  });
}

function drawerMove(dir) {
  var lay = drawerLayout(), here = lay[drawerIndex], best = -1;
  if (!here) return dir === 'up' ? go('dock') : undefined;
  if (dir === 'left' || dir === 'right') {
    var j = drawerIndex + (dir === 'left' ? -1 : 1);
    if (lay[j] && lay[j].row === here.row) { drawerIndex = j; focus(); }
    return;
  }
  var row = here.row + (dir === 'down' ? 1 : -1);
  if (row < 0) return go('dock');
  lay.forEach(function (p, i) { if (p.row === row && (best === -1 || Math.abs(p.col - here.col) < Math.abs(lay[best].col - here.col))) best = i; });
  if (best !== -1) { drawerIndex = best; focus(); }
}

// ---- moving a dock tile ------------------------------------------------------------------------
function liftAt(i) { lifted = true; dockIndex = i; go('dock'); }
function drop() { lifted = false; focus(); }
function moveLifted(by) {
  var keys = dockKeys(), j = dockIndex + by;
  if (j < 0 || j >= keys.length) return;
  keys.splice(j, 0, keys.splice(dockIndex, 1)[0]);
  setDock(keys);
  dockIndex = j; render();
}

// ---- options (hold OK): move, dock, hide -----------------------------------------------------------
function options() {
  var t = current(), list = [];
  if (!t) return;
  if (isHidden(t)) {
    list.push(['Show again', function () { setHidden(HIDDEN.filter(function (k) { return k !== t.key; })); render(); toast(t.name + ' is back'); }]);
  } else {
    if (inDock(t)) {
      list.push(['Move', function () { liftAt(dockKeys().indexOf(t.key)); toast('Moving ' + t.name, 'left / right, then OK'); }]);
      if (dockKeys().length > 1) list.push(['Remove from dock', function () {
        setDock(dockKeys().filter(function (k) { return k !== t.key; })); render();
        toast(t.name + ' is out of the dock', 'it stays in All apps'); }]);
    } else {
      list.push(['Add to dock', function () {
        var keys = dockKeys();
        if (keys.length >= DOCK_MAX) return toast('The dock is full', 'remove an app from it first');
        setDock(keys.concat([t.key])); render(); liftAt(keys.length);
        toast(t.name + ' is in the dock', 'left / right to place it, then OK'); }]);
    }
    if (t !== OWN) list.push(['Hide', function () {
      var keys = dockKeys();
      if (keys.length === 1 && inDock(t)) return toast('The dock needs one app', 'add another first');
      // The dock as it is now, without this app: the next one does not slip in.
      setDock(keys.filter(function (k) { return k !== t.key; }));
      setHidden(HIDDEN.concat([t.key])); render();
      toast(t.name + ' is hidden', 'All apps, at the end: hold OK to show it again'); }]);
  }
  list.push(['Cancel', function () {}]);
  var where = isHidden(t) ? 'Hidden' : inDock(t) ? 'In the dock' : 'In All apps';
  showMenu(t, t.port ? 'HDMI ' + t.port + (t.connected ? '' : ' · nothing connected') : where, list, 0);
}

// TV Home's own few settings. The rest (name, input names, seconds) is on the photo page, where there is a keyboard.
function ownMenu(index) {
  var list = [
    ['Clock: ' + (hour24 ? '24-hour' : '12-hour'), function () { hour24 = !hour24; TV.store('hour24', hour24); tick(); ownMenu(0); }, true],
    ['Moving photos: ' + (still ? 'off' : 'on'), function () { still = !still; TV.store('still', still); Photos.drift(!still); ownMenu(1); }, true]
  ];
  if (CONFIG.password) list.push(['Remove photo page password', function () {
    TV.post('/tv/password', { remove: true }, function (r) { if (r) applyState(r); toast(r ? 'The password is removed' : 'Could not remove the password', r ? 'set a new one on the photo page' : 'the photo service does not answer'); }); }]);
  list.push(['Close', function () {}]);
  showMenu(OWN, CONFIG.address ? 'Photos, names and more on your phone: ' + CONFIG.address : TV.real ? 'The photo page is starting…' : 'Demo in a browser', list, index);
}

function showMenu(t, sub, list, index) {
  menu = { options: list, index: index };
  $('menuIcon').innerHTML = ''; $('menuIcon').appendChild(face(t));
  $('menuTitle').textContent = t.name;
  $('menuSub').textContent = sub;
  $('menuList').innerHTML = '';
  list.forEach(function (o, i) {
    var el = document.createElement('div');
    el.className = 'menu-item';
    el.textContent = o[0];
    el.addEventListener('mousemove', function () { if (menu && menu.index !== i) { menu.index = i; menuFocus(); } });
    el.addEventListener('click', function () { if (menu) { menu.index = i; choose(); } });
    $('menuList').appendChild(el);
  });
  $('menuBack').classList.add('show');
  menuFocus();
}
function menuFocus() { Array.prototype.forEach.call($('menuList').children, function (el, i) { el.classList.toggle('focus', i === menu.index); }); }
function closeMenu() { menu = null; $('menuBack').classList.remove('show'); }
function choose() { var o = menu.options[menu.index]; if (!o[2]) closeMenu(); o[1](); }

// ---- the remote -----------------------------------------------------------------------------------------
// OK opens on release; held for HOLD_MS it opens the options instead. An OK
// that chose something on its press (a menu entry, dropping a tile) does not
// also open on its release. A held OK can arrive as repeats, or as new press +
// release pairs: a release only counts when no press follows within UP_GRACE.
var KEYS = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 65376: 'ok', 10009: 'back', 65385: 'back', 27: 'back', 8: 'back' };
var okDown = false, okAt = 0, holdTimer = null, upTimer = null, held = false, swallowUp = false;

document.addEventListener('keydown', function (e) {
  var k = KEYS[e.keyCode], now = Date.now();
  if (!k) return;
  e.preventDefault();
  if (k === 'ok') {
    // still held (a release can get lost when an app opens: then a press after a second is a new one)
    if (upTimer || (okDown && (e.repeat || now - okAt < 1000))) { clearTimeout(upTimer); upTimer = null; okDown = true; okAt = now; return; }
    if (e.repeat) return;
    okDown = true; okAt = now; held = false; swallowUp = false;
  }
  if (area === 'photo') {
    if (k === 'right') Photos.next(1);
    else if (k === 'left') Photos.next(-1);
    else if (k !== 'up') { swallowUp = k === 'ok'; go('dock'); }
    return;
  }
  if (menu) {
    if (k === 'up' && menu.index > 0) { menu.index--; menuFocus(); }
    if (k === 'down' && menu.index < menu.options.length - 1) { menu.index++; menuFocus(); }
    if (k === 'ok') { swallowUp = true; choose(); }
    if (k === 'back') closeMenu();
    return;
  }
  if (lifted) {
    if (k === 'left') moveLifted(-1);
    if (k === 'right') moveLifted(1);
    if (k === 'ok' || k === 'back') { swallowUp = k === 'ok'; drop(); }
    return;
  }
  if (k === 'ok') { clearTimeout(holdTimer); holdTimer = setTimeout(function () { held = true; options(); }, HOLD_MS); return; }
  if (area === 'drawer') { if (k === 'back') go('dock'); else drawerMove(k); return; }
  if (k === 'left' && dockIndex > 0) { dockIndex--; focus(); }
  if (k === 'right' && dockIndex < dockList().length - 1) { dockIndex++; focus(); }
  if (k === 'down') go('drawer');
  if (k === 'up') go('photo');
});
document.addEventListener('keyup', function (e) {
  if (KEYS[e.keyCode] !== 'ok') return;
  clearTimeout(upTimer);
  upTimer = setTimeout(function () {
    upTimer = null; okDown = false;
    clearTimeout(holdTimer);
    if (!swallowUp && !held && !menu && !lifted && area !== 'photo') open();
    held = swallowUp = false;
  }, UP_GRACE);
});
function releaseKeys() { clearTimeout(holdTimer); clearTimeout(upTimer); upTimer = null; okDown = held = swallowUp = false; }
$('stage').addEventListener('click', function () { if (area === 'photo') go('dock'); });
$('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });

// ---- clock, greeting, date -----------------------------------------------------------------------------
var ticked = '';
function tick() {
  var d = new Date(), h = d.getHours(), m = ('0' + d.getMinutes()).slice(-2);
  var now = [d.getDate(), h, m, hour24, CONFIG.name].join();
  if (now === ticked) return;
  ticked = now;
  var clock = (hour24 ? ('0' + h).slice(-2) : String(h % 12 || 12)) + ':' + m;
  var part = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : h < 23 ? 'Good evening' : 'Good night';
  var date = d.toLocaleDateString(navigator.language || 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  [['clock', clock], ['greet', CONFIG.name ? part + ', ' + CONFIG.name : part], ['date', date]].forEach(function (x) {
    if ($(x[0]).textContent !== x[1]) $(x[0]).textContent = x[1];
  });
}

// ---- the photo service ------------------------------------------------------------------------------------
// Its state (photos, settings) at the start, then a sign of life every few
// seconds, whose answer brings what was changed on the photo page.
var rev = null, misses = 0, linked = false;
function applyState(s) {
  rev = s.rev;
  CONFIG = { name: s.name, inputs: s.inputs, seconds: s.seconds, password: s.password, address: s.ip ? 'http://' + s.ip + ':' + s.port : '' };
  TV.store('config', CONFIG);
  Photos.seconds(s.seconds);
  Photos.set(s.photos);
  nameInputs(); tick(); address();
  if (!lifted) render();
}
// Photos that could not be loaded (the network just after standby): asked for again a minute later.
Photos.onlost = function () { setTimeout(function () { rev = null; }, 60000); };
function connect() {
  linked = false;
  address();
  TV.connect(function (s) { linked = true; misses = 0; applyState(s); });
}
function heartbeat() {
  if (!linked || document.hidden) return;
  TV.post('/tv/heartbeat', { photo: Photos.current(), rev: rev }, function (r) {
    if (!r) { if (++misses >= 3 && linked) connect(); return; }
    misses = 0;
    if (r.state) applyState(r.state);
    if (r.show) Photos.show(r.show);
  });
}
function address() {
  var ip = TV.address();
  $('address').textContent = linked && CONFIG.address ? 'IP address  ' + CONFIG.address.replace(/^http:\/\/|:\d+$/g, '') + '      ·      Photos  ' + CONFIG.address
    : ip ? 'IP address  ' + ip : '';
}

// ---- start, and coming back to Home --------------------------------------------------------------------------
function loadApps(live) { TV.apps(function (list) { APPS = list; if (!lifted) render(); }, live); }
function loadInputs() { TV.inputs(function (list) { if (list.length || !INPUTS.length) INPUTS = list; nameInputs(); if (!lifted) render(); }); }
function home() { releaseKeys(); closeMenu(); lifted = false; $('toast').classList.remove('show'); go('dock'); }

document.addEventListener('visibilitychange', function () {
  releaseKeys();
  if (document.hidden) return;
  home(); tick(); loadApps(true); loadInputs(); Photos.next(); heartbeat();
});
// Home pressed while TV Home is already on screen (Vetro starts it again).
window.addEventListener('appcontrol', home);
TV.onAppsChanged(function () { loadApps(true); });

function fit() {
  var s = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('stage').style.transform = s === 1 ? '' : 'translate(' + (innerWidth - 1920 * s) / 2 + 'px,' + (innerHeight - 1080 * s) / 2 + 'px) scale(' + s + ')';
}
window.addEventListener('resize', fit);

fit();
Photos.drift(!still);
if (CONFIG.seconds) Photos.seconds(CONFIG.seconds);
tick(); setInterval(tick, 1000);
render(); loadApps(); loadInputs();
Photos.next();
connect(); setInterval(heartbeat, 5000);
