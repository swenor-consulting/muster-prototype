/* Your pools: each card follows the one thing kept between screens, a
   machine added, paused or removed. Everything else is the sample as it
   starts. */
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

  Proto.onChange(function () {
    machineLine('oak');
    machineLine('studio');
    document.getElementById('pool-studio').classList.toggle('strong', !Proto.get('removed.studio-2'));
  });
})();
