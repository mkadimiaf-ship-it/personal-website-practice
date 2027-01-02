"""الصفحة الرئيسية وفهرس البحث: يبنيهما من content/home.json وresources.json وtools.json
ومن المقالات والبصائر المنشورة. يستدعيه build.py، ولا يُشغَّل وحده."""
import hashlib, json, os, re
from urllib.parse import unquote
import insights_build
import cases_build
import units_build
import skills_build
import forms_build
import feed_build
import ask_build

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
    'units': '<path d="M9 14a5 5 0 1 0 0-10a5 5 0 0 0 0 10Z M39 29a5 5 0 1 0 0-10a5 5 0 0 0 0 10Z M9 44a5 5 0 1 0 0-10a5 5 0 0 0 0 10Z M14 9H26Q34 9 37 19M34 26Q30 39 14 39"/>',
    'guides': '<path d="M5 7H17V41H5Z M17 7H29V41H17Z M29 11L38 8L44 38L35 41Z M9 14H13M21 14H25"/>',
}

def icon(name, size=36):
    return S.format(size, ICONS[name])

NAV = ('home', 'articles', 'resources', 'tools', 'insights', 'ask')

# إحصاءات Cloudflare Web Analytics في كل الصفحات. الرمز معرّف عام للموقع، وليس سرًّا
ANALYTICS = ('<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" '
             'data-cf-beacon=\'{"token": "1f9d906f09984fc48f454b5d92b561b2"}\'></script>\n')

def version(b):
    A = os.path.join(b.ROOT, 'assets', 'site')
    return hashlib.sha256(''.join(b.read(os.path.join(A, n)) for n in ('site.css', 'home.css', 'pages.css', 'site.js')).encode()).hexdigest()[:8]

def make_chrome(b, arts, cases, units):
    """رأس الصفحة والتذييل وروابط التنسيق لكل الصفحات من ملف واحد: templates/partials."""
    v = version(b)
    head, foot = b.template('partials', 'header.html'), b.template('partials', 'footer.html')
    n_res = b.ar(sum(len(x['items']) for x in resources(b, cases)['sections']) + len(cases_build.visible(cases)) + len(units_build.visible(units)))
    def chrome(active, root='', exact=True, css='pages'):
        home = active == 'home'
        v_ = {'root': root, 'home': './' if home else root + 'index.html', 'base': '' if home else root + 'index.html',
              'n_articles': b.ar(len(arts)), 'n_resources': n_res,
              'tagline': '' if home else '<small>نرى المعنى لنفهم الإنسان</small>'}   # في الرئيسية هي عنوان H1، فلا تتكرر بجوار الشعار
        v_.update({'cur_' + n: (' aria-current="' + ('page' if exact else 'true') + '"') if n == active else '' for n in NAV})
        put = lambda t: re.sub(r'\{\{(\w+)\}\}', lambda x: v_[x.group(1)], t)
        return {'header': put(head), 'footer': put(foot),
                'styles': ''.join('<link rel="stylesheet" href="' + root + 'assets/site/' + n + '.css?v=' + v + '">\n' for n in ('site', css)) + feed_build.LINK,
                'script': '<script src="' + root + 'assets/site/site.js?v=' + v + '" defer></script>\n' + ANALYTICS}
    return chrome

def data(b, name):
    return json.loads(b.read(os.path.join(b.ROOT, 'content', name + '.json')))

def link(url):
    """رابط داخلي نسبي أو رابط خارجي كما هو."""
    return url if re.match(r'https?://', url) else url.lstrip('/')

def reachable(b, url):
    """رابط خارجي، أو ملف موجود فعلًا في الموقع."""
    url = (url or '').strip()
    path = unquote(re.split(r'[?#]', link(url))[0])
    return bool(url) and (bool(re.match(r'https?://', url)) or os.path.isfile(os.path.join(b.ROOT, path)))

