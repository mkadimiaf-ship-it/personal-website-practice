"""بطاقات المهارات الإرشادية: يولّد صفحات skills/ من ملفات content/skills، ويضعها في قسم «المهارات الإرشادية» بصفحة الموارد.
شكل البطاقة ونواقصها في assets/skills/render.js ويُشغَّل عبر Node. يستدعيه build.py، ولا يُشغَّل وحده."""
import glob, hashlib, json, os, re, subprocess
import cases_build

s, fill = cases_build.s, cases_build.fill
SECTION = 'res-skills'

def page_of(m):
    return 'skills/' + m['slug'] + '.html'

def url_of(b, m):
    return b.DOMAIN + '/' + page_of(m)

def load(b):
    """كل البطاقات بترتيب أرقامها. البطاقة الناقصة لا تُنشر ولا توقف بناء الموقع، ويظهر سببها في محررها."""
    items = []
    for jf in sorted(glob.glob(os.path.join(b.ROOT, 'content', 'skills', '*.json'))):
        m = json.loads(b.read(jf))
        m['slug'] = os.path.basename(jf)[:-5]
        items.append(m)
    for m, r in zip(items, render(b, [{'skill': m, 'opt': {'slug': m['slug'], 'url': url_of(b, m)}} for m in items])):
        m['_problems'] = r['problems']
        if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', m['slug']) or m['slug'] == 'index':
            m['_problems'].append('اسم الرابط ينبغي أن يكون بأحرف إنجليزية صغيرة وأرقام وشرطات')
        m['_state'] = s(m, 'status') or 'draft'
        if m['_state'] == 'published' and m['_problems']:
            m['_state'] = 'incomplete'
            print('تنبيه: لم تُنشر بطاقة المهارة ' + m['slug'] + ': ' + '، '.join(m['_problems']))
    items.sort(key=lambda m: (int(m['number']) if s(m, 'number').isdigit() else 999, m['slug']))
    return items

def render(b, jobs):
    if not jobs:
        return []
    try:
        run = subprocess.run(['node', os.path.join(b.ROOT, 'assets', 'skills', 'render.js')], input=json.dumps(jobs), capture_output=True, text=True, encoding='utf-8', timeout=120)
    except FileNotFoundError:
        raise SystemExit('توليد بطاقات المهارات يحتاج Node.js')
    if run.returncode:
        raise SystemExit('تعذّر توليد بطاقات المهارات: ' + run.stderr[-800:])
    return json.loads(run.stdout)

def visible(items):
    return [m for m in items if m['_state'] == 'published']

def words(m):
    """نص البطاقة للبحث في الموقع."""
    rows = [s(m, k) for k in ('subtitle', 'category', 'definition', 'mistake', 'takeaway')] + list(m.get('when') or []) + list(m.get('steps') or [])
    for x in m.get('examples') or []:
        rows += [s(x, 'situation'), s(x, 'question')]
    return ' '.join(str(r) for r in rows if r)

def rows(items):
    """البطاقات المنشورة على هيئة مواد قسم المهارات في content/resources.json، فتظهر في صفحة الموارد والبحث وقوائم الربط."""
    return [{'id': m['slug'], 'title': m['title'], 'description': s(m, 'subtitle'), 'file': page_of(m), 'page': page_of(m), 'kind': 'مهارة', 'words': words(m)} for m in visible(items)]

def related(b, m, index, me=None):
    """الموارد المرتبطة من فهرس الموقع، فلا يظهر رابط لمورد أو وحدة لم تُنشر."""
    known, out = {x['u']: x for x in index}, []
    for r in m.get('related') or []:
        u = s(r or {}, 'url').lstrip('/')
        if u in known and u != (me or page_of(m)):
            out.append({'url': '../' + u, 'title': known[u]['t'], 'kind': b.catalog.get(u, known[u])['k'], 'note': s(r, 'note')})
    return out

def json_ld(b, m, section):
    home, res = b.DOMAIN + '/', b.DOMAIN + '/resources.html'
    data = {'@type': 'LearningResource', 'name': m['title'], 'alternativeHeadline': s(m, 'subtitle'), 'description': s(m, 'seo_description') or s(m, 'definition'), 'inLanguage': 'ar', 'url': url_of(b, m), 'learningResourceType': 'بطاقة مهارة إرشادية',
            'educationalLevel': s(m, 'level'), 'about': s(m, 'category'), 'timeRequired': 'PT' + str(int(m.get('minutes') or 2)) + 'M', 'audience': {'@type': 'Audience', 'audienceType': s(m, 'audience') or 'الموجّه الطلابي'},
            'citation': [s(r, 'citation') for r in m.get('references') or [] if r and s(r, 'citation')], 'isAccessibleForFree': True, 'author': {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': home}}
    crumbs = {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': n, 'item': u} for i, (n, u) in
              enumerate((('الرئيسية', home), ('الموارد الإرشادية', res), (section, res + '#' + SECTION), (m['title'], url_of(b, m))), 1)]}
    return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': [data, crumbs]}, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n'

def outputs(b, items, index):
    A, shown = os.path.join(b.ROOT, 'assets', 'skills'), visible(items)
    section = next(x['name'] for x in json.loads(b.read(os.path.join(b.ROOT, 'content', 'resources.json')))['sections'] if x['id'] == SECTION)
    shell = b.read(os.path.join(b.ROOT, 'templates', 'skills', 'shell.html'))
    common = dict(b.chrome('resources', '../', exact=False), version=hashlib.sha256((b.read(os.path.join(A, 'skills.css')) + b.read(os.path.join(A, 'skills.js'))).encode()).hexdigest()[:8])
    out = {}
    for m, r in zip(shown, render(b, [{'skill': m, 'opt': {'slug': m['slug'], 'url': url_of(b, m), 'related': related(b, m, index)}} for m in shown])):
        img = s(m, 'share_image')
        title = s(m, 'seo_title') or m['title'] + ' · ' + section
        out[page_of(m)] = fill(shell, dict(common, title=b.esc(title), page_title=b.esc(title), description=b.esc(s(m, 'seo_description') or s(m, 'definition')), url=url_of(b, m), og_type='article',
            og_image=b.DOMAIN + '/' + (b.esc(img.lstrip('/')) if img else 'assets/site/img/og.jpg'), og_image_alt=b.esc(m['title']) if img else 'أنس بن عبدالرحمن الصامل',
            extra_head=json_ld(b, m, section), robots='max-image-preview:large', main=r['html']))
    # سجل محرر البطاقات: الأرقام والتصنيفات المستعملة
    out['admin/skills.json'] = json.dumps({'skills': [{'slug': m['slug'], 'title': s(m, 'title'), 'number': m.get('number'), 'category': s(m, 'category'), 'state': m['_state'], 'problems': m['_problems']} for m in items]}, ensure_ascii=False, indent=1) + '\n'
    return out

def stale(b, out):
    """صفحات بطاقات أُلغي نشرها."""
    return sorted(n for n in ('skills/' + os.path.basename(p) for p in glob.glob(os.path.join(b.ROOT, 'skills', '*.html'))) if n not in out)

def sitemap_urls(b, items):
    return [(url_of(b, m), '') for m in visible(items)]
