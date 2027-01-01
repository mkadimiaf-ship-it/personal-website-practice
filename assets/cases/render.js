// قالب «حالة الأسبوع» الوحيد: يستعمله cases_build.py عند توليد الصفحات (عبر Node)، ولوحة الإدارة في المعاينة.
// أي تعديل هنا يسري على الحالات كلها.
(function (root) {
  'use strict';
  var STAGES = ['الموقف', 'دورك الآن', 'القراءة المهنية', 'التطبيق الميداني'];
  var SHORT = ['الموقف', 'القرار', 'القراءة', 'التطبيق'];

  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function esc(v) { return str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ar(v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function number(n) { return ar(('0' + str(n)).slice(str(n).length > 1 ? -str(n).length : -2)); }
  function minutes(n) { n = +n || 3; return n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتان' : ar(n) + (n <= 10 ? ' دقائق' : ' دقيقة'); }
  function inline(v) {
    return esc(v).replace(/\\([*_\-.!()[\]#])/g, '$1').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*(?!\*)(.+?)\*/g, '$1<em>$2</em>')
      .replace(/(^|\s)_(.+?)_(?=\s|$|[.،؛])/g, '$1<em>$2</em>');
  }
  function paras(v) { return str(v).split(/\n\s*\n/).filter(function (p) { return p.trim(); }).map(function (p) { return '<p>' + inline(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function words(v) { return (str(v).replace(/[*_]/g, '').match(/[^\s.,،؛:!؟?"«»()\-–—]+/g) || []).length; }
  // معرّف ثابت للاختيار من نصه، فلا تختلط الإحصاءات عند إعادة ترتيب الاختيارات
  function optionId(text) { var h = 2166136261, s = str(text); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

  // ما ينقص الحالة قبل نشرها. حالة ناقصة لا تُنشر، ولا توقف بقية الموقع
  function problems(c) {
    var out = [];
    [['title', 'عنوان الحالة'], ['number', 'رقم العدد'], ['summary', 'الوصف المختصر'], ['topic', 'الموضوع المعرفي'], ['skill', 'المهارة المستهدفة'], ['situation', 'نص الموقف'], ['question', 'السؤال الرئيسي'],
      ['reading', 'التفسير المهني المختصر'], ['mistake', 'الخطأ المهني المحتمل'], ['skill_name', 'اسم المهارة'], ['skill_definition', 'تعريف المهارة'],
      ['task', 'المهمة الميدانية'], ['takeaway', 'الخلاصة المهنية']].forEach(function (f) { if (!str(c[f[0]])) out.push('الحقل «' + f[1] + '» فارغ'); });
    var o = c.options || [], best = o.filter(function (x) { return x && x.best; }).length;
    if (o.length < 3 || o.length > 4) out.push('عدد الاختيارات ينبغي أن يكون ثلاثة أو أربعة');
    if (best !== 1) out.push(best ? 'حُدّد أكثر من خيار أنسب، والمطلوب واحد' : 'لم يُحدَّد الخيار الأنسب');
    if (o.some(function (x) { return !x || !str(x.text) || !str(x.feedback); })) out.push('أحد الاختيارات بلا نص أو بلا تفسير');
    if (!(c.steps || []).filter(str).length) out.push('أضف خطوات تطبيق المهارة');
    return out;
  }

  function stage(n, body) {
    return '<section class="cs-stage" data-step="' + n + '" aria-labelledby="cs-h' + n + '"' + (n > 2 ? ' data-nosnippet' : '') + '>'
      + '<h2 id="cs-h' + n + '" tabindex="-1"><small>' + ar(n) + ' من ٤</small> ' + STAGES[n - 1] + '</h2>' + body + '</section>';
  }
  function back(n) { return '<button class="btn cs-js" type="button" data-go="' + n + '">رجوع</button>'; }

  // opt: {slug, url, stats, resources:[{url,title,kind,note}], skillCard:{url,title}, preview, notice}
  function experience(c, opt) {
    var options = c.options || [], who = { counselor: 'الموجّه', student: 'الطالب', teacher: 'المعلم', parent: 'ولي الأمر' };
    var meta = [['الموضوع', c.topic], ['المستوى', c.level], ['المرحلة', c.stage], ['المهارة', c.skill], ['المدة', minutes(c.minutes)]]
      .filter(function (m) { return str(m[1]); }).map(function (m) { return '<div><dt>' + m[0] + '</dt><dd>' + esc(m[1]) + '</dd></div>'; }).join('');
    var ids = options.map(function (o) { return optionId(o && o.text); });

    var one = '<div class="cs-text">' + paras(c.situation) + '</div>'
      + '<div class="cs-actions cs-js"><button class="btn btn-main" type="button" data-go="2">انتقل إلى السؤال</button></div>';

    var two = '<form class="cs-form"><fieldset><legend>' + inline(c.question) + '</legend>'
      + options.map(function (o, i) { return '<label class="cs-opt"><input type="radio" name="cs-choice" value="' + ids[i] + '"><span>' + inline(o && o.text) + '</span></label>'; }).join('')
      + '</fieldset><label class="cs-why cs-js"><span>لماذا اخترت هذه البداية؟</span><textarea name="cs-why" rows="3" required maxlength="600" aria-describedby="cs-why-note"></textarea><small id="cs-why-note">اكتب سببك قبل أن تظهر القراءة المهنية. يبقى في هذه الصفحة، ولا يُحفظ ولا يُرسل. لا تكتب بيانات طالب.</small></label><div class="cs-actions cs-js">' + back(1) + '<button class="btn btn-main" type="submit" disabled>اعتمد اختيارك</button></div></form>';

    var found = (c.findings || []).filter(function (x) { return x && str(x.label) && str(x.text); });
    var three = '<div class="cs-yours cs-js" aria-live="polite"></div>'
      + '<ul class="cs-notes">' + options.map(function (o, i) {
        o = o || {};
        return '<li data-opt="' + ids[i] + '"' + (o.best ? ' data-best' : '') + '>' + (o.best ? '<b class="cs-tag">الأنسب في هذا الموقف</b>' : '') + '<p class="cs-said">' + inline(o.text) + '</p><p>' + inline(o.feedback) + '</p></li>';
      }).join('') + '</ul>'
      + '<details class="cs-rest cs-js"><summary>تفسير بقية الاختيارات</summary><ul></ul></details>'
      + '<div class="cs-text">' + paras(c.reading) + '</div>'
      + '<h3>كيف تطبّق المهارة؟</h3><ol class="cs-how">' + (c.steps || []).filter(str).map(function (s) { return '<li>' + inline(s) + '</li>'; }).join('') + '</ol>'
      + ((c.dialogue || []).some(function (l) { return l && str(l.text); }) ? '<h3>محاكاة حوارية</h3><dl class="cs-talk">' + (c.dialogue || []).filter(function (l) { return l && str(l.text); }).map(function (l) {
        return '<div class="' + (l.who === 'counselor' ? 'me' : 'them') + '"><dt>' + esc(who[l.who] || str(l.name) || 'آخر') + '</dt><dd>' + inline(l.text) + '</dd></div>';
      }).join('') + '</dl>' : '')
      + (found.length || str(c.findings_note) ? '<h3>ماذا اكتشفنا من الحوار؟</h3>' + (found.length ? '<dl class="cs-found">' + found.map(function (x) {
        return '<div><dt>' + inline(x.label) + '</dt><dd>' + inline(x.text) + '</dd></div>';
      }).join('') + '</dl>' : '') + (str(c.findings_note) ? '<p class="cs-mind">' + inline(c.findings_note) + '</p>' : '') : '')
      + '<div class="cs-warn"><h3>انتبه لهذا الخطأ</h3><p>' + inline(c.mistake) + '</p>' + (str(c.avoid) ? '<p>' + inline(c.avoid) + '</p>' : '') + '</div>'
      + '<div class="cs-actions cs-js">' + back(2) + '<button class="btn btn-main" type="button" data-go="4">انتقل إلى التطبيق</button></div>';

    var card = opt.skillCard ? '<p><a class="all-link" data-res href="' + esc(opt.skillCard.url) + '">بطاقة المهارة: ' + esc(opt.skillCard.title) + '</a></p>' : '';
    var res = opt.resources || [], todo = (c.task_steps || []).filter(str);
    var four = '<div class="cs-skill"><h3>' + esc(c.skill_name) + '</h3><p>' + inline(c.skill_definition) + '</p>' + (str(c.goal) ? '<p><b>هدف الحالة:</b> ' + inline(c.goal) + '</p>' : '') + card + '</div>'
      + (str(c.transfer) ? '<div class="cs-think"><h3>حالة انتقال</h3><p>' + inline(c.transfer) + '</p>' + (str(c.transfer_question) ? '<p><b>' + inline(c.transfer_question) + '</b></p>' : '') + '</div>' : '')
      + '<h3>مهمتك التطبيقية</h3><p>' + inline(c.task) + '</p>'
      + (todo.length ? '<ol class="cs-how cs-todo">' + todo.map(function (s) { return '<li>' + inline(s) + '</li>'; }).join('') + '</ol>' : '')
      + (str(c.reflection) ? '<div class="cs-think"><h3>سؤال للتأمل المهني</h3><p>' + inline(c.reflection) + '</p>' + (str(c.reflection_note) ? '<p class="cs-hint">' + inline(c.reflection_note) + '</p>' : '') + '</div>' : '')
      + '<label class="cs-done cs-js"><input type="checkbox" id="cs-field"><span>أتممت التطبيق الميداني</span></label>'
      + '<p class="cs-hint cs-js">طبّق المهمة في مدرستك، ثم عُد إلى هذه الصفحة لتسجيلها. تقدّمك محفوظ على هذا الجهاز وحده.</p>'
      + '<figure class="cs-rule"><figcaption>خلاصة الحالة</figcaption><blockquote>' + inline(str(c.takeaway).replace(/^«|»[.]?$/g, '')) + '</blockquote></figure>'
      + '<div class="cs-actions cs-js">' + back(3) + '<button class="btn btn-main" type="button" data-complete>إكمال الحالة</button>'
      + '<button class="btn" type="button" data-share aria-expanded="false" aria-controls="cs-share">مشاركة الحالة</button><button class="btn" type="button" data-again>إعادة التجربة</button></div>'
      + '<div class="cs-share cs-js" id="cs-share" hidden><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(str(c.title) + ' ' + str(opt.url)) + '">واتساب</a>'
      + '<button class="btn" type="button" data-copy>نسخ الرابط</button></div><p class="cs-status cs-js" role="status"></p>'
      + (res.length || str(c.topic_link) ? '<div class="cs-more"><h3>توسّع في فهم الحالة</h3>' + (str(c.topic_link) ? '<p>' + inline(c.topic_link) + '</p>' : '')
        + (res.length ? '<ul>' + res.map(function (r) {
          return '<li><a data-res href="' + esc(r.url) + '"><small>' + esc(r.kind) + '</small><b>' + esc(r.title) + '</b>' + (str(r.note) ? '<span>' + inline(r.note) + '</span>' : '') + '</a></li>';
        }).join('') + '</ul>' : '') + '</div>' : '');

    return '<article class="wrap page cs" data-case="' + esc(opt.slug) + '" data-url="' + esc(opt.url) + '" data-stats="' + esc(opt.stats) + '"' + (opt.preview ? ' data-preview' : '') + ' aria-labelledby="page-title">'
      + (opt.notice ? '<p class="cs-notice">' + esc(opt.notice) + '</p>' : '')
      + '<nav class="crumbs" aria-label="مسار التصفح"><a href="../index.html">الرئيسية</a><span class="sep" aria-hidden="true">›</span><a href="../resources.html">الموارد الإرشادية</a><span class="sep" aria-hidden="true">›</span><a href="./">حالة الأسبوع</a></nav>'
      + '<header class="cs-head"><p class="cs-no">العدد ' + number(c.number) + '</p><h1 id="page-title">' + esc(c.title) + '</h1><dl class="cs-meta">' + meta + '</dl></header>'
      + '<ol class="cs-steps cs-js" aria-label="مراحل الحالة">' + SHORT.map(function (s, i) { return '<li data-mark="' + (i + 1) + '"><span>' + ar(i + 1) + '</span> ' + s + '</li>'; }).join('') + '</ol>'
      + stage(1, one) + stage(2, two) + stage(3, three) + stage(4, four) + '</article>';
  }

  var api = { experience: experience, problems: problems, words: words, optionId: optionId, ar: ar, number: number, minutes: minutes, esc: esc };
  root.CaseRender = api;
  // عند التوليد: يقرأ [{case, opt}] من المدخل، ويكتب الصفحات والنواقص
  if (typeof module !== 'undefined' && typeof require !== 'undefined' && require.main === module) {
    var jobs = JSON.parse(require('fs').readFileSync(0, 'utf8'));
    process.stdout.write(JSON.stringify(jobs.map(function (j) {
      return { problems: problems(j.case), number: number(j.case.number), minutes: minutes(j.case.minutes), html: experience(j.case, j.opt),
        options: (j.case.options || []).map(function (o) { return { id: optionId(o && o.text), text: str(o && o.text), best: !!(o && o.best) }; }) };
    })));
  }
})(typeof window !== 'undefined' ? window : globalThis);
