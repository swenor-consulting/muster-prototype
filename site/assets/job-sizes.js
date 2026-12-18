/* Job sizes (oak): the list, "Fits on" worked out before a request is sent,
   and the requests the site may make: add, change and remove a size, and the
   wait target. A request changes nothing on the page until the pool reports
   it, which the prototype's own control stands in for. Sample data only. */
(function () {
  'use strict';

  var MOST = 12;                       // sizes a pool takes from the site
  var TOOLS = { browser: 'Browser testing', docker: 'Docker in its own small VM', own: 'Your own image' };
  var ENDING = { '': '', browser: '-browser', docker: '-docker' };
  var BASE = [
    { name: '2c-8g', p: 2, m: 8, tool: '', jobs: 812, running: 3, starting: 1, waiting: 0 },
    { name: '4c-16g', p: 4, m: 16, tool: '', jobs: 356, running: 3, starting: 0, waiting: 1 },
    { name: '1c-4g-browser', p: 1, m: 4, tool: 'browser', jobs: 36, running: 1, starting: 0, waiting: 0 },
    { name: '4c-16g-docker', p: 4, m: 16, tool: 'docker', jobs: 0, running: 0, starting: 0, waiting: 1 },
    { name: '8c-32g-tools', p: 8, m: 32, tool: 'own', jobs: 0, byHand: true }
  ];
  var FIRST_TRIES = [[2, 4], [1, 2], [8, 16], [2, 16], [6, 24], [3, 12], [1, 8]];

  var mode = { kind: 'idle' };         // which form is open: idle, add, change or remove
  var nameTyped = false;               // the owner changed the suggested name

  /* ---------- small helpers ---------- */
  function byId(id) { return document.getElementById(id); }
  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }
  function has(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function whole(field) {
    var text = String(field.value).trim();
    return /^\d+$/.test(text) ? Number(text) : NaN;
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function gets(p, m) { return plural(p, 'processor', 'processors') + ' · ' + m + ' GB'; }
  function listed(names, joiner) {
    if (names.length < 2) { return names.join(''); }
    return names.slice(0, -1).join(', ') + ' ' + joiner + ' ' + names[names.length - 1];
  }
  /* Text with `code` in it: a part that starts with ` is set as code. */
  function fill(box, parts) {
    box.textContent = '';
    parts.forEach(function (part) {
      if (part.charAt(0) === '`') { box.appendChild(make('code', '', part.slice(1))); } else { box.appendChild(document.createTextNode(part)); }
    });
  }

  /* ---------- the sample pool as the page knows it ---------- */
  function machines() {
    var list = [{ name: 'oak', p: 15, m: 58, docker: true }];
    if (!Proto.get('removed.birch')) { list.push({ name: 'birch', p: 7, m: 27, docker: false }); }
    if (!Proto.get('removed.cedar')) { list.push({ name: 'cedar', p: 7, m: 27, docker: false }); }
    if (String(Proto.get('elm', '')) === '6' && !Proto.get('removed.elm')) { list.push({ name: 'elm', p: 7, m: 27, docker: false }); }
    return list;
  }
  function madeHere() { return (Proto.get('sizes.made', []) || []).slice(); }
  function sizes() {
    var changed = Proto.get('sizes.changed', {}) || {};
    var list = BASE.map(function (s) {
      var c = has(changed, s.name) ? changed[s.name] : s;
      return { name: s.name, p: c.p, m: c.m, tool: s.tool, jobs: s.jobs, byHand: !!s.byHand,
        running: s.running || 0, starting: s.starting || 0, waiting: s.waiting || 0 };
    });
    madeHere().forEach(function (s) {
      list.push({ name: s.name, p: s.p, m: s.m, tool: s.tool, jobs: 0, fromSite: true, running: 0, starting: 0, waiting: 0 });
    });
    return list;
  }
  function find(name) {
    return sizes().filter(function (s) { return s.name === name; })[0] || null;
  }
  function target() { return Number(Proto.get('target.oak', 5)) || 5; }

  /* How many jobs of a size each machine holds when it runs nothing else. */
  function fits(p, m, tool) {
    return machines().map(function (machine) {
      if (tool === 'docker' && !machine.docker) { return { name: machine.name, count: 0, why: 'docker' }; }
      var count = Math.min(Math.floor(machine.p / p), Math.floor(machine.m / m));
      return { name: machine.name, count: count, why: count ? '' : 'small' };
    });
  }
  function split(found) {
    var pick = function (test) { return found.filter(test); };
    return {
      yes: pick(function (f) { return f.count > 0; }),
      docker: pick(function (f) { return f.why === 'docker'; }).map(function (f) { return f.name; }),
      small: pick(function (f) { return f.why === 'small'; }).map(function (f) { return f.name; })
    };
  }
  function notDocker(names) {
    return listed(names, 'and') + (names.length === 1 ? ' is' : ' are') + ' not set to run Docker jobs';
  }
  /* The sentence a form shows before anything is sent. */
  function fitSentence(p, m, tool) {
    var parts = split(fits(p, m, tool));
    if (parts.yes.length) {
      var text = 'Fits on ' + listed(parts.yes.map(function (f, i) {
        return f.name + ' (' + f.count + (i === 0 ? ' at once)' : ')');
      }), 'and') + '.';
      if (parts.small.length) { text += ' Does not fit on ' + listed(parts.small, 'or') + '.'; }
      if (parts.docker.length) {
        text += ' Not on ' + listed(parts.docker, 'or') + ': ' + (parts.docker.length === 1 ? 'it is' : 'they are') + ' not set to run Docker jobs.';
      }
      return { ok: true, text: text };
    }
    var able = machines().filter(function (machine) { return tool !== 'docker' || machine.docker; });
    var big = able.reduce(function (a, b) { return b.m > a.m ? b : a; }, able[0]);
    var whose = tool === 'docker' ? 'The machine set to run Docker jobs, ' + big.name + ', has '
      : 'Your biggest machine, ' + big.name + ', has ';
    var why = [];
    if (m > big.m) { why.push('You asked for ' + m + ' GB. ' + whose + big.m + ' GB for jobs. Choose ' + big.m + ' GB or less, or add a bigger machine.'); }
    if (p > big.p) {
      why.push('You asked for ' + p + ' processors. ' + whose + big.p + ' processors for jobs. Choose ' + big.p +
        ' or fewer, or add a bigger machine.');
    }
    return { ok: false, text: 'Fits on no machine. ' + why.join(' ') };
  }
  function showFit(box, line, answer, stopNote) {
    box.className = 'fit' + (answer.ok ? '' : ' stop');
    line.textContent = '';
    line.appendChild(make('span', answer.ok ? 'dot ok' : 'dot warn', answer.text + (answer.ok ? '' : ' ' + stopNote)));
  }

  /* ---------- the list ---------- */
  function nowText(s) {
    var parts = [];
    if (s.running) { parts.push(s.running + ' running'); }
    if (s.starting) { parts.push(s.starting + ' starting'); }
    if (s.waiting) { parts.push(s.waiting + ' waiting'); }
    return parts.join(', ');
  }
  function fitsCell(s) {
    var td = make('td');
    var parts = split(fits(s.p, s.m, s.tool));
    if (parts.yes.length) {
      parts.yes.forEach(function (f, i) {
        if (i) { td.appendChild(document.createTextNode(' ')); }
        td.appendChild(make('span', 'nowrap', f.name + ' ' + f.count + (i < parts.yes.length - 1 ? ' ·' : '')));
      });
      var total = parts.yes.reduce(function (sum, f) { return sum + f.count; }, 0);
      td.appendChild(make('span', 'sub', 'up to ' + total + ' at once'));
    } else {
      td.appendChild(make('span', 'dot warn', 'Fits on no machine'));
    }
    if (parts.small.length) { td.appendChild(make('span', 'sub', 'does not fit on ' + listed(parts.small, 'or'))); }
    if (parts.docker.length) { td.appendChild(make('span', 'sub', notDocker(parts.docker))); }
    return td;
  }
  function actionsCell(s, all, ask) {
    var td = make('td');
    if (ask) {
      if (ask.name === s.name) {
        td.appendChild(make('span', 'reason', 'Waiting for the pool to report what you asked for. This row shows what it last reported.'));
      }
      return td;
    }
    if (s.byHand) {
      td.appendChild(make('span', 'reason', 'Made by hand on the main machine, with your own image. ' +
        'The site does not change or remove such a size: do that on the main machine.'));
      return td;
    }
    var busy = nowText(s);
    var buttons = make('span', 'row');
    var notes = [];
    if (s.tool !== 'docker') {
      var change = make('button', 'btn small', 'Change');
      change.type = 'button';
      change.setAttribute('data-change', s.name);
      buttons.appendChild(change);
    } else {
      notes.push('No Change: a Docker size is not changed in place. Remove it and add a new one.');
    }
    if (busy) {
      notes.push('No Remove while a job of this size runs or waits: ' + busy + ' now.');
    } else if (all.length < 2) {
      notes.push('No Remove: a pool always keeps at least one job size.');
    } else {
      var remove = make('button', 'btn small', 'Remove');
      remove.type = 'button';
      remove.setAttribute('data-remove', s.name);
      buttons.appendChild(remove);
    }
    if (buttons.childNodes.length) { td.appendChild(buttons); }
    notes.forEach(function (note) { td.appendChild(make('span', 'reason', note)); });
    return td;
  }
  function showList(all, ask) {
    var body = byId('size-rows');
    body.textContent = '';
    all.forEach(function (s, i) {
      var tr = make('tr');
      var first = make('td');
      first.appendChild(make('strong', '', gets(s.p, s.m)));
      if (TOOLS[s.tool]) {
        first.appendChild(make('br'));
        first.appendChild(make('span', 'pill', TOOLS[s.tool]));
      }
      if (s.fromSite) { first.appendChild(make('span', 'sub', 'Added from the site')); }
      tr.appendChild(first);

      var second = make('td');
      var box = make('div', 'codeline');
      var code = make('code', '', 'runs-on: ' + s.name);
      code.id = 'size-line-' + i;
      var copy = make('button', 'btn small', 'Copy');
      copy.type = 'button';
      copy.setAttribute('data-copy', '#size-line-' + i);
      box.appendChild(code);
      box.appendChild(copy);
      second.appendChild(box);
      tr.appendChild(second);

      tr.appendChild(fitsCell(s));
      tr.appendChild(make('td', 'figure-cell', String(s.jobs).replace(/\B(?=(\d{3})+(?!\d))/g, ',')));
      tr.appendChild(actionsCell(s, all, ask));
      body.appendChild(tr);
    });
  }

  /* ---------- what was asked, and what the pool said ---------- */
  function toolWords(tool) { return TOOLS[tool] ? ', ' + TOOLS[tool] : ''; }
  function showPending(ask) {
    var title = byId('pending-title'), text = byId('pending-text');
    if (ask.kind === 'add') {
      title.textContent = 'Asked to add a size. Waiting for the pool to report it.';
      fill(text, ['You asked the main machine, oak, to add ', '`' + ask.name, ' (' + gets(ask.p, ask.m) + toolWords(ask.tool) +
        '). Until the pool reports it, the size is not in the list and no job can use it.']);
    } else if (ask.kind === 'change') {
      title.textContent = 'Asked to change a size. Waiting for the pool to report it.';
      fill(text, ['You asked the main machine, oak, to change ', '`' + ask.name, ' to ' + gets(ask.p, ask.m) +
        '. Until the pool reports it, the list shows the size as the pool last reported it.']);
    } else if (ask.kind === 'remove') {
      title.textContent = 'Asked to remove a size. Waiting for the pool to report it.';
      fill(text, ['You asked the main machine, oak, to remove ', '`' + ask.name,
        '. Until the pool reports that it is gone, it stays in the list and jobs can still use it.']);
    } else {
      title.textContent = 'Asked to change the target. Waiting for the pool to report it.';
      fill(text, ['You asked the main machine, oak, to set the target to ' + ask.minutes + ' min. Until the pool reports it, the target in force is ' +
        target() + ' min.']);
    }
  }
  function showOutcome(note) {
    var box = byId('outcome'), text = byId('outcome-text');
    var ask = note.ask;
    box.className = 'notice' + (note.kind === 'refused' ? ' warn' : '');
    if (note.kind === 'refused') {
      fill(text, ['The main machine, oak, refused the request and changed nothing. Its reason: changes from the site are turned off on the main machine. ' +
        'Your job sizes and the target are as they were, and jobs keep running. ' +
        'To go on, turn changes from the site on again on the main machine, then ask again.']);
    } else if (ask.kind === 'add') {
      fill(text, ['The pool reports the new size ', '`' + ask.name, '. To use it, put ', '`runs-on: ' + ask.name, ' in a workflow.']);
    } else if (ask.kind === 'change') {
      fill(text, ['The pool reports ', '`' + ask.name, ' with ' + gets(ask.p, ask.m) + '. Jobs that start from now on get these figures.']);
    } else if (ask.kind === 'remove') {
      fill(text, ['The pool reports that ', '`' + ask.name, ' is gone. A job that still asks for it waits at GitHub.']);
    } else {
      fill(text, ['The pool reports the new target: jobs start within ' + ask.minutes + ' min.']);
    }
  }

  /* ---------- the form to add a size ---------- */
  var addP = byId('add-p'), addM = byId('add-m'), addName = byId('add-name');
  function addTool() {
    var picked = document.querySelector('input[name="add-tool"]:checked');
    return picked ? picked.value : '';
  }
  function nameProblem(name, tool) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 45) {
      return 'A name uses small letters, digits and hyphens, and has at most 45 characters.';
    }
    if (find(name)) { return 'This pool already has a size named ' + name + '. Choose another name.'; }
    var gone = Proto.get('sizes.gone', {}) || {};
    if (has(gone, name) && gone[name] !== tool) {
      return 'The name ' + name + ' belonged to a size ' + (TOOLS[gone[name]] ? 'with ' + TOOLS[gone[name]] : 'without ready-made tools') +
        ' that was removed. A name keeps its tools: choose another name, or the same tools.';
    }
    return '';
  }
  function checkAdd() {
    var p = whole(addP), m = whole(addM), tool = addTool();
    var save = byId('add-save'), stop = byId('add-name-stop');
    var numbers = p >= 1 && m >= 1;
    if (numbers && !nameTyped) { addName.value = p + 'c-' + m + 'g' + ENDING[tool]; }
    var name = addName.value.trim();
    var answer = numbers ? fitSentence(p, m, tool)
      : { ok: false, text: 'Processors and memory are whole numbers, 1 or more.' };
    showFit(byId('add-fit'), byId('add-fit-text'), answer, numbers ? 'Add size stays off until the size fits somewhere.' : '');
    var problem = nameProblem(name, tool);
    stop.hidden = !problem;
    stop.textContent = '';
    stop.appendChild(make('span', 'dot warn', problem));
    byId('add-line').textContent = 'runs-on: ' + (name || '…');
    save.disabled = !answer.ok || !!problem;
    return save.disabled ? null : { kind: 'add', name: name, p: p, m: m, tool: tool };
  }
  function openAdd() {
    var taken = sizes().map(function (s) { return s.name; });
    var start = FIRST_TRIES.filter(function (t) { return taken.indexOf(t[0] + 'c-' + t[1] + 'g') < 0; })[0] || FIRST_TRIES[0];
    addP.value = start[0];
    addM.value = start[1];
    document.querySelector('input[name="add-tool"][value=""]').checked = true;
    nameTyped = false;
    open({ kind: 'add' }, byId('add-form'), addP);
    checkAdd();
  }
  ['input', 'change'].forEach(function (type) {
    byId('add-form').addEventListener(type, function (ev) {
      if (ev.target === addName) { nameTyped = addName.value.trim() !== ''; }
      checkAdd();
    });
  });
  byId('add-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var ask = checkAdd();
    if (ask) { send(ask); }
  });

  /* ---------- the form to change a size ---------- */
  var changeP = byId('change-p'), changeM = byId('change-m');
  function checkChange() {
    var s = find(mode.name);
    var p = whole(changeP), m = whole(changeM);
    var save = byId('change-save');
    if (!s) { save.disabled = true; return null; }
    var numbers = p >= 1 && m >= 1;
    var same = numbers && p === s.p && m === s.m;
    var answer = numbers ? fitSentence(p, m, s.tool)
      : { ok: false, text: 'Processors and memory are whole numbers, 1 or more.' };
    showFit(byId('change-fit'), byId('change-fit-text'), answer, numbers ? 'The change cannot be saved until the size fits somewhere.' : '');
    save.disabled = !answer.ok || same;
    return save.disabled ? null : { kind: 'change', name: s.name, p: p, m: m, tool: s.tool };
  }
  function openChange(name) {
    var s = find(name);
    if (!s) { return; }
    byId('change-name').textContent = s.name;
    byId('change-line').textContent = 'runs-on: ' + s.name;
    changeP.value = s.p;
    changeM.value = s.m;
    open({ kind: 'change', name: name }, byId('change-form'), changeP);
    checkChange();
  }
  byId('change-form').addEventListener('input', checkChange);
  byId('change-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var ask = checkChange();
    if (ask) { send(ask); }
  });

  /* ---------- removing a size ---------- */
  function openRemove(name) {
    var s = find(name);
    if (!s) { return; }
    byId('remove-name').textContent = s.name;
    byId('remove-line').textContent = 'runs-on: ' + s.name;
    byId('remove-used').textContent = s.jobs ? 'The pool saw ' + plural(s.jobs, 'job', 'jobs') + ' of this size finish in the last 7 days.'
      : 'The pool saw no job of this size finish in the last 7 days.';
    byId('remove-search').href = 'on-github.html?for=search&size=' + encodeURIComponent(s.name);
    open({ kind: 'remove', name: name }, byId('remove-panel'), byId('remove-go'));
  }
  byId('remove-go').addEventListener('click', function () {
    var s = find(mode.name);
    if (s) { send({ kind: 'remove', name: s.name, tool: s.tool }); }
  });

  /* ---------- the wait target ---------- */
  var targetField = byId('target-min');
  function checkTarget() {
    var minutes = whole(targetField);
    var good = minutes >= 1 && minutes <= 60;
    byId('target-save').disabled = !!Proto.get('sizes.ask') || !good || minutes === target();
    return good && minutes !== target() ? { kind: 'target', minutes: minutes } : null;
  }
  targetField.addEventListener('input', checkTarget);
  byId('target-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var ask = checkTarget();
    if (ask && !Proto.get('sizes.ask')) { send(ask); }
  });

  /* ---------- opening, sending, and the pool's answer ---------- */
  function open(next, panel, focus) {
    mode = next;
    Proto.set('sizes.note', '');
    show();
    panel.scrollIntoView({ block: 'nearest' });
    if (focus) { focus.focus(); }
  }
  function send(ask) {
    mode = { kind: 'idle' };
    Proto.set('sizes.note', '');
    Proto.set('sizes.ask', ask);
    byId('pending').scrollIntoView({ block: 'nearest' });
  }
  function settle(reported) {
    var ask = Proto.get('sizes.ask');
    if (!ask) { return; }
    if (reported) {
      var made = madeHere();
      var changed = JSON.parse(JSON.stringify(Proto.get('sizes.changed', {}) || {}));
      var gone = JSON.parse(JSON.stringify(Proto.get('sizes.gone', {}) || {}));
      if (ask.kind === 'add') {
        made.push({ name: ask.name, p: ask.p, m: ask.m, tool: ask.tool });
        delete gone[ask.name];
        Proto.set('sizeAdded', ask.name);
      } else if (ask.kind === 'change') {
        var mine = made.filter(function (s) { return s.name === ask.name; })[0];
        if (mine) { mine.p = ask.p; mine.m = ask.m; } else { changed[ask.name] = { p: ask.p, m: ask.m }; }
      } else if (ask.kind === 'remove') {
        made = made.filter(function (s) { return s.name !== ask.name; });
        gone[ask.name] = ask.tool;
        if (Proto.get('sizeAdded') === ask.name) { Proto.set('sizeAdded', made.length ? made[made.length - 1].name : ''); }
      } else {
        Proto.set('target.oak', String(ask.minutes));
      }
      Proto.set('sizes.made', made.length ? made : '');
      Proto.set('sizes.changed', Object.keys(changed).length ? changed : '');
      Proto.set('sizes.gone', Object.keys(gone).length ? gone : '');
    }
    Proto.set('sizes.note', { kind: reported ? 'reported' : 'refused', ask: ask });
    Proto.set('sizes.ask', '');
    byId('outcome').scrollIntoView({ block: 'nearest' });
  }
  byId('ask-report').addEventListener('click', function () { settle(true); });
  byId('ask-refuse').addEventListener('click', function () { settle(false); });
  byId('outcome-close').addEventListener('click', function () { Proto.set('sizes.note', ''); });
  byId('add-open').addEventListener('click', openAdd);
  document.addEventListener('click', function (ev) {
    var button = ev.target.closest ? ev.target.closest('[data-change], [data-remove], [data-cancel]') : null;
    if (!button) { return; }
    if (button.hasAttribute('data-cancel')) { mode = { kind: 'idle' }; show(); return; }
    if (button.hasAttribute('data-change')) { openChange(button.getAttribute('data-change')); } else { openRemove(button.getAttribute('data-remove')); }
  });

  /* ---------- drawing the page from the state ---------- */
  function show() {
    var ask = Proto.get('sizes.ask') || null;
    var note = Proto.get('sizes.note') || null;
    var all = sizes();
    var count = Proto.get('sizes.twelve') ? Math.max(MOST, all.length) : all.length;
    var full = count >= MOST;
    if (ask || (mode.kind === 'add' && full) || (mode.kind !== 'idle' && mode.kind !== 'add' && !find(mode.name))) { mode = { kind: 'idle' }; }

    var nowhere = all.filter(function (s) { return !split(fits(s.p, s.m, s.tool)).yes.length; }).map(function (s) { return s.name; });
    byId('lead').textContent = 'This pool has ' + count + ' job sizes, ' + (nowhere.length
      ? 'and ' + listed(nowhere, 'and') + (nowhere.length === 1 ? ' fits' : ' fit') + ' on no machine.'
      : 'and each fits on at least one machine.');

    byId('add-open').hidden = !!ask || mode.kind !== 'idle' || full;
    byId('add-full').hidden = !!ask || mode.kind !== 'idle' || !full;
    byId('add-form').hidden = mode.kind !== 'add';
    byId('change-form').hidden = mode.kind !== 'change';
    byId('remove-panel').hidden = mode.kind !== 'remove';
    byId('pending').hidden = !ask;
    if (ask) { showPending(ask); }
    byId('outcome').hidden = !note || !!ask;
    if (note && !ask) { showOutcome(note); }
    showList(all, ask);

    if (document.activeElement !== targetField) { targetField.value = target(); }
    targetField.disabled = !!ask;
    byId('target-hint').textContent = ask ? 'One request at a time: the target can be changed once the pool has answered the request above.'
      : 'A whole number of minutes from 1 to 60. The pool keeps the target; the site keeps none of its own.';
    checkTarget();
  }

  Proto.onChange(show);
}());
