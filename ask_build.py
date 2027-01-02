"""نافذة «الاستفسارات والاستشارات»: يولّد صفحات ask/ من content/ask-settings.json وcontent/questions.
لا تظهر النافذة ولا أزرارها في الموقع ما دامت visible في الإعدادات false. والاستقبال لا يُفتح إلا بوضع رابط الصندوق (ask-worker) في inbox_url. ولا كود للحجز أو الدفع.
يستدعيه build.py. وللمعاينة ببيانات افتراضية في مجلد خارج الموقع:  python3 ask_build.py مجلد-المعاينة"""
import glob, hashlib, json, os, re, shutil, subprocess, sys
if __name__ == '__main__':
    os.environ['ASK_PREVIEW'] = '1'   # قبل استيراد بقية الملفات، فهي تستورد هذا الملف
import home_build
from cases_build import fill, s

PREVIEW = bool(os.environ.get('ASK_PREVIEW'))
ROWS = (('qualifications', 'المؤهلات'), ('fields', 'مجالات الاستشارة'), ('audience', 'لمن هذه الاستشارة؟'), ('method', 'طريقة تقديمها'), ('duration', 'مدة الجلسة'),
        ('cost', 'التكلفة'), ('booking', 'كيف يتم الحجز؟'), ('cancellation', 'الإلغاء وتغيير الموعد'), ('limits', 'حدود الخدمة وخصوصيتك'))

def settings(b):
    return home_build.data(b, 'ask-settings')

def shown(b):
    return PREVIEW or bool(settings(b).get('visible'))

def inbox(b):
    """رابط صندوق الأسئلة. ولا يُستعمل في المعاينة أبدًا، فلا يصل منها شيء."""
    url = s(settings(b), 'inbox_url').rstrip('/')
    return url if not PREVIEW and shown(b) and re.fullmatch(r'https://[a-z0-9.-]+', url) else ''

def sample(b):
    return json.loads(b.read(os.path.join(b.ROOT, '_preview', 'ask.json'))) if PREVIEW else {}

def page_of(m):
    return 'ask/' + m['slug'] + '.html'

def problems(m, topics):
    """ما يمنع نشر السؤال. لا يُنشر شيء قبل المراجعة البشرية، ولا سؤال من مستفيد دون إذنه وحذف ما يدل عليه."""
    out = [label for key, label in (('title', 'عنوان السؤال'), ('question', 'نص السؤال'), ('answer', 'الجواب')) if not s(m, key)]
    if s(m, 'topic') not in topics:
        out.append('المجال')
    if s(m, 'source') not in ('visitor', 'editorial'):
        out.append('مصدر السؤال')
    if not m.get('reviewed'):
        out.append('اعتماد الجواب بعد المراجعة')
    if s(m, 'source') == 'visitor':
        out += [label for key, label in (('consent', 'موافقة السائل على النشر'), ('anonymized', 'حذف ما يدل على أصحاب السؤال')) if not m.get(key)]
    if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', m['slug']) or m['slug'] == 'index':
        out.append('اسم رابط بأحرف إنجليزية صغيرة وأرقام وشرطات')
    return out

def load(b):
    """الأسئلة المعتمدة للنشر، والأحدث أولًا."""
    if not shown(b):
        return []
    if PREVIEW:
        return sample(b)['questions']
    topics, out = {t['id'] for t in settings(b)['topics']}, []
    for jf in sorted(glob.glob(os.path.join(b.ROOT, 'content', 'questions', '*.json'))):
        m = json.loads(b.read(jf))
        m['slug'] = os.path.basename(jf)[:-5]
        if s(m, 'status') != 'published':
            continue
        bad = problems(m, topics)
        if bad:
            print('تنبيه: لم يُنشر السؤال ' + m['slug'] + ': ينقصه ' + '، '.join(bad))
            continue
        out.append(m)
    return sorted(out, key=lambda m: (s(m, 'published'), m['slug']), reverse=True)

