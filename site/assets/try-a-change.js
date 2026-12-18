/* Try a change: switches between prepared replay results for the sample as
   it starts (oak, birch and cedar, a target of 5 min). Nothing is computed
   from real jobs and nothing is kept: a reload forgets the answer, as the
   real page would. */
(function () {
  'use strict';

  var JOBS = '1,204';
  var NOW = '14:32';

  /* Waits in seconds. No prepared wait is longer than the target of 5 min,
     so no job waits past it, as it happened or replayed. */
  var ACTUAL = { longest: 250, nine: 20 };
  var MORE_MACHINE = {
    small: { longest: 95, nine: 12 },
    large: { longest: 40, nine: 9 }
  };
  /* More memory in a machine: [from this many GB added, result], smallest
     first. Below the first step the replay shows the waits as they happened. */
  var MORE_MEMORY = {
    small: [[5, { longest: 225, nine: 20 }], [21, { longest: 205, nine: 19 }]],
    large: [[6, { longest: 215, nine: 20 }], [22, { longest: 190, nine: 18 }]]
  };
  var MACHINES = [
    { name: 'oak', shape: 'large', processors: 15, forJobs: 58, all: '16 processors and 64 GB' },
    { name: 'birch', shape: 'small', processors: 7, forJobs: 27, all: '8 processors and 32 GB' },
    { name: 'cedar', shape: 'small', processors: 7, forJobs: 27, all: '8 processors and 32 GB' }
  ];

  function byId(id) { return document.getElementById(id); }
  var form = byId('replay-form');
  if (!form) { return; }
  var shape = byId('shape'), memMachine = byId('mem-machine'), memGb = byId('mem-gb');
  var asked = 0; /* Only the answer to the latest request is drawn. */

  function wait(seconds) {
    var m = Math.floor(seconds / 60), s = seconds % 60;
    return (m ? m + ' min' : '') + (m && s ? ' ' : '') + (s || !m ? s + ' s' : '');
  }
  function machine(name) {
    for (var i = 0; i < MACHINES.length; i += 1) { if (MACHINES[i].name === name) { return MACHINES[i]; } }
    return null;
  }
  function kind() { return form.querySelector('input[name="kind"]:checked').value; }

  function set(id, text, cls) {
    var n = byId(id);
    n.textContent = text;
    if (cls !== undefined) { n.className = cls; }
  }

  function clearAfter(text) {
    ['after-past', 'after-longest', 'after-nine'].forEach(function (id) { set(id, text, 'pending'); });
    set('after-head', 'Replayed with the change');
    set('result-head', 'The last 7 days, as they happened');
    byId('result-basis').hidden = true;
    byId('next-machine').hidden = true;
    byId('next-memory').hidden = true;
    byId('result-fresh').firstChild.nodeValue = 'As it happened: from oak\'s own job records. ';
  }
  function reset() {
    asked += 1;
    clearAfter('not replayed yet');
    byId('form-error').hidden = true;
    set('result-sentence', 'Pick a change above to fill in the second column.', '');
  }

  /* What the owner picked, as the replay request would carry it. */
  function scenario() {
    if (kind() === 'machine') {
      var like = machine(shape.value);
      return {
        label: 'one more machine like ' + like.name,
        result: MORE_MACHINE[like.shape],
        basis: 'Replayed with one more machine that has what ' + like.name + ' has for jobs: ' + like.processors +
          ' processors and ' + like.forJobs + ' GB.',
        machine: like
      };
    }
    var gb = Number(memGb.value);
    if (!(gb >= 1 && gb <= 512) || Math.floor(gb) !== gb) { return null; }
    var m = machine(memMachine.value), result = ACTUAL;
    MORE_MEMORY[m.shape].forEach(function (step) { if (gb >= step[0]) { result = step[1]; } });
    return {
      label: gb + ' GB more memory in ' + m.name,
      result: result,
      basis: m.name + ' replayed with ' + m.forJobs + ' GB + ' + gb + ' GB = ' + (m.forJobs + gb) + ' GB for jobs.'
    };
  }

  function sentence(s) {
    if (s.result === ACTUAL) {
      return 'With ' + s.label + ', the replay shows the same waits as it happened. That change would not have helped these jobs.';
    }
    return 'With ' + s.label + ', no job would have waited past your target of 5 min, and none did as it happened.' +
      ' The longest wait would have been ' + wait(s.result.longest) + ' instead of ' + wait(ACTUAL.longest) + '.';
  }

  function draw(s) {
    var r = s.result;
    set('result-head', 'The last 7 days with ' + s.label);
    set('after-head', 'Replayed with ' + s.label);
    set('result-sentence', sentence(s), 'answer');
    set('after-past', '0 of ' + JOBS, '');
    set('after-longest', wait(r.longest), r.longest < ACTUAL.longest ? 'better' : '');
    set('after-nine', wait(r.nine), r.nine < ACTUAL.nine ? 'better' : '');
    set('result-basis', s.basis + ' Both columns count the same ' + JOBS + ' jobs; the replay left none out.');
    byId('result-basis').hidden = false;
    byId('result-fresh').firstChild.nodeValue = 'oak answered at ' + NOW + ' today; the page keeps the answer only while it is open. ';
    if (s.machine) {
      set('next-machine-note', 'A machine like ' + s.machine.name + ' has ' + s.machine.all + ' in all.');
      byId('next-machine').hidden = false;
    } else {
      byId('next-memory').hidden = false;
    }
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var s = scenario();
    if (!s) { reset(); byId('form-error').hidden = false; memGb.focus(); return; }
    asked += 1;
    var mine = asked;
    clearAfter('waiting for oak');
    set('result-sentence', 'Asked oak to replay the last 7 days with ' + s.label + '. Waiting for its answer.', '');
    setTimeout(function () { if (mine === asked) { draw(s); } }, 700);
  });

  /* Touching a row's fields picks that row; any change drops the old answer. */
  [shape, memMachine, memGb].forEach(function (field) {
    function pick() {
      var radio = form.querySelector('input[name="kind"][value="' + field.getAttribute('data-kind') + '"]');
      if (!radio.checked) { radio.checked = true; reset(); }
    }
    field.addEventListener('focus', pick);
    field.addEventListener('input', function () { pick(); reset(); });
  });
  Array.prototype.forEach.call(form.querySelectorAll('input[name="kind"]'), function (radio) {
    radio.addEventListener('change', reset);
  });
})();
