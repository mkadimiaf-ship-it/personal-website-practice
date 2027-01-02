#!/usr/bin/env python3
"""يولّد صفحات المقالات من content/articles و templates/article.html.
التشغيل:  python3 build.py            (يكتب الصفحات في جذر المستودع)
          python3 build.py --check    (يتحقق دون كتابة، ويفشل إن اختلف شيء)"""
import re, json, os, sys, glob
import insights_build
import cases_build
import home_build
import units_build
import skills_build
import forms_build
import feed_build
import ask_build

ROOT = os.path.dirname(os.path.abspath(__file__))

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')

def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()

def template(*path):
    """قالب بعد حسم أجزائه المشروطة: {{#x}}يظهر إن توفّر x{{/x}} و{{^x}}يظهر إن غاب{{/x}}. والشروط من home_build.flags."""
    t, n = read(os.path.join(ROOT, 'templates', *path)), 1
    while n:
        t, n = re.subn(r'\{\{([#^])(\w+)\}\}((?:(?!\{\{[#^]).)*?)\{\{/\2\}\}',
                       lambda x: x.group(3) if bool(sys.modules[__name__].flags[x.group(2)]) == (x.group(1) == '#') else '', t, flags=re.S)
    return t

def render_article(tpl, meta, body, site=None, related=None):
    c = meta['cover']
    values = {
        'title': esc(meta['title']),
        'description': esc(meta['description']),
        'axis': esc(meta['axis']),
        'topic_html': (' · ' + esc(meta['topic'])) if meta.get('topic') else '',
        'read_time': esc(meta['read_time']),
        'lead': esc(meta['lead']),
        'cover_src': esc(c['src']),
        'cover_alt': esc(c['alt']),
        'cover_width': str(c['width']),
        'cover_height': str(c['height']),
        'cover_wide': ' wide' if c.get('wide') else '',
        'body_html': body,
        'date': ar_date(meta.get('published', '')),
        'axis_icon': axis_icon(site, meta['axis']) if site else '',
        'related_html': related_card(related, site),
        'share_html': insights_build.share_html(DOMAIN + '/' + meta['slug'] + '.html', meta['title'], 'post-share'),
        'axis_id': next((s['id'] for s in site['sections'] if s['name'] == meta['axis']), ''),
        'url': DOMAIN + '/' + meta['slug'] + '.html',
        'og_image': DOMAIN + '/' + esc((meta.get('card_image') or c['src']).lstrip('/')),
        'json_ld': article_ld(meta),
        **sys.modules[__name__].chrome('articles', exact=False),
    }
    out = tpl
    for k, v in values.items():
        out = out.replace('{{' + k + '}}', v)
    assert '{{' not in out.replace('{{extra', ''), 'بقي متغير غير مستبدل في القالب'
    return out

AR_DIGITS = str.maketrans('0123456789', '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669')

def ar(n):
    return str(n).translate(AR_DIGITS)

def count_text(n):
    if n == 0: return 'لا مقالات'
    if n == 1: return 'مقالة واحدة'
    if n == 2: return 'مقالتان'
    return ar(n) + (' مقالات' if n <= 10 else ' مقالة')

MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

def ar_date(iso):
    try:
        y, m, d = (int(x) for x in iso[:10].split('-'))
        return ar(d) + ' ' + MONTHS[m - 1] + ' ' + ar(y)
    except (ValueError, IndexError):
        return ''

def axis_icon(site, axis):
    return site['axis_icons'].get(axis, next(iter(site['axis_icons'].values())))

def pick_related(meta, arts):
    others = [m for m in arts if m['slug'] != meta['slug']]
    same_topic = [m for m in others if m['axis'] == meta['axis'] and m.get('topic') == meta.get('topic')]
    same = [m for m in others if m['axis'] == meta['axis']]
    return (same_topic or same or others or [None])[0]

def check_sections(site, arts):
    """كل مقالة يجب أن تكون في قسم معروف، وتحت فرع من فروعه إن كان للقسم فروع."""
    known = {s['name']: s['topics'] for s in site['sections']}
    for m in arts:
        if m['axis'] not in known:
            raise SystemExit('القسم غير معروف في ' + m['slug'] + ': ' + m['axis'])
        if not known[m['axis']]:
            if m.get('topic'):
                raise SystemExit('القسم «' + m['axis'] + '» بلا فروع، فاحذف الفرع «' + m['topic'] + '» من ' + m['slug'])
            continue
        if m.get('topic') not in known[m['axis']]:
            raise SystemExit('الفرع «' + str(m.get('topic')) + '» ليس من فروع «' + m['axis'] + '» في ' + m['slug']
                             + '. الفروع: ' + '، '.join(known[m['axis']]))