def cta(b, root='', topic='', cls=''):
    """زر «اطرح سؤالك» بعبارته. topic اسم مجال، فيصل الزائر والمجال مختار له."""
    if not shown(b):
        return ''
    tid = next((t['id'] for t in settings(b)['topics'] if topic and t['name'] == topic), '')
    return ('<aside class="ask-cta' + cls + '" aria-labelledby="ask-cta"><div><h2 id="ask-cta">هل بقي عندك سؤال؟</h2><p>للسؤال العام جواب مكتوب. أما الموعد الخاص فله قسم مستقل، ولم يُفتح بعد.</p></div>'
            '<a class="btn" href="' + root + 'ask/' + ('#topic-' + tid if tid else '') + '">اطرح سؤالك</a></aside>')

def home_cta(b):
    return '  <div class="wrap">' + cta(b) + '</div>\n' if shown(b) else ''

def paras(b, text):
    return ''.join('<h3>' + b.esc(p[2:-2]) + '</h3>' if re.fullmatch(r'\*\*[^*]+\*\*', p) else '<p>' + b.inline(p).replace('\n', '<br>') + '</p>'
                   for p in (x.strip() for x in re.split(r'\n\s*\n', text)) if p)

def lines(b, text):
    rows = [x.strip() for x in text.split('\n') if x.strip()]
    return '<p>' + b.esc(rows[0]) + '</p>' if len(rows) == 1 else '<ul>' + ''.join('<li>' + b.esc(x) + '</li>' for x in rows) + '</ul>'

def form_html(b, cfg):
    """النموذج. في المعاينة شكل لا يُرسل، وفي الموقع يُرسل إلى الصندوق إن وُضع رابطه."""
    if not PREVIEW and not inbox(b):
        return '<div class="ask-closed"><p><b>لم يُفتح استقبال الأسئلة بعد.</b></p><p>سيظهر نموذج السؤال هنا حين يُفتح.</p></div>'
    n = int(cfg['max_chars'])
    topics = cfg['topics'] + [{'id': 'other', 'name': 'لا أعرف أين أضعه'}]
    done = ('<h3>هذه معاينة، فلم يُرسل سؤالك ولم يُحفظ</h3><p>بعد التفعيل يقرأ السائل هنا: «وصلني سؤالك. أقرأ الأسئلة بنفسي، وأختار منها ما يقع في اختصاصي ويتسع له الوقت.»</p>' if PREVIEW else
            '<h3>وصلني سؤالك</h3><p>أقرأ الأسئلة بنفسي، وأختار منها ما يقع في اختصاصي ويتسع له الوقت.</p>')
    return ('<div class="ask-closed" id="askPaused" hidden><p><b>استقبال الأسئلة متوقف مؤقتًا.</b></p><p>أجيب الآن عمّا وصلني، وسيعود النموذج حين أفرغ منه.</p></div>\n'
        '<form class="ask-form" id="askForm" novalidate' + (' data-inbox="' + b.esc(inbox(b)) + '"' if inbox(b) else '') + '>\n'
        '  <fieldset id="f-topic"><legend>ما مجال سؤالك؟</legend><div class="ask-pills">'
        + ''.join('<label><input type="radio" name="topic" id="topic-' + t['id'] + '" value="' + t['id'] + '"><span>' + b.esc(t['name']) + '</span></label>' for t in topics)
        + '</div><p class="ask-err" id="e-topic" hidden>اختر مجالًا، أو اختر «لا أعرف أين أضعه».</p></fieldset>\n'
        '  <div><label for="ask-q">سؤالك</label><p class="ask-hint" id="h-q">اكتب الموقف ثم ما تريد أن تفهمه. ولا تكتب اسمًا أو رقمًا أو مدرسة أو أي شيء يدل عليك أو على غيرك.</p>'
        '<textarea id="ask-q" rows="7" maxlength="' + str(n) + '" aria-describedby="h-q ask-count"></textarea>'
        '<p class="ask-count" id="ask-count" data-max="' + str(n) + '">' + b.ar(n) + ' حرف كحد أقصى</p>'
        '<p class="ask-warn" id="ask-pii" role="status" hidden>يبدو أن في سؤالك رقمًا أو بريدًا أو رابطًا. احذفه إن كان يدل على أحد.</p>'
        '<p class="ask-err" id="e-q" hidden>اكتب سؤالك بوضوح يكفي لفهمه.</p></div>\n'
        '  <div><label class="ask-check"><input type="checkbox" id="ask-reply" aria-controls="ask-mail-box"><span>أريد ردًا على بريدي</span></label>'
        '<div id="ask-mail-box" hidden><label for="ask-mail">بريدك الإلكتروني</label><input type="email" id="ask-mail" dir="ltr" autocomplete="email" aria-describedby="h-mail"><p class="ask-hint" id="h-mail">أستعمله للرد على هذا السؤال وحده.</p>'
        '<p class="ask-err" id="e-mail" hidden>اكتب بريدًا صحيحًا، أو ألغِ طلب الرد.</p></div></div>\n'
        '  <div><label class="ask-check"><input type="checkbox" id="ask-publish"><span>أوافق على نشر سؤالي مع جوابه، بعد تحريره وحذف ما يدل على أصحابه <small>(اختياري، ولا يؤثر رفضك في الرد)</small></span></label></div>\n'
        '  <p class="ask-warn" id="ask-noway" role="status" hidden>دون بريد ودون إذن بالنشر لن يصلك جواب، وسيُحسب موضوعه مع الموضوعات المتكررة التي أختار منها ما أكتب عنه.</p>\n'
        '  <div><label class="ask-check"><input type="checkbox" id="ask-privacy"><span>قرأت <a href="../privacy.html#ask-privacy-note">سياسة الخصوصية</a> وأوافق عليها</span></label><p class="ask-err" id="e-privacy" hidden>لا بد من الموافقة على سياسة الخصوصية لإرسال السؤال.</p></div>\n'
        '  <button class="btn btn-main" type="submit">أرسل السؤال</button>\n  <p class="ask-err" id="e-send" role="alert" hidden>تعذّر الإرسال، وسؤالك ما زال مكتوبًا هنا. تحقق من الاتصال ثم حاول مرة أخرى.</p>\n'
        '  <div class="sr-only" aria-hidden="true"><label>اترك هذا الحقل فارغًا<input type="text" id="ask-website" tabindex="-1" autocomplete="off"></label></div>\n'
        '</form>\n<div class="ask-done" id="askDone" tabindex="-1" hidden>' + done + '<button class="btn" type="button" id="askAgain">' + ('عودة إلى النموذج' if PREVIEW else 'اكتب سؤالًا آخر') + '</button></div>')

