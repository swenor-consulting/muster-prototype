/* Remove a pool: which pool the page is for (?pool=), the state of each
   machine's entry, and the README's steps copied into each entry. Nothing is
   removed here except a pool installed by hand, which the site takes off
   itself; every other entry opens remove-machine.html. */
(function () {
  'use strict';

  var POOLS = {
    oak: { main: 'oak', others: ['birch', 'cedar', 'elm'] },
    studio: { main: 'studio-1', others: ['studio-2'] }
  };
  var asked = /[?&]pool=(oak|studio)(?:&|$)/.exec(location.search);
  var id = asked ? asked[1] : 'oak';
  var pool = POOLS[id];

  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function has(n, attr, value) {
    var v = n.getAttribute(attr);
    return v === null || (' ' + v + ' ').indexOf(' ' + value + ' ') >= 0;
  }

  function inPool(name) {
    if (Proto.get('removed.' + name)) { return false; }
    return name !== 'elm' || String(Proto.get('elm', '')) === '6';
  }
  function status(name) {
    var st = String(Proto.get('rm.' + name, ''));
    if (Proto.get('removed.' + name)) { return 'removed'; }
    if (String(Proto.get('removing', '')) === name || (st !== '' && st !== 'cancelled')) { return 'unfinished'; }
    if (name === pool.main && pool.others.some(inPool)) { return 'wait'; }
    return 'in';
  }

  /* the README's steps: quoted once in the page, shown in every entry */
  all('[data-readme-of]').forEach(function (slot) {
    var source = document.getElementById('rp-readme-' + slot.getAttribute('data-readme-of'));
    if (source && source.content) { slot.appendChild(source.content.cloneNode(true)); }
  });

  function render() {
    var view = Proto.get('removed.' + pool.main) ? 'gone' : 'list';
    var next = null;

    document.body.setAttribute('data-p', id);
    document.body.setAttribute('data-v', view);
    document.title = (view === 'gone' ? 'Removed: ' : 'Remove the pool ') + Proto.poolName(id) + ' · Hosted Muster prototype';

    all('[data-name="pool"]').forEach(function (n) {
      n.setAttribute('data-pool-name', id);
      n.textContent = Proto.poolName(id);
    });
    all('[data-for], [data-in]').forEach(function (n) {
      var ok = has(n, 'data-for', id) && has(n, 'data-in', view);
      if (ok && n.hasAttribute('data-show-if')) { ok = Proto.holds(n.getAttribute('data-show-if')); }
      n.hidden = !ok;
    });

    all('.rp-list[data-for="' + id + '"] > li').forEach(function (li) {
      var name = li.getAttribute('data-machine');
      var st = status(name);
      li.className = st === 'removed' ? 'done' : st === 'unfinished' ? 'now' : st === 'wait' ? 'todo' : '';
      all('[data-when]', li).forEach(function (n) {
        n.hidden = !has(n, 'data-when', st);
        if (n.classList.contains('btn')) { n.classList.remove('primary'); }
      });
      /* the one main button: the first machine that can be removed next */
      if (!next && !li.hidden && (st === 'in' || st === 'unfinished')) {
        next = li.querySelector('.btn[data-when~="' + st + '"]');
      }
    });
    if (next) { next.classList.add('primary'); }
  }

  Proto.onChange(render);
}());
