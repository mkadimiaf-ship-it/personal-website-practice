"""الوحدات الإرشادية: يولّد صفحات units/ من ملفات content/units.
الوحدة تحفظ روابط الموارد وحدها، فالمورد يُحرّر في مكانه وينعكس تعديله على كل وحدة تستعمله.
شكل الوحدة ونواقصها في assets/units/render.js ويُشغَّل عبر Node. يستدعيه build.py، ولا يُشغَّل وحده."""
import glob, hashlib, json, os, re, subprocess
import ask_build
import cases_build
import home_build
import insights_build

s = cases_build.s
SECTION_KIND = {'res-forms': 'نموذج', 'res-skills': 'مهارة', 'res-guides': 'دليل'}
LEXICON = 'معجم النفس'
# موارد وحدة الاحتياجات الزوجية: صفحة واحدة لكل أدواتها، فينتقل ما كُتب في الخريطة إلى الحوار دون حفظ
MARITAL, MARITAL_PAGE = 'marital-needs', 'marital-needs.html'
MARITAL_ITEMS = (('quiz', 'تدريب', 'تحقق من فهمك'), ('case', 'حالة', 'أنت لا تهتم بي'), ('map', 'أداة', 'خريطة احتياجاتي'), ('express', 'مهارة', 'التعبير عن الاحتياج'),
                 ('listen', 'مهارة', 'الاستماع والتحقق من الفهم'), ('practice', 'تدريب', 'قلها بطريقة أخرى'), ('talk', 'أداة', 'خريطة الحوار الزوجي'), ('follow', 'نموذج', 'متابعة الاتفاق'))

def settings(b):
    return home_build.data(b, 'units-settings')

def catalog(b, arts, insights, cases):
    """كل مورد منشور يصح ربطه بوحدة: رابطه، ثم عنوانه ونوعه من مصدره الأصلي."""
    out = {m['slug'] + '.html': {'t': m['title'], 'k': 'مفهوم' if m['axis'] == LEXICON else 'مقالة'} for m in arts}
    out.update({'cases/' + m['slug'] + '.html': {'t': m['title'], 'k': 'حالة'} for m in reversed(cases_build.visible(cases))})
    for x in home_build.resources(b, cases)['sections']:
        out.update({home_build.item_url(x, i): {'t': i['title'], 'k': SECTION_KIND.get(x['id'], 'مورد')} for i in x['items'] if i.get('id')})
    out.update({home_build.link(t['url']): {'t': t['title'], 'k': 'أداة'} for t in home_build.tools_(b)})
    out.update({MARITAL_PAGE + '#' + i: {'t': t, 'k': k} for i, k, t in MARITAL_ITEMS})
    out.update({'insights/' + m['slug'] + '.html': {'t': m['title'], 'k': 'بصيرة'} for m in insights})
    return out

def url_of(b, m):
    return b.DOMAIN + '/units/' + m['slug'] + '.html'

def number(v, empty=999):
    try:
        return int(v)
    except (TypeError, ValueError):
        return empty

def load(b, arts, insights, cases):
    """كل الوحدات بترتيب ظهورها. الوحدة الناقصة لا تُنشر ولا توقف بناء الموقع، ويظهر سببها في admin/units.html."""
    b.catalog, items = catalog(b, arts, insights, cases), []
    for jf in sorted(glob.glob(os.path.join(b.ROOT, 'content', 'units', '*.json'))):
        m = json.loads(b.read(jf))
        m['slug'] = os.path.basename(jf)[:-5]
        items.append(m)
    for m, r in zip(items, render(b, items) if items else []):
        m['_r'] = r
        if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', m['slug']) or m['slug'] == 'index':
            r['review']['blockers'].append('اسم الرابط ينبغي أن يكون بأحرف إنجليزية صغيرة وأرقام وشرطات')
        m['_state'] = s(m, 'status') or 'draft'
        if m['_state'] == 'published' and r['review']['blockers']:
            m['_state'] = 'incomplete'
            print('تنبيه: لم تُنشر الوحدة ' + m['slug'] + ': ينقصها ' + '، '.join(r['review']['blockers']))
    items.sort(key=lambda m: (number(m.get('order')), number(m.get('number')), m['slug']))
    return items

def render(b, items):
    job = {'known': b.catalog, 'units': [{'unit': m, 'opt': {'slug': m['slug'], 'url': url_of(b, m), 'ask': ask_build.cta(b, '../', s(m, 'topic'), ' un-ask')}} for m in items]}
    try:
        run = subprocess.run(['node', os.path.join(b.ROOT, 'assets', 'units', 'render.js')], input=json.dumps(job), capture_output=True, text=True, encoding='utf-8', timeout=120)
    except FileNotFoundError:
        raise SystemExit('توليد الوحدات الإرشادية يحتاج Node.js')
    if run.returncode:
        raise SystemExit('تعذّر توليد الوحدات الإرشادية: ' + run.stderr[-800:])
    return json.loads(run.stdout)

