// الوحدات الإرشادية: حفظ التقدم على الجهاز، واستئناف الوحدة، وتصفية صفحة الوحدات. لا يُرسل شيء إلى الموقع.
(function () {
  'use strict';
  function store(area, key, value) {   // التخزين قد يكون معطلًا في المتصفح، فتعمل الصفحة دونه
    try {
      if (value === undefined) return JSON.parse(window[area].getItem(key));
      if (value === null) window[area].removeItem(key); else window[area].setItem(key, JSON.stringify(value));
    } catch (e) { return null; }
  }
  function ar(v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function saved(area, slug) { var s = store(area, 'unit:' + slug); return s && Array.isArray(s.done) ? s.done : []; }

  /* ===== صفحة الوحدة ===== */
  var box = document.querySelector('[data-unit]');
  if (box) {
    var slug = box.dataset.unit, area = box.hasAttribute('data-preview') ? 'sessionStorage' : 'localStorage', done = saved(area, slug);
    var all = [].slice.call(box.querySelectorAll('[data-station]')), start = box.querySelector('[data-start]'), bar = box.querySelector('progress'), label = document.getElementById('un-label'), reset = box.querySelector('[data-reset]');
    var draw = function () {
      var n = 0, next = null;
      all.forEach(function (li) {
        var ok = done.indexOf(li.dataset.station) > -1;
        li.classList.toggle('done', ok);
        li.querySelector('input').checked = ok;
        if (ok) n++; else if (!next) next = li;
      });
      all.forEach(function (li) { li.classList.toggle('now', li === next); li.querySelector('.un-next').hidden = li !== next; });
      if (!bar) return;
      bar.value = n;
      label.textContent = !n ? 'لم تُنجز أي محطة بعد' : n === all.length ? 'أكملت الوحدة ✓' : 'أنجزت ' + ar(Math.round(n / all.length * 100)) + '٪ من الوحدة';
      reset.hidden = !n;
      start.href = '#' + (next || all[0]).id;
      start.textContent = !n ? 'ابدأ من المحطة الأولى' : next ? 'استأنف الوحدة' : 'راجع المحطات';
    };
    box.addEventListener('change', function (e) {
      if (!e.target.matches('.un-check input')) return;
      done = done.filter(function (x) { return x !== e.target.value; });
      if (e.target.checked) done.push(e.target.value);
      store(area, 'unit:' + slug, done.length ? { done: done } : null);
      draw();
    });
    if (reset) reset.addEventListener('click', function () { done = []; store(area, 'unit:' + slug, null); draw(); all[0].querySelector('h3').focus({ preventScroll: true }); });
    // يتذكر المتصفح الوحدة التي خرج منها الموجّه، فيظهر في المورد رابط العودة إليها (assets/site/site.js)
    var leave = function (e) {
      var a = e.target.closest('a[data-from]');
      if (a && area === 'localStorage') store('localStorage', 'unit:back', { u: location.pathname + (a.dataset.from ? '#st-' + a.dataset.from : ''), t: box.dataset.title, p: a.pathname, at: Date.now() });
    };
    box.addEventListener('click', leave);
    box.addEventListener('auxclick', leave);
    document.documentElement.classList.add('un-on');
    draw();
    window.addEventListener('pageshow', function (e) { if (e.persisted) { done = saved(area, slug); draw(); } });
  }

  /* ===== ما أنجزه الموجّه، في بطاقات الوحدات ===== */
  [].forEach.call(document.querySelectorAll('[data-unit-progress]'), function (el) {
    var ids = el.dataset.stations.split(' '), n = saved('localStorage', el.dataset.unitProgress).filter(function (x) { return ids.indexOf(x) > -1; }).length;
    if (n) el.textContent = n === ids.length ? 'أكملت هذه الوحدة ✓' : 'أنجزت ' + ar(Math.round(n / ids.length * 100)) + '٪ منها، ويمكنك المتابعة';
  });

  /* ===== التصفية ===== */
  var form = document.querySelector('.un-filter');
  if (!form) return;
  var cards = [].slice.call(document.querySelectorAll('.un-list > li')), none = document.querySelector('.un-none');
  form.hidden = false;
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('change', function () {
    var n = 0;
    cards.forEach(function (li) {
      var ok = [].every.call(form.querySelectorAll('select'), function (s) { return !s.value || li.getAttribute('data-' + s.name) === s.value; });
      li.hidden = !ok; n += ok;
    });
    none.hidden = n > 0;
  });
})();
