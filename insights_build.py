"""منتج «بصائر في النفس»: يولّد صفحات insights/ من ملفات content/insights.
يستدعيه build.py، ولا يُشغَّل وحده."""
import glob, hashlib, json, os, re, struct
from urllib.parse import quote, urlsplit

TITLE = 'بصائر في النفس'
TAGLINE = 'قراءات معرفية قصيرة، تتسع فيها مساحات النظر والتأمل في النفس والإنسان'
REQUIRED = {'slug': 'الاسم في الرابط', 'title': 'العنوان', 'text': 'النص أو الفكرة المركزية'}

def s(m, key):
    return str(m.get(key) or '').strip()

def day(m):
    """تاريخ النشر بلا وقت، أو نص فارغ لأنه حقل اختياري."""
    return s(m, 'published')[:10]

def words(m):
    return [k.strip() for k in (m.get('keywords') or []) if k and k.strip()]

def excerpt(text, limit):
    text = ' '.join(text.split())
    return text if len(text) <= limit else text[:limit].rsplit(' ', 1)[0].rstrip('،.؛: ') + '…'

def plain(md):
    return re.sub(r'\*+', '', md)

def load(b):
    items = []
    for jf in sorted(glob.glob(os.path.join(b.ROOT, 'content', 'insights', '*.json'))):
        m = json.loads(b.read(jf))
        if m.get('status') != 'published':
            continue
        for key, label in REQUIRED.items():
            if not s(m, key):
                raise SystemExit('بصيرة ناقصة (' + os.path.basename(jf) + '): الحقل «' + label + '» فارغ')
        if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', m['slug']) or m['slug'] == 'index':
            raise SystemExit('اسم رابط غير صالح في ' + os.path.basename(jf) + ': ' + m['slug'])
        if any(x['slug'] == m['slug'] for x in items):
            raise SystemExit('اسم الرابط مكرر في بصيرتين: ' + m['slug'])
        items.append(m)
    items.sort(key=lambda m: (s(m, 'published'), m['slug']), reverse=True)
    return items

def image_size(path):
    """مقاس الصورة من ترويسة الملف، حتى تُحجز مساحتها قبل تحميلها."""
    try:
        with open(path, 'rb') as f:
            d = f.read()
        if d[:4] == b'RIFF' and d[8:12] == b'WEBP':
            kind = d[12:16]
            if kind == b'VP8X':
                return 1 + int.from_bytes(d[24:27], 'little'), 1 + int.from_bytes(d[27:30], 'little')
            if kind == b'VP8L':
                n = int.from_bytes(d[21:25], 'little')
                return (n & 0x3FFF) + 1, ((n >> 14) & 0x3FFF) + 1
            w, h = struct.unpack('<HH', d[26:30])
            return w & 0x3FFF, h & 0x3FFF
        if d[:8] == b'\x89PNG\r\n\x1a\n':
            return struct.unpack('>II', d[16:24])
        if d[:2] == b'\xff\xd8':
            i = 2
            while i < len(d) - 9:
                if d[i + 1] in (0xC0, 0xC1, 0xC2):
                    h, w = struct.unpack('>HH', d[i + 5:i + 9])
                    return w, h
                i += 2 + struct.unpack('>H', d[i + 2:i + 4])[0]
        at = d.find(b'ispe')
        if at > 0:
            return struct.unpack('>II', d[at + 8:at + 16])
    except (OSError, struct.error, IndexError):
        pass
    return 1080, 1920

def image(b, m):
    src = s(m, 'image').lstrip('/')
    if not src:
        return None
    w, h = image_size(os.path.join(b.ROOT, src))
    return {'src': b.esc('../' + quote(src)), 'w': w, 'h': h,
            'alt': b.esc(s(m, 'image_alt') or 'تصميم بصيرة: ' + m['title'])}

def meta_html(b, m, link=False):
    topic = s(m, 'topic')
    parts = []
    if topic:
        parts.append('<a class="topic" href="./?topic=' + quote(topic) + '">' + b.esc(topic) + '</a>' if link
               else '<span class="topic">' + b.esc(topic) + '</span>')
    if day(m):
        parts.append('<time datetime="' + day(m) + '">' + b.ar_date(day(m)) + '</time>')
    return '<p class="ins-meta">' + '<span aria-hidden="true">·</span>'.join(parts) + '</p>' if parts else ''

def url_of(b, m):
    return b.DOMAIN + '/insights/' + m['slug'] + '.html'

