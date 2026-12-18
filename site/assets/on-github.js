/* The stand-in for github.com (on-github.html). The address says which of
   GitHub's pages it plays: ?for=first or ?for=org2 (create and install an
   App), ?for=file (a workflow file), ?for=search (code search). This script
   shows the matching blocks and fills in the names. The buttons that finish
   are plain addresses in the page. The one thing written here is the first
   visit's return, and only while the first visit waits at GitHub for the
   attempt this page was opened for (?try=). Nothing here reaches GitHub. */
(function () {
  'use strict';

  /* A value from the address, as plain text of at most 80 characters. */
  function param(name, fallback) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);
    var value = '';
    if (m) {
      try { value = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { value = ''; }
    }
    value = value.replace(/[^\x20-\x7e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    return value || fallback;
  }
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  var APPS = {
    first: { org: 'acme', app: 'muster-oak-acme' },
    org2: { org: 'acme-labs', app: 'muster-oak-acme-labs' }
  };

  var which = param('for', 'first');
  if (!/^(first|org2|file|search)$/.test(which)) { which = 'first'; }

  var fill = {}, title, address, back = 'job-sizes';
  if (which === 'file') {
    fill.repo = param('repo', 'acme/web');
    fill.job = param('job', 'build');
    fill.line = param('line', 'runs-on: 4c-16g');
    title = fill.repo + ': .github/workflows/ci.yml';
    address = 'github.com/' + fill.repo + '/blob/main/.github/workflows/ci.yml';
  } else if (which === 'search') {
    var repo = param('repo', '');
    var hits = all('.gh-hits > li');
    var known = hits.some(function (li) { return li.getAttribute('data-repo') === repo; });
    hits.forEach(function (li) { li.hidden = known && li.getAttribute('data-repo') !== repo; });
    fill.query = 'runs-on: ' + param('size', '2c-8g');
    title = 'Code search: ' + fill.query;
    address = 'github.com/search?type=code&q=' + (known ? 'repo:' + repo : 'org:acme') + ' "' + fill.query + '"';
    if (param('from', '') === 'problems') { back = 'problems'; }
  } else {
    fill = APPS[which];
    title = 'Create and install the App of your pool for ' + fill.org;
    address = 'github.com/organizations/' + fill.org + '/settings/apps/new';
  }

  all('[data-for]').forEach(function (n) {
    n.hidden = n.getAttribute('data-for').split(' ').indexOf(which) < 0;
  });
  all('[data-back]').forEach(function (n) { n.hidden = n.getAttribute('data-back') !== back; });
  all('[data-fill]').forEach(function (n) {
    var value = fill[n.getAttribute('data-fill')];
    if (value) { n.textContent = value; }
  });
  document.getElementById('gh-title').textContent = title;
  document.getElementById('gh-address').textContent = address;

  /* GitHub's return belongs to the attempt that opened this page. First visit
     keeps the mark of the attempt it waits for; the address carries this
     page's. An attempt that ended, or a later one, is not this page's to
     answer. */
  var mark = param('try', '');
  function waits() {
    return !!mark && Proto.get('first') === 'at-github' && Proto.get('firstTry') === mark;
  }
  Proto.onChange(function () {
    var mine = waits();
    document.getElementById('gh-return').hidden = !mine;
    document.getElementById('gh-no-return').hidden = mine;
  });
  /* The return is written only if the record as it is stored at the click
     still waits for this page's attempt: another tab may have ended the
     attempt or begun a later one since this page was last drawn. */
  document.querySelector('#gh-return a').addEventListener('click', function () {
    Proto.sync();
    if (waits()) { Proto.set('first', 'github-back'); }
  });
}());