def visible(items):
    return [m for m in items if m['_state'] == 'published']

def featured(items):
    """الوحدة المميزة المحددة في لوحة الإدارة، وإلا الأولى في الترتيب."""
    live = visible(items)
    return next((m for m in live if m.get('featured')), live[0] if live else None)

def version(b):
    A = os.path.join(b.ROOT, 'assets', 'units')
    return hashlib.sha256((b.read(os.path.join(A, 'units.css')) + b.read(os.path.join(A, 'units.js'))).encode()).hexdigest()[:8]

def marital_version(b):
    A = os.path.join(b.ROOT, 'assets', 'marital')
    return hashlib.sha256((b.read(os.path.join(A, 'marital.css')) + b.read(os.path.join(A, 'marital.js'))).encode()).hexdigest()[:8]

def cover_html(b, m, root='', lazy=True):
    src = s(m, 'cover')
    return '<img src="' + b.esc(root + home_build.link(src)) + '" alt="' + b.esc(s(m, 'cover_alt')) + '" width="800" height="600"' + (' loading="lazy"' if lazy else '') + ' decoding="async">' if src else ''

def counts_html(m):
    return '<p class="un-counts">' + ''.join('<span>' + c + '</span>' for c in m['_r']['counts']) + '</p>' if m['_r']['counts'] else ''

def progress_html(m):
    return '<p class="un-mine" data-unit-progress="' + m['slug'] + '" data-stations="' + ' '.join(m['_r']['stations']) + '"></p>'

def card_html(b, m, root='', base='', level='h2'):
    return (cover_html(b, m, root) + '<div><p class="un-no">' + m['_r']['number'] + '</p><' + level + '>' + b.esc(m['title']) + '</' + level + '><p>' + b.esc(s(m, 'summary')) + '</p>'
            + m['_r']['meta'] + counts_html(m) + progress_html(m) + '<a class="btn btn-main" href="' + base + m['slug'] + '.html" aria-label="ادخل إلى وحدة ' + b.esc(m['title']) + '">ادخل إلى الوحدة</a></div>')

def others_html(b, rest):
    """بقية الوحدات المنشورة تحت البطاقة الرئيسة، فلا تختفي وحدة خلف رابط."""
    if not rest:
        return ''
    return '    <ul class="un-list un-others" aria-label="وحدات إرشادية أخرى">\n' + ''.join('      <li>' + card_html(b, m, base='units/') + '</li>\n' for m in rest) + '    </ul>\n'

def featured_html(b, items):
    """البطاقة الرئيسة في صدر صفحة الموارد."""
    m = featured(items)
    if not m:
        return ''
    cover = cover_html(b, m, lazy=False)
    return ('  <div class="wrap">\n    <section class="un-feature' + ('' if cover else ' solo') + '" aria-labelledby="unit-title">\n      <div><p class="un-start">ابدأ من هنا</p><h2 id="unit-title"><small>' + m['_r']['number'] + '</small> ' + b.esc(m['title']) + '</h2>'
            '<p class="un-sum">' + b.esc(s(m, 'summary')) + '</p>' + m['_r']['meta'] + counts_html(m)
            + '<div class="un-go"><a class="btn" href="units/' + m['slug'] + '.html">ابدأ الوحدة الإرشادية</a><a class="all-link" href="units/">استعرض جميع الوحدات</a></div>' + progress_html(m) + '</div>\n      '
            + cover + '\n    </section>\n' + others_html(b, [x for x in visible(items) if x is not m]) + '  </div>\n')

FILTERS = (('topic', 'الموضوع', 'كل الموضوعات'), ('stage', 'المرحلة الدراسية', 'كل المراحل'), ('level', 'مستوى الخبرة', 'كل المستويات'), ('duration', 'المدة المقترحة', 'كل المدد'))

def index_html(b, items):
    shown = visible(items)
    if not shown:
        return b.fill('{{elsewhere}}', home_build.availability(b, 'units', '../')).rstrip()
    picks = ''
    for key, label, every in FILTERS:   # لا فائدة من تصفية لا خيار فيها
        values = sorted({s(m, key) for m in shown if s(m, key)})
        if len(values) > 1:
            picks += '<label>' + label + '<select name="' + key + '"><option value="">' + every + '</option>' + ''.join('<option>' + b.esc(v) + '</option>' for v in values) + '</select></label>'
    out = '    <form class="un-filter" aria-label="تصفية الوحدات" hidden>' + picks + '</form>\n' if picks else ''
    out += '    <ul class="un-list">\n'
    for m in shown:
        out += ('      <li' + ''.join(' data-' + k + '="' + b.esc(s(m, k)) + '"' for k, _, _ in FILTERS) + '>' + card_html(b, m, '../') + '</li>\n')
    return out + '    </ul>\n    <p class="un-none" role="status" hidden>لا توجد وحدة تطابق هذا الاختيار.</p>'

