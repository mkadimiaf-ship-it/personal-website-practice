"""خلاصة RSS: يولّد feed.xml من أحدث المقالات والبصائر وحالات الأسبوع المنشورة. يستدعيه build.py، ولا يُشغَّل وحده."""
import re
from datetime import datetime
from email.utils import format_datetime
import cases_build
import insights_build

LIMIT = 30
TITLE = 'أنس بن عبدالرحمن الصامل'
LINK = '<link rel="alternate" type="application/rss+xml" title="' + TITLE + '" href="/feed.xml">\n'   # في رأس كل صفحة، وبه تعرف تطبيقات القراءة الخلاصة

def moment(text):
    try:
        t = datetime.fromisoformat((text or '').strip().replace('Z', '+00:00'))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=cases_build.RIYADH)

def xml(t):
    t = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', t)   # محارف لا تقبلها XML
    return t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def feed(b, arts, insights, cases):
    """ملخص كل مادة ورابطها. ومن الحالة وصفها وحده، دون خياراتها ولا قراءتها. والمادة بلا تاريخ لا تدخل."""
    rows = [(moment(m.get('published')), 'مقالة', m['title'], b.DOMAIN + '/' + m['slug'] + '.html', m['excerpt']) for m in arts]
    rows += [(moment(m.get('published')), 'بصائر في النفس', m['title'], insights_build.url_of(b, m), insights_build.excerpt(insights_build.plain(m['text']), 280)) for m in insights]
    rows += [(cases_build.when(m), 'حالة الأسبوع', m['title'], cases_build.url_of(b, m), cases_build.s(m, 'summary')) for m in cases_build.visible(cases)]
    rows = sorted((r for r in rows if r[0]), key=lambda r: (r[0], r[3]), reverse=True)[:LIMIT]
    items = ''.join('  <item>\n    <title>' + xml(t) + '</title>\n    <link>' + xml(u) + '</link>\n    <guid isPermaLink="true">' + xml(u) + '</guid>\n    <category>' + k + '</category>\n'
                    '    <pubDate>' + format_datetime(d) + '</pubDate>\n    <description>' + xml(' '.join(x.split())) + '</description>\n  </item>\n' for d, k, t, u, x in rows)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n  <title>' + TITLE + '</title>\n  <link>' + b.DOMAIN + '/</link>\n'
            '  <description>جديد المقالات والبصائر وحالات الأسبوع</description>\n  <language>ar</language>\n  <atom:link href="' + b.DOMAIN + '/feed.xml" rel="self" type="application/rss+xml"/>\n'
            + ('  <lastBuildDate>' + format_datetime(rows[0][0]) + '</lastBuildDate>\n' if rows else '') + items + '</channel>\n</rss>\n')
