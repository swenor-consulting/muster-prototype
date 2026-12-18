/* Hosted Muster prototype: shared page frame and click-through state.
   Plain browser script, no build. Everything it keeps is in this browser's
   localStorage; nothing is sent anywhere. */
(function () {
  'use strict';

  var REPO = 'swenor-consulting/muster-prototype';
  var STORE = 'muster-prototype-v1';

  /* ---------- sample pools (one owner, two pools) ---------- */
  var POOLS = {
    oak: {
      main: 'oak',
      pages: {
        machines: 'machines.html', 'jobs-now': 'jobs-now.html', history: 'history.html',
        'job-sizes': 'job-sizes.html', github: 'github.html', problems: 'problems.html', live: 'live.html'
      },
      answer: 'The pool is full',
      counts: '7 running · 1 starting · 2 waiting',
      problems: function (s) { return s.nearlyDismissed ? 0 : 1; },
      problemsKnown: true
    },
    studio: {
      main: 'studio-1',
      pages: {
        machines: 'studio-machines.html', 'jobs-now': 'studio-jobs-now.html', history: 'studio-history.html',
        'job-sizes': 'studio-job-sizes.html', github: 'studio-github.html', problems: 'studio-problems.html',
        live: 'studio-live.html'
      },
      answer: 'No job has waited past your target',
      counts: '2 running · 0 starting · 1 waiting',
      problems: function (s) { return s['removed.studio-2'] ? 0 : 1; },
      problemsKnown: true
    }
  };
  var TABS = [['machines', 'Machines'], ['jobs-now', 'Jobs now'], ['history', 'History'],
    ['job-sizes', 'Job sizes'], ['github', 'GitHub']];

  /* ---------- state ---------- */
  /* Every open tab shares one stored record. A change is made to the record
     as it is stored now, not as this tab read it when it opened, so a tab left
     open cannot bring back what "Start over" in another tab removed. */
  function stored() {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return null; }
  }
  var state = stored() || {};
  var listeners = [];
  function refresh() {
    var now = stored();
    if (now) { state = now; } /* no storage (private mode): keep what this tab has */
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode: keep in memory */ }
  }
  function get(name, fallback) {
    return Object.prototype.hasOwnProperty.call(state, name) ? state[name] : fallback;
  }
  function set(name, value) {
    refresh();
    if (value === null || value === undefined || value === '') { delete state[name]; } else { state[name] = value; }
    save();
    apply();
  }
  function reset() {
    state = {};
    try { localStorage.removeItem(STORE); } catch (e) { /* nothing kept */ }
    apply();
  }
  function poolName(id) { return get('poolName.' + id, id); }

  /* ---------- small helpers ---------- */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') { node.textContent = attrs[k]; } else { node.setAttribute(k, attrs[k]); }
    });
    (children || []).forEach(function (c) { node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return node;
  }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* A condition is `name`, `!name`, or `name OP value` with OP one of
     = != >= <= > <. Several conditions joined by `,` must all hold; `|`
     separates alternatives. */
  function holds(expr) {
    return expr.split('|').some(function (alt) {
      return alt.split(',').every(function (cond) {
        cond = cond.trim();
        var m = /^([\w.-]+)\s*(!=|>=|<=|=|>|<)\s*(.*)$/.exec(cond);
        if (!m) {
          return cond.charAt(0) === '!' ? !get(cond.slice(1).trim()) : !!get(cond);
        }
        var have = get(m[1], ''), want = m[3].trim();
        var a = Number(have || 0), b = Number(want);
        switch (m[2]) {
          case '=': return String(have) === want;
          case '!=': return String(have) !== want;
          case '>=': return a >= b;
          case '<=': return a <= b;
          case '>': return a > b;
          default: return a < b;
        }
      });
    });
  }

  /* `data-set="a=1; b=@#input; c=+1; d="`: literal, value of a form field,
     increment, or clear. */
  function runSet(spec) {
    refresh();
    spec.split(';').forEach(function (part) {
      var i = part.indexOf('=');
      if (i < 0) { return; }
      var name = part.slice(0, i).trim(), value = part.slice(i + 1).trim();
      if (!name) { return; }
      if (value.charAt(0) === '@') {
        var field = document.querySelector(value.slice(1));
        value = field ? String(field.value).trim() : '';
      } else if (value === '+1') {
        value = Number(get(name, 0)) + 1;
      }
      if (value === '') { delete state[name]; } else { state[name] = value; }
    });
    save();
    apply();
  }

  /* ---------- applying state to the page ---------- */
  function apply() {
    all('[data-show-if]').forEach(function (n) { n.hidden = !holds(n.getAttribute('data-show-if')); });
    all('[data-hide-if]').forEach(function (n) { n.hidden = holds(n.getAttribute('data-hide-if')); });
    all('[data-text]').forEach(function (n) {
      if (!n.hasAttribute('data-text-default')) { n.setAttribute('data-text-default', n.textContent); }
      n.textContent = String(get(n.getAttribute('data-text'), n.getAttribute('data-text-default')));
    });
    all('[data-pool-name]').forEach(function (n) { n.textContent = poolName(n.getAttribute('data-pool-name')); });
    all('[data-problem-count]').forEach(function (n) {
      var p = POOLS[n.getAttribute('data-problem-count')];
      n.textContent = String(p ? p.problems(state) : totalProblems());
    });
    frame();
    listeners.forEach(function (fn) { fn(state); });
  }
  function totalProblems() {
    return Object.keys(POOLS).reduce(function (sum, id) { return sum + POOLS[id].problems(state); }, 0);
  }

  /* ---------- the page frame ---------- */
  var body = document.body;
  var screen = body.getAttribute('data-screen') || document.title;
  var poolId = body.getAttribute('data-pool');
  var tab = body.getAttribute('data-tab');
  var account = body.getAttribute('data-account') || 'mira';
  var signedOut = body.hasAttribute('data-signed-out');
  var heard = 4;

  function feedbackUrl() {
    var title = 'Feedback: ' + screen;
    var text = 'Screen: ' + screen + '\nPage: ' + location.href.split('#')[0] +
      '\n\nWhat I expected:\n\nWhat I saw instead, or what I would change:\n';
    return 'https://github.com/' + REPO + '/issues/new?labels=feedback&title=' +
      encodeURIComponent(title) + '&body=' + encodeURIComponent(text);
  }

  function menu(label, items, cls) {
    var list = el('div', { class: 'menu-items' }, items);
    return el('details', { class: 'menu ' + (cls || '') }, [el('summary', { text: label }), list]);
  }

  function banner() {
    var again = el('button', { type: 'button', class: 'proto-link', text: 'Start over' });
    again.addEventListener('click', function () { reset(); location.href = 'index.html'; });
    return el('div', { class: 'proto-banner', role: 'note', 'data-proto': '' }, [
      el('strong', { text: 'Prototype: sample data.' }),
      el('span', { text: ' Nothing here is real, and nothing you click reaches a machine or GitHub.' }),
      el('span', { class: 'proto-banner-links' }, [
        el('a', { href: 'guide.html', text: 'Guide to every part' }),
        again,
        el('a', { href: feedbackUrl(), class: 'proto-feedback', target: '_blank', rel: 'noopener', text: 'Feedback on this screen' })
      ])
    ]);
  }

  function topbar() {
    var left = [el('a', { class: 'brand', href: signedOut ? 'index.html' : 'pools.html', text: 'MUSTER' })];
    var right = [];
    if (!signedOut && !body.hasAttribute('data-no-pools')) {
      var choices = [el('a', { href: 'pools.html', text: 'All pools' })];
      Object.keys(POOLS).forEach(function (id) {
        var link = el('a', { href: POOLS[id].pages.machines, text: poolName(id) });
        if (id === poolId) { link.setAttribute('aria-current', 'true'); }
        choices.push(link);
      });
      choices.push(el('a', { href: 'add-machine.html?pool=new', text: '+ New pool' }));
      left.push(menu(poolId ? poolName(poolId) : 'All pools', choices, 'pool-chooser'));
    }
    if (poolId) {
      var nav = el('nav', { class: 'tabs', 'aria-label': 'Pool' });
      TABS.forEach(function (t) {
        var a = el('a', { href: POOLS[poolId].pages[t[0]], text: t[1] });
        if (t[0] === tab) { a.setAttribute('aria-current', 'page'); }
        nav.appendChild(a);
      });
      left.push(nav);
      var live = el('a', { class: 'live-button', href: POOLS[poolId].pages.live, text: 'Live view' });
      if (tab === 'live') { live.setAttribute('aria-current', 'page'); }
      right.push(live);
      var count = POOLS[poolId].problems(state);
      var pill = el('a', { class: 'pill' + (count ? ' dark' : ''), href: POOLS[poolId].pages.problems, text: 'Problems ' + count });
      if (tab === 'problems') { pill.setAttribute('aria-current', 'page'); }
      right.push(pill);
    } else if (!signedOut && !body.hasAttribute('data-no-pools')) {
      var totalCount = totalProblems();
      right.push(el('a', { class: 'pill' + (totalCount ? ' dark' : ''), href: 'pools.html', text: 'Problems ' + totalCount }));
    }
    if (!signedOut) {
      right.push(menu(account, [
        el('a', { href: 'account.html', text: 'Account' }),
        el('a', { href: 'messages.html', text: 'Messages' }),
        el('a', { href: 'index.html', text: 'Sign out' })
      ], 'account-menu'));
    }
    return el('header', { class: 'topbar' }, [el('div', { class: 'topbar-left' }, left), el('div', { class: 'topbar-right' }, right)]);
  }

  function strip() {
    var p = POOLS[poolId];
    var count = p.problems(state);
    var parts = [el('strong', { class: 'strip-answer', text: p.answer }), el('span', { text: p.counts })];
    if (count) {
      parts.push(el('a', { class: 'strip-needs', href: p.pages.problems,
        text: 'This pool needs you: ' + count + ' open ' + (count === 1 ? 'problem' : 'problems') }));
    } else {
      parts.push(el('span', { text: 'No open problems' }));
    }
    parts.push(el('span', { class: 'strip-heard', 'data-heard': p.main, text: 'Heard from ' + p.main + ' ' + heard + ' s ago' }));
    return el('div', { class: 'strip', role: 'status' }, parts);
  }

  function footer() {
    return el('footer', { class: 'page-foot', 'data-proto': '' }, [
      el('span', { text: 'Prototype of Hosted Muster. Sample data only. ' }),
      el('a', { href: feedbackUrl(), target: '_blank', rel: 'noopener', text: 'Feedback on this screen (' + screen + ')' }),
      el('span', { text: ' · ' }),
      el('a', { href: 'guide.html', text: 'Guide to every part' })
    ]);
  }

  function frame() {
    all('.proto-banner, .topbar, .strip, .page-foot').forEach(function (n) { n.remove(); });
    var main = document.querySelector('main');
    var before = [banner()];
    if (!body.hasAttribute('data-no-frame')) { before.push(topbar()); }
    if (poolId && tab !== 'live') { before.push(strip()); }
    before.reverse().forEach(function (n) { body.insertBefore(n, body.firstChild); });
    if (main) { body.appendChild(footer()); }
  }

  /* ---------- clicks, forms, copy, clocks ---------- */
  document.addEventListener('click', function (ev) {
    var target = ev.target.closest ? ev.target.closest('[data-copy], [data-set]') : null;
    all('details.menu[open]').forEach(function (d) { if (!d.contains(ev.target)) { d.removeAttribute('open'); } });
    if (!target || target.tagName === 'FORM') { return; }
    if (target.hasAttribute('data-copy')) {
      var source = document.querySelector(target.getAttribute('data-copy'));
      var text = !source ? '' : /^(INPUT|TEXTAREA)$/.test(source.tagName) ? source.value : source.textContent;
      var done = function () {
        var old = target.textContent;
        target.textContent = 'Copied';
        setTimeout(function () { target.textContent = old; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text.trim()).then(done, done);
      } else { done(); }
    }
    if (target.hasAttribute('data-set')) { runSet(target.getAttribute('data-set')); }
  });
  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (form.hasAttribute && form.hasAttribute('data-set')) {
      ev.preventDefault();
      runSet(form.getAttribute('data-set'));
      var go = form.getAttribute('data-go');
      if (go) { location.href = go; }
    }
  });

  function clock(seconds) {
    var m = Math.floor(seconds / 60), s = seconds % 60;
    return m + ' min ' + (s < 10 ? '0' : '') + s + ' s';
  }
  setInterval(function () {
    heard = heard >= 30 ? 1 : heard + 1;
    all('[data-heard]').forEach(function (n) {
      if (n.hasAttribute('data-heard-stopped')) { return; }
      n.textContent = 'Heard from ' + n.getAttribute('data-heard') + ' ' + heard + ' s ago';
    });
    all('[data-countdown]').forEach(function (n) {
      var left = Math.max(0, Number(n.getAttribute('data-countdown')) - 1);
      n.setAttribute('data-countdown', String(left));
      n.textContent = left ? clock(left) : 'ended';
    });
  }, 1000);

  /* another tab changed or cleared the record */
  window.addEventListener('storage', function (ev) {
    if (ev.key === null || ev.key === STORE) { refresh(); apply(); }
  });

  window.Proto = {
    get: get, set: set, reset: reset, apply: apply, holds: holds, poolName: poolName,
    onChange: function (fn) { listeners.push(fn); fn(state); },
    feedbackUrl: feedbackUrl
  };

  apply();
}());
