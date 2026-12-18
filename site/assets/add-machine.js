/* Add a machine: which view shows (command, setup, gate, by-hand, new), the
   pool choice, the sample command and the marks on the setup steps. The
   states themselves (elm, elmStop, removing.*) are app.js state. */
(function () {
  'use strict';

  var COMMAND = 'curl -fsSL https://muster.example/install/v0.9.0/add-machine.sh | sh -s -- SAMPLEONLYSAMPLEONLYSAMPLEONLY';
  var ENDINGS = ['22', '33', '44', '55', '66', '77'];
  var LIFE = 900; /* seconds a command works for */
  var OAK = ['oak', 'birch', 'cedar', 'elm'];

  var body = document.body;
  var code = document.getElementById('add-command');
  var left = document.getElementById('add-left');
  var card = document.getElementById('am-command');
  var note = document.getElementById('am-new-note');
  var steps = document.getElementById('am-steps');
  var finish = document.getElementById('am-finish');
  var asked = /[?&]pool=(studio|new)(?:&|$)/.exec(location.search);
  var choice = asked ? asked[1] : 'oak';
  var made = 0;

  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  /* The machine of oak whose removal was started and is not finished, or ''.
     Only that closes oak to new commands: a removal in another pool does not. */
  function unfinished() {
    var open = OAK.filter(function (name) { return !!Proto.get('removing.' + name); });
    return open.length ? open[0] : '';
  }
  function view() {
    if (choice === 'studio') { return 'by-hand'; }
    if (choice === 'new') { return 'new'; }
    if (Number(Proto.get('elm', 0)) >= 1) { return 'setup'; }
    return unfinished() ? 'gate' : 'command';
  }

  /* A command that ran out adds no machine, so the controls that stand in for
     a machine using it go away with it (add-machine.css). */
  function ended(yes) {
    card.classList.toggle('is-ended', yes);
    if (yes) { body.setAttribute('data-ended', ''); } else { body.removeAttribute('data-ended'); }
  }

  function newCommand(said) {
    made = (made + 1) % ENDINGS.length;
    code.textContent = COMMAND + ENDINGS[made];
    left.setAttribute('data-countdown', String(LIFE));
    left.textContent = '15 min 00 s';
    ended(false);
    note.hidden = !said;
  }

  function render() {
    var n = Number(Proto.get('elm', 0));
    var stop = String(Proto.get('elmStop', ''));
    var items = steps.children, i;
    var name = unfinished() || 'birch';
    body.setAttribute('data-v', view());
    all('[data-gate-name]').forEach(function (node) { node.textContent = name; });
    all('[data-add-to]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-add-to') === choice));
    });
    for (i = 0; i < items.length; i++) {
      items[i].className = i < n ? 'done' : i > n ? 'todo' : stop === 'small' ? 'stopped' : 'now';
    }
    finish.setAttribute('href', 'remove-machine.html?machine=' + name);
  }

  /* the same changes as the report that ends a removal on remove-machine.html */
  function finishRemoval() {
    var name = unfinished();
    if (!name) { return; }
    Proto.set('removed.' + name, '1');
    ['rm.', 'rmHow.', 'paused.', 'resume.', 'removing.'].forEach(function (key) { Proto.set(key + name, ''); });
  }

  document.addEventListener('click', function (ev) {
    var target = ev.target.closest ? ev.target.closest('[data-add-to], [data-new-command], [data-run-out], [data-gate-done]') : null;
    if (!target) { return; }
    if (target.hasAttribute('data-gate-done')) {
      finishRemoval();
    } else if (target.hasAttribute('data-add-to')) {
      if (target.getAttribute('data-add-to') === choice) { return; }
      choice = target.getAttribute('data-add-to');
      /* a command is made for one pool: another pool gets another command */
      newCommand(false);
      try {
        history.replaceState(null, '', choice === 'oak' ? 'add-machine.html' : 'add-machine.html?pool=' + choice);
      } catch (e) { /* the address stays; the choice still holds for this visit */ }
      render();
    } else if (target.hasAttribute('data-run-out')) {
      left.setAttribute('data-countdown', '0');
      left.textContent = 'ended';
      note.hidden = true;
      ended(true);
    } else {
      newCommand(true);
    }
  });

  /* app.js counts the time left down; this only notices the end. */
  setInterval(function () {
    if (left.getAttribute('data-countdown') === '0' && !card.classList.contains('is-ended')) { ended(true); }
  }, 1000);

  Proto.onChange(render);
}());
