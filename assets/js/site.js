/* ==========================================================================
   site.js
   Shared behavior for every page. Classic script, load with <script defer>.
   The only global is window.Site.

   What it does
     1. Adds .js to <html> so CSS can tell that scripting is on.
     2. Marks the current link in the top nav (aria-current="page").
     3. Tabs: any [role=tablist] whose tabs point at panels with aria-controls.
     4. Reveal on scroll for [data-reveal].
     5. Copy buttons for code blocks ([data-copy]).
     6. A small syntax highlighter for <pre class="code" data-lang="...">.
     7. Makes scrollable tables and code blocks reachable by keyboard.
     8. Display settings: contrast (AA | AAA) and color (full | mono), the
        header control, Site.display.get() / Site.display.set().
     9. Links to other sites open in a new tab and are marked.

   Every step is guarded. A missing element is skipped, never an error.
   ========================================================================== */

(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;

  root.classList.add('js');

  /* ---------- small helpers ---------- */

  function $all(sel, scope) {
    try {
      return Array.prototype.slice.call((scope || doc).querySelectorAll(sel));
    } catch (e) {
      return [];
    }
  }

  function byId(id) {
    if (!id) return null;
    try { return doc.getElementById(id); } catch (e) { return null; }
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function prefersReducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function safe(fn) {
    return function () {
      try { return fn.apply(this, arguments); } catch (e) {
        if (window.console && console.warn) console.warn('[site.js]', e);
      }
    };
  }

  function hashId() {
    var h = window.location.hash || '';
    if (h.length < 2) return '';
    try { return decodeURIComponent(h.slice(1)); } catch (e) { return h.slice(1); }
  }

  /* ---------- 2. current nav link ---------- */

  function normPath(p) {
    return String(p || '')
      .replace(/\\/g, '/')
      .replace(/index\.html?$/i, '')
      .replace(/\/+$/, '')
      .toLowerCase();
  }

  function markNav() {
    var nav = doc.querySelector('.site-nav');
    if (!nav) return;
    var links = $all('a[href]', nav);
    var here = normPath(window.location.pathname);
    var current = nav.querySelector('[aria-current="page"]');

    if (!current) {
      links.forEach(function (a) {
        // Links with a hash (Experience, Writing) point at sections of the
        // home page. They are never "the current page".
        if (a.hash) return;
        if (a.protocol !== window.location.protocol || a.host !== window.location.host) return;
        if (normPath(a.pathname) === here) {
          a.setAttribute('aria-current', 'page');
          current = a;
        }
      });
    }

    // On narrow screens the nav is a horizontal scroller. Bring the current
    // link into view without moving the page.
    if (current && nav.scrollWidth > nav.clientWidth) {
      var left = current.offsetLeft - nav.offsetLeft - 12;
      nav.scrollLeft = Math.max(0, left);
    }
  }

  /* ---------- 3. tabs ---------- */

  var tabGroups = [];

  function setupTablist(list) {
    if (!list || list.__siteTabs) return;
    var tabs = $all('[role="tab"]', list).filter(function (t) {
      return t.closest('[role="tablist"]') === list;
    });
    if (!tabs.length) return;

    var group = { list: list, tabs: tabs, useHash: list.hasAttribute('data-hash') };
    list.__siteTabs = group;
    tabGroups.push(group);

    function panelOf(tab) { return byId(tab.getAttribute('aria-controls')); }

    function select(tab, opts) {
      opts = opts || {};
      if (!tab) return;
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var p = panelOf(t);
        if (p) {
          p.hidden = !on;
          if (!p.hasAttribute('role')) p.setAttribute('role', 'tabpanel');
          if (t.id && !p.hasAttribute('aria-labelledby')) p.setAttribute('aria-labelledby', t.id);
        }
      });
      if (opts.focus) tab.focus();
      // Keep the selected tab visible when the tab row scrolls sideways.
      if (list.scrollWidth > list.clientWidth) {
        var l = tab.offsetLeft - list.offsetLeft;
        if (l < list.scrollLeft || l + tab.offsetWidth > list.scrollLeft + list.clientWidth) {
          list.scrollLeft = Math.max(0, l - 16);
        }
      }
      var panel = panelOf(tab);
      if (opts.hash && group.useHash && panel && panel.id && window.history && history.replaceState) {
        try { history.replaceState(null, '', '#' + panel.id); } catch (e) { /* file:// may refuse */ }
      }
      if (!opts.silent) {
        var ev;
        try {
          ev = new CustomEvent('site:tabchange', { bubbles: true, detail: { tab: tab, panel: panel } });
        } catch (e) { ev = null; }
        if (ev) list.dispatchEvent(ev);
      }
      if (panel) revealWithin(panel);
    }
    group.select = select;

    list.addEventListener('click', safe(function (e) {
      var tab = e.target.closest ? e.target.closest('[role="tab"]') : null;
      if (tab && tabs.indexOf(tab) !== -1) select(tab, { hash: true });
    }));

    list.addEventListener('keydown', safe(function (e) {
      var i = tabs.indexOf(doc.activeElement);
      if (i === -1) return;
      var vertical = list.getAttribute('aria-orientation') === 'vertical';
      var next = -1;
      switch (e.key) {
        case 'ArrowRight': if (!vertical) next = (i + 1) % tabs.length; break;
        case 'ArrowLeft':  if (!vertical) next = (i - 1 + tabs.length) % tabs.length; break;
        case 'ArrowDown':  if (vertical) next = (i + 1) % tabs.length; break;
        case 'ArrowUp':    if (vertical) next = (i - 1 + tabs.length) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End':  next = tabs.length - 1; break;
        default: return;
      }
      if (next === -1) return;
      e.preventDefault();
      select(tabs[next], { focus: true, hash: true });
    }));

    // Initial state: the tab named by the URL hash, else the one marked
    // aria-selected="true" in the HTML, else the first.
    var initial = tabForTarget(group, hashId()) ||
      tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] ||
      tabs[0];
    select(initial, { silent: true });
  }

  // Find the tab to open for an id. The id may be a tab, a panel, or any
  // element inside a panel (so deep links into hidden panels work).
  function tabForTarget(group, id) {
    var el = byId(id);
    if (!el) return null;
    for (var i = 0; i < group.tabs.length; i++) {
      var t = group.tabs[i];
      if (t === el) return t;
      var p = byId(t.getAttribute('aria-controls'));
      if (p && (p === el || p.contains(el))) return t;
    }
    return null;
  }

  function openHashTarget(scroll) {
    var id = hashId();
    if (!id) return;
    var changed = false;
    // Outer groups first, so nested tabs open top down.
    tabGroups.forEach(function (g) {
      var t = tabForTarget(g, id);
      if (t && t.getAttribute('aria-selected') !== 'true') { g.select(t); changed = true; }
    });
    var el = byId(id);
    if (el && (changed || scroll) && el.getAttribute('role') !== 'tab') {
      try { el.scrollIntoView({ block: 'start' }); } catch (e) { el.scrollIntoView(); }
    }
  }

  function initTabs(scope) {
    $all('[role="tablist"]', scope).forEach(safe(setupTablist));
  }

  function selectTab(id) {
    var done = false;
    tabGroups.forEach(function (g) {
      var t = tabForTarget(g, id);
      if (t) { g.select(t, { hash: true }); done = true; }
    });
    return done;
  }

  /* ---------- 4. reveal on scroll ---------- */

  var revealObserver = null;
  var revealActive = false;

  function revealSkip() {
    // Show everything at once when motion is unwanted, when the viewport is
    // very tall (headless full-page screenshots), when asked via ?noreveal,
    // or when the browser cannot observe intersections.
    return prefersReducedMotion() ||
      window.innerHeight > 2000 ||
      /[?&]noreveal\b/.test(window.location.search) ||
      !('IntersectionObserver' in window);
  }

  function inView(el) {
    var r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 0;
  }

  function show(el) {
    el.classList.add('is-in');
    if (revealObserver) revealObserver.unobserve(el);
  }

  function initReveal(scope) {
    var els = $all('[data-reveal]', scope).filter(function (el) { return !el.classList.contains('is-in'); });
    if (!els.length) return;

    if (revealSkip()) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) show(en.target);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
    }

    els.forEach(function (el) {
      var d = el.getAttribute('data-reveal-delay');
      if (d && /^\d+$/.test(d)) el.style.setProperty('--reveal-delay', d + 'ms');
      // Already on screen: mark it before the hiding class goes on, so
      // nothing that is visible at load ever flashes out.
      if (inView(el)) el.classList.add('is-in');
      else revealObserver.observe(el);
    });

    if (!revealActive) {
      revealActive = true;
      root.classList.add('reveal-on');
    }
  }

  // Elements inside a panel that was display:none never intersected.
  function revealWithin(scope) {
    if (!revealActive) return;
    $all('[data-reveal]', scope).forEach(function (el) {
      if (!el.classList.contains('is-in') && inView(el)) show(el);
    });
  }

  function revealAll() {
    $all('[data-reveal]').forEach(function (el) { el.classList.add('is-in'); });
    if (revealObserver) revealObserver.disconnect();
  }

  /* ---------- 5. copy buttons ---------- */

  var liveRegion = null;

  function announce(msg) {
    if (!liveRegion) {
      liveRegion = doc.createElement('div');
      liveRegion.className = 'sr-only';
      liveRegion.setAttribute('aria-live', 'polite');
      liveRegion.setAttribute('role', 'status');
      (doc.body || root).appendChild(liveRegion);
    }
    liveRegion.textContent = '';
    window.setTimeout(function () { liveRegion.textContent = msg; }, 30);
  }

  function copyText(text) {
    text = String(text == null ? '' : text);
    function fallback() {
      return new Promise(function (resolve, reject) {
        try {
          var ta = doc.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.top = '-1000px';
          ta.style.opacity = '0';
          doc.body.appendChild(ta);
          ta.select();
          var ok = doc.execCommand('copy');
          doc.body.removeChild(ta);
          if (ok) resolve(); else reject(new Error('copy refused'));
        } catch (e) { reject(e); }
      });
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(fallback);
    }
    return fallback();
  }

  function copySource(btn) {
    var sel = btn.getAttribute('data-copy-target');
    var src = null;
    if (sel) {
      try { src = doc.querySelector(sel); } catch (e) { src = null; }
    }
    if (!src) {
      var block = btn.closest('.codeblock');
      if (block) src = block.querySelector('pre');
    }
    if (src) return src.textContent.replace(/\n+$/, '');
    return btn.getAttribute('data-copy') || '';
  }

  function onCopyClick(e) {
    var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
    if (!btn) return;
    var text = copySource(btn);
    if (!text) return;
    var label = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', label);
    function flash(msg, ok) {
      btn.textContent = msg;
      btn.classList.toggle('is-copied', !!ok);
      announce(ok ? 'Copied to clipboard' : 'Copy failed');
      window.clearTimeout(btn.__t);
      btn.__t = window.setTimeout(function () {
        btn.textContent = label;
        btn.classList.remove('is-copied');
      }, 1600);
    }
    copyText(text).then(function () { flash('Copied', true); }, function () { flash('Press Ctrl+C', false); });
  }

  // A .codeblock-head with no button gets one. Authors can also write the
  // button by hand: <button class="copy-btn" type="button" data-copy>Copy</button>
  function initCopy(scope) {
    $all('.codeblock-head', scope).forEach(function (head) {
      if (head.querySelector('[data-copy]') || head.hasAttribute('data-no-copy')) return;
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'copy-btn';
      b.setAttribute('data-copy', '');
      b.textContent = 'Copy';
      var name = head.querySelector('.codeblock-name');
      if (name && name.textContent) b.setAttribute('aria-label', 'Copy ' + name.textContent.trim());
      head.appendChild(b);
    });
  }

  /* ---------- 6. syntax highlighter ----------
     Deliberately small. It works on plain text, escapes every piece it
     emits, and only ever wraps pieces in <span class="tok-*">.

     A rule: { t: token class suffix, re: regex source (no capture groups),
               pre: true  -> only counts at line start or after whitespace
                             (or a regex of characters allowed before it),
               lead: regex -> leading part of the match left unstyled }      */

  var STR_DQ = '"(?:[^"\\\\\\n]|\\\\.)*"';
  var STR_SQ = "'(?:[^'\\\\\\n]|\\\\.)*'";
  var NUM = '-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b';
  var NUM_PRE = /[\s:,\[({=]/;   // characters allowed right before a bare number

  var LANGS = {
    yaml: [
      { t: 'c', re: '#.*$', pre: true },
      { t: 'p', re: STR_DQ + '(?=[ \\t]*:(?:[ \\t]|$))' },
      { t: 's', re: STR_DQ + '|' + STR_SQ },
      { t: 'p', re: '^[ \\t]*(?:-[ \\t]+)*[A-Za-z_][\\w./-]*(?=[ \\t]*:(?:[ \\t]|$))', lead: /^[\s-]*/ },
      { t: 'k', re: '\\b(?:true|false|null)\\b' },
      { t: 'n', re: '-?\\b\\d+(?:\\.\\d+)?(?:ms|s|m|h|d|%)?\\b(?![.\\w-])', pre: NUM_PRE }
    ],
    json: [
      { t: 'c', re: '\\/\\/.*$' },
      { t: 'p', re: STR_DQ + '(?=\\s*:)' },
      { t: 's', re: STR_DQ },
      { t: 'k', re: '\\b(?:true|false|null)\\b' },
      { t: 'n', re: NUM }
    ],
    go: [
      { t: 'c', re: '\\/\\/.*$|\\/\\*[\\s\\S]*?\\*\\/' },
      { t: 's', re: STR_DQ + '|`[^`]*`|' + STR_SQ },
      { t: 'k', re: '\\b(?:break|case|chan|const|continue|default|defer|else|fallthrough|for|func|go|goto|if|import|interface|map|package|range|return|select|struct|switch|type|var|nil|true|false|iota)\\b' },
      { t: 'p', re: '\\b(?:string|bool|byte|rune|error|any|int|int8|int16|int32|int64|uint|uint8|uint16|uint32|uint64|float32|float64)\\b' },
      { t: 'n', re: NUM }
    ],
    sh: [
      { t: 'c', re: '#.*$', pre: true },
      { t: 's', re: STR_DQ + '|' + STR_SQ },
      { t: 'p', re: '\\$\\{[^}\\n]*\\}|\\$[A-Za-z_]\\w*|\\$[0-9@#?*!$-]' },
      { t: 'p', re: '--?[A-Za-z][\\w-]*', pre: true },
      { t: 'k', re: '\\b(?:if|then|else|elif|fi|for|while|do|done|case|esac|function|return|export|local|exit)\\b' },
      { t: 'n', re: NUM + '(?![.\\w-])', pre: NUM_PRE }
    ],
    cel: [
      { t: 'c', re: '\\/\\/.*$' },
      { t: 's', re: STR_DQ + '|' + STR_SQ },
      { t: 'p', re: '\\.[A-Za-z_]\\w*(?![\\w(])', lead: /^\./ },
      { t: 'k', re: '\\b(?:true|false|null|in|has|all|exists|exists_one|map|filter|size|matches|startsWith|endsWith|contains|duration|timestamp)\\b' },
      { t: 'n', re: NUM }
    ]
  };

  var ALIASES = {
    yml: 'yaml', jsonc: 'json', golang: 'go',
    bash: 'sh', shell: 'sh', zsh: 'sh', console: 'sh',
    rego: 'cel', expr: 'cel'
  };

  var compiled = {};

  function grammar(lang) {
    lang = String(lang || '').toLowerCase();
    lang = ALIASES[lang] || lang;
    if (!Object.prototype.hasOwnProperty.call(LANGS, lang)) return null;
    if (!compiled[lang]) {
      var rules = LANGS[lang];
      compiled[lang] = {
        rules: rules,
        re: new RegExp(rules.map(function (r) { return '(' + r.re + ')'; }).join('|'), 'gm')
      };
    }
    return compiled[lang];
  }

  // Returns safe HTML for the given source text. Unknown languages come back
  // escaped and otherwise untouched.
  function highlightText(text, lang) {
    text = String(text == null ? '' : text);
    var g = grammar(lang);
    if (!g) return escapeHtml(text);

    var out = '';
    var last = 0;
    var m;
    g.re.lastIndex = 0;
    while ((m = g.re.exec(text)) !== null) {
      if (m[0] === '') { g.re.lastIndex++; continue; }
      var rule = null;
      for (var i = 0; i < g.rules.length; i++) {
        if (m[i + 1] !== undefined) { rule = g.rules[i]; break; }
      }
      out += escapeHtml(text.slice(last, m.index));
      var tok = m[0];
      var ok = !!rule;
      if (ok && rule.pre && m.index > 0) {
        var before = rule.pre === true ? /\s/ : rule.pre;
        if (!before.test(text.charAt(m.index - 1))) ok = false;
      }
      if (!ok) {
        // Not a real token here (for example "#" inside a URL). Emit one
        // plain character and rescan from the next one.
        out += escapeHtml(tok.charAt(0));
        last = m.index + 1;
        g.re.lastIndex = last;
        continue;
      }
      var lead = '';
      if (rule.lead) {
        var lm = rule.lead.exec(tok);
        if (lm && lm[0]) { lead = lm[0]; tok = tok.slice(lead.length); }
      }
      out += escapeHtml(lead) + '<span class="tok-' + rule.t + '">' + escapeHtml(tok) + '</span>';
      last = m.index + m[0].length;
    }
    out += escapeHtml(text.slice(last));
    return out;
  }

  // Highlights one <pre class="code" data-lang="..."> (or its inner <code>).
  // Skips blocks that already contain markup, so hand-written .tok-* spans
  // are left alone. Safe to call more than once.
  function highlight(el, lang) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hasAttribute('data-highlighted')) return false;
    lang = lang || el.getAttribute('data-lang') || '';
    if (!grammar(lang)) return false;
    var target = el;
    if (el.children.length === 1 && el.children[0].tagName === 'CODE') target = el.children[0];
    if (target.children.length) return false;
    target.innerHTML = highlightText(target.textContent, lang);
    el.setAttribute('data-highlighted', '');
    return true;
  }

  function initHighlight(scope) {
    $all('pre[data-lang], code[data-lang]', scope).forEach(safe(function (el) { highlight(el); }));
  }

  /* ---------- 7. keyboard reach for scroll boxes ---------- */

  function initScrollBoxes(scope) {
    $all('.table-wrap, .scroll-x, pre.code', scope).forEach(function (box) {
      if (box.hasAttribute('tabindex')) return;
      if (box.scrollWidth <= box.clientWidth + 1) return;
      box.tabIndex = 0;
      if (box.tagName !== 'PRE' && !box.hasAttribute('role')) {
        var cap = box.querySelector('caption');
        var label = box.getAttribute('aria-label') || (cap && cap.textContent.trim()) || 'Scrollable content';
        box.setAttribute('role', 'region');
        box.setAttribute('aria-label', label);
      }
    });
  }

  /* ---------- 8. display settings ----------
     Two settings on <html>: data-contrast (aa | aaa) and data-color
     (full | mono). The inline script in <head> applies them before first
     paint; this keeps them in sync, saves changes and runs the control. */

  var DISPLAY = { contrast: ['aa', 'aaa'], color: ['full', 'mono'] };

  function stored(key) {
    try { return window.localStorage.getItem('site.' + key); } catch (e) { return null; }
  }

  function queryValue(key) {
    var m = new RegExp('[?&]' + key + '=([a-z]+)').exec(window.location.search || '');
    return m ? m[1] : null;
  }

  function validDisplay(key, v) {
    return DISPLAY[key].indexOf(v) !== -1 ? v : null;
  }

  function wantsMoreContrast() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-contrast: more)').matches); } catch (e) { return false; }
  }

  function displayGet() {
    return {
      contrast: validDisplay('contrast', root.getAttribute('data-contrast')) || 'aa',
      color: validDisplay('color', root.getAttribute('data-color')) || 'full'
    };
  }

  function syncDisplayControls() {
    var now = displayGet();
    $all('[data-display-set]').forEach(function (b) {
      var p = String(b.getAttribute('data-display-set')).split(':');
      b.setAttribute('aria-pressed', now[p[0]] === p[1] ? 'true' : 'false');
    });
  }

  // Site.display.set('contrast', 'aaa') or Site.display.set({ color: 'mono' }).
  // Saves the choice unless opts.save === false.
  function displaySet(key, value, opts) {
    var change = {};
    if (key && typeof key === 'object') { change = key; opts = value; } else { change[key] = value; }
    opts = opts || {};
    var before = displayGet();
    Object.keys(DISPLAY).forEach(function (k) {
      var v = validDisplay(k, change[k]);
      if (!v) return;
      root.setAttribute('data-' + k, v);
      if (opts.save !== false) {
        try { window.localStorage.setItem('site.' + k, v); } catch (e) { /* private mode */ }
      }
    });
    var now = displayGet();
    syncDisplayControls();
    if (now.contrast !== before.contrast || now.color !== before.color) {
      var ev;
      try { ev = new CustomEvent('site:displaychange', { detail: now }); } catch (e) { ev = null; }
      if (ev) doc.dispatchEvent(ev);
    }
    return now;
  }

  // Query beats storage beats the system preference. Same order as the
  // inline <head> script, repeated here for pages that lack it.
  function applyDisplay() {
    ['contrast', 'color'].forEach(function (k) {
      var v = validDisplay(k, queryValue(k)) || validDisplay(k, stored(k)) ||
        (k === 'contrast' && wantsMoreContrast() ? 'aaa' : DISPLAY[k][0]);
      root.setAttribute('data-' + k, v);
    });
  }

  var DISPLAY_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor"/></svg>';

  function displayRow(key, label, options) {
    return '<div class="display-row"><span class="display-row-label" id="display-' + key + '-label">' + label + '</span>' +
      '<div class="pill-group" role="group" aria-labelledby="display-' + key + '-label">' +
      options.map(function (o) {
        return '<button class="pill" type="button" data-display-set="' + key + ':' + o[0] + '" aria-pressed="false">' + o[1] + '</button>';
      }).join('') + '</div></div>';
  }

  // Pages carry the control in their header markup. If one does not, build it.
  function buildDisplayMenu() {
    var links = doc.querySelector('.site-header .site-links');
    var inner = doc.querySelector('.site-header-inner');
    if (!links && !inner) return null;
    var menu = doc.createElement('div');
    menu.className = 'display-menu';
    menu.setAttribute('data-display', '');
    menu.innerHTML =
      '<button class="display-btn" type="button" aria-expanded="false" aria-controls="display-panel">' +
      DISPLAY_ICON + '<span class="display-btn-label">Display</span></button>' +
      '<div class="display-panel" id="display-panel" role="group" aria-label="Display settings" hidden>' +
      displayRow('contrast', 'Contrast', [['aa', 'AA'], ['aaa', 'AAA']]) +
      displayRow('color', 'Color', [['full', 'Full'], ['mono', 'Mono']]) +
      '</div>';
    (links || inner).appendChild(menu);
    return menu;
  }

  function initDisplayMenu() {
    var menu = doc.querySelector('[data-display]') || buildDisplayMenu();
    if (!menu || menu.__siteDisplay) return;
    menu.__siteDisplay = true;
    var btn = menu.querySelector('.display-btn');
    var panel = menu.querySelector('.display-panel');
    if (!btn || !panel) return;
    /* Disclosure, not a menu: drop a stale aria-haspopup from older markup. */
    btn.removeAttribute('aria-haspopup');

    function isOpen() { return btn.getAttribute('aria-expanded') === 'true'; }
    function open() {
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
    }
    function close(refocus) {
      if (!isOpen()) return;
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (refocus) btn.focus();
    }

    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');

    btn.addEventListener('click', safe(function () {
      if (isOpen()) close(false); else open();
    }));
    panel.addEventListener('click', safe(function (e) {
      var b = e.target.closest ? e.target.closest('[data-display-set]') : null;
      if (!b) return;
      var p = String(b.getAttribute('data-display-set')).split(':');
      displaySet(p[0], p[1]);
    }));
    doc.addEventListener('keydown', safe(function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && isOpen()) {
        e.preventDefault();
        close(true);
      }
    }));
    // An outside click or tap closes the panel, and so does focus moving on.
    doc.addEventListener('pointerdown', safe(function (e) {
      if (isOpen() && !menu.contains(e.target)) close(false);
    }));
    doc.addEventListener('click', safe(function (e) {
      if (isOpen() && !menu.contains(e.target)) close(false);
    }));
    menu.addEventListener('focusout', safe(function (e) {
      if (isOpen() && e.relatedTarget && !menu.contains(e.relatedTarget)) close(false);
    }));

    syncDisplayControls();
    // ?display=open shows the panel on load (for screenshots).
    if (/[?&]display=open\b/.test(window.location.search)) open();
  }

  /* ---------- 9. external links ----------
     Safety net: a link to another site opens in a new tab, says so to
     screen readers, and gets the small corner mark (.ext). */

  var EXT_SKIP = '.card, .rows-link, .wordmark, .dg-adr, [data-no-ext]';

  function initExternalLinks(scope) {
    $all('a[href^="http"]', scope).forEach(function (a) {
      if (a.hasAttribute('data-ext')) return;
      if (!/^https?:$/.test(a.protocol) || a.host === window.location.host) return;
      a.setAttribute('data-ext', '');
      a.target = '_blank';
      var rel = (a.getAttribute('rel') || '').split(/\s+/).filter(Boolean);
      ['noopener', 'noreferrer'].forEach(function (t) { if (rel.indexOf(t) === -1) rel.push(t); });
      a.setAttribute('rel', rel.join(' '));
      if (!a.querySelector('.ext-note')) {
        var note = doc.createElement('span');
        note.className = 'sr-only ext-note';
        note.textContent = ' (opens in a new tab)';
        a.appendChild(note);
      }
      var block = a.querySelector('div, p, h1, h2, h3, h4, ul, ol, figure, img, svg');
      if (!block && !(a.matches && a.matches(EXT_SKIP))) a.classList.add('ext');
    });
  }

  /* ---------- boot ---------- */

  // Run every enhancement inside scope (default: whole document). Widgets
  // that inject HTML later call Site.init(theirContainer).
  function init(scope) {
    scope = scope || doc;
    safe(initHighlight)(scope);
    safe(initCopy)(scope);
    safe(initTabs)(scope);
    safe(initScrollBoxes)(scope);
    safe(initExternalLinks)(scope);
    safe(initReveal)(scope);
  }

  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    safe(initDisplayMenu)();
    safe(markNav)();
    init(doc);
    doc.addEventListener('click', safe(onCopyClick));
    window.addEventListener('hashchange', safe(function () { openHashTarget(true); }));
    window.addEventListener('beforeprint', safe(revealAll));
    window.addEventListener('resize', safe(function () { initScrollBoxes(doc); }));
    // The browser tried to scroll to the hash before hidden panels opened.
    safe(openHashTarget)(false);
  }

  window.Site = {
    init: init,
    highlight: highlight,
    highlightText: highlightText,
    escapeHtml: escapeHtml,
    copyText: copyText,
    selectTab: selectTab,
    revealAll: revealAll,
    prefersReducedMotion: prefersReducedMotion,
    display: { get: displayGet, set: displaySet }
  };

  // Runs right away, before DOMContentLoaded, so the mode is right even on a
  // page without the inline <head> script.
  safe(applyDisplay)();

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

