/* First visit: the sample command (kept across reloads, replaced on request,
   ended when its time runs out) and the marks on the setup steps. Everything
   else on the page is declarative state from app.js. */
(function () {
  'use strict';

  var COMMAND = 'curl -fsSL https://muster.example/install/v0.9.0/add-machine.sh | sh -s -- SAMPLEONLYSAMPLEONLYSAMPLEONLY';
  var ENDINGS = ['22', '33', '44', '55', '66', '77'];
  var LIFE = 900; /* seconds a command works for */

  var code = document.getElementById('first-command');
  var left = document.getElementById('first-left');
  var card = document.getElementById('fv-command');
  var note = document.getElementById('fv-new-note');
  var steps = document.getElementById('fv-steps');
  var opened = false;

  function now() { return Math.floor(Date.now() / 1000); }
  function clock(seconds) {
    var m = Math.floor(seconds / 60), s = seconds % 60;
    return m + ' min ' + (s < 10 ? '0' : '') + s + ' s';
  }

  /* `firstCmd` is "N:seconds": which sample command, and when it was made. */
  function command() {
    var m = /^(\d+):(\d+)$/.exec(String(Proto.get('firstCmd', '')));
    return m ? { n: Number(m[1]) % ENDINGS.length, made: Number(m[2]) } : null;
  }
  function remaining(c) { return c ? Math.max(0, LIFE - (now() - c.made)) : 0; }
  function make() {
    var old = command();
    Proto.set('firstCmd', ((old ? old.n + 1 : 0) % ENDINGS.length) + ':' + now());
  }

  function showCommand() {
    var c = command(), seconds = remaining(c);
    code.textContent = COMMAND + ENDINGS[c ? c.n : 0];
    card.classList.toggle('is-ended', seconds === 0);
    if (seconds) {
      left.setAttribute('data-countdown', String(seconds));
      left.textContent = clock(seconds);
    }
  }

  function showSteps(first) {
    var n = Number(first), items = steps.children, i;
    for (i = 0; i < items.length; i++) {
      items[i].className = i < n ? 'done' : i === n ? 'now' : 'todo';
    }
    var open = {
      1: !first || n < 5,
      2: first === '5' || first === 'at-github' || first === 'github-lost' || first === 'github-back',
      3: first === 'github-back' || first === 'offered' || first === 'ran'
    };
    Array.prototype.forEach.call(document.querySelectorAll('ol.big-steps > li'), function (li) {
      li.classList.toggle('fv-open', !!open[li.getAttribute('data-step')]);
    });
  }

  document.addEventListener('click', function (ev) {
    var target = ev.target.closest ? ev.target.closest('[data-new-command], [data-run-out]') : null;
    if (!target) { return; }
    if (target.hasAttribute('data-run-out')) {
      var c = command();
      note.hidden = true;
      Proto.set('firstCmd', (c ? c.n : 0) + ':' + (now() - LIFE));
      return;
    }
    make();
    note.hidden = false;
  });

  /* app.js counts the time left down; this only notices the end. */
  setInterval(function () {
    if (left.getAttribute('data-countdown') === '0') { card.classList.add('is-ended'); }
  }, 1000);

  Proto.onChange(function () {
    var first = String(Proto.get('first', ''));
    /* A new account sees a command when the page opens: one is made if there
       is none, or if the one before ran out while the page was closed. */
    if (!first && (!command() || (!opened && !remaining(command())))) {
      opened = true;
      make();
      return;
    }
    opened = true;
    showCommand();
    showSteps(first);
  });
}());
