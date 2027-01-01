// قالب «الوحدة الإرشادية» الوحيد: يستعمله units_build.py عند توليد الصفحات (عبر Node)، ولوحة الإدارة في المعاينة وحساب الاكتمال.
// الوحدة لا تنسخ محتوى الموارد، بل تحفظ روابطها، وعناوينها تأتي من سجل المنشور في الموقع (known).
(function (root) {
  'use strict';
  var ORD = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];
  var GO = { 'مقالة': 'اقرأ المقالة', 'مفهوم': 'اقرأ المفهوم', 'حالة': 'ابدأ الحالة', 'مهارة': 'افتح المهارة', 'أداة': 'افتح الأداة', 'نموذج': 'افتح النموذج', 'دليل': 'افتح الدليل', 'بصيرة': 'اقرأ البصيرة' };
  var COUNTED = [['حالة', 'حالة واحدة', 'حالتان', 'حالات', 'حالة'], ['مهارة', 'مهارة واحدة', 'مهارتان', 'مهارات', 'مهارة'], ['نموذج', 'نموذج واحد', 'نموذجان', 'نماذج', 'نموذجًا'], ['أداة', 'أداة واحدة', 'أداتان', 'أدوات', 'أداة']];
  var REQUIRED = [['title', 'عنوان الوحدة'], ['number', 'رقم الوحدة'], ['summary', 'وصف الوحدة'], ['topic', 'الموضوع'], ['audience', 'الفئة المستهدفة'], ['stage', 'المرحلة الدراسية'], ['level', 'المستوى']];

  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function esc(v) { return str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ar(v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function list(v) { return (v || []).filter(function (x) { return x !== null && x !== undefined; }); }
  function paras(v) { return str(v).split(/\n\s*\n/).filter(function (p) { return p.trim(); }).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function ref(u) { return str(u).replace(/^\//, ''); }
  function numbered(n) { n = +n; return 'الوحدة الإرشادية ' + (ORD[n] || ar(n || '')); }
  function has(known, u) { return Object.prototype.hasOwnProperty.call(known, u); }
  function refs(s) { return list(s.resources).map(ref).filter(Boolean); }

  // المحطة بلا مورد منشور لا تظهر للزائر، وتعود وحدها متى نُشر المورد
  function stations(u, known) {
    return list(u.stations).map(function (s, i) { return { id: str(s.id) || 's' + (i + 1), s: s, res: refs(s).filter(function (r) { return has(known, r); }) }; })
      .filter(function (x) { return str(x.s.title) && x.res.length; });
  }
  function counts(u, known) {
    var seen = {}, n = {};
    stations(u, known).forEach(function (x) { x.res.forEach(function (r) { seen[r] = 1; }); });
    Object.keys(seen).forEach(function (r) { n[known[r].k] = (n[known[r].k] || 0) + 1; });
    return COUNTED.filter(function (c) { return n[c[0]]; }).map(function (c) { var x = n[c[0]]; return x === 1 ? c[1] : x === 2 ? c[2] : ar(x) + ' ' + (x <= 10 ? c[3] : c[4]); });
  }

  // ما يمنع النشر (blockers)، وما بقي استكماله (missing)، والروابط غير الصالحة (broken)، ونسبة الاكتمال
  function review(u, known) {
    var blockers = [], missing = [], broken = [], done = 0, all = 0;
    function check(ok, label, blocks) { all++; if (ok) done++; else (blocks ? blockers : missing).push(label); }
    function link(v, label) { v = ref(v); if (v && !has(known, v)) broken.push(label + ': «' + v + '» غير منشور أو رابطه غير صالح'); return v && has(known, v); }
    // ما يأتي معبّأً في الوحدة الجديدة لا يُحسب إنجازًا، ويُنبَّه إليه إن أُفرغ
    function given(ok, label, blocks) { if (!ok) check(false, label, blocks); }
    REQUIRED.forEach(function (f) { (/^(title|summary|topic)$/.test(f[0]) ? check : given)(str(u[f[0]]), f[1], true); });
    check(list(u.goals).filter(str).length, 'أهداف الوحدة', true);
    check(str(u.cover), 'صورة الغلاف');
    check(list(u.outcomes).filter(str).length, 'مخرجات الأهداف');
    check(str(u.question), 'السؤال الذي تعالجه الوحدة');
    check(str(u.skill), 'المهارة المستهدفة');
    check(str(u.output), 'المخرج النهائي');
    check(list(u.limits_stop).filter(str).length, 'حدود الوحدة ومتى يتوقف المستفيد');
    list(u.stations).forEach(function (s, i) {
      var name = 'المحطة ' + ar(i + 1) + (str(s.title) ? ' «' + str(s.title) + '»' : ''), ok = 0;
      refs(s).forEach(function (r) { if (link(r, name)) ok++; });
      given(str(s.title), name + ': العنوان');
      given(str(s.goal), name + ': الهدف');
      check(str(s.note), name + ': التعليمات المختصرة');
      check(str(s.task), name + ': المهمة');
      check(str(s.output), name + ': المخرج');
      check(ok >= Math.max(1, +s.expected || 1), name + ': ' + (ok ? 'رُبط ' + ar(ok) + ' من ' + ar(+s.expected) + ' موارد' : 'لم يُربط بها مورد منشور'));
    });
    if (!stations(u, known).length) blockers.push('محطة واحدة على الأقل مرتبطة بمورد منشور');
    return { percent: all ? Math.floor(done / all * 100) : 0, blockers: blockers, missing: missing, broken: broken };
  }

  function metaHtml(u) {
    return '<dl class="un-meta">' + [['الفئة المستهدفة', u.audience], ['المستوى', u.level], ['المدة المقترحة', u.duration]].filter(function (m) { return str(m[1]); })
      .map(function (m) { return '<div><dt>' + m[0] + '</dt><dd>' + esc(m[1]) + '</dd></div>'; }).join('') + '</dl>';
  }
  function img(src, up) { src = str(src); return /^(https?:|blob:|data:)/.test(src) ? src : up + src.replace(/^\//, ''); }

  // أمثلة البيت والفصل والمقابلة، وما جاء من التراث: عنوان ونص
  function asides(v) {
    v = list(v).filter(function (x) { return str(x.label) && str(x.text); });
    return v.length ? '<dl class="un-asides">' + v.map(function (x) { return '<div><dt>' + esc(x.label) + '</dt><dd>' + esc(x.text) + '</dd></div>'; }).join('') + '</dl>' : '';
  }

  // opt: {slug, url, known, preview, notice, library}
  function page(u, opt) {
    var known = opt.known || {}, st = stations(u, known), cn = counts(u, known), up = '../';
    var a = function (r, id, cls) { return '<a' + (cls ? ' class="' + cls + '"' : '') + ' data-from="' + esc(id) + '" href="' + esc(up + r) + '">'; };
    var bullets = function (id, title, items) {
      items = list(items).filter(str);
      return items.length ? '<section aria-labelledby="' + id + '"><h2 id="' + id + '">' + title + '</h2><ol>' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></section>' : '';
    };
    var intro = bullets('un-goals', 'أهداف الوحدة', u.goals) + bullets('un-out', 'ما يدل على تحقّقها', u.outcomes);

    var path = st.map(function (x, i) {
      return '<li class="un-st" id="st-' + esc(x.id) + '" data-station="' + esc(x.id) + '"><span class="un-n" aria-hidden="true">' + ar(('0' + (i + 1)).slice(-2)) + '</span><div>'
        + '<p class="un-next un-js" hidden>المحطة المقترحة الآن</p>'
        + '<h3 tabindex="-1"><span class="sr-only">المحطة ' + ar(i + 1) + ': </span>' + esc(x.s.title) + '</h3>'
        + (str(x.s.goal) ? '<p class="un-goal">' + esc(x.s.goal) + '</p>' : '') + (str(x.s.intro) ? '<p class="un-open">' + esc(x.s.intro) + '</p>' : '')
        + (str(x.s.story) ? '<div class="un-story"><h4>' + esc(u.story_title || 'من القصة') + '</h4>' + paras(x.s.story) + '</div>' : '')
        + (str(x.s.note) ? '<div class="un-note">' + paras(x.s.note) + '</div>' : '') + asides(x.s.questions) + asides(x.s.asides)
        + '<ul class="un-res">' + x.res.map(function (r) { return '<li>' + a(r, x.id) + '<span><small>' + esc(known[r].k) + '</small><b>' + esc(known[r].t) + '</b></span><span class="go">' + (GO[known[r].k] || 'افتح المورد') + ' ←</span></a></li>'; }).join('') + '</ul>'
        + (str(x.s.task) || str(x.s.output) ? '<dl class="un-do">' + (str(x.s.task) ? '<div><dt>مهمتك</dt><dd>' + esc(x.s.task) + '</dd></div>' : '') + (str(x.s.output) ? '<div><dt>تخرج بـ</dt><dd>' + esc(x.s.output) + '</dd></div>' : '') + '</dl>' : '')
        + '<label class="un-check un-js"><input type="checkbox" value="' + esc(x.id) + '"><span>أكملت هذه المحطة</span></label>' + (str(x.s.next) && st[i + 1] ? '<p class="un-then">' + esc(x.s.next) + '</p>' : '') + '</div></li>';
    }).join('');

    // بطاقة الوحدة قبل الدخول: السؤال والمهارة والمخرج مع مثاله
    var card = [['السؤال', esc(u.question)], ['المهارة المستهدفة', esc(u.skill)], ['بماذا ستخرج؟', str(u.output) ? esc(u.output) + (str(u.output_example) ? ' <a href="' + esc(img(u.output_example, up)) + '" target="_blank" rel="noopener">شاهد مثالًا مكتملًا<span class="sr-only"> (يفتح في نافذة جديدة)</span></a>' : '') : '']]
      .filter(function (c) { return c[1]; }).map(function (c) { return '<div><dt>' + c[0] + '</dt><dd>' + c[1] + '</dd></div>'; }).join('');
    var jump = st.map(function (x, i) { return '<li><a href="#st-' + esc(x.id) + '"><span>' + ar(i + 1) + '</span> ' + esc(x.s.title) + '</a></li>'; }).join('');
    var stop = list(u.limits_stop).filter(str).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var limits = str(u.limits_intro) || stop ? '<section class="un-limits" aria-labelledby="un-limits"><h2 id="un-limits">حدود الوحدة، ومتى تتوقف</h2>' + paras(u.limits_intro) + asides(u.limits_roles)
      + (stop ? '<h3>توقّف عن تطبيق الخطوات واطلب المختص إذا لاحظت:</h3><ul>' + stop + '</ul>' : '') + (str(u.limits_note) ? '<div class="un-refer">' + paras(u.limits_note) + '</div>' : '') + '</section>' : '';

    return '<article class="wrap page un" data-unit="' + esc(opt.slug) + '" data-title="' + esc(u.title) + '"' + (opt.preview ? ' data-preview' : '') + ' aria-labelledby="page-title">'
      + (opt.notice ? '<p class="un-notice">' + esc(opt.notice) + '</p>' : '')
      + '<nav class="crumbs" aria-label="مسار التصفح"><a href="../index.html">الرئيسية</a><span class="sep" aria-hidden="true">›</span><a href="../resources.html">الموارد الإرشادية</a><span class="sep" aria-hidden="true">›</span><a href="./">الوحدات الإرشادية</a></nav>'
      + '<header class="un-head' + (str(u.cover) ? '' : ' solo') + '"><div><p class="un-no">' + numbered(u.number) + '</p><h1 id="page-title">' + esc(u.title) + '</h1><p class="un-sum">' + esc(u.summary) + '</p>' + metaHtml(u)
      + (card ? '<dl class="un-card">' + card + '</dl>' : '')
      + (cn.length ? '<p class="un-counts">' + cn.map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</p>' : '')
      + (st.length ? '<a class="btn btn-main" data-start href="#st-' + esc(st[0].id) + '">ابدأ من المحطة الأولى</a>' : '') + '</div>'
      + (str(u.cover) ? '<img src="' + esc(img(u.cover, up)) + '" alt="' + esc(u.cover_alt) + '" width="800" height="600" fetchpriority="high">' : '') + '</header>'
      + (jump ? '<nav class="un-jump" aria-label="محطات الوحدة"><ol>' + jump + '</ol></nav>' : '')
      + (intro ? '<div class="un-intro">' + intro + '</div>' : '') + limits
      + (st.length ? '<section class="un-path" aria-labelledby="un-path"><h2 id="un-path">مسار الوحدة</h2><p>اتبع المحطات بترتيبها إن كنت مبتدئًا، أو ادخل أي محطة تحتاج إليها. لا يُشترط إتمام محطة قبل غيرها.</p>'
        + '<div class="un-bar un-js"><p><span id="un-label" role="status"></span><button type="button" data-reset hidden>إعادة ضبط التقدم</button></p><progress max="' + st.length + '" value="0" aria-labelledby="un-label"></progress><small>يُحفظ تقدمك على هذا الجهاز وحده، ولا يُرسل إلى الموقع.</small></div>'
        + (str(u.story_note) ? '<div class="un-tale"><h3>قصة الوحدة: ' + esc(u.story_title) + '</h3>' + paras(u.story_note) + '</div>' : '')
        + '<ol class="un-stations">' + path + '</ol></section>' : '')
      + (str(u.closing) ? '<section class="un-close" aria-labelledby="un-close"><h2 id="un-close">بماذا خرجت؟</h2>' + paras(u.closing) + '</section>' : '')
      + '<p class="un-end"><a class="all-link" href="./">جميع الوحدات الإرشادية</a><a class="all-link" href="../resources.html">الموارد الإرشادية</a></p></article>';
  }

  var api = { page: page, review: review, counts: counts, numbered: numbered, metaHtml: metaHtml, ar: ar, esc: esc };
  root.UnitRender = api;
  // عند التوليد: يقرأ {known, units:[{unit, opt}]}
  if (typeof module !== 'undefined' && typeof require !== 'undefined' && require.main === module) {
    var job = JSON.parse(require('fs').readFileSync(0, 'utf8'));
    process.stdout.write(JSON.stringify(job.units.map(function (j) {
      j.opt.known = job.known;
      return { review: review(j.unit, job.known), counts: counts(j.unit, job.known), number: numbered(j.unit.number), meta: metaHtml(j.unit), html: page(j.unit, j.opt),
        stations: stations(j.unit, job.known).map(function (x) { return x.id; }) };
    })));
  }
})(typeof window !== 'undefined' ? window : globalThis);