def resources(b, cases):
    """الموارد المتاحة للزائر. مادة لها وصف تظهر ولو غاب ملفها (دون رابط)، ومادة بلا وصف ولا ملف لا تظهر،
    والقسم الذي لا مادة متاحة فيه لا يظهر، إلا «حالة الأسبوع» متى نُشرت حالة. لا يُحذف شيء من content/resources.json."""
    res = data(b, 'resources')
    for x in res['sections']:
        x['items'] = [dict(i, file=i['file'].strip() if reachable(b, i.get('file')) else '') for i in x['items'] or []]
        if x['id'] == skills_build.SECTION:   # بطاقات المهارات المنشورة، ولكل منها صفحة
            x['items'] = skills_build.rows(b.skills) + x['items']
        if x['id'] == forms_build.SECTION:   # وكذلك النماذج
            x['items'] = forms_build.rows(b.forms) + x['items']
        x['items'] = [i for i in x['items'] if (i.get('title') or '').strip() and (i['file'] or (i.get('description') or '').strip())]
    res['sections'] = [x for x in res['sections'] if x['items'] or (x['id'] == 'res-cases' and cases_build.visible(cases))]
    return res

def item_url(section, item):
    """رابط المادة نفسها داخل صفحة الموارد، أو صفحتها إن كان لها صفحة. معرّفها ثابت وإن تغيّر عنوانها أو ملفها."""
    return item.get('page') or 'resources.html#' + ('m-' + item['id'] if item.get('id') else section['id'])

def tools_(b):
    return [t for t in data(b, 'tools')['tools'] if (t.get('title') or '').strip() and reachable(b, t.get('url'))]

def flags(b, site, arts, insights, cases, units):
    """ما المتاح فعلًا؟ عليه يعتمد ظهور الأقسام وروابطها في القوائم والصفحات."""
    f = {'articles': bool(arts), 'resources': bool(resources(b, cases)['sections'] or units_build.visible(units)), 'units': bool(units_build.visible(units)), 'marital': any(m['slug'] == units_build.MARITAL for m in units_build.visible(units)), 'tools': bool(tools_(b)), 'insights': bool(insights),
         'counts': bool(site.get('show_counts')), 'quote_article': any(m['slug'] == 'usool-ilm-alnafs' for m in arts)}
    f.update(ask=ask_build.shown(b), ask_preview=ask_build.PREVIEW, ask_form=ask_build.PREVIEW or bool(ask_build.inbox(b)))
    f.update(main_links=f['articles'] or f['resources'], more_links=f['insights'] or f['tools'],
             featured=f['articles'] or f['insights'] or f['tools'] or bool(cases_build.current(cases)))
    return f

PLACES = (('articles', 'المقالات', 'articles.html'), ('resources', 'الموارد الإرشادية', 'resources.html'),
          ('insights', 'بصائر في النفس', 'insights/'), ('tools', 'الأدوات التفاعلية', 'tools.html'))

def places(b, root=''):
    """روابط الأقسام التي فيها مواد، ثم الرئيسية."""
    return ''.join('<li><a href="' + root + u + '">' + t + '</a></li>' for n, t, u in PLACES + ((None, 'الرئيسية', 'index.html'),) if n is None or b.flags[n])

def availability(b, name, root=''):
    """لصفحة خلت من المواد ووصلها الزائر من رابط قديم: تدلّه على المتاح، ولا تُفهرس."""
    if b.flags[name]:
        return {'elsewhere': '', 'robots': 'max-image-preview:large'}
    return {'elsewhere': '  <div class="wrap elsewhere">\n    <p>لا مواد متاحة في هذه الصفحة الآن. يمكنك تصفّح:</p>\n    <ul class="axes">' + places(b, root) + '</ul>\n  </div>\n', 'robots': 'noindex'}

def fcard(b, tag, title, text, cta, href, img, alt, pos='50% 50%', soon=False):
    tag = '<span class="tag">' + b.esc(tag) + '</span>' if tag else ''
    title_html = '<h3>' + ('<a href="' + b.esc(href) + '">' + b.esc(title) + '</a>') + '</h3>'
    return ('      <article class="fcard">\n'
            '        <div class="fcard-img"><img src="' + b.esc(link(img)) + '" alt="' + b.esc(alt) + '" width="640" height="264" loading="lazy" decoding="async" style="object-position:' + pos + '">' + tag + '</div>\n'
            '        ' + title_html + '\n        <p>' + b.esc(text) + '</p>\n'
            '        <span class="go' + (' go-soon' if soon else '') + '" aria-hidden="true">' + b.esc(cta) + ('' if soon else ' ←') + '</span>\n'
            '      </article>\n')

