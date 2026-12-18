/* First visit: the sample command (another one on request) and the marks on
   the setup steps. Everything else on the page is declarative state from
   app.js. */
(function () {
  'use strict';

  var COMMAND = 'curl -fsSL https://muster.example/install/v0.9.0/add-machine.sh | sh -s -- SAMPLEONLYSAMPLEONLYSAMPLEONLY';
  var ENDINGS = ['22', '33', '44', '55', '66', '77'];

  var code = document.getElementById('first-command');
  var note = document.getElementById('fv-new-note');
  var steps = document.getElementById('fv-steps');
  var made = 0;

  function showSteps() {
    var first = String(Proto.get('first', ''));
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

  document.getElementById('fv-new-command').addEventListener('click', function () {
    made = (made + 1) % ENDINGS.length;
    code.textContent = COMMAND + ENDINGS[made];
    note.hidden = false;
  });

  Proto.onChange(showSteps);
}());
