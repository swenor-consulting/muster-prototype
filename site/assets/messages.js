/* Messages (messages.html): the address field is empty whenever the site holds no address. */
(function () {
  'use strict';
  Proto.onChange(function () {
    var field = document.getElementById('msg-email');
    if (field && !Proto.get('email')) { field.value = ''; }
  });
}());
