// نافذة «الاستفسارات والاستشارات»: تصفية الأجوبة، وفحص النموذج وإرساله إلى صندوق الأسئلة. في المعاينة لا رابط للصندوق، فلا يُرسل شيء.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function norm(s) { return s.toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي'); }

  var filter = document.querySelector('.ask-filter');
  if (filter) {
    var rows = [].map.call(document.querySelectorAll('.qa-list li'), function (li) { return { li: li, t: norm(li.textContent + ' ' + li.dataset.words) }; });
    var apply = function () {
      var ws = norm($('qa-q').value).split(/[\s،؛:.؟?!«»"()]+/).filter(Boolean), topic = $('qa-topic').value, n = 0;
      rows.forEach(function (r) {
        var ok = (!topic || r.li.dataset.topic === topic) && ws.every(function (w) { return r.t.indexOf(w) > -1; });
        r.li.hidden = !ok; if (ok) n++;
      });
      $('qa-none').hidden = n > 0;
    };
    filter.hidden = false;
    filter.addEventListener('input', apply);
    filter.addEventListener('submit', function (e) { e.preventDefault(); });
  }

  var form = $('askForm');
  if (!form) return;
  var q = $('ask-q'), count = $('ask-count'), max = +count.dataset.max, tried = false;

  function pickTopic() {   // القادم من وحدة إرشادية يجد مجالها مختارًا
    var r = /^#topic-[a-z]+$/.test(location.hash) && $(location.hash.slice(1));
    if (r) { r.checked = true; $('ask').scrollIntoView(); }
  }
  function hints() {
    var left = max - q.value.length;
    count.textContent = q.value ? 'بقي ' + ar(left) + ' من ' + ar(max) + ' حرف' : ar(max) + ' حرف كحد أقصى';
    count.classList.toggle('near', !!q.value && left <= 60);
    $('ask-pii').hidden = !/[0-9٠-٩][0-9٠-٩\s-]{6,}|\S+@\S+|https?:|www\./i.test(q.value);
    $('ask-mail-box').hidden = !$('ask-reply').checked;
    $('ask-noway').hidden = !q.value.trim() || $('ask-reply').checked || $('ask-publish').checked;
  }
  function check() {
    var mail = $('ask-mail');
    var tests = [
      ['e-topic', form.querySelector('[name=topic]:checked'), $('topic-self') || form.querySelector('[name=topic]')],
      ['e-q', q.value.trim().length >= 15, q],
      ['e-mail', !$('ask-reply').checked || (mail.value.trim() && mail.validity.valid), mail],
      ['e-privacy', $('ask-privacy').checked, $('ask-privacy')]
    ], first = null;
    tests.forEach(function (t) {
      $(t[0]).hidden = !!t[1];
      if (t[1]) { t[2].removeAttribute('aria-invalid'); } else { t[2].setAttribute('aria-invalid', 'true'); first = first || t[2]; }
    });
    return first;
  }
  form.addEventListener('input', function () { hints(); if (tried) check(); });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); tried = true;
    var bad = check();
    if (bad) { bad.focus(); return; }
    if (!inbox) return done();
    var b = form.querySelector('[type=submit]'), reply = $('ask-reply').checked;
    if (b.disabled) return;
    b.disabled = true; b.textContent = 'يُرسل…'; $('e-send').hidden = true;
    fetch(inbox + '/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: form.querySelector('[name=topic]:checked').value, question: q.value.trim(),
      email: reply ? $('ask-mail').value.trim() : '', publish: $('ask-publish').checked, privacy: $('ask-privacy').checked, website: $('ask-website').value }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d.ok) { form.reset(); tried = false; hints(); done(); } else if (d.error === 'closed') paused(); else throw d; })
      .catch(function () { $('e-send').hidden = false; })
      .then(function () { b.disabled = false; b.textContent = 'أرسل السؤال'; });
  });
  var inbox = form.dataset.inbox;
  function done() { form.hidden = true; $('askDone').hidden = false; $('askDone').focus(); }
  function paused() { $('askPaused').hidden = false; form.querySelector('[type=submit]').hidden = true; $('askPaused').scrollIntoView({ block: 'center' }); }
  if (inbox) fetch(inbox + '/status').then(function (r) { return r.json(); }).then(function (d) { if (d.open === false) { $('askPaused').hidden = false; form.hidden = true; } }).catch(function () {});
  $('askAgain').addEventListener('click', function () { form.hidden = false; $('askDone').hidden = true; q.focus(); });
  window.addEventListener('hashchange', pickTopic);
  pickTopic(); hints();
})();