def answers_html(b, cfg, items):
    if not items:
        return '<p class="ask-empty">لم تُنشر أجوبة بعد. وإلى ذلك الحين تجد في <a href="../articles.html">المقالات</a> و<a href="../units/">الوحدات الإرشادية</a> ما قد يجيب عن سؤالك.</p>'
    name, used = {t['id']: t['name'] for t in cfg['topics']}, [t for t in cfg['topics'] if any(m['topic'] == t['id'] for m in items)]
    return ('<form class="ask-filter" role="search" aria-label="البحث في الأسئلة والأجوبة" hidden><label>ابحث في الأسئلة<input type="search" id="qa-q" autocomplete="off"></label>'
        '<label>المجال<select id="qa-topic"><option value="">كل المجالات</option>' + ''.join('<option value="' + t['id'] + '">' + b.esc(t['name']) + '</option>' for t in used) + '</select></label></form>\n'
        '<ul class="qa-list">' + ''.join('<li data-topic="' + m['topic'] + '" data-words="' + b.esc(' '.join((m['question'] + ' ' + m['answer'].replace('*', '')).split())) + '"><a href="' + m['slug'] + '.html"><small>' + b.esc(name[m['topic']])
            + '</small><b>' + b.esc(m['title']) + '</b><span class="go">اقرأ الجواب ←</span></a></li>' for m in items)
        + '</ul>\n<p class="ask-empty" id="qa-none" role="status" hidden>لا جواب يطابق بحثك. جرّب لفظًا آخر أو مجالًا آخر.</p>')

