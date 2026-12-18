/* Your pools: each card follows the one thing kept between screens, a
   machine added, paused or removed; a pool whose main machine is removed is
   gone from the page. Everything else is the sample as it starts. */
(function () {
  'use strict';

  var POOLS = {
    oak: { main: 'oak', others: ['birch', 'cedar'], silent: [] },
    studio: { main: 'studio-1', others: ['studio-2'], silent: ['studio-2'] }
  };

  function setText(id, value) {
    var n = document.getElementById(id);
    if (n) { n.textContent = value; }
  }

  function machineLine(id) {
    var pool = POOLS[id];
    var names = [pool.main + ' (main machine)'];
    var total = 1, ready = 1;
    var others = pool.others.filter(function (name) { return !Proto.get('removed.' + name); });
    /* elm is in the pool exactly while elm is 6: its removal clears elm. */
    if (id === 'oak' && String(Proto.get('elm', '')) === '6') { others.push('elm'); }
    others.forEach(function (name) {
      var note = '';
      total += 1;
      if (pool.silent.indexOf(name) >= 0) {
        note = ' (not answering)';
      } else {
        ready += 1;
        if (Proto.get('removing.' + name)) {
          note = ' (removal not finished)';
        } else if (Proto.get('paused.' + name) === 'yes') {
          note = ' (paused)';
        }
      }
      names.push(name + note);
    });
    var count = total === 1 ? '1 machine, ready'
      : ready === total ? total + ' machines, all ready'
        : total + ' machines, ' + ready + ' ready';
    setText(id + '-count', count);
    setText(id + '-names', names.join(' · '));
  }

  /* The sentence the page opens with, and where its one main button adds a
     machine: to oak while oak is there, else to studio, else to a new pool. */
  function lead() {
    var oak = !Proto.get('removed.oak'), studio = !Proto.get('removed.studio-1');
    var silent = studio && !Proto.get('removed.studio-2');
    var needs = oak && silent ? 'Both pools need you: oak has a question for you, and studio has a machine that stopped answering.'
      : oak ? 'One pool needs you: oak has a question for you.' + (studio ? ' studio has no open problem.' : '')
        : silent ? 'One pool needs you: studio has a machine that stopped answering.'
          : studio ? 'No pool needs you.' : 'You have no pool. Adding a machine starts one.';
    var gone = oak && studio ? '' : oak ? ' studio is removed from this site.'
      : studio ? ' oak is removed from this site.' : ' oak and studio are removed from this site.';
    setText('pools-lead', needs + gone);
    document.getElementById('pools-add').setAttribute('href',
      oak ? 'add-machine.html' : studio ? 'add-machine.html?pool=studio' : 'add-machine.html?pool=new');
  }

  Proto.onChange(function () {
    machineLine('oak');
    machineLine('studio');
    lead();
    document.getElementById('pool-studio').classList.toggle('strong', !Proto.get('removed.studio-2'));
  });
})();