def card(b, m):
    img = image(b, m)
    thumb = ('<div class="ins-thumb"><img src="%(src)s" alt="" width="%(w)s" height="%(h)s" loading="lazy" decoding="async"></div>' % img) if img else ''
    return ('      <article class="ins-card" data-slug="' + m['slug'] + '" data-topic="' + b.esc(s(m, 'topic'))
            + '" data-keys="' + b.esc('|'.join(words(m))) + '">' + thumb + '<div class="ins-card-text">'
            + meta_html(b, m) +
            '<h2><a href="' + m['slug'] + '.html">' + b.esc(m['title']) + '</a></h2>'
            '<p class="x">' + b.esc(excerpt(m['text'], 150)) + '</p>'
            '<button class="ins-share-mini" type="button" data-share data-title="' + b.esc(m['title'])
            + '" data-url="' + url_of(b, m) + '">مشاركة</button></div></article>\n')

def archive(b, items):
    if not items:
        return '    <p class="ins-empty">تُنشر البصائر هنا قريبًا.</p>'
    topics = sorted({s(m, 'topic') for m in items} - {''})
    keys = sorted({k for m in items for k in words(m)})
    out = '    <div class="ins-tools" role="search"><input id="insQ" type="search" placeholder="ابحث في نصوص البصائر" aria-label="ابحث في نصوص البصائر">'
    if keys:
        out += ('<select id="insKey" aria-label="التصفية بحسب المفهوم"><option value="">كل المفاهيم</option>'
                + ''.join('<option>' + b.esc(k) + '</option>' for k in keys) + '</select>')
    out += '</div>\n'
    if topics:
        out += ('    <div class="ins-topics" id="insTopics" role="group" aria-label="التصفية بحسب الموضوع"><button type="button" data-topic="" aria-pressed="true">الكل</button>'
                + ''.join('<button type="button" data-topic="' + b.esc(t) + '" aria-pressed="false">' + b.esc(t) + '</button>' for t in topics) + '</div>\n')
    return (out + '    <p class="ins-status" id="insStatus" role="status"></p>\n'
            '    <div class="ins-list" id="insList" data-index="search.json">\n' + ''.join(card(b, m) for m in items) + '    </div>\n'
            '    <button class="btn ins-more" id="insMore" type="button" hidden>عرض المزيد</button>')

def links_html(b, m, arts):
    by_slug = {a['slug']: a for a in arts}
    out = []
    for l in m.get('links') or []:
        if l.get('type') == 'article':
            a = by_slug.get(l.get('article'))   # مقالة حُذفت أو أُرشفت: يُترك الرابط بلا خطأ
            if a:
                out.append(('../' + a['slug'] + '.html', a['axis'] + ' · مقالة مرتبطة', a['title']))
        elif l.get('type') == 'page' and s(l, 'label') and s(l, 'url'):
            u = urlsplit(s(l, 'url'))
            if u.scheme not in ('', 'http', 'https'):
                continue
            href = s(l, 'url') if u.scheme else '../' + s(l, 'url').lstrip('/')
            out.append((href, 'من الموقع', s(l, 'label')))
    if not out:
        return ''
    return ('      <div class="ins-links">' + ''.join('<a class="related" href="' + b.esc(h) + '"><small>' + b.esc(k) + '</small><b>'
            + b.esc(t) + '</b></a>' for h, k, t in out) + '</div>\n')

def share_html(b, m):
    url, title = url_of(b, m), b.esc(m['title'])
    q, t = quote(url, safe=''), quote(m['title'], safe='')
    ext = ' target="_blank" rel="noopener"'
    return ('        <div class="ins-share" role="group" aria-label="مشاركة البصيرة"><span>شارك البصيرة:</span>'
            '<button type="button" data-native hidden data-title="' + title + '" data-url="' + url + '">مشاركة…</button>'
            '<a href="https://wa.me/?text=' + t + '%20' + q + '"' + ext + '>واتساب</a>'
            '<a href="https://x.com/intent/post?text=' + t + '&amp;url=' + q + '"' + ext + '>X</a>'
            '<a href="https://t.me/share/url?url=' + q + '&amp;text=' + t + '"' + ext + '>تيليجرام</a>'
            '<button type="button" data-copy data-url="' + url + '">نسخ الرابط</button></div>\n')

def reading_html(b, m):
    if not s(m, 'reading'):   # حقل اختياري: يختفي عنوانه معه
        return ''
    return ('        <h2>القراءة التأملية</h2>\n        <div class="ins-reading">\n'
            + b.render_body([{'type': 'paragraph', 'text': m['reading']}]) + '\n        </div>\n')

