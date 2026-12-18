/* History (oak): cost from the owner's own price, and the filter on the list
   of finished jobs. Sample data only. */
(function () {
  'use strict';

  var MACHINES = 3;           // the sample pool: oak, birch, cedar
  var JOBS = 1204;            // jobs the pool saw finish in the 7 days
  var MINUTES = 5310;         // their minutes
  var GITHUB_SUM = 48.78;     // the same minutes at GitHub's public prices (table on the page)

  function byId(id) { return document.getElementById(id); }
  function money(value) {
    return '$' + value.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  /* A small amount reads better in cents. */
  function small(value) {
    if (value >= 1) { return money(value); }
    var cents = value * 100;
    return (cents >= 10 ? cents.toFixed(1) : cents.toFixed(2)) + ' cents';
  }

  /* ---------- cost: nothing until the owner has typed a price ---------- */
  function showCost() {
    var price = Number(Proto.get('price.oak', ''));
    var field = byId('price');
    if (!(price > 0)) {
      if (document.activeElement !== field) { field.value = ''; }
      return;
    }
    if (document.activeElement !== field) { field.value = String(Proto.get('price.oak')); }

    var month = MACHINES * price;
    var week = month * 7 / 30;
    byId('lead-cost').textContent = money(week);
    byId('cost-week').textContent = 'About ' + money(week);
    byId('cost-minute').textContent = small(week / MINUTES);
    byId('cost-job').textContent = small(week / JOBS);
    byId('cost-basis').textContent = 'Your figure: ' + money(price) + ' a month for one machine. ' + MACHINES +
      ' machines in the pool now × ' + money(price) + ' = ' + money(month) + ' a month. 7 of 30 days of that is ' +
      money(week) + ', shared over 5,310 job minutes and 1,204 jobs.';

    var gap = Math.round((week - GITHUB_SUM) * 100) / 100;
    var verdict;
    if (gap < 0) {
      verdict = 'By these figures your machines cost about ' + money(-gap) + ' less than GitHub-hosted runners for these 7 days: ' +
        money(week) + ' against ' + money(GITHUB_SUM) + '.';
    } else if (gap > 0) {
      verdict = 'By these figures your machines cost about ' + money(gap) + ' more than GitHub-hosted runners for these 7 days: ' +
        money(week) + ' against ' + money(GITHUB_SUM) + '.';
    } else {
      verdict = 'By these figures your machines cost the same as GitHub-hosted runners for these 7 days: ' + money(week) + '.';
    }
    byId('cost-verdict').textContent = verdict;
  }

  /* ---------- the list of finished jobs: one filter, and an older part ---------- */
  var rows = Array.prototype.slice.call(document.querySelectorAll('#finished-rows tr'));
  var repository = byId('pick-repository');
  var result = byId('pick-result');
  var older = false;

  function showList() {
    var shown = 0;
    rows.forEach(function (row) {
      var hide = (row.hasAttribute('data-older') && !older) ||
        (repository.value && row.getAttribute('data-repository') !== repository.value) ||
        (result.value && row.getAttribute('data-result') !== result.value);
      row.hidden = !!hide;
      if (!hide) { shown += 1; }
    });
    byId('finished-none').hidden = shown > 0;
    byId('finished-older').hidden = older;
    byId('finished-end').hidden = !older;
  }
  repository.addEventListener('change', showList);
  result.addEventListener('change', showList);
  byId('finished-older').addEventListener('click', function () { older = true; showList(); });
  showList();

  Proto.onChange(showCost);
}());
