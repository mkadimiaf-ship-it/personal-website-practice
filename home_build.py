"""الصفحة الرئيسية وفهرس البحث: يبنيهما من content/home.json وresources.json وtools.json
ومن المقالات والبصائر المنشورة. يستدعيه build.py، ولا يُشغَّل وحده."""
import hashlib, json, os, re
import insights_build

S = '<svg width="{0}" height="{0}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{1}</svg>'
ICONS = {   # شبكة ٢٤ وخط ١٫٥ بلا ملء، كما في دليل الهوية
    'articles': '<path d="M12 7v13"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    'counselor': '<circle cx="12" cy="8.5" r="3.5"/><path d="M5.5 20.5a6.5 6.5 0 0 1 13 0"/><path d="M6.2 4.6a3 3 0 0 0-1 5.4M1.8 17.5a5 5 0 0 1 3-4.3"/><path d="M17.8 4.6a3 3 0 0 1 1 5.4M22.2 17.5a5 5 0 0 0-3-4.3"/>',
    'cases': '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9L9.6 3.9A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
    'skills': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 8.5h8M8 12.5h5"/>',
    'lexicon': '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M9 7h6"/>',
    'tools': '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    'insights': '<path d="M9 18h6M10 21.5h4"/><path d="M15.1 14.5c.2-1 .7-1.7 1.4-2.5A5.6 5.6 0 0 0 18 8 6 6 0 0 0 6 8c0 1.3.5 2.6 1.5 3.6.7.8 1.2 1.7 1.4 2.9z"/>',
    'forms': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h8M8 17h5"/>',
    'guides': '<path d="M12 7v13"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
}

def icon(name, size=24):
    return S.format(size, ICONS[name])

NAV = ('home', 'articles', 'resources', 'tools', 'insights')

# إحصاءات Cloudflare Web Analytics في كل الصفحات. الرمز معرّف عام للموقع، وليس سرًّا
ANALYTICS = ('<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" '
             'data-cf-beacon=\'{"token": "1f9d906f09984fc48f454b5d92b561b2"}\'></script>\n')

def version(b):
    A = os.path.join(b.ROOT, 'assets', 'site')
    return hashlib.sha256(''.join(b.read(os.path.join(A, n)) for n in ('site.css', 'home.css', 'pages.css', 'site.js')).encode()).hexdigest()[:8]

def make_chrome(b, arts):
    """رأس الصفحة والتذييل وروابط التنسيق لكل الصفحات من ملف واحد: templates/partials."""
    P, v = os.path.join(b.ROOT, 'templates', 'partials'), version(b)
    head, foot = b.read(os.path.join(P, 'header.html')), b.read(os.path.join(P, 'footer.html'))
    n_res = b.ar(sum(len(x['items']) for x in data(b, 'resources')['sections']))
    def chrome(active, root='', exact=True, css='pages'):
        home = active == 'home'
        v_ = {'root': root, 'home': './' if home else root + 'index.html', 'base': '' if home else root + 'index.html',
              'n_articles': b.ar(len(arts)), 'n_resources': n_res}
        v_.update({'cur_' + n: (' aria-current="' + ('page' if exact else 'true') + '"') if n == active else '' for n in NAV})
        put = lambda t: re.sub(r'\{\{(\w+)\}\}', lambda x: v_[x.group(1)], t)
        return {'header': put(head), 'footer': put(foot),
                'styles': ''.join('<link rel="stylesheet" href="' + root + 'assets/site/' + n + '.css?v=' + v + '">\n' for n in ('site', css)),
                'script': '<script src="' + root + 'assets/site/site.js?v=' + v + '" defer></script>\n' + ANALYTICS}
    return chrome

def data(b, name):
    return json.loads(b.read(os.path.join(b.ROOT, 'content', name + '.json')))

def link(url):
    """رابط داخلي نسبي أو رابط خارجي كما هو."""
    return url if re.match(r'https?://', url) else url.lstrip('/')

def section(res, sid):
    return next((x for x in res['sections'] if x['id'] == sid), {'items': []})

def gates(b, site, arts, res, tools, insights):
    lexicon = any(m['axis'] == 'معجم علم النفس' for m in arts)
    rows = [
        ('articles', 'المقالات', 'articles.html', bool(arts)),
        ('counselor', 'موارد الموجّه الطلابي', '#latest-resources', True),
        ('cases', 'حالة الأسبوع', '#res-cases', bool(section(res, 'res-cases')['items'])),
        ('skills', 'مهارات إرشادية', '#res-skills', bool(section(res, 'res-skills')['items'])),
        ('lexicon', 'معجم النفس', 'articles.html#mujam-ilm-alnafs', lexicon),
        ('tools', 'الأدوات التفاعلية', '#interactive-tools', bool(tools)),
        ('insights', 'بصائر في النفس', 'insights/', bool(insights)),
    ]
    return ''.join('      <li><a class="gate" href="' + href + '">' + icon(ic, 34) + '<span>' + name + '</span>'
                   + ('' if ready else '<small>قريبًا</small>') + '</a></li>\n' for ic, name, href, ready in rows)

