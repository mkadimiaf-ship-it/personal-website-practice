"""ركن «حالة الأسبوع»: يولّد صفحات cases/ من ملفات content/cases.
شكل التجربة كله في assets/cases/render.js ويُشغَّل عبر Node. يستدعيه build.py، ولا يُشغَّل وحده."""
import glob, hashlib, json, os, re, subprocess
from datetime import date, datetime, timedelta, timezone

RIYADH = timezone(timedelta(hours=3))
SHOWN = ('published', 'archived')

def s(m, key):
    return str(m.get(key) or '').strip()

def settings(b):
    return json.loads(b.read(os.path.join(b.ROOT, 'content', 'cases-settings.json')))

def when(m):
    """موعد النشر. ما كُتب بلا منطقة زمنية فهو بتوقيت الرياض."""
    try:
        t = datetime.fromisoformat(s(m, 'published').replace('Z', '+00:00'))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=RIYADH)

def day(m):
    t = when(m)
    return t.astimezone(RIYADH).strftime('%Y-%m-%d') if t else ''

def url_of(b, m):
    return b.DOMAIN + '/cases/' + m['slug'] + '.html'

def load(b):
    """كل الحالات بحالاتها، والأحدث أولًا. لا يوقف خطأ في حالة واحدة بناء الموقع، بل تُحجب ويظهر سببها في لوحة المتابعة."""
    items, now = [], datetime.now(RIYADH)
    for jf in sorted(glob.glob(os.path.join(b.ROOT, 'content', 'cases', '*.json'))):
        m = json.loads(b.read(jf))
        m['slug'] = os.path.basename(jf)[:-5]
        items.append(m)
    if not items:
        return items
    for m, r in zip(items, render(b, [{'case': m, 'opt': {'slug': m['slug']}} for m in items])):
        m['_problems'], m['_number'], m['_minutes'], m['_options'] = r['problems'], r['number'], r['minutes'], r['options']
        if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', m['slug']) or m['slug'] == 'index':
            m['_problems'].append('اسم الرابط ينبغي أن يكون بأحرف إنجليزية صغيرة وأرقام وشرطات')
        status = s(m, 'status') or 'draft'
        if status in SHOWN and not when(m):
            m['_problems'].append('تاريخ النشر فارغ')
        if status in SHOWN and m['_problems']:
            status = 'incomplete'
            print('تنبيه: لم تُنشر الحالة ' + m['slug'] + ': ' + '، '.join(m['_problems']))
        elif status in SHOWN and when(m) > now:
            status = 'scheduled'
        m['_state'] = status
    oldest = datetime(1970, 1, 1, tzinfo=RIYADH)
    items.sort(key=lambda m: (when(m) or oldest, m['slug']), reverse=True)
    rotate(items, s(settings(b), 'rotation_start'), now.date())
    return items

