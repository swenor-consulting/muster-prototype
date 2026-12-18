/* Hosted Muster prototype: shared page frame and click-through state.
   Plain browser script, no build. A click-through for feedback, not a
   simulation: the little it keeps between screens is in this browser's
   localStorage, and nothing is sent anywhere. */
(function () {
  'use strict';

  var REPO = 'swenor-consulting/muster-prototype';
  var STORE = 'muster-prototype-v3';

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
      problems: function () { return get('nearlyDismissed') ? 0 : 1; },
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
      problems: function () { return get('removed.studio-2') ? 0 : 1; },
      problemsKnown: true
    }
  };
  var TABS = [['machines', 'Machines'], ['jobs-now', 'Jobs now'], ['history', 'History'],
    ['job-sizes', 'Job sizes'], ['github', 'GitHub']];

  /* ---------- state ---------- */
  /* Kept between screens: only what the three flows that cross screens need.
       adding a machine                        elm, elmStop
       the first visit and the GitHub stand-in first, firstTry
       a removal, with the pause it is made of rm.*, rmHow.*, removing.*,
                                               removed.*, paused.*, resume.*
     Every other name is this page's own: it lasts until the page is left or
     loaded again, and no other screen sees it.
     Only a screen that names a flow in <body data-keeps> reads or changes
     what that flow keeps, and that goes for this file's frame as well. On
     every other screen a kept name is one more name of the page's own, so the
     screen and its frame show the sample as it starts. */
  var FLOWS = {
    machines: /^(?:elm|elmStop|(?:rm|rmHow|removing|removed|paused|resume)\.[\w-]+)$/,
    first: /^(?:first|firstTry)$/
  };
  var flow = FLOWS[document.body.getAttribute('data-keeps')];
  function kept(name) { return !!flow && flow.test(name); }

  /* Every open tab shares the one kept record. A change is made to the record
     as it is stored now, not as this tab read it when it opened, so a tab left
     open cannot bring back what "Start over" in another tab removed. */
  function stored() {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return null; }
  }
  var state = stored() || {}; /* kept between screens */
  var here = {};              /* this page only */
  var listeners = [];
  function refresh() {
    var now = stored();
    if (now) { state = now; } /* no storage (private mode): keep what this tab has */
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode: keep in memory */ }
  }
  function get(name, fallback) {
    var from = kept(name) ? state : here;
    return Object.prototype.hasOwnProperty.call(from, name) ? from[name] : fallback;
  }
  /* Returns whether the name is one that is kept, so the record needs saving. */
  function put(name, value) {
    var keep = kept(name), to = keep ? state : here;
    if (value === null || value === undefined || value === '') { delete to[name]; } else { to[name] = value; }
    return keep;
  }
  function set(name, value) {
    refresh();
    if (put(name, value)) { save(); }
    apply();
  }
  function reset() {
    state = {};
    here = {};
    try { localStorage.removeItem(STORE); } catch (e) { /* nothing kept */ }
    apply();
  }
  /* A machine left its pool: the one change, for every screen that reports it.
     elm then starts again from nothing, so it can be added once more. */
  function machineGone(name) {
    refresh();
    ['rm.', 'rmHow.', 'paused.', 'resume.', 'removing.'].forEach(function (key) { delete state[key + name]; });
    state['removed.' + name] = '1';
    if (name === 'elm') { delete state.elm; delete state.elmStop; }
    save();
    apply();
  }
  /* An address can hand a page a value of its own, the way GitHub's return
     address does: github.html?show=org2=returned. Nothing kept is set so. */
  location.search.replace(/[?&]show=([\w.-]+)=([\w-]+)/g, function (all, name, value) {
    if (!FLOWS.machines.test(name) && !FLOWS.first.test(name)) { here[name] = value; }
    return all;
  });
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
     separates alternatives. A name is letters, digits, `_` and `.`, with
     single hyphens only between them (`removed.studio-2`). */
  function holds(expr) {
    return expr.split('|').some(function (alt) {
      return alt.split(',').every(function (cond) {
        cond = cond.trim();
        var m = /^([\w.]+(?:-[\w.]+)*)\s*(!=|>=|<=|=|>|<)\s*(.*)$/.exec(cond);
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
    var keep = false;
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
      keep = put(name, value) || keep;
    });
    if (keep) { save(); }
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
      n.textContent = String(p ? p.problems() : totalProblems());
    });
    frame();
    listeners.forEach(function (fn) { fn(); });
  }
  function totalProblems() {
    return Object.keys(POOLS).reduce(function (sum, id) { return sum + POOLS[id].problems(); }, 0);
  }

  /* ---------- the page frame ---------- */
  var body = document.body;
  var screen = body.getAttribute('data-screen') || document.title;
  var poolId = body.getAttribute('data-pool');
  var tab = body.getAttribute('data-tab');
  var account = body.getAttribute('data-account') || 'mira';
  var signedOut = body.hasAttribute('data-signed-out');
  /* What this screen keeps between screens, said in its own box. */
  var KEEPS = {
    machines: 'Kept between screens: a machine you add, pause or remove. Add a machine, Machines, Your pools, ' +
      'the removal screens and the problem about a removed machine follow it. Once a pool\'s main machine is ' +
      'removed, Your pools and Account show the pool as gone, while the bar at the top and the pool\'s own ' +
      'screens keep showing it. The job counts under the tabs and every other screen show the sample as it starts.',
    first: 'Kept between screens: how far the first visit is, on First visit and the GitHub stand-in.'
  };

  function feedbackUrl() {
    var title = 'Feedback: ' + screen;
    /* The page's file and the sample's own parameters only: a local preview's
       address holds a path on the visitor's disk, and an address can carry
       anything. */
    var known = location.search.slice(1).split('&').filter(function (pair) {
      return /^(?:pool|machine|for|from|show|repo|job|line|size|try)=[\w.%:+\/=-]{1,80}$/.test(pair);
    });
    var text = 'Screen: ' + screen + '\nPage: site/' + (location.pathname.split('/').pop() || 'index.html') +
      (known.length ? '?' + known.join('&') : '') +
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
      el('span', { text: ' No pool here is real, and nothing you click reaches a machine or GitHub.' }),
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
      var count = POOLS[poolId].problems();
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
    var count = p.problems();
    var parts = [el('strong', { class: 'strip-answer', text: p.answer }), el('span', { text: p.counts })];
    if (count) {
      parts.push(el('a', { class: 'strip-needs', href: p.pages.problems,
        text: 'This pool needs you: ' + count + ' open ' + (count === 1 ? 'problem' : 'problems') }));
    } else {
      parts.push(el('span', { text: 'No open problems' }));
    }
    parts.push(el('span', { class: 'strip-heard', text: 'Heard from ' + p.main + ' 4 s ago' }));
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

  function about() {
    var keeps = KEEPS[body.getAttribute('data-keeps')];
    return el('div', { class: 'proto proto-about', 'data-proto': '' }, [
      el('span', { class: 'proto-tag', text: 'About this prototype' }),
      ' A click-through for feedback, not a simulation. ' +
      (keeps ? keeps + ' Everything else you click here' : 'What you click here') +
      ' lasts until you leave or reload this screen, and no other screen follows it. Time limits are stated in ' +
      'words: no command or code here runs out, and nothing counts down. The command that adds a machine and ' +
      'the codes are made up and work nowhere. Text marked From the README is real Muster: its commands are ' +
      'for your own machines, and this prototype gives them no Copy button.'
    ]);
  }

  function frame() {
    all('.proto-banner, .topbar, .strip, .proto-about, .page-foot').forEach(function (n) { n.remove(); });
    var main = document.querySelector('main');
    var before = [banner()];
    if (!body.hasAttribute('data-no-frame')) { before.push(topbar()); }
    if (poolId && tab !== 'live') { before.push(strip()); }
    before.reverse().forEach(function (n) { body.insertBefore(n, body.firstChild); });
    if (main) {
      body.appendChild(about());
      body.appendChild(footer());
    }
  }

  /* ---------- clicks, forms, copy, clocks ---------- */
  document.addEventListener('click', function (ev) {
    var target = ev.target.closest ? ev.target.closest('[data-copy], [data-set]') : null;
    all('details.menu[open]').forEach(function (d) { if (!d.contains(ev.target)) { d.removeAttribute('open'); } });
    if (!target || target.tagName === 'FORM') { return; }
    if (target.hasAttribute('data-copy')) {
      var source = document.querySelector(target.getAttribute('data-copy'));
      var text = !source ? '' : /^(INPUT|TEXTAREA)$/.test(source.tagName) ? source.value : source.textContent;
      var say = function (said) {
        var old = target.textContent;
        target.textContent = said;
        setTimeout(function () { target.textContent = old; }, 1500);
      };
      /* "Copied" only once the browser says so; otherwise the text is selected for copying by hand */
      var byHand = function () {
        if (source && source.select) { source.select(); } else if (source) { getSelection().selectAllChildren(source); }
        say('Not copied: text selected');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text.trim()).then(function () { say('Copied'); }, byHand);
      } else { byHand(); }
    }
    if (target.hasAttribute('data-set')) { runSet(target.getAttribute('data-set')); }
  });
  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (form.hasAttribute && form.hasAttribute('data-set')) {
      ev.preventDefault();
      runSet(form.getAttribute('data-set'));
    }
  });

  /* A page's own state ends when the page is left. Back or Forward can bring
     a page back as it was left, with what was clicked on it, so it is loaded
     again; and the browser is asked not to put typed text back in a field. */
  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted) { location.reload(); }
  });
  all('form, input, textarea, select').forEach(function (n) { n.setAttribute('autocomplete', 'off'); });

  /* another tab changed or cleared the record */
  window.addEventListener('storage', function (ev) {
    if (ev.key === null || ev.key === STORE) { refresh(); apply(); }
  });

  window.Proto = {
    get: get, set: set, reset: reset, apply: apply, holds: holds, poolName: poolName, machineGone: machineGone,
    /* read the kept record as it is stored now, and draw it */
    sync: function () { refresh(); apply(); },
    onChange: function (fn) { listeners.push(fn); fn(); },
    feedbackUrl: feedbackUrl
  };

  apply();
}());