def featured(b, cfg, arts, insights, res, tools, cases):
    """ثلاث مختارات كحد أقصى: مقالة وبصيرة ثم أداة. الاختيار الفارغ في لوحة الإدارة يعني «الأحدث».
    وإن تُرك رابط الأداة فارغًا ونُشرت حالة، ظهرت الحالة مكان الأداة. لا يُعرض قسم بلا مادة منشورة."""
    f, out = cfg['featured'], []
    art = next((m for m in arts if m['slug'] == f.get('article')), arts[0] if arts else None)
    if art:
        out.append(fcard(b, 'مقالة', art['title'], art['excerpt'], 'اقرأ المقالة', art['slug'] + '.html',
                         art.get('card_image') or art['cover']['src'], ''))
    ins = next((m for m in insights if m['slug'] == f.get('insight')), insights[0] if insights else None)
    if ins:
        im = insights_build.photo(b, ins)
        out.append(fcard(b, 'بصائر في النفس', ins['title'], insights_build.excerpt(insights_build.plain(ins['text']), 110), 'اقرأ البصيرة',
                         'insights/' + ins['slug'] + '.html', im['view'] if im else 'assets/insights/og.jpg', im['alt'] if im else '', '50% 37%'))
    case = cases_build.current(cases)
    tool = next((t for t in tools if t['url'] == f.get('tool')), None)
    if not tool and case:
        out.append(fcard(b, 'حالة الأسبوع', case['title'], case['summary'],
                         'ابدأ الحالة', 'cases/' + case['slug'] + '.html', case.get('cover') or f['case_image'], '' if case.get('cover') else f.get('case_image_alt', '')))
    elif tool or tools:
        tool = tool or tools[0]
        out.append(fcard(b, 'أداة تفاعلية', tool['title'], tool['description'], 'جرّب الأداة', link(tool['url']), tool['image'], tool.get('image_alt', '')))
    return ''.join(out), art, ins

RES_ICON = {'res-cases': 'cases', 'res-forms': 'forms', 'res-skills': 'skills', 'res-guides': 'guides'}

def library_html(b, res, cases, units):
    """بطاقات «تصفّح الموارد بحسب احتياجك». أسماؤها وعباراتها من لوحة الإدارة، والنوع الذي لا مادة منشورة فيه لا تظهر بطاقته."""
    named, have, cards = {x['id']: x for x in data(b, 'resources')['sections']}, {x['id'] for x in res['sections'] if x['items']}, []
    def card(id_, ic, name, text, href, cta, extra=''):
        cards.append('        <li' + (' id="' + id_ + '"' if id_ else '') + '><span class="rcard-ic">' + icon(ic) + '</span><h3>' + b.esc(name) + '</h3><p>' + b.esc(text) + '</p>' + extra
                     + '<a class="go" href="' + href + '">' + cta + ' ←</a></li>\n')
    if units_build.visible(units):
        cfg = units_build.settings(b)
        card('', 'units', cfg['name'], cfg['description'], 'units/', 'استعرض الوحدات')
    if cases_build.visible(cases):
        x, now = named['res-cases'], cases_build.current(cases)
        card('' if 'res-cases' in have else 'res-cases', 'cases', x['name'], x['description'], 'cases/', 'استعرض الحالات',
             '<p class="lib-now">الحالة الحالية: <a href="cases/' + now['slug'] + '.html">' + b.esc(now['title']) + '</a></p>' if now else '')
    for id_, cta in (('res-skills', 'استعرض المهارات'), ('res-forms', 'استعرض النماذج')):
        if id_ in have:
            card('', RES_ICON[id_], named[id_]['name'], named[id_]['description'], '#' + id_, cta)
    if not cards:
        return ''
    return ('  <section class="library" aria-labelledby="lib-title">\n    <div class="wrap">\n      <h2 class="sec-title" id="lib-title">تصفّح الموارد بحسب احتياجك</h2>\n'
            '      <p class="lead">اختر المورد الذي تحتاج إليه، واستفد منه مباشرة في ممارستك الإرشادية.</p>\n      <ul class="lib">\n' + ''.join(cards) + '      </ul>\n    </div>\n  </section>\n')