def json_ld(b, m, name):
    home, res, top = b.DOMAIN + '/', b.DOMAIN + '/resources.html', b.DOMAIN + '/units/'
    data = {'@type': 'LearningResource', 'name': m['title'], 'description': s(m, 'seo_description') or s(m, 'summary'), 'inLanguage': 'ar', 'url': url_of(b, m), 'learningResourceType': 'وحدة إرشادية',
            'educationalLevel': s(m, 'level'), 'about': s(m, 'topic'), 'teaches': [g for g in m.get('goals') or [] if g], 'audience': {'@type': 'Audience', 'audienceType': s(m, 'audience')},
            'isAccessibleForFree': True, 'author': {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': home}}
    crumbs = {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': n, 'item': u} for i, (n, u) in
              enumerate((('الرئيسية', home), ('الموارد الإرشادية', res), (name, top), (m['title'], url_of(b, m))), 1)]}
    return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': [data, crumbs]}, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n'

def outputs(b, items):
    cfg, T, shown, fill = settings(b), os.path.join(b.ROOT, 'templates', 'units'), visible(items), cases_build.fill
    shell, name = b.read(os.path.join(T, 'shell.html')), s(cfg, 'name')
    og = {'og_image': b.DOMAIN + '/assets/site/img/og.jpg', 'og_image_alt': 'أنس بن عبدالرحمن الصامل'}
    common = dict(b.chrome('resources', '../', exact=False), version=version(b))
    out = {'units/index.html': fill(shell, dict(common, **og, title=b.esc(name), page_title=b.esc(name) + ' · أنس بن عبدالرحمن الصامل', description=b.esc(s(cfg, 'description')), url=b.DOMAIN + '/units/',
        og_type='website', extra_head='', robots='max-image-preview:large' if shown else 'noindex',
        main=fill(b.read(os.path.join(T, 'index.html')), {'name': b.esc(name), 'description': b.esc(s(cfg, 'description')), 'content': index_html(b, items)}).rstrip()))}
    for m in shown:
        cover = s(m, 'cover')
        mine = {'og_image': b.DOMAIN + '/' + b.esc(home_build.link(cover)), 'og_image_alt': b.esc(s(m, 'cover_alt') or m['title'])} if cover else og
        out['units/' + m['slug'] + '.html'] = fill(shell, dict(common, **mine, title=b.esc(m['title']), page_title=b.esc(s(m, 'seo_title') or m['title'] + ' · ' + name), description=b.esc(s(m, 'seo_description') or s(m, 'summary')),
            url=url_of(b, m), og_type='article', extra_head=json_ld(b, m, name), robots='max-image-preview:large', main=m['_r']['html']))
    # سجل لوحة الإدارة: الموارد المتاحة للربط، ونواقص كل وحدة
    top = featured(items)
    out['admin/units.json'] = json.dumps({'catalog': [{'u': u, **x} for u, x in b.catalog.items()], 'units': [{'slug': m['slug'], 'title': s(m, 'title'), 'number': m.get('number'), 'order': m.get('order'), 'topic': s(m, 'topic'),
        'state': m['_state'], 'current': m is top, 'featured': bool(m.get('featured')), **m['_r']['review']} for m in items]}, ensure_ascii=False, indent=1) + '\n'
    return out

def stale(b, out):
    """صفحات وحدات أُلغي نشرها أو أُرشفت."""
    gone = [MARITAL_PAGE] if MARITAL_PAGE not in out and os.path.exists(os.path.join(b.ROOT, MARITAL_PAGE)) else []
    return gone + sorted(n for n in ('units/' + os.path.basename(p) for p in glob.glob(os.path.join(b.ROOT, 'units', '*.html'))) if n not in out)

def sitemap_urls(b, items):
    shown = visible(items)
    return [(b.DOMAIN + '/units/', '')] + [(url_of(b, m), '') for m in shown] if shown else []

def search_rows(b, items):
    shown, cfg = visible(items), settings(b)
    return [{'k': 'وحدة', 't': m['title'], 'u': 'units/' + m['slug'] + '.html', 'd': s(m, 'summary'), 'x': ' '.join([m['_r']['number'], s(m, 'topic'), s(m, 'stage')] + [g for g in m.get('goals') or [] if g])} for m in shown] + (
        [{'k': 'قسم', 't': s(cfg, 'name'), 'u': 'units/', 'd': s(cfg, 'description'), 'x': 'الموارد الإرشادية'}] if shown else [])
