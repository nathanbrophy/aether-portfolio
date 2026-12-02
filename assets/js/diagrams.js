/*! diagrams.js : dependency-free SVG UML diagrams (sequence, class, component).
   Classic script. Exposes window.Diagrams. Styles live in assets/css/diagrams.css. */
(function (root) {
  'use strict';
  var doc = root.document;
  if (!doc) return;

  var NS = 'http://www.w3.org/2000/svg';
  var uidSeq = 0;
  var has = Object.prototype.hasOwnProperty;

  /* ------------------------------------------------------------------ utils */

  function warn() {
    try { console.warn.apply(console, ['[Diagrams]'].concat([].slice.call(arguments))); } catch (e) { /* ignore */ }
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function num(v) { v = parseFloat(v); return isFinite(v) ? v : 0; }
  function arr(v) { return Array.isArray(v) ? v : (v === null || v === undefined ? [] : [v]); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function reducedMotion() {
    try { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function setAttrs(e, a) {
    if (!a) return e;
    for (var k in a) {
      if (!has.call(a, k)) continue;
      var v = a[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') e.textContent = String(v);
      else e.setAttribute(k, v === true ? '' : String(v));
    }
    return e;
  }
  function add(e, kids) {
    if (kids === null || kids === undefined) return e;
    if (!Array.isArray(kids)) kids = [kids];
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) add(e, c);
      else e.appendChild(typeof c === 'object' ? c : doc.createTextNode(String(c)));
    }
    return e;
  }
  function S(tag, a, kids) { return add(setAttrs(doc.createElementNS(NS, tag), a), kids); }
  function E(tag, a, kids) { return add(setAttrs(doc.createElement(tag), a), kids); }

  /* colors: token names, layer aliases, or any CSS color */
  var TOKENS = {
    teal: '#73daca', blue: '#7aa2f7', violet: '#bb9af7', amber: '#e0af68', red: '#f7768e',
    green: '#9ece6a', muted: '#a9b0cc', faint: '#8c93b3', soft: '#c9cfe6', text: '#eef1ff'
  };
  var ALIAS = {
    data: 'teal', control: 'blue', 'control-plane': 'blue', controlplane: 'blue',
    supply: 'violet', 'supply-chain': 'violet', supplychain: 'violet',
    front: 'amber', 'front-door': 'amber', frontdoor: 'amber', neutral: 'muted'
  };
  function cssColor(c, fallback) {
    c = c || fallback || 'blue';
    var k = ALIAS[String(c).toLowerCase()] || String(c).toLowerCase();
    if (TOKENS[k]) return 'var(--' + k + ', ' + TOKENS[k] + ')';
    return String(c).replace(/[;{}<>]/g, '');
  }

  /* text metrics by estimate: deterministic, independent of font loading */
  function tw(str, size, kind) {
    str = String(str === null || str === undefined ? '' : str);
    if (kind === 'mono') return str.length * size * 0.602;
    var w = 0;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (ch === ' ') w += 0.29;
      else if ("ijl.,:;|!'`".indexOf(ch) >= 0) w += 0.29;
      else if ('ftr()[]-/\\"*'.indexOf(ch) >= 0) w += 0.39;
      else if (ch === 'm' || ch === 'w') w += 0.87;
      else if (ch === 'M' || ch === 'W' || ch === '@' || ch === '%') w += 0.94;
      else if (ch >= 'A' && ch <= 'Z') w += 0.69;
      else if (ch >= '0' && ch <= '9') w += 0.63;
      else w += 0.575;
    }
    return w * size * (kind === 'sansb' ? 1.045 : 1);
  }
  function clip(str, maxW, size, kind) {
    str = String(str);
    if (tw(str, size, kind) <= maxW) return str;
    var s = str;
    while (s.length > 1 && tw(s + '…', size, kind) > maxW) s = s.slice(0, -1);
    return s.replace(/\s+$/, '') + '…';
  }
  function wrap(str, maxW, size, kind, maxLines) {
    var words = String(str === null || str === undefined ? '' : str).split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    maxW = Math.max(maxW, size * 3);
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var test = cur ? cur + ' ' + w : w;
      if (tw(test, size, kind) <= maxW) { cur = test; continue; }
      if (cur) { lines.push(cur); cur = ''; }
      while (tw(w, size, kind) > maxW && w.length > 1) {
        var n = w.length;
        while (n > 1 && tw(w.slice(0, n), size, kind) > maxW) n--;
        var cut = n;
        for (var j = n; j > Math.max(2, n * 0.45); j--) {
          if ('._-/:'.indexOf(w.charAt(j - 1)) >= 0) { cut = j; break; }
        }
        lines.push(w.slice(0, cut));
        w = w.slice(cut);
      }
      cur = w;
    }
    if (cur) lines.push(cur);
    if (!lines.length) lines.push('');
    if (maxLines && lines.length > maxLines) {
      var rest = lines.slice(maxLines - 1).join(' ');
      lines = lines.slice(0, maxLines - 1);
      lines.push(clip(rest, maxW, size, kind));
    }
    return lines;
  }
  function maxW(lines, size, kind) {
    var m = 0;
    for (var i = 0; i < lines.length; i++) m = Math.max(m, tw(lines[i], size, kind));
    return m;
  }
  function textBlock(lines, x, y, lh, a) {
    var t = S('text', a);
    t.setAttribute('x', r1(x));
    t.setAttribute('y', r1(y));
    for (var i = 0; i < lines.length; i++) {
      t.appendChild(S('tspan', { x: r1(x), dy: i === 0 ? 0 : lh, text: lines[i] }));
    }
    return t;
  }

  function adrLabel(v) {
    var s = String(v).trim();
    var m = /^(?:ADR[-\s]?)?(\d+)$/i.exec(s);
    if (!m) return s;
    var n = m[1];
    while (n.length < 3) n = '0' + n;
    return 'ADR-' + n;
  }
  function adrChips(list, spec, asLinks) {
    return null; // ADR numbers are not shown on this site
    list = arr(list);
    if (!list.length) return null;
    var box = E('span', { class: 'dg-adrs' });
    list.forEach(function (v) {
      var label = adrLabel(v), href = null;
      if (asLinks && spec && spec.adrHref) {
        try {
          var n = label.replace(/^ADR-/, '');
          href = typeof spec.adrHref === 'function' ? spec.adrHref(v, label) : String(spec.adrHref).replace(/\{n\}/g, n).replace(/\{raw\}/g, String(parseInt(n, 10)));
        } catch (e) { href = null; }
      }
      box.appendChild(href ? E('a', { class: 'dg-adr', href: href, text: label }) : E('span', { class: 'dg-adr', text: label }));
    });
    return box;
  }

  /* -------------------------------------------------------------- deep links */

  function parsePairs() {
    var out = {};
    function eat(str) {
      str.split(/[&?#]/).forEach(function (part) {
        var i = part.indexOf('=');
        if (i < 1) return;
        var k, v;
        try { k = decodeURIComponent(part.slice(0, i)); v = decodeURIComponent(part.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { return; }
        (out[k] = out[k] || []).push.apply(out[k], v.split(','));
      });
    }
    try { eat(String(root.location.search || '')); eat(String(root.location.hash || '')); } catch (e) { /* ignore */ }
    return out;
  }
  /* returns {value, explicit} or null. Items look like "id:value" or "value". */
  function readParam(name, id) {
    var items = parsePairs()[name];
    if (!items) return null;
    var bare = null;
    for (var i = 0; i < items.length; i++) {
      var it = items[i], c = it.indexOf(':');
      if (c > 0) { if (id && it.slice(0, c) === String(id)) return { value: it.slice(c + 1), explicit: true }; }
      else if (bare === null && it !== '') bare = it;
    }
    return bare === null ? null : { value: bare, explicit: false };
  }
  function writeParam(name, id, value) {
    if (!id) return;
    try {
      var loc = root.location;
      var q = String(loc.search || '').replace(/^\?/, '');
      var parts = q ? q.split('&') : [];
      var items = [], kept = [];
      parts.forEach(function (p) {
        var i = p.indexOf('=');
        var k = i < 0 ? p : p.slice(0, i);
        var dk; try { dk = decodeURIComponent(k); } catch (e) { dk = k; }
        if (dk === name) {
          var v; try { v = decodeURIComponent(p.slice(i + 1)); } catch (e2) { v = ''; }
          v.split(',').forEach(function (it) { if (it && it.indexOf(id + ':') !== 0 && it.indexOf(':') > 0) items.push(it); });
        } else if (p) kept.push(p);
      });
      if (value !== null && value !== undefined && value !== '') items.push(id + ':' + value);
      if (items.length) kept.push(name + '=' + items.map(function (it) { return encodeURIComponent(it).replace(/%3A/gi, ':'); }).join(','));
      var url = loc.pathname + (kept.length ? '?' + kept.join('&') : '') + (loc.hash || '');
      root.history.replaceState(root.history.state, '', url);
    } catch (e) { /* file:// or sandbox: deep link writing is best effort */ }
  }
  function plainAnchorInHash() {
    try { var hsh = String(root.location.hash || ''); return hsh.length > 1 && hsh.indexOf('=') < 0; } catch (e) { return false; }
  }

  /* ------------------------------------------------------------------- icons */

  function icon(d) {
    return S('svg', { class: 'dg-ico', viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true', focusable: 'false' },
      S('path', { d: d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  }
  var ICON = {
    plus: 'M8 3.5v9M3.5 8h9',
    minus: 'M3.5 8h9',
    fit: 'M2.5 8h11M5 5.5 2.5 8 5 10.5M11 5.5 13.5 8 11 10.5',
    full: 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10',
    unfull: 'M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5',
    prev: 'M10 3.5 5.5 8l4.5 4.5',
    next: 'M6 3.5 10.5 8 6 12.5',
    play: 'M5 3.5v9l7-4.5z',
    pause: 'M5.5 3.5v9M10.5 3.5v9',
    reset: 'M3 8a5 5 0 1 0 1.6-3.7M3 2.8v2.6h2.6',
    close: 'M4 4l8 8M12 4l-8 8'
  };
  function toolBtn(label, d, cls) {
    var b = E('button', { type: 'button', class: 'dg-btn' + (cls ? ' ' + cls : ''), 'aria-label': label, title: label });
    if (d) b.appendChild(icon(d));
    return b;
  }

  /* ------------------------------------------------------------------- frame */
  /* The shared figure: toolbar, clipped viewport with pan and zoom, slots. */

  function makeFrame(spec, type, kicker, W, Ht, ariaText) {
    var st = { k: 1, k0: 1, W: W, H: Ht, user: false, full: false, lastW: -1, dragged: false };
    var minScale = clamp(num(spec.minScale) || 0.75, 0.2, 1);
    var maxFit = clamp(num(spec.maxScale) || 1, 0.5, 3);

    var fig = E('figure', { class: 'dg dg--' + type });
    if (spec.id) fig.setAttribute('data-dg-id', spec.id);

    var svg = S('svg', {
      class: 'dg-svg', role: 'img', 'aria-label': ariaText, focusable: 'false',
      viewBox: '0 0 ' + W + ' ' + Ht, width: W, height: Ht, preserveAspectRatio: 'xMinYMin meet'
    });
    var viewport = E('div', { class: 'dg-viewport', tabindex: '0', role: 'group', 'aria-label': 'Diagram canvas. Arrow keys or drag to pan. Ctrl and scroll, or the zoom buttons, to zoom.' }, svg);
    var NARROW = 600;
    var zoomHint = E('p', { class: 'dg-zoomhint', hidden: true, text: type === 'sequence' ? 'Pinch or use + to zoom. The steps as text are below the diagram.' : 'Pinch or use + to zoom.' });
    var stage = E('div', { class: 'dg-stage' }, [zoomHint, viewport]);

    var zoomOut = toolBtn('Zoom out', ICON.minus);
    var zoomPct = E('button', { type: 'button', class: 'dg-btn dg-btn--pct', 'aria-label': '100%, reset zoom', title: 'Reset zoom', text: '100%' });
    var zoomIn = toolBtn('Zoom in', ICON.plus);
    var fitBtn = toolBtn('Fit whole diagram to width', ICON.fit);
    var fullBtn = toolBtn('Toggle fullscreen', ICON.full);
    fullBtn.setAttribute('aria-pressed', 'false');
    var tools = E('div', { class: 'dg-tools', role: 'group', 'aria-label': 'Diagram view controls' }, [zoomOut, zoomPct, zoomIn, fitBtn, fullBtn]);
    var bar = E('div', { class: 'dg-bar' }, [
      E('div', { class: 'dg-heading' }, [
        E('span', { class: 'dg-kicker', text: spec.kicker || kicker }),
        E('figcaption', { class: 'dg-title', text: spec.title || kicker })
      ]),
      tools
    ]);
    fig.appendChild(bar);
    if (spec.summary) fig.appendChild(E('p', { class: 'dg-summary', text: spec.summary }));

    function apply() {
      svg.setAttribute('width', Math.max(1, Math.round(st.W * st.k)));
      svg.setAttribute('height', Math.max(1, Math.round(st.H * st.k)));
      var pctText = Math.round(st.k * 100) + '%';
      zoomPct.textContent = pctText;
      zoomPct.setAttribute('aria-label', pctText + ', reset zoom');
      var pan = viewport.scrollWidth > viewport.clientWidth + 1 || viewport.scrollHeight > viewport.clientHeight + 1;
      viewport.classList.toggle('is-pannable', pan);
    }
    function fitScale(whole) {
      var cw = viewport.clientWidth;
      if (!cw) return null;
      var k = cw / st.W;
      if (st.full) {
        var ch = viewport.clientHeight;
        if (ch) k = Math.min(k, ch / st.H);
        return clamp(k, whole ? 0.15 : Math.min(minScale, 0.5), 2.5);
      }
      return whole ? clamp(k, 0.15, maxFit) : clamp(k, minScale, maxFit);
    }
    function reset() {
      /* on a phone the first view shows the whole width; zoom is one tap away */
      var narrow = !st.full && viewport.clientWidth > 0 && viewport.clientWidth < NARROW;
      var k = fitScale(narrow);
      if (k === null) return;
      zoomHint.hidden = !(narrow && k < 0.999);
      viewport.style.maxHeight = '';
      st.k0 = st.k = k;
      st.user = false;
      apply();
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
      st.baseH = viewport.offsetHeight;
      apply();
    }
    function setScale(k, cx, cy) {
      k = clamp(k, 0.15, 4);
      var vr = viewport.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      if (cx === undefined) { cx = vr.left + viewport.clientWidth / 2; cy = vr.top + Math.min(viewport.clientHeight, root.innerHeight || 800) / 2; }
      var px = (cx - sr.left) / st.k, py = (cy - sr.top) / st.k;
      st.k = k;
      st.user = Math.abs(k - st.k0) > 0.001;
      if (!st.full) viewport.style.maxHeight = (k > st.k0 + 0.001 && st.baseH) ? st.baseH + 'px' : '';
      apply();
      var sr2 = svg.getBoundingClientRect();
      viewport.scrollLeft += (sr2.left + px * k) - cx;
      viewport.scrollTop += (sr2.top + py * k) - cy;
      apply();
    }
    function fitAll() {
      var k = fitScale(true);
      if (k === null) return;
      setScale(k);
      viewport.scrollLeft = 0; viewport.scrollTop = 0;
    }
    zoomIn.addEventListener('click', function () { setScale(st.k * 1.2); });
    zoomOut.addEventListener('click', function () { setScale(st.k / 1.2); });
    zoomPct.addEventListener('click', reset);
    fitBtn.addEventListener('click', fitAll);

    /* fullscreen: native when available, CSS fallback otherwise */
    function setFull(on) {
      st.full = !!on;
      fig.classList.toggle('dg--full', st.full);
      fullBtn.setAttribute('aria-pressed', st.full ? 'true' : 'false');
      fullBtn.textContent = '';
      fullBtn.appendChild(icon(st.full ? ICON.unfull : ICON.full));
      try { doc.documentElement.classList.toggle('dg-noscroll', st.full && !fsElement()); } catch (e) { /* ignore */ }
      root.setTimeout(reset, 30);
    }
    function fsElement() { return doc.fullscreenElement || doc.webkitFullscreenElement || null; }
    fullBtn.addEventListener('click', function () {
      try {
        if (fsElement() === fig) { (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); return; }
        if (st.full) { setFull(false); return; }
        var req = fig.requestFullscreen || fig.webkitRequestFullscreen;
        if (req && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled)) {
          var p = req.call(fig);
          if (p && p.catch) p.catch(function () { setFull(true); });
        } else setFull(true);
      } catch (e) { setFull(!st.full); }
    });
    function onFs() { var on = fsElement() === fig; if (on !== st.full) setFull(on); }
    doc.addEventListener('fullscreenchange', onFs);
    doc.addEventListener('webkitfullscreenchange', onFs);
    fig.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && st.full && !fsElement()) { setFull(false); e.stopPropagation(); }
    });

    /* zoom: ctrl/cmd + wheel (also desktop trackpad pinch). Plain wheel is left alone. */
    viewport.addEventListener('wheel', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      setScale(st.k * Math.exp(-clamp(e.deltaY, -60, 60) * 0.004), e.clientX, e.clientY);
    }, { passive: false });

    /* pan by mouse drag, pinch with two touches (one finger scrolls natively) */
    var touches = {}, pinch = null, drag = null;
    function touchList() { var a = []; for (var id in touches) if (has.call(touches, id)) a.push(touches[id]); return a; }
    viewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') {
        touches[e.pointerId] = { x: e.clientX, y: e.clientY };
        var t = touchList();
        if (t.length === 2) pinch = { d: Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1, k: st.k };
        return;
      }
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, sl: viewport.scrollLeft, sp: viewport.scrollTop, moved: false, id: e.pointerId };
    });
    viewport.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') {
        if (!touches[e.pointerId]) return;
        touches[e.pointerId] = { x: e.clientX, y: e.clientY };
        var t = touchList();
        if (pinch && t.length === 2) {
          var d = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1;
          setScale(pinch.k * d / pinch.d, (t[0].x + t[1].x) / 2, (t[0].y + t[1].y) / 2);
        }
        return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 5) return;
        drag.moved = true;
        viewport.classList.add('is-dragging');
        try { viewport.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      viewport.scrollLeft = drag.sl - dx;
      viewport.scrollTop = drag.sp - dy;
    });
    function endPointer(e) {
      if (e.pointerType === 'touch') {
        delete touches[e.pointerId];
        if (touchList().length < 2) pinch = null;
        return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      if (drag.moved) {
        st.dragged = true;
        root.setTimeout(function () { st.dragged = false; }, 0);
        viewport.classList.remove('is-dragging');
        try { viewport.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      drag = null;
    }
    viewport.addEventListener('pointerup', endPointer);
    viewport.addEventListener('pointercancel', endPointer);

    /* keep fitted on resize unless the user zoomed */
    var onWidth = [];
    function checkSize() {
      var w = fig.clientWidth;
      if (!w || Math.abs(w - st.lastW) < 1) return;
      st.lastW = w;
      for (var i = 0; i < onWidth.length; i++) { try { onWidth[i](w); } catch (e) { warn(e); } }
      if (st.user) apply(); else reset();
    }
    if (root.ResizeObserver) { try { new root.ResizeObserver(function () { checkSize(); }).observe(fig); } catch (e) { /* ignore */ } }
    else root.addEventListener('resize', checkSize);

    /* scroll a rect (diagram coordinates) into view, inside the viewport and on the page */
    function reveal(x, y, w, hh, page) {
      try {
        var pad = 24, vr = viewport.getBoundingClientRect(), sr = svg.getBoundingClientRect();
        var l = sr.left + x * st.k, t = sr.top + y * st.k, r = l + w * st.k, b = t + hh * st.k;
        var vw = viewport.clientWidth, vh = viewport.clientHeight;
        if (l < vr.left + pad) viewport.scrollLeft -= (vr.left + pad - l);
        else if (r > vr.left + vw - pad) viewport.scrollLeft += Math.min(r - (vr.left + vw - pad), l - vr.left - pad);
        if (viewport.scrollHeight > vh + 1) {
          if (t < vr.top + pad) viewport.scrollTop -= (vr.top + pad - t);
          else if (b > vr.top + vh - pad) viewport.scrollTop += Math.min(b - (vr.top + vh - pad), t - vr.top - pad);
        }
        if (page && !st.full) {
          sr = svg.getBoundingClientRect();
          t = sr.top + y * st.k; b = t + hh * st.k;
          var topSafe = 150, botSafe = (root.innerHeight || 800) - 40, dy = 0;
          if (t < topSafe) dy = t - topSafe; else if (b > botSafe) dy = Math.min(b - botSafe, t - topSafe);
          if (Math.abs(dy) > 1) {
            if (reducedMotion()) root.scrollBy(0, dy);
            else root.scrollBy({ top: dy, left: 0, behavior: 'smooth' });
          }
        }
      } catch (e) { /* ignore */ }
    }

    return {
      fig: fig, svg: svg, viewport: viewport, stage: stage, bar: bar, st: st,
      reset: reset, fitAll: fitAll, setScale: setScale, reveal: reveal, checkSize: checkSize,
      onWidth: function (fn) { onWidth.push(fn); },
      mount: function (host) {
        host.textContent = '';
        host.appendChild(fig);
        host.classList.add('dg-host');
        checkSize();
        if (st.lastW < 0) root.setTimeout(checkSize, 60);
      },
      view: function () {
        return {
          zoomIn: function () { setScale(st.k * 1.2); }, zoomOut: function () { setScale(st.k / 1.2); },
          reset: reset, fit: fitAll, scale: function () { return st.k; }
        };
      }
    };
  }

  function resolve(container) {
    if (typeof container === 'string') { try { container = doc.querySelector(container); } catch (e) { container = null; } }
    return container && container.nodeType === 1 ? container : null;
  }
  var NOOP = function () {};
  function noopController() {
    return {
      el: null, ok: false, goTo: NOOP, next: NOOP, prev: NOOP, play: NOOP, pause: NOOP, reset: NOOP,
      select: NOOP, clear: NOOP, show: NOOP, fit: NOOP, zoomIn: NOOP, zoomOut: NOOP, resetView: NOOP,
      step: function () { return 0; }, selected: function () { return null; }, current: function () { return null; }
    };
  }
  function guard(name, container, spec, build) {
    var host = resolve(container);
    if (!host) { warn(name + ': container not found', container); return noopController(); }
    if (!spec || typeof spec !== 'object') { warn(name + ': spec must be an object'); return noopController(); }
    try { return build(host) || noopController(); }
    catch (e) { warn(name + ': could not render "' + (spec.title || spec.id || '') + '"', e); return noopController(); }
  }

  /* ---------------------------------------------------------------- geometry */

  function roundedPath(pts, rad) {
    if (!pts.length) return '';
    var d = 'M' + r1(pts[0].x) + ' ' + r1(pts[0].y);
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i];
      if (i === pts.length - 1) { d += 'L' + r1(p.x) + ' ' + r1(p.y); break; }
      var a = pts[i - 1], b = pts[i + 1];
      var l1 = Math.hypot(p.x - a.x, p.y - a.y), l2 = Math.hypot(b.x - p.x, b.y - p.y);
      var rr = Math.min(rad, l1 / 2, l2 / 2);
      if (rr < 1 || !l1 || !l2) { d += 'L' + r1(p.x) + ' ' + r1(p.y); continue; }
      var x1 = p.x - (p.x - a.x) / l1 * rr, y1 = p.y - (p.y - a.y) / l1 * rr;
      var x2 = p.x + (b.x - p.x) / l2 * rr, y2 = p.y + (b.y - p.y) / l2 * rr;
      d += 'L' + r1(x1) + ' ' + r1(y1) + 'Q' + r1(p.x) + ' ' + r1(p.y) + ' ' + r1(x2) + ' ' + r1(y2);
    }
    return d;
  }
  function simplify(pts) {
    var out = [];
    pts.forEach(function (p) {
      var q = out[out.length - 1];
      if (q && Math.abs(q.x - p.x) < 0.5 && Math.abs(q.y - p.y) < 0.5) return;
      out.push({ x: p.x, y: p.y });
    });
    for (var i = out.length - 2; i > 0; i--) {
      var a = out[i - 1], b = out[i], c = out[i + 1];
      if ((Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5) || (Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5)) out.splice(i, 1);
    }
    return out;
  }
  /* top and right faces of a UML node (3D box) */
  function facePath(x, y, w, hh, d) {
    return 'M' + r1(x) + ' ' + r1(y) + 'l' + d + ' ' + (-d) + 'h' + r1(w) + 'l' + (-d) + ' ' + d + 'Z' +
      'M' + r1(x + w) + ' ' + r1(y) + 'l' + d + ' ' + (-d) + 'v' + r1(hh) + 'l' + (-d) + ' ' + d + 'Z';
  }
  /* marker shapes drawn at tip, pointing along unit vector (ux,uy). Returns {el, trim}. */
  function marker(kind, tip, ux, uy) {
    var px = -uy, py = ux;
    function P(back, side) { return r1(tip.x - ux * back + px * side) + ',' + r1(tip.y - uy * back + py * side); }
    if (kind === 'open') return { el: S('polyline', { class: 'dg-mk dg-mk--open', points: P(9, 4.5) + ' ' + P(0, 0) + ' ' + P(9, -4.5) }), trim: 0 };
    if (kind === 'fill') return { el: S('polygon', { class: 'dg-mk dg-mk--fill', points: P(0, 0) + ' ' + P(9.5, 4) + ' ' + P(9.5, -4) }), trim: 6 };
    if (kind === 'tri') return { el: S('polygon', { class: 'dg-mk dg-mk--hollow', points: P(0, 0) + ' ' + P(12, 6.5) + ' ' + P(12, -6.5) }), trim: 12 };
    if (kind === 'diaF' || kind === 'diaH') {
      return { el: S('polygon', { class: 'dg-mk ' + (kind === 'diaF' ? 'dg-mk--fill' : 'dg-mk--hollow'), points: P(0, 0) + ' ' + P(7.5, 4.5) + ' ' + P(15, 0) + ' ' + P(7.5, -4.5) }), trim: 15 };
    }
    if (kind === 'dot') return { el: S('circle', { class: 'dg-mk dg-mk--fill', cx: r1(tip.x - ux * 3), cy: r1(tip.y - uy * 3), r: 3 }), trim: 0 };
    return null;
  }

  /* --------------------------------------------------------------- SEQUENCE */

  function sequence(container, spec) {
    return guard('sequence', container, spec, function (host) {
      var parts = [], pIndex = {}, groups = {};
      arr(spec.groups).forEach(function (g) { if (g && g.id !== undefined) groups[g.id] = g; });
      arr(spec.participants).forEach(function (p) {
        if (!p || p.id === undefined || p.id === null) { warn('sequence: participant without id skipped'); return; }
        if (has.call(pIndex, p.id)) { warn('sequence: duplicate participant ' + p.id); return; }
        pIndex[p.id] = parts.length; parts.push(p);
      });
      if (!parts.length) throw new Error('no participants');
      var n = parts.length;
      var hasGroups = parts.some(function (p) { return p.group !== undefined && groups[p.group]; });
      var colW = num(spec.colWidth) || clamp(Math.floor(1184 / n), 124, 200);
      var headW = Math.min(colW - 14, 176);
      var padX = 18;
      var pColor = parts.map(function (p) { return cssColor(p.color || (groups[p.group] && groups[p.group].color), 'blue'); });
      var headLines = parts.map(function (p) { return wrap(p.label || p.id, headW - 16, 12.5, 'sansb', 2); });
      var subLines = parts.map(function (p) { return p.sub ? [clip(p.sub, headW - 12, 9.5, 'mono')] : []; });
      var headH = 0;
      parts.forEach(function (p, i) { headH = Math.max(headH, 18 + headLines[i].length * 15 + subLines[i].length * 13); });
      headH = Math.max(headH, parts.some(function (p) { return p.kind === 'store'; }) ? 46 : 40);
      var X = parts.map(function (p, i) { return padX + colW / 2 + i * colW; });

      /* does the last column need room for a self call label? */
      var selfOnLast = false;
      (function scan(steps) {
        arr(steps).forEach(function (s) {
          if (!s) return;
          if (s.frame) scan(s.frame.steps);
          else if (s.from !== undefined && s.from === s.to && pIndex[s.from] === n - 1) selfOnLast = true;
        });
      })(spec.steps);
      var W = padX * 2 + n * colW + (selfOnLast ? Math.round(colW / 2) : 0);

      var bandH = hasGroups ? 30 : 8;
      var headY = 10 + bandH;
      var lifeTop = headY + headH;
      var y = lifeTop + 12;
      var msgs = [], items = [], frameStack = [];

      function ext(b, l, r) { if (b) { b.l = Math.min(b.l, l); b.r = Math.max(b.r, r); } }
      function walk(steps, depth, bounds) {
        arr(steps).forEach(function (s) {
          if (!s || typeof s !== 'object') return;
          if (s.divider !== undefined && s.divider !== null) {
            y += 16;
            items.push({ t: 'divider', y: y, text: String(s.divider), at: msgs.length });
            y += 14;
            return;
          }
          if (s['else'] !== undefined && frameStack.length) {
            y += 8;
            frameStack[frameStack.length - 1].elses.push({ y: y, label: String(s['else'] || 'else'), at: msgs.length });
            y += 20;
            return;
          }
          if (s.frame && typeof s.frame === 'object') {
            y += 12;
            var f = { t: 'frame', kind: String(s.frame.kind || 'opt'), label: s.frame.label ? String(s.frame.label) : '', top: y, depth: depth, first: msgs.length + 1, elses: [] };
            var at = items.length, fb = { l: Infinity, r: -Infinity };
            y += 24;
            frameStack.push(f);
            walk(s.frame.steps, depth + 1, fb);
            frameStack.pop();
            y += 6;
            f.bottom = y;
            y += 8;
            if (fb.l === Infinity) { fb.l = X[0] - 30; fb.r = X[n - 1] + 30; }
            f.l = Math.max(4, fb.l - 12);
            f.r = Math.min(W - 4, fb.r + 12);
            var tagW = tw(f.kind, 10, 'mono') + 20;
            var need = tagW + (f.label ? tw('[' + f.label + ']', 10.5, 'mono') + 22 : 8);
            if (f.r - f.l < need) f.r = Math.min(W - 4, f.l + need);
            if (f.r - f.l < need) f.l = Math.max(4, f.r - need);
            f.tagW = tagW;
            f.guard = f.label ? clip('[' + f.label + ']', f.r - f.l - tagW - 16, 10.5, 'mono') : '';
            items.splice(at, 0, f);
            ext(bounds, f.l, f.r);
            return;
          }
          if (s.note && typeof s.note === 'object' && s.from === undefined) {
            var ids = arr(s.note.over).filter(function (id) { return has.call(pIndex, id); });
            if (!ids.length) ids = [parts[0].id, parts[n - 1].id];
            var xs = ids.map(function (id) { return X[pIndex[id]]; });
            var xl = Math.min.apply(null, xs), xr = Math.max.apply(null, xs);
            var text = String(s.note.text || ''), nw, nl;
            if (xl === xr) {
              nw = clamp(tw(text, 11.5, 'sans') + 26, 100, Math.max(colW * 1.6, 200));
              nl = xl - nw / 2;
            } else { nl = xl - 46; nw = xr - xl + 92; }
            nl = clamp(nl, 6, Math.max(6, W - 6 - nw));
            nw = Math.min(nw, W - 12);
            var nlines = wrap(text, nw - 24, 11.5, 'sans');
            var nh = nlines.length * 15 + 13;
            y += 8;
            items.push({ t: 'note', x: nl, y: y, w: nw, h: nh, lines: nlines, at: msgs.length });
            y += nh + 6;
            ext(bounds, nl - 2, nl + nw + 2);
            return;
          }
          if (s.from !== undefined) {
            var a = pIndex[s.from], b = pIndex[s.to === undefined ? s.from : s.to];
            if (a === undefined || b === undefined) { warn('sequence: step skipped, unknown participant', s.from, s.to); return; }
            var kind = a === b ? 'self' : (s.kind === 'async' || s.kind === 'reply' ? s.kind : 'sync');
            var mono = !!s.event, fs = mono ? 11 : 12, fk = mono ? 'mono' : 'sans';
            var m = { t: 'msg', n: msgs.length + 1, a: a, b: b, kind: kind, s: s, mono: mono, fs: fs, frames: frameStack.map(function (f) { return f.kind + (f.label ? ' [' + f.label + ']' : ''); }) };
            if (kind === 'self') {
              m.lines = wrap(s.label || '', Math.max(70, Math.min(colW * 2 - 76, W - X[a] - 60)), fs, fk);
              m.bh = Math.max(26, m.lines.length * 14 + 6);
              y += 12;
              m.y = y;
              y += m.bh + 10;
              ext(bounds, X[a] - 26, X[a] + 58 + maxW(m.lines, fs, fk));
            } else {
              m.lines = wrap(s.label || '', Math.max(70, Math.abs(X[b] - X[a]) - 12), fs, fk);
              y += 12 + m.lines.length * 14;
              m.y = y;
              y += 14;
              ext(bounds, Math.min(X[a], X[b]) - 26, Math.max(X[a], X[b]) + 26);
            }
            msgs.push(m); items.push(m);
            return;
          }
          warn('sequence: unrecognised step skipped', s);
        });
      }
      walk(spec.steps, 0, null);

      var lifeBottom = y + 8;
      var bottomHeads = spec.bottomHeads === true || (spec.bottomHeads !== false && lifeBottom - lifeTop > 360);
      var Ht = lifeBottom + (bottomHeads ? headH : 0) + (hasGroups ? 22 : 12);

      /* activation bars */
      var acts = [], open = parts.map(function () { return []; });
      function closeAct(p, y2) { var o = open[p].pop(); if (o) acts.push({ p: p, y1: o.y1, y2: Math.max(y2, o.y1 + 14), lvl: open[p].length }); }
      msgs.forEach(function (m) {
        var stA = open[m.a], stB = open[m.b];
        if (stA.length) stA[stA.length - 1].last = m.y;
        if (m.kind === 'self') return;
        if (m.kind === 'sync') {
          if (stB.length && m.y - stB[stB.length - 1].last > 96) closeAct(m.b, stB[stB.length - 1].last + 8);
          open[m.b].push({ y1: m.y, last: m.y });
        } else if (m.kind === 'reply') {
          if (stA.length) closeAct(m.a, m.y);
        } else if (m.kind === 'async') {
          acts.push({ p: m.b, y1: m.y, y2: m.y + 16, lvl: stB.length });
        }
      });
      open.forEach(function (stk, p) { while (stk.length) closeAct(p, stk[stk.length - 1].last + 10); });
      function barOff(p, yy) {
        var o = 0;
        for (var i = 0; i < acts.length; i++) {
          var a = acts[i];
          if (a.p === p && yy >= a.y1 - 0.5 && yy <= a.y2 + 0.5) o = Math.max(o, 5 + a.lvl * 4);
        }
        return o;
      }

      /* ---- draw */
      var partNames = parts.map(function (p) { return p.label || p.id; });
      var aria = 'Sequence diagram: ' + (spec.title || 'untitled') + '. ' + (spec.summary ? spec.summary + ' ' : '') +
        n + ' participants, ' + msgs.length + ' steps. A full text list of the steps follows the diagram.';
      var fr = makeFrame(spec, 'sequence', 'Sequence', W, Ht, aria);
      var svg = fr.svg;
      var gBack = S('g', { class: 'dg-layer-back' }), gLife = S('g'), gFrames = S('g'), gActs = S('g'), gMsgs = S('g'), gHeads = S('g');
      add(svg, [gBack, gLife, gFrames, gActs, gMsgs, gHeads]);

      /* group bands: the trust boundary */
      if (hasGroups) {
        var i0 = 0;
        while (i0 < n) {
          var gid = parts[i0].group, i1 = i0;
          while (i1 + 1 < n && parts[i1 + 1].group === gid) i1++;
          var g = groups[gid];
          if (g) {
            var gl = X[i0] - colW / 2 + 4, gr = X[i1] + colW / 2 - 4 + (i1 === n - 1 && selfOnLast ? Math.round(colW / 2) : 0);
            var gg = S('g', { class: 'dg-seq-group', style: '--c:' + cssColor(g.color, 'muted') });
            gg.appendChild(S('rect', { class: 'dg-seq-group-box', x: r1(gl), y: 8, width: r1(gr - gl), height: r1(Ht - 16), rx: 12 }));
            gg.appendChild(S('text', { class: 'dg-seq-group-label dg-f-mono', x: r1(gl + 12), y: 27, 'font-size': 10, text: clip(String(g.label || gid).toUpperCase(), gr - gl - 24, 10.9, 'mono') }));
            gBack.appendChild(gg);
          }
          i0 = i1 + 1;
        }
      }

      var headEls = [];
      function drawHead(i, top) {
        var p = parts[i], x = X[i], l = x - headW / 2, kind = p.kind || 'service';
        var g = S('g', { class: 'dg-head dg-head--' + kind, style: '--c:' + pColor[i] });
        if (kind === 'store') {
          var e = 5, rx = headW / 2, b = top + headH;
          g.appendChild(S('path', { class: 'dg-head-shape', d: 'M' + r1(l) + ' ' + r1(top + e) + 'A' + rx + ' ' + e + ' 0 0 1 ' + r1(l + headW) + ' ' + r1(top + e) + 'V' + r1(b - e) + 'A' + rx + ' ' + e + ' 0 0 1 ' + r1(l) + ' ' + r1(b - e) + 'Z' }));
          g.appendChild(S('path', { class: 'dg-head-line', d: 'M' + r1(l) + ' ' + r1(top + e) + 'A' + rx + ' ' + e + ' 0 0 0 ' + r1(l + headW) + ' ' + r1(top + e) }));
        } else {
          g.appendChild(S('rect', { class: 'dg-head-shape', x: r1(l), y: r1(top), width: headW, height: headH, rx: kind === 'actor' ? headH / 2 : 8 }));
        }
        if (kind === 'actor') {
          g.appendChild(S('circle', { class: 'dg-head-badge', cx: r1(x), cy: r1(top), r: 9 }));
          g.appendChild(S('path', { class: 'dg-head-glyph', d: 'M' + r1(x - 4.5) + ' ' + r1(top + 5) + 'c0-2.6 2-4 4.5-4s4.5 1.4 4.5 4M' + r1(x + 2.6) + ' ' + r1(top - 3) + 'a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 0 1 5.2 0z' }));
        }
        var block = headLines[i].length * 15 + subLines[i].length * 13;
        var ty = top + (headH - block) / 2 + 11 + (kind === 'store' ? 3 : 0) + (kind === 'actor' ? 2 : 0);
        g.appendChild(textBlock(headLines[i], x, ty, 15, { class: 'dg-head-label dg-f-sans', 'text-anchor': 'middle', 'font-size': 12.5 }));
        if (subLines[i].length) g.appendChild(S('text', { class: 'dg-head-sub dg-f-mono', x: r1(x), y: r1(ty + headLines[i].length * 15 - 2), 'text-anchor': 'middle', 'font-size': 9.5, text: subLines[i][0] }));
        gHeads.appendChild(g);
        return g;
      }
      parts.forEach(function (p, i) {
        gLife.appendChild(S('line', { class: 'dg-lifeline', x1: r1(X[i]), x2: r1(X[i]), y1: r1(lifeTop), y2: r1(lifeBottom), style: '--c:' + pColor[i] }));
        headEls[i] = [drawHead(i, headY)];
        if (bottomHeads) headEls[i].push(drawHead(i, lifeBottom));
      });
      acts.forEach(function (a) {
        gActs.appendChild(S('rect', { class: 'dg-act', x: r1(X[a.p] - 5 + a.lvl * 4), y: r1(a.y1), width: 10, height: r1(a.y2 - a.y1), rx: 2, style: '--c:' + pColor[a.p] }));
      });

      var stepEls = [], extraEls = [];
      items.forEach(function (it) {
        var g, t, wdt;
        if (it.t === 'divider') {
          g = S('g', { class: 'dg-seq-extra dg-divider' });
          wdt = tw(it.text.toUpperCase(), 10, 'mono') + it.text.length * 1 + 24;
          g.appendChild(S('line', { class: 'dg-divider-line', x1: 10, x2: W - 10, y1: r1(it.y), y2: r1(it.y) }));
          g.appendChild(S('rect', { class: 'dg-plate dg-divider-plate', x: r1(W / 2 - wdt / 2), y: r1(it.y - 10), width: r1(wdt), height: 20, rx: 10 }));
          g.appendChild(S('text', { class: 'dg-divider-text dg-f-mono', x: r1(W / 2), y: r1(it.y + 3.5), 'text-anchor': 'middle', 'font-size': 10, text: it.text.toUpperCase() }));
          gMsgs.appendChild(g); extraEls.push({ el: g, at: it.at });
        } else if (it.t === 'note') {
          g = S('g', { class: 'dg-seq-extra dg-note' });
          var c = 9;
          g.appendChild(S('path', { class: 'dg-note-shape', d: 'M' + r1(it.x) + ' ' + r1(it.y) + 'H' + r1(it.x + it.w - c) + 'L' + r1(it.x + it.w) + ' ' + r1(it.y + c) + 'V' + r1(it.y + it.h) + 'H' + r1(it.x) + 'Z' }));
          g.appendChild(S('path', { class: 'dg-note-fold', d: 'M' + r1(it.x + it.w - c) + ' ' + r1(it.y) + 'V' + r1(it.y + c) + 'H' + r1(it.x + it.w) }));
          g.appendChild(textBlock(it.lines, it.x + 12, it.y + 17, 15, { class: 'dg-note-text dg-f-sans', 'font-size': 11.5 }));
          gMsgs.appendChild(g); extraEls.push({ el: g, at: it.at });
        } else if (it.t === 'frame') {
          g = S('g', { class: 'dg-seq-extra dg-frame' });
          g.appendChild(S('rect', { class: 'dg-frame-box', x: r1(it.l), y: r1(it.top), width: r1(it.r - it.l), height: r1(it.bottom - it.top), rx: 6 }));
          g.appendChild(S('path', { class: 'dg-frame-tag', d: 'M' + r1(it.l) + ' ' + r1(it.top + 18) + 'V' + r1(it.top + 6) + 'Q' + r1(it.l) + ' ' + r1(it.top) + ' ' + r1(it.l + 6) + ' ' + r1(it.top) + 'H' + r1(it.l + it.tagW) + 'V' + r1(it.top + 12) + 'L' + r1(it.l + it.tagW - 6) + ' ' + r1(it.top + 18) + 'Z' }));
          g.appendChild(S('text', { class: 'dg-frame-kind dg-f-mono', x: r1(it.l + 8), y: r1(it.top + 13), 'font-size': 10, text: it.kind }));
          if (it.guard) g.appendChild(S('text', { class: 'dg-frame-guard dg-f-mono', x: r1(it.l + it.tagW + 8), y: r1(it.top + 13.5), 'font-size': 10.5, text: it.guard }));
          it.elses.forEach(function (el) {
            g.appendChild(S('line', { class: 'dg-frame-else', x1: r1(it.l), x2: r1(it.r), y1: r1(el.y), y2: r1(el.y) }));
            g.appendChild(S('text', { class: 'dg-frame-guard dg-f-mono', x: r1(it.l + 8), y: r1(el.y + 14), 'font-size': 10.5, text: clip('[' + el.label + ']', it.r - it.l - 16, 10.5, 'mono') }));
          });
          gFrames.appendChild(g); extraEls.push({ el: g, at: it.first });
        } else if (it.t === 'msg') {
          var a = it.a, b = it.b, x = X[a], lh = 14;
          g = S('g', { class: 'dg-msg dg-msg--' + it.kind + (it.mono ? ' dg-msg--event' : ''), 'data-step': it.n, style: '--c:' + pColor[a] });
          var fam = it.mono ? 'dg-f-mono' : 'dg-f-sans', lw = maxW(it.lines, it.fs, it.mono ? 'mono' : 'sans');
          if (it.kind === 'self') {
            var x0 = x + barOff(a, it.y), xo = x + 34, y2 = it.y + it.bh;
            g.appendChild(S('rect', { class: 'dg-hit', x: r1(x - 8), y: r1(it.y - 8), width: r1(lw + 66), height: r1(it.bh + 16) }));
            g.appendChild(S('path', { class: 'dg-msg-line', d: roundedPath([{ x: x0, y: it.y }, { x: xo, y: it.y }, { x: xo, y: y2 }, { x: x0 + 1, y: y2 }], 8) }));
            g.appendChild(add(S('g', { class: 'dg-msg-head' }), marker('fill', { x: x0, y: y2 }, -1, 0).el));
            var ly = it.y + (it.bh - it.lines.length * lh) / 2 + 10.5;
            g.appendChild(S('rect', { class: 'dg-plate', x: r1(xo + 12), y: r1(ly - 12), width: r1(lw + 8), height: r1(it.lines.length * lh + 4), rx: 3 }));
            g.appendChild(textBlock(it.lines, xo + 16, ly, lh, { class: 'dg-msg-label ' + fam, 'font-size': it.fs }));
            g.appendChild(S('circle', { class: 'dg-badge', cx: r1(xo), cy: r1(it.y + it.bh / 2), r: 8 }));
            g.appendChild(S('text', { class: 'dg-badge-text dg-f-mono', x: r1(xo), y: r1(it.y + it.bh / 2 + 3.2), 'text-anchor': 'middle', 'font-size': 9, text: it.n }));
            it.box = { x: x - 10, y: it.y - 12, w: lw + 70, h: it.bh + 24 };
          } else {
            var dir = X[b] > x ? 1 : -1;
            var xa = x + dir * barOff(a, it.y), xb = X[b] - dir * barOff(b, it.y), mid = (x + X[b]) / 2;
            var mk = marker(it.kind === 'sync' ? 'fill' : 'open', { x: xb, y: it.y }, dir, 0);
            var top = it.y - 11 - it.lines.length * lh;
            g.appendChild(S('rect', { class: 'dg-hit', x: r1(Math.min(x, X[b])), y: r1(top), width: r1(Math.abs(X[b] - x)), height: r1(it.y - top + 10) }));
            g.appendChild(S('rect', { class: 'dg-plate', x: r1(mid - lw / 2 - 5), y: r1(top + 1), width: r1(lw + 10), height: r1(it.lines.length * lh + 3), rx: 3 }));
            g.appendChild(S('line', { class: 'dg-msg-line', x1: r1(xa), y1: r1(it.y), x2: r1(xb - dir * mk.trim), y2: r1(it.y) }));
            g.appendChild(add(S('g', { class: 'dg-msg-head' }), mk.el));
            g.appendChild(textBlock(it.lines, mid, it.y - 10 - (it.lines.length - 1) * lh, lh, { class: 'dg-msg-label ' + fam, 'text-anchor': 'middle', 'font-size': it.fs }));
            g.appendChild(S('circle', { class: 'dg-badge', cx: r1(xa + dir * 17), cy: r1(it.y), r: 8 }));
            g.appendChild(S('text', { class: 'dg-badge-text dg-f-mono', x: r1(xa + dir * 17), y: r1(it.y + 3.2), 'text-anchor': 'middle', 'font-size': 9, text: it.n }));
            it.box = { x: Math.min(x, X[b]) - 10, y: top - 6, w: Math.abs(X[b] - x) + 20, h: it.y - top + 22 };
          }
          gMsgs.appendChild(g);
          stepEls[it.n] = g;
        }
      });

      /* ---- player and step list */
      var N = msgs.length, cur = 0, timer = null;
      var interval = clamp(num(spec.interval) || 1800, 400, 20000);
      var bReset = toolBtn('Show all steps', ICON.reset);
      var bPrev = toolBtn('Previous step', ICON.prev);
      var bPlay = toolBtn('Play steps', ICON.play, 'dg-btn--play');
      var bNext = toolBtn('Next step', ICON.next);
      bPlay.setAttribute('aria-pressed', 'false');
      var now = E('div', { class: 'dg-now', 'aria-live': 'polite' });
      var player = E('div', { class: 'dg-player' }, [
        E('div', { class: 'dg-player-btns', role: 'group', 'aria-label': 'Step player. Arrow keys move between steps.' }, [bReset, bPrev, bPlay, bNext]),
        now
      ]);
      function routeText(m) { return m.a === m.b ? partNames[m.a] + ' (self)' : partNames[m.a] + ' → ' + partNames[m.b]; }

      var list = E('ol', { class: 'dg-steps', 'aria-label': 'Steps of ' + (spec.title || 'the sequence') });
      var stepBtns = [];
      items.forEach(function (it) {
        if (it.t === 'divider') { list.appendChild(E('li', { class: 'dg-steps-divider', text: it.text })); return; }
        if (it.t === 'note') { list.appendChild(E('li', { class: 'dg-steps-note', text: it.lines.join(' ') })); return; }
        if (it.t !== 'msg') return;
        var s = it.s;
        var btn = E('button', { type: 'button', class: 'dg-step', style: '--c:' + pColor[it.a] }, [
          E('span', { class: 'dg-step-n', text: it.n }),
          E('span', { class: 'dg-step-body' }, [
            E('span', { class: 'dg-step-route', text: routeText(it) + (it.kind === 'reply' ? ' (reply)' : it.kind === 'async' ? ' (async)' : '') + (it.frames.length ? ' · ' + it.frames[it.frames.length - 1] : '') }),
            E('span', { class: 'dg-step-label' + (it.mono ? ' dg-step-label--event' : ''), text: s.label || '' }),
            s.note ? E('span', { class: 'dg-step-note', text: s.note }) : null
          ])
        ]);
        (function (k) { btn.addEventListener('click', function () { pause(); goTo(k, { user: true, reveal: true }); }); })(it.n);
        stepBtns[it.n] = btn;
        list.appendChild(E('li', { class: 'dg-steps-item' }, [btn, adrChips(s.adr, spec, true)]));
      });
      var showList = spec.stepList !== 'none' && spec.stepList !== false;
      var sideList = spec.stepList === 'side';
      /* The diagram and the step caption carry the flow; the full list is there on request. */
      var listWrap = sideList ? E('div', { class: 'dg-steps-wrap' }, list)
        : E('details', { class: 'dg-steps-wrap dg-steps-details' }, [
            E('summary', { class: 'dg-steps-summary', text: 'Steps as text (' + N + ')' }),
            list
          ]);
      var main = E('div', { class: 'dg-main' }, [fr.stage, showList ? listWrap : null]);
      fr.fig.appendChild(player);
      fr.fig.appendChild(main);
      fr.fig.appendChild(E('div', { class: 'dg-foot' }, [
        E('span', { class: 'dg-legend' }, [legendItem('sync', 'call'), legendItem('async', 'async / event'), legendItem('reply', 'reply')]),
        E('span', { class: 'dg-hint', text: 'Drag to pan. Ctrl + scroll to zoom.' })
      ]));
      var sr = E('div', { class: 'dg-sr' }, [
        E('p', { text: 'Participants: ' + parts.map(function (p, i) { return partNames[i] + (p.sub ? ' (' + p.sub + ')' : '') + (groups[p.group] ? ' [' + groups[p.group].label + ']' : ''); }).join('; ') + '.' })
      ]);
      if (!showList) {
        sr.appendChild(E('ol', null, msgs.map(function (m) { return E('li', { text: routeText(m) + ': ' + (m.s.label || '') + (m.s.note ? '. ' + m.s.note : '') }); })));
      }
      fr.fig.appendChild(sr);

      function legendItem(kind, label) {
        var s = S('svg', { class: 'dg-legend-svg', viewBox: '0 0 40 12', width: 40, height: 12, 'aria-hidden': 'true', focusable: 'false' });
        var mk = marker(kind === 'sync' ? 'fill' : 'open', { x: 38, y: 6 }, 1, 0);
        s.appendChild(S('line', { class: 'dg-msg-line', x1: 2, y1: 6, x2: 38 - mk.trim, y2: 6, 'stroke-dasharray': kind === 'reply' ? '5 4' : null }));
        s.appendChild(add(S('g', { class: 'dg-msg-head dg-msg--' + kind }), mk.el));
        return E('span', { class: 'dg-legend-item dg-msg--' + kind }, [s, label]);
      }

      function renderNow() {
        now.textContent = '';
        if (!cur) {
          add(now, [E('span', { class: 'dg-now-count', text: N + ' steps' }), E('span', { class: 'dg-now-text dg-now-text--idle', text: 'Showing the whole flow. Press Next, or click a message, to walk through it.' })]);
          return;
        }
        var m = msgs[cur - 1];
        now.style.setProperty('--c', pColor[m.a]);
        add(now, [
          E('span', { class: 'dg-now-count', text: cur + ' / ' + N }),
          E('span', { class: 'dg-now-body' }, [
            E('span', { class: 'dg-now-route', text: routeText(m) }),
            E('span', { class: 'dg-now-text' + (m.mono ? ' dg-now-text--event' : ''), text: m.s.label || '' }),
            m.s.note ? E('span', { class: 'dg-now-note', text: m.s.note }) : null,
            adrChips(m.s.adr, spec, true)
          ])
        ]);
      }
      function goTo(k, o) {
        o = o || {};
        k = clamp(Math.round(num(k)), 0, N);
        cur = k;
        fr.fig.classList.toggle('is-stepping', k > 0);
        var i;
        for (i = 1; i <= N; i++) {
          var el = stepEls[i];
          if (el) { el.classList.toggle('is-current', i === k); el.classList.toggle('is-future', k > 0 && i > k); }
          var b = stepBtns[i];
          if (b) {
            b.classList.toggle('is-current', i === k); b.classList.toggle('is-future', k > 0 && i > k);
            if (i === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
          }
        }
        extraEls.forEach(function (x) { x.el.classList.toggle('is-future', k > 0 && x.at > k); });
        headEls.forEach(function (els, pi) {
          var on = k > 0 && (msgs[k - 1].a === pi || msgs[k - 1].b === pi);
          els.forEach(function (e2) { e2.classList.toggle('is-active', on); });
        });
        bPrev.disabled = k <= 0; bNext.disabled = k >= N; bReset.disabled = k === 0;
        renderNow();
        if (o.user && spec.syncUrl !== false) writeParam('step', spec.id, k || null);
        if (k > 0 && o.reveal) {
          var bx = msgs[k - 1].box;
          if (bx) fr.reveal(bx.x, bx.y, bx.w, bx.h, o.page !== false);
          var sb = stepBtns[k];
          if (sb && fr.fig.classList.contains('dg--side')) {
            var lw2 = list, top2 = sb.offsetTop - lw2.offsetTop;
            if (top2 < lw2.scrollTop + 8 || top2 + sb.offsetHeight > lw2.scrollTop + lw2.clientHeight - 8) lw2.scrollTop = Math.max(0, top2 - 60);
          }
        }
        if (typeof spec.onStep === 'function') { try { spec.onStep(k, k ? msgs[k - 1].s : null); } catch (e) { warn(e); } }
      }
      function pause() {
        if (timer) { root.clearInterval(timer); timer = null; }
        bPlay.setAttribute('aria-pressed', 'false'); bPlay.setAttribute('aria-label', 'Play steps'); bPlay.title = 'Play steps';
        bPlay.textContent = ''; bPlay.appendChild(icon(ICON.play));
      }
      function play() {
        if (timer || !N) return;
        if (cur >= N) goTo(0);
        bPlay.setAttribute('aria-pressed', 'true'); bPlay.setAttribute('aria-label', 'Pause'); bPlay.title = 'Pause';
        bPlay.textContent = ''; bPlay.appendChild(icon(ICON.pause));
        goTo(cur + 1, { user: true, reveal: true });
        timer = root.setInterval(function () {
          if (cur >= N || !doc.body.contains(fr.fig)) { pause(); return; }
          goTo(cur + 1, { user: true, reveal: true });
        }, interval);
      }
      bReset.addEventListener('click', function () { pause(); goTo(0, { user: true }); });
      bPrev.addEventListener('click', function () { pause(); goTo(cur - 1, { user: true, reveal: true }); });
      bNext.addEventListener('click', function () { pause(); goTo(cur + 1, { user: true, reveal: true }); });
      bPlay.addEventListener('click', function () { if (timer) pause(); else play(); });
      function onKey(e) {
        var k = e.key, inList = list.contains(e.target), to = null;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (k === 'ArrowRight' || k === 'ArrowDown') to = cur + 1;
        else if (k === 'ArrowLeft' || k === 'ArrowUp') to = cur - 1;
        else if (k === 'Home') to = inList ? 1 : 0;
        else if (k === 'End') to = N;
        if (to === null) return;
        e.preventDefault();
        pause();
        goTo(to, { user: true, reveal: true, page: !inList });
        if (inList && stepBtns[cur]) { try { stepBtns[cur].focus(); } catch (err) { /* ignore */ } }
      }
      player.addEventListener('keydown', onKey);
      list.addEventListener('keydown', onKey);
      gMsgs.addEventListener('click', function (e) {
        if (fr.st.dragged) return;
        var t = e.target;
        while (t && t !== gMsgs && !(t.getAttribute && t.getAttribute('data-step'))) t = t.parentNode;
        if (t && t !== gMsgs) { pause(); goTo(num(t.getAttribute('data-step')), { user: true }); }
      });

      /* list beside the diagram when there is room */
      fr.onWidth(function (w) {
        var side = showList && sideList && w - 352 >= Math.min(W, 1400) * 0.86;
        fr.fig.classList.toggle('dg--side', !!side);
        fr.fig.classList.toggle('dg--narrow', w < 620);
      });

      goTo(0);
      fr.mount(host);
      var link = readParam('step', spec.id);
      if (link && (link.explicit || !spec.id || spec.deepLink === 'loose')) {
        goTo(link.value, { reveal: true, page: false });
        if (link.explicit && cur > 0 && !plainAnchorInHash()) root.setTimeout(function () { try { fr.fig.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ } }, 80);
      }
      root.addEventListener('hashchange', function () {
        var l2 = readParam('step', spec.id);
        if (l2 && (l2.explicit || !spec.id)) goTo(l2.value, { reveal: true, page: false });
      });

      var v = fr.view();
      return {
        el: fr.fig, ok: true, steps: N,
        goTo: function (k) { pause(); goTo(k, { reveal: true, page: false }); },
        next: function () { pause(); goTo(cur + 1, { reveal: true, page: false }); },
        prev: function () { pause(); goTo(cur - 1, { reveal: true, page: false }); },
        reset: function () { pause(); goTo(0); },
        play: play, pause: pause, step: function () { return cur; },
        fit: v.fit, zoomIn: v.zoomIn, zoomOut: v.zoomOut, resetView: v.reset
      };
    });
  }

  /* ------------------------------------------------------- GRAPH (class, component) */

  var SIDE = { l: 'l', r: 'r', t: 't', b: 'b', left: 'l', right: 'r', top: 't', bottom: 'b' };
  var NORMAL = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] };
  function isH(s) { return s === 'l' || s === 'r'; }

  var CLASS_KINDS = {
    assoc: { word: 'associated with', legend: 'association' },
    directed: { end: 'open', word: 'uses', legend: 'directed association' },
    inherit: { end: 'tri', word: 'extends', legend: 'inheritance' },
    realize: { end: 'tri', dash: true, word: 'implements', legend: 'realization' },
    compose: { start: 'diaF', word: 'owns', legend: 'composition' },
    aggregate: { start: 'diaH', word: 'has', legend: 'aggregation' },
    depend: { end: 'open', dash: true, word: 'depends on', legend: 'dependency' }
  };
  var COMP_KINDS = {
    sync: { end: 'fill', word: 'calls', legend: 'sync call' },
    async: { end: 'open', word: 'sends to', legend: 'async' },
    event: { end: 'open', dash: true, flow: true, word: 'emits to', legend: 'event' },
    data: { end: 'fill', start: 'dot', word: 'writes to', legend: 'data' }
  };

  function graph(type, container, spec) {
    var isClass = type === 'class';
    return guard(isClass ? 'classDiagram' : 'componentDiagram', container, spec, function (host) {
      var G = num(spec.grid) || 1;
      var KINDS = isClass ? CLASS_KINDS : COMP_KINDS;
      var groupById = {};
      arr(spec.groups).forEach(function (g) { if (g && g.id !== undefined) groupById[g.id] = g; });

      /* ---- nodes */
      var nodes = [], byId = {};
      arr(isClass ? spec.classes : spec.nodes).forEach(function (raw) {
        if (!raw || raw.id === undefined || raw.id === null) { warn(type + ': node without id skipped'); return; }
        if (has.call(byId, raw.id)) { warn(type + ': duplicate id ' + raw.id); return; }
        var nd = { id: String(raw.id), raw: raw, x: num(raw.x) * G, y: num(raw.y) * G };
        nd.color = cssColor(raw.color || (groupById[raw.group] && groupById[raw.group].color), isClass ? 'blue' : 'muted');
        if (isClass) measureClass(nd, G); else measureComp(nd, G);
        nd.cx = nd.x + nd.w / 2; nd.cy = nd.y + nd.h / 2;
        byId[nd.id] = nd; nodes.push(nd);
      });
      if (!nodes.length) throw new Error('no nodes');

      /* ---- groups */
      var grps = [];
      arr(spec.groups).forEach(function (g) {
        if (!g) return;
        var o = { raw: g, x: num(g.x) * G, y: num(g.y) * G, w: num(g.w) * G, h: num(g.h) * G };
        if (!o.w || !o.h) {
          var mem = nodes.filter(function (nd) { return nd.raw.group === g.id; });
          if (!mem.length) { warn(type + ': group "' + g.id + '" has no size and no members, skipped'); return; }
          var l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
          mem.forEach(function (nd) { l = Math.min(l, nd.x); t = Math.min(t, nd.y); r = Math.max(r, nd.x + nd.w); b = Math.max(b, nd.y + nd.h); });
          o.x = l - 20; o.y = t - 40; o.w = r - l + 40; o.h = b - t + 60;
        }
        grps.push(o);
      });
      grps.sort(function (a, b) { return b.w * b.h - a.w * a.h; });

      /* ---- edges: plan sides and ports */
      var edges = [];
      arr(isClass ? spec.relations : spec.edges).forEach(function (raw, idx) {
        if (!raw) return;
        var A = byId[raw.from], B = byId[raw.to];
        if (!A || !B) { warn(type + ': edge skipped, unknown node', raw.from, raw.to); return; }
        var kind = has.call(KINDS, raw.kind) ? raw.kind : (isClass ? 'assoc' : 'sync');
        edges.push({ raw: raw, A: A, B: B, kind: kind, def: KINDS[kind], idx: idx, self: A === B });
      });

      function sideToward(bx, p) {
        if (p.x >= bx.x && p.x <= bx.x + bx.w) return p.y < bx.cy ? 't' : 'b';
        if (p.y >= bx.y && p.y <= bx.y + bx.h) return p.x < bx.cx ? 'l' : 'r';
        var dx = p.x - bx.cx, dy = p.y - bx.cy;
        return Math.abs(dx) / bx.w > Math.abs(dy) / bx.h ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'b' : 't');
      }
      function sideRange(bx, s) { return isH(s) ? [bx.y, bx.y + bx.h] : [bx.x, bx.x + bx.w]; }
      var slots = {};
      edges.forEach(function (e) {
        if (e.self) return;
        var A = e.A, B = e.B, r = e.raw.route, sa, sb;
        e.hgap = Math.max(B.x - (A.x + A.w), A.x - (B.x + B.w));
        e.vgap = Math.max(B.y - (A.y + A.h), A.y - (B.y + B.h));
        e.way = null;
        if (Array.isArray(r) && r.length) {
          e.way = r.map(function (p) { return Array.isArray(p) ? { x: num(p[0]) * G, y: num(p[1]) * G } : { x: num(p && p.x) * G, y: num(p && p.y) * G }; });
          sa = sideToward(A, e.way[0]); sb = sideToward(B, e.way[e.way.length - 1]);
        } else {
          var mode = typeof r === 'string' ? r : 'auto';
          if (mode !== 'h' && mode !== 'v' && mode !== 'hv' && mode !== 'vh') {
            mode = (e.hgap >= 14 && (e.vgap < 14 || e.hgap >= e.vgap)) ? 'h' : (e.vgap >= 14 ? 'v' : (e.hgap > e.vgap ? 'h' : 'v'));
          }
          var right = B.cx >= A.cx, below = B.cy >= A.cy;
          if (mode === 'h') { if (e.hgap >= 14) { sa = right ? 'r' : 'l'; sb = right ? 'l' : 'r'; } else sa = sb = 'r'; }
          else if (mode === 'v') { if (e.vgap >= 14) { sa = below ? 'b' : 't'; sb = below ? 't' : 'b'; } else sa = sb = 'b'; }
          else if (mode === 'hv') { sa = right ? 'r' : 'l'; sb = below ? 't' : 'b'; }
          else { sa = below ? 'b' : 't'; sb = right ? 'l' : 'r'; }
        }
        if (SIDE[e.raw.fromSide]) sa = SIDE[e.raw.fromSide];
        if (SIDE[e.raw.toSide]) sb = SIDE[e.raw.toSide];
        e.sa = sa; e.sb = sb;
        function pref(bx, s, other, os, wp) {
          var rg = sideRange(bx, s), mid = (rg[0] + rg[1]) / 2;
          if (wp) { var c = isH(s) ? wp.y : wp.x; return (c >= rg[0] + 6 && c <= rg[1] - 6) ? c : mid; }
          if (isH(s) === isH(os) && s !== os) {
            var org = sideRange(other, os), lo = Math.max(rg[0], org[0]) + 8, hi = Math.min(rg[1], org[1]) - 8;
            if (hi >= lo) return (lo + hi) / 2;
          }
          return mid;
        }
        e.ca = pref(A, sa, B, sb, e.way && e.way[0]);
        e.cb = pref(B, sb, A, sa, e.way && e.way[e.way.length - 1]);
        function fixed(bx, s, at) { var rg = sideRange(bx, s); return rg[0] + (rg[1] - rg[0]) * clamp(num(at), 0, 1); }
        e.fa = e.raw.fromAt !== undefined || !!e.way; e.fb = e.raw.toAt !== undefined || !!e.way;
        if (e.raw.fromAt !== undefined) e.ca = fixed(A, sa, e.raw.fromAt);
        if (e.raw.toAt !== undefined) e.cb = fixed(B, sb, e.raw.toAt);
        if (!e.fa) (slots[A.id + '|' + sa] = slots[A.id + '|' + sa] || []).push({ e: e, end: 'a', other: isH(sa) ? B.cy : B.cx });
        if (!e.fb) (slots[B.id + '|' + sb] = slots[B.id + '|' + sb] || []).push({ e: e, end: 'b', other: isH(sb) ? A.cy : A.cx });
      });
      /* spread ports that share a side so parallel edges do not overlap */
      Object.keys(slots).forEach(function (key) {
        var lst = slots[key];
        if (lst.length < 2) return;
        var bx = byId[key.slice(0, key.lastIndexOf('|'))], s = key.slice(key.lastIndexOf('|') + 1);
        var rg = sideRange(bx, s), lo = rg[0] + 9, hi = rg[1] - 9, sep = 16;
        function get(o) { return o.end === 'a' ? o.e.ca : o.e.cb; }
        function put(o, v) { if (o.end === 'a') o.e.ca = v; else o.e.cb = v; }
        lst.sort(function (p, q) { return (get(p) - get(q)) || (p.other - q.other) || (p.e.idx - q.e.idx); });
        var tight = false, i;
        for (i = 1; i < lst.length; i++) if (get(lst[i]) - get(lst[i - 1]) < sep - 0.5) tight = true;
        if (!tight) return;
        lst.sort(function (p, q) { return (p.other - q.other) || (get(p) - get(q)) || (p.e.idx - q.e.idx); });
        var span = hi - lo, stepv = Math.min(sep + 6, span / Math.max(1, lst.length - 1));
        var start = (lo + hi) / 2 - stepv * (lst.length - 1) / 2;
        for (i = 0; i < lst.length; i++) put(lst[i], start + stepv * i);
      });
      /* keep facing pairs straight when a tiny jog would appear */
      edges.forEach(function (e) {
        if (e.self || e.way || isH(e.sa) !== isH(e.sb) || e.sa === e.sb) return;
        var d = Math.abs(e.ca - e.cb);
        if (d < 0.5 || d > 9) return;
        var la = slots[e.A.id + '|' + e.sa], lb = slots[e.B.id + '|' + e.sb];
        var rb = sideRange(e.B, e.sb), ra = sideRange(e.A, e.sa);
        if (!e.fb && lb && lb.length === 1 && e.ca > rb[0] + 5 && e.ca < rb[1] - 5) e.cb = e.ca;
        else if (!e.fa && la && la.length === 1 && e.cb > ra[0] + 5 && e.cb < ra[1] - 5) e.ca = e.cb;
      });

      function port(bx, s, c) {
        if (s === 'l') return { x: bx.x, y: c };
        if (s === 'r') return { x: bx.x + bx.w, y: c };
        if (s === 't') return { x: c, y: bx.y };
        return { x: c, y: bx.y + bx.h };
      }
      function routePoints(e) {
        var A = e.A, B = e.B, pts;
        if (e.self) {
          var rx = A.x + A.w, ty = A.y;
          e.sa = 'r'; e.sb = 't';
          return [{ x: rx, y: ty + 18 }, { x: rx + 26, y: ty + 18 }, { x: rx + 26, y: ty - 24 }, { x: rx - 36, y: ty - 24 }, { x: rx - 36, y: ty }];
        }
        var pA = port(A, e.sa, e.ca), pB = port(B, e.sb, e.cb);
        var nA = NORMAL[e.sa], nB = NORMAL[e.sb], bend = e.raw.bend === undefined ? 0.5 : clamp(num(e.raw.bend), 0.05, 0.95);
        var off = (num(e.raw.offset) || 26 / G) * G, stub = 18;
        if (e.way) {
          pts = [pA];
          var w0 = e.way[0], wn = e.way[e.way.length - 1];
          if (isH(e.sa)) { if (Math.abs(w0.y - pA.y) > 0.5) pts.push({ x: w0.x, y: pA.y }); }
          else if (Math.abs(w0.x - pA.x) > 0.5) pts.push({ x: pA.x, y: w0.y });
          for (var i = 0; i < e.way.length; i++) {
            var q = pts[pts.length - 1], w = e.way[i];
            if (i > 0 && Math.abs(q.x - w.x) > 0.5 && Math.abs(q.y - w.y) > 0.5) pts.push({ x: w.x, y: q.y });
            pts.push(w);
          }
          if (isH(e.sb)) { if (Math.abs(wn.y - pB.y) > 0.5) pts.push({ x: wn.x, y: pB.y }); }
          else if (Math.abs(wn.x - pB.x) > 0.5) pts.push({ x: pB.x, y: wn.y });
          pts.push(pB);
          return simplify(pts);
        }
        var hA = isH(e.sa), hB = isH(e.sb);
        if (hA && hB) {
          if (e.sa !== e.sb) {
            var facing = e.sa === 'r' ? pB.x > pA.x + 12 : pB.x < pA.x - 12;
            if (facing) { var mx = pA.x + (pB.x - pA.x) * bend; pts = [pA, { x: mx, y: pA.y }, { x: mx, y: pB.y }, pB]; }
            else {
              var ax = pA.x + nA[0] * stub, bx2 = pB.x + nB[0] * stub;
              var my = e.vgap > 0 ? (A.cy < B.cy ? (A.y + A.h + B.y) / 2 : (B.y + B.h + A.y) / 2) : Math.min(A.y, B.y) - off;
              pts = [pA, { x: ax, y: pA.y }, { x: ax, y: my }, { x: bx2, y: my }, { x: bx2, y: pB.y }, pB];
            }
          } else {
            var ox = e.sa === 'r' ? Math.max(A.x + A.w, B.x + B.w) + off : Math.min(A.x, B.x) - off;
            pts = [pA, { x: ox, y: pA.y }, { x: ox, y: pB.y }, pB];
          }
        } else if (!hA && !hB) {
          if (e.sa !== e.sb) {
            var facingV = e.sa === 'b' ? pB.y > pA.y + 12 : pB.y < pA.y - 12;
            if (facingV) { var my2 = pA.y + (pB.y - pA.y) * bend; pts = [pA, { x: pA.x, y: my2 }, { x: pB.x, y: my2 }, pB]; }
            else {
              var ay = pA.y + nA[1] * stub, by = pB.y + nB[1] * stub;
              var mx2 = e.hgap > 0 ? (A.cx < B.cx ? (A.x + A.w + B.x) / 2 : (B.x + B.w + A.x) / 2) : Math.max(A.x + A.w, B.x + B.w) + off;
              pts = [pA, { x: pA.x, y: ay }, { x: mx2, y: ay }, { x: mx2, y: by }, { x: pB.x, y: by }, pB];
            }
          } else {
            var oy = e.sa === 'b' ? Math.max(A.y + A.h, B.y + B.h) + off : Math.min(A.y, B.y) - off;
            pts = [pA, { x: pA.x, y: oy }, { x: pB.x, y: oy }, pB];
          }
        } else if (hA) {
          if ((pB.x - pA.x) * nA[0] > 8 && (pA.y - pB.y) * nB[1] > 8) pts = [pA, { x: pB.x, y: pA.y }, pB];
          else { var sx = pA.x + nA[0] * stub, sy = pB.y + nB[1] * stub; pts = [pA, { x: sx, y: pA.y }, { x: sx, y: sy }, { x: pB.x, y: sy }, pB]; }
        } else {
          if ((pB.y - pA.y) * nA[1] > 8 && (pA.x - pB.x) * nB[0] > 8) pts = [pA, { x: pA.x, y: pB.y }, pB];
          else { var sy2 = pA.y + nA[1] * stub, sx2 = pB.x + nB[0] * stub; pts = [pA, { x: pA.x, y: sy2 }, { x: sx2, y: sy2 }, { x: sx2, y: pB.y }, pB]; }
        }
        return simplify(pts);
      }

      /* ---- canvas size */
      var Wd = num(spec.width) * G, Hd = num(spec.height) * G;
      var maxX = 0, maxY = 0;
      nodes.forEach(function (nd) { maxX = Math.max(maxX, nd.x + nd.w); maxY = Math.max(maxY, nd.y + nd.h); });
      grps.forEach(function (g) { maxX = Math.max(maxX, g.x + g.w); maxY = Math.max(maxY, g.y + g.h); });
      edges.forEach(function (e) {
        e.pts = routePoints(e);
        e.pts.forEach(function (p) { maxX = Math.max(maxX, p.x + 8); maxY = Math.max(maxY, p.y + 8); });
      });
      if (!Wd) Wd = Math.ceil(maxX + 24);
      if (!Hd) Hd = Math.ceil(maxY + 24);

      var noun = isClass ? 'class' : 'component';
      var aria = (isClass ? 'Class diagram: ' : 'Component diagram: ') + (spec.title || 'untitled') + '. ' + (spec.summary ? spec.summary + ' ' : '') +
        nodes.length + ' ' + (isClass ? 'classes' : 'nodes') + ', ' + edges.length + ' ' + (isClass ? 'relations' : 'connections') + '. A text list follows the diagram.';
      var fr = makeFrame(spec, type, isClass ? 'Class' : 'Component', Wd, Hd, aria);
      var svg = fr.svg;
      var gGroups = S('g'), gEdges = S('g'), gNodes = S('g'), gLabels = S('g');
      add(svg, [gGroups, gEdges, gNodes, gLabels]);

      /* ---- draw groups */
      grps.forEach(function (o) {
        var g = o.raw, kind = g.kind || (isClass ? 'package' : 'boundary');
        var el = S('g', { class: 'dg-group dg-group--' + kind + (g.dashed ? ' is-dashed' : ''), style: '--c:' + cssColor(g.color, 'muted') });
        var label = String(g.label || '').toUpperCase(), lw = tw(label, 10.5, 'mono') + label.length * 0.8;
        var sub = g.sub ? clip(String(g.sub), Math.max(20, o.w - lw - 48), 10, 'mono') : '';
        if (kind === 'node') {
          var d = 8;
          el.appendChild(S('path', { class: 'dg-group-face', d: facePath(o.x, o.y, o.w, o.h, d) }));
          el.appendChild(S('rect', { class: 'dg-group-box', x: r1(o.x), y: r1(o.y), width: r1(o.w), height: r1(o.h), rx: 2 }));
        } else {
          el.appendChild(S('rect', { class: 'dg-group-box', x: r1(o.x), y: r1(o.y), width: r1(o.w), height: r1(o.h), rx: kind === 'zone' ? 10 : 14 }));
        }
        if (label) {
          if (kind === 'boundary') {
            el.appendChild(S('rect', { class: 'dg-plate', x: r1(o.x + 14), y: r1(o.y - 9), width: r1(lw + 16 + (sub ? tw(sub, 10, 'mono') + 10 : 0)), height: 18, rx: 9 }));
            el.appendChild(S('text', { class: 'dg-group-label dg-f-mono', x: r1(o.x + 22), y: r1(o.y + 3.5), 'font-size': 10.5, text: label }));
            if (sub) el.appendChild(S('text', { class: 'dg-group-sub dg-f-mono', x: r1(o.x + 22 + lw + 10), y: r1(o.y + 3.5), 'font-size': 10, text: sub }));
          } else {
            el.appendChild(S('text', { class: 'dg-group-label dg-f-mono', x: r1(o.x + 14), y: r1(o.y + 20), 'font-size': 10.5, text: label }));
            if (sub) el.appendChild(S('text', { class: 'dg-group-sub dg-f-mono', x: r1(o.x + 14 + lw + 10), y: r1(o.y + 20), 'font-size': 10, text: sub }));
          }
        }
        gGroups.appendChild(el);
      });

      /* ---- draw edges */
      edges.forEach(function (e) {
        var raw = e.raw, def = e.def, pts = e.pts.map(function (p) { return { x: p.x, y: p.y }; });
        var g = S('g', { class: 'dg-edge dg-edge--' + e.kind + ((def.dash || raw.dashed) ? ' is-dashed' : '') + (def.flow && raw.animate !== false ? ' is-flow' : ''), style: raw.color ? '--c:' + cssColor(raw.color) : null });
        var startKind = def.start || (raw.bidirectional ? def.end : null), endKind = def.end || null;
        var marks = [];
        function tipDir(i0, i1) { var a = pts[i0], b = pts[i1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return [(b.x - a.x) / l, (b.y - a.y) / l]; }
        if (pts.length >= 2) {
          if (endKind) {
            var de = tipDir(pts.length - 2, pts.length - 1), me = marker(endKind, pts[pts.length - 1], de[0], de[1]);
            if (me) { marks.push(me.el); pts[pts.length - 1] = { x: pts[pts.length - 1].x - de[0] * me.trim, y: pts[pts.length - 1].y - de[1] * me.trim }; }
          }
          if (startKind) {
            var ds = tipDir(1, 0), ms = marker(startKind, pts[0], ds[0], ds[1]);
            if (ms) { marks.push(ms.el); pts[0] = { x: pts[0].x - ds[0] * ms.trim, y: pts[0].y - ds[1] * ms.trim }; }
          }
        }
        var d = roundedPath(pts, 9);
        g.appendChild(S('path', { class: 'dg-edge-hit', d: d }));
        g.appendChild(S('path', { class: 'dg-edge-line', d: d }));
        marks.forEach(function (m) { g.appendChild(m); });

        /* label on an opaque plate */
        var lab = null;
        if (raw.label || raw.fromMult !== undefined || raw.toMult !== undefined) {
          lab = S('g', { class: 'dg-edge-label', style: raw.color ? '--c:' + cssColor(raw.color) : null });
          gLabels.appendChild(lab);
        }
        if (raw.label) {
          var P = e.pts, pos, i;
          if (typeof raw.labelPos === 'number') {
            var total = 0, segs = [];
            for (i = 1; i < P.length; i++) { var L = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); segs.push(L); total += L; }
            var want = total * clamp(raw.labelPos, 0, 1), acc = 0;
            pos = { x: P[0].x, y: P[0].y };
            for (i = 0; i < segs.length; i++) {
              if (acc + segs[i] >= want || i === segs.length - 1) { var f = segs[i] ? (want - acc) / segs[i] : 0; pos = { x: P[i].x + (P[i + 1].x - P[i].x) * f, y: P[i].y + (P[i + 1].y - P[i].y) * f }; break; }
              acc += segs[i];
            }
          } else {
            var best = -1, bi = 1;
            for (i = 1; i < P.length; i++) { var L2 = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); if (L2 > best + 0.5) { best = L2; bi = i; } }
            pos = { x: (P[bi].x + P[bi - 1].x) / 2, y: (P[bi].y + P[bi - 1].y) / 2 };
            if (e.self) pos = { x: (P[2].x + P[3].x) / 2, y: P[2].y };
          }
          pos.x += num(raw.labelDx) * G; pos.y += num(raw.labelDy) * G;
          var text = String(raw.label), lw = tw(text, 10.5, 'mono') + 12;
          pos.x = clamp(pos.x, lw / 2 + 2, Math.max(lw / 2 + 2, Wd - lw / 2 - 2));
          add(lab, [
            S('rect', { class: 'dg-plate dg-edge-plate', x: r1(pos.x - lw / 2), y: r1(pos.y - 8.5), width: r1(lw), height: 17, rx: 4 }),
            S('text', { class: 'dg-edge-text dg-f-mono', x: r1(pos.x), y: r1(pos.y + 3.6), 'text-anchor': 'middle', 'font-size': 10.5, text: text })
          ]);
        }
        /* multiplicities */
        function mult(text, p, side) {
          if (text === undefined || text === null || text === '') return;
          var a = { class: 'dg-mult dg-f-mono', 'font-size': 10, text: String(text) };
          if (side === 'r') { a.x = r1(p.x + 7); a.y = r1(p.y - 6); }
          else if (side === 'l') { a.x = r1(p.x - 7); a.y = r1(p.y - 6); a['text-anchor'] = 'end'; }
          else if (side === 't') { a.x = r1(p.x + 7); a.y = r1(p.y - 8); }
          else { a.x = r1(p.x + 7); a.y = r1(p.y + 16); }
          lab.appendChild(S('text', a));
        }
        mult(raw.fromMult, e.pts[0], e.sa);
        mult(raw.toMult, e.pts[e.pts.length - 1], e.sb);
        gEdges.appendChild(g);
        e.el = g; e.lab = lab;
      });

      /* ---- draw nodes */
      nodes.forEach(function (nd) {
        var g = S('g', { class: 'dg-node dg-node--' + (isClass ? 'class' : (nd.raw.kind || 'component')), 'data-id': nd.id, style: '--c:' + nd.color });
        g.appendChild(S('rect', { class: 'dg-node-ring', x: r1(nd.x - 5), y: r1(nd.y - 5), width: r1(nd.w + 10), height: r1(nd.h + 10), rx: 12 }));
        if (isClass) drawClass(g, nd); else drawComp(g, nd);
        gNodes.appendChild(g);
        nd.el = g;
      });

      /* ---- words */
      function nodeName(nd) { return isClass ? String(nd.raw.name || nd.id) : String(nd.raw.label || nd.id); }
      function edgeWords(e) {
        var lbl = e.raw.label ? String(e.raw.label) : e.def.word;
        var s = nodeName(e.A) + ' −' + lbl + (e.raw.bidirectional ? '↔ ' : '→ ') + nodeName(e.B);
        if (e.raw.fromMult || e.raw.toMult) s += ' (' + (e.raw.fromMult || '') + ' to ' + (e.raw.toMult || '') + ')';
        return s;
      }
      function edgesOf(nd) { return edges.filter(function (e) { return e.A === nd || e.B === nd; }); }

      /* ---- detail panel */
      var detail = E('div', { class: 'dg-detail', hidden: true, 'aria-live': 'polite' });
      var overlay = E('div', { class: 'dg-overlay' }, detail);
      fr.stage.appendChild(overlay);
      var pinned = null, hovered = null;

      function fillDetail(nd) {
        var raw = nd.raw, kids = [];
        var closeB = toolBtn('Close detail', ICON.close, 'dg-detail-close');
        closeB.addEventListener('click', function () { select(null, { user: true }); });
        var kick = isClass ? (raw.stereotype ? '«' + raw.stereotype + '»' : 'class') : (raw.kind || 'component');
        if (groupById[raw.group] && groupById[raw.group].label) kick += ' · ' + groupById[raw.group].label;
        kids.push(E('div', { class: 'dg-detail-head' }, [
          E('div', null, [E('div', { class: 'dg-detail-kicker', text: kick }), E('div', { class: 'dg-detail-title', text: nodeName(nd) }), raw.sub ? E('div', { class: 'dg-detail-sub', text: raw.sub }) : null]),
          closeB
        ]));
        var body = raw.detail || raw.note;
        if (body) kids.push(E('p', { class: 'dg-detail-text', text: body }));
        function codeList(title, list) {
          if (!list || !list.length) return;
          kids.push(E('div', { class: 'dg-detail-label', text: title }));
          kids.push(E('ul', { class: 'dg-detail-code' }, list.map(function (s) { return E('li', { text: s }); })));
        }
        if (isClass) { codeList('Attributes', raw.attrs); codeList('Operations', raw.ops); }
        else codeList('Parts', Array.isArray(raw.rows) ? raw.rows.map(String) : null);
        var rel = edgesOf(nd);
        if (rel.length) {
          kids.push(E('div', { class: 'dg-detail-label', text: isClass ? 'Relations' : 'Connections' }));
          kids.push(E('ul', { class: 'dg-detail-rel' }, rel.map(function (e) { return E('li', { text: edgeWords(e) }); })));
        }
        var chips = adrChips(raw.adr, spec, true);
        if (chips) { kids.push(E('div', { class: 'dg-detail-label', text: 'Decisions' })); kids.push(chips); }
        detail.textContent = '';
        detail.style.setProperty('--c', nd.color);
        add(detail, kids);
      }

      function paint() {
        var nd = hovered || pinned;
        var hot = !!nd, near = {}, hotEdges = {};
        if (nd && nd.edge) { hotEdges[nd.edge.idx] = 1; near[nd.edge.A.id] = 1; near[nd.edge.B.id] = 1; }
        else if (nd) { near[nd.id] = 1; edgesOf(nd).forEach(function (e) { hotEdges[e.idx] = 1; near[e.A.id] = 1; near[e.B.id] = 1; }); }
        fr.fig.classList.toggle('has-hot', hot);
        nodes.forEach(function (x) {
          x.el.classList.toggle('is-hot', hot && !nd.edge && x === nd);
          x.el.classList.toggle('is-near', hot && !!near[x.id] && (nd.edge || x !== nd));
          x.el.classList.toggle('is-pinned', x === pinned);
        });
        edges.forEach(function (e) {
          var on = hot && !!hotEdges[e.idx];
          e.el.classList.toggle('is-hot', on);
          if (e.lab) e.lab.classList.toggle('is-hot', on);
        });
      }
      function select(id, o) {
        o = o || {};
        var nd = id === null || id === undefined ? null : byId[id];
        pinned = nd || null;
        navBtns.forEach(function (b) { b.btn.setAttribute('aria-pressed', b.nd === pinned ? 'true' : 'false'); });
        if (pinned) {
          fillDetail(pinned);
          detail.hidden = false;
          try {
            var vr = fr.viewport.getBoundingClientRect(), br = pinned.el.getBoundingClientRect();
            detail.classList.toggle('dg-detail--left', (br.left + br.width / 2) > vr.left + vr.width * 0.55);
          } catch (e) { /* ignore */ }
        } else { detail.hidden = true; detail.textContent = ''; }
        fr.fig.classList.toggle('has-pinned', !!pinned);
        paint();
        if (o.user && spec.syncUrl !== false) writeParam('sel', spec.id, pinned ? pinned.id : null);
        if (pinned && o.reveal) fr.reveal(pinned.x - 10, pinned.y - 10, pinned.w + 20, pinned.h + 20, !!o.page);
        if (typeof spec.onSelect === 'function') { try { spec.onSelect(pinned ? pinned.id : null, pinned ? pinned.raw : null); } catch (e2) { warn(e2); } }
      }
      function nodeFrom(t) {
        while (t && t !== svg) { if (t.getAttribute && t.getAttribute('data-id') !== null && t.classList && t.classList.contains('dg-node')) return byId[t.getAttribute('data-id')] || null; t = t.parentNode; }
        return null;
      }
      svg.addEventListener('pointerover', function (e) {
        if (e.pointerType === 'touch') return;
        var nd = nodeFrom(e.target);
        if (nd !== hovered) { hovered = nd; paint(); }
      });
      svg.addEventListener('pointerleave', function () { if (hovered) { hovered = null; paint(); } });
      edges.forEach(function (e) {
        var h1 = { edge: e };
        function over(ev) { if (ev.pointerType === 'touch') return; hovered = h1; paint(); ev.stopPropagation(); }
        e.el.addEventListener('pointerover', over);
        if (e.lab) e.lab.addEventListener('pointerover', over);
      });
      svg.addEventListener('click', function (e) {
        if (fr.st.dragged) return;
        var nd = nodeFrom(e.target);
        if (nd) select(nd === pinned ? null : nd.id, { user: true });
        else if (pinned) select(null, { user: true });
      });
      fr.fig.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pinned && !fr.st.full) { select(null, { user: true }); } });

      /* ---- keyboard and screen reader path: real buttons, visually hidden, focus ring drawn on the node */
      var navBtns = [];
      var navList = E('ul', null, nodes.map(function (nd) {
        var cnt = edgesOf(nd).length;
        var btn = E('button', { type: 'button', 'aria-pressed': 'false', text: nodeName(nd) + ', ' + noun + ', ' + cnt + (cnt === 1 ? ' connection' : ' connections') + '. Press to show detail.' });
        btn.addEventListener('focus', function () { hovered = nd; nd.el.classList.add('is-kbd'); paint(); fr.reveal(nd.x - 10, nd.y - 10, nd.w + 20, nd.h + 20, true); });
        btn.addEventListener('blur', function () { nd.el.classList.remove('is-kbd'); if (hovered === nd) { hovered = null; paint(); } });
        btn.addEventListener('click', function () { select(nd === pinned ? null : nd.id, { user: true }); });
        navBtns.push({ btn: btn, nd: nd });
        return E('li', null, btn);
      }));
      var sr = E('div', { class: 'dg-sr dg-sr--nav' }, [
        E('p', { text: (isClass ? 'Classes' : 'Nodes') + ' in this diagram. Each button highlights the item and opens its detail.' }),
        navList,
        E('p', { text: isClass ? 'Relations:' : 'Connections:' }),
        E('ul', null, edges.map(function (e) { return E('li', { text: edgeWords(e) }); }))
      ]);
      fr.stage.insertBefore(sr, fr.stage.firstChild);

      /* ---- legend */
      var foot = E('div', { class: 'dg-foot' });
      if (spec.legend !== false) {
        var used = {}, leg = E('span', { class: 'dg-legend' });
        edges.forEach(function (e) { used[e.kind] = 1; });
        Object.keys(KINDS).forEach(function (k) {
          if (!used[k]) return;
          var def = KINDS[k], s = S('svg', { class: 'dg-legend-svg', viewBox: '0 0 46 14', width: 46, height: 14, 'aria-hidden': 'true', focusable: 'false' });
          var x1 = 2, x2 = 44, kidsM = [];
          if (def.end) { var m1 = marker(def.end, { x: x2, y: 7 }, 1, 0); kidsM.push(m1.el); x2 -= m1.trim; }
          if (def.start) { var m2 = marker(def.start, { x: x1, y: 7 }, -1, 0); kidsM.push(m2.el); x1 += m2.trim; }
          var gl = S('g', { class: 'dg-edge' + (def.dash ? ' is-dashed' : '') }, [S('line', { class: 'dg-edge-line', x1: x1, y1: 7, x2: x2, y2: 7 })].concat(kidsM));
          s.appendChild(gl);
          leg.appendChild(E('span', { class: 'dg-legend-item' }, [s, def.legend]));
        });
        arr(spec.key).forEach(function (k) {
          if (!k || !k.label) return;
          leg.appendChild(E('span', { class: 'dg-legend-item' }, [E('span', { class: 'dg-swatch', style: '--c:' + cssColor(k.color, 'muted') }), String(k.label)]));
        });
        foot.appendChild(leg);
      }
      foot.appendChild(E('span', { class: 'dg-hint', text: 'Select a ' + (isClass ? 'class' : 'node') + ' for detail. Drag to pan. Ctrl + scroll to zoom.' }));
      fr.fig.appendChild(fr.stage);
      fr.fig.appendChild(foot);
      fr.onWidth(function (w) { fr.fig.classList.toggle('dg--narrow', w < 720); });

      fr.mount(host);
      var link = readParam('sel', spec.id);
      if (link && byId[link.value] && (link.explicit || !spec.id)) {
        select(link.value, { reveal: true });
        if (link.explicit && !plainAnchorInHash()) root.setTimeout(function () { try { fr.fig.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ } }, 80);
      }
      var v = fr.view();
      return {
        el: fr.fig, ok: true,
        select: function (id) { select(id, { reveal: true }); },
        clear: function () { select(null); },
        selected: function () { return pinned ? pinned.id : null; },
        fit: v.fit, zoomIn: v.zoomIn, zoomOut: v.zoomOut, resetView: v.reset
      };
    });
  }

  /* ---- class boxes */
  function measureClass(nd, G) {
    var raw = nd.raw, name = String(raw.name || raw.id);
    var attrs = Array.isArray(raw.attrs) ? raw.attrs.map(String) : null;
    var ops = Array.isArray(raw.ops) ? raw.ops.map(String) : null;
    var wAuto = Math.max(tw(name, 13, 'sansb') + 30, raw.stereotype ? tw('«' + raw.stereotype + '»', 9.5, 'mono') + 26 : 0, 130);
    (attrs || []).concat(ops || []).forEach(function (s) { wAuto = Math.max(wAuto, tw(s, 11, 'mono') + 24); });
    nd.w = num(raw.w) * G || Math.ceil(wAuto / 10) * 10;
    nd.headH = raw.stereotype ? 42 : 32;
    nd.attrs = attrs; nd.ops = ops;
    nd.attrH = attrs ? (attrs.length ? attrs.length * 15 + 12 : 10) : 0;
    nd.opH = ops ? (ops.length ? ops.length * 15 + 12 : 10) : 0;
    nd.h = nd.headH + nd.attrH + nd.opH;
  }
  function drawClass(g, nd) {
    var raw = nd.raw, x = nd.x, y = nd.y, w = nd.w;
    g.appendChild(S('rect', { class: 'dg-box', x: r1(x), y: r1(y), width: r1(w), height: r1(nd.h), rx: 8 }));
    var hd = 'M' + r1(x) + ' ' + r1(y + nd.headH) + 'V' + r1(y + 8) + 'Q' + r1(x) + ' ' + r1(y) + ' ' + r1(x + 8) + ' ' + r1(y) + 'H' + r1(x + w - 8) + 'Q' + r1(x + w) + ' ' + r1(y) + ' ' + r1(x + w) + ' ' + r1(y + 8) + 'V' + r1(y + nd.headH);
    if (nd.h - nd.headH < 1) hd = null;
    if (hd) g.appendChild(S('path', { class: 'dg-box-head', d: hd + 'Z' }));
    else g.appendChild(S('rect', { class: 'dg-box-head', x: r1(x), y: r1(y), width: r1(w), height: r1(nd.h), rx: 8 }));
    var ny = y + (raw.stereotype ? 31 : 20.5);
    if (raw.stereotype) g.appendChild(S('text', { class: 'dg-stereo dg-f-mono', x: r1(x + w / 2), y: r1(y + 15), 'text-anchor': 'middle', 'font-size': 9.5, text: clip('«' + raw.stereotype + '»', w - 12, 9.5, 'mono') }));
    g.appendChild(S('text', { class: 'dg-name dg-f-sans', x: r1(x + w / 2), y: r1(ny), 'text-anchor': 'middle', 'font-size': 13, text: clip(String(raw.name || raw.id), w - 14, 13, 'sansb') }));
    var cy = y + nd.headH;
    function rows(list, hh) {
      if (list === null) return;
      g.appendChild(S('line', { class: 'dg-box-rule', x1: r1(x), x2: r1(x + w), y1: r1(cy), y2: r1(cy) }));
      list.forEach(function (s, i) {
        var shown = clip(s, w - 22, 11, 'mono');
        var t = S('text', { class: 'dg-member dg-f-mono', x: r1(x + 11), y: r1(cy + 17 + i * 15), 'font-size': 11 });
        var c = shown.indexOf(':');
        if (c > 0 && shown.indexOf('(') < 0) { t.appendChild(S('tspan', { text: shown.slice(0, c + 1) })); t.appendChild(S('tspan', { class: 'dg-member-type', text: shown.slice(c + 1) })); }
        else t.textContent = shown;
        if (shown !== s) t.appendChild(S('title', { text: s }));
        g.appendChild(t);
      });
      cy += hh;
    }
    rows(nd.attrs, nd.attrH);
    rows(nd.ops, nd.opH);
  }

  /* ---- component nodes */
  function measureComp(nd, G) {
    var raw = nd.raw, kind = raw.kind || 'component';
    var label = String(raw.label || raw.id), sub = raw.sub ? String(raw.sub) : '';
    var padL = kind === 'actor' ? 34 : (kind === 'queue' ? 16 : 14), padR = kind === 'component' ? 30 : (kind === 'queue' ? 22 : 14);
    if (kind === 'component') padL = 30; /* keep the label optically centered against the glyph */
    var wAuto = Math.max(tw(label, 12.5, 'sansb'), sub ? tw(sub, 10, 'mono') : 0) + padL + padR;
    nd.w = num(raw.w) * G || Math.max(120, Math.ceil(wAuto / 10) * 10);
    if (kind === 'component' && nd.w - 60 < tw(label, 12.5, 'sansb')) { padL = 12; }
    var tw0 = nd.w - padL - padR;
    nd.lines = wrap(label, tw0, 12.5, 'sansb', 3);
    nd.subs = sub ? wrap(sub, kind === 'component' ? nd.w - 24 : tw0, 10, 'mono', 2) : [];
    var extra = kind === 'store' ? 12 : (kind === 'node' ? 2 : 0);
    var hAuto = Math.max(44, 20 + nd.lines.length * 15 + nd.subs.length * 13 + extra);
    nd.h = num(raw.h) * G || hAuto;
    nd.tx = nd.x + padL + tw0 / 2;
    nd.kind = kind;
    /* optional compartment: one mono line per part, under the label */
    nd.rows = Array.isArray(raw.rows) && raw.rows.length ? raw.rows.map(String) : null;
    if (nd.rows) {
      var need = 26 + nd.lines.length * 15 + nd.subs.length * 13 + nd.rows.length * 17 + 12;
      if (!(num(raw.h) * G)) nd.h = Math.max(nd.h, need);
    }
  }
  function drawComp(g, nd) {
    var x = nd.x, y = nd.y, w = nd.w, hh = nd.h, kind = nd.kind, shift = 0;
    if (kind === 'store') {
      var e = 6, rx = w / 2;
      g.appendChild(S('path', { class: 'dg-box', d: 'M' + r1(x) + ' ' + r1(y + e) + 'A' + r1(rx) + ' ' + e + ' 0 0 1 ' + r1(x + w) + ' ' + r1(y + e) + 'V' + r1(y + hh - e) + 'A' + r1(rx) + ' ' + e + ' 0 0 1 ' + r1(x) + ' ' + r1(y + hh - e) + 'Z' }));
      g.appendChild(S('path', { class: 'dg-box-line', d: 'M' + r1(x) + ' ' + r1(y + e) + 'A' + r1(rx) + ' ' + e + ' 0 0 0 ' + r1(x + w) + ' ' + r1(y + e) }));
      shift = 4;
    } else if (kind === 'queue') {
      var q = 7, ry = hh / 2;
      g.appendChild(S('path', { class: 'dg-box', d: 'M' + r1(x + q) + ' ' + r1(y) + 'H' + r1(x + w - q) + 'A' + q + ' ' + r1(ry) + ' 0 0 1 ' + r1(x + w - q) + ' ' + r1(y + hh) + 'H' + r1(x + q) + 'A' + q + ' ' + r1(ry) + ' 0 0 1 ' + r1(x + q) + ' ' + r1(y) + 'Z' }));
      g.appendChild(S('path', { class: 'dg-box-line', d: 'M' + r1(x + w - q) + ' ' + r1(y) + 'A' + q + ' ' + r1(ry) + ' 0 0 0 ' + r1(x + w - q) + ' ' + r1(y + hh) }));
    } else if (kind === 'node') {
      var d = 6;
      g.appendChild(S('path', { class: 'dg-box-face', d: facePath(x, y, w, hh, d) }));
      g.appendChild(S('rect', { class: 'dg-box', x: r1(x), y: r1(y), width: r1(w), height: r1(hh), rx: 1.5 }));
    } else {
      g.appendChild(S('rect', { class: 'dg-box', x: r1(x), y: r1(y), width: r1(w), height: r1(hh), rx: kind === 'actor' ? Math.min(hh / 2, 26) : 8 }));
    }
    if (kind === 'component') {
      var gx = x + w - 23, gy = y + 9;
      g.appendChild(S('path', { class: 'dg-glyph', d: 'M' + r1(gx + 3) + ' ' + r1(gy) + 'h11v12h-11z' }));
      g.appendChild(S('path', { class: 'dg-glyph', d: 'M' + r1(gx) + ' ' + r1(gy + 2.5) + 'h6v2.6h-6zM' + r1(gx) + ' ' + r1(gy + 7) + 'h6v2.6h-6z' }));
    } else if (kind === 'actor') {
      var ax = x + 20, ay = y + hh / 2;
      g.appendChild(S('path', { class: 'dg-glyph', d: 'M' + r1(ax - 6) + ' ' + r1(ay + 8) + 'c0-3.6 2.7-5.4 6-5.4s6 1.8 6 5.4M' + r1(ax + 3.4) + ' ' + r1(ay - 3.6) + 'a3.4 3.4 0 1 1-6.8 0a3.4 3.4 0 0 1 6.8 0z' }));
    }
    var block = nd.lines.length * 15 + nd.subs.length * 13;
    var ty = y + (hh - block) / 2 + 11.5 + shift;
    if (nd.rows) {
      ty = y + 24 + shift;
      var ry0 = ty + block - 2;
      g.appendChild(S('line', { class: 'dg-box-rule', x1: r1(x), x2: r1(x + w), y1: r1(ry0), y2: r1(ry0) }));
      nd.rows.forEach(function (row, i) {
        var shown = clip(row, w - 28, 11, 'mono');
        var t = S('text', { class: 'dg-member dg-f-mono', x: r1(x + 14), y: r1(ry0 + 22 + i * 17), 'font-size': 11, text: shown });
        if (shown !== row) t.appendChild(S('title', { text: row }));
        g.appendChild(t);
      });
    }
    g.appendChild(textBlock(nd.lines, nd.tx, ty, 15, { class: 'dg-name dg-f-sans', 'text-anchor': 'middle', 'font-size': 12.5 }));
    if (nd.subs.length) g.appendChild(textBlock(nd.subs, kind === 'component' ? x + w / 2 : nd.tx, ty + nd.lines.length * 15 - 1, 13, { class: 'dg-sub dg-f-mono', 'text-anchor': 'middle', 'font-size': 10 }));
  }

  /* -------------------------------------------------------------------- TABS */

  function tabs(container, list, opts) {
    opts = opts || {};
    var host = resolve(container);
    if (!host) { warn('tabs: container not found', container); return noopController(); }
    try {
      list = arr(list).filter(function (t) { return t && t.id !== undefined && typeof t.render === 'function'; });
      if (!list.length) { warn('tabs: no valid tabs'); return noopController(); }
      var uid = 'dgt' + (++uidSeq), current = null;
      var tablist = E('div', { class: 'dg-tablist', role: 'tablist', 'aria-label': opts.label || 'Diagrams' });
      var wrapEl = E('div', { class: 'dg-tabs' }, tablist);
      var entries = list.map(function (t, i) {
        var tab = E('button', { type: 'button', class: 'dg-tab', role: 'tab', id: uid + '-t' + i, 'aria-controls': uid + '-p' + i, 'aria-selected': 'false', tabindex: '-1' },
          [E('span', { class: 'dg-tab-label', text: t.label || t.id }), t.sub ? E('span', { class: 'dg-tab-sub', text: t.sub }) : null]);
        var panel = E('div', { class: 'dg-tabpanel', role: 'tabpanel', id: uid + '-p' + i, 'aria-labelledby': uid + '-t' + i, hidden: true });
        tablist.appendChild(tab); wrapEl.appendChild(panel);
        return { t: t, tab: tab, panel: panel, done: false, ctl: null };
      });
      var show = function (id, o) {
        var target = null;
        entries.forEach(function (en) { if (String(en.t.id) === String(id)) target = en; });
        if (!target) return;
        entries.forEach(function (en) {
          var on = en === target;
          en.tab.setAttribute('aria-selected', on ? 'true' : 'false');
          en.tab.setAttribute('tabindex', on ? '0' : '-1');
          en.tab.classList.toggle('is-active', on);
          en.panel.hidden = !on;
        });
        current = target;
        if (!target.done) {
          target.done = true;
          try { target.ctl = target.t.render(target.panel) || null; } catch (e) { warn('tabs: render failed for "' + target.t.id + '"', e); }
        }
        if (o && o.user && opts.syncUrl !== false) writeParam('view', opts.id, target.t.id);
        if (o && o.focus) { try { target.tab.focus(); } catch (e2) { /* ignore */ } }
        if (typeof opts.onChange === 'function') { try { opts.onChange(target.t.id); } catch (e3) { warn(e3); } }
      };
      entries.forEach(function (en, i) {
        en.tab.addEventListener('click', function () { show(en.t.id, { user: true }); });
        en.tab.addEventListener('keydown', function (e) {
          var to = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (i + 1) % entries.length;
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (i - 1 + entries.length) % entries.length;
          else if (e.key === 'Home') to = 0;
          else if (e.key === 'End') to = entries.length - 1;
          if (to === null) return;
          e.preventDefault();
          show(entries[to].t.id, { user: true, focus: true });
        });
      });
      host.textContent = '';
      host.appendChild(wrapEl);
      var link = readParam('view', opts.id), first = opts.active !== undefined ? opts.active : list[0].id, linked = false;
      if (link && (link.explicit || !opts.id)) entries.forEach(function (en) { if (String(en.t.id) === link.value) { first = en.t.id; linked = link.explicit; } });
      show(first);
      if (!current) show(list[0].id);
      if (linked && !plainAnchorInHash()) root.setTimeout(function () { try { wrapEl.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ } }, 80);
      return {
        el: wrapEl, ok: true,
        show: function (id) { show(id); },
        current: function () { return current ? current.t.id : null; },
        controller: function (id) { var c = null; entries.forEach(function (en) { if (String(en.t.id) === String(id)) c = en.ctl; }); return c; }
      };
    } catch (e) { warn('tabs: failed', e); return noopController(); }
  }

  /* ------------------------------------------------------------------ export */

  root.Diagrams = {
    version: '1.0.0',
    sequence: sequence,
    classDiagram: function (c, s) { return graph('class', c, s); },
    componentDiagram: function (c, s) { return graph('component', c, s); },
    tabs: tabs,
    render: function (c, s) {
      var t = s && s.type;
      if (t === 'sequence') return sequence(c, s);
      if (t === 'class') return graph('class', c, s);
      if (t === 'component') return graph('component', c, s);
      warn('render: spec.type must be "sequence", "class" or "component"');
      return noopController();
    },
    colors: TOKENS
  };
})(typeof window !== 'undefined' ? window : this);
