// محرر حالات الأسبوع: معاينة التجربة كاملة أثناء الكتابة، وحقول رقم العدد والتصنيف والموارد. شكل التجربة في assets/cases/render.js
(function () {
  if (!window.CMS || !CMS.React || !window.CaseRender) return;
  var R = CMS.React, h = R.createElement, Render = window.CaseRender, INK = '#075550';
  var jobs = {};
  function get(url) {
    return jobs[url] || (jobs[url] = fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { delete jobs[url]; return null; }));
  }
  function useJson(url) {
    var st = R.useState(null);
    R.useEffect(function () { var live = true; get(url).then(function (d) { if (live) st[1](d); }); return function () { live = false; }; }, []);
    return st[0];
  }
  var box = { width: '100%', minHeight: '40px', boxSizing: 'border-box', padding: '6px 12px', border: '1px solid #8a9a96', borderRadius: '4px', background: 'transparent', color: 'inherit', font: 'inherit' };

  /* ===== المعاينة ===== */
  function page(c, slug, index) {
    var known = {}, base = location.origin + '/cases/';
    (index || []).forEach(function (x) { known[x.u] = x; });
    function one(url, note) { var x = known[String(url || '')]; return x && { url: '../' + url, title: x.t, kind: x.k, note: note }; }
    var css = ['site/site', 'site/pages', 'cases/cases'].map(function (n) { return '<link rel="stylesheet" href="' + location.origin + '/assets/' + n + '.css">'; }).join('');
    return '<!doctype html><html lang="ar" dir="rtl" class="cs-on"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><base href="' + base + '" target="_blank">' + css + '</head><body>'
      + Render.experience(c, { slug: slug, url: base + slug + '.html', stats: '', preview: true, skillCard: one(c.skill_card), resources: (c.resources || []).map(function (r) { return r && one(r.url, r.note); }).filter(Boolean) })
      + '<script src="' + location.origin + '/assets/cases/cases.js"><\/script></body></html>';
  }
  function Preview(props) {
    var c = props.entry.get('data'), index = useJson('/search-index.json'), list = useJson('cases.json');
    c = c && c.toJS ? c.toJS() : c || {};
    var slug = props.entry.get('slug') || 'new-case', html = page(c, slug, index), st = R.useState(html), wide = R.useState(false);
    R.useEffect(function () { var t = setTimeout(function () { st[1](html); }, 600); return function () { clearTimeout(t); }; }, [html]);   // لا تُعاد المعاينة مع كل حرف
    var n = Render.words(c.situation), issues = Render.problems(c);
    if (list && c.number && list.cases.some(function (x) { return String(x.number) === String(c.number) && x.slug !== slug; })) issues.push('رقم العدد مستعمل في حالة أخرى');
    if ((c.status === 'published' || c.status === 'archived') && !c.published) issues.push('اختر تاريخ النشر في «إعدادات النشر»');
    var line = { margin: 0, padding: '10px 14px', fontSize: '14px', lineHeight: 1.8 };
    return h('div', { dir: 'rtl', lang: 'ar', style: { display: 'flex', flexDirection: 'column', gap: '10px', height: '100vh', boxSizing: 'border-box', padding: '10px', fontFamily: '"IBM Plex Sans Arabic",Tahoma,sans-serif' } },
      h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', fontSize: '14px' } },
        h('span', { id: 'case-words' }, 'كلمات الموقف: ' + Render.ar(n) + (n && (n < 50 || n > 80) ? ' (المقترح من ٥٠ إلى ٨٠)' : '')),
        h('button', { type: 'button', onClick: function () { wide[1](!wide[0]); }, style: { minHeight: '36px', padding: '0 14px', border: '1px solid ' + INK, background: '#fff', color: INK, font: 'inherit', cursor: 'pointer' } }, wide[0] ? 'عرض الجوال' : 'عرض الحاسوب')),
      issues.length ? h('details', { style: Object.assign({ background: '#FBE9E7', color: '#8C1D18' }, line) }, h('summary', { style: { cursor: 'pointer' } }, 'لم تكتمل بعد، ولن تظهر في الموقع حتى تكتمل'), h('ul', { style: { margin: '6px 0 0', paddingInlineStart: '20px' } }, issues.map(function (x) { return h('li', { key: x }, x); })))
        : h('p', { style: Object.assign({ background: '#F8F6F0', color: INK }, line) }, 'الحالة مكتملة وجاهزة للنشر.'),
      h('iframe', { title: 'معاينة التجربة', srcDoc: st[0], style: { flex: 1, minHeight: '420px', width: '100%', maxWidth: wide[0] ? 'none' : '420px', margin: '0 auto', border: '1px solid #BFD5CF', background: '#fff' } }));
  }
  CMS.registerPreviewTemplate('cases', Preview);

  /* ===== رقم العدد: التالي بعد أكبر رقم ===== */
  CMS.registerFieldType('case-number', function (props) {
    var list = useJson('cases.json'), empty = props.value === undefined || props.value === null || props.value === '';
    R.useEffect(function () {
      if (list && empty) props.onChange(list.cases.reduce(function (m, x) { return Math.max(m, +x.number || 0); }, 0) + 1);
    }, [list]);
    return h('input', { id: props.forID, type: 'number', min: 1, dir: 'ltr', style: Object.assign({}, box, { width: '120px' }), value: empty ? '' : props.value, onChange: function (e) { props.onChange(e.target.value ? parseInt(e.target.value, 10) : null); } });
  });

  /* ===== الموضوع والمهارة: من السابق أو جديد ===== */
  CMS.registerFieldType('case-tag', function (props) {
    var list = useJson('cases.json'), key = props.field.get('name'), seen = {};
    ((list && list.cases) || []).forEach(function (x) { if (x[key]) seen[x[key]] = 1; });
    return h('div', null,
      h('input', { id: props.forID, type: 'text', dir: 'rtl', list: props.forID + '-list', style: box, value: props.value || '', onChange: function (e) { props.onChange(e.target.value); } }),
      h('datalist', { id: props.forID + '-list' }, Object.keys(seen).map(function (v) { return h('option', { key: v, value: v }); })));
  });

  /* ===== اختيار مورد منشور من فهرس الموقع ===== */
  CMS.registerFieldType('case-resource', function (props) {
    var index = useJson('/search-index.json'), st = R.useState(''), q = st[0].trim(), v = props.value || '';
    var rows = (index || []).filter(function (x) { return x.k !== 'قسم'; }), known = rows.some(function (x) { return x.u === v; });
    var shown = rows.filter(function (x) { return x.u === v || !q || (x.k + ' ' + x.t).indexOf(q) > -1; }), groups = {};
    shown.forEach(function (x) { (groups[x.k] = groups[x.k] || []).push(x); });
    return h('div', { style: { display: 'grid', gap: '6px' } },
      h('input', { type: 'search', dir: 'rtl', placeholder: 'ابحث في محتوى الموقع', 'aria-label': 'ابحث في محتوى الموقع', style: box, value: st[0], onChange: function (e) { st[1](e.target.value); } }),
      h('select', { id: props.forID, dir: 'rtl', style: box, value: v, onChange: function (e) { props.onChange(e.target.value); } },
        h('option', { value: '' }, 'بلا مورد'),
        v && index && !known ? h('option', { value: v }, 'غير منشور: ' + v) : null,
        Object.keys(groups).map(function (k) { return h('optgroup', { key: k, label: k }, groups[k].map(function (x) { return h('option', { key: x.u + x.t, value: x.u }, x.t); })); })));
  });
})();
