"""الصفحة الرئيسية وفهرس البحث: يبنيهما من content/home.json وresources.json وtools.json
ومن المقالات والبصائر المنشورة. يستدعيه build.py، ولا يُشغَّل وحده."""
import hashlib, json, os, re
import insights_build

S = '<svg width="{0}" height="{0}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{1}</svg>'
ICONS = {   # أيقونات الهوية 2.0 (09-Icons)، و«counselor» و«skills» و«guides» مرسومة على الشبكة والخط نفسيهما
    'articles': '<path d="M4 5Q14 2 24 9Q34 2 44 5V39Q34 36 24 43Q14 36 4 39Z M24 9V43"/>',
    'counselor': '<path d="M17 22a7 7 0 1 0 0-14a7 7 0 0 0 0 14Z M5 42V37Q5 28 17 28Q29 28 29 37V42 M35 26a5 5 0 1 0 0-10a5 5 0 0 0 0 10Z M34 31Q43 31 43 38V42"/>',
    'cases': '<path d="M5 8H43V34H26L14 43V34H5Z M14 18H34M14 25H27"/>',
    'skills': '<path d="M5 6H31V24H17L10 30V24H5Z M36 16H43V36H38V42L31 36H19V30"/>',
    'lexicon': '<path d="M5 10Q14 3 24 10Q34 3 43 10V38Q34 31 24 38Q14 31 5 38Z M24 10V38 M11 17L18 18M11 24L18 25M31 18L38 17M31 25L38 24"/>',
    'tools': '<path d="M8 4H40V44H8Z M15 12H33 M15 22H18M23 22H26M31 22H34M15 30H18M23 30H26M31 30H34M15 38H18M23 38H26M31 38H34"/>',
    'insights': '<path d="M5 32Q18 11 26 17T43 13M5 40Q18 19 26 25T43 21M13 11a4 4 0 1 1 8 0a4 4 0 1 1 -8 0"/>',
    'forms': '<path d="M9 5H31L40 14V43H9Z M31 5V15H40 M16 24H33M16 32H29"/>',
    'guides': '<path d="M5 7H17V41H5Z M17 7H29V41H17Z M29 11L38 8L44 38L35 41Z M9 14H13M21 14H25"/>',
}

def icon(name, size=36):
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
    return ''.join('      <li><a class="gate" href="' + href + '">' + icon(ic, 40) + '<span>' + name + '</span>'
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