def consult_html(b, cfg):
    mine, plan, rows, left = cfg['consult'], sample(b).get('consult', {}), '', False
    for key, label in ROWS:
        text, tag = s(mine, key), ''
        if not text and PREVIEW:
            text, tag = s(plan, key) or 'لم يُحدَّد بعد.', '<span class="ask-tag">' + ('مقترح ينتظر اعتمادك' if s(plan, key) else 'تحدده أنت') + '</span>'
        if not text:
            left = True
            continue
        rows += '<div><dt>' + label + tag + '</dt><dd>' + lines(b, text) + '</dd></div>'
    return ('<div class="ask-who"><img src="../photo.jpg" alt="أنس بن عبدالرحمن الصامل" width="480" height="640" loading="lazy"><div><h3>أنس بن عبدالرحمن الصامل</h3>'
            '<p>متخصص في التوجيه والإرشاد النفسي، وباحث في أصول علم النفس.</p><a class="all-link" href="../about.html">المزيد عن أنس</a></div></div>\n'
            + ('<dl class="ask-rows">' + rows + '</dl>\n' if rows else '')
            + ('<p class="ask-left">المدة والتكلفة وطريقة الحجز وسياسة الإلغاء تُعلن هنا قبل فتح الحجز.</p>\n' if left else '')
            + '<p class="ask-book"><button class="btn" type="button" disabled>الحجز غير متاح الآن</button></p>')

def ld(data):
    return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', **data}, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n'

