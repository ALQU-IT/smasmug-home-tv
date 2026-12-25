// photos.js - the background: photos cross-fading and slowly drifting, and a
// small blurred copy of each one, which is the frosted glass of the dock and of
// All apps. Blurred once per photo, so moving around costs the TV nothing.
'use strict';

var Photos = (function () {
  var BUILT_IN = ['photos/01-dawn.jpg', 'photos/02-forest.jpg', 'photos/03-dusk.jpg', 'photos/04-night.jpg'];
  var list = BUILT_IN.map(function (u) { return { name: '', url: u }; });
  var index = -1, front = 'bgA', seq = 0, timer = null, seconds = 30, drift = true, fade = null, failures = 0;
  function el(id) { return document.getElementById(id); }

  function next(step) {
    if (!list.length) return;
    index = index === -1 ? Math.floor(Math.random() * list.length) : (index + (step || 1) + list.length) % list.length;
    show();
  }
  function show() {
    // Only the latest change counts: two at once would both use the same layer.
    var my = ++seq, photo = list[index], img = new Image();
    img.onload = function () {
      if (my !== seq) return;
      failures = 0;
      var old = el(front), b = el(front = front === 'bgA' ? 'bgB' : 'bgA');
      b.style.backgroundImage = 'url("' + img.src + '")';
      b.classList.remove('drift'); void b.offsetWidth;
      if (drift) b.classList.add('drift');
      b.classList.add('on');
      old.classList.remove('on');
      frost(img);
    };
    // A photo that cannot be shown is skipped; if none can, the built-in ones return.
    img.onerror = function () {
      if (my !== seq) return;
      if (++failures >= Math.min(list.length, 5)) { failures = 0; if (list[0].name) { set([]); } return; }
      next();
    };
    img.src = photo.url;
    restart();
  }
  function restart() { clearInterval(timer); timer = setInterval(function () { if (!document.hidden) next(); }, seconds * 1000); }

  function cover(g, img, w, h, margin) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var s = Math.max((w + 2 * margin) / iw, (h + 2 * margin) / ih);
    g.drawImage(img, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
  }
  function frost(img) {
    var small = document.createElement('canvas'), soft = document.createElement('canvas'), g;
    small.width = 96; small.height = 54;
    g = small.getContext('2d'); g.filter = 'blur(2px)'; cover(g, img, 96, 54, 6);
    soft.width = 480; soft.height = 270;
    g = soft.getContext('2d'); g.filter = 'blur(10px) saturate(1.25)'; g.imageSmoothingQuality = 'high'; cover(g, small, 480, 270, 24);
    var targets = ['dockFrost', 'drawerFrost'].map(function (id) { return el(id).getContext('2d'); });
    var first = !frost.done, n = first ? 1 : 15, i = 0;
    frost.done = true;
    clearInterval(fade);
    (function step() {   // in step with the photos' cross-fade
      targets.forEach(function (t) { t.globalAlpha = 1 / (n - i); t.drawImage(soft, 0, 0); });
      if (++i >= n) clearInterval(fade);
      else if (i === 1) fade = setInterval(step, 120);
    })();
  }

  // The names from the photo page; none: the built-in ones. The photo on
  // screen stays if it is still in the list.
  function set(names) {
    var fresh = names.length ? names.map(function (n) { return { name: n, url: TV.photoUrl(n) }; })
      : BUILT_IN.map(function (u) { return { name: '', url: u }; });
    var now = list[index] && list[index].url, urls = fresh.map(function (p) { return p.url; });
    if (urls.join('\n') === list.map(function (p) { return p.url; }).join('\n')) return;
    list = fresh;
    index = urls.indexOf(now);
    if (index === -1) next();
  }
  return {
    next: next, set: set,
    show: function (name) { list.forEach(function (p, i) { if (p.name === name) { index = i; show(); } }); },
    current: function () { return list[index] ? list[index].name : ''; },
    seconds: function (s) { if (s >= 5 && s !== seconds) { seconds = s; restart(); } },
    drift: function (on) { drift = on; ['bgA', 'bgB'].forEach(function (id) { el(id).classList.toggle('drift', on && id === front); }); }
  };
})();