def fcard(b, tag, title, text, cta, href, img, alt, pos='50% 50%', soon=False):
    tag = '<span class="tag">' + b.esc(tag) + '</span>' if tag else ''
    title_html = '<h3>' + ('<a href="' + b.esc(href) + '">' + b.esc(title) + '</a>') + '</h3>'
    return ('      <article class="fcard">\n'
            '        <div class="fcard-img"><img src="' + b.esc(link(img)) + '" alt="' + b.esc(alt) + '" width="640" height="264" loading="lazy" decoding="async" style="object-position:' + pos + '">' + tag + '</div>\n'
            '        ' + title_html + '\n        <p>' + b.esc(text) + '</p>\n'
            '        <span class="go' + (' go-soon' if soon else '') + '" aria-hidden="true">' + b.esc(cta) + ('' if soon else ' ←') + '</span>\n'
            '      </article>\n')

def featured(b, cfg, arts, insights, res, tools):
    """البطاقات الأربع. الاختيار الفارغ في لوحة الإدارة يعني «الأحدث»."""
    f, out = cfg['featured'], []
    art = next((m for m in arts if m['slug'] == f.get('article')), arts[0] if arts else None)
    if art:
        out.append(fcard(b, 'مقالة', art['title'], art['excerpt'], 'اقرأ المقالة', art['slug'] + '.html',
                         art.get('card_image') or art['cover']['src'], ''))
    items = section(res, 'res-cases')['items']
    img, alt = f['case_image'], f.get('case_image_alt', '')
    if items:
        c = items[0]
        out.append(fcard(b, 'حالة الأسبوع', c['title'], c.get('description') or section(res, 'res-cases')['description'],
                         'اطّلع على الحالة', link(c.get('file') or '#res-cases'), img, alt))
    else:   # لا حالة منشورة بعد: تعريف بالقسم دون محتوى مختلق
        out.append(fcard(b, 'حالة الأسبوع', 'حالة الأسبوع', section(res, 'res-cases')['description'],
                         'تُنشر أول حالة قريبًا', '#res-cases', img, alt, soon=True))
    tool = next((t for t in tools if t['url'] == f.get('tool')), tools[0] if tools else None)
    if tool:
        out.append(fcard(b, 'أداة تفاعلية', tool['title'], tool['description'], 'جرّب الأداة', link(tool['url']), tool['image'], tool.get('image_alt', '')))
    ins = next((m for m in insights if m['slug'] == f.get('insight')), insights[0] if insights else None)
    if ins:
        im = insights_build.photo(b, ins)
        out.append(fcard(b, 'بصائر في النفس', ins['title'], insights_build.excerpt(insights_build.plain(ins['text']), 110), 'اقرأ البصيرة',
                         'insights/' + ins['slug'] + '.html', im['view'] if im else 'assets/insights/og.jpg', im['alt'] if im else '', '50% 37%'))
    return ''.join(out), art, ins

RES_ICON = {'res-cases': 'cases', 'res-forms': 'forms', 'res-skills': 'skills', 'res-guides': 'guides'}

def resources_html(b, res):
    out = []
    for x in res['sections']:
        rows = []
        for i in x['items']:
            t = b.esc(i['title'])
            if i.get('file'):
                rows.append('<li><a href="' + b.esc(link(i['file'])) + '"' + ('' if re.match(r'https?://', i['file']) or i['file'].endswith('.html') else ' download') + '>' + t + '</a></li>')
            else:
                rows.append('<li>' + t + '<small>الملف يُضاف قريبًا</small></li>')
        out.append('        <article class="rcard" id="' + x['id'] + '">\n          <span class="rcard-ic">' + icon(RES_ICON.get(x['id'], 'forms')) + '</span>\n'
                   '          <h3>' + b.esc(x['name']) + '</h3>\n          <p>' + b.esc(x['description']) + '</p>\n'
                   '          <ul>' + (''.join(rows) or '<li class="soon">تُضاف موارد هذا القسم قريبًا</li>') + '</ul>\n        </article>\n')
    return ''.join(out)

def tools_html(b, tools):
    return ''.join('        <a class="tool" href="' + b.esc(link(t['url'])) + '"><span class="rcard-ic">' + icon('tools') + '</span><span><b>' + b.esc(t['title'])
                   + '</b><span>' + b.esc(t['description']) + '</span></span><span class="go" aria-hidden="true">افتح الأداة ←</span></a>\n' for t in tools)

