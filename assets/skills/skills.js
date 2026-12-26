// بطاقة المهارة وصفحة النموذج: مشاركة الرابط والطباعة. لا تُحفظ بيانات ولا تُرسل.
(function () {
  'use strict';
  var box = document.querySelector('[data-skill],[data-form]');
  if (!box) return;
  var $ = function (s) { return box.querySelector(s); }, share = $('[data-share]'), tray = $('#sk-share'), say = $('.sk-status'), url = box.dataset.url, print = $('[data-print]'), file = $('[data-print-file]');
  share.addEventListener('click', function () { tray.hidden = !tray.hidden; share.setAttribute('aria-expanded', !tray.hidden); });
  $('[data-copy]').addEventListener('click', function () {
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { say.textContent = 'نُسخ الرابط ✓'; }, function () { say.textContent = 'تعذّر النسخ. الرابط: ' + url; });
  });
  if (print) print.addEventListener('click', function () { window.print(); });
  // طباعة ملف PDF مباشرة على الحاسوب. وعلى الجوال، أو إن لم يعرض المتصفح الملفات بنفسه، يفتح الملف ليُطبع منه
  if (file && navigator.pdfViewerEnabled && matchMedia('(pointer:fine)').matches) {
    var frame;
    file.addEventListener('click', function (e) {
      e.preventDefault();
      if (frame) frame.remove();
      frame = document.createElement('iframe');
      frame.title = 'النموذج الفارغ للطباعة'; frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;inset-inline-start:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
      frame.onload = function () { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (x) { window.open(file.href, '_blank', 'noopener'); } };
      frame.src = file.href;
      document.body.appendChild(frame);
    });
  }
  document.documentElement.classList.add('sk-on');
})();
