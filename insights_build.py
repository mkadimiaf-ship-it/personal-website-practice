"""منتج «بصائر في النفس»: يولّد صفحات insights/ من ملفات content/insights.
يستدعيه build.py، ولا يُشغَّل وحده."""
import base64, glob, hashlib, io, json, os, re, shutil, subprocess, tempfile
from urllib.parse import quote

TITLE = 'بصائر في النفس'
TAGLINE = 'تأملات وقراءات حرة في النفس والإنسان والسلوك'
WRITER = 'أنس الصامل'
WRITER_FULL = 'أنس بن عبدالرحمن الصامل'
REQUIRED = {'title': 'العنوان الرئيسي', 'text': 'نص البصيرة'}

def s(m, key):
    return str(m.get(key) or '').strip()

def day(m):
    """تاريخ النشر بلا وقت، أو نص فارغ لأنه حقل اختياري."""
    return s(m, 'published')[:10]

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
        m['slug'] = s(m, 'slug') or os.path.basename(jf)[:-5]   # الرابط الدائم من اسم الملف ما لم يُكتب في السجل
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

# الملفات المولَّدة لكل بصيرة. في اسم كل ملف بصمة ما وُلِّد منه، فإن تغيّر نص أو صورة أو قالب تولّدت بطاقة جديدة.
MEDIA_DIR = 'insights/img/'
CARD_W, CARD_H = 1080, 1920
THUMB_W, PHOTO_W, OG = 540, 1020, (1200, 630)
CARD_FIELDS = ('title', 'subtitle', 'text', 'source', 'published', 'author')

def photo(b, m):
    """الصورة الأصلية التي رفعها الكاتب، ولا تُمس. تُشتق منها نسخة خفيفة لبطاقة الصفحة الرئيسية."""
    src = s(m, 'image').lstrip('/')
    if not src:
        return None
    path = os.path.join(b.ROOT, src)
    if not os.path.isfile(path):
        raise SystemExit('صورة البصيرة «' + m['title'] + '» غير موجودة: ' + src)
    with open(path, 'rb') as f:
        data = f.read()
    return {'path': path, 'src': src, 'data': data, 'view': MEDIA_DIR + m['slug'] + '-' + hashlib.sha256(b'1' + data).hexdigest()[:8] + '-view.webp',
            'alt': s(m, 'image_alt')}

def card_data(b, m):
    d = {k: s(m, k) for k in CARD_FIELDS}
    d.update(published=day(m), author=d['author'] or WRITER, crop=m.get('crop') or None)
    return d

def card(b, m):
    """البطاقة البصرية: مسارات نسخها من جذر الموقع."""
    img = photo(b, m)
    engine = b.read(os.path.join(b.ROOT, 'assets', 'insights', 'card.js'))
    key = hashlib.sha256((engine + json.dumps(card_data(b, m), ensure_ascii=False, sort_keys=True)).encode() + (img['data'] if img else b'')).hexdigest()[:8]
    base = MEDIA_DIR + m['slug'] + '-card-' + key
    return {'png': base + '.png', 'view': base + '.webp', 'thumb': base + '-thumb.webp', 'og': base + '-og.jpg', 'name': m['slug'] + '.png',
            'alt': '، '.join(x for x in (m['title'], s(m, 'subtitle')) if x) + '. ' + ' '.join(plain(m['text']).split())
                   + (' المصدر: ' + s(m, 'source') if s(m, 'source') else '')}

def media(b, items):
    """الملفات المطلوبة: اسم الملف ← دالة تولّد محتواه."""
    out = {}
    for m in items:
        c, img, made = card(b, m), photo(b, m), {}
        def png(m=m, c=c, made=made):
            path = os.path.join(b.ROOT, c['png'])
            if 'png' not in made:
                made['png'] = open(path, 'rb').read() if os.path.exists(path) else render_card(b, m)
            return made['png']
        out[c['png']] = png
        for kind in ('view', 'thumb', 'og'):
            out[c[kind]] = lambda png=png, kind=kind: derive(io.BytesIO(png()), kind)
        if img:
            out[img['view']] = lambda img=img: derive(img['path'], 'photo')
    return out

def data_uri(kind, data):
    return 'data:' + kind + ';base64,' + base64.b64encode(data).decode()