def resources_html(b, res):
    """مواد الأقسام نفسها أسفل المكتبة: المهارات والنماذج والأدلة."""
    out = []
    for x in res['sections']:
        if not x['items']:
            continue
        rows = []
        for i in x['items']:
            t, note = b.esc(i['title']), (i.get('description') or '').strip()
            if i['file']:
                t = '<a href="' + b.esc(link(i['file'])) + '"' + ('' if re.match(r'https?://', i['file']) or i['file'].endswith('.html') else ' download') + '>' + t + '</a>'
            rows.append('<li' + (' id="m-' + b.esc(i['id']) + '"' if i.get('id') else '') + '>' + t + ('<small>' + b.esc(note) + '</small>' if note else '') + '</li>')
        out.append('        <article class="rcard" id="' + x['id'] + '">\n          <span class="rcard-ic">' + icon(RES_ICON.get(x['id'], 'forms')) + '</span>\n'
                   '          <h2>' + b.esc(x['name']) + '</h2>\n' + ('' if x['id'] in ('res-skills', 'res-forms') else '          <p>' + b.esc(x['description']) + '</p>\n')   # وصفهما في بطاقتي المكتبة
                   + '          <ul>' + ''.join(rows) + '</ul>\n        </article>\n')
    return '  <section class="resources" aria-label="مواد الأقسام">\n    <div class="wrap rgrid">\n' + ''.join(out) + '    </div>\n  </section>\n' if out else ''

def tools_html(b, tools):
    return ''.join('        <a class="tool" href="' + b.esc(link(t['url'])) + '"><span class="rcard-ic">' + icon('tools') + '</span><span><b>' + b.esc(t['title'])
                   + '</b><span>' + b.esc(t['description']) + '</span></span><span class="go" aria-hidden="true">افتح الأداة ←</span></a>\n' for t in tools)

