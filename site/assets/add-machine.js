/* Add a machine: which view shows (command, setup, gate, by-hand, new), the
   pool choice, the sample command and the marks on the setup steps. The
   states themselves (elm, elmStop, removing.*, removed.*) are app.js state. */
(function () {
  'use strict';

  var COMMAND = 'curl -fsSL https://muster.example/install/v0.9.0/add-machine.sh | sh -s -- SAMPLEONLYSAMPLEONLYSAMPLEONLY';
  var ENDINGS = ['22', '33', '44', '55', '66', '77'];
  var OAK = ['oak', 'birch', 'cedar', 'elm'];

  var body = document.body;
  var code = document.getElementById('add-command');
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

  function newCommand(said) {
    made = (made + 1) % ENDINGS.length;
    code.textContent = COMMAND + ENDINGS[made];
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

  document.addEventListener('click', function (ev) {
    var target = ev.target.closest ? ev.target.closest('[data-add-to], [data-new-command], [data-gate-done], [data-start-again]') : null;
    if (!target) { return; }
    if (target.hasAttribute('data-gate-done')) {
      /* the gate shows only while unfinished() names a machine */
      Proto.machineGone(unfinished());
    } else if (target.hasAttribute('data-start-again')) {
      /* elm as a machine nobody has added yet: nothing of it stays, neither a
         pause it was in the middle of, nor that it was removed. The page does
         not offer this while a removal of elm is unfinished: only that
         removal's own screen finishes it or takes it back. */
      Proto.machineGone('elm');
      Proto.set('removed.elm', '');
    } else if (target.hasAttribute('data-add-to')) {
      if (target.getAttribute('data-add-to') === choice) { return; }
      choice = target.getAttribute('data-add-to');
      /* a command is made for one pool: another pool gets another command */
      newCommand(false);
      try {
        history.replaceState(null, '', choice === 'oak' ? 'add-machine.html' : 'add-machine.html?pool=' + choice);
      } catch (e) { /* the address stays; the choice still holds for this visit */ }
      render();
    } else {
      newCommand(true);
    }
  });

  Proto.onChange(render);
}());