def strip(html):
    return ' '.join(re.sub(r'<[^>]+>', ' ', html).replace('&quot;', '"').replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&').split())

def search_index(b, site, arts, insights, res, tools):
    out = [{'k': 'مقالة', 't': m['title'], 'u': m['slug'] + '.html', 'd': m['excerpt'], 'x': ' '.join([m['axis'], m['lead'], strip(m['_body'])])} for m in arts]
    out += [{'k': 'بصيرة', 't': m['title'], 'u': 'insights/' + m['slug'] + '.html', 'd': insights_build.excerpt(insights_build.plain(m['text']), 140),
             'x': ' '.join([insights_build.plain(m['text']), str(m.get('subtitle') or ''), str(m.get('source') or '')])} for m in insights]
    out += [{'k': 'أداة', 't': t['title'], 'u': link(t['url']), 'd': t['description'], 'x': 'أداة تفاعلية'} for t in tools]
    for x in res['sections']:
        out += [{'k': 'مورد', 't': i['title'], 'u': '#' + x['id'], 'd': i.get('description') or x['description'], 'x': x['name'] + ' موارد الموجّه الطلابي'} for i in x['items']]
        out.append({'k': 'قسم', 't': x['name'], 'u': '#' + x['id'], 'd': x['description'], 'x': 'موارد الموجّه الطلابي'})
    out += [{'k': 'قسم', 't': s['name'], 'u': 'articles.html#' + s['id'], 'd': 'قسم من أقسام المقالات', 'x': ''} for s in site['sections']]
    out.append({'k': 'قسم', 't': insights_build.TITLE, 'u': 'insights/', 'd': insights_build.TAGLINE, 'x': ''})
    return json.dumps(out, ensure_ascii=False, separators=(',', ':'))

def outputs(b, site, arts, insights):
    cfg, res, tools = data(b, 'home'), data(b, 'resources'), data(b, 'tools')['tools']
    cards, art, ins = featured(b, cfg, arts, insights, res, tools)
    rest = [m for m in arts if m is not art][:3]      # لا تتكرر المادة المختارة في «أحدث المقالات»
    index = search_index(b, site, arts, insights, res, tools)
    index_v = hashlib.sha256(index.encode()).hexdigest()[:8]
    h = cfg['hero']
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'WebSite', 'name': 'أنس بن عبدالرحمن الصامل', 'alternateName': 'نرى المعنى لنفهم الإنسان', 'url': b.DOMAIN + '/', 'inLanguage': 'ar'},
        {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': b.DOMAIN + '/', 'image': b.DOMAIN + '/photo.jpg', 'jobTitle': 'باحث في أصول علم النفس'}]}
    values = {
        **b.chrome('home', css='home'), 'version': index_v, 'domain': b.DOMAIN, 'json_ld': json.dumps(ld, ensure_ascii=False).replace('<', '\\u003c'),
        'hero_title': b.esc(h['title']), 'hero_subtitle': b.esc(h['subtitle']), 'hero_button': b.esc(h['button']),
        'gates': gates(b, site, arts, res, tools, insights), 'featured': cards,
        'articles_count_text': b.count_text(len(arts)),
        'section_links': ''.join('<li><a href="articles.html#' + s['id'] + '">' + b.esc(s['name']) + '</a></li>' for s in site['sections']),
        'resource_links': ''.join('<li><a href="#' + x['id'] + '">' + b.esc(x['name']) + '</a></li>' for x in res['sections']),
        'latest_section': latest(b, site, rest),
        'resources': resources_html(b, res),
        'free_note': ' التنزيل مجاني ومباشر، ومن دون حساب.' if any(i.get('file') for x in res['sections'] for i in x['items']) else '',
        'tools': tools_html(b, tools),
        'insights_section': insights_build.home(b, [m for m in insights if m is not ins]),
    }
    html = re.sub(r'\{\{(\w+)\}\}', lambda x: values[x.group(1)], b.read(os.path.join(b.ROOT, 'templates', 'index.html')))
    return {'index.html': html, 'search-index.json': index}

def latest(b, site, arts):
    if not arts:
        return ''
    return ('  <section class="wrap band" id="latest-articles" aria-labelledby="articles-title">\n'
            '    <div class="sec-head"><h2 id="articles-title">أحدث المقالات</h2><a href="articles.html">كل المقالات ←</a></div>\n'
            '    <div class="article-grid">\n' + ''.join(b.card(m, site) for m in arts) + '    </div>\n  </section>\n')
