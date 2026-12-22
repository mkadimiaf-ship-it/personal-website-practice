// معاينة البصيرة داخل المحرر بهيئتها في الموقع
(function () {
  if (!window.CMS || !CMS.React) return;
  var h = CMS.React.createElement;
  function bold(text) {
    return text.split(/\*\*(.+?)\*\*/g).map(function (part, i) { return i % 2 ? h('strong', { key: i }, part) : part.replace(/\*/g, ''); });
  }
  // القيم التلقائية نفسها التي يولّدها insights_build.py حين تُترك الحقول فارغة
  function excerpt(text, limit) {
    text = text.replace(/\*+/g, '').split(/\s+/).filter(Boolean).join(' ');
    return text.length <= limit ? text : text.slice(0, limit).replace(/ [^ ]*$/, '').replace(/[،.؛: ]+$/, '') + '…';
  }
  function searchPreview(get) {
    var title = get('title') || '', full = title + ' · بصائر في النفس', text = get('text') || '';
    var rows = [
      ['العنوان', get('seo_title') || (full.length <= 65 ? full : title)],
      ['الوصف', get('seo_description') || excerpt(text, 155)]];
    if (get('image')) rows.push(['وصف الصورة', get('image_alt') || 'تصميم بصيرة «' + title + '»: ' + excerpt(text, 110)]);
    return h('section', { style: { marginTop: '48px', padding: '20px 24px', border: '1px solid #cfd8d6', borderRadius: '8px', fontSize: '15px', lineHeight: 1.8 } },
      h('b', null, 'بيانات محركات البحث (لا تظهر للزائر)'),
      rows.map(function (r, i) { return h('p', { key: i, style: { marginTop: '8px' } }, h('b', null, r[0] + ': '), r[1]); }));
  }
  function InsightPreview(props) {
    var get = function (k) { return props.entry.getIn(['data', k]); };
    var image = get('image'), author = get('author'), source = get('source'), topic = get('topic'), reading = String(get('reading') || '').trim();
    var url = image ? String(props.getAsset(image) || '') : '';
    return h('article', { className: 'wrap page post ins', dir: 'rtl', lang: 'ar' },
      h('header', { className: 'page-head' },
        h('h1', null, get('title') || 'عنوان البصيرة'),
        h('p', { className: 'ins-meta' }, topic ? h('span', { className: 'topic' }, topic) : null, h('span', null, String(get('published') || '').slice(0, 10)))),
      h('div', { className: 'ins-body' + (url ? ' has-image' : '') },
        url ? h('figure', { className: 'ins-image' }, h('img', { src: url, alt: '' })) : null,
        h('div', { className: 'ins-text' },
          h('figure', { className: 'ins-core' },
            h('blockquote', null, h('p', { style: { whiteSpace: 'pre-line' } }, get('text') || '')),
            author || source ? h('figcaption', null, author ? h('b', null, author) : null, source ? h('cite', null, source) : null) : null),
          reading ? h('h2', null, 'القراءة التأملية') : null,
          reading ? h('div', { className: 'ins-reading' }, reading.split(/\n\n+/).filter(Boolean).map(function (p, i) { return h('p', { key: i }, bold(p)); })) : null)),
      searchPreview(get));
  }
  CMS.registerPreviewStyle('/assets/site/site.css', { collection: 'insights' });
  CMS.registerPreviewStyle('/assets/site/pages.css', { collection: 'insights' });
  CMS.registerPreviewStyle('/assets/insights/insights.css', { collection: 'insights' });
  CMS.registerPreviewTemplate('insights', InsightPreview);
})();