def rotate(items, start, today):
    """التبديل الأسبوعي: لكل حالة منشورة أسبوع بترتيب رقم العدد، بدءًا من start. والحالة التي تُنشر بعد دورها تأخذ أسبوع نشرها،
    فلا تُتخطى. وتبقى الأخيرة معروضة إلى أن تُنشر حالة بعدها. الحالة المعروضة تُعلَّم بـ_turn، وإن كان start فارغًا فلا تبديل."""
    try:
        start = date.fromisoformat(start[:10])
    except ValueError:
        return
    turn, shown = None, None
    # المؤرشفة تحفظ أسبوعها في الترتيب، فلا يتقدم ما بعدها، لكنها لا تُعرض
    for m in sorted(visible(items), key=lambda m: (int(m.get('number') or 0), m['slug'])):
        week = start + timedelta(days=max(0, (when(m).astimezone(RIYADH).date() - start).days // 7 * 7))
        turn = week if turn is None else max(turn + timedelta(days=7), week)
        if turn <= today and m['_state'] == 'published':
            shown = m
    if shown:
        shown['_turn'] = True

def visible(items):
    return [m for m in items if m['_state'] in SHOWN]

def current(items):
    """الحالة الحالية: المثبّتة إن وُجدت، وإلا صاحبة الدور في التبديل الأسبوعي، وإلا الأحدث نشرًا. والمؤرشفة لا تكون حالية."""
    live = [m for m in items if m['_state'] == 'published']
    return next((m for m in live if m.get('pin')), None) or next((m for m in live if m.get('_turn')), live[0] if live else None)

def render(b, jobs):
    try:
        run = subprocess.run(['node', os.path.join(b.ROOT, 'assets', 'cases', 'render.js')], input=json.dumps(jobs), capture_output=True, text=True, encoding='utf-8', timeout=120)
    except FileNotFoundError:
        raise SystemExit('توليد حالات الأسبوع يحتاج Node.js')
    if run.returncode:
        raise SystemExit('تعذّر توليد حالات الأسبوع: ' + run.stderr[-800:])
    return json.loads(run.stdout)

def resources(m, index):
    """الموارد المرتبطة من فهرس الموقع، فلا يظهر رابط لمورد غير منشور."""
    known = {x['u']: x for x in index}
    def one(url, note=''):
        url = str(url or '').strip().lstrip('/')
        x = known.get(url)
        return x and {'url': '../' + url, 'title': x['t'], 'kind': x['k'], 'note': note}
    rows = [one(r.get('url'), r.get('note') or '') for r in m.get('resources') or [] if r]
    return [r for r in rows if r], one(m.get('skill_card'))

def meta_html(b, m):
    rows = [('الموضوع', s(m, 'topic')), ('المستوى', s(m, 'level')), ('المرحلة', s(m, 'stage')), ('المهارة', s(m, 'skill')), ('المدة', m['_minutes']), ('النشر', b.ar_date(day(m)))]
    return '<dl class="cs-meta">' + ''.join('<div><dt>' + k + '</dt><dd>' + b.esc(v) + '</dd></div>' for k, v in rows if v) + '</dl>'

FILTERS = (('topic', 'كل الموضوعات'), ('level', 'كل المستويات'), ('skill', 'كل المهارات'), ('stage', 'كل المراحل'))
FILTER_FROM = 6   # البحث والتصفية لا يفيدان مع حالات قليلة

def filters(b, past):
    if len(past) < FILTER_FROM:
        return ''
    out = '      <form class="cs-filter" role="search" hidden><input type="search" name="q" placeholder="ابحث في الحالات" aria-label="ابحث في الحالات">'
    for key, label in FILTERS:
        values = sorted({s(m, key) for m in past if s(m, key)})
        if len(values) > 1:
            out += '<select name="' + key + '" aria-label="' + label.replace('كل ', 'التصفية بحسب ') + '"><option value="">' + label + '</option>' + ''.join('<option>' + b.esc(v) + '</option>' for v in values) + '</select>'
    return out + '</form>\n'

def index_html(b, items):
    now, past = current(items), visible(items)
    if not past:
        return '    <p class="cs-soon">تُنشر الحالة الأولى هنا قريبًا.</p>'
    out = ''
    if now:
        past = [m for m in past if m is not now]
        cover = s(now, 'cover')
        out = ('    <section class="cs-now' + ('' if cover else ' solo') + '" aria-labelledby="now-title">\n      <div><p class="cs-no">الحالة الحالية · العدد ' + now['_number'] + '</p>'
               '<h2 id="now-title">' + b.esc(now['title']) + '</h2><p class="cs-sum">' + b.esc(s(now, 'summary')) + '</p>' + meta_html(b, now)
               + '<a class="btn" href="' + now['slug'] + '.html">ابدأ الحالة</a><p data-progress="' + now['slug'] + '"></p></div>\n'
               + ('      <img src="../' + b.esc(cover.lstrip('/')) + '" alt="" decoding="async">\n' if cover else '') + '    </section>\n')
    if past:
        out += '    <section class="cs-past" aria-labelledby="past-title">\n      <h2 class="sec-title" id="past-title">الحالات السابقة</h2>\n' + filters(b, past) + '      <ul class="cs-list">\n'
        for m in past:
            out += ('        <li' + ''.join(' data-' + k + '="' + b.esc(s(m, k)) + '"' for k, _ in FILTERS) + '><a href="' + m['slug'] + '.html"><small class="cs-no">العدد ' + m['_number'] + '</small><b>' + b.esc(m['title'])
                    + '</b><small>' + b.esc(' · '.join(x for x in (s(m, 'skill'), s(m, 'topic'), s(m, 'level'), s(m, 'stage')) if x)) + '</small><small data-progress="' + m['slug'] + '"></small></a></li>\n')
        out += '      </ul>\n      <p class="cs-none" role="status" hidden>لا توجد حالة تطابق البحث.</p>\n    </section>\n'
    return out.rstrip()

def json_ld(b, m, name):
    home, res, top = b.DOMAIN + '/', b.DOMAIN + '/resources.html', b.DOMAIN + '/cases/'
    # الوصف وحده دون الخيار الأنسب ولا تفسيره
    data = {'@type': 'LearningResource', 'name': m['title'], 'description': s(m, 'seo_description') or s(m, 'summary'), 'inLanguage': 'ar', 'url': url_of(b, m), 'learningResourceType': 'حالة تدريبية تفاعلية',
            'educationalLevel': s(m, 'level'), 'about': s(m, 'topic'), 'timeRequired': 'PT' + str(int(m.get('minutes') or 3)) + 'M', 'datePublished': day(m), 'isAccessibleForFree': True,
            'author': {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': home}}
    crumbs = {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': n, 'item': u} for i, (n, u) in
              enumerate((('الرئيسية', home), ('موارد الموجّه الطلابي', res), (name, top), (m['title'], url_of(b, m))), 1)]}
    return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': [data, crumbs]}, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n'

def fill(tpl, values):
    return re.sub(r'\{\{(\w+)\}\}', lambda x: values[x.group(1)], tpl)

def outputs(b, items, index):
    cfg, T, A = settings(b), os.path.join(b.ROOT, 'templates', 'cases'), os.path.join(b.ROOT, 'assets', 'cases')
    shell, shown, name = b.read(os.path.join(T, 'shell.html')), visible(items), s(cfg, 'name')
    stats = s(cfg, 'stats_url').rstrip('/')
    common = {'domain': b.DOMAIN, 'version': hashlib.sha256((b.read(os.path.join(A, 'cases.css')) + b.read(os.path.join(A, 'cases.js'))).encode()).hexdigest()[:8]}
    og = {'og_image': b.DOMAIN + '/assets/site/img/og.jpg', 'og_image_alt': 'أنس بن عبدالرحمن الصامل'}
    robots = 'max-image-preview:large'
    out = {'cases/index.html': fill(shell, dict(common, **og, **b.chrome('resources', '../', exact=False), title=b.esc(name), page_title=b.esc(name) + ' · أنس بن عبدالرحمن الصامل',
        description=b.esc(s(cfg, 'tagline') + ' ' + s(cfg, 'intro')), url=b.DOMAIN + '/cases/', og_type='website', extra_head='', robots=robots if shown else 'noindex',
        main=fill(b.read(os.path.join(T, 'index.html')), {'name': b.esc(name), 'tagline': b.esc(s(cfg, 'tagline')), 'intro': b.esc(s(cfg, 'intro')), 'content': index_html(b, items)}).rstrip()))}
    jobs = []
    for m in shown:
        res, card = resources(m, index)
        jobs.append({'case': m, 'opt': {'slug': m['slug'], 'url': url_of(b, m), 'stats': stats, 'resources': res, 'skillCard': card}})
    for m, r in zip(shown, render(b, jobs) if jobs else []):
        img = s(m, 'share_image') or s(m, 'cover')
        mine = {'og_image': b.DOMAIN + '/' + b.esc(img.lstrip('/')), 'og_image_alt': b.esc(m['title'])} if img else og
        out['cases/' + m['slug'] + '.html'] = fill(shell, dict(common, **mine, **b.chrome('resources', '../', exact=False), title=b.esc(m['title']),
            page_title=b.esc(s(m, 'seo_title') or m['title'] + ' · ' + name), description=b.esc(s(m, 'seo_description') or s(m, 'summary')), url=url_of(b, m), og_type='article',
            extra_head=json_ld(b, m, name), robots=robots, main=r['html']))
    now = current(items)
    # سجل لوحة المتابعة والمحرر: عناوين الحالات وحالاتها دون نصوصها
    out['admin/cases.json'] = json.dumps({'stats': stats, 'cases': [{'slug': m['slug'], 'title': s(m, 'title'), 'number': m.get('number'), 'topic': s(m, 'topic'), 'skill': s(m, 'skill'), 'level': s(m, 'level'),
        'published': s(m, 'published'), 'state': m['_state'], 'current': m is now, 'problems': m['_problems'], 'options': m['_options']} for m in items]}, ensure_ascii=False, indent=1) + '\n'
    return out

def privacy_note(b):
    """تُضاف إلى صفحة الخصوصية وحدها متى فُعّل العدّاد."""
    return ' ويعدّ الموقع مرات فتح الحالات وبدئها وإكمالها والاختيارات والنقر على مواردها أعدادًا مجمّعة، دون هوية أو معرّف للزائر.' if s(settings(b), 'stats_url') else ''

def stale(b, out):
    """صفحات حالات أُلغي نشرها أو حُذفت."""
    return sorted(n for n in ('cases/' + os.path.basename(p) for p in glob.glob(os.path.join(b.ROOT, 'cases', '*.html'))) if n not in out)

def sitemap_urls(b, items):
    shown = visible(items)
    return [(b.DOMAIN + '/cases/', '')] + [(url_of(b, m), day(m)) for m in shown] if shown else []

def search_rows(items):
    # نص الموقف وحده، حتى لا يكشف البحث القراءة المهنية
    return [{'k': 'حالة', 't': m['title'], 'u': 'cases/' + m['slug'] + '.html', 'd': s(m, 'summary'), 'x': ' '.join(['حالة الأسبوع', s(m, 'topic'), s(m, 'skill'), s(m, 'stage'), re.sub(r'[*_]', '', s(m, 'situation'))])} for m in visible(items)]
