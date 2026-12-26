// بطاقة المهارة: مشاركة الرابط والطباعة. لا تُحفظ بيانات ولا تُرسل.
(function () {
  'use strict';
  var box = document.querySelector('[data-skill]');
  if (!box) return;
  var $ = function (s) { return box.querySelector(s); }, share = $('[data-share]'), tray = $('#sk-share'), say = $('.sk-status'), url = box.dataset.url;
  share.addEventListener('click', function () { tray.hidden = !tray.hidden; share.setAttribute('aria-expanded', !tray.hidden); });
  $('[data-copy]').addEventListener('click', function () {
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { say.textContent = 'نُسخ الرابط ✓'; }, function () { say.textContent = 'تعذّر النسخ. الرابط: ' + url; });
  });
  $('[data-print]').addEventListener('click', function () { window.print(); });
  document.documentElement.classList.add('sk-on');
})();
