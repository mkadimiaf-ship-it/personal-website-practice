// صندوق أسئلة «اطرح سؤالك» على Cloudflare Workers وقاعدة D1. يستقبل السؤال من الموقع، ويعرضه لصاحب الموقع وحده.
// لا يسجّل عنوان IP ولا أي معرّف للزائر. ويحذف السؤال نهائيًا بعد ٩٠ يومًا من الرد، أو من وصوله إن لم يُرد عليه.
const SITE = 'https://alsaml.com';
const DAYS = 90, MAX = 2000, DAILY = 40;   // DAILY: أقصى ما يُستقبل في اليوم، حدًّا للرسائل المزعجة
const STATES = ['new', 'review', 'answered', 'archived'];

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS questions (id TEXT PRIMARY KEY, created INTEGER NOT NULL, topic TEXT NOT NULL, question TEXT NOT NULL, email TEXT, publish INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'new', answered INTEGER)",
  'CREATE TABLE IF NOT EXISTS topics (month TEXT NOT NULL, topic TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (month, topic))',
  'CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
];
let ready = false;
async function setup(env) {
  if (!ready) { await env.DB.batch(SCHEMA.map((q) => env.DB.prepare(q))); ready = true; }
}
async function purge(env) {
  await env.DB.prepare('DELETE FROM questions WHERE COALESCE(answered, created) < ?1').bind(Date.now() - DAYS * 864e5).run();
}
const isOpen = async (env) => (await env.DB.prepare("SELECT v FROM settings WHERE k = 'open'").first('v')) !== 'no';

const keyOf = (env) => (env.ASK_KEY || '').normalize('NFC').trim();
async function allowed(request, env) {
  const key = keyOf(env);
  let sent = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  try { sent = decodeURIComponent(sent).normalize('NFC').trim(); } catch { return false; }
  if (key.length < 20) return false;   // مفتاح قصير يسهل تخمينه
  const hash = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(key), hash(sent)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

async function receive(request, env, cors) {
  const text = await request.text();
  if (text.length > 12000) return json({ error: 'size' }, 413, cors);
  let x;
  try { x = JSON.parse(text); } catch { return json({ error: 'bad' }, 400, cors); }
  if (!x || typeof x !== 'object') return json({ error: 'bad' }, 400, cors);
  if (x.website) return json({ ok: true }, 200, cors);   // حقل مخفي لا يملؤه إلا برنامج آلي
  const question = typeof x.question === 'string' ? x.question.trim() : '', email = typeof x.email === 'string' ? x.email.trim() : '';
  if (typeof x.topic !== 'string' || !/^[a-z]{2,20}$/.test(x.topic) || question.length < 15 || question.length > MAX || x.privacy !== true
    || (email && (email.length > 200 || !/^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]+$/.test(email)))) return json({ error: 'bad' }, 400, cors);
  if (!(await isOpen(env))) return json({ error: 'closed' }, 503, cors);
  const now = Date.now(), today = await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE created > ?1').bind(now - 864e5).first('n');
  if (today >= DAILY) return json({ error: 'closed' }, 503, cors);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO questions (id, created, topic, question, email, publish) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(crypto.randomUUID(), now, x.topic, question, email || null, x.publish === true ? 1 : 0),
    env.DB.prepare('INSERT INTO topics (month, topic, n) VALUES (?1, ?2, 1) ON CONFLICT (month, topic) DO UPDATE SET n = n + 1').bind(new Date(now + 108e5).toISOString().slice(0, 7), x.topic),
  ]);
  return json({ ok: true }, 200, cors);
}

