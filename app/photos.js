// photos.js - the background: photos cross-fading and slowly drifting, and a
// small blurred copy of each one, which is the frosted glass of the dock and of
// All apps. Blurred once per photo, so moving around costs the TV nothing.
'use strict';

var Photos = (function () {
  // Each with a tiny copy of itself, for the blur.
  var BUILT_IN = [
    ['photos/01-dawn.jpg', '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAkAEADASIAAhEBAxEB/8QAGgAAAgMBAQAAAAAAAAAAAAAAAAUDBAYBAv/EACwQAAIBAwIEBQMFAAAAAAAAAAECAAMEESExBRJBYRMUFVFxIlKRMkKBgrH/xAAYAQADAQEAAAAAAAAAAAAAAAAAAgMBBP/EABoRAQEAAwEBAAAAAAAAAAAAAAABAxITMQL/2gAMAwEAAhEDEQA/AKXku06LLtHwtgdRiHlu0t2huNJBY9pIlj2joW/aS07btFuaDjSinw/PSS+m6fpj6jbjrLFRLdE+qogPtmTuZvJlH4fjpK72HaaWr4JOjD8Su1NSdI8yjkULd1f3uyfEsrUrcmUrErvneZg8QqUlIa7RlB64JnV47SXTlqg9Sh0MTQ0yRp/GucY58/xOGvUOjqSfmZ6jxh7glUrlMa4Y64khumx9VwpHsWhq3eHjVn+zPy09pdMNCp/2Z71Coq8tJ8t22E4eIXB0dn/oYajpGhqXqKM1WKD8QW6osAwrEg7axDTelWIL1hz7Yc6yVrXG2cH2maxu1Y+mS2pg5I20hCWcrtF2V+dSQ3vGlrcNVok1FUnO+IQhTfPpnZU0cAkbjMtNQpjOBvCEmrPFCtTUucjaRKCjAI7qD9rEQhGha//Z'],
    ['photos/02-forest.jpg', '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAkAEADASIAAhEBAxEB/8QAGgAAAgMBAQAAAAAAAAAAAAAAAAMBBAYFAv/EACoQAAIBAwIDCAMBAAAAAAAAAAECAAMEERIhBTFRExQVMkFCgaEzcZGx/8QAFwEBAQEBAAAAAAAAAAAAAAAAAAECA//EABYRAQEBAAAAAAAAAAAAAAAAAAARAf/aAAwDAQACEQMRAD8A7apHJSB5z2qYjFXE05INBdMS1PEskgDciKdlzzkVVdYlqWd5cOmRpEtZU+xkijLmkdZBNMc3X+y0cdOJ1kGGLE9Dv9xnjCDzuVPQiZvvV4gAZ9XpuBn+x1uaNRSTUAf3B23mRoE4vbnc1kH7GJ78TpNyqJjqAcTjJbKT7Tn1BlK5uKFjX7KpcaGO5UDOP3A1Av0by1EPwZ5qXyjzOfjaZB+LW+dq1U4PPTtFnjVAAkPVLZ2GkDMDYG4DYIVmHUmeluEA/G31M3acUSrS7RSUwcEhgPqPPFUHOtUPwIBYkXVnTrVVGp1yccpyeMVO7VVFNF36iEIHFetULl9RBz6bRWtskk5JO5MIQ0FJOZOMjMIQGW9RqbalOD/st9/qhSdNPYdIQhNf/9k='],
    ['photos/03-dusk.jpg', '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAkAEADASIAAhEBAxEB/8QAGgAAAgMBAQAAAAAAAAAAAAAAAAUCAwQGAf/EACsQAAIBAwMDAwIHAAAAAAAAAAECAAMEESFBcRMxURIUIjJhBTNCUoGRwf/EABcBAAMBAAAAAAAAAAAAAAAAAAACAwH/xAAbEQEBAAMBAQEAAAAAAAAAAAAAAQMREgITMf/aAAwDAQACEQMRAD8A5Y0AdpEWuvaNPbY74llO2BMvuRT50tSzztJmyOO06C3sg2NJqqWCIvyKgnYnEjcsl0eYa5B7TG0oa3xtOkr0KYJAZf7Ex1LdfIlfPqUlxUnp0cN2l7UszZ7fcT3pHwY10Jjqa3at3OORIvdgfT8uBFq/iFtVA0ZG8Ef7Leun6EJPMU/TV7tv2sD9mnq3KMcVMg+TrMhuQB+TjlpU16pOFpZ84MB0ZmvRGgOZA1gR9SqOdYsa6fuFRANmMqNyznPVVQTtpBnZ0rvj1K2RtA3iq2HdVPOYmxVI0qEjnOYFavYNj+IDsqckLPKVR0IKMV4MITIg0CrUxksTzrImrUFX4sRptCE0bU+tmyxOSTqTAarCEwLKNWpTXKOVP2jqybr2yVKgHqPfEIQP4/X/2Q=='],
    ['photos/04-night.jpg', '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAkAEADASIAAhEBAxEB/8QAGgAAAgMBAQAAAAAAAAAAAAAAAAQCAwUBBv/EACYQAAICAQIGAQUAAAAAAAAAAAECABEDEiEEEzFBUWEyFCJxkaH/xAAYAQEAAwEAAAAAAAAAAAAAAAAAAQIDBP/EABcRAQEBAQAAAAAAAAAAAAAAAAASEQH/2gAMAwEAAhEDEQA/APG5SFWJ5Tr27RhlLdZHlTpllRUJJrj3jAw+pfixDuIkpRixTR4bCrCpWErtLsZK+pElGHQY8ZEzslUY27FxV/2UPgLb2v7jCkTmXGfmp9bSS8SbrStzJbMuM0G1Hx1lmLiUcDSdJ8HpK0iGqMxPapzmE70ame2Udyt+pJeKpdy4qTqJO2x2oTmsg0SLin1ikfJoDiEdfsGo9940k5zQDTAb+53nY7HWvMSOQ1WgAeSZWchO/NG3YRpLLOyj8zoYhgQahCZNhrYtuxMlqYPsTCEAYkmyTc6tg6gSD6hCBfw7tlvXvXSMhFYWYQluKdf/2Q==']
  ].map(function (p) { return { name: '', url: p[0], small: 'data:image/jpeg;base64,' + p[1] }; });
  var list = BUILT_IN;
  var index = -1, front = 'bgA', seq = 0, timer = null, seconds = 30, drift = true, fade = null, mix = null, over = '', failures = 0;
  function el(id) { return document.getElementById(id); }

  function next(step) {
    if (!list.length) return;
    index = index === -1 ? Math.floor(Math.random() * list.length) : (index + (step || 1) + list.length) % list.length;
    show();
  }
  function show() {
    // Only the latest change counts: two at once would both use the same layer.
    var my = ++seq, photo = list[index], img = new Image();
    // Unpacked in the background first: the remote does not wait for it.
    img.onload = function () { if (img.decode) img.decode().then(ready, ready); else ready(); };
    function ready() {
      if (my !== seq) return;
      failures = 0;
      var old = el(front), b = el(front = front === 'bgA' ? 'bgB' : 'bgA');
      // The picture itself goes on screen: as a background it would be loaded and unpacked a second time.
      b.innerHTML = ''; b.appendChild(img); b.style.display = '';
      b.classList.remove('drift'); void b.offsetWidth;
      if (drift) b.classList.add('drift');
      b.classList.add('on');
      old.classList.remove('on');
      // Faded out: its layer and memory back.
      setTimeout(function () { if (el(front) !== old) { old.style.display = 'none'; old.classList.remove('drift'); old.innerHTML = ''; } }, 2000);
      frost(photo.small, my);
    }
    // A photo that cannot be shown is skipped; if none can, the built-in ones return.
    img.onerror = function () {
      if (my !== seq) return;
      if (++failures >= Math.min(list.length, 5)) { failures = 0; if (list[0].name) { set([]); if (api.onlost) api.onlost(); } return; }
      next();
    };
    img.src = photo.url;
    restart();
  }
  function restart() { clearInterval(timer); timer = setInterval(function () { if (!document.hidden) next(); }, seconds * 1000); }

  // From the small copy: unpacking the whole photo once more would hold up the remote.
  function frost(url, my) {
    var img = new Image();
    img.onload = function () {
      if (my !== seq) return;
      var soft = document.createElement('canvas'), g = soft.getContext('2d');
      var s = Math.max(270 / img.naturalWidth, 165 / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;   // covers it and a margin
      soft.width = 240; soft.height = 135;
      g.filter = 'blur(6px) saturate(1.25)'; g.imageSmoothingQuality = 'high';
      g.drawImage(img, (240 - w) / 2, (135 - h) / 2, w, h);
      change(soft);
    };
    img.src = url;                   // none: the glass keeps the last photo's colours
  }
  // Each glass is two pictures, one over the other, and the upper one fades in
  // or out in step with the photos: drawn once, the graphics chip does the rest.
  function change(soft) {
    var first = !mix;
    mix = soft;
    if (!first) over = over ? '' : 'Over';
    ['dockGlass', 'drawerGlass'].forEach(function (id) { el(id).style.visibility = ''; });
    glass();
    ['dockGlass', 'drawerGlass'].forEach(function (id) { el(id + 'Over').classList.toggle('on', !!over); });
    clearTimeout(fade);
    if (over) fade = setTimeout(function () { ['dockGlass', 'drawerGlass'].forEach(function (id) { el(id).style.visibility = 'hidden'; }); }, 2000);   // covered now
  }
  // The dock's glass is the part of the blurred photo behind it, with its tint,
  // edge and round corners drawn into the picture: Samsung TVs do not clip a
  // canvas to a rounded box (its square corners showed). All apps' is darkened.
  function glass() {
    var c = el('dockGlass' + over), dock = c.parentNode, w = dock.offsetWidth, h = dock.offsetHeight, g = c.getContext('2d');
    var x = dock.offsetLeft, y = dock.offsetParent.offsetTop + dock.offsetTop;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.globalCompositeOperation = 'source-over';
    if (mix) { g.imageSmoothingQuality = 'high'; g.drawImage(mix, x / 8, y / 8, w / 8, h / 8, 0, 0, w, h); }
    else { g.fillStyle = '#333'; g.fillRect(0, 0, w, h); }
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.24)'; round(g, .5, w, h, 48); g.stroke();
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = '#000'; round(g, 0, w, h, 48); g.fill();
    if (!mix) return;
    g = el('drawerGlass' + over).getContext('2d', { alpha: false });
    g.drawImage(mix, 0, 0);
    g.fillStyle = 'rgba(12,12,16,.55)'; g.fillRect(0, 0, 240, 135);
  }
  function round(g, inset, w, h, r) {
    var a = inset, b = w - inset, c = h - inset;
    r -= inset;
    g.beginPath(); g.moveTo(a + r, a);
    g.arcTo(b, a, b, c, r); g.arcTo(b, c, a, c, r); g.arcTo(a, c, a, a, r); g.arcTo(a, a, b, a, r);
    g.closePath();
  }

  // The names from the photo page; none: the built-in ones. The photo on
  // screen stays if it is still in the list.
  function set(names) {
    var fresh = names.length ? names.map(function (n) { return { name: n, url: TV.photoUrl(n), small: TV.photoUrl(n) + '&small=1' }; }) : BUILT_IN;
    var now = list[index] && list[index].url, urls = fresh.map(function (p) { return p.url; });
    if (urls.join('\n') === list.map(function (p) { return p.url; }).join('\n')) return;
    list = fresh;
    index = urls.indexOf(now);
    if (index === -1) next();
  }
  var api = {
    onlost: null,                    // called when none of the user's photos could be shown
    next: next, set: set, glass: glass,
    show: function (name) { list.forEach(function (p, i) { if (p.name === name) { index = i; show(); } }); },
    current: function () { return list[index] ? list[index].name : ''; },
    seconds: function (s) { if (s >= 5 && s !== seconds) { seconds = s; restart(); } },
    drift: function (on) { drift = on; ['bgA', 'bgB'].forEach(function (id) { el(id).classList.toggle('drift', on && id === front); }); }
  };
  return api;
})();
