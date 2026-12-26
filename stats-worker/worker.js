// عدّاد حالات الأسبوع على Cloudflare Workers وقاعدة D1، وكلاهما يعمل ضمن الخطة المجانية.
// يحفظ أعدادًا مجمّعة فقط: لا عنوان IP ولا معرّف زائر ولا نص مكتوب.
const SITE = 'https://alsaml.com';
const EVENTS = { visit: /^$/, step: /^[234]$/, choice: /^[a-z0-9]{1,8}$/, complete: /^$/, field: /^$/, resource: /^[A-Za-z0-9\/._#:?=&%-]{1,120}$/ };

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '', path = new URL(request.url).pathname;
    const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'Authorization', 'Vary': 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (origin && origin !== SITE) return new Response(null, { status: 403 });

    if (path === '/hit' && request.method === 'POST') {
      if (origin !== SITE) return new Response(null, { status: 403 });
      let hit;
      try { const body = await request.text(); if (body.length > 400) throw 0; hit = JSON.parse(body); } catch { return new Response(null, { status: 400, headers: cors }); }
      const { c, e } = hit || {}, v = (hit && hit.v) || '';
      if (typeof c !== 'string' || !/^[a-z0-9-]{1,80}$/.test(c) || typeof v !== 'string' || !Object.hasOwn(EVENTS, e) || !EVENTS[e].test(v)) return new Response(null, { status: 400, headers: cors });
      await env.DB.prepare('INSERT INTO hits (c, e, v, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (c, e, v) DO UPDATE SET n = n + 1').bind(c, e, v).run();
      return new Response(null, { status: 204, headers: cors });
    }
    if (path === '/stats' && request.method === 'GET') {
      if (!env.STATS_KEY || request.headers.get('Authorization') !== 'Bearer ' + env.STATS_KEY) return new Response(null, { status: 401, headers: cors });
      const { results } = await env.DB.prepare('SELECT c, e, v, n FROM hits ORDER BY n DESC LIMIT 5000').all();
      return Response.json(results, { headers: { ...cors, 'Cache-Control': 'no-store' } });
    }
    return new Response(null, { status: 404, headers: cors });
  },
};
