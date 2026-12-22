// معاينة البصيرة داخل المحرر بهيئتها في الموقع
(function () {
  if (!window.CMS || !CMS.React) return;
  var h = CMS.React.createElement;
  function bold(text) {
    return text.split(/\*\*(.+?)\*\*/g).map(function (part, i) { return i % 2 ? h('strong', { key: i }, part) : part.replace(/\*/g, ''); });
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
          reading ? h('div', { className: 'ins-reading' }, reading.split(/\n\n+/).filter(Boolean).map(function (p, i) { return h('p', { key: i }, bold(p)); })) : null)));
  }
  CMS.registerPreviewStyle('/assets/insights/insights.css', { collection: 'insights' });
  CMS.registerPreviewTemplate('insights', InsightPreview);
})();
