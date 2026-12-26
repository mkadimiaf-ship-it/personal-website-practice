"""النماذج التطبيقية: يولّد صفحات forms/ من ملفات content/forms، ويضعها في قسم «النماذج التطبيقية» بصفحة الموارد.
الملفات نفسها (Word وPDF) في files/forms كما رُفعت، ولا يُعاد توليدها. تُعبّأ خارج الموقع، ولا يُدخل فيه شيء.
شكل الصفحة ونواقصها في assets/forms/render.js ويُشغَّل عبر Node. يستدعيه build.py، ولا يُشغَّل وحده."""
import glob, hashlib, json, os, re, subprocess
import cases_build
import home_build
import skills_build

s, fill = cases_build.s, cases_build.fill
SECTION = 'res-forms'
FILES = (('pdf', 'ملف PDF'), ('word', 'ملف Word'), ('example', 'المثال التطبيقي'))

def page_of(m):
    return 'forms/' + m['slug'] + '.html'

def url_of(b, m):
    return b.DOMAIN + '/' + page_of(m)

def files(b, m):
    """روابط الملفات الموجودة فعلًا، فلا يظهر زر لملف مفقود."""
    return {k: '../' + home_build.link(s(m, k)) for k, _ in FILES if home_build.reachable(b, s(m, k))}

def load(b):
    """كل النماذج بترتيب ظهورها. النموذج الناقص لا يُنشر ولا يوقف بناء الموقع، ويظهر سببه في محرره."""
    items = []
    for jf in sorted(glob.glob(os.path.join(b.ROOT, 'content', 'forms', '*.json'))):
        m = json.loads(b.read(jf))
        m['slug'] = os.path.basename(jf)[:-5]
        items.append(m)
    for m, r in zip(items, render(b, [{'form': m, 'opt': {'slug': m['slug'], 'url': url_of(b, m)}} for m in items])):
        m['_problems'] = r['problems'] + [label + ': الملف غير موجود في الموقع' for k, label in FILES if s(m, k) and not home_build.reachable(b, s(m, k))]
        if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', m['slug']) or m['slug'] == 'index':
            m['_problems'].append('اسم الرابط ينبغي أن يكون بأحرف إنجليزية صغيرة وأرقام وشرطات')
        m['_state'] = s(m, 'status') or 'draft'
        if m['_state'] == 'published' and m['_problems']:
            m['_state'] = 'incomplete'
            print('تنبيه: لم يُنشر النموذج ' + m['slug'] + ': ' + '، '.join(m['_problems']))
    items.sort(key=lambda m: (int(s(m, 'order')) if s(m, 'order').isdigit() else 999, m['slug']))
    return items

def render(b, jobs):
    if not jobs:
        return []
    try:
        run = subprocess.run(['node', os.path.join(b.ROOT, 'assets', 'forms', 'render.js')], input=json.dumps(jobs), capture_output=True, text=True, encoding='utf-8', timeout=120)
    except FileNotFoundError:
        raise SystemExit('توليد النماذج يحتاج Node.js')
    if run.returncode:
        raise SystemExit('تعذّر توليد النماذج: ' + run.stderr[-800:])
    return json.loads(run.stdout)

def visible(items):
    return [m for m in items if m['_state'] == 'published']

def rows(items):
    """النماذج المنشورة على هيئة مواد قسم النماذج في content/resources.json، فتظهر في صفحة الموارد والبحث وقوائم الربط."""
    return [{'id': m['slug'], 'title': m['title'], 'description': s(m, 'subtitle'), 'file': page_of(m), 'page': page_of(m), 'kind': 'نموذج',
             'words': ' '.join([s(m, 'category'), s(m, 'summary')] + [str(x) for x in m.get('steps') or [] if x])} for m in visible(items)]

def json_ld(b, m, section):
    home, res = b.DOMAIN + '/', b.DOMAIN + '/resources.html'
    data = {'@type': 'LearningResource', 'name': m['title'], 'alternativeHeadline': s(m, 'subtitle'), 'description': s(m, 'seo_description') or s(m, 'summary'), 'inLanguage': 'ar', 'url': url_of(b, m), 'learningResourceType': 'نموذج تطبيقي',
            'educationalLevel': s(m, 'level'), 'about': s(m, 'category'), 'audience': {'@type': 'Audience', 'audienceType': s(m, 'audience')},
            'citation': [s(r, 'citation') for r in m.get('references') or [] if r and s(r, 'citation')], 'isAccessibleForFree': True, 'author': {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': home}}
    crumbs = {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': n, 'item': u} for i, (n, u) in
              enumerate((('الرئيسية', home), ('موارد الموجّه الطلابي', res), (section, res + '#' + SECTION), (m['title'], url_of(b, m))), 1)]}
    return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': [data, crumbs]}, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n'

def outputs(b, items, index):
    A, shown = os.path.join(b.ROOT, 'assets'), visible(items)
    section = next(x['name'] for x in home_build.data(b, 'resources')['sections'] if x['id'] == SECTION)
    shell = b.read(os.path.join(b.ROOT, 'templates', 'forms', 'shell.html'))
    common = dict(b.chrome('resources', '../', exact=False), version=hashlib.sha256(''.join(b.read(os.path.join(A, *n)) for n in (('skills', 'skills.css'), ('skills', 'skills.js'), ('forms', 'forms.css'))).encode()).hexdigest()[:8])
    out = {}
    for m, r in zip(shown, render(b, [{'form': m, 'opt': {'slug': m['slug'], 'url': url_of(b, m), 'files': files(b, m), 'related': skills_build.related(b, m, index, page_of(m))}} for m in shown])):
        img, title = s(m, 'share_image'), s(m, 'seo_title') or m['title'] + ' · ' + section
        out[page_of(m)] = fill(shell, dict(common, title=b.esc(title), page_title=b.esc(title), description=b.esc(s(m, 'seo_description') or s(m, 'summary')), url=url_of(b, m), og_type='article',
            og_image=b.DOMAIN + '/' + (b.esc(img.lstrip('/')) if img else 'assets/site/img/og.jpg'), og_image_alt=b.esc(m['title']) if img else 'أنس بن عبدالرحمن الصامل',
            extra_head=json_ld(b, m, section), robots='max-image-preview:large', main=r['html']))
    # سجل محرر النماذج: التصنيفات المستعملة وحالة كل نموذج
    out['admin/forms.json'] = json.dumps({'forms': [{'slug': m['slug'], 'title': s(m, 'title'), 'category': s(m, 'category'), 'state': m['_state'], 'problems': m['_problems']} for m in items]}, ensure_ascii=False, indent=1) + '\n'
    return out

def stale(b, out):
    """صفحات نماذج أُلغي نشرها أو حُذفت."""
    return sorted(n for n in ('forms/' + os.path.basename(p) for p in glob.glob(os.path.join(b.ROOT, 'forms', '*.html'))) if n not in out)

def sitemap_urls(b, items):
    return [(url_of(b, m), '') for m in visible(items)]
