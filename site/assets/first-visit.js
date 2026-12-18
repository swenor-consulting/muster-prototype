/* First visit: the sample command (another one on request), the marks on the
   setup steps, and the mark of each Connect GitHub attempt. Everything else
   on the page is declarative state from app.js. */
(function () {
  'use strict';

  var COMMAND = 'curl -fsSL https://muster.example/install/v0.9.0/add-machine.sh | sh -s -- SAMPLEONLYSAMPLEONLYSAMPLEONLY';
  var ENDINGS = ['22', '33', '44', '55', '66', '77'];

  var code = document.getElementById('first-command');
  var note = document.getElementById('fv-new-note');
  var steps = document.getElementById('fv-steps');
  var connect = document.getElementById('fv-connect');
  var again = document.getElementById('fv-again');
  var made = 0;

  function standIn(mark) { return 'on-github.html?for=first&try=' + encodeURIComponent(mark); }
  /* A mark no other attempt has, whenever and in whichever tab it began. */
  function newMark() {
    var parts = crypto.getRandomValues(new Uint32Array(2));
    return parts[0].toString(36) + parts[1].toString(36);
  }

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
    again.setAttribute('href', standIn(Proto.get('firstTry', '')));
  }

  /* Each Connect GitHub is an attempt of its own. Its mark is kept here and
     goes into the stand-in's address, so a stand-in left open from an attempt
     that ended cannot bring GitHub's return to a later one. The address is set
     before the browser follows it. */
  connect.addEventListener('click', function () {
    var mark = newMark();
    Proto.set('firstTry', mark);
    Proto.set('first', 'at-github');
    connect.setAttribute('href', standIn(mark));
  });

  document.getElementById('fv-new-command').addEventListener('click', function () {
    made = (made + 1) % ENDINGS.length;
    code.textContent = COMMAND + ENDINGS[made];
    note.hidden = false;
  });

  Proto.onChange(showSteps);
}());
