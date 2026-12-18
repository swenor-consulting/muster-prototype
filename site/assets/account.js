/* Account: a connection code starts its ten minutes when it is asked for,
   not when the page was opened. */
(function () {
  'use strict';

  document.addEventListener('click', function (ev) {
    var asked = ev.target.closest ? ev.target.closest('[data-new-code]') : null;
    var left = document.getElementById('acct-code-left');
    if (asked && left) {
      left.setAttribute('data-countdown', '600');
      left.textContent = '10:00';
    }
  });
}());
