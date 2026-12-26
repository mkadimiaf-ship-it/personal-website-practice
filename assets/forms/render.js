// قالب صفحة «النموذج التطبيقي» الوحيد: يستعمله forms_build.py عند توليد الصفحات (عبر Node)، ولوحة الإدارة في المعاينة وفحص النواقص.
// تشترك الصفحة مع بطاقة المهارة في assets/skills/skills.css وskills.js. القسم الذي لا محتوى فيه لا يظهر، وكذلك زر الملف الذي لم يُرفع.
(function (root) {
  'use strict';
  var REQUIRED = [['title', 'العنوان'], ['subtitle', 'العنوان الفرعي'], ['summary', 'وصف النموذج']];
  var FILES = [['pdf', 'ملف PDF', /\.pdf$/i], ['word', 'ملف Word', /\.docx?$/i], ['example', 'المثال التطبيقي', /\.(pdf|docx?)$/i]];

  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function esc(v) { return str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function paras(v) { return str(v).split(/\n\s*\n/).filter(function (p) { return p.trim(); }).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function bare(v) { return str(v).replace(/^«([\s\S]*)»[.]?$/, '$1'); }
  function web(u) { return /^https?:\/\//.test(str(u)); }

  // ما ينقص النموذج قبل نشره. نموذج ناقص لا يُنشر، ولا يوقف بقية الموقع
  function problems(c) {
    var out = [];
    REQUIRED.forEach(function (f) { if (!str(c[f[0]])) out.push('الحقل «' + f[1] + '» فارغ'); });
    if (!(c.steps || []).filter(str).length) out.push('أضف خطوات طريقة الاستخدام');
    if (!str(c.pdf)) out.push('ارفع ملف PDF للنموذج الفارغ');
    FILES.forEach(function (f) { if (str(c[f[0]]) && !f[2].test(str(c[f[0]]))) out.push(f[1] + ': نوع الملف غير صحيح'); });
    if ((c.references || []).some(function (x) { return x && str(x.url) && !web(x.url); })) out.push('رابط المرجع ينبغي أن يبدأ بـ https://');
    return out;
  }

  // opt: {slug, url, files:{pdf,word,example}, related:[{url,title,kind,note}]}
  function page(c, opt) {
    var f = opt.files || {}, section = function (id, title, body, cls) { return body ? '<section class="sk-sec' + (cls ? ' ' + cls : '') + '" aria-labelledby="fm-' + id + '"><h2 id="fm-' + id + '">' + title + '</h2>' + body + '</section>' : ''; };
    var meta = [['التصنيف', c.category], ['المستوى', c.level], ['المرحلة', c.stage], ['مدة التطبيق', c.duration], ['المستفيد', c.audience]].filter(function (m) { return str(m[1]); })
      .map(function (m) { return '<div><dt>' + m[0] + '</dt><dd>' + esc(m[1]) + '</dd></div>'; }).join('');
    var blank = ' target="_blank" rel="noopener"', tab = '<span class="sr-only"> (يفتح في نافذة جديدة)</span>', btn = function (href, label, attrs, cls) { return href ? '<a class="btn' + (cls || '') + '" href="' + esc(href) + '"' + attrs + '>' + label + '</a>' : ''; };
    var pdfExample = /\.pdf$/i.test(str(f.example));
    var use = btn(f.pdf, 'معاينة النموذج' + tab, blank, ' btn-main') + btn(f.pdf, 'طباعة النموذج الفارغ', blank + ' data-print-file') + btn(f.pdf, 'تحميل نسخة PDF', ' download') + btn(f.word, 'تحميل نسخة Word قابلة للتعديل', ' download')
      + btn(f.example, 'الاطّلاع على مثال تطبيقي مكتمل' + (pdfExample ? tab : ''), pdfExample ? blank : ' download');
    var refs = (c.references || []).filter(function (r) { return r && str(r.citation); }).map(function (r) {
      return '<div class="sk-ref"><p dir="auto">' + esc(r.citation) + '</p>' + (web(r.url) ? '<p><a dir="ltr" href="' + esc(r.url) + '"' + blank + '>' + esc(r.url) + tab + '</a></p>' : '') + '</div>';
    }).join('');
    var steps = (c.steps || []).filter(str).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var related = (opt.related || []).map(function (r) {
      return '<li><a href="' + esc(r.url) + '"><small>' + esc(r.kind) + '</small><b>' + esc(r.title) + '</b>' + (str(r.note) ? '<span>' + esc(r.note) + '</span>' : '') + '</a></li>';
    }).join('');

    return '<article class="wrap page sk fm" data-form="' + esc(opt.slug) + '" data-url="' + esc(opt.url) + '" aria-labelledby="page-title">'
      + '<nav class="crumbs" aria-label="مسار التصفح"><a href="../index.html">الرئيسية</a><span class="sep" aria-hidden="true">›</span><a href="../resources.html">موارد الموجّه الطلابي</a><span class="sep" aria-hidden="true">›</span><a href="../resources.html#res-forms">النماذج التطبيقية</a></nav>'
      + '<header class="sk-head"><p class="sk-no">نموذج تطبيقي</p><h1 id="page-title">' + esc(c.title) + '</h1><p class="sk-sub">' + esc(c.subtitle) + '</p><dl class="sk-meta">' + meta + '</dl><div class="fm-sum">' + paras(c.summary) + '</div></header>'
      + '<div class="fm-use"><div class="fm-files">' + use + '<button class="btn sk-js" type="button" data-share aria-expanded="false" aria-controls="sk-share">مشاركة رابط المورد</button></div>'
      + '<div class="sk-actions sk-js" id="sk-share" hidden><a class="btn"' + blank + ' href="https://wa.me/?text=' + encodeURIComponent(str(c.title) + ' ' + str(opt.url)) + '">واتساب</a><button class="btn" type="button" data-copy>نسخ الرابط</button></div>'
      + '<p class="sk-status sk-js" role="status"></p></div>'
      + section('how', 'طريقة الاستخدام', steps && '<ol>' + steps + '</ol>', 'sk-how')
      + (str(c.notice) ? '<aside class="fm-notice" aria-labelledby="fm-notice"><h2 id="fm-notice">تنبيه مهني</h2><p>' + esc(bare(c.notice)) + '</p></aside>' : '')
      + section('ref', 'المرجعية العلمية', paras(c.reference_note) + refs, 'sk-refs')
      + section('related', 'موارد مرتبطة', related && '<ul>' + related + '</ul>', 'sk-related') + '</article>';
  }

  var api = { page: page, problems: problems };
  root.FormRender = api;
  // عند التوليد: يقرأ [{form, opt}] من المدخل، ويكتب الصفحات والنواقص
  if (typeof module !== 'undefined' && typeof require !== 'undefined' && require.main === module) {
    process.stdout.write(JSON.stringify(JSON.parse(require('fs').readFileSync(0, 'utf8')).map(function (j) { return { problems: problems(j.form), html: page(j.form, j.opt) }; })));
  }
})(typeof window !== 'undefined' ? window : globalThis);