def page(b, m, tpl, arts):
    img = image(b, m)
    author, source = s(m, 'author'), s(m, 'source')
    cite = ''
    if author or source:
        cite = ('          <figcaption>' + ('<b>' + b.esc(author) + '</b>' if author else '')
                + ('<cite>' + b.esc(source) + '</cite>' if source else '') + '</figcaption>\n')
    keys = words(m)
    return fill(tpl, {
        'title': b.esc(m['title']),
        'meta_html': meta_html(b, m, link=True),
        'has_image': ' has-image' if img else '',
        'image_html': ('      <figure class="ins-image"><img src="%(src)s" alt="%(alt)s" width="%(w)s" height="%(h)s" loading="lazy" decoding="async">'
                       '<a class="dl-img" href="%(src)s" download>تنزيل الصورة</a></figure>\n' % img) if img else '',
        'text_html': b.inline(m['text'].strip()).replace('\n', '<br>'),
        'cite_html': cite,
        'reading_html': reading_html(b, m),
        'keywords_html': ('        <ul class="ins-keys" aria-label="المفاهيم">' + ''.join('<li><a href="./?key=' + quote(k) + '">' + b.esc(k) + '</a></li>' for k in keys) + '</ul>\n') if keys else '',
        'share_html': share_html(b, m),
        'links_html': links_html(b, m, arts),
    })

def fill(tpl, values):
    """استبدال في مرور واحد، فلا يتأثر نص المحتوى لو احتوى على أقواس مزدوجة."""
    return re.sub(r'\{\{(\w+)\}\}', lambda x: values[x.group(1)], tpl)

def json_ld(b, m):
    data = {'@context': 'https://schema.org', '@type': 'Article', 'headline': m['title'], 'inLanguage': 'ar',
            'mainEntityOfPage': url_of(b, m),
            'author': {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': b.DOMAIN + '/'}}
    if day(m):
        data['datePublished'] = day(m)
    if s(m, 'image'):
        data['image'] = b.DOMAIN + '/' + quote(s(m, 'image').lstrip('/'))
    if words(m):
        data['keywords'] = words(m)
    published = '<meta property="article:published_time" content="' + day(m) + '">\n' if day(m) else ''
    return (published + '<script type="application/ld+json">'
            + json.dumps(data, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n')

def outputs(b, items, arts):
    T = os.path.join(b.ROOT, 'templates', 'insights')
    shell, tpl = b.read(os.path.join(T, 'shell.html')), b.read(os.path.join(T, 'insight.html'))
    A = os.path.join(b.ROOT, 'assets', 'insights')
    version = hashlib.sha256((b.read(os.path.join(A, 'insights.css')) + b.read(os.path.join(A, 'insights.js'))).encode()).hexdigest()[:8]
    common = {'domain': b.DOMAIN, 'version': version, 'n_articles': b.ar(len(arts))}
    out = {'insights/index.html': fill(shell, dict(common, title=TITLE, description=TAGLINE + '.', url=b.DOMAIN + '/insights/',
        og_type='website', extra_head='' if items else '<meta name="robots" content="noindex">\n',
        main=fill(b.read(os.path.join(T, 'archive.html')), {'tagline': TAGLINE + '.', 'content': archive(b, items)}).rstrip()))}
    for m in items:
        out['insights/' + m['slug'] + '.html'] = fill(shell, dict(common, title=b.esc(m['title']),
            description=b.esc(excerpt(plain(m['text']), 160)), url=url_of(b, m), og_type='article',
            extra_head=json_ld(b, m), main=page(b, m, tpl, arts).rstrip()))
    out['insights/search.json'] = json.dumps({m['slug']: ' '.join([m['title'], m['text'], plain(s(m, 'reading')), s(m, 'author'),
        s(m, 'source'), s(m, 'topic')] + words(m)) for m in items}, ensure_ascii=False)
    return out

def stale(b, out):
    """صفحات بصائر أُلغي نشرها أو حُذفت، فيجب أن تختفي من الموقع."""
    found = ('insights/' + os.path.basename(p) for p in glob.glob(os.path.join(b.ROOT, 'insights', '*.html')))
    return sorted(n for n in found if n not in out)

def home(b, items):
    """المساحة المختصرة في الرئيسية. لا تظهر قبل نشر أول بصيرة."""
    if not items:
        return ''
    return ('  <!-- بصائر في النفس -->\n'
            '  <section class="wrap insights" aria-labelledby="insights-title">\n'
            '    <div class="ins-head"><div><h2 id="insights-title">' + TITLE + '</h2><p>' + TAGLINE + '</p></div>'
            '<a href="insights/">جميع البصائر ←</a></div>\n'
            '    <ul class="ins-latest">'
            + ''.join('<li><a href="insights/' + m['slug'] + '.html"><b>' + b.esc(m['title']) + '</b><span>'
                      + b.esc(excerpt(plain(m['text']), 90)) + '</span></a></li>' for m in items[:3])
            + '</ul>\n  </section>\n\n')

def sitemap_urls(b, items):
    if not items:
        return []
    return [(b.DOMAIN + '/insights/', '')] + [(url_of(b, m), day(m)) for m in items]