def crumbs(b, cfg, last=None):
    rows = [('الرئيسية', b.DOMAIN + '/'), (cfg['name'], b.DOMAIN + '/ask/')] + ([last] if last else [])
    return {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': n, 'item': u} for i, (n, u) in enumerate(rows, 1)]}

def related(b, m, index):
    known, out = {x['u']: x for x in index}, ''
    for r in m.get('related') or []:
        u = s(r or {}, 'url').lstrip('/')
        if u in known:   # لا يظهر رابط لمورد لم يُنشر
            out += '<li><a href="../' + b.esc(u) + '"><small>' + b.esc(b.catalog.get(u, known[u])['k']) + '</small><b>' + b.esc(known[u]['t']) + '</b>' + ('<span>' + b.esc(s(r, 'note')) + '</span>' if s(r, 'note') else '') + '</a></li>'
    return '<section class="qa-related" aria-labelledby="qa-rel"><h2 id="qa-rel">للتوسّع</h2><ul>' + out + '</ul></section>' if out else ''

def outputs(b, items, index):
    if not shown(b):
        return {}
    cfg, T, A = settings(b), os.path.join(b.ROOT, 'templates', 'ask'), os.path.join(b.ROOT, 'assets', 'ask')
    shell, name = b.read(os.path.join(T, 'shell.html')), {t['id']: t['name'] for t in cfg['topics']}
    notice = '<p class="wrap ask-preview">نسخة معاينة. الأسئلة والأجوبة فيها نصوص افتراضية، ولا يُرسل منها شيء.</p>\n' if PREVIEW else ''
    common = dict(b.chrome('ask', '../', exact=False), version=hashlib.sha256((b.read(os.path.join(A, 'ask.css')) + b.read(os.path.join(A, 'ask.js'))).encode()).hexdigest()[:8],
                  robots='noindex' if PREVIEW else 'max-image-preview:large', og_image=b.DOMAIN + '/assets/site/img/og.jpg')
    reply = s(cfg, 'reply_time')
    out = {'ask/index.html': fill(shell, dict(common, title=b.esc(cfg['name']), page_title=b.esc(cfg['name']) + ' · أنس بن عبدالرحمن الصامل', description=b.esc(cfg['description']), url=b.DOMAIN + '/ask/', og_type='website',
        extra_head=ld({'@graph': [crumbs(b, cfg)]}), main=notice + fill(b.read(os.path.join(T, 'index.html')), {'name': b.esc(cfg['name']), 'description': b.esc(cfg['description']), 'form': form_html(b, cfg),
            'reply_time': '<div><dt>متى يصل الرد؟</dt><dd>' + (b.esc(reply) if reply else 'لم تُحدَّد المدة بعد. <span class="ask-tag">تحددها أنت</span>') + '</dd></div>' if reply or PREVIEW else '',
            'answers': answers_html(b, cfg, items), 'consult': consult_html(b, cfg)}).rstrip()))}
    for m in items:
        url, desc = b.DOMAIN + '/' + page_of(m), s(m, 'seo_description') or ' '.join(m['question'].split())[:155]
        out[page_of(m)] = fill(shell, dict(common, title=b.esc(m['title']), page_title=b.esc(s(m, 'seo_title') or m['title'] + ' · أسئلة وأجوبة'), description=b.esc(desc), url=url, og_type='article',
            extra_head=ld({'@graph': [{'@type': 'FAQPage', 'inLanguage': 'ar', 'url': url, 'mainEntity': [{'@type': 'Question', 'name': m['title'], 'text': m['question'],
                'acceptedAnswer': {'@type': 'Answer', 'text': m['answer'].replace('**', ''), 'author': {'@type': 'Person', 'name': 'أنس بن عبدالرحمن الصامل', 'url': b.DOMAIN + '/'}}}]}, crumbs(b, cfg, (m['title'], url))]}),
            main=notice + fill(b.read(os.path.join(T, 'answer.html')), {'name': b.esc(cfg['name']), 'topic': b.esc(name[m['topic']]), 'title': b.esc(m['title']),
                'date': b.ar_date(s(m, 'published')), 'question': paras(b, m['question']), 'answer': paras(b, m['answer']),
                'source': 'سؤال من إعداد الموقع' if m['source'] == 'editorial' else 'سؤال ورد إلى الموقع، ونُشر بإذن صاحبه بعد تحريره',
                'related': related(b, m, index), 'cta': cta(b, '../', name[m['topic']])}).rstrip()))
    return out

def search_rows(b, items):
    cfg = settings(b)
    return [{'k': 'جواب', 't': m['title'], 'u': page_of(m), 'd': ' '.join(m['question'].split())[:140], 'x': ' '.join(m['answer'].replace('*', '').split())} for m in items] + (
        [{'k': 'قسم', 't': cfg['name'], 'u': 'ask/', 'd': cfg['description'], 'x': 'اطرح سؤالك أسئلة وأجوبة احجز استشارة'}] if shown(b) else [])

def stale(b, out):
    """صفحات أسئلة أُلغي نشرها، أو النافذة كلها إن أُخفيت."""
    return sorted(n for n in ('ask/' + os.path.basename(p) for p in glob.glob(os.path.join(b.ROOT, 'ask', '*.html'))) if n not in out)

def sitemap_urls(b, items):
    return [(b.DOMAIN + '/ask/', '')] + [(b.DOMAIN + '/' + page_of(m), s(m, 'published')) for m in items] if shown(b) and not PREVIEW else []

if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('اكتب مجلد المعاينة:  python3 ask_build.py مجلد')
    dest = os.path.abspath(sys.argv[1])
    import build
    if os.path.commonpath([dest, build.ROOT]) == build.ROOT or os.path.exists(dest):
        raise SystemExit('اختر مجلدًا جديدًا خارج مجلد الموقع، فملفات المعاينة لا تُكتب فيه')
    for name in subprocess.run(['git', 'ls-files', '-z', '-co', '--exclude-standard'], cwd=build.ROOT, capture_output=True, text=True, check=True).stdout.split('\0'):
        if name and not re.match(r'(admin|content|templates|_preview|stats-worker|ask-worker|\.github)/|[^/]+\.(py|md)$|\.gitignore$|CNAME$', name):
            os.makedirs(os.path.dirname(os.path.join(dest, name)), exist_ok=True)
            shutil.copy(os.path.join(build.ROOT, name), os.path.join(dest, name))
    for name, text in build.outputs().items():
        if not name.startswith('admin/'):
            os.makedirs(os.path.dirname(os.path.join(dest, name)), exist_ok=True)
            with open(os.path.join(dest, name), 'w', encoding='utf-8', newline='') as f:
                f.write(text.replace(home_build.ANALYTICS, ''))   # المعاينة لا تُحسب في إحصاء الزيارات
    print('المعاينة في: ' + dest)