async function manage(request, env, path) {
  if (!(await allowed(request, env))) return json({ error: keyOf(env).length < 20 ? 'short' : 'key' }, 401);
  await purge(env);
  if (path === '/api/list' && request.method === 'GET') {
    const [q, t, open] = await Promise.all([
      env.DB.prepare('SELECT * FROM questions ORDER BY created DESC LIMIT 2000').all(),
      env.DB.prepare('SELECT month, topic, n FROM topics ORDER BY month DESC, n DESC LIMIT 200').all(), isOpen(env)]);
    return json({ questions: q.results, topics: t.results, open, days: DAYS });
  }
  const x = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
  if (path === '/api/state' && typeof x.id === 'string' && STATES.includes(x.state)) {
    // يُحسب الحذف من أول مرة عُلّم فيها السؤال «أُجيب»
    await env.DB.prepare("UPDATE questions SET state = ?2, answered = CASE WHEN ?2 = 'answered' THEN COALESCE(answered, ?3) WHEN ?2 IN ('new', 'review') THEN NULL ELSE answered END WHERE id = ?1").bind(x.id, x.state, Date.now()).run();
    return json({ ok: true });
  }
  if (path === '/api/topic' && typeof x.id === 'string' && /^[a-z]{2,20}$/.test(x.topic || '')) {
    await env.DB.prepare('UPDATE questions SET topic = ?2 WHERE id = ?1').bind(x.id, x.topic).run();
    return json({ ok: true });
  }
  if (path === '/api/delete' && typeof x.id === 'string') {
    await env.DB.prepare('DELETE FROM questions WHERE id = ?1').bind(x.id).run();
    return json({ ok: true });
  }
  if (path === '/api/open' && typeof x.open === 'boolean') {
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('open', ?1) ON CONFLICT (k) DO UPDATE SET v = ?1").bind(x.open ? 'yes' : 'no').run();
    return json({ ok: true });
  }
  return json({ error: 'bad' }, 400);
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname, origin = request.headers.get('Origin') || '';
    const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', Vary: 'Origin' };
    try {
      if (path === '/' && request.method === 'GET') {
        const nonce = crypto.randomUUID();
        return new Response(PAGE.replaceAll('NONCE', nonce), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
          'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` } });
      }
      if (path === '/ask' || path === '/status') {
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
        if (origin !== SITE) return new Response(null, { status: 403 });
        await setup(env);
        if (path === '/status' && request.method === 'GET') return json({ open: await isOpen(env) }, 200, cors);
        if (path === '/ask' && request.method === 'POST') return await receive(request, env, cors);
      }
      if (path.startsWith('/api/')) { await setup(env); return await manage(request, env, path); }
    } catch (e) {
      console.error(e && e.message);   // رسالة الخطأ وحدها، دون نص السؤال
      return json({ error: 'server' }, 500, cors);
    }
    return new Response(null, { status: 404 });
  },
  async scheduled(event, env) { await setup(env); await purge(env); },
};