def shelf_card(m):
    return home_build.fcard(sys.modules[__name__], '', m['title'], m['excerpt'], 'اقرأ: ' + m['read_time'].replace(' للقراءة', ''),
                            m['slug'] + '.html', m.get('card_image') or m['cover']['src'], '')

def filled(site, arts):
    return [s for s in site['sections'] if any(m['axis'] == s['name'] for m in arts)]

def sections_html(site, arts):
    grid = lambda ms: '          <div class="fgrid">\n' + ''.join(map(shelf_card, ms)) + '          </div>\n'
    out = []
    for sec in filled(site, arts):   # القسم بلا مقالة منشورة لا يظهر
        mine = [m for m in arts if m['axis'] == sec['name']]
        out.append('      <section class="shelf" id="' + sec['id'] + '" aria-labelledby="h-' + sec['id'] + '">\n'
                   '        <div><h2 id="h-' + sec['id'] + '">' + axis_icon(site, sec['name']) + esc(sec['name']) + '</h2>'
                   + ('<p class="n">' + count_text(len(mine)) + '</p>' if site.get('show_counts') else '') + '</div>\n')
        if sec['topics']:
            groups = [(t, [m for m in mine if m.get('topic') == t]) for t in sec['topics']]
            out.append('        <div>\n' + ''.join('          <h3 class="topic">' + esc(t) + '</h3>\n' + grid(g) for t, g in groups if g) + '        </div>\n')
        else:
            out.append('        <div>\n' + grid(mine) + '        </div>\n')
        out.append('      </section>\n')
    return ''.join(out)

