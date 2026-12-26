// محرر بطاقات المهارات: معاينة البطاقة ونواقصها أثناء الكتابة، وحقلا الرقم والتصنيف. شكل البطاقة في assets/skills/render.js
// اختيار الموارد المرتبطة من الحقل case-resource في case-editor.js
(function () {
  if (!window.CMS || !CMS.React || !window.SkillRender) return;
  var R = CMS.React, h = R.createElement, Render = window.SkillRender, INK = '#075550', jobs = {};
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
  function page(c, slug, index, units) {
    var known = {}, base = location.origin + '/skills/', kinds = {};
    (index || []).forEach(function (x) { known[x.u] = x; });
    ((units && units.catalog) || []).forEach(function (x) { kinds[x.u] = x.k; });
    var related = (c.related || []).map(function (r) { var x = r && known[String(r.url || '')]; return x && { url: '../' + r.url, title: x.t, kind: kinds[r.url] || x.k, note: r.note }; }).filter(Boolean);
    var css = ['site/site', 'site/pages', 'skills/skills'].map(function (n) { return '<link rel="stylesheet" href="' + location.origin + '/assets/' + n + '.css">'; }).join('');
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><base href="' + base + '" target="_blank">' + css + '</head><body>'
      + Render.page(c, { slug: slug, url: base + slug + '.html', related: related }) + '<script src="' + location.origin + '/assets/skills/skills.js"><\/script></body></html>';
  }
  function Preview(props) {
    var c = props.entry.get('data'), index = useJson('/search-index.json'), units = useJson('units.json'), list = useJson('skills.json');
    c = c && c.toJS ? c.toJS() : c || {};
    var slug = props.entry.get('slug') || 'new-skill', html = page(c, slug, index, units), st = R.useState(html), wide = R.useState(false), issues = Render.problems(c);
    R.useEffect(function () { var t = setTimeout(function () { st[1](html); }, 600); return function () { clearTimeout(t); }; }, [html]);   // لا تُعاد المعاينة مع كل حرف
    if (list && c.number && list.skills.some(function (x) { return String(x.number) === String(c.number) && x.slug !== slug; })) issues.push('رقم البطاقة مستعمل في بطاقة أخرى');
    var line = { margin: 0, padding: '10px 14px', fontSize: '14px', lineHeight: 1.8 };
    return h('div', { dir: 'rtl', lang: 'ar', style: { display: 'flex', flexDirection: 'column', gap: '10px', height: '100vh', boxSizing: 'border-box', padding: '10px', fontFamily: '"IBM Plex Sans Arabic",Tahoma,sans-serif' } },
      h('button', { type: 'button', onClick: function () { wide[1](!wide[0]); }, style: { alignSelf: 'flex-start', minHeight: '36px', padding: '0 14px', border: '1px solid ' + INK, background: '#fff', color: INK, font: 'inherit', fontSize: '14px', cursor: 'pointer' } }, wide[0] ? 'عرض الجوال' : 'عرض الحاسوب'),
      issues.length ? h('details', { open: true, style: Object.assign({ background: '#FBE9E7', color: '#8C1D18' }, line) }, h('summary', { style: { cursor: 'pointer' } }, 'راجع ما يلي قبل النشر'), h('ul', { style: { margin: '6px 0 0', paddingInlineStart: '20px' } }, issues.map(function (x) { return h('li', { key: x }, x); })))
        : h('p', { style: Object.assign({ background: '#F8F6F0', color: INK }, line) }, 'البطاقة مكتملة وجاهزة للنشر.'),
      h('iframe', { title: 'معاينة البطاقة', srcDoc: st[0], style: { flex: 1, minHeight: '420px', width: '100%', maxWidth: wide[0] ? 'none' : '420px', margin: '0 auto', border: '1px solid #BFD5CF', background: '#fff' } }));
  }
  CMS.registerPreviewTemplate('skills', Preview);

  /* ===== رقم البطاقة: التالي بعد أكبر رقم ===== */
  CMS.registerFieldType('skill-number', function (props) {
    var list = useJson('skills.json'), empty = props.value === undefined || props.value === null || props.value === '';
    R.useEffect(function () { if (list && empty) props.onChange(list.skills.reduce(function (m, x) { return Math.max(m, +x.number || 0); }, 0) + 1); }, [list]);
    return h('input', { id: props.forID, type: 'number', min: 1, dir: 'ltr', style: Object.assign({}, box, { width: '120px' }), value: empty ? '' : props.value, onChange: function (e) { props.onChange(e.target.value ? parseInt(e.target.value, 10) : null); } });
  });

  /* ===== التصنيف: من السابق أو جديد ===== */
  CMS.registerFieldType('skill-tag', function (props) {
    var list = useJson('skills.json'), seen = {};
    ((list && list.skills) || []).forEach(function (x) { if (x.category) seen[x.category] = 1; });
    return h('div', null,
      h('input', { id: props.forID, type: 'text', dir: 'rtl', list: props.forID + '-list', style: box, value: props.value || '', onChange: function (e) { props.onChange(e.target.value); } }),
      h('datalist', { id: props.forID + '-list' }, Object.keys(seen).map(function (v) { return h('option', { key: v, value: v }); })));
  });
})();
