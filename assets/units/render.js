// قالب «الوحدة الإرشادية» الوحيد: يستعمله units_build.py عند توليد الصفحات (عبر Node)، ولوحة الإدارة في المعاينة وحساب الاكتمال.
// الوحدة لا تنسخ محتوى الموارد، بل تحفظ روابطها، وعناوينها تأتي من سجل المنشور في الموقع (known).
(function (root) {
  'use strict';
  var ORD = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];
  var ORD_M = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
  var GO = { 'مقالة': 'اقرأ المقالة', 'مفهوم': 'اقرأ المفهوم', 'حالة': 'ابدأ الحالة', 'مهارة': 'افتح المهارة', 'أداة': 'افتح الأداة', 'نموذج': 'افتح النموذج', 'دليل': 'افتح الدليل', 'بصيرة': 'اقرأ البصيرة' };
  var COUNTED = [['حالة', 'حالة واحدة', 'حالتان', 'حالات', 'حالة'], ['مهارة', 'مهارة واحدة', 'مهارتان', 'مهارات', 'مهارة'], ['نموذج', 'نموذج واحد', 'نموذجان', 'نماذج', 'نموذجًا'], ['أداة', 'أداة واحدة', 'أداتان', 'أدوات', 'أداة']];
  var REQUIRED = [['title', 'عنوان الوحدة'], ['number', 'رقم الوحدة'], ['summary', 'وصف الوحدة'], ['topic', 'الموضوع'], ['audience', 'الفئة المستهدفة'], ['stage', 'المرحلة الدراسية'], ['level', 'المستوى'], ['duration', 'المدة المقترحة']];

  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function esc(v) { return str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ar(v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function list(v) { return (v || []).filter(function (x) { return x !== null && x !== undefined; }); }
  function paras(v) { return str(v).split(/\n\s*\n/).filter(function (p) { return p.trim(); }).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  // نص في الخطة الأسبوعية: السطر المبدوء بشرطة «- » بند في قائمة
  function lines(v) {
    var out = '', items = '';
    str(v).split('\n').map(str).filter(Boolean).forEach(function (l) {
      if (/^[-•]\s+/.test(l)) { items += '<li>' + esc(l.replace(/^[-•]\s+/, '')) + '</li>'; return; }
      if (items) out += '<ul>' + items + '</ul>';
      items = '';
      out += '<p>' + esc(l) + '</p>';
    });
    return out + (items ? '<ul>' + items + '</ul>' : '');
  }
  function ref(u) { return str(u).replace(/^\//, ''); }
  function numbered(n) { n = +n; return 'الوحدة الإرشادية ' + (ORD[n] || ar(n || '')); }
  function has(known, u) { return Object.prototype.hasOwnProperty.call(known, u); }
  function refs(s) { return list(s.resources).map(ref).filter(Boolean); }

  // المحطة والأسبوع بلا مورد منشور لا يظهران للزائر، ويعودان وحدهما متى نُشر المورد
  function stations(u, known) {
    return list(u.stations).map(function (s, i) { return { id: str(s.id) || 's' + (i + 1), s: s, res: refs(s).filter(function (r) { return has(known, r); }) }; })
      .filter(function (x) { return str(x.s.title) && x.res.length; });
  }
  function weeks(u, known) {
    var one = function (v) { v = ref(v); return v && has(known, v) ? v : ''; };
    return list(u.weeks).map(function (w, i) { return { n: i + 1, title: str(w.title), name: str(w.skill_name), hint: str(w.resource_note), goal: str(w.goal), task: str(w.task), mark: str(w.indicator), 'case': one(w['case']), skill: one(w.skill), res: one(w.resource) }; })
      .filter(function (w) { return w.goal || w.task || w.mark || w['case'] || w.skill || w.name || w.res; });
  }
  function counts(u, known) {
    var seen = {}, n = {};
    stations(u, known).forEach(function (x) { x.res.forEach(function (r) { seen[r] = 1; }); });
    weeks(u, known).forEach(function (w) { [w['case'], w.skill, w.res].forEach(function (r) { if (r) seen[r] = 1; }); });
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
    check(list(u.outcomes).filter(str).length, 'ما الذي سيتمكن الموجّه من القيام به');
    list(u.stations).forEach(function (s, i) {
      var name = 'المحطة ' + ar(i + 1) + (str(s.title) ? ' «' + str(s.title) + '»' : ''), ok = 0;
      refs(s).forEach(function (r) { if (link(r, name)) ok++; });
      given(str(s.title), name + ': العنوان');
      given(str(s.goal), name + ': الهدف');
      check(str(s.note), name + ': التعليمات المختصرة');
      check(ok >= Math.max(1, +s.expected || 1), name + ': ' + (ok ? 'رُبط ' + ar(ok) + ' من ' + ar(+s.expected) + ' موارد' : 'لم يُربط بها مورد منشور'));
    });
    list(u.weeks).forEach(function (w, i) {
      var name = 'الأسبوع ' + (ORD_M[i + 1] || ar(i + 1));
      check(str(w.goal), name + ': الهدف الأسبوعي');
      check(link(w['case'], name), name + ': الحالة الإرشادية');
      check(link(w.skill, name) || str(w.skill_name), name + ': المهارة المطلوبة');
      check(str(w.task), name + ': المهمة التطبيقية');
      check(link(w.resource, name), name + ': المورد المرتبط');
      check(str(w.indicator), name + ': مؤشر المتابعة');
    });
    if (!stations(u, known).length) blockers.push('محطة واحدة على الأقل مرتبطة بمورد منشور');
    return { percent: all ? Math.floor(done / all * 100) : 0, blockers: blockers, missing: missing, broken: broken };
  }

  function metaHtml(u) {
    return '<dl class="un-meta">' + [['الفئة المستهدفة', u.audience], ['المستوى', u.level], ['المدة المقترحة', u.duration]].filter(function (m) { return str(m[1]); })
      .map(function (m) { return '<div><dt>' + m[0] + '</dt><dd>' + esc(m[1]) + '</dd></div>'; }).join('') + '</dl>';
  }
  function img(src, up) { src = str(src); return /^(https?:|blob:|data:)/.test(src) ? src : up + src.replace(/^\//, ''); }

  // opt: {slug, url, known, preview, notice, library}
  function page(u, opt) {
    var known = opt.known || {}, st = stations(u, known), wk = weeks(u, known), cn = counts(u, known), up = '../';
    var a = function (r, id, cls) { return '<a' + (cls ? ' class="' + cls + '"' : '') + ' data-from="' + esc(id) + '" href="' + esc(up + r) + '">'; };
    var bullets = function (id, title, items) {
      items = list(items).filter(str);
      return items.length ? '<section aria-labelledby="' + id + '"><h2 id="' + id + '">' + title + '</h2><ol>' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></section>' : '';
    };
    var intro = bullets('un-goals', 'أهداف الوحدة', u.goals) + bullets('un-out', 'ما الذي ستتمكن من القيام به؟', u.outcomes);

    var path = st.map(function (x, i) {
      return '<li class="un-st" id="st-' + esc(x.id) + '" data-station="' + esc(x.id) + '"><span class="un-n" aria-hidden="true">' + ar(('0' + (i + 1)).slice(-2)) + '</span><div>'
        + '<p class="un-next un-js" hidden>المحطة المقترحة الآن</p>'
        + '<h3 tabindex="-1"><span class="sr-only">المحطة ' + ar(i + 1) + ': </span>' + esc(x.s.title) + '</h3>'
        + (str(x.s.goal) ? '<p class="un-goal">' + esc(x.s.goal) + '</p>' : '') + (str(x.s.note) ? '<div class="un-note">' + paras(x.s.note) + '</div>' : '')
        + '<ul class="un-res">' + x.res.map(function (r) { return '<li>' + a(r, x.id) + '<span><small>' + esc(known[r].k) + '</small><b>' + esc(known[r].t) + '</b></span><span class="go">' + (GO[known[r].k] || 'افتح المورد') + ' ←</span></a></li>'; }).join('') + '</ul>'
        + '<label class="un-check un-js"><input type="checkbox" value="' + esc(x.id) + '"><span>أكملت هذه المحطة</span></label></div></li>';
    }).join('');

    var row = function (label, v) { return v ? '<div><dt>' + label + '</dt><dd>' + v + '</dd></div>' : ''; };
    var to = function (r, label) { return r ? a(r, '') + esc(label || known[r].t) + '</a>' : ''; };
    var plan = wk.map(function (w) {
      return '<li><h3>الأسبوع ' + (ORD_M[w.n] || ar(w.n)) + (w.title ? ': ' + esc(w.title) : '') + '</h3>' + lines(w.goal)
        + '<dl>' + row('الحالة الإرشادية', to(w['case'])) + row('المهارة المطلوبة', to(w.skill, w.name) || esc(w.name)) + row('المهمة التطبيقية', lines(w.task)) + row('المورد المرتبط', to(w.res) + (w.res && w.hint ? '<p>' + esc(w.hint) + '</p>' : '')) + row('مؤشر المتابعة', lines(w.mark)) + '</dl></li>';
    }).join('');

    return '<article class="wrap page un" data-unit="' + esc(opt.slug) + '" data-title="' + esc(u.title) + '"' + (opt.preview ? ' data-preview' : '') + ' aria-labelledby="page-title">'
      + (opt.notice ? '<p class="un-notice">' + esc(opt.notice) + '</p>' : '')
      + '<nav class="crumbs" aria-label="مسار التصفح"><a href="../index.html">الرئيسية</a><span class="sep" aria-hidden="true">›</span><a href="../resources.html">موارد الموجّه الطلابي</a><span class="sep" aria-hidden="true">›</span><a href="./">الوحدات الإرشادية</a></nav>'
      + '<header class="un-head' + (str(u.cover) ? '' : ' solo') + '"><div><p class="un-no">' + numbered(u.number) + '</p><h1 id="page-title">' + esc(u.title) + '</h1><p class="un-sum">' + esc(u.summary) + '</p>' + metaHtml(u)
      + (cn.length ? '<p class="un-counts">' + cn.map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</p>' : '')
      + (st.length ? '<a class="btn btn-main" data-start href="#st-' + esc(st[0].id) + '">ابدأ من المحطة الأولى</a>' : '') + '</div>'
      + (str(u.cover) ? '<img src="' + esc(img(u.cover, up)) + '" alt="' + esc(u.cover_alt) + '" width="800" height="600" fetchpriority="high">' : '') + '</header>'
      + (intro ? '<div class="un-intro">' + intro + '</div>' : '')
      + (st.length ? '<section class="un-path" aria-labelledby="un-path"><h2 id="un-path">مسار الوحدة</h2><p>إن كنت مبتدئًا فاتبع المحطات بترتيبها، ولك أن تنتقل إلى أي محطة تحتاج إليها.</p>'
        + '<div class="un-bar un-js"><p><span id="un-label" role="status"></span><button type="button" data-reset hidden>إعادة ضبط التقدم</button></p><progress max="' + st.length + '" value="0" aria-labelledby="un-label"></progress><small>يُحفظ تقدمك على هذا الجهاز وحده، ولا يُرسل إلى الموقع.</small></div>'
        + '<ol class="un-stations">' + path + '</ol></section>' : '')
      + (plan ? '<section class="un-plan" aria-labelledby="un-plan"><h2 id="un-plan">خطة التنفيذ الأسبوعية</h2>' + (str(u.plan_intro) ? '<div class="un-lead">' + paras(u.plan_intro) + '</div>' : '') + '<ol>' + plan + '</ol>' + (str(u.plan_note) ? '<div class="un-mind">' + paras(u.plan_note) + '</div>' : '') + '</section>' : '')
      + '<p class="un-end"><a class="all-link" href="./">جميع الوحدات الإرشادية</a><a class="all-link" href="../resources.html">موارد الموجّه الطلابي</a></p></article>';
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