def find_chrome():
    for name in (os.environ.get('CHROME'), 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser',
                 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'):
        path = name and shutil.which(name)
        if path:
            return path
    raise SystemExit('توليد البطاقات يحتاج متصفح Chrome. إن كان في مسار آخر فاكتبه في المتغير CHROME')

def render_card(b, m):
    """يرسم البطاقة بالمحرك نفسه الذي تستعمله لوحة الإدارة: assets/insights/card.js"""
    A = os.path.join(b.ROOT, 'assets', 'insights')
    fonts = {}
    for w in (400, 500, 600, 700):
        for sub in ('ar', 'la'):
            with open(os.path.join(A, 'fonts', 'plex-%d-%s.woff2' % (w, sub)), 'rb') as f:
                fonts['%d%s' % (w, sub)] = data_uri('font/woff2', f.read())
    img = photo(b, m)
    kinds = {'jpg': 'jpeg', 'jpeg': 'jpeg', 'webp': 'webp', 'png': 'png', 'avif': 'avif'}
    ext = img['src'].rsplit('.', 1)[-1].lower() if img else ''
    if img and ext not in kinds:
        raise SystemExit('صيغة صورة غير مدعومة في البصيرة «' + m['title'] + '»: ' + ext)
    payload = {'fonts': fonts, 'data': card_data(b, m), 'image': data_uri('image/' + kinds[ext], img['data']) if img else ''}
    html = ('<!doctype html><meta charset="utf-8"><body><script>' + b.read(os.path.join(A, 'card.js')) + '</script><script>(async function(){var out;try{var p='
            + json.dumps(payload).replace('<', '\\u003c') + ';await BasairCard.loadFonts(function(w,s){return p.fonts[w+s];});'
            'if(p.image){p.data.image=await new Promise(function(ok,no){var i=new Image();i.onload=function(){ok(i);};i.onerror=function(){no("image");};i.src=p.image;});}'
            'var c=document.createElement("canvas");BasairCard.draw(c,p.data);out=c.toDataURL("image/png");}catch(e){out="ERROR "+e;}'
            'document.body.textContent="[["+out+"]]";})();</script></body>')
    with tempfile.TemporaryDirectory() as tmp:
        page_file = os.path.join(tmp, 'card.html')
        with open(page_file, 'w', encoding='utf-8') as f:
            f.write(html)
        run = subprocess.run([find_chrome(), '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none',
                              '--user-data-dir=' + os.path.join(tmp, 'profile'), '--virtual-time-budget=30000', '--dump-dom', 'file://' + page_file],
                             capture_output=True, text=True, encoding='utf-8', timeout=180)
    found = re.search(r'\[\[data:image/png;base64,([A-Za-z0-9+/=]+)\]\]', run.stdout)
    if not found:
        error = re.search(r'\[\[(ERROR[^\]]*)', run.stdout)
        raise SystemExit('تعذّر توليد بطاقة «' + m['title'] + '»: ' + (error.group(1) if error else run.stderr[-600:]))
    return base64.b64decode(found.group(1))

def derive(source, kind):
    try:
        from PIL import Image, ImageOps
    except ImportError:
        raise SystemExit('توليد الصور يحتاج مكتبة Pillow:  pip install pillow')
    with Image.open(source) as im:
        im = ImageOps.exif_transpose(im)
        icc = im.info.get('icc_profile')
        im = im.convert('RGBA' if im.has_transparency_data else 'RGB') if kind == 'photo' else im.convert('RGB')
    buf = io.BytesIO()
    if kind == 'og':   # البطاقة كاملة دون قص، على خلفية القالب نفسها
        sheet = Image.new('RGB', OG, '#0C2328')
        front = ImageOps.contain(im, OG, Image.LANCZOS)
        sheet.paste(front, ((OG[0] - front.width) // 2, (OG[1] - front.height) // 2))
        sheet.save(buf, 'JPEG', quality=90)
        return buf.getvalue()
    w = {'view': CARD_W, 'thumb': THUMB_W, 'photo': PHOTO_W}[kind]
    if im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(buf, 'WEBP', quality=84 if kind == 'photo' else 90, icc_profile=icc or b'')
    return buf.getvalue()

def seo_title(m):
    """عنوان نتيجة البحث: ما كتبه المحرر، وإلا عنوان البصيرة مع اسم السلسلة إن اتسع المكان."""
    full = m['title'] + ' · ' + TITLE
    return s(m, 'seo_title') or (full if len(full) <= 65 else m['title'])

def seo_description(m):
    return ' '.join(s(m, 'seo_description').split()) or excerpt(plain(m['text']), 155)

def url_of(b, m):
    return b.DOMAIN + '/insights/' + m['slug'] + '.html'

def tile(b, m, i):
    """بطاقة في المعرض: صورة البطاقة وحدها، ونصها كاملًا في الوصف البديل. الضغط يكبّرها، والرابط صفحتها المستقلة."""
    c = card(b, m)
    lazy = ' fetchpriority="high"' if i < 2 else ' loading="lazy"' if i > 4 else ''
    return ('      <li><a class="ins-tile" href="' + m['slug'] + '.html" data-view="../' + c['view'] + '" data-png="../' + c['png'] + '" data-name="' + c['name']
            + '" data-title="' + b.esc(m['title']) + '" data-url="' + url_of(b, m) + '"><img src="../' + c['thumb'] + '" alt="' + b.esc(c['alt'])
            + '" width="' + str(THUMB_W) + '" height="' + str(THUMB_W * CARD_H // CARD_W) + '" decoding="async"' + lazy + '></a></li>\n')

ACTIONS = ('<a class="btn btn-main" data-save href="%(png)s" download="%(name)s">حفظ البطاقة</a>'
           '<button class="btn" type="button" data-share>مشاركة</button>'
           '<button class="btn" type="button" data-copy>نسخ الرابط</button>')

def archive(b, items):
    if not items:
        return '    <p class="ins-empty">تُنشر البصائر هنا قريبًا.</p>'
    return ('    <ul class="ins-gallery" id="insGallery">\n' + ''.join(tile(b, m, i) for i, m in enumerate(items)) + '    </ul>\n'
            '    <button class="btn ins-more" id="insMore" type="button" hidden>تحميل المزيد</button>\n'
            '    <dialog class="ins-view" id="insView" aria-label="عرض البصيرة">\n'
            '      <button class="ins-close" type="button" data-close aria-label="إغلاق">✕</button>\n'
            '      <img alt="" width="1080" height="1920">\n'
            '      <div class="ins-actions">' + ACTIONS % {'png': '', 'name': ''} + '</div>\n'
            '      <p class="ins-note" role="status"></p>\n'
            '    </dialog>')

def share_html(b, m):
    q, t = quote(url_of(b, m), safe=''), quote(m['title'], safe='')
    ext = ' target="_blank" rel="noopener"'
    return ('<p class="ins-share">مشاركة الرابط: <a href="https://wa.me/?text=' + t + '%20' + q + '"' + ext + '>واتساب</a>'
            '<a href="https://x.com/intent/post?text=' + t + '&amp;url=' + q + '"' + ext + '>X</a>'
            '<a href="https://t.me/share/url?url=' + q + '&amp;text=' + t + '"' + ext + '>تيليجرام</a></p>')

def page(b, m, tpl):
    c = card(b, m)
    png = '../' + c['png']
    date = ('<time datetime="' + day(m) + '">' + b.ar_date(day(m)) + '</time>') if day(m) else ''
    return fill(tpl, {
        'title': b.esc(m['title']),
        'subtitle_html': '<p class="ins-sub">' + b.esc(s(m, 'subtitle')) + '</p>' if s(m, 'subtitle') else '',
        'text_html': '\n'.join('          <p>' + b.inline(p.strip()) + '</p>' for p in re.split(r'\n+', m['text'].strip()) if p.strip()),
        'source_html': '<p class="ins-source"><b>المصدر</b> ' + b.esc(s(m, 'source')) + '</p>' if s(m, 'source') else '',
        'by_html': '<p class="ins-by"><b>' + b.esc(s(m, 'author') or WRITER) + '</b>' + date + '</p>',
        'share_html': share_html(b, m),
        'actions': ACTIONS % {'png': png, 'name': c['name']},
        'png': png, 'name': c['name'], 'view': '../' + c['view'], 'url': url_of(b, m), 'alt': b.esc('بطاقة بصيرة: ' + m['title']),
    })

def fill(tpl, values):
    """استبدال في مرور واحد، فلا يتأثر نص المحتوى لو احتوى على أقواس مزدوجة."""
    return re.sub(r'\{\{(\w+)\}\}', lambda x: values[x.group(1)], tpl)

def json_ld(b, m):
    home_url, list_url, c = b.DOMAIN + '/', b.DOMAIN + '/insights/', card(b, m)
    data = {'@type': 'Article', 'headline': m['title'], 'description': seo_description(m), 'inLanguage': 'ar', 'articleBody': plain(m['text'].strip()),
            'mainEntityOfPage': url_of(b, m), 'isPartOf': {'@type': 'CollectionPage', 'name': TITLE, 'url': list_url},
            'author': {'@type': 'Person', 'name': WRITER_FULL, 'url': home_url},
            'image': {'@type': 'ImageObject', 'url': b.DOMAIN + '/' + c['png'], 'width': CARD_W, 'height': CARD_H}}
    if s(m, 'subtitle'):
        data['alternativeHeadline'] = s(m, 'subtitle')
    if day(m):
        data['datePublished'] = day(m)
    if s(m, 'source'):
        data['citation'] = s(m, 'source')
    crumbs = {'@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': n, 'item': u}
        for i, (n, u) in enumerate((('الرئيسية', home_url), (TITLE, list_url), (m['title'], url_of(b, m))), 1)]}
    published = '<meta property="article:published_time" content="' + day(m) + '">\n' if day(m) else ''
    return (published + '<script type="application/ld+json">'
            + json.dumps({'@context': 'https://schema.org', '@graph': [data, crumbs]}, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n')

def record(b, m):
    """السجل المترابط للبصيرة: نصها وصورتها الأصلية وبطاقتها ورابطها وبيانات البحث."""
    img = photo(b, m)
    return {'title': m['title'], 'subtitle': s(m, 'subtitle'), 'text': m['text'].strip(), 'source': s(m, 'source'), 'published': day(m),
            'author': s(m, 'author') or WRITER, 'image': b.DOMAIN + '/' + quote(img['src']) if img else '', 'card': b.DOMAIN + '/' + card(b, m)['png'],
            'url': url_of(b, m), 'seo': {'title': seo_title(m), 'description': seo_description(m)}}

def outputs(b, items):
    T = os.path.join(b.ROOT, 'templates', 'insights')
    shell, tpl = b.read(os.path.join(T, 'shell.html')), b.read(os.path.join(T, 'insight.html'))
    A = os.path.join(b.ROOT, 'assets', 'insights')
    version = hashlib.sha256((b.read(os.path.join(A, 'insights.css')) + b.read(os.path.join(A, 'insights.js'))).encode()).hexdigest()[:8]
    common = {'domain': b.DOMAIN, 'version': version}
    default_og = {'og_image': b.DOMAIN + '/assets/insights/og.jpg', 'og_image_alt': TITLE + ' · ' + WRITER}
    out = {'insights/index.html': fill(shell, dict(common, **default_og, **b.chrome('insights', '../'), title=TITLE, page_title=TITLE + ' · أنس بن عبدالرحمن الصامل', description=TAGLINE + '.', url=b.DOMAIN + '/insights/',
        og_type='website', extra_head='' if items else '<meta name="robots" content="noindex">\n',
        main=fill(b.read(os.path.join(T, 'archive.html')), {'tagline': TAGLINE + '.', 'content': archive(b, items)}).rstrip()))}
    for m in items:
        c = card(b, m)
        og = {'og_image': b.DOMAIN + '/' + c['og'], 'og_image_alt': b.esc('بطاقة بصيرة: ' + m['title'])}
        out['insights/' + m['slug'] + '.html'] = fill(shell, dict(common, **og, **b.chrome('insights', '../', exact=False), title=b.esc(s(m, 'seo_title') or m['title']),
            page_title=b.esc(seo_title(m)), description=b.esc(seo_description(m)), url=url_of(b, m), og_type='article',
            extra_head=json_ld(b, m), main=page(b, m, tpl).rstrip()))
    out['insights/index.json'] = json.dumps([record(b, m) for m in items], ensure_ascii=False, indent=1) + '\n'
    return out

def stale(b, out):
    """صفحات بصائر أُلغي نشرها أو حُذفت وصورها المشتقة، فيجب أن تختفي من الموقع."""
    found = [d + os.path.basename(p) for d, ext in (('insights/', '*.html'), (MEDIA_DIR, '*.*'))
             for p in glob.glob(os.path.join(b.ROOT, d, ext))]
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
    return [(b.DOMAIN + '/insights/', '')] + [(url_of(b, m), day(m), b.DOMAIN + '/' + card(b, m)['png']) for m in items]
