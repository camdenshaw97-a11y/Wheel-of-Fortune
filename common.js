/* Shared by the TV page and the phone page. */
(function () {
  'use strict';
  var F = window.Game = {};

  // Change this to rename the game everywhere.
  F.TITLE = 'FRIEND WHEEL';
  // Shown small on the start screens. Goes up with every change; CHANGELOG.md says what each one was.
  F.VERSION = '1.7';

  F.$ = function (sel, root) { return (root || document).querySelector(sel); };
  F.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  F.money = function (n) { n = Number(n) || 0; return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US'); };
  F.plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };

  F.store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } }
  };

  /* ---- live connection with automatic reconnect ---- */
  F.connect = function (opts) {
    var ws = null, timer = null, tries = 0, stopped = false;
    var myBuild = document.documentElement.getAttribute('data-build');
    function freshCheck() {
      if (!myBuild || !window.fetch) return;
      fetch('/version', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (v) {
        if (!/^[0-9a-f]{12}$/.test(v) || v === myBuild) return;
        var last = Number(F.store.get('whl.reloadAt', 0));
        if (Date.now() - last < 30000) return;
        F.store.set('whl.reloadAt', Date.now());
        try { sessionStorage.setItem('whl.auto', '1'); } catch (e) { /* private mode */ }
        location.reload();
      }).catch(function () { /* offline: try again next time */ });
    }
    function open() {
      timer = null;
      if (stopped) return;
      try {
        ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      } catch (e) { return retry(); }
      var mine = ws;
      mine.onopen = function () {
        tries = 0;
        freshCheck();
        if (opts.onStatus) opts.onStatus(true);
        var h = opts.hello && opts.hello();
        if (h) mine.send(JSON.stringify(h));
      };
      mine.onmessage = function (e) {
        var m; try { m = JSON.parse(e.data); } catch (err) { return; }
        opts.onMessage(m);
      };
      mine.onclose = function () {
        if (ws !== mine) return;
        if (opts.onStatus) opts.onStatus(false);
        retry();
      };
      mine.onerror = function () { try { mine.close(); } catch (e) { /* ignore */ } };
    }
    function retry() {
      if (stopped || timer) return;
      timer = setTimeout(open, Math.min(4000, 300 + 500 * tries++));
    }
    var api = {
      send: function (m) {
        if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; }
        return false;
      },
      stop: function () { stopped = true; if (timer) clearTimeout(timer); try { ws.close(); } catch (e) { /* ignore */ } }
    };
    open();
    setInterval(function () { api.send({ t: 'ping' }); }, 20000);
    setInterval(function () { try { fetch('/health').catch(function () {}); freshCheck(); } catch (e) { /* ignore */ } }, 4 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !stopped && (!ws || ws.readyState > 1)) {
        if (timer) { clearTimeout(timer); timer = null; }
        tries = 0; open();
      }
    });
    return api;
  };

  /* ---- keep the screen awake while the game is open ---- */
  F.stayAwake = function () {
    var lock = null;
    function ask() {
      if (!navigator.wakeLock || document.hidden) return;
      try { navigator.wakeLock.request('screen').then(function (l) { lock = l; }).catch(function () {}); } catch (e) { /* not allowed here */ }
    }
    ask();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) ask(); });
    document.addEventListener('click', function () { if (!lock) ask(); }, { passive: true });
  };

  /* ---- shrink text until it fits ---- */
  F.fit = function (el, min) {
    el.style.fontSize = '';
    var size = parseFloat(getComputedStyle(el).fontSize);
    var floor = min || size * 0.45;
    var guard = 0;
    while (el.scrollWidth > el.clientWidth + 1 && size > floor && guard++ < 60) {
      size -= Math.max(1, size * 0.05);
      el.style.fontSize = size + 'px';
    }
  };

  /* ---- motion helpers ---- */
  var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  F.motionOK = function () { return !(calm && calm.matches); };
  F.anim = function (el, frames, opts) {
    if (!el || !el.animate || !F.motionOK()) return null;
    try { return el.animate(frames, opts); } catch (e) { return null; }
  };
  F.bump = function (el, scale) {
    return F.anim(el, [{ transform: 'scale(1)' }, { transform: 'scale(' + (scale || 1.2) + ')', offset: 0.4 }, { transform: 'scale(1)' }],
      { duration: 380, easing: 'cubic-bezier(.3, 1.3, .5, 1)' });
  };
  F.shake = function (el) {
    return F.anim(el, [0, -6, 12, -18, 18, -14, 12, -8, 4, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 480, easing: 'ease-out' });
  };

  /* ---- redraw a block of HTML without throwing away what is already on screen ----
     data-key="..." (or an id) marks an element as "the same one" between redraws.
     data-live means "leave my contents alone": a script is animating them. */
  function keyOf(n) { return n.nodeType === 1 ? (n.getAttribute('data-key') || n.id || null) : null; }
  function morphKids(from, to) {
    var want = {}, cur = from.firstChild, next = to.firstChild, n, k, hit, c, clear;
    function id(x) { var kk = keyOf(x); return kk ? x.nodeName + '|' + kk : null; }
    function drop(x) { if (x === cur) cur = cur.nextSibling; from.removeChild(x); }
    for (n = to.firstChild; n; n = n.nextSibling) if (id(n)) want[id(n)] = 1;
    while (next) {
      n = next; next = next.nextSibling;
      while (cur && id(cur) && !want[id(cur)]) drop(cur);
      k = id(n); hit = null;
      for (c = cur; c; c = c.nextSibling) if (k ? id(c) === k : (!id(c) && c.nodeName === n.nodeName)) { hit = c; break; }
      if (hit && hit !== cur) {
        clear = true;
        for (c = cur; c !== hit; c = c.nextSibling) if (id(c) && want[id(c)]) { clear = false; break; }
        if (clear) while (cur !== hit) drop(cur);
      }
      if (hit) {
        if (hit === cur) cur = cur.nextSibling; else from.insertBefore(hit, cur);
        morphNode(hit, n);
      } else from.insertBefore(n, cur);
    }
    while (cur) drop(cur);
  }
  function morphNode(a, b) {
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    var i, at, name;
    for (i = a.attributes.length - 1; i >= 0; i--) {
      name = a.attributes[i].name;
      if (!b.hasAttribute(name) && name.indexOf('data-fx-') !== 0) a.removeAttribute(name);
    }
    for (i = 0; i < b.attributes.length; i++) {
      at = b.attributes[i];
      if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
    }
    if (a.nodeName === 'INPUT' || a.nodeName === 'TEXTAREA') {
      if (document.activeElement !== a) { var v = b.getAttribute('value') || ''; if (a.value !== v) a.value = v; }
      return;
    }
    if (a.hasAttribute('data-live')) return;
    morphKids(a, b);
  }
  F.morph = function (root, html) {
    var t = document.createElement('template');
    t.innerHTML = html;
    morphKids(root, t.content);
  };

  /* ---- count a number up or down ---- */
  F.countTo = function (el, to, ms, fmt) {
    fmt = fmt || F.money;
    var from = el._n == null ? to : el._n;
    el._n = to;
    if (el._raf) cancelAnimationFrame(el._raf);
    if (from === to || !ms || !F.motionOK()) { el.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function step(now) {
      var k = Math.min(1, (now - t0) / ms);
      el.textContent = fmt(Math.round(from + (to - from) * k));
      if (k < 1) el._raf = requestAnimationFrame(step);
    })(t0);
  };

  /* Buttons stay pressed for a beat even on a quick tap, so every tap is felt. */
  F.pressFx = function () {
    var held = null, t0 = 0;
    function release() {
      var b = held; held = null;
      if (b) setTimeout(function () { b.removeAttribute('data-fx-press'); }, Math.max(0, 110 - (performance.now() - t0)));
    }
    document.addEventListener('pointerdown', function (e) {
      var b = e.target.closest ? e.target.closest('button, a.tvbtn, a.link') : null;
      if (!b || b.disabled) return;
      if (held && held !== b) held.removeAttribute('data-fx-press');
      held = b; t0 = performance.now();
      b.setAttribute('data-fx-press', '');
    }, { passive: true });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (ev) { addEventListener(ev, release, { passive: true }); });
    document.addEventListener('touchstart', function () {}, { passive: true });
  };

  /* ---- sound effects, synthesized so there are no audio files to load ---- */
  F.sfx = (function () {
    var ctx = null, muted = false, master = null;
    function ac() {
      if (!ctx) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (C) { ctx = new C(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination); }
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(o) {
      var c = ac(); if (!c || muted) return;
      var t = c.currentTime + (o.t || 0), d = o.d || 0.3;
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f, t);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.g || 0.3, t + 0.012);
      if (o.hold) g.gain.setValueAtTime(o.g || 0.3, t + d - 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + d + 0.05);
    }
    function noise(t, d, g, freq) {
      var c = ac(); if (!c || muted) return;
      var n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
      for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 2500; f.Q.value = 1.2;
      gn.gain.value = g;
      src.connect(f); f.connect(gn); gn.connect(master);
      src.start(c.currentTime + (t || 0));
    }
    function bell(f, t, g) {
      tone({ f: f, t: t, d: 1.0, g: g }); tone({ f: f * 2, t: t, d: 0.6, g: g * 0.35 }); tone({ f: f * 3.01, t: t, d: 0.3, g: g * 0.15 });
    }
    function buzzer(t, d) {
      tone({ f: 138, type: 'sawtooth', t: t, d: d, g: 0.32, hold: true });
      tone({ f: 146, type: 'square', t: t, d: d, g: 0.18, hold: true });
      tone({ f: 92, type: 'sawtooth', t: t, d: d, g: 0.28, hold: true });
    }
    return {
      unlock: ac,
      ctx: ac,
      mute: function (v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, 0.03); },
      isMuted: function () { return muted; },
      // The flapper on a peg: a light chatter at speed, a heavier clack as the wheel crawls.
      peg: function (speed) {
        var sp = speed == null ? 0.5 : speed;
        noise(0, 0.03 + (1 - sp) * 0.03, 0.28 + (1 - sp) * 0.45, 2200 + sp * 1600);
        tone({ f: 1500 + sp * 700, f2: 900 + sp * 500, type: 'square', d: 0.025, g: 0.025 + (1 - sp) * 0.04 });
        if (sp < 0.2) tone({ f: 190, f2: 120, type: 'sine', d: 0.07, g: 0.12 });
      },
      ding: function () { bell(1568, 0, 0.26); },                                                      // a letter lights up
      reveal: function () { tone({ f: 880, type: 'triangle', d: 0.12, g: 0.12 }); tone({ f: 1320, type: 'triangle', t: 0.05, d: 0.18, g: 0.08 }); },
      buzz: function () { bell(1318.5, 0, 0.3); },                                                    // a buzz-in
      wrong: function () { buzzer(0, 0.5); },
      bankrupt: function () {
        [392, 370, 349, 311].forEach(function (f, i) { tone({ f: f, type: 'sawtooth', t: i * 0.22, d: i === 3 ? 0.8 : 0.24, g: 0.16 }); });
        tone({ f: 120, f2: 50, type: 'triangle', t: 0.66, d: 0.9, g: 0.3 });
      },
      loseTurn: function () { tone({ f: 523, type: 'triangle', d: 0.2, g: 0.18 }); tone({ f: 392, type: 'triangle', t: 0.2, d: 0.45, g: 0.18 }); },
      solve: function () {
        [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.1, d: i === 6 ? 1.1 : 0.16, g: 0.24 }); });
        [262, 330, 392].forEach(function (f) { tone({ f: f, type: 'sawtooth', t: 0.6, d: 1.0, g: 0.06 }); });
      },
      tick: function () { tone({ f: 1000, type: 'square', d: 0.04, g: 0.09 }); },
      join: function () { tone({ f: 660, d: 0.09, g: 0.14 }); tone({ f: 990, t: 0.08, d: 0.2, g: 0.14 }); },
      round: function () {
        [392, 523, 659].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.1, d: 0.16, g: 0.2 }); });
        bell(1047, 0.32, 0.24);
      },
      toss: function () { [659, 784, 988].forEach(function (f, i) { tone({ f: f, type: 'square', t: i * 0.08, d: 0.12, g: 0.07 }); }); },
      win: function () {
        [523, 523, 523, 659, 784, 659, 784, 1047].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.15, d: i === 7 ? 1.2 : 0.22, g: 0.26 }); });
        [262, 330, 392].forEach(function (f) { tone({ f: f, type: 'sawtooth', t: 1.05, d: 1.2, g: 0.07 }); });
      },
      lose: function () { [392, 370, 349, 330].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.25, d: i === 3 ? 0.9 : 0.3, g: 0.22 }); }); },
      whoosh: function () { tone({ f: 220, f2: 880, type: 'sine', d: 0.45, g: 0.08 }); }
    };
  })();

  /* ---- the wheel ----
     24 wedges, wedge i runs from i*15 to (i+1)*15 degrees, measured clockwise from the top.
     Turning the wheel clockwise by A degrees puts wedge "Wheel.at(A)" under the pointer at the top. */
  var WEDGE = 15;
  var PALETTE = ['#e8352b', '#f28a1d', '#f7c928', '#3bb54a', '#1f8be0', '#8a3fd1', '#ef4f9a', '#19b6b0'];
  function pt(r, deg) { var a = deg * Math.PI / 180; return (r * Math.sin(a)).toFixed(2) + ',' + (-r * Math.cos(a)).toFixed(2); }
  function short(n) { return n >= 1000 && n % 1000 === 0 && n >= 10000 ? '$' + (n / 1000) + 'K' : '$' + n; }
  var svgSeq = 0;
  function shade(hex, k) {      // k < 0 darkens, k > 0 lightens
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function f(c) { return Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k); }
    return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
  }
  F.wheelSvg = function (wedges, kind) {
    var R = 452, u = 'wh' + (++svgSeq), h = '<svg viewBox="-500 -500 1000 1000" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
    var grads = '', used = {};
    function grad(fill) {     // each colour gets a gradient: deep at the hub, bright at the rim
      var id = u + 'g' + fill.slice(1);
      if (!used[id]) { used[id] = 1; grads += '<radialGradient id="' + id + '" cx="0" cy="0" r="' + R + '" gradientUnits="userSpaceOnUse"><stop offset=".18" stop-color="' + shade(fill, -0.35) + '"/><stop offset=".7" stop-color="' + fill + '"/><stop offset="1" stop-color="' + shade(fill, 0.18) + '"/></radialGradient>'; }
      return 'url(#' + id + ')';
    }
    var body = '';
    wedges.forEach(function (w, i) {
      var a0 = i * WEDGE, a1 = a0 + WEDGE, mid = a0 + WEDGE / 2;
      var fill, ink = '#fff', label, glow = '';
      if (kind === 'bonus') { fill = i % 2 ? '#d9b44a' : '#f0d77a'; ink = '#3b2600'; label = w === '?' ? '?' : short(w); }
      else if (w === 'BANKRUPT') { fill = '#141414'; label = 'BANKRUPT'; glow = ' stroke="#000" stroke-width="5" paint-order="stroke"'; }
      else if (w === 'LOSE A TURN') { fill = '#f4f4f4'; ink = '#111'; label = 'LOSE A TURN'; }
      else { fill = PALETTE[i % PALETTE.length]; label = '$' + w; if (i === 0) { fill = '#c0c7d4'; ink = '#141a28'; } if (fill === '#f7c928') ink = '#3a2a00'; if (ink === '#fff') glow = ' stroke="#0006" stroke-width="5" paint-order="stroke"'; }
      body += '<path d="M0,0 L' + pt(R, a0) + ' A' + R + ',' + R + ' 0 0 1 ' + pt(R, a1) + ' Z" fill="' + grad(fill) + '"/>';
      if (i === 0 && kind !== 'bonus') body += '<path d="M0,0 L' + pt(R, a0) + ' A' + R + ',' + R + ' 0 0 1 ' + pt(R, a1) + ' Z" fill="url(#' + u + 'Foil)"/>';   // the top prize is foil
      // The label reads down the wedge from the rim, one character under the next, like the show's.
      var chars = label.split(''), n = chars.length;
      var size = n > 9 ? 24 : n > 6 ? 31 : n > 4 ? 44 : 54, step = size * (n > 6 ? 0.92 : 0.98), r0 = 420 - size * 0.6;
      body += '<g transform="rotate(' + mid + ')" font-family="Anton, Impact, sans-serif" font-size="' + size + '" fill="' + ink + '" text-anchor="middle"' + glow + '>';
      chars.forEach(function (ch, k) { if (ch !== ' ') body += '<text x="0" y="' + (-(r0 - k * step)).toFixed(1) + '" dominant-baseline="central">' + F.esc(ch) + '</text>'; });
      body += '</g>';
    });
    // gold dividers between the wedges
    for (var i = 0; i < 24; i++) body += '<line x1="0" y1="0" x2="' + pt(R, i * WEDGE).split(',')[0] + '" y2="' + pt(R, i * WEDGE).split(',')[1] + '" stroke="url(#' + u + 'Gold)" stroke-width="5"/>';
    h += '<defs>' + grads +
      '<radialGradient id="' + u + 'Hub" cx="38%" cy="32%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#f0c64a"/><stop offset=".8" stop-color="#a8720c"/><stop offset="1" stop-color="#5e3d02"/></radialGradient>' +
      '<linearGradient id="' + u + 'Gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b0"/><stop offset=".5" stop-color="#d9a52c"/><stop offset="1" stop-color="#8a5a06"/></linearGradient>' +
      '<linearGradient id="' + u + 'Rim" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#3c2f88"/><stop offset=".5" stop-color="#1a1250"/><stop offset="1" stop-color="#0b0730"/></linearGradient>' +
      '<linearGradient id="' + u + 'Foil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".55"/><stop offset=".55" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="' + u + 'Shade" cx="50%" cy="50%" r="50%"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset=".97" stop-color="#000" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>' +
      '<radialGradient id="' + u + 'Bulb" cx="40%" cy="35%"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#ffe58a"/><stop offset="1" stop-color="#d18b00"/></radialGradient>' +
      '<radialGradient id="' + u + 'Peg" cx="35%" cy="30%"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#e8d9a8"/><stop offset="1" stop-color="#6b5212"/></radialGradient></defs>';
    // the rim: a dark ring with a gold edge and a ring of marquee bulbs
    h += '<circle r="499" fill="#07031c"/><circle r="494" fill="url(#' + u + 'Rim)"/><circle r="492" fill="none" stroke="url(#' + u + 'Gold)" stroke-width="5"/><circle r="460" fill="url(#' + u + 'Gold)"/>';
    for (var b = 0; b < 48; b++) { var bp = pt(477, b * 7.5 + 3.75).split(','); h += '<circle class="bulb' + (b % 2 ? ' b2' : '') + '" cx="' + bp[0] + '" cy="' + bp[1] + '" r="8.5" fill="url(#' + u + 'Bulb)"/>'; }
    h += body;
    h += '<circle r="' + R + '" fill="url(#' + u + 'Shade)"/>';
    // a brass peg at every divider: these are what the flapper clicks against
    for (var k = 0; k < 24; k++) { var pp = pt(438, k * WEDGE).split(','); h += '<circle cx="' + pp[0] + '" cy="' + pp[1] + '" r="9" fill="url(#' + u + 'Peg)" stroke="#3a2a05" stroke-width="2"/>'; }
    // the hub
    h += '<circle r="104" fill="#07031c"/><circle r="98" fill="url(#' + u + 'Gold)"/><circle r="88" fill="url(#' + u + 'Hub)"/>';
    for (var r = 0; r < 12; r++) { var rp = pt(74, r * 30).split(','); h += '<circle cx="' + rp[0] + '" cy="' + rp[1] + '" r="5" fill="#fff4c4" stroke="#6b4806" stroke-width="2"/>'; }
    h += '<circle r="44" fill="none" stroke="#fff6" stroke-width="3"/><circle r="22" fill="#6b4806"/><circle r="16" fill="url(#' + u + 'Hub)"/>';
    return h + '</svg>';
  };
  F.wedgeAt = function (a) { return Math.floor((((360 - (a % 360)) % 360)) / WEDGE) % 24; };

  /* The flapper: an SVG pointer that hangs over the top of the wheel. The TV and phones bend it
     with F.spinner's onFrame. */
  F.flapperSvg = function () {
    return '<svg viewBox="-60 -20 120 150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
      '<linearGradient id="flapG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff7a6e"/><stop offset=".5" stop-color="#e8352b"/><stop offset="1" stop-color="#8f1610"/></linearGradient>' +
      '<radialGradient id="flapP" cx="38%" cy="32%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".55" stop-color="#e2b33a"/><stop offset="1" stop-color="#7a4e04"/></radialGradient></defs>' +
      '<path d="M-34,8 Q-36,-12 0,-14 Q36,-12 34,8 L5,122 Q0,130 -5,122 Z" fill="#07031c"/>' +
      '<path d="M-27,8 Q-28,-6 0,-7 Q28,-6 27,8 L3,110 Q0,116 -3,110 Z" fill="url(#flapG)"/>' +
      '<path d="M-18,8 L-2,96" stroke="#fff6" stroke-width="5" stroke-linecap="round"/>' +
      '<circle r="15" fill="url(#flapP)" stroke="#07031c" stroke-width="4"/><circle r="5" fill="#5e3d02"/></svg>';
  };

  /* Turns a wheel element to match the game's wheel: animates a spin that's under way (starting
     part-way in if this screen joined late), or snaps to where it stopped.
     The spin follows a real wheel: friction plus drag, so it slows hard at first and then rolls
     to a stop, and at the very end the flapper nudges it back a hair against the last peg.
     onPeg(speed) fires on every peg that passes the flapper; speed runs from 0 (crawling) to 1.
     onFrame(bend) gives how far the flapper is pushed aside, 0 to 1, every frame. */
  var DRAG = 3.2, DRAG_N = (Math.exp(DRAG) - 1) / DRAG - 1;
  function travel(t) { return ((Math.exp(DRAG) - Math.exp(DRAG * (1 - t))) / DRAG - t) / DRAG_N; }   // 0..1 of the way
  function rate(t) { return (Math.exp(DRAG * (1 - t)) - 1) / (Math.exp(DRAG) - 1); }                 // speed, 1 at the start
  F.spinner = function (el, onPeg, onFrame) {
    var raf = null, key = null, cur = 0;
    function set(a) { cur = a; el.style.transform = 'rotate(' + a.toFixed(2) + 'deg)'; }
    // How far the flapper is bent by the nearest peg: it rides up as a peg comes under it and
    // snaps back, wobbling, once the peg slips past.
    function bend(a, speed) {
      var ph = ((a % WEDGE) + WEDGE) % WEDGE / WEDGE, b;
      if (ph > 0.72) b = (ph - 0.72) / 0.28;
      else b = Math.exp(-ph * 14) * Math.cos(ph * 38);
      if (speed > 0.25) b = b * (1 - (speed - 0.25)) + 0.55 * (speed - 0.25);   // at speed it chatters, held part-way up
      return Math.max(-0.25, Math.min(1, b));
    }
    return {
      angle: function () { return cur; },
      set: set,
      sync: function (w) {
        var k = w.from + '>' + w.angle;
        if (k === key) return;
        key = k;
        if (raf) { cancelAnimationFrame(raf); raf = null; }
        if (w.elapsed == null || w.elapsed >= w.dur || !F.motionOK()) { set(w.angle); if (onFrame) onFrame(0); return; }
        // Room to roll past and come back without leaving the wedge it landed in.
        var into = ((360 - (w.angle % 360)) % 360) % WEDGE, back = Math.min(1.1, into - 0.5);
        if (back < 0.3) back = 0;
        var main = 0.93, t0 = performance.now() - w.elapsed, last = Math.floor(w.from / WEDGE), span = w.angle - w.from;
        (function step(now) {
          var k2 = Math.min(1, (now - t0) / w.dur), a, sp;
          if (k2 < main) { var q = k2 / main; a = w.from + (span + back) * travel(q); sp = rate(q); }
          else { var r = (k2 - main) / (1 - main); a = w.angle + back * (1 - (1 - Math.cos(Math.PI * r)) / 2); sp = 0; }
          set(a);
          var peg = Math.floor(a / WEDGE);
          if (peg > last) { last = peg; if (onPeg) onPeg(sp); }
          if (onFrame) onFrame(k2 < 1 ? bend(a, sp) : 0);
          if (k2 < 1) raf = requestAnimationFrame(step); else raf = null;
        })(performance.now());
      },
      spinning: function () { return !!raf; }
    };
  };

  /* A small copy of the puzzle board for phones. */
  F.miniBoard = function (board) {
    var h = '<div class="mini">';
    for (var i = 0; i < 56; i++) {
      var r = Math.floor(i / 14), c = i % 14, v = board[i];
      if ((r === 0 || r === 3) && (c === 0 || c === 13)) { h += '<i class="x"></i>'; continue; }
      h += v === '' ? '<i></i>' : v === '.' ? '<i class="b"></i>' : '<i class="l">' + F.esc(v) + '</i>';
    }
    return h + '</div>';
  };
})();