def strip(html):
    return ' '.join(re.sub(r'<[^>]+>', ' ', html).replace('&quot;', '"').replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&').split())

def search_index(b, site, arts, insights, res, tools, cases, units):
    out = [{'k': 'مقالة', 't': m['title'], 'u': m['slug'] + '.html', 'd': m['excerpt'], 'x': ' '.join([m['axis'], m['lead'], strip(m['_body'])])} for m in arts]
    out += [{'k': 'بصيرة', 't': m['title'], 'u': 'insights/' + m['slug'] + '.html', 'd': insights_build.excerpt(insights_build.plain(m['text']), 140),
             'x': ' '.join([insights_build.plain(m['text']), str(m.get('subtitle') or ''), str(m.get('source') or '')])} for m in insights]
    out += [{'k': 'أداة', 't': t['title'], 'u': link(t['url']), 'd': t['description'], 'x': 'أداة تفاعلية'} for t in tools]
    out += cases_build.search_rows(cases) + units_build.search_rows(b, units) + ask_build.search_rows(b, b.questions)
    for x in res['sections']:
        out += [{'k': i.get('kind') or 'مورد', 't': i['title'], 'u': item_url(x, i), 'd': i.get('description') or x['description'], 'x': ' '.join([x['name'], 'الموارد الإرشادية', i.get('words') or '']).strip()} for i in x['items']]
        out.append({'k': 'قسم', 't': x['name'], 'u': 'resources.html#' + x['id'], 'd': x['description'], 'x': 'الموارد الإرشادية'})
    out += [{'k': 'قسم', 't': s['name'], 'u': 'articles.html#' + s['id'], 'd': 'قسم من أقسام المقالات', 'x': ''} for s in b.filled(site, arts)]
    if insights:
        out.append({'k': 'قسم', 't': insights_build.TITLE, 'u': 'insights/', 'd': insights_build.TAGLINE, 'x': ''})
    return json.dumps(out, ensure_ascii=False, separators=(',', ':'))

def outputs(b, site, arts, insights, cases, units):
    cfg, res, tools = data(b, 'home'), resources(b, cases), tools_(b)
    cards, art, ins = featured(b, cfg, arts, insights, res, tools, cases)
    index = search_index(b, site, arts, insights, res, tools, cases, units)
    index_v = hashlib.sha256(index.encode()).hexdigest()[:8]
    h = cfg['hero']
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'WebSite', 'name': 'أنس بن عبدالرحمن الصامل', 'alternateName': 'نرى المعنى لنفهم الإنسان', 'url': b.DOMAIN + '/', 'inLanguage': 'ar'},
        {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': b.DOMAIN + '/', 'image': b.DOMAIN + '/photo.jpg', 'jobTitle': 'باحث في أصول علم النفس'}]}
    values = {
        **b.chrome('home', css='home'), 'version': index_v, 'domain': b.DOMAIN, 'json_ld': json.dumps(ld, ensure_ascii=False).replace('<', '\\u003c'),
        'hero_title': b.esc(h['title']), 'hero_subtitle': b.esc(h['subtitle']),
        'featured': cards,
        'latest_section': latest(b, site, arts, insights, (art, ins)), 'ask_section': ask_build.home_cta(b),
    }
    html = re.sub(r'\{\{(\w+)\}\}', lambda x: values[x.group(1)], b.template('index.html'))
    # صفحتا الموارد والأدوات من ملفي المحتوى نفسيهما، وصفحة التعريف
    inner = {
        'resources': {'featured_unit': units_build.featured_html(b, units), 'library': library_html(b, res, cases, units), 'resources': resources_html(b, res), 'units_version': units_build.version(b), **availability(b, 'resources')},
        'tools': {'tools': tools_html(b, tools), **availability(b, 'tools')},
        'about': {},
    }
    pages = {n + '.html': b.fill(b.template(n + '.html'), dict(b.chrome(n), domain=b.DOMAIN, **v)) for n, v in inner.items()}
    return {'index.html': html, 'search-index.json': index, **pages}

def insight_card(b, m):
    icon_ = S.format(18, ICONS['insights']).replace('currentColor', '#075550')
    return ('      <a class="card" href="insights/' + m['slug'] + '.html">\n'
            '        <span class="meta">' + icon_ + '<span class="axis">' + insights_build.TITLE + '</span></span>\n'
            '        <span class="t">' + b.esc(m['title']) + '</span>\n'
            '        <span class="excerpt">' + b.esc(insights_build.excerpt(insights_build.plain(m['text']), 140)) + '</span>\n'
            '        <span class="read">اقرأ البصيرة ←</span>\n'
            '      </a>\n')

def latest(b, site, arts, insights, shown):
    """أحدث ثلاث مواد منشورة من المقالات والبصائر، بتاريخ نشرها، دون ما ظهر في المختارات.
    ما لا تاريخ له لا يُعرف موضعه فلا يدخل، وكذلك الأدوات والموارد إذ لا تاريخ نشر لها. ويختفي القسم إن لم توجد مادة."""
    rows = [(m, b.card(m, site)) for m in arts] + [(m, insight_card(b, m)) for m in insights]
    rows = [r for r in rows if r[0].get('published') and not any(r[0] is x for x in shown)]
    rows.sort(key=lambda r: str(r[0]['published'])[:10], reverse=True)
    if not rows:
        return ''
    return ('  <!-- ٣. أحدث الإضافات -->\n'
            '  <section class="wrap latest" id="latest" aria-labelledby="latest-title">\n'
            '    <h2 class="sec-title" id="latest-title">أحدث الإضافات</h2>\n'
            '    <div class="article-grid">\n' + ''.join(h for _, h in rows[:3]) + '    </div>\n  </section>\n')
