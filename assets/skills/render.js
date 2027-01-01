// قالب «بطاقة المهارة» الوحيد: يستعمله skills_build.py عند توليد الصفحات (عبر Node)، ولوحة الإدارة في المعاينة وفحص النواقص.
// أي تعديل هنا يسري على البطاقات كلها. القسم الذي لا محتوى فيه لا يظهر.
(function (root) {
  'use strict';
  var REQUIRED = [['title', 'عنوان البطاقة'], ['number', 'رقم البطاقة'], ['subtitle', 'العنوان الفرعي'], ['definition', 'ما المهارة؟'], ['takeaway', 'خلاصة المهارة']];

  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function esc(v) { return str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ar(v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function number(n) { n = str(n); return ar(n.length > 1 ? n : '0' + n); }
  function minutes(n) { n = +n || 2; return n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتان' : ar(n) + (n <= 10 ? ' دقائق' : ' دقيقة'); }
  function paras(v) { return str(v).split(/\n\s*\n/).filter(function (p) { return p.trim(); }).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function bare(v) { return str(v).replace(/^«([\s\S]*)»[.]?$/, '$1'); }
  function texts(v) { return (v || []).map(str).filter(Boolean); }
  function rows(v, a, b) { return (v || []).filter(function (x) { return x && str(x[a]) && (!b || str(x[b])); }); }
  function web(u) { return /^https?:\/\//.test(str(u)); }

  // ما ينقص البطاقة قبل نشرها. بطاقة ناقصة لا تُنشر، ولا توقف بقية الموقع
  function problems(c) {
    var out = [];
    REQUIRED.forEach(function (f) { if (!str(c[f[0]])) out.push('الحقل «' + f[1] + '» فارغ'); });
    if (!texts(c.steps).length) out.push('أضف خطوات التطبيق');
    if (!rows(c.examples, 'situation', 'question').length) out.push('أضف مثالًا ميدانيًا واحدًا على الأقل');
    if ((c.examples || []).some(function (x) { return x && !str(x.situation) !== !str(x.question); })) out.push('أحد الأمثلة بلا موقف أو بلا سؤال');
    if ((c.references || []).some(function (x) { return x && str(x.url) && !web(x.url); })) out.push('رابط المرجع ينبغي أن يبدأ بـ https://');
    return out;
  }

  // opt: {slug, url, related:[{url,title,kind,note}], preview}
  function page(c, opt) {
    var section = function (id, title, body, cls) { return body ? '<section class="sk-sec' + (cls ? ' ' + cls : '') + '" aria-labelledby="sk-' + id + '"><h2 id="sk-' + id + '">' + title + '</h2>' + body + '</section>' : ''; };
    var list = function (tag, items) { items = texts(items); return items.length ? '<' + tag + '>' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</' + tag + '>' : ''; };
    var meta = [['التصنيف', c.category], ['لمن', c.audience], ['المستوى', c.level], ['مدة القراءة', minutes(c.minutes)]].filter(function (m) { return str(m[1]); })
      .map(function (m) { return '<div><dt>' + m[0] + '</dt><dd>' + esc(m[1]) + '</dd></div>'; }).join('');

    var examples = rows(c.examples, 'situation', 'question').map(function (x) {
      return '<li><h3><span class="sr-only">الموقف: </span>' + esc(x.situation) + '</h3><p><small>' + esc(str(c.example_label) || 'السؤال المقترح') + '</small>' + esc(x.question) + '</p></li>';
    }).join('');
    var said = function (cls, label, text, why) { return str(text) ? '<div class="' + cls + '"><h3>' + label + '</h3><p class="sk-said">' + esc(bare(text)) + '</p>' + (str(why) ? '<p>' + esc(why) + '</p>' : '') + '</div>' : ''; };
    var pair = said('sk-biased', esc(str(c.biased_label) || 'صياغة تتضمّن حكمًا مسبقًا'), c.biased, c.biased_why) + said('sk-open', esc(str(c.neutral_label) || 'صياغة تساعد على الاستكشاف'), c.neutral, c.neutral_why);
    var practice = paras(c.practice) + (str(c.reflection) ? '<p class="sk-ask">' + esc(c.reflection) + '</p>' : '') + (str(c.practice_note) ? '<p class="sk-small">' + esc(c.practice_note) + '</p>' : '');
    var refs = rows(c.references, 'citation');
    var refHtml = refs.map(function (r) {
      return '<div class="sk-ref"><p dir="auto">' + esc(r.citation) + '</p>' + (web(r.url) ? '<p><a href="' + esc(r.url) + '" target="_blank" rel="noopener">الاطلاع على المرجع العلمي<span class="sr-only"> (يفتح في نافذة جديدة)</span></a></p>' : '') + '</div>';
    }).join('');
    var related = (opt.related || []).map(function (r) {
      return '<li><a href="' + esc(r.url) + '"><small>' + esc(r.kind) + '</small><b>' + esc(r.title) + '</b>' + (str(r.note) ? '<span>' + esc(r.note) + '</span>' : '') + '</a></li>';
    }).join('');

    return '<article class="wrap page sk" data-skill="' + esc(opt.slug) + '" data-url="' + esc(opt.url) + '" aria-labelledby="page-title">'
      + '<nav class="crumbs" aria-label="مسار التصفح"><a href="../index.html">الرئيسية</a><span class="sep" aria-hidden="true">›</span><a href="../resources.html">الموارد الإرشادية</a><span class="sep" aria-hidden="true">›</span><a href="../resources.html#res-skills">المهارات الإرشادية</a></nav>'
      + '<p class="sk-print sk-owner"><b>أنس بن عبدالرحمن الصامل</b><span>alsaml.com</span></p>'
      + '<header class="sk-head"><p class="sk-no">بطاقة مهارة ' + number(c.number) + '</p><h1 id="page-title">' + esc(c.title) + '</h1><p class="sk-sub">' + esc(c.subtitle) + '</p><dl class="sk-meta">' + meta + '</dl>'
      + '<div class="sk-actions sk-js"><button class="btn" type="button" data-share aria-expanded="false" aria-controls="sk-share">مشاركة البطاقة</button><button class="btn" type="button" data-print>طباعة البطاقة</button></div>'
      + '<div class="sk-actions sk-js" id="sk-share" hidden><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(str(c.title) + ' ' + str(opt.url)) + '">واتساب</a><button class="btn" type="button" data-copy>نسخ الرابط</button></div>'
      + '<p class="sk-status sk-js" role="status"></p></header>'
      + section('what', 'ما المهارة؟', paras(c.definition), 'sk-what')
      + section('when', 'متى تستخدمها؟', list('ul', c.when), 'sk-when')
      + section('how', 'كيف تطبّقها؟', list('ol', c.steps), 'sk-how')
      + section('examples', esc(str(c.examples_title) || 'أمثلة من الميدان المدرسي'), examples && '<ul class="sk-examples">' + examples + '</ul>')
      + section('mistake', 'انتبه لهذا الخطأ', paras(c.mistake) + (pair && '<div class="sk-pair">' + pair + '</div>'))
      + section('try', 'جرّب المهارة', practice, 'sk-try')
      + (str(c.takeaway) ? '<figure class="sk-rule"><figcaption>خلاصة المهارة</figcaption><blockquote>' + esc(bare(c.takeaway)) + '</blockquote></figure>' : '')
      + section('ref', refs.length > 1 ? 'المراجع العلمية' : 'المرجع العلمي', refHtml + (refHtml && str(c.reference_note) ? '<p>' + esc(c.reference_note) + '</p>' : ''), 'sk-refs')
      + section('related', 'موارد مرتبطة', related && '<ul>' + related + '</ul>', 'sk-related')
      + '<p class="sk-print sk-foot">رابط البطاقة: <span dir="ltr">' + esc(str(opt.url).replace(/^https?:\/\//, '')) + '</span></p></article>';
  }

  var api = { page: page, problems: problems, number: number, minutes: minutes, ar: ar, esc: esc };
  root.SkillRender = api;
  // عند التوليد: يقرأ [{skill, opt}] من المدخل، ويكتب الصفحات والنواقص
  if (typeof module !== 'undefined' && typeof require !== 'undefined' && require.main === module) {
    process.stdout.write(JSON.stringify(JSON.parse(require('fs').readFileSync(0, 'utf8')).map(function (j) { return { problems: problems(j.skill), html: page(j.skill, j.opt) }; })));
  }
})(typeof window !== 'undefined' ? window : globalThis);