const PAGE = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>صندوق الأسئلة</title>
<style nonce="NONCE">
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:#fff;color:#172E2D;font:17px/1.8 'IBM Plex Sans Arabic','Noto Sans Arabic',Tahoma,sans-serif}
main{max-width:860px;margin:auto;padding:24px 16px 80px}h1{font-size:28px;color:#063C39;margin:0 0 8px}h2{font-size:20px;color:#063C39;margin:40px 0 8px}
button,input,select{min-height:46px;padding:0 16px;border:1.5px solid #075550;background:#fff;color:#075550;font-family:inherit;font-size:16px;font-weight:500}
button{cursor:pointer}button:hover{background:#E6EDE8}button.main,button[aria-pressed=true]{background:#075550;color:#fff}button.del{border-color:#8C1D18;color:#8C1D18}
:focus-visible{outline:2px solid #29786E;outline-offset:3px}
label{display:block;font-weight:500}#login{display:grid;gap:12px;max-width:420px;margin-top:20px}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.bar{padding:14px 18px;background:#F8F6F0;justify-content:space-between;margin:16px 0}
article{margin-top:18px;padding:20px;border:1px solid #BFD5CF}article p{margin:10px 0;white-space:pre-wrap;overflow-wrap:anywhere}
.meta{display:flex;flex-wrap:wrap;gap:2px 18px;font-size:15px}.yes{color:#075550;font-weight:600}.mail{direction:ltr;unicode-bidi:isolate;font-weight:600;user-select:all}
.msg{color:#8C1D18;font-weight:500}table{border-collapse:collapse;width:100%}td,th{text-align:start;padding:8px 0;border-bottom:1px solid #D5E0DB}
</style></head><body><main>
<h1>صندوق الأسئلة</h1>
<form id="login"><label for="key">مفتاح الدخول</label><input id="key" type="password" autocomplete="current-password"><button class="main">ادخل</button></form>
<p class="msg" id="msg" role="alert"></p>
<div id="app" hidden>
<div class="row bar"><span id="openText"></span><button id="toggle"></button></div>
<div class="row" id="tabs"></div><div id="list"></div>
<h2>الموضوعات المتكررة</h2><p>أعداد مجمّعة تبقى بعد حذف الأسئلة.</p><table id="topics"></table>
<p class="row"><button id="out">خروج</button></p></div></main>
<script nonce="NONCE">
(function(){
var $=function(i){return document.getElementById(i)},data,tab='new',key='';
var S={'new':'جديد',review:'قيد المراجعة',answered:'أُجيب',archived:'مؤرشف'};
var T={self:'فهم النفس والسلوك',habits:'العادات اليومية',marital:'الحياة الزوجية',children:'الأبناء في البيت والمدرسة',site:'مقالات الموقع ومفاهيمه',other:'غير مصنّف'};
try{key=sessionStorage.getItem('k')||''}catch(e){}
function el(t,x,c){var e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e}
function day(n){return new Date(n).toLocaleString('ar-SA-u-ca-gregory',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Riyadh'})}
function api(p,b){return fetch('/api/'+p,{method:b?'POST':'GET',headers:{Authorization:'Bearer '+encodeURIComponent(key)},body:b?JSON.stringify(b):undefined}).then(function(r){if(r.status===401)return r.json().then(function(x){throw new Error(x.error)});if(!r.ok)throw new Error('server');return r.json()})}
function fail(e){var k=e.message==='key'||e.message==='short';if(k){key='';try{sessionStorage.removeItem('k')}catch(_){}$('app').hidden=true;$('login').hidden=false}$('msg').textContent=e.message==='short'?'المفتاح المحفوظ في Cloudflare أقصر من ٢٠ حرفًا، فاستبدله بأطول منه.':k?'المفتاح غير صحيح. انتبه إلى لغة لوحة المفاتيح.':'تعذّر الاتصال. لم يُحفظ آخر تغيير.'}
function load(){return api('list').then(function(d){data=d;$('msg').textContent='';$('login').hidden=true;$('app').hidden=false;try{sessionStorage.setItem('k',key)}catch(e){}draw()}).catch(fail)}
function act(p,b){return api(p,b).then(load).catch(fail)}
function draw(){
$('openText').textContent=data.open?'استقبال الأسئلة مفتوح.':'استقبال الأسئلة متوقف، ويرى الزائر ذلك في الصفحة.';$('toggle').textContent=data.open?'أوقف الاستقبال مؤقتًا':'افتح الاستقبال';
$('tabs').replaceChildren.apply($('tabs'),Object.keys(S).map(function(s){var b=el('button',S[s]+' ('+data.questions.filter(function(q){return q.state===s}).length+')');b.setAttribute('aria-pressed',s===tab);b.onclick=function(){tab=s;draw()};return b}));
var rows=data.questions.filter(function(q){return q.state===tab});
$('list').replaceChildren.apply($('list'),rows.length?rows.map(card):[el('p','لا أسئلة هنا.')]);
$('topics').replaceChildren.apply($('topics'),data.topics.map(function(t){var r=el('tr');r.append(el('td',t.month),el('td',T[t.topic]||t.topic),el('td',t.n));return r}));
}
function card(q){
var a=el('article'),m=el('div',null,'meta'),r=el('div',null,'row'),s=el('select');
m.append(el('span',day(q.created)),el('span',q.publish?'أذن بالنشر بعد التحرير':'لم يأذن بالنشر',q.publish?'yes':''),el('span','يُحذف: '+day((q.answered||q.created)+data.days*864e5)));
a.append(m,el('p',q.question));
if(q.email){var p=el('p','الرد على: ');p.append(el('span',q.email,'mail'));a.append(p)}else a.append(el('p','لم يطلب ردًا.'));
s.setAttribute('aria-label','المجال');Object.keys(T).forEach(function(k){var o=el('option',T[k]);o.value=k;o.selected=k===q.topic;s.append(o)});s.onchange=function(){act('topic',{id:q.id,topic:s.value})};r.append(s);
Object.keys(S).forEach(function(k){if(k===q.state)return;var b=el('button',S[k]);b.onclick=function(){act('state',{id:q.id,state:k})};r.append(b)});
var d=el('button','احذف','del');d.onclick=function(){if(d.dataset.sure)return act('delete',{id:q.id});d.dataset.sure=1;d.textContent='اضغط مرة أخرى للحذف النهائي';setTimeout(function(){delete d.dataset.sure;d.textContent='احذف'},4000)};r.append(d);a.append(r);return a}
$('login').addEventListener('submit',function(e){e.preventDefault();key=$('key').value.trim();$('key').value='';load()});
$('toggle').onclick=function(){act('open',{open:!data.open})};
$('out').onclick=function(){try{sessionStorage.removeItem('k')}catch(e){}location.reload()};
if(key)load();
})();
</script></body></html>`;