def article_ld(m):
    data = {'@context': 'https://schema.org', '@type': 'Article', 'headline': m['title'], 'description': m['description'], 'inLanguage': 'ar',
            'articleSection': m['axis'], 'mainEntityOfPage': DOMAIN + '/' + m['slug'] + '.html', 'image': DOMAIN + '/' + m['cover']['src'].lstrip('/'),
            'author': {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': DOMAIN + '/'}}
    if m.get('published'):
        data['datePublished'] = m['published'][:10]
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n'

SECTION_COUNTS = {1: 'قسم واحد', 2: 'قسمين', 3: 'ثلاثة أقسام', 4: 'أربعة أقسام', 5: 'خمسة أقسام', 6: 'ستة أقسام'}

def sections_count_text(n):
    return SECTION_COUNTS.get(n, ar(n) + ' أقسام')

def sections_nav(site, arts):
    return ''.join('<li><a href="#' + s['id'] + '">' + axis_icon(site, s['name']).replace('width="18" height="18"', 'width="16" height="16"')
                   + esc(s['name']) + '</a></li>' for s in filled(site, arts))

def related_card(m, site):
    if not m:
        return ''
    return ('      <a class="next" href="' + m['slug'] + '.html"><img src="' + esc(m.get('card_image') or m['cover']['src']) + '" alt="" width="640" height="400" loading="lazy">'
            '<span><small>اقرأ بعدها · ' + esc(m['axis']) + '</small><b>' + esc(m['title']) + '</b>'
            '<span>اقرأ: ' + esc(m['read_time'].replace(' للقراءة', '')) + ' ←</span></span></a>')

def card(meta, site):
    icon = site['axis_icons'].get(meta['axis'], next(iter(site['axis_icons'].values())))
    read = 'اقرأ: ' + meta['read_time'].replace(' للقراءة', '') + ' ←'
    return (
        '      <a class="card article" href="' + meta['slug'] + '.html">\n'
        '        <span class="meta">' + icon + '<span class="axis">' + esc(meta['axis']) + '</span>' + ('<span class="kind">· ' + esc(meta['topic']) + '</span>' if meta.get('topic') else '') + '</span>\n'
        '        <span class="t">' + esc(meta['title']) + '</span>\n'
        '        <span class="excerpt">' + esc(meta['excerpt']) + '</span>\n'
        '        <span class="read">' + esc(read) + '</span>\n'
        '      </a>\n')

def fill(tpl, values):
    for k, v in values.items():
        tpl = tpl.replace('{{' + k + '}}', v)
    return tpl

def inline(t):
    t = esc_text(t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)', r'<em>\1</em>', t)
    return t

def esc_text(t):
    return t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def render_body(blocks):
    I = '      '
    out = []
    for b in blocks:
        t = b['type']
        if t == 'paragraph':
            for para in [x for x in b['text'].strip().split('\n\n') if x.strip()]:
                cls = ' class="as-heading"' if re.fullmatch(r'\*\*[^*]+\*\*', para.strip()) else ''   # سطر كله غامق: عنوان، فلا ينفصل عمّا بعده في الطباعة
                out.append(I + '<p' + cls + '>' + inline(para.strip().replace('\n', ' ')) + '</p>')
        elif t == 'heading':
            out.append(I + '<h2>' + inline(b['text']) + '</h2>')
        elif t in ('rule', 'closing'):
            out.append(I + '<p class="' + t + '">' + inline(b['text']) + '</p>')
        elif t in ('chips', 'chain', 'plain'):
            tag, cls = {'chips': ('ul', 'chips'), 'chain': ('ol', 'chips chain'), 'plain': ('ul', 'plain')}[t]
            out.append(I + '<' + tag + ' class="' + cls + '">' + ''.join('<li>' + inline(i) + '</li>' for i in b['items']) + '</' + tag + '>')
        elif t == 'verse':
            out.append(I + '<blockquote class="verse"><p><span>' + esc_text(b['first']) + '</span><span>' + esc_text(b['second']) + '</span></p></blockquote>')
        elif t == 'quote':
            if b.get('cite'):
                out.append(I + '<blockquote>\n' + I + '  <p>' + inline(b['text']) + '</p>\n' + I + '  <cite>' + esc_text(b['cite']) + '</cite>\n' + I + '</blockquote>')
            else:
                out.append(I + '<blockquote><p>' + inline(b['text']) + '</p></blockquote>')
        else:
            raise SystemExit('نوع كتلة غير معروف: ' + t)
    return '\n'.join(out)

def load_articles():
    items = []
    for jf in glob.glob(os.path.join(ROOT, 'content', 'articles', '*.json')):
        meta = json.loads(read(jf))
        meta['_body'] = render_body(meta['body'])
        if meta.get('status', 'published') == 'published':
            items.append(meta)
    items.sort(key=lambda m: (m.get('published', ''), -m.get('order', 0)), reverse=True)
    return items

def outputs():
    site = json.loads(read(os.path.join(ROOT, 'content', 'site.json')))
    arts = load_articles()
    check_sections(site, arts)
    b = sys.modules[__name__]
    insights = insights_build.load(b)
    cases = cases_build.load(b)
    b.skills, b.forms = skills_build.load(b), forms_build.load(b)
    b.questions = ask_build.load(b)
    units = units_build.load(b, arts, insights, cases)
    b.flags = home_build.flags(b, site, arts, insights, cases, units)
    b.chrome = home_build.make_chrome(b, arts, cases, units)
    out = {}
    tpl = template('article.html')
    for m in arts:
        out[m['slug'] + '.html'] = render_article(tpl, m, m['_body'], site, pick_related(m, arts))
    common = {'n_articles': ar(len(arts)), 'articles_count_text': count_text(len(arts))}
    out['articles.html'] = fill(template('articles.html'),
        dict(common, **b.chrome('articles'), domain=DOMAIN, article_sections=sections_html(site, arts), sections_nav=sections_nav(site, arts),
             sections_count_text=sections_count_text(len(filled(site, arts))), **home_build.availability(b, 'articles')))
    out['habit-cost.html'] = fill(template('habit-cost.html'), b.chrome('tools', exact=False))
    if any(m['slug'] == units_build.MARITAL for m in units_build.visible(units)):   # أدوات الوحدة لا تظهر قبل نشرها
        out[units_build.MARITAL_PAGE] = fill(template(units_build.MARITAL_PAGE), dict(b.chrome('resources', exact=False), marital_version=units_build.marital_version(b)))
    out['privacy.html'] = fill(template('privacy.html'), dict(b.chrome(''), domain=DOMAIN, cases_stats=cases_build.privacy_note(b)))
    out['404.html'] = fill(template('404.html'), dict(b.chrome('', root='/'), places=home_build.places(b, '/')))   # تظهر لأي رابط خاطئ على أي عمق، فروابطها كلها من الجذر
    out.update(home_build.outputs(b, site, arts, insights, cases, units))
    out.update(insights_build.outputs(b, insights))
    out.update(cases_build.outputs(b, cases, json.loads(out['search-index.json'])))
    out.update(units_build.outputs(b, units))
    out.update(skills_build.outputs(b, b.skills, json.loads(out['search-index.json'])))
    out.update(forms_build.outputs(b, b.forms, json.loads(out['search-index.json'])))
    out.update(ask_build.outputs(b, b.questions, json.loads(out['search-index.json'])))
    out['sitemap.xml'] = sitemap(arts, units_build.sitemap_urls(b, units) + skills_build.sitemap_urls(b, b.skills) + forms_build.sitemap_urls(b, b.forms) + cases_build.sitemap_urls(b, cases) + insights_build.sitemap_urls(b, insights) + ask_build.sitemap_urls(b, b.questions))
    out['feed.xml'] = feed_build.feed(b, arts, insights, cases)
    out['robots.txt'] = 'User-agent: *\nAllow: /\n\nSitemap: ' + DOMAIN + '/sitemap.xml\n'
    return out

DOMAIN = 'https://alsaml.com'
STATIC_PAGES = ['index.html', 'articles.html', 'resources.html', 'tools.html', 'habit-cost.html', 'about.html', 'privacy.html']

def sitemap(arts, extra=()):
    urls = []
    for n in STATIC_PAGES:
        if not flags.get(n[:-5], True):   # صفحة خلت من المواد: رابطها باقٍ، ولا تُقترح على محركات البحث
            continue
        loc = DOMAIN + '/' if n == 'index.html' else DOMAIN + '/' + n
        urls.append((loc, ''))
    for m in arts:
        urls.append((DOMAIN + '/' + m['slug'] + '.html', m.get('published', '')))
    urls.extend(extra)
    rows = ''.join('  <url><loc>' + u + '</loc>' + ('<lastmod>' + d + '</lastmod>' if d else '')
                   + ''.join('<image:image><image:loc>' + i + '</image:loc></image:image>' for i in img if i) + '</url>\n' for u, d, *img in urls)
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + rows + '</urlset>\n'

def unpublished(out):
    """صفحات المقالات التي أُخفيت من لوحة الإدارة. بياناتها باقية، وتعود صفحتها بالرابط نفسه عند نشرها."""
    slugs = (json.loads(read(f))['slug'] + '.html' for f in glob.glob(os.path.join(ROOT, 'content', 'articles', '*.json')))
    return sorted(n for n in slugs if n not in out and os.path.exists(os.path.join(ROOT, n)))

def main():
    check = '--check' in sys.argv
    bad = 0
    out = outputs()
    b = sys.modules[__name__]
    media = insights_build.media(b, insights_build.load(b))
    for name, make in sorted(media.items()):   # بصمة الأصل في الاسم، فوجود الملف يعني أنه محدَّث
        target = os.path.join(ROOT, name)
        if os.path.exists(target):
            continue
        if check:
            print('ناقص: ' + name)
            bad += 1
            continue
        data = make()
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, 'wb') as f:
            f.write(data)
        print('صورة: ' + name)
    for name in insights_build.stale(b, set(out) | set(media)) + cases_build.stale(b, out) + units_build.stale(b, out) + skills_build.stale(b, out) + forms_build.stale(b, out) + ask_build.stale(b, out) + unpublished(out):
        print(('زائد: ' if check else 'حُذف: ') + name)
        if check:
            bad += 1
        else:
            os.remove(os.path.join(ROOT, name))
    for name, html_out in sorted(out.items()):
        target = os.path.join(ROOT, name)
        current = read(target) if os.path.exists(target) else None
        if check:
            same = current == html_out
            print(('مطابق: ' if same else 'يختلف: ') + name)
            bad += 0 if same else 1
        else:
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with open(target, 'w', encoding='utf-8', newline='') as f:
                f.write(html_out)
            print('كُتب: ' + name)
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
