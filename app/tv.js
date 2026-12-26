// tv.js - everything that talks to the TV: the installed apps and their icons,
// opening apps and inputs, and TV Home's own photo service (service/main.js).
// In a browser on a computer it answers with the demo data instead.
//
// How a Samsung TV behaves here (which apps are real ones, where icons are, how
// to switch to HDMI) follows Settle (github.com/SherrySingh03/settle, MIT).
'use strict';

var TV = (function () {
  var REAL = typeof tizen !== 'undefined' && !!tizen.application;
  var SERVICE_PORT = 8651;
  var VIEWER = 'org.tizen.tv-viewer';   // Samsung's live TV and HDMI screen

  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem('tvhome.' + key) || 'null');
      localStorage.setItem('tvhome.' + key, JSON.stringify(value));
    } catch (e) {}
    return null;
  }
  // A TV call may never answer: cb(error, result) exactly once, at the latest after ms.
  function once(ms, cb) {
    var done = false, t = setTimeout(function () { finish(new Error('no answer from the TV')); }, ms);
    function finish(err, r) { if (done) return; done = true; clearTimeout(t); cb(err || null, r); }
    return finish;
  }
  function self() { try { return tizen.application.getCurrentApplication().appInfo; } catch (e) { return { id: '', packageId: 'TVHomeS001' }; } }

  // ---- apps -------------------------------------------------------------------------
  // The TV also lists services and system parts. Shown: apps from the store or
  // sideloaded (ten characters, a dot, a name), and these of Samsung's own.
  var STORE_ID = /^[A-Za-z0-9]{10}\.[A-Za-z0-9_-]+$/, NUMERIC_ID = /^\d{9,13}$/;
  var NOISE = /service|worker|preview|promotion|plugin|sdk|daemon|agent|dummy|factory|e-?manual|test|account|privacy|security|adplayer|^ep[ -]/i;
  var INTERNAL = ['WykOS4t4F0.cmsWebApp', 'ByJlgt0XeD.CastSettingsApp', '2022ePop01.SmartTV', 'w2VwCK465D.OTApp'];
  var SYSTEM = { 'org.tizen.netflix-app': '', 'org.tizen.primevideo': '', 'org.tizen.apple.apple-music': '', 'com.samsung.tv.aria-video': 'Apple TV',
    'com.samsung.tv.cobalt-yt': 'YouTube', 'org.tizen.browser': 'Internet', 'com.samsung.tv.gallery': 'Gallery',   // names as in lang.js
    'com.samsung.tv.store': 'Apps', 'com.samsung.tv.tvplus': 'Samsung TV Plus' };
  var SAMSUNG_HOME = ['com.samsung.tv.home.media', 'com.samsung.tv.csfs', 'com.samsung.tv.coba.newhome'];

  function clean(list) {
    var me = self().id, names = {}, out = [], home = null;
    function own(a) { return a && SYSTEM.hasOwnProperty(a.id) ? 0 : 1; }
    list.slice().sort(function (a, b) { return own(a) - own(b); }).forEach(function (a) {   // Samsung's own first, see below
      if (!a || !a.id || a.id === me) return;
      if (SAMSUNG_HOME.indexOf(a.id) !== -1) { home = home || a; return; }
      var system = SYSTEM.hasOwnProperty(a.id), name = String((system && T(SYSTEM[a.id])) || a.name || '').trim();
      if (!name) return;
      if (!system && (a.show === false || INTERNAL.indexOf(a.id) !== -1 || !(STORE_ID.test(a.id) || NUMERIC_ID.test(a.id)) || NOISE.test(a.id + ' ' + name))) return;
      // Some TVs list YouTube twice, Samsung's and the store's: one tile, for
      // Samsung's (the signed-in one); the other lends its icon and is the way in if that does not start.
      var twin = names[name.toLowerCase()];
      if (twin && !system && SYSTEM.hasOwnProperty(twin.id)) {
        twin.ids = [twin.id, a.id];
        if (!twin.iconPath) { twin.iconPath = a.iconPath || ''; twin.pkg = a.packageId || ''; }
        return;
      }
      var t = { key: a.id, id: a.id, name: name, kind: 'app', pkg: a.packageId || '', iconPath: a.iconPath || '' };
      names[name.toLowerCase()] = t;
      out.push(t);
    });
    out.sort(function (x, y) {
      var a = brandIndex(x), b = brandIndex(y);
      return (a === -1 ? 99 : a) - (b === -1 ? 99 : b) || x.name.localeCompare(y.name);
    });
    // Samsung's own settings menu; the TV does not list it as an app.
    out.push({ key: 'tv-settings', id: 'org.tizen.menu', name: T('Settings'), kind: 'settings', svg: ICONS.gear, color: '#5b6270', hint: 'use the settings button on the remote' });
    if (home) out.push({ key: 'samsung-home', id: home.id, ids: [home.id].concat(SAMSUNG_HOME.filter(function (x) { return x !== home.id; })), name: 'Samsung Home', kind: 'app', svg: ICONS.home, color: '#2f4f9e' });
    return out;
  }

  // cb(tiles) at once from the last list, if there is one, and again with the
  // live one. While the TV is still starting up it is asked again, less and less often.
  var tries = 0, retry = null;
  function apps(cb, live) {
    clearTimeout(retry);
    if (!REAL) return cb(clean(DEMO.apps));
    var last = store('apps');
    if (last && !live) cb(clean(last));
    var done = once(8000, function (err, list) {
      if (err || !list || !list.length) {
        retry = setTimeout(function () { apps(cb, true); }, Math.min(60000, 1000 * Math.pow(2, tries++)));
        return;
      }
      tries = 0;
      list = list.map(function (a) { return { id: a.id, name: a.name, packageId: a.packageId, iconPath: a.iconPath, show: a.show !== false }; });
      store('apps', list);
      cb(clean(list));
    });
    try { tizen.application.getAppsInfo(function (l) { done(null, l); }, done); } catch (e) { done(e); }
  }
  // An app was installed, updated or removed.
  function onAppsChanged(fn) {
    if (!REAL) return;
    try { tizen.package.setPackageInfoEventListener({ oninstalled: fn, onupdated: fn, onuninstalled: fn }); } catch (e) {}
  }

  function launch(t, cb) {
    if (!REAL) return cb(null);
    var ids = t.ids || [t.id], i = 0;
    (function next(err) {
      if (i >= ids.length) return cb(err || new Error('not installed'));
      var id = ids[i++], done = once(10000, function (e) { if (e) next(e); else cb(null); });
      try { tizen.application.launch(id, function () { done(null); }, function (e) { done(e || new Error('refused')); }); } catch (e) { done(e); }
    })();
  }

  // Samsung's full settings. What opens them differs between TVs, so there are
  // several ways (hold OK on the tile); the one chosen last is kept:
  //   page  the full settings at their network page, as Quiet Home and APL Launcher open pages; first
  //   key   the remote's Menu key, sent by the photo service; the TV asks once to allow it
  //   app   Samsung's separate settings app, as CleanFrame does
  //   bar   what the TV opens without a page, on many the small bar; also when the chosen way fails
  // cb(error, note)
  function openSettings(t, cb, way) {
    var use = way || store('settings-way') || 'page';
    function finish(err, note) {
      if (err && !way && use !== 'bar') return launch(t, function (e) { cb(e, note); });
      if (!err && way) store('settings-way', way);
      cb(err, note);
    }
    if (use === 'bar') return launch(t, finish);
    if (use === 'app') return launch({ id: 'com.samsung.tv.coba.setting' }, finish);
    if (use === 'page') {
      if (!REAL) return finish(null);
      var done = once(10000, finish);
      try {
        tizen.application.launchAppControl(new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/default', null, null, null,
          [['menuitem', 'networksettings'], ['launchoption', 'pressed']].map(function (x) { return new tizen.ApplicationControlData(x[0], [x[1]]); })), t.id,
          function () { done(null); }, function (e) { done(e || new Error('refused')); });
      } catch (e) { done(e); }
      return;
    }
    function failed(why) { finish({ hint: why }, why); }
    if (!base) return failed('the photo service does not answer');
    request('POST', base + '/tv/samsung-settings' + (store('settings-asked') && !way ? '?quick=1' : ''), null, function (st, r) {
      store('settings-asked', true);
      if (r && r.ok) finish(null);
      else failed(st === 404 ? 'the old photo service still runs: restart the TV' : !r ? 'the photo service does not answer'
        : r.why === 'not allowed' ? 'the TV does not allow it' : r.why === 'no answer' ? 'nobody chose Allow in time' : "the TV's network remote is off");
    }, 65000);
  }

  // ---- inputs -----------------------------------------------------------------------
  // Every HDMI port, also the unplugged ones: a console that is off must not
  // lose its place in the dock. A TV that does not name its inputs, or not yet
  // (just switched on), gets the ones it named last, else TV and HDMI 1 to 4, and is
  // asked again for a while.
  var inputTries = 0, inputRetry = null;
  function inputTile(port, connected, source) {
    return { key: port ? 'input:hdmi' + port : 'input:tv', id: '', kind: 'input', port: port, name: port ? 'HDMI ' + port : T('Live TV'), sub: '',
      connected: connected, source: source, color: port ? '#6d7480' : '#d4566f' };
  }
  function inputs(cb) {
    clearTimeout(inputRetry);
    var done = once(16000, function (err, v) {
      var out = [];
      [[v && v.connected, true], [v && v.disconnected, false]].forEach(function (g) {
        for (var i = 0; g[0] && i < g[0].length; i++) {
          var s = g[0][i], type = String(s && s.type), port = Number(s && s.number) || Number((/\d+$/.exec(type) || [])[0]);
          if (type === 'TV') out.push(inputTile(0, g[1], s));
          else if (/^HDMI/i.test(type) && port > 0) out.push(inputTile(port, g[1], s));
        }
      });
      out = out.sort(function (a, b) { return a.port - b.port; }).filter(function (t, i, all) { return !i || all[i - 1].key !== t.key; });
      if (out.some(function (t) { return t.port; })) {
        inputTries = 0;
        store('ports', out.map(function (t) { return t.port; }));
        return cb(out);
      }
      if (inputTries < 8) inputRetry = setTimeout(function () { inputs(cb); }, Math.min(60000, 2000 * Math.pow(2, inputTries++)));
      var why = (err && (err.name || err.message)) || (v ? 'no HDMI in its list' : '');
      cb((store('ports') || [0, 1, 2, 3, 4]).map(function (p) { var t = inputTile(p, null, null); t.why = why; return t; }));   // null: not known
    });
    if (!REAL) return done(null, DEMO.sources);
    // Older TVs have the list in another place, too.
    function older(e) { try { tizen.tvwindow.getVideoSource(function (v) { done(null, v); }, function () { done(e); }); } catch (x) { done(e); } }
    var first = once(7000, function (e, v) { if (e || !v || !((v.connected || []).length + (v.disconnected || []).length)) older(e || new Error('empty list')); else done(null, v); });
    try { tizen.systeminfo.getPropertyValue('VIDEOSOURCE', function (v) { first(null, v); }, function (e) { first(e || new Error('refused')); }); } catch (e) { first(e); }
  }
  // Set the TV's source, then bring up Samsung's own screen for it. setSource
  // only takes what the TV itself named; without that, or if it is refused, the
  // screen is asked to change the source, as Samsung's Source menu does (this
  // way as Settle's Control Center, which has it from APL Launcher).
  function openInput(t, cb) {
    if (!REAL) return cb(null);
    var done = once(5000, function (err) { if (err) byViewer(t, cb); else launch({ id: VIEWER }, cb); });
    if (!t.source) return done(new Error('refused'));
    try { tizen.tvwindow.setSource(t.source, function () { done(null); }, function (e) { done(e || new Error('refused')); }, 'MAIN'); } catch (e) { done(e); }
  }
  function byViewer(t, cb) {
    var n = String(t.port ? 12 + t.port : 0), done = once(10000, function (e) { cb(e); });   // Samsung's numbers: TV 0, HDMI 1 to 4 = 13 to 16
    try {
      var data = [['change_source', n], ['sourceType', n], ['sourceName', t.port ? 'HDMI ' + t.port : 'TV'],
        ['sourceIcon', '/usr/apps/com.samsung.tv.theme-resource/shared/res/org.tizen.menu/Settings_Popup/device_icon/r_icon_device_s_' + (t.port ? 'hdmi' + t.port : 'tv') + '.webp'], ['mbrIndex', '-2']].map(function (x) { return new tizen.ApplicationControlData(x[0], [x[1]]); });
      tizen.application.launchAppControl(new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/default', null, null, null, data), VIEWER,
        function () { done(null); }, function (e) { done(e || new Error('refused')); });
    } catch (e) { done(e); }
  }

  // ---- icons ------------------------------------------------------------------------
  // cb({ src, background, plain } | null). The path the TV reports is not always
  // right, so its neighbours and the package's icon are tried, too. Samsung gives
  // apps without an icon one and the same picture: seen twice, it counts as none,
  // and the app that already shows it is told so with a second cb(null).
  var icons = {}, pictures = {}, standIns = store('standins') || [];
  function isStandIn(print, id) {
    if (!print) return false;
    if (standIns.indexOf(print) !== -1) return true;
    var first = pictures[print];
    if (!first || first === id) { pictures[print] = id; return false; }
    standIns.push(print);
    store('standins', standIns.slice(-10));
    icons[first].result = null;
    icons[first].users.forEach(function (f) { f(null); });
    return true;
  }
  function icon(t, cb) {
    if (!t.iconPath || !REAL) return cb(null);
    var c = icons[t.id];
    if (c && c.path === t.iconPath) { c.users = c.users.concat(cb).slice(-4); if (c.done) cb(c.result); return; }   // its tiles in the dock, All apps and the menu
    c = icons[t.id] = { path: t.iconPath, users: [cb], done: false, result: null };
    var dir = t.iconPath.replace(/\/[^\/]*$/, ''), list = [t.iconPath], asked = false;
    [t.id, t.pkg, 'icon'].forEach(function (n) { if (n && list.indexOf(dir + '/' + n + '.png') === -1) list.push(dir + '/' + n + '.png'); });
    function finish(r) { c.result = r; c.done = true; c.users.forEach(function (f) { f(r); }); }
    (function next() {
      var p = list.shift();
      if (!p) {
        if (asked || !t.pkg) return finish(null);
        asked = true;
        var done = once(2500, function (e, info) { if (info && info.iconPath && info.iconPath !== t.iconPath) list.push(info.iconPath); next(); });
        try { tizen.package.getPackageInfo(t.pkg, function (i) { done(null, i); }, done); } catch (e) { done(e); }
        return;
      }
      var img = new Image();
      img.onerror = next;
      img.onload = function () {
        var look = inspect(img);
        if (isStandIn(look.print, t.id)) return finish(null);
        finish({ src: img.src, background: look.background, plain: look.plain });
      };
      img.src = p.charAt(0) === '/' ? 'file://' + p : p;
    })();
  }
  // Does the icon bring its own background (Spotify's black square)? Then the
  // tile continues it: the colours of its left and right edge.
  function inspect(img) {
    try {
      var n = 16, c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = n;
      g.drawImage(img, 0, 0, n, n);
      var d = g.getImageData(0, 0, n, n).data, print = '', solid = true;
      for (var i = 0; i < d.length; i += 4) print += String.fromCharCode(35 + (d[i] >> 5) * 8 + (d[i + 1] >> 5), 35 + (d[i + 2] >> 5) * 8 + (d[i + 3] >> 5));
      var edge = function (x) {
        var s = [0, 0, 0], k = 0;
        for (var y = 3; y < n - 3; y++, k++) { var o = (y * n + x) * 4; if (d[o + 3] < 245) solid = false; s[0] += d[o]; s[1] += d[o + 1]; s[2] += d[o + 2]; }
        return 'rgb(' + s.map(function (v) { return Math.round(v / k); }).join(',') + ')';
      };
      var l = edge(0), r = edge(n - 1);
      return { print: print, background: solid ? 'linear-gradient(90deg,' + l + ' 50%,' + r + ' 50%)' : null };
    } catch (e) { return { print: '', background: null, plain: true }; }   // the picture may be shown but not read
  }

  // ---- the photo service ------------------------------------------------------------
  // It answers this page only, by a key made here once. The key goes along when
  // the service is started, which nothing outside this package can do.
  var key = store('key');
  if (!/^[0-9a-f]{32}$/.test(key || '')) {
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    key = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    store('key', key);
  }
  var base = null, addresses = [];

  function request(method, url, data, cb, ms) {
    var x = new XMLHttpRequest();
    x.open(method, url + (url.indexOf('?') === -1 ? '?' : '&') + 'k=' + key, true);
    x.timeout = ms || 4000;
    x.onload = function () { var r = null; try { r = JSON.parse(x.responseText); } catch (e) {} cb(x.status, r); };
    x.onerror = x.ontimeout = function () { cb(0, null); };
    x.send(data ? JSON.stringify(data) : null);   // as text/plain: no CORS preflight
  }
  function lanAddresses(cb) {
    var left = 2, found = [];
    ['ETHERNET_NETWORK', 'WIFI_NETWORK'].forEach(function (p, i) {
      var done = once(3000, function (e, v) {
        if (v && /^\d+\.\d+\.\d+\.\d+$/.test(v.ipAddress || '') && v.ipAddress !== '0.0.0.0') found[i] = v.ipAddress;
        if (!--left) { addresses = found.filter(Boolean); cb(addresses); }
      });
      if (!REAL) return done(null, null);
      try { tizen.systeminfo.getPropertyValue(p, function (v) { done(null, v); }, done); } catch (e) { done(e); }
    });
  }
  // Some TVs do not let apps reach 127.0.0.1; the service then answers on the TV's own address.
  function find(cb) {
    lanAddresses(function (ips) {
      var hosts = ['127.0.0.1'].concat(ips);
      (function next(status) {
        var h = hosts.shift();
        if (!h) return cb(status || 0, null);
        request('GET', 'http://' + h + ':' + SERVICE_PORT + '/tv/state', null, function (st, r) {
          if (st === 200 && r) { base = 'http://' + h + ':' + SERVICE_PORT; return cb(200, r); }
          next(st || status);
        });
      })(0);
    });
  }
  function startService(cb) {
    if (!REAL) return cb();
    var id = self().packageId + '.svc';
    var ways = [
      function (ok, no) {
        tizen.application.launchAppControl(new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service', null, null, null,
          [new tizen.ApplicationControlData('tvhome_key', [key])]), id, ok, no);
      },
      function (ok, no) { if (!window.WrtService) return no(); Promise.resolve(new window.WrtService(id).start()).then(ok, no); },
      function (ok, no) { tizen.application.launch(id, ok, no); }
    ];
    (function next() {
      var w = ways.shift();
      if (!w) return cb();
      var done = once(5000, function (e) { if (e) next(); else cb(); });
      try { w(function () { done(null); }, function (e) { done(e || new Error('refused')); }); } catch (e) { done(e); }
    })();
  }
  // cb(state) once it answers. Started if needed; after a minute without an answer, asked again every two minutes.
  var connecting = false;
  function connect(cb) {
    if (connecting) return;
    connecting = true;
    var n = 0;
    (function attempt() {
      find(function (status, state) {
        if (status === 200) { connecting = false; return cb(state); }
        var again = function () { setTimeout(attempt, n++ < 20 ? 2000 : 120000); };
        if (n % 5 === 0) startService(again); else again();
      });
    })();
  }

  return {
    real: REAL, store: store, apps: apps, onAppsChanged: onAppsChanged, launch: launch, openSettings: openSettings, inputs: inputs, openInput: openInput, icon: icon, connect: connect,
    post: function (path, data, cb) { if (!base) return cb(null); request('POST', base + path, data, function (st, r) { cb(st === 200 ? r : null); }); },
    photoUrl: function (name) { return base + '/tv/photo?name=' + encodeURIComponent(name) + '&k=' + key; },
    address: function () { return addresses[0] || ''; }
  };
})();
