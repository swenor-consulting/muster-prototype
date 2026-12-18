/* Remove a machine: which machine the page is for (?machine=), which view of
   the removal shows, and the clicks that move it on. The states themselves
   (rm.*, rmHow.*, removing, removed.*, paused.*, resume.*) are app.js state. */
(function () {
  'use strict';

  /* What each machine has for jobs, and how many jobs of each size it holds
     when it runs nothing else: the same counts as on Machines. */
  var MACHINES = {
    'oak': { pool: 'oak', main: true, p: 15, gb: 58,
      fits: { '2c-8g': 7, '4c-16g': 3, '1c-4g-browser': 14, '4c-16g-docker': 3, '8c-32g-tools': 1 } },
    'birch': { pool: 'oak', p: 7, gb: 27, fits: { '2c-8g': 3, '4c-16g': 1, '1c-4g-browser': 6 } },
    'cedar': { pool: 'oak', p: 7, gb: 27, fits: { '2c-8g': 3, '4c-16g': 1, '1c-4g-browser': 6 } },
    'elm': { pool: 'oak', p: 7, gb: 27, fits: { '2c-8g': 3, '4c-16g': 1, '1c-4g-browser': 6 } },
    'studio-1': { pool: 'studio', main: true, byHand: true, p: 11, gb: 42, fits: { '2c-8g': 5, '4c-16g': 2 } },
    'studio-2': { pool: 'studio', p: 7, gb: 27, fits: { '2c-8g': 3, '4c-16g': 1 } }
  };
  var POOLS = {
    oak: { main: 'oak', machines: ['oak', 'birch', 'cedar', 'elm'], page: 'machines.html',
      sizes: ['2c-8g', '4c-16g', '1c-4g-browser', '4c-16g-docker', '8c-32g-tools'] },
    studio: { main: 'studio-1', machines: ['studio-1', 'studio-2'], page: 'studio-machines.html',
      sizes: ['2c-8g', '4c-16g'] }
  };
  var STEPS = ['ask', 'paused', 'idle', 'gone'];
  /* which step a view is waiting on */
  var WAITS = { asked: 1, jobs: 2, removal: 3, stuck: 3 };

  var asked = /[?&]machine=([\w-]+)/.exec(location.search);
  var m = asked && MACHINES[asked[1]] ? asked[1] : 'birch';
  var info = MACHINES[m];
  var pool = POOLS[info.pool];
  var fromPool = /[?&]from=pool(?:&|$)/.test(location.search);
  var busy = false;

  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function state(name) { return String(Proto.get(name + '.' + m, '')); }

  /* Several values at once, drawn once. */
  function update(changes) {
    busy = true;
    Object.keys(changes).forEach(function (name) { Proto.set(name, changes[name]); });
    busy = false;
    render();
  }

  function inPool(name) {
    if (Proto.get('removed.' + name)) { return false; }
    return name !== 'elm' || String(Proto.get('elm', '')) === '6';
  }
  function present() { return pool.machines.filter(inPool); }

  /* `removing` names one machine. When this one stops being it, another
     machine whose removal was started and is not finished takes its place. */
  function nextRemoving() {
    if (String(Proto.get('removing', '')) !== m) { return Proto.get('removing', ''); }
    var names = Object.keys(MACHINES).filter(function (name) {
      var st = String(Proto.get('rm.' + name, ''));
      return name !== m && !Proto.get('removed.' + name) && st !== '' && st !== 'cancelled';
    });
    return names.length ? names[0] : '';
  }

  function view() {
    var st = state('rm');
    if (Proto.get('removed.' + m)) { return 'gone'; }
    if (m === 'elm' && !inPool('elm')) { return 'absent'; }
    if (info.main && (info.byHand || present().length > 1)) { return 'main-first'; }
    if ((st === 'asked' || st === 'jobs') && state('resume') === 'asked') { return 'resume'; }
    return WAITS.hasOwnProperty(st) ? st : 'choose';
  }

  /* "Let it finish, then remove" is carried by the pause request, and Machines
     can report a pause or a resume as well. Follow what was reported there. */
  function follow() {
    var st = state('rm'), paused = state('paused');
    if (state('rmHow') !== 'finish' || (st !== 'asked' && st !== 'jobs')) { return false; }
    if (st === 'asked' && paused === 'yes') {
      update(named({ rm: 'jobs' }));
      return true;
    }
    if (paused === '') {
      var changes = named({ rm: 'cancelled', rmHow: '', resume: '' });
      changes.removing = nextRemoving();
      update(changes);
      return true;
    }
    return false;
  }

  /* { rm: 'jobs' } becomes { 'rm.birch': 'jobs' } */
  function named(short) {
    var out = {};
    Object.keys(short).forEach(function (name) { out[name + '.' + m] = short[name]; });
    return out;
  }

  function has(n, attr, value) {
    var v = n.getAttribute(attr);
    return v === null || (' ' + v + ' ').indexOf(' ' + value + ' ') >= 0;
  }

  function sum(names) {
    var total = { names: names, p: 0, gb: 0, fits: {} };
    names.forEach(function (name) {
      var one = MACHINES[name];
      total.p += one.p;
      total.gb += one.gb;
      pool.sizes.forEach(function (size) { total.fits[size] = (total.fits[size] || 0) + (one.fits[size] || 0); });
    });
    return total;
  }
  function cell(row, text, code) {
    var td = document.createElement('td');
    if (code) {
      var c = document.createElement('code');
      c.textContent = text;
      td.appendChild(c);
    } else {
      td.textContent = text;
    }
    row.appendChild(td);
  }
  function holds(id, columns) {
    var body = document.getElementById(id);
    if (!body) { return; }
    var rows = [['Machines', false, function (t) { return t.names.length ? t.names.length + ': ' + t.names.join(', ') : 'none'; }],
      ['For jobs', false, function (t) { return t.names.length ? t.p + ' processors, ' + t.gb + ' GB' : 'nothing'; }]];
    pool.sizes.forEach(function (size) {
      rows.push([size, true, function (t) { return t.fits[size] ? 'up to ' + t.fits[size] + ' at once' : 'none'; }]);
    });
    body.textContent = '';
    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      cell(tr, r[0], r[1]);
      columns.forEach(function (t) { cell(tr, r[2](t)); });
      body.appendChild(tr);
    });
  }

  function render() {
    if (busy || follow()) { return; }
    var v = view();
    var how = state('rmHow') || 'now';
    var here = present();
    var without = here.filter(function (name) { return name !== m; });

    document.body.setAttribute('data-m', m);
    document.body.setAttribute('data-v', v);
    document.title = (v === 'gone' ? m + ' removed' : 'Remove ' + m) + ' · ' + Proto.poolName(info.pool) + ' · Hosted Muster prototype';

    all('[data-name="machine"]').forEach(function (n) { n.textContent = m; });
    all('[data-name="main"]').forEach(function (n) { n.textContent = pool.main; });
    all('[data-name="pool"]').forEach(function (n) {
      n.setAttribute('data-pool-name', info.pool);
      n.textContent = Proto.poolName(info.pool);
    });

    all('[data-for], [data-in], [data-how]').forEach(function (n) {
      var ok = has(n, 'data-for', m) && has(n, 'data-in', v) && has(n, 'data-how', how);
      if (ok && n.hasAttribute('data-show-if')) { ok = Proto.holds(n.getAttribute('data-show-if')); }
      if (ok && n.hasAttribute('data-hide-if')) { ok = !Proto.holds(n.getAttribute('data-hide-if')); }
      n.hidden = !ok;
    });
    document.getElementById('rm-cancelled').hidden = !(v === 'choose' && state('rm') === 'cancelled');

    all('#rm-steps > li').forEach(function (li) {
      var i = STEPS.indexOf(li.getAttribute('data-step')), at = WAITS[v];
      li.className = at === undefined || i > at ? 'todo' : i < at ? 'done' : v === 'stuck' ? 'stopped' : 'now';
    });

    holds('rm-holds', [sum(here), sum(without)]);
    holds('rm-holds-left', [sum(here)]);

    all('[data-back]').forEach(function (a) {
      a.setAttribute('href', fromPool ? 'remove-pool.html?pool=' + info.pool : pool.page);
      if (a.getAttribute('data-back') === 'back') {
        a.textContent = fromPool ? 'Back to the pool\'s removal list' : 'Back to Machines';
      }
    });
  }

  function start(how) {
    var changes = named({ rmHow: how });
    changes.removing = m;
    if (how === 'finish' && state('paused') !== 'yes') {
      changes['rm.' + m] = 'asked';
      changes['paused.' + m] = 'asked';
      changes['resume.' + m] = '';
    } else {
      changes['rm.' + m] = how === 'finish' ? 'jobs' : 'removal';
    }
    update(changes);
  }

  var ACTIONS = {
    'now': function () { start('now'); },
    'report-paused': function () { update(named({ paused: 'yes', resume: '', rm: 'jobs' })); },
    'report-idle': function () { update(named({ rm: 'removal' })); },
    'report-stuck': function () { update(named({ rm: 'stuck' })); },
    'retry': function () { update(named({ rm: 'removal' })); },
    'resume': function () { update(named({ resume: 'asked' })); },
    'report-resumed': function () {
      var changes = named({ rm: 'cancelled', rmHow: '', paused: '', resume: '' });
      changes.removing = nextRemoving();
      update(changes);
    },
    'report-gone': function () {
      var changes = named({ removed: '1', rm: '', paused: '', resume: '' });
      changes.removing = nextRemoving();
      update(changes);
      window.scrollTo(0, 0);
    }
  };

  document.addEventListener('click', function (ev) {
    var target = ev.target.closest ? ev.target.closest('[data-do]') : null;
    if (target && ACTIONS[target.getAttribute('data-do')]) { ACTIONS[target.getAttribute('data-do')](); }
  });
  document.getElementById('rm-choice').addEventListener('submit', function (ev) {
    ev.preventDefault();
    start(ev.target.elements.how.value);
    window.scrollTo(0, 0);
  });

  Proto.onChange(render);
}());
