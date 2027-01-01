// تجربة حالة الأسبوع: المراحل وحفظ التقدّم على الجهاز، وتصفية أرشيف الحالات.
(function () {
  'use strict';
  function store(area, key, value) {   // التخزين قد يكون معطلًا في المتصفح، فتعمل التجربة دونه
    try {
      if (value === undefined) return JSON.parse(window[area].getItem(key));
      if (value === null) window[area].removeItem(key); else window[area].setItem(key, JSON.stringify(value));
    } catch (e) { return null; }
  }
  function key(slug) { return 'case:' + slug; }

  /* ===== صفحة الحالة ===== */
  var box = document.querySelector('[data-case]');
  if (box) {
    var slug = box.dataset.case, preview = box.hasAttribute('data-preview'), area = preview ? 'sessionStorage' : 'localStorage';
    var saved = store(area, key(slug)) || {}, state = { step: 1, top: 1 };
    if (saved && saved.step >= 1 && saved.step <= 4) state = saved;
    var $ = function (s) { return box.querySelector(s); }, $$ = function (s) { return [].slice.call(box.querySelectorAll(s)); };
    var form = $('.cs-form'), radios = $$('[name=cs-choice]'), submit = $('.cs-form [type=submit]'), say = $('.cs-status'), why = $('[name=cs-why]'), field = $('#cs-field'), done = $('[data-complete]');

    // عدّاد مجمّع بلا هوية ولا نص: يعمل فقط بعد ضبط رابط الإحصاءات في لوحة الإدارة
    var send = function (event, value) {
      if (preview || !box.dataset.stats) return;
      var body = JSON.stringify({ c: slug, e: event, v: value || '' });
      try { if (!navigator.sendBeacon || !navigator.sendBeacon(box.dataset.stats + '/hit', body)) fetch(box.dataset.stats + '/hit', { method: 'POST', body: body, keepalive: true, mode: 'no-cors' }); } catch (e) { /* الإحصاء لا يعطل التجربة */ }
    };
    var save = function () { store(area, key(slug), state); };
    var has = function (id) { return radios.some(function (r) { return r.value === id; }); };
    if (state.answer && !has(state.answer)) state = { step: 1, top: 1, field: state.field };   // عُدّل الاختيار بعد حفظ التقدّم
    if (state.step > 2 && !state.answer) state.step = state.top = 2;

    var read = function () {
      var rest = $('.cs-rest ul'), yours = $('.cs-yours');
      yours.textContent = ''; rest.textContent = '';
      $$('.cs-notes > li').forEach(function (li) {
        var mine = li.dataset.opt === state.answer, best = li.hasAttribute('data-best');
        li.hidden = mine || !best;
        if (mine) {
          var tag = document.createElement('b'), copy = li.cloneNode(true);
          tag.className = 'cs-tag'; tag.textContent = best ? 'اختيارك، وهو الأنسب في هذا الموقف' : 'اختيارك';
          if (copy.querySelector('.cs-tag')) copy.querySelector('.cs-tag').remove();
          yours.appendChild(tag);
          while (copy.firstChild) yours.appendChild(copy.firstChild);
          yours.classList.toggle('best', best);
          if (why.value.trim()) {   // تبرير المستفيد بجوار القراءة ليقارن بينهما
            var mineWhy = document.createElement('p'), label = document.createElement('b');
            label.textContent = 'تبريرك: '; mineWhy.className = 'cs-mywhy'; mineWhy.appendChild(label); mineWhy.appendChild(document.createTextNode(why.value.trim()));
            yours.appendChild(mineWhy);
          }
        } else if (!best) { var other = li.cloneNode(true); other.hidden = false; rest.appendChild(other); }
      });
    };
    var show = function (n, move) {
      state.step = n;
      box.dataset.at = n;
      if (n === 3) read();
      $$('.cs-stage').forEach(function (s) { s.hidden = +s.dataset.step !== n; });
      $$('[data-mark]').forEach(function (m) {
        var i = +m.dataset.mark;
        m.classList.toggle('past', i < n);
        if (i === n) m.setAttribute('aria-current', 'step'); else m.removeAttribute('aria-current');
      });
      if (n > state.top) { state.top = n; send('step', String(n)); }
      save();
      if (move) {
        var h = $('#cs-h' + n);
        h.focus({ preventScroll: true });
        (n === 1 ? box : $('.cs-steps')).scrollIntoView({ block: 'start' });
      }
    };
    var finished = function () { done.textContent = state.complete ? 'أكملت الحالة ✓' : 'إكمال الحالة'; done.disabled = !!state.complete; };

    radios.forEach(function (r) {
      r.checked = r.value === (state.pick || state.answer);
      r.addEventListener('change', function () { state.pick = r.value; submit.disabled = false; save(); });
    });
    submit.disabled = !radios.some(function (r) { return r.checked; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var r = radios.filter(function (x) { return x.checked; })[0];
      if (!r) return;
      if (!state.answer) send('choice', r.value);   // الاختيار الأول وحده يدخل في التوزيع
      state.answer = state.pick = r.value;
      show(3, true);
    });
    $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { show(+b.dataset.go, true); }); });
    field.checked = !!state.field;
    field.addEventListener('change', function () {
      if (field.checked && !state.counted) { send('field'); state.counted = true; }
      state.field = field.checked; save();
      say.textContent = field.checked ? 'سُجّل تطبيقك الميداني على هذا الجهاز.' : '';
    });
    done.addEventListener('click', function () {
      state.complete = true; send('complete'); finished(); save();
      say.textContent = field.checked ? 'أكملت الحالة وطبّقت مهارتها.' : 'أكملت قراءة الحالة. بقي أن تطبّق مهمتها في مدرستك، ثم تعود لتسجيلها هنا.';
    });
    $('[data-again]').addEventListener('click', function () {
      state = { step: 1, top: 1, field: field.checked, counted: state.counted };
      radios.forEach(function (r) { r.checked = false; });
      why.value = ''; submit.disabled = true; say.textContent = ''; finished(); show(1, true);
    });
    var share = $('[data-share]'), tray = $('.cs-share');
    share.addEventListener('click', function () { tray.hidden = !tray.hidden; share.setAttribute('aria-expanded', !tray.hidden); });
    $('[data-copy]').addEventListener('click', function () {
      var url = box.dataset.url;
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { say.textContent = 'نُسخ الرابط ✓'; }, function () { say.textContent = 'تعذّر النسخ. الرابط: ' + url; });
    });
    $$('[data-res]').forEach(function (a) { a.addEventListener('click', function () { send('resource', a.getAttribute('href').replace(/^(\.\.\/)+/, '').slice(0, 120)); }); });

    finished();
    document.documentElement.classList.add('cs-on');
    if (!store('sessionStorage', 'seen:' + slug)) { store('sessionStorage', 'seen:' + slug, 1); send('visit'); }
    show(state.step, false);
  }

  /* ===== صفحة الركن ===== */
  [].forEach.call(document.querySelectorAll('[data-progress]'), function (el) {   // ما أنجزه المستفيد على هذا الجهاز
    var s = store('localStorage', key(el.dataset.progress));
    if (s && (s.complete || s.top > 1)) el.textContent = s.complete ? (s.field ? 'أكملتها وطبّقتها ✓' : 'أكملت قراءتها ✓') : 'بدأتها، ويمكنك المتابعة';
  });
  var tools = document.querySelector('.cs-filter');
  if (!tools) return;
  var cards = [].slice.call(document.querySelectorAll('.cs-list > li')), none = document.querySelector('.cs-none');
  function norm(s) { return s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه'); }
  tools.hidden = false;
  tools.addEventListener('submit', function (e) { e.preventDefault(); });
  tools.addEventListener('input', function () {
    var q = norm(tools.elements.q.value.trim()), n = 0;
    cards.forEach(function (li) {
      var ok = norm(li.textContent).indexOf(q) > -1 && [].every.call(tools.querySelectorAll('select'), function (s) { return !s.value || li.dataset[s.name] === s.value; });
      li.hidden = !ok; n += ok;
    });
    none.hidden = n > 0;
  });
})();
