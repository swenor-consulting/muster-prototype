/* Hosted Muster prototype: the Live view of the sample pool oak.
   It replays a fixed loop of sample reports. A job's card changes place only
   when a report says so, and between two reports nothing moves. Nothing is
   fetched and nothing is kept. */
(function () {
  'use strict';

  var stage = document.getElementById('live-stage');
  if (!stage) { return; }

  var REPORT_SECONDS = 3;          // one sample report every 3 s
  var MOVE_MS = 900;
  var NOW = 14 * 3600 + 32 * 60;   // the sample's "now" is 14:32:00

  // job size: [processors, GB]
  var SIZES = { '2c-8g': [2, 8], '4c-16g': [4, 16], '1c-4g-browser': [1, 4], '4c-16g-docker': [4, 16] };
  // machine: [processors for jobs, GB for jobs]
  var MACHINES = { oak: [15, 58], birch: [7, 27], cedar: [7, 27] };
  // job: [job size, repository, workflow and job, GB in use once measured
  // (null: never measured), result at GitHub]
  var JOBS = {
    s1: ['4c-16g', 'acme/web', 'CI · e2e (shard 1)', 9.2, 'Passed'],
    s2: ['4c-16g', 'acme/web', 'CI · e2e (shard 2)', 10.1, 'Passed'],
    ab: ['4c-16g', 'acme/api', 'CI · build', 7.7, 'Passed'],
    u: ['2c-8g', 'acme/web', 'CI · unit', 4.1, 'Failed'],
    t: ['2c-8g', 'acme/api', 'CI · test', 5.3, 'Passed'],
    bs: ['1c-4g-browser', 'acme/web', 'CI · browser-smoke', 1.6, 'Passed'],
    db: ['2c-8g', 'acme/docs', 'Deploy · build', 5.0, 'Passed'],
    st: ['2c-8g', 'acme/web', 'CI · lint', 2.9, 'Passed'],
    w1: ['4c-16g', 'acme/web', 'CI · e2e (shard 3)', 6.4, 'Passed'],
    w2: ['4c-16g-docker', 'acme/api', 'CI · integration', null, 'Passed']
  };
  // The first picture is the sample's "right now", as on Jobs now.
  var FIRST = { waiting: ['w1', 'w2'], oak: ['s1', 's2', 'ab'], birch: ['u', 't', 'bs'], cedar: ['db', 'st'] };
  // One entry per report. "wait": a job of a size is seen waiting. "start":
  // it is starting on a machine. "run": GitHub gave it a job, so it has a
  // name. "end": the pool saw it finish. The last report leaves the first
  // picture again, so the loop has no jump.
  var STEPS = [
    ['end ab'], ['start w1 oak'], ['run st'], ['run w1'], ['end bs'], ['end s1'], ['start w2 oak'], ['run w2'],
    ['end u'], ['end db'], ['end s2'], ['start s1 oak'], ['run s1', 'start u birch'], ['run u', 'end st'],
    ['end w1'], ['start s2 oak'], ['run s2', 'start db cedar'], ['run db', 'start bs birch'], ['run bs'],
    ['end w2'], ['start ab oak'], ['run ab', 'end t'], ['start t birch'], ['run t'],
    ['start st cedar', 'wait w1'], ['wait w2']
  ];

  var places = { waiting: [], oak: [], birch: [], cedar: [] };
  var trays = { 'acme/web': { count: 0, job: null }, 'acme/api': { count: 0, job: null }, 'acme/docs': { count: 0, job: null } };
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var still = reduced;
  var quiet = false;
  var at = 0;
  var sinceReport = 0;
  var opened = Date.now();
  var lastReport = NOW;

  function byId(id) { return document.getElementById(id); }
  function all(sel) { return Array.prototype.slice.call(stage.querySelectorAll(sel)); }
  function node(tag, cls, kids) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    (kids || []).forEach(function (k) { n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return n;
  }
  function percent(part) { return (Math.round(part * 1000) / 10) + '%'; }
  function tenth(x) { return String(Math.round(x * 10) / 10); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function clock(t) {
    return 'today ' + two(Math.floor(t / 3600) % 24) + ':' + two(Math.floor(t / 60) % 60) + ':' + two(t % 60);
  }

  /* ---------- the picture's data ---------- */
  function make(key, state) {
    return { key: key, state: state, place: '', measured: state === 'running', recorded: false, drawn: '', el: node('li', 'chip') };
  }
  function find(key) {
    var found = null;
    Object.keys(places).forEach(function (name) {
      places[name].forEach(function (job) { if (job.key === key) { found = job; } });
    });
    return found;
  }
  function take(job) { places[job.place].splice(places[job.place].indexOf(job), 1); }
  function put(job, place) { job.place = place; places[place].push(job); }

  function apply(step) {
    var word = step.split(' '), job = find(word[1]);
    if (word[0] === 'wait') {
      put(make(word[1], 'waiting'), 'waiting');
    } else if (word[0] === 'start') {
      if (job) { take(job); } else { job = make(word[1], 'starting'); }
      job.state = 'starting';
      put(job, word[2]);
    } else if (word[0] === 'run') {
      job.state = 'running';
      job.measured = false;
    } else if (word[0] === 'end') {
      take(job);
      job.state = 'finished';
      var tray = trays[JOBS[job.key][1]];
      if (tray.job) { tray.job.el.remove(); }
      tray.job = job;
      tray.count += 1;
    }
  }

  /* What the report before left open arrives with this one: the first
     memory reading of a job that began to run, and the result of a job that
     finished. Until then the picture says so instead of drawing a zero. */
  function settle() {
    Object.keys(places).forEach(function (name) {
      places[name].forEach(function (job) { if (job.state === 'running') { job.measured = true; } });
    });
    Object.keys(trays).forEach(function (repo) { if (trays[repo].job) { trays[repo].job.recorded = true; } });
  }

  /* ---------- drawing ---------- */
  function miniBar(used, of) {
    if (used === null) { return node('span', 'bar mini unknown'); }
    var bar = node('span', 'bar mini', [node('span', 'used'), node('span', 'held')]);
    bar.firstChild.style.width = percent(used / of);
    bar.lastChild.style.width = percent(1 - used / of);
    return bar;
  }

  function fill(job) {
    var d = JOBS[job.key], gb = SIZES[d[0]][1], el = job.el;
    var now = job.state + (job.measured ? ' measured' : '') + (job.recorded ? ' recorded' : '');
    if (job.drawn === now) { return; }
    job.drawn = now;
    el.className = 'chip is-' + job.state;
    el.textContent = '';
    if (job.state === 'waiting') {
      el.appendChild(node('span', 'chip-top', [node('strong', '', ['A job we cannot name yet'])]));
      el.appendChild(node('span', '', ['asks for ', node('code', '', [d[0]])]));
      el.appendChild(node('span', 'chip-foot', ['waiting for room']));
      return;
    }
    if (job.state === 'starting') {
      el.appendChild(node('span', 'chip-top', [node('strong', '', ['Starting']), node('code', '', [d[0]])]));
      el.appendChild(node('span', '', ['no name yet · holds ' + gb + ' GB']));
      el.appendChild(node('span', 'chip-foot', [miniBar(null, gb), 'not measured yet']));
      return;
    }
    el.appendChild(node('span', 'chip-top', [node('strong', '', [d[1]]), node('code', '', [d[0]])]));
    el.appendChild(node('span', '', [d[2]]));
    if (job.state === 'running') {
      var known = job.measured && d[3] !== null;
      el.appendChild(node('span', 'chip-foot', [
        miniBar(known ? d[3] : null, gb),
        known ? d[3].toFixed(1) + ' of ' + gb + ' GB' : d[3] === null ? 'not measured' : 'not measured yet'
      ]));
    } else if (!job.recorded) {
      el.appendChild(node('span', 'chip-foot', [node('span', 'dot off', ['result not reported yet'])]));
    } else {
      el.appendChild(node('span', 'chip-foot', [node('span', 'dot ' + (d[4] === 'Passed' ? 'ok' : 'warn'), [d[4]])]));
    }
  }

  function seat(list, jobs) {
    jobs.forEach(function (job, i) {
      fill(job);
      if (list.children[i] !== job.el) { list.insertBefore(job.el, list.children[i] || null); }
    });
  }

  function drawMachine(name) {
    var box = byId('machine-' + name), has = MACHINES[name];
    var heldP = 0, heldG = 0, used = 0, measured = 0, running = 0, starting = 0;
    places[name].forEach(function (job) {
      var d = JOBS[job.key], size = SIZES[d[0]];
      heldP += size[0];
      heldG += size[1];
      if (job.state === 'running') { running += 1; } else { starting += 1; }
      if (job.state === 'running' && job.measured && d[3] !== null) { used += d[3]; measured += 1; }
    });
    var jobs = running + starting, out = jobs - measured;
    var bars = box.querySelectorAll('.bar');
    bars[0].children[0].style.width = percent(used / has[1]);
    bars[0].children[1].style.width = percent((heldG - used) / has[1]);
    bars[1].children[0].style.width = percent(heldP / has[0]);

    var memory;
    if (!jobs) {
      memory = 'nothing held · ' + has[1] + ' GB free';
    } else {
      memory = (measured ? tenth(used) + ' GB in use' : 'in use not measured') + ' · ' +
        heldG + ' of ' + has[1] + ' GB held · ' + (has[1] - heldG) + ' GB free';
    }
    box.querySelector('[data-live="memory"]').textContent = memory;
    box.querySelector('[data-live="processors"]').textContent = jobs
      ? heldP + ' of ' + has[0] + ' held · ' + (has[0] - heldP) + ' free'
      : 'nothing held · ' + has[0] + ' free';
    box.querySelector('[data-live="note"]').textContent = measured && out
      ? 'Memory in use leaves out ' + out + (out === 1 ? ' job' : ' jobs') + ' not measured'
      : '';
    var count = [];
    if (running) { count.push(running + ' running'); }
    if (starting) { count.push(starting + ' starting'); }
    box.querySelector('[data-live="jobs"]').textContent = count.length ? count.join(', ') : 'no jobs';
  }

  function sentence(past) {
    var running = 0, starting = 0, waiting = places.waiting.length;
    ['oak', 'birch', 'cedar'].forEach(function (name) {
      places[name].forEach(function (job) { if (job.state === 'running') { running += 1; } else { starting += 1; } });
    });
    var one = past ? 'was' : 'is', many = past ? 'were' : 'are';
    function part(n, doing, first) {
      if (!n) { return (first ? 'no job ' : 'none ') + one + ' ' + doing; }
      return n + (first ? (n === 1 ? ' job ' : ' jobs ') : ' ') + (n === 1 ? one : many) + ' ' + doing;
    }
    return part(running, 'running', true) + ', ' + part(starting, 'starting') + ' and ' + part(waiting, 'waiting') + '.';
  }

  function drawWords() {
    byId('live-sentence').textContent = quiet
      ? 'The site cannot tell what the pool is doing now. When it last heard from oak, ' + sentence(true)
      : 'Right now ' + sentence(false);
    var age = byId('live-age');
    age.className = quiet ? 'dot off' : 'dot ok';
    age.textContent = quiet ? 'Last picture: ' + clock(lastReport)
      : sinceReport ? 'Heard from oak ' + sinceReport + ' s ago' : 'Heard from oak just now';
  }

  function draw() {
    seat(byId('place-waiting'), places.waiting);
    ['oak', 'birch', 'cedar'].forEach(function (name) {
      seat(byId('place-' + name), places[name]);
      drawMachine(name);
    });
    var finished = 0;
    Object.keys(trays).forEach(function (repo) {
      var tray = trays[repo], list = byId('tray-' + repo.replace('/', '-'));
      if (tray.job) { seat(list, [tray.job]); }
      finished += tray.count;
      list.parentNode.querySelector('[data-live="tray-count"]').textContent =
        tray.count ? tray.count + (tray.count === 1 ? ' job' : ' jobs') : 'none yet';
    });
    byId('count-waiting').textContent = String(places.waiting.length);
    byId('count-finished').textContent = String(finished);
    drawWords();
  }

  /* ---------- motion: a card slides from where it was to where the report
     put it. Off when the device asks for less motion. ---------- */
  function remember() {
    all('.chip').forEach(function (el) { el.liveFrom = el.getBoundingClientRect(); });
  }
  function play() {
    var lane = byId('place-waiting').getBoundingClientRect();
    all('.chip').forEach(function (el) {
      var from = el.liveFrom, fresh = !from, to = el.getBoundingClientRect();
      el.liveFrom = null;
      if (fresh) { from = { left: lane.left - 90, top: lane.top + 30 }; }   // a new job comes in from the left
      var dx = from.left - to.left, dy = from.top - to.top;
      if (!fresh && Math.abs(dx) < 1 && Math.abs(dy) < 1) { return; }
      el.classList.add('is-moving');
      var move = el.animate([
        { transform: 'translate(' + dx + 'px, ' + dy + 'px)', opacity: fresh ? 0 : 1 },
        { transform: 'translate(0, 0)', opacity: 1 }
      ], { duration: MOVE_MS, easing: 'cubic-bezier(.3, .1, .2, 1)' });
      move.onfinish = move.oncancel = function () { el.classList.remove('is-moving'); };
    });
  }
  function stopMoving() {
    all('.chip').forEach(function (el) {
      if (el.getAnimations) { el.getAnimations().forEach(function (move) { move.finish(); }); }
    });
  }

  function report() {
    var moving = !still && typeof stage.animate === 'function';
    if (moving) { remember(); }
    settle();
    STEPS[at].forEach(apply);
    at = (at + 1) % STEPS.length;
    sinceReport = 0;
    lastReport = NOW + Math.floor((Date.now() - opened) / 1000);
    draw();
    if (moving) { play(); }
  }

  /* ---------- the pool goes quiet: the motion stops and the last picture
     stays, under its time ---------- */
  function setQuiet(on) {
    quiet = on;
    stage.classList.toggle('is-quiet', on);
    byId('live-quiet').hidden = !on;
    byId('live-proto-live').hidden = on;
    byId('live-proto-quiet').hidden = !on;
    byId('live-go-quiet').hidden = on;
    byId('live-come-back').hidden = !on;
    byId('live-motion').hidden = on || reduced;
    byId('live-rule').hidden = on;
    if (on) {
      stopMoving();
      Array.prototype.forEach.call(document.querySelectorAll('[data-live-last]'), function (n) {
        n.textContent = clock(lastReport);
      });
      drawWords();
    } else {
      report();
    }
  }

  function setStill(on) {
    still = on;
    stage.classList.toggle('is-still', on);
    if (on) { stopMoving(); }
    byId('live-motion').textContent = on ? 'Show with motion' : 'Show without motion';
  }

  byId('live-go-quiet').addEventListener('click', function () { setQuiet(true); });
  byId('live-come-back').addEventListener('click', function () { setQuiet(false); });
  byId('live-motion').addEventListener('click', function () { setStill(!still); });

  Object.keys(FIRST).forEach(function (name) {
    FIRST[name].forEach(function (key) {
      put(make(key, name === 'waiting' ? 'waiting' : key === 'st' ? 'starting' : 'running'), name);
    });
  });
  if (reduced) {
    stage.classList.add('is-still');
    byId('live-motion').hidden = true;
    byId('live-reduced').hidden = false;
  }
  draw();

  setInterval(function () {
    if (quiet) { return; }
    sinceReport += 1;
    // Like the real page, it asks again only while its tab is showing.
    if (sinceReport >= REPORT_SECONDS && !document.hidden) { report(); } else { drawWords(); }
  }, 1000);
}());