/* ---- Game Night: back to the hub ----
   The same block is at the end of common.js in every game on Game Night, so the way back looks
   and works the same everywhere. On a phone the house button sits in the game's own top bar
   when there is one (GN.dock), otherwise in a corner. On the TV it is a small "Game Night" tab at
   the top that fades out until someone moves the mouse. If this page is in a room, it asks first.
   The only line that differs between games is GN below. */
(function () {
  'use strict';
  var HUB = 'https://friendgamenight.onrender.com/';
  var GN = { phone: 'top-left', tv: 'top-center', dock: '.view.on .bar > :first-child', before: '', cls: '' };
  // phone/tv: top-left, top-center, top-right, bottom-left… for the loose button.
  // dock: selectors (comma = try in order) for a bar on the phone page to sit in; before: put it
  // in front of this child (else first); cls: the game's own small round button class.
  if (window.__gnHome) return;
  window.__gnHome = true;

  // Know whether this page is in a room: any live connection means leaving needs a yes.
  var socks = [];
  var Native = window.WebSocket;
  if (Native) {
    var Wrapped = function (url, protocols) {
      var s = protocols === undefined ? new Native(url) : new Native(url, protocols);
      socks.push(s);
      return s;
    };
    Wrapped.prototype = Native.prototype;
    ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (k) { Wrapped[k] = Native[k]; });
    window.WebSocket = Wrapped;
  }
  function inRoom() {
    socks = socks.filter(function (s) { return s.readyState === 0 || s.readyState === 1; });
    return socks.length > 0;
  }

  function start() {
    if (!document.body || document.getElementById('gn-home')) return;
    var tv = /^\/tv(\.html)?\/?$/.test(location.pathname);
    var pos = (tv ? GN.tv : GN.phone) || 'top-left';
    var v = pos.split('-');
    var side = v[1] === 'center' ? 'left:50%;margin-left:-58px' : v[1] + ':calc(10px + env(safe-area-inset-' + v[1] + ',0px))';

    var css = document.createElement('style');
    css.textContent =
      '#gn-home{position:fixed;' + v[0] + ':calc(10px + env(safe-area-inset-' + v[0] + ',0px));' + side + ';' +
      'z-index:45;display:flex;align-items:center;gap:7px;height:36px;min-width:36px;padding:0 9px;box-sizing:border-box;margin:0;' +
      'border:1px solid rgba(255,255,255,.28);border-radius:999px;background:rgba(7,11,36,.62);color:#fff;cursor:pointer;' +
      'font:700 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.01em;-webkit-tap-highlight-color:transparent;' +
      'backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 2px 10px rgba(0,0,0,.3);opacity:.8;transition:opacity .35s,transform .15s}' +
      '#gn-home:hover,#gn-home:focus-visible{opacity:1}#gn-home:active{transform:scale(.94)}' +
      '#gn-home:focus-visible{outline:2px solid #F7C948;outline-offset:2px}' +
      '#gn-home svg{width:18px;height:18px;flex:none;display:block}' +
      '#gn-home span{display:none;white-space:nowrap}' +
      '#gn-home.gn-tv{height:40px;padding:0 14px 0 11px;font-size:15px}#gn-home.gn-tv span{display:inline}' +
      '#gn-home.gn-tv.gn-rest{opacity:0;pointer-events:none}#gn-home.gn-off{display:none}' +
      '#gn-dock{flex:none;cursor:pointer;-webkit-tap-highlight-color:transparent;padding:0;vertical-align:middle}' +
      '#gn-dock.gn-plain{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;margin:0 8px 0 0;border-radius:50%;' +
      'border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:inherit}' +
      '#gn-dock svg{width:1.15em;height:1.15em;display:block;margin:auto}#gn-dock.gn-plain svg{width:17px;height:17px}' +
      '#gn-dock:focus-visible{outline:2px solid #F7C948;outline-offset:2px}' +
      '#gn-sheet{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;' +
      'background:rgba(4,6,20,.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);animation:gnIn .18s ease-out;' +
      'font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
      '#gn-sheet .gn-box{width:100%;max-width:340px;background:#0E1542;color:#fff;border:2px solid #2B3784;border-radius:18px;padding:22px 20px 18px;' +
      'text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.55)}' +
      '#gn-sheet h2{margin:0 0 8px;font-size:20px;font-weight:800;color:#fff;letter-spacing:0;text-transform:none}' +
      '#gn-sheet p{margin:0 0 18px;font-size:15px;color:#C9CFF2}' +
      '#gn-sheet button{display:block;width:100%;margin:0 0 10px;padding:13px 16px;border-radius:12px;font-family:inherit;font-size:16px;font-weight:800;line-height:1.2;cursor:pointer;' +
      'letter-spacing:0;text-transform:none;-webkit-tap-highlight-color:transparent}' +
      '#gn-sheet .gn-go{background:#F7C948;color:#070B24;border:0;box-shadow:0 3px 0 #B8901E}' +
      '#gn-sheet .gn-stay{background:transparent;color:#fff;border:1px solid #2B3784;margin:0}' +
      '#gn-sheet button:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
      '@keyframes gnIn{from{opacity:0}to{opacity:1}}' +
      '@media print{#gn-home,#gn-sheet{display:none}}';
    document.head.appendChild(css);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'gn-home';
    if (tv) btn.className = 'gn-tv';
    btn.setAttribute('aria-label', 'Back to Game Night');
    btn.title = 'Back to Game Night to switch games';
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h4.8v-5.6h3.4V20h4.8V9.6"/></svg><span>Game Night</span>';
    document.body.appendChild(btn);

    // On the TV the button rests out of sight and comes back when the mouse moves.
    if (tv) {
      var rest = null;
      var wake = function () {
        btn.classList.remove('gn-rest');
        clearTimeout(rest);
        rest = setTimeout(function () { if (document.activeElement !== btn) btn.classList.add('gn-rest'); }, 4000);
      };
      ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach(function (e) { window.addEventListener(e, wake, { passive: true }); });
      btn.addEventListener('blur', wake);
      wake();
      clearTimeout(rest);
      rest = setTimeout(function () { btn.classList.add('gn-rest'); }, 8000);
    }

    // Phone: sit in the game's own top bar while one is on screen. Games redraw their bars, so
    // keep putting it back; the loose corner button shows only when there is no bar to sit in.
    var HOUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h4.8v-5.6h3.4V20h4.8V9.6"/></svg>';
    if (!tv && GN.dock) {
      var dock = document.createElement('button');
      dock.type = 'button';
      dock.id = 'gn-dock';
      dock.className = GN.cls || 'gn-plain';
      dock.setAttribute('aria-label', 'Back to Game Night');
      dock.title = 'Back to Game Night to switch games';
      dock.innerHTML = HOUSE;
      dock.addEventListener('click', press);
      var seen = function (el) { return !!(el && el.offsetParent !== null); };
      var place = function () {
        var sels = GN.dock.split(','), host = null, i, list, j;
        for (i = 0; i < sels.length && !host; i++) {
          list = document.querySelectorAll(sels[i]);
          for (j = 0; j < list.length; j++) if (seen(list[j])) { host = list[j]; break; }
        }
        if (host) {
          var ref = GN.before ? host.querySelector(':scope > ' + GN.before) : host.firstChild;
          if (dock.parentNode !== host || (ref && dock.nextSibling !== ref && ref !== dock)) host.insertBefore(dock, ref || null);
        } else if (dock.parentNode) dock.parentNode.removeChild(dock);
        var on = seen(dock);
        if (btn.classList.contains('gn-off') !== on) btn.classList.toggle('gn-off', on);
      };
      new MutationObserver(place).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
      place();
    }

    function go() {
      try { window.location.replace(HUB); } catch (e) { window.location.href = HUB; }
    }

    function ask() {
      if (document.getElementById('gn-sheet')) return;
      var back = document.activeElement;
      var wrap = document.createElement('div');
      wrap.id = 'gn-sheet';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('aria-labelledby', 'gn-head');
      wrap.innerHTML = '<div class="gn-box"><h2 id="gn-head">Switch games?</h2><p>' +
        (tv ? 'This screen goes back to Game Night. Anyone still playing loses the big screen for this game.'
            : 'This phone leaves the game and goes back to Game Night. Everyone else keeps playing.') +
        '</p><button type="button" class="gn-go">Back to Game Night</button><button type="button" class="gn-stay">Stay in this game</button></div>';
      function close() {
        document.removeEventListener('keydown', key, true);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (back && back.focus) try { back.focus(); } catch (e) { /* gone */ }
      }
      function key(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
        else if (e.key === 'Tab') {
          var b = wrap.querySelectorAll('button'), first = b[0], last = b[b.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
        e.stopPropagation();
      }
      wrap.querySelector('.gn-go').onclick = go;
      wrap.querySelector('.gn-stay').onclick = close;
      wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
      ['pointerdown', 'touchstart', 'mousedown', 'keyup', 'keypress'].forEach(function (t) {
        wrap.addEventListener(t, function (e) { e.stopPropagation(); });
      });
      document.addEventListener('keydown', key, true);
      document.body.appendChild(wrap);
      wrap.querySelector('.gn-stay').focus();
    }

    function press(e) {
      e.preventDefault();
      e.stopPropagation();
      if (inRoom()) ask(); else go();
    }
    btn.addEventListener('click', press);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* ---- Game Night profiles (same block in every game; master copy in the Game-Night repo, profiles/gnp-block.js) ----
   Lets a phone play as a Game Night profile so the game's result is saved to that person's stats.
   - The hub hands the profile over in the address (#gnp=...); it is kept on this phone.
   - Guest is the default. A switch appears wherever the page has <div class="gnp-slot"></div>
     (the join screen). The choice is remembered on this phone.
   - The page adds GNP.token() to its join messages; '' means guest.
   - An input with data-gnp-name gets the profile's name when the player picks their profile. */
(function () {
  'use strict';
  if (window.GNP) return;
  var HUB = 'https://friendgamenight.onrender.com';
  var KEY = 'gn-profile', USE = 'gn-profile-use';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function read() {
    try {
      var p = JSON.parse(get(KEY) || 'null');
      return p && /^[0-9a-f]{32,64}$/.test(p.token || '') ? { token: p.token, name: String(p.name || '').slice(0, 16), emoji: String(p.emoji || '🙂').slice(0, 8) } : null;
    } catch (e) { return null; }
  }
  // The hub sends #gnp=<base64 of {"token","name","emoji"}> (or #gnp=out to sign out here).
  (function fromHash() {
    var m = /(?:^#|&)gnp=([^&]*)/.exec(location.hash || '');
    if (!m) return;
    if (m[1] === 'out') { put(KEY, null); put(USE, null); }
    else {
      try {
        var b = m[1].replace(/-/g, '+').replace(/_/g, '/');
        var p = JSON.parse(decodeURIComponent(escape(atob(b))));
        if (p && /^[0-9a-f]{32,64}$/.test(p.token || '')) {
          var old = read();
          put(KEY, JSON.stringify({ token: p.token, name: p.name, emoji: p.emoji }));
          if (!old || old.token !== p.token || p.use) put(USE, '1');   // just signed in on the hub: play as yourself
        }
      } catch (e) { /* bad link: ignore */ }
    }
    var rest = (location.hash || '').replace(/^#/, '').split('&').filter(function (s) { return !/^gnp=/.test(s); }).join('&');
    try { history.replaceState(history.state, '', location.pathname + location.search + (rest ? '#' + rest : '')); } catch (e) { /* old browser */ }
  })();

  var GNP = window.GNP = {
    profile: read,
    using: function () { return !!read() && get(USE) === '1'; },
    token: function () { var p = read(); return p && get(USE) === '1' ? p.token : ''; },
    use: function (on) { put(USE, on ? '1' : '0'); paint(); },
    signInLink: function () { return HUB + '/#profile=' + encodeURIComponent(location.origin + location.pathname + location.search); }
  };

  var css = '.gnp{margin:12px auto 4px;max-width:340px;text-align:center;font:inherit;font-size:14px;line-height:1.3}' +
    '.gnp-seg{display:flex;gap:0;border-radius:999px;padding:3px;background:rgba(127,127,127,.18);border:1px solid rgba(127,127,127,.35)}' +
    '.gnp-seg button{flex:1;min-width:0;border:0;border-radius:999px;padding:9px 10px;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.75}' +
    '.gnp-seg button[aria-pressed="true"]{background:rgba(255,255,255,.92);color:#111;opacity:1;box-shadow:0 1px 3px rgba(0,0,0,.25)}' +
    '.gnp-note{margin-top:6px;opacity:.7;font-size:12.5px}.gnp a{color:inherit;opacity:.8;text-decoration:underline;text-underline-offset:2px}';
  function addCss() {
    if (document.getElementById('gnp-css')) return;
    var s = document.createElement('style'); s.id = 'gnp-css'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function fill(slot) {
    var p = read(), using = GNP.using(), html;
    if (!p) {
      html = '<div class="gnp-note"><a href="' + esc(GNP.signInLink()) + '">Track your stats with a Game Night profile</a></div>';
    } else {
      html = '<div class="gnp-seg" role="group" aria-label="Play as">' +
        '<button type="button" data-gnp="0" aria-pressed="' + !using + '">Guest</button>' +
        '<button type="button" data-gnp="1" aria-pressed="' + using + '">' + esc(p.emoji + ' ' + p.name) + '</button></div>' +
        '<div class="gnp-note">' + (using ? 'This game will be saved to your stats.' : 'Guest games aren\u2019t saved. Pick your profile to save stats.') + '</div>';
    }
    var key = (p ? p.token.slice(0, 6) + using : 'none');
    if (slot.getAttribute('data-gnp-key') === key) return;
    slot.setAttribute('data-gnp-key', key);
    if (slot.classList) slot.classList.add('gnp');
    slot.innerHTML = html;
    var bs = slot.querySelectorAll('button[data-gnp]');
    for (var i = 0; i < bs.length; i++) bs[i].onclick = function (e) {
      e.preventDefault();
      var on = this.getAttribute('data-gnp') === '1', prof = read();
      GNP.use(on);
      var ins = document.querySelectorAll('input[data-gnp-name]'), input = ins[ins.length - 1];
      if (input && prof) {
        if (on && (!input.value || input.value === input.getAttribute('data-gnp-was'))) { input.value = prof.name.slice(0, input.maxLength > 0 ? input.maxLength : 16); input.setAttribute('data-gnp-was', input.value); try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e2) { /* old browser */ } }
      }
    };
  }
  function paint() {
    var slots = document.querySelectorAll('.gnp-slot');
    if (!slots.length) return;
    addCss();
    for (var i = 0; i < slots.length; i++) fill(slots[i]);
  }
  GNP.paint = paint;
  function start() {
    paint();
    if (window.MutationObserver) new MutationObserver(function () { paint(); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === USE) { var s = document.querySelectorAll('.gnp-slot'); for (var i = 0; i < s.length; i++) s[i].removeAttribute('data-gnp-key'); paint(); } });
})();
