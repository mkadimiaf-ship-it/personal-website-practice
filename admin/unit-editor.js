// محرر الوحدات الإرشادية: معاينة الوحدة ونسبة اكتمالها ونواقصها أثناء الكتابة، وقوائم ربط الموارد. شكل الوحدة وفحصها في assets/units/render.js
(function () {
  if (!window.CMS || !CMS.React || !window.UnitRender) return;
  var R = CMS.React, h = R.createElement, Render = window.UnitRender, INK = '#075550', job = null;
  function useData() {
    var st = R.useState(null);
    R.useEffect(function () {
      var live = true;
      job = job || fetch('units.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { job = null; return null; });
      job.then(function (d) { if (live) st[1](d); });
      return function () { live = false; };
    }, []);
    return st[0];
  }
  var box = { width: '100%', minHeight: '40px', boxSizing: 'border-box', padding: '6px 12px', border: '1px solid #8a9a96', borderRadius: '4px', background: 'transparent', color: 'inherit', font: 'inherit' };

  /* ===== المعاينة ===== */
  function page(u, slug, known, cover) {
    var css = ['site/site', 'site/pages', 'units/units'].map(function (n) { return '<link rel="stylesheet" href="' + location.origin + '/assets/' + n + '.css">'; }).join('');
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><base href="' + location.origin + '/units/">' + css + '</head><body>'
      + Render.page(cover ? Object.assign({}, u, { cover: cover }) : u, { slug: slug, known: known, preview: true })
      // الروابط تفتح في تبويب جديد، وروابط المحطات تنتقل داخل المعاينة
      + '<script>document.addEventListener("click",function(e){var a=e.target.closest("a");if(!a)return;e.preventDefault();var x=a.getAttribute("href");if(x[0]==="#"){var t=document.getElementById(x.slice(1));if(t)t.scrollIntoView();}else window.open(a.href,"_blank","noopener");});<\/script>'
      + '<script src="' + location.origin + '/assets/units/units.js"><\/script></body></html>';
  }
  function Preview(props) {
    var u = props.entry.get('data'), data = useData(), known = {};
    u = u && u.toJS ? u.toJS() : u || {};
    ((data && data.catalog) || []).forEach(function (x) { known[x.u] = x; });
    var asset = u.cover && props.getAsset ? props.getAsset(u.cover) : null, cover = asset ? String(asset.url || asset) : '';
    var slug = props.entry.get('slug') || 'new-unit', html = page(u, slug, known, /^(blob:|data:|https?:)/.test(cover) ? cover : ''), st = R.useState(html), wide = R.useState(false);
    R.useEffect(function () { var t = setTimeout(function () { st[1](html); }, 600); return function () { clearTimeout(t); }; }, [html]);   // لا تُعاد المعاينة مع كل حرف
    var r = Render.review(u, known);
    if (data && u.number && data.units.some(function (x) { return String(x.number) === String(u.number) && x.slug !== slug; })) r.missing.unshift('رقم الوحدة مستعمل في وحدة أخرى');
    var other = u.featured && data && data.units.find(function (x) { return x.featured && x.slug !== slug; });
    if (other) r.missing.unshift('«' + other.title + '» محددة أيضًا وحدةً مميزة. ألغِ تمييزها لتظهر هذه في صدر الصفحة');
    function group(title, items, color, back) {
      return items.length ? h('details', { open: color !== INK, style: { background: back, color: color, padding: '8px 14px', fontSize: '14px', lineHeight: 1.8 } }, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, title + ' (' + Render.ar(items.length) + ')'),
        h('ul', { style: { margin: '6px 0 0', paddingInlineStart: '20px', maxHeight: '180px', overflow: 'auto' } }, items.map(function (x) { return h('li', { key: x }, x); }))) : null;
    }
    return h('div', { dir: 'rtl', lang: 'ar', style: { display: 'flex', flexDirection: 'column', gap: '10px', minHeight: '100vh', boxSizing: 'border-box', padding: '10px', fontFamily: '"IBM Plex Sans Arabic",Tahoma,sans-serif' } },
      h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', fontSize: '14px' } },
        h('b', { id: 'unit-percent' }, 'اكتمال الوحدة: ' + (data ? Render.ar(r.percent) + '٪' : '…')),
        h('progress', { max: 100, value: r.percent, 'aria-labelledby': 'unit-percent', style: { flex: 1, minWidth: '80px', accentColor: INK } }),
        h('button', { type: 'button', onClick: function () { wide[1](!wide[0]); }, style: { minHeight: '36px', padding: '0 14px', border: '1px solid ' + INK, background: '#fff', color: INK, font: 'inherit', cursor: 'pointer' } }, wide[0] ? 'عرض الجوال' : 'عرض الحاسوب')),
      data ? [group('يمنع النشر', r.blockers, '#8C1D18', '#FBE9E7'), group('روابط غير صالحة', r.broken, '#8C1D18', '#FBE9E7'), group('يحتاج إلى استكمال', r.missing, INK, '#F8F6F0')].map(function (x, i) { return x && R.cloneElement(x, { key: i }); }) : null,
      data && !r.blockers.length && !r.broken.length && !r.missing.length ? h('p', { style: { margin: 0, padding: '10px 14px', background: '#F8F6F0', color: INK, fontSize: '14px' } }, 'الوحدة مكتملة وجاهزة للنشر.') : null,
      h('iframe', { title: 'معاينة الوحدة', srcDoc: st[0], style: { flex: 1, minHeight: '560px', width: '100%', maxWidth: wide[0] ? 'none' : '420px', margin: '0 auto', border: '1px solid #BFD5CF', background: '#fff' } }));
  }
  CMS.registerPreviewTemplate('units', Preview);

  /* ===== رقم الوحدة: التالي بعد أكبر رقم ===== */
  CMS.registerFieldType('unit-number', function (props) {
    var data = useData(), empty = props.value === undefined || props.value === null || props.value === '';
    R.useEffect(function () { if (data && empty) props.onChange(data.units.reduce(function (m, x) { return Math.max(m, +x.number || 0); }, 0) + 1); }, [data]);
    return h('input', { id: props.forID, type: 'number', min: 1, dir: 'ltr', style: Object.assign({}, box, { width: '120px' }), value: empty ? '' : props.value, onChange: function (e) { props.onChange(e.target.value ? parseInt(e.target.value, 10) : null); } });
  });

  /* ===== الموضوع: من السابق أو جديد ===== */
  CMS.registerFieldType('unit-tag', function (props) {
    var data = useData(), seen = {};
    ((data && data.units) || []).forEach(function (x) { if (x.topic) seen[x.topic] = 1; });
    return h('div', null,
      h('input', { id: props.forID, type: 'text', dir: 'rtl', list: props.forID + '-list', style: box, value: props.value || '', onChange: function (e) { props.onChange(e.target.value); } }),
      h('datalist', { id: props.forID + '-list' }, Object.keys(seen).map(function (v) { return h('option', { key: v, value: v }); })));
  });

  /* ===== ربط مورد منشور. حقل الحالة يعرض الحالات وحدها، وحقل المهارة يعرض المهارات وحدها ===== */
  var ONLY = { 'case': 'حالة', skill: 'مهارة' };
  CMS.registerFieldType('unit-resource', function (props) {
    var data = useData(), st = R.useState(''), q = st[0].trim(), v = props.value || '', only = ONLY[props.field.get('name')], groups = {};
    var rows = ((data && data.catalog) || []).filter(function (x) { return !only || x.k === only; }), known = ((data && data.catalog) || []).some(function (x) { return x.u === v; });
    rows.filter(function (x) { return x.u === v || !q || (x.k + ' ' + x.t).indexOf(q) > -1; }).forEach(function (x) { (groups[x.k] = groups[x.k] || []).push(x); });
    return h('div', { style: { display: 'grid', gap: '6px' } },
      rows.length > 5 ? h('input', { type: 'search', dir: 'rtl', placeholder: 'ابحث في الموارد المنشورة', 'aria-label': 'ابحث في الموارد المنشورة', style: box, value: st[0], onChange: function (e) { st[1](e.target.value); } }) : null,
      h('select', { id: props.forID, dir: 'rtl', style: box, value: v, onChange: function (e) { props.onChange(e.target.value); } },
        h('option', { value: '' }, data && !rows.length ? 'لا ' + (only === 'مهارة' ? 'مهارات' : only === 'حالة' ? 'حالات' : 'موارد') + ' منشورة بعد' : 'بلا مورد'),
        v && data && !known ? h('option', { value: v }, 'غير منشور: ' + v) : null,
        Object.keys(groups).map(function (k) { return h('optgroup', { key: k, label: k }, groups[k].map(function (x) { return h('option', { key: x.u, value: x.u }, x.t); })); })));
  });
})();
