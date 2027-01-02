// وحدة «الاحتياجات الزوجية». لا يُرسل شيء إلى الموقع، ولا تُحفظ إجابة إلا بزر «احفظ على هذا الجهاز».
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ar = v => String(v).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch {} } };
const view = $('#view');
const UNIT = 'units/marital-needs.html', AT = { quiz: 'understand', case: 'cases', map: 'explore', express: 'skill', listen: 'skill', practice: 'skill', talk: 'apply', follow: 'follow' };
const home = () => UNIT + '#st-' + AT[location.hash.slice(1)];
const S = { map: {}, talk: null, follow: {} };          // ما يُكتب يبقى في الصفحة وحدها حتى يُحفظ باختيار صاحبه

const SAFE = `<div class="mn-safe"><h3>قبل أن تبدأ مع شريك حياتك</h3><p>هذا الحوار لزوجين يشعر كل منهما بالأمان مع الآخر. إذا كنت تخشى الأذى أو العنف أو الإكراه، فلا تستعمله معه، ولست ملزمًا بأن تخبره بما كتبت. اطلب العون ممن تثق به أو من مختص. وعند الخطر العاجل اطلب المساعدة فورًا.</p></div>`;
const DEVICE = 'إذا كان غيرك يستعمل هذا الجهاز، فامسح ما كتبت بعد الانتهاء.';

const shell = (no, title, steps, at, body) => `<article class="wrap page cs" data-at="${at}">
<nav class="crumbs" aria-label="مسار التصفح"><a href="${home()}">الاحتياجات الزوجية</a><span class="sep" aria-hidden="true">›</span><span>${no}</span></nav>
<header class="cs-head"><h1 id="t" tabindex="-1">${title}</h1></header>
${steps ? `<ol class="cs-steps mn-steps" style="--n:${steps.length}">${steps.map((s, i) => `<li class="${i + 1 < at ? 'past' : ''}"${i + 1 === at ? ' aria-current="step"' : ''}>${s}</li>`).join('')}</ol>` : ''}
<section class="cs-stage">${body}</section></article>`;
const area = (id, label, hint, val, rows = 2) => `<label class="mn-f" for="${id}">${label}${hint ? `<small>${hint}</small>` : ''}<textarea id="${id}" rows="${rows}" maxlength="600">${esc(val)}</textarea></label>`;
const acts = (...b) => `<div class="cs-actions">${b.join('')}</div>`;
const btn = (act, label, main) => `<button type="button" class="btn${main ? ' btn-main' : ''}" data-a="${act}">${label}</button>`;
const link = (h, label, main) => `<a class="btn${main ? ' btn-main' : ''}" href="${h === 'home' ? home() : '#' + h}">${label}</a>`;
const card = rows => `<div class="mn-card"><dl>${rows.filter(r => r[1]).map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl></div>`;
const val = id => ($('#' + id)?.value || '').trim();
const fail = m => { const e = $('.mn-err'); if (e) { e.textContent = m; e.scrollIntoView({ block: 'center' }); } };
const say = m => { const e = $('.mn-status'); if (e) e.textContent = m; };
const draw = (html, on) => { view.innerHTML = html; view.onclick = e => { const b = e.target.closest('[data-a]'); if (b) on?.(b.dataset.a, b); }; view.onchange = null; };
const top = () => { const h = $('#t') || $('#view h1'); h?.focus({ preventScroll: true }); scrollTo(0, 0); };
/* ===== الخروج قبل الحفظ: تنبيه داخل الصفحة، ولا يُحفظ شيء إلا باختيار صاحبه ===== */
let sync = () => {};                                     // تنقل ما في الخانات إلى S، وتضبطها كل أداة
const MAP_TX = ['what', 'got', 'alt', 'why', 'around', 'need', 'w1', 'w2'], TALK_TX = ['step', 'date', 'say'];
const filled = (o, keys) => keys.some(k => o?.[k]);
const same = (a, b, keys) => keys.every(k => (a?.[k] || '') === (b?.[k] || ''));
const talkData = t => ({ step: t.step, date: t.date, say: t.solo ? t.say : '', solo: t.solo ? 1 : 0 });
function pending() {                                     // ما كُتب ولم يُحفظ. وما كتبه الطرفان في الحوار لا يُحفظ أبدًا
  const t = S.talk, out = [];
  if (filled(S.map, MAP_TX) && !same(S.map, store.get('mn:map'), MAP_TX)) out.push(['mn:map', S.map]);
  if (t && (t.at === 'end' || t.at === 'solo')) { if (filled(t, TALK_TX) && !same(talkData(t), store.get('mn:talk'), TALK_TX)) out.push(['mn:talk', talkData(t)]); }
  else if (t && (t.p.some(p => Object.values(p).some(Boolean)) || t.step)) out.push([null]);
  if (filled(S.follow, FOLLOW_TX) && !same(S.follow, store.get('mn:follow'), FOLLOW_TX)) out.push(['mn:follow', S.follow]);
  return out;
}
function leave(url) {
  sync();
  const p = pending(), can = p.filter(x => x[0]), lost = p.length > can.length;
  if (!p.length) { location.href = url; return; }
  $('.mn-leave')?.remove();
  const box = document.createElement('div');
  box.className = 'mn-safe mn-leave'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-labelledby', 'lv');
  box.innerHTML = `<h3 id="lv" tabindex="-1">لم تحفظ ما كتبت</h3><p>${can.length ? 'إذا خرجت الآن ضاع ما كتبته. ' + DEVICE : ''}${lost ? (can.length ? ' أما ما كُتب في الحوار فلا يُحفظ.' : 'ما كُتب في الحوار لا يُحفظ، وسيُمسح إذا خرجت.') : ''}</p>${acts(can.length ? '<button type="button" class="btn btn-main" data-l="save">احفظ على هذا الجهاز واخرج</button>' : '', '<button type="button" class="btn" data-l="go">اخرج دون حفظ</button>', '<button type="button" class="btn" data-l="stay">ابقَ هنا</button>')}<p class="mn-status" role="status"></p>`;
  const from = document.activeElement;
  box.addEventListener('click', e => {
    const l = e.target.closest('[data-l]')?.dataset.l;
    if (l === 'stay') { box.remove(); from?.focus?.(); }
    else if (l === 'go') location.href = url;
    else if (l === 'save') { if (can.map(x => store.set(x[0], x[1])).every(Boolean)) location.href = url; else $('.mn-status', box).textContent = 'تعذر الحفظ في هذا المتصفح. ابقَ هنا وانسخ ما كتبت.'; }
  });
  $('article', view).append(box);
  box.scrollIntoView({ block: 'center' }); $('#lv').focus({ preventScroll: true });
}
document.addEventListener('click', e => {                // كل رابط يخرج من هذه الصفحة، ومنه رابط العودة إلى الوحدة
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target === '_blank' || !/^https?:$/.test(a.protocol)) return;
  if (a.origin === location.origin && a.pathname === location.pathname && a.hash) return;
  sync();
  if (pending().length) { e.preventDefault(); leave(a.href); }
});
const keep = (key, data, text) => a => {                  // حفظ ونسخ ومسح وطباعة، لكل أداة
  if (a === 'save') { say(store.set(key, data()) ? 'حُفظ على هذا الجهاز وحده.' : 'تعذر الحفظ في هذا المتصفح. تستطيع نسخ ما كتبت.'); return true; }
  if (a === 'copy') { navigator.clipboard?.writeText(text()).then(() => say('نُسخ. ألصقه حيث تشاء.'), () => say('تعذر النسخ في هذا المتصفح.')); return true; }
  if (a === 'print') { print(); return true; }
};
const canPrint = window.self === window.top;            // لا تعمل الطباعة داخل إطار المعاينة
const keepBtns = () => btn('save', 'احفظ على هذا الجهاز') + btn('copy', 'انسخ') + (canPrint ? btn('print', 'اطبع') : '') + btn('wipe', 'امسح ما كتبت');

/* ===== الحالة ===== */
const CASES = {
  a: { name: 'مساء بعد العشاء',
    story: ['بعد العشاء جلست نورة مع زوجها فهد، وبدأت تحكي عن موقف حصل مع أختها. نظر فهد إلى هاتفه. أكملت كلامها، فنظر إليه مرة ثانية وكتب شيئًا. وفي المرة الثالثة سكتت.', 'قال فهد: «كمّلي، أسمعك».', 'قالت: «خلاص. أنت ما تهتم فيني». وقامت.'],
    first: ['فهد لا يعنيه كلامها.', 'نورة استعجلت في الحكم.', 'هناك أمر لا نعرفه بعد.'],
    sort: [['نظر إلى هاتفه ثلاث مرات وهي تتكلم', 1, 'حدث. يستطيع من حضر أن يتحقق منه.'], ['تجاهلها', 0, 'تفسير. يحكم على قصده.'], ['سكتت ثم قامت', 1, 'حدث.'], ['زعلت بلا سبب', 0, 'تفسير. لعل لها سببًا لم يعرفه.']],
    who: ['نورة', 'فهد'],
    side: ['ما جلسنا مع بعض من أيام. في بيت أهلي إذا تكلم أحد سكتنا وسمعناه. لما فتح جواله حسّيت إن كلامي ما له قيمة.', 'مديري ينتظر ردًا الليلة، وما قلت لها. كنت أسمع بعض كلامها وفاتني بعضه. ولما قامت حسّيت إنها ما تصبر عليّ دقيقة.'],
    ask: 'ما الذي قد تحتاج إليه نورة؟ وما الذي قد يحتاج إليه فهد؟',
    need: [['ما فهمه', 'كلامي لا يعنيه', 'لا تصبر عليّ'], ['ما يعنيه له الأمر', 'الإنصات علامة مكانة', 'سرعة الرد علامة مسؤولية'], ['ما قد يحتاج إليه', 'أن تجد انتباهه وقت الحديث', 'أن يُمهل حتى ينهي ما يشغله']],
    sum: 'لم يختلفا في ما حدث، بل في ما فهمه كل منهما منه. وما يحتاج إليه كل منهما لا يعارض ما يحتاج إليه الآخر.',
    opts: [['ليش دايم تطنشني؟', 0, 'سؤال في لفظه، اتهام في معناه. و«دايم» تنقل الخلاف من الليلة إلى الزواج كله.'], ['ما في شيء', 0, 'تغلق الحديث، وتترك التفسير كما هو.'], ['وأنا أحكي كنت تنظر للجوال، ففهمت إن كلامي ما يهمك. وش كان شاغلك؟', 1, 'تذكر ما حدث، وتنسب الفهم إلى قائلها، ثم تسأل.']],
    other: 'وماذا عن فهد؟ كان يستطيع أن يقول من البداية: «أعطيني خمس دقائق أرد على مديري، ثم أسمعك».' },
  b: { name: 'قبل يوم الاختبار',
    story: ['عاد خالد من العمل وجلس إلى زوجته هند، وقال: «اليوم صار لي موقف مع زميلي». كانت تكتب في هاتفها، فقالت دون أن ترفع رأسها: «إيه، وبعدين؟». بدأ يحكي، فكتبت مرة أخرى وضحكت.', 'قال: «أنتِ ما تهتمين فيني». ودخل الغرفة.'],
    first: ['هند لا يعنيها ما مرّ به.', 'خالد استعجل في الحكم.', 'هناك أمر لا نعرفه بعد.'],
    sort: [['كتبت في هاتفها وهو يتكلم', 1, 'حدث.'], ['ضحكت من كلامه', 0, 'تفسير. حدث أنها ضحكت، ولا نعرف ممّ.'], ['دخل الغرفة', 1, 'حدث.'], ['خالد حسّاس أكثر من اللازم', 0, 'تفسير. حكم على شخصه.']],
    who: ['خالد', 'هند'],
    side: ['مو من عادتي أحكي عن الشغل. اليوم احتجت أحد يسمعني. ولما ضحكت حسّيت إن موضوعي تافه.', 'بكرة اختبار ولدنا، وكنت أسأل أم زميله عن ورقة ناقصة، وضحكت من ردها. ما انتبهت إنه متضايق. وأنا من العصر واقفة على مذاكرته لحالي.'],
    ask: 'ما الذي قد يحتاج إليه خالد؟ وما الذي قد تحتاج إليه هند؟',
    need: [['ما فهمه', 'موضوعي تافه عندها', 'لا يرى ما أقوم به'], ['ما يعنيه له الأمر', 'أن أحكي عن ضيقي علامة ثقة', 'المشاركة علامة أننا فريق'], ['ما قد يحتاج إليه', 'أن تسمعه حين يشتد عليه اليوم', 'أن يشاركها متابعة الأولاد']],
    sum: 'هنا احتياجان مختلفان، ولا يُحلان في حديث واحد. يبدأان بواحد الليلة، ويعدان بالآخر في وقت يتفقان عليه.',
    opts: [['جوالك أهم مني؟', 0, 'يضعها أمام اتهام تدافع عن نفسها منه.'], ['خلاص، ما عاد أحكي لك', 0, 'تعاقب ولا تسأل.'], ['ضحكتِ وأنا أتكلم، ففهمت إن موضوعي ما يستاهل. وش كان عندك؟', 1, 'تذكر ما حدث، وما فهمه، ثم تسأل.']],
    other: 'وماذا عن هند؟ كانت تستطيع أن تقول: «أبي أسمعك. دقيقتين أخلّص موضوع الاختبار».' }
};
const CSTEP = ['الموقف', 'دورك', 'من الجهتين', 'الاحتياج', 'اسأل'];
function vCase() {
  let c = null, at = 1, st = {};
  const back = btn('back', 'رجوع');
  const go = () => {
    if (!c) return draw(shell('حالة', 'أنت لا تهتم بي', null, 1, `<div class="cs-text"><p>موقف واحد يراه كل من الزوجين من جهته. ما الذي حدث، وما الذي فهمه كل منهما؟</p></div><p class="mn-note">هذه حالة مؤلفة للتدريب، وليست قصة زوجين حقيقيين. اقرأ الموقف، وجرّب الجواب بنفسك، ثم انتقل. وما تكتبه لا يُحفظ ولا يُرسل.</p><h3>اختر موقفًا</h3>${acts(btn('a', CASES.a.name, 1), btn('b', CASES.b.name, 1))}`), a => { c = CASES[a]; at = 1; st = {}; go(); top(); });
    const B = {
      1: () => `<div class="cs-text">${c.story.map(p => `<p>${p}</p>`).join('')}</div>${acts(back, btn('next', 'انتقل إلى السؤال', 1))}`,
      2: () => `<form class="cs-form"><fieldset><legend>ما أول تفسير خطر لك؟</legend>${c.first.map((o, i) => `<label class="cs-opt"><input type="radio" name="f" value="${i}"${st.f === i ? ' checked' : ''}><span>${o}</span></label>`).join('')}</fieldset></form>${st.f != null ? `<p class="mn-ans">التفسير الأول طبيعي، وكلنا نفسّر. المهم أن تعرف أنه تفسير، فتسأل قبل أن تبني عليه.</p>` : ''}
<h3>ثم ميّز: أيّ هذه العبارات حدث، وأيّها تفسير؟</h3><ul class="mn-sort">${c.sort.map((r, i) => `<li><p class="q">${r[0]}</p><div class="mn-ch">${['تفسير', 'حدث'].map((l, v) => `<button type="button" data-a="s" data-i="${i}" data-v="${v}" aria-pressed="${st['s' + i] === v}">${l}</button>`).reverse().join('')}</div>${st['s' + i] != null ? `<p class="mn-ans">${st['s' + i] === r[1] ? 'صحيح. ' : 'انظر مرة أخرى: '}${r[2]}</p>` : ''}</li>`).join('')}</ul>${acts(back, btn('next', 'اسمع كل طرف', 1))}`,
      3: () => `<div class="mn-two">${c.who.map((w, i) => `<blockquote><b>${w}</b>«${c.side[i]}»</blockquote>`).join('')}</div>${area('ch', 'هل تغيّر تفسيرك الأول؟ وما الذي غيّره؟', 'الكتابة اختيارية.', st.ch)}${acts(back, btn('next', 'ما الذي قد يحتاجان إليه؟', 1))}`,
      4: () => `<div class="cs-text"><p>قبل أن تكشف الجواب:</p><p><strong>${c.ask}</strong></p></div>${st.show ? `<table class="mn-tb"><tr><th></th><th scope="col">${c.who[0]}</th><th scope="col">${c.who[1]}</th></tr>${c.need.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table><p class="mn-note">${c.sum}</p><h3>ولو كان السبب غير ذلك؟</h3><p>قد ينظر المرء إلى هاتفه عادةً لا ينتبه لها، أو هروبًا من موضوع يثقل عليه، أو لقلة اهتمامه فعلًا. السؤال لا يضمن جوابًا مريحًا، لكنه أصدق من التخمين.</p>${acts(back, btn('next', 'كيف تسأل؟', 1))}` : acts(back, btn('show', 'فكّرت، أظهر الجواب', 1))}`,
      5: () => `<form class="cs-form"><fieldset><legend>أيّ هذه العبارات يفتح الحديث؟</legend>${c.opts.map((o, i) => `<label class="cs-opt"><input type="radio" name="o" value="${i}"${st.o === i ? ' checked' : ''}><span>«${o[0]}»</span></label>`).join('')}</fieldset></form>${st.o != null ? `<p class="mn-ans">${c.opts[st.o][2]}</p>` : ''}${st.o != null && c.opts[st.o][1] ? `<p class="mn-note">${c.other}</p><figure class="cs-rule"><figcaption>خلاصة الحالة</figcaption><blockquote>صف ما حدث، وقل ما فهمته، ثم اسأل.</blockquote></figure><h3>سؤال تأخذه معك</h3><p>ما آخر موقف حكمت فيه على قصد شريكك، ولم تسأله؟</p><p class="mn-note">هذه الحالة عن سوء فهم معتاد بين زوجين آمنين. أما الإهانة والتهديد والأذى فليست سوء فهم، ولا يُطلب منك أن تبحث لها عن عذر.</p>${acts(back, btn('other', 'اقرأ الموقف الآخر'), btn('again', 'أعد التجربة'), link('home', 'ارجع إلى الوحدة', 1))}` : acts(back)}`
    };
    draw(shell('حالة', c.name, CSTEP, at, B[at]()), (a, b) => {
      st.ch = $('#ch') ? val('ch') : st.ch;
      if (a === 'next') at++; else if (a === 'back') { if (at === 1) c = null; else at--; }
      else if (a === 's') { st['s' + b.dataset.i] = +b.dataset.v; go(); $$(`[data-i="${b.dataset.i}"]`)[0].parentNode.querySelector('[aria-pressed=true]').focus(); return; }
      else if (a === 'show') { st.show = 1; go(); return; }
      else if (a === 'again') { at = 1; st = {}; }
      else if (a === 'other') { c = c === CASES.a ? CASES.b : CASES.a; at = 1; st = {}; }
      go(); top();
    });
    view.onchange = e => { if (e.target.type !== 'radio') return; const n = e.target.name; st[n] = +e.target.value; go(); $(`[name=${n}]:checked`)?.focus({ preventScroll: true }); };
  };
  go();
}

/* ===== خريطة احتياجاتي ===== */
const DOM = [['إظهار المودة', 'أن أجد الود في كلمة أو فعل'], ['الإنصات والحديث', 'أن أجد من ينتبه لي حين أتكلم'], ['التقدير', 'أن يكون جهدي مرئيًا'], ['الصحبة', 'أن نستمتع بوقت معًا'], ['الثقة والاطمئنان', 'أن أطمئن إلى حالنا، دون تفتيش'], ['المشاركة في البيت والأبناء', 'ألا أحمل المسؤولية وحدي'], ['القرب الخاص', 'أن نجد القرب برضانا معًا'], ['المساحة والاختيار', 'أن يكون لي وقت أو قرار يخصني'], ['شيء آخر', 'أسمّيه بنفسي']];
const mapText = m => `خريطة احتياجاتي\nالموقف: ${m.what}\nما فهمته: ${m.got}${m.alt ? `\nتفسير آخر: ${m.alt}` : ''}${m.why ? `\nلماذا يهمني: ${m.why}` : ''}${m.around ? `\nما كان حولنا: ${m.around}` : ''}\nقد أحتاج إلى: ${m.need}${m.w1 || m.w2 ? `\nويمكن أن يُستجاب لذلك بـ: ${[m.w1, m.w2].filter(Boolean).join('، أو ')}` : ''}`;
function vMap() {
  let at = 1; const m = S.map, old = store.get('mn:map');
  sync = () => MAP_TX.forEach(k => { if ($('#' + k)) m[k] = val(k); });
  const go = () => {
    const B = {
      1: () => `<p class="mn-note">هذه الخريطة لك وحدك، وما تكتبه يبقى على جهازك. ${DEVICE}</p>${old && !m.what ? acts(btn('load', 'افتح خريطتي المحفوظة'), btn('drop', 'امسح المحفوظة')) : ''}
${area('what', 'ماذا حدث؟', 'كما يراه شخص حضر. مثال: كنت أحكي، فنظر إلى هاتفه ثلاث مرات.', m.what)}${area('got', 'ماذا فهمت منه؟', 'مثال: كلامي لا يعنيه، ولم أسأله بعد.', m.got)}<details class="cs-rest"${m.alt || m.why || m.around ? ' open' : ''}><summary>أسئلة للتوسع (اختيارية)</summary>${area('alt', 'هل للموقف تفسير آخر؟', '', m.alt, 1)}${area('why', 'لماذا يهمني هذا الأمر؟', '', m.why, 1)}${area('around', 'ما الذي كان يجري حولنا؟', '', m.around, 1)}</details><p class="mn-err" role="alert"></p>${acts(btn('next', 'التالي: احتياجي', 1))}`,
      2: () => `${area('need', 'لو سار الموقف كما تتمنى، فماذا كنت ستجد؟', 'اكتبه بعبارتك، أو اختر مما يأتي. واختر واحدًا تبدأ به.', m.need)}
<fieldset class="mn-pick"><legend class="sr-only">مجالات تعينك على التذكر</legend>${DOM.map((d, i) => `<label class="cs-opt"><input type="radio" name="d" value="${i}"${m.d === i ? ' checked' : ''}><span><b>${d[0]}</b>${d[1]}</span></label>`).join('')}</fieldset>
<p class="mn-note" id="near"${m.d === 6 ? '' : ' hidden'}>لا يبرر هذا الاحتياج ضغطًا ولا إكراهًا. وإن كان فيه ألم أو خوف أو خلاف متكرر، فالمختص أنسب من هذا التمرين.</p><p class="mn-note">إذا كتبت فعلًا محددًا، مثل «أن نتعشى خارج البيت»، فاسأل نفسك: لو لم يتيسر ذلك، فما الذي سأظل أفتقده؟</p><p class="mn-err" role="alert"></p>${acts(btn('back', 'رجوع'), btn('next', 'التالي: خريطتي', 1))}`,
      3: () => `${card([['في هذا الموقف', m.what], ['فهمت', m.got], ['وقد يكون له تفسير آخر', m.alt], ['ويهمني لأن', m.why], ['وكان حولنا', m.around], ['وقد أحتاج إلى', m.need]])}
${area('w1', 'كيف يمكن أن يُستجاب له؟', 'طريقة تطلبها من شريكك. مثال: أن نجلس ربع ساعة بلا هاتف.', m.w1, 1)}${area('w2', 'وطريقة أخرى', 'معه أو وحدك. مثال: أن أختار للحديث وقتًا لا ينتظر فيه عملًا.', m.w2, 1)}
<p class="mn-note">هذا وصف لما تشعر به اليوم، وليس حكمًا على زواجك.</p>${acts(btn('back', 'رجوع وتعديل'), btn('learn', 'أتعلم كيف أطلبه', 1), btn('done', 'أكتفي بهذا الآن'))}${acts(keepBtns())}<p class="mn-status" role="status"></p>`
    };
    draw(shell('أداة', 'خريطة احتياجاتي', ['الموقف', 'احتياجي', 'خريطتي'], at, B[at]()), a => {
      sync();
      if (keep('mn:map', () => m, () => mapText(m))(a)) return;
      if (a === 'next') { if (at === 1 && (!m.what || !m.got)) return fail('اكتب ما حدث وما فهمته منه، ولو بجملة قصيرة.'); if (at === 2 && !m.need) return fail('اكتب احتياجًا واحدًا، أو اختر مجالًا.'); at++; }
      else if (a === 'back') at--;
      else if (a === 'load') { Object.assign(m, old); at = 3; }
      else if (a === 'drop') { store.del('mn:map'); return vMap(); }
      else if (a === 'wipe') { S.map = {}; store.del('mn:map'); vMap(); top(); return; }
      else if (a === 'learn') { location.hash = 'express'; return; }
      else if (a === 'done') return leave(home());
      go(); top();
    });
    view.onchange = e => { if (e.target.name === 'd') { m.d = +e.target.value; $('#near').hidden = m.d !== 6; const t = $('#need'), v = t.value.trim(); const own = m.d === DOM.length - 1; if (!v || DOM.some(d => d[1] === v)) t.value = own ? '' : DOM[m.d][1]; if (own) t.focus(); } };
  };
  go();
}

/* ===== بطاقتا المهارة ===== */
const SK = {
  express: ['التعبير عن الاحتياج', 'كيف تقول ما تحتاج إليه دون أن تتهم؟', 'أن تقول ما تحتاج إليه بطلب محدد، دون أن تتهم شريكك.',
    [['صف ما حدث', 'لما كنت أحكي وأنت على الجوال…'], ['قل شعورك', 'تضايقت'], ['سمّ احتياجك', 'أحتاج انتباهك وقت ما أتكلم'], ['اطلب فعلًا محددًا', 'نجلس ربع ساعة بعد العشاء بدون جوال؟']],
    'ولا تلزم الخطوات كلها في كل مرة. قد تكفي جملة: «ودّي نجلس شوي بعد العشاء، يناسبك؟». ومن ثقل عليه الكلام فليكتبها.',
    '«أشعر أنك تتجاهلني» تفسير وليس شعورًا. وإذا كان الرفض يجرّ عقوبة، فهذا أمر وليس طلبًا.',
    'هل يستطيع شريكك أن يجيب عن طلبك بنعم أو لا أو بديل؟',
    'الصيغة مكيّفة من «التواصل اللاعنفي» لمارشال روزنبرغ. ولوصف ما حدث راجع بطاقة <a href="skills/describe-behavior.html">وصف السلوك</a>.', ['listen', 'البطاقة التالية: الاستماع']],
  listen: ['الاستماع والتحقق من الفهم', 'كيف تعرف ما يقصده شريكك؟', 'أن تعرف ما يريده شريكك كما يقصده هو.',
    [['اسمع حتى ينتهي', 'وأجّل دفاعك عن نفسك.'], ['لخّص بجملة', 'يعني يضايقك إني ما أسمعك للآخر'], ['اسأل', 'فهمتك صح؟'], ['قل ما تقدر عليه', 'أقدر بعد العشاء، أما أول ما أرجع فصعب عليّ']],
    'واقبل تصحيح شريكك إذا قال إنك لم تفهمه.', 'فهم كلام شريكك لا يعني موافقته. ولا تلخّص بسخرية أو بتكرار آلي.', 'هل قال شريكك: «نعم، هذا قصدي»؟', '', ['practice', 'جرّب التدريب']]
};
function vSkill(k) {
  const [t, sub, what, how, extra, warn, test, src, nx] = SK[k];
  draw(`<article class="wrap page sk"><nav class="crumbs" aria-label="مسار التصفح"><a href="${home()}">الاحتياجات الزوجية</a><span class="sep" aria-hidden="true">›</span><span>بطاقة مهارة</span></nav>
<header class="sk-head"><h1 id="t" tabindex="-1">${t}</h1><p class="sk-sub">${sub}</p></header>
<section class="sk-sec sk-what"><h2>ما المهارة؟</h2><p>${what}</p></section>
<section class="sk-sec"><h2>كيف تطبّقها؟</h2><ul class="sk-examples">${how.map((h, i) => `<li><h3>${ar(i + 1)}. ${h[0]}</h3><p>${k === 'listen' && !i ? h[1] : `«${h[1]}»`}</p></li>`).join('')}</ul><p style="margin-top:16px">${extra}</p></section>
<section class="sk-sec"><h2>انتبه</h2><p>${warn}</p></section>
<figure class="sk-rule"><figcaption>اختبار سريع</figcaption><blockquote>${test}</blockquote></figure>${src ? `<p class="mn-note">${src}</p>` : ''}
${acts(link('home', 'ارجع إلى الوحدة'), link(nx[0], nx[1], 1))}</article>`);
}

/* ===== التدريب ===== */
const PR = [['أنت ما تهتم فيني', 'أحتاج وقت نتكلم فيه بدون انشغال. نجلس بعد العشاء؟', 'من حكم على القصد إلى طلب.'], ['ما تقدّرين تعبي', 'إذا رتّبت شيء في البيت، يفرحني تقولين لي إنك لاحظتيه', 'من تعميم إلى فعل محدد.'], ['ما تفهميني', 'اسمعيني لين أخلّص، وبعدها قولي لي وش فهمتِ', 'من شكوى إلى طريقة.'], ['أهلك أهم مني', 'ودّي يكون لنا يوم في الأسبوع لحالنا، أي يوم يناسبك؟', 'من مقارنة إلى احتياج.'], ['خلّوني في حالي', 'أحتاج نص ساعة أرتاح، وبعدها أجلس معكم', 'من انسحاب إلى طلب وقت.']];
const LS = [['وأنا طول اليوم تعبانة', 0, 'صحيح ربما، لكنه يرد قبل أن يفهم.'], ['يعني تحتاج وقت ترتاح قبل ما نتكلم، صح؟', 1, 'يلخّص ويسأل.'], ['خلاص ما أطلب شيء', 0, 'ينسحب، ويبقى الأمر معلقًا.']];
function vPractice() {
  let i = 0, shown = 0, mine = '', pick = null;
  const go = () => {
    if (i < PR.length) return draw(shell('تدريب', 'قلها بطريقة أخرى', null, 1, `<p>العبارة ${ar(i + 1)} من ${ar(PR.length + 1)}</p><div class="cs-text"><p class="mn-say">«${PR[i][0]}»</p></div>${area('mine', 'كيف تقولها أنت؟', 'لا يُحفظ ما تكتبه. ويمكنك أن تقولها في نفسك.', mine)}${shown ? `<div class="cs-yours"><span class="cs-tag">صياغة ممكنة</span><p class="cs-said">${PR[i][1]}</p><p>${PR[i][2]}</p></div><p class="mn-note">هذه صياغة من صياغات، وقد تكون عبارتك أنسب لكما. </p>` : ''}${acts(i ? btn('back', 'السابقة') : '', shown ? btn('next', 'التالية', 1) : btn('show', 'أظهر صياغة ممكنة', 1))}`), act);
    draw(shell('تدريب', 'قلها بطريقة أخرى', null, 1, `<p>${ar(PR.length + 1)} من ${ar(PR.length + 1)}: اسمع ثم لخّص</p><form class="cs-form"><fieldset><legend>يقول شريكك: «من أول ما أدخل البيت تبدأ الطلبات». أيّ ردّ يتحقق من الفهم؟</legend>${LS.map((o, n) => `<label class="cs-opt"><input type="radio" name="l" value="${n}"${pick === n ? ' checked' : ''}><span>«${o[0]}»</span></label>`).join('')}</fieldset></form>${pick != null ? `<p class="mn-ans">${LS[pick][2]}</p>` : ''}${acts(btn('back', 'السابقة'), pick != null && LS[pick][1] ? link('talk', 'انتقل إلى الحوار', 1) : '', link('home', 'ارجع إلى الوحدة'))}`), act);
    view.onchange = e => { if (e.target.name === 'l') { pick = +e.target.value; go(); $('[name=l]:checked').focus({ preventScroll: true }); } };
  };
  const act = a => { mine = $('#mine') ? val('mine') : ''; if (a === 'show') { shown = 1; go(); return; } i += a === 'next' ? 1 : -1; shown = 0; mine = ''; go(); top(); };
  go();
}

/* ===== خريطة الحوار الزوجي ===== */
const P = ['الزوجة', 'الزوج'], FT = [['what', 'الموقف', 'ماذا حدث؟ كما يراه شخص حضر.'], ['got', 'ما فهمته', 'ماذا فهمت منه؟'], ['need', 'احتياجي', 'ما الذي قد تحتاج إليه؟'], ['ask', 'طلبي', 'فعل محدد. مثال: ربع ساعة بلا هاتف بعد العشاء. أما الحق الثابت، كالنفقة، فليس طلبًا يُرفض، وموضع الخلاف فيه جهة مختصة.']];
const ALT = 'بديل يناسبني';
const OPT = [['feel', 'الشعور'], ['why', 'لماذا يهمني الأمر؟'], ['around', 'الظروف حولنا']], ALL = [...FT, ...OPT];
const EX = `<details class="cs-rest"><summary>اقرأ مثالًا مكتملًا</summary><table class="mn-tb"><tr><th></th><th scope="col">نورة</th><th scope="col">فهد</th></tr>${[['الموقف', 'كنت أحكي، فنظر إلى هاتفه ثلاث مرات', 'رددت على مديري، فسكتت وقامت'], ['ما فهمته', 'كلامي لا يعنيه', 'لا تصبر عليّ'], ['احتياجي', 'أن أجد انتباهه وقت الحديث', 'أن أُمهل حتى أنهي ما يشغلني'], ['طلبي', 'ربع ساعة بلا هاتف بعد العشاء', 'خمس دقائق إذا جاءتني رسالة عمل'], ['ما فهمته من الآخر', 'كان مشغولًا بمديره، ولم يقصد تجاهلي', 'يؤلمها أن تكلمني وأنا منشغل']].map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table><p class="mn-note"><b>الاتفاق:</b> ربع ساعة بعد العشاء، ثلاث ليالٍ في الأسبوع. وإن وصلت رسالة عمل قال فهد: «خمس دقائق»، ثم عاد. <b>المراجعة:</b> الجمعة القادمة.</p></details>`;
const talkText = t => `${t.solo ? 'خطوتي' : 'خريطة الحوار الزوجي'}${t.solo && t.say ? '\nطلبي: ' + t.say : ''}${t.step ? '\nالخطوة: ' + t.step : ''}${t.date ? '\nموعد المراجعة: ' + t.date : ''}`;
function vTalk() {
  const t = S.talk ||= { at: 'gate', first: 0, p: [{}, {}] };
  const writer = () => t.at === 'p2' ? 1 - t.first : t.first;
  sync = () => {
    if (/^p[12]$/.test(t.at)) ALL.forEach(x => { if ($('#' + x[0])) t.p[writer()][x[0]] = val(x[0]); });
    ['h0', 'h1', 'step', 'date', 'say', 'r0', 'r1', 'alt0', 'alt1'].forEach(k => { if ($('#' + k)) t[k] = val(k); });
    ['k0', 'k1'].forEach(k => { if ($('#' + k)) t[k] = $('#' + k).checked; });
  };
  const go = () => {
    const mine = S.map.need ? S.map : store.get('mn:map'), bring = FT.slice(0, 3).filter(f => mine?.[f[0]]);
    const who = writer(), L = ['وحدك', 'معًا', 'الاتفاق'];
    const one = () => { const d = t.p[who]; return `<h2><small>${who ? 'الزوج وحده الآن' : 'الزوجة وحدها الآن'}</small>اكتب ما يخصك</h2>${t.at === 'p1' && bring.length ? `<p class="mn-note">${S.map.need ? 'كتبت خريطة احتياجاتك قبل قليل. اختر ما تنقله منها.' : 'على هذا الجهاز خريطة احتياجات محفوظة. إن كانت لك، فاختر ما تنقله منها.'}</p><div class="mn-ch">${bring.map(f => `<button type="button" data-a="bring" data-k="${f[0]}">انقل: ${f[1]}</button>`).join('')}</div>` : ''}${FT.map(f => area(f[0], f[1], f[2], d[f[0]])).join('')}<details class="cs-rest"${OPT.some(f => d[f[0]]) ? ' open' : ''}><summary>أضف الشعور أو الظروف (اختياري)</summary>${OPT.map(f => area(f[0], f[1], '', d[f[0]], 1)).join('')}</details>${t.at === 'p1' ? `<p class="mn-note">عند تسليم الجهاز يُخفى ما كتبته هنا، وتُمسح خريطتك الأولى من هذه الصفحة.${store.get('mn:map') ? ' أما خريطتك المحفوظة فيستطيع من يستعمل الجهاز أن يفتحها. ' + `<button type="button" class="btn" data-a="dropMap">امسح خريطتي المحفوظة</button>` : ''}</p>` : ''}<p class="mn-err" role="alert"></p>`; };
    const B = {
      gate: [0, () => `${SAFE}<label class="mn-tick"><input type="checkbox" id="g1"><span>قرأت التنبيه وحدي، وأشعر بالأمان مع شريكي، وكلانا يرغب في الحوار.</span></label>
<label class="mn-f" for="fst">من يكتب أولًا؟<select id="fst"><option value="0">الزوجة</option><option value="1"${t.first ? ' selected' : ''}>الزوج</option></select></label><p class="mn-err" role="alert"></p>${acts(btn('start', 'ابدآ الحوار', 1), btn('solo', 'أختار خطوة وحدي'))}${EX}`],
      p1: [1, () => one() + acts(btn('toGate', 'رجوع'), btn('hand', 'أخفِ ما كتبت وسلّم الجهاز', 1))],
      pass: [1, () => `<div class="cs-text"><p>ما كتبه الطرف الأول مخفي الآن. سلّم الجهاز إلى ${P[1 - t.first]}.</p></div>${acts(btn('ask2', 'استلمت الجهاز', 1))}`],
      ask2: [1, () => `<h2><small>${who ? 'الزوجة وحدها الآن' : 'الزوج وحده الآن'}</small>هل يناسبك هذا الحوار الآن؟</h2><div class="cs-text"><p>لك أن تؤجله دون أن تذكر سببًا. وإذا كنت تخشى الأذى أو العنف أو الإكراه، فلا تكمله، واطلب العون ممن تثق به أو من مختص.</p></div>${acts(btn('p2', 'نعم، أكتب ما يخصني', 1), btn('later', 'نؤجله إلى وقت آخر'))}`],
      later: [0, () => `<div class="cs-text"><p>أُجّل الحوار، ومُسح ما كُتب فيه. اختارا له وقتًا آخر إن رغبتما.</p></div>${acts(link('home', 'ارجع إلى الوحدة', 1))}`],
      p2: [1, () => one() + acts(btn('later', 'نؤجله إلى وقت آخر'), btn('meet', 'انتهيت', 1))],
      meet: [2, () => `<p class="mn-note">${t.open ? '' : 'بالضغط على «نقرأ معًا» يظهر ما كتبه كل منكما للآخر. '}توقفا إذا شعر أحدكما بالخوف أو طلب التوقف، أو ظهر تهديد أو إهانة، أو استُعمل ما كُتب حجة على صاحبه. ولا يلزم من طلب التوقف أن يبرره.</p>${t.open ? [t.first, 1 - t.first].map(i => `<h3>${i ? 'يتكلم الزوج، وتسمع الزوجة' : 'تتكلم الزوجة، ويسمع الزوج'}</h3>${card(ALL.map(f => [f[1], t.p[i][f[0]]]))}${area('h' + i, i ? 'لخّصي ما فهمته منه بجملة' : 'لخّص ما فهمته منها بجملة', '', t['h' + i])}<label class="mn-tick"><input type="checkbox" id="k${i}"${t['k' + i] ? ' checked' : ''}><span>${i ? 'سؤال للزوج: هل فهمتك كما تقصد؟ نعم.' : 'سؤال للزوجة: هل فهمك كما تقصد؟ نعم.'}</span></label>`).join('') + `<p class="mn-err" role="alert"></p>${acts(btn('later', 'نؤجله إلى وقت آخر'), btn('deal', 'ننتقل إلى الاتفاق', 1))}` : acts(btn('later', 'نؤجله إلى وقت آخر'), btn('open', 'نقرأ معًا', 1))}`],
      deal: [3, () => `${[0, 1].map(i => `<label class="mn-f" for="r${i}">${i ? 'جواب الزوجة عن طلب الزوج' : 'جواب الزوج عن طلب الزوجة'}<small>«${esc(t.p[i].ask)}»</small><select id="r${i}"><option value="">اختر جوابك</option>${['نعم', ALT, 'لا الآن'].map(o => `<option${t['r' + i] === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label><div id="ab${i}"${t['r' + i] === ALT ? '' : ' hidden'}>${area('alt' + i, 'ما البديل الذي يناسبك؟', '', t['alt' + i], 1)}</div>`).join('')}
<p class="mn-note">«لا الآن» جواب مقبول. وقد تتفقان على خطوة أصغر، أو على وقت آخر للحديث.</p>${area('step', 'خطوة واحدة نتفق عليها', 'مثال: نجلس ربع ساعة بعد العشاء، ثلاث ليالٍ في الأسبوع.', t.step)}<label class="mn-f" for="date">متى نراجعها؟<input id="date" type="text" value="${esc(t.date)}" placeholder="مثال: الجمعة القادمة" maxlength="80"></label><p class="mn-err" role="alert"></p>${acts(btn('meetB', 'رجوع'), btn('end', 'هذا اتفاقنا', 1), btn('solo', 'لم نتفق، أختار خطوة وحدي'))}`],
      end: [3, () => `<h2>${t.solo ? 'خطوتك' : 'اتفاقكما'}</h2>${card([['طلبي', t.solo && t.say], [t.solo ? 'الخطوة التي أقوم بها وحدي' : 'الخطوة', t.step], ['موعد المراجعة', t.date]])}<p class="mn-note">${t.solo ? 'احفظها أو انسخها لتراجعها في موعدها. ' + DEVICE : 'ما كتبه كل منكما في الحوار لا يُحفظ. الذي يُحفظ أو يُنسخ هو الخطوة وموعدها.'}</p>${acts(link('follow', 'نموذج المتابعة'), link('home', 'ارجع إلى الوحدة', 1))}${acts(keepBtns())}<p class="mn-status" role="status"></p>`],
      solo: [0, () => `<p class="mn-note">هذه الخطوة لك وحدك. وإذا كنت تخشى شريكك، فلا يلزمك أن تطلب منه شيئًا، وقد تكون خطوتك أن تتحدث مع من تثق به أو مع مختص.</p>${area('say', 'كيف سأقول طلبي؟', 'مثال: «ودّي نجلس شوي بعد العشاء، يناسبك؟». واتركها فارغة إن كانت خطوتك لا تحتاج إلى طلب.', t.say)}${area('step', 'ما الخطوة التي أقوم بها وحدي؟', 'مثال: أختار وقتًا هادئًا وأقول طلبي. أو: أسأل شريكي عمّا كان يشغله قبل أن أحكم على قصده.', t.step)}<label class="mn-f" for="date">متى أراجعها؟<input id="date" type="text" value="${esc(t.date)}" placeholder="مثال: الجمعة القادمة" maxlength="80"></label><p class="mn-err" role="alert"></p>${acts(btn('toGate', 'رجوع'), btn('endSolo', 'هذه خطوتي', 1))}`]
    };
    const [n, f] = B[t.at];
    draw(shell('أداة', 'خريطة الحوار الزوجي', n && !(t.at === 'end' && t.solo) ? L : null, n || 1, f()), (a, b) => {
      sync();
      if (keep('mn:talk', () => talkData(t), () => talkText(t))(a)) return;
      const need = () => t.p[who].need && t.p[who].ask;
      if (a === 'start') { if (!$('#g1').checked) return fail('إذا لم يتيسر الأمان أو الرغبة، فاختر خطوة وحدك.'); t.first = +val('fst'); t.at = 'p1'; }
      else if (a === 'bring') { t.p[who][b.dataset.k] = mine[b.dataset.k]; go(); return; }
      else if (a === 'dropMap') { store.del('mn:map'); go(); return; }
      else if (a === 'hand') { if (!need()) return fail('اكتب احتياجك وطلبك على الأقل.'); S.map = {}; t.at = 'pass'; }
      else if (a === 'ask2') t.at = 'ask2';
      else if (a === 'p2') t.at = 'p2';
      else if (a === 'meet') { if (!need()) return fail('اكتب احتياجك وطلبك على الأقل.'); t.at = 'meet'; }
      else if (a === 'open') t.open = 1;
      else if (a === 'later') { S.talk = null; S.map = {}; t.at = 'later'; t.p = [{}, {}]; t.h0 = t.h1 = ''; t.open = 0; }
      else if (a === 'deal') { if (!t.k0 || !t.k1) return fail('لم يقرّ كل منكما بعد بأن الآخر فهمه. أعيدا الشرح بهدوء، أو أجّلا الحديث.'); t.at = 'deal'; }
      else if (a === 'meetB') t.at = 'meet';
      else if (a === 'solo') { t.solo = 1; t.step = t.date = t.say = ''; t.at = 'solo'; }
      else if (a === 'toGate') { t.solo = 0; t.at = 'gate'; }
      else if (a === 'end' || a === 'endSolo') { if (a === 'end' && (!t.r0 || !t.r1)) return fail('ليختر كل منكما جوابه عن طلب الآخر.'); if (!t.step || !t.date) return fail(a === 'end' ? 'اكتبا الخطوة وموعد مراجعتها.' : 'اكتب خطوتك وموعد مراجعتها.'); t.solo = a === 'endSolo'; t.at = 'end'; }
      else if (a === 'wipe') { S.talk = null; store.del('mn:talk'); vTalk(); top(); return; }
      go(); top();
    });
    view.onchange = e => { const i = e.target.id.match(/^r([01])$/)?.[1]; if (i) $('#ab' + i).hidden = e.target.value !== ALT; };
  };
  go();
}

/* ===== نموذج المتابعة ===== */
const FQ = [['did', 'ما الخطوة التي اتفقنا عليها، وماذا نفّذنا منها؟'], ['und', 'هل شعر كل منا بأن الآخر فهمه؟'], ['less', 'هل خفّ ما كنا نفتقده؟'], ['hard', 'ما الذي صعّب علينا التنفيذ؟']];
const FS = [['sdid', 'ماذا فعلت من خطوتك؟'], ['ssee', 'ماذا لاحظت بعدها؟'], ['shard', 'ما الذي صعّب عليك؟']];   // من عمل وحده
const FOLLOW_TX = [...FQ, ...FS].map(q => q[0]).concat('dec', 'next');
function vFollow() {
  const f = S.follow, t = S.talk, s = (t?.at === 'end' && t) || store.get('mn:talk'), old = store.get('mn:follow');
  const solo = f.solo ?? !!s?.solo, Q = solo ? FS : FQ, D = solo ? ['أستمر', 'أعدّل الخطوة', 'أبحث عن طريقة أخرى'] : ['نستمر', 'نعدّل الخطوة', 'نبحث عن طريقة أخرى'];
  const txt = () => `${solo ? 'متابعة خطوتي' : 'متابعة الاتفاق'}\n` + Q.map(q => `${q[1]}\n${f[q[0]] || ''}`).join('\n') + `\n${solo ? 'قراري' : 'قرارنا'}: ${f.dec || ''}\nالموعد القادم: ${f.next || ''}`;
  sync = () => { [...FQ, ...FS].forEach(q => { if ($('#' + q[0])) f[q[0]] = val(q[0]); }); if ($('#next')) f.next = val('next'); };
  draw(shell('نموذج', solo ? 'متابعة خطوتي' : 'متابعة الاتفاق', null, 1, `<div class="mn-ch mn-noprint" role="group" aria-label="ما الذي تراجعه؟">${['اتفاقنا معًا', 'خطوة قمت بها وحدي'].map((l, i) => `<button type="button" data-a="mode" data-v="${i}" aria-pressed="${+solo === i}">${l}</button>`).join('')}</div>
<p class="mn-note">${solo ? 'هذا النموذج لتتعلم من تجربتك، وليس لتحاسب نفسك أو شريكك. وإذا كنت تخشى شريكك، فاطلب العون ممن تثق به أو من مختص. ' + DEVICE : 'هذا النموذج لتتعلما من التجربة، وليس لمحاسبة أحدكما أو مراقبته. ولا تستعمله إذا كنت تخشى شريكك.'}</p>${s?.step && !!s.solo === solo ? card([['طلبي', solo && s.say], ['الخطوة', s.step], ['موعد المراجعة', s.date]]) : ''}${old && !filled(f, FOLLOW_TX) ? acts(btn('load', 'افتح المتابعة المحفوظة')) : ''}
${Q.map(q => area(q[0], q[1], '', f[q[0]])).join('')}<h3>${solo ? 'قراري' : 'قرارنا'}</h3><div class="mn-ch">${D.map(d => `<button type="button" data-a="dec" data-v="${d}" aria-pressed="${f.dec === d}">${d}</button>`).join('')}</div><label class="mn-f" for="next">الموعد القادم<input id="next" type="text" value="${esc(f.next)}" maxlength="80"></label>
<p class="mn-note">${solo ? 'قد تقوم بخطوتك ولا يتغير شيء الآن، ولا يعني ذلك أنك أخطأت. ما لاحظته يفيدك في الخطوة التالية.' : 'قد تفهمان بعضكما ولا تنفّذان، وقد تنفّذان ويبقى شيء ناقص. كل ذلك معلومة تفيدكما في الخطوة التالية.'}</p>${acts(keepBtns())}<p class="mn-status" role="status"></p>${acts(link('home', 'ارجع إلى الوحدة', 1))}`), (a, b) => {
    sync();
    if (keep('mn:follow', () => ({ ...f, solo }), txt)(a)) return;
    if (a === 'dec') { f.dec = b.dataset.v; $$('[data-a=dec]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (a === 'mode') { if (+solo === +b.dataset.v) return; f.solo = !!+b.dataset.v; f.dec = ''; vFollow(); $('[data-a=mode][aria-pressed=true]').focus(); }
    else if (a === 'load') { Object.assign(f, old, { solo: !!old.solo }); vFollow(); }
    else if (a === 'wipe') { S.follow = {}; store.del('mn:follow'); vFollow(); top(); }
  });
}

/* ===== تحقق من فهمك ===== */
const QZ = [['أحتاج أن نتعشى خارج البيت كل خميس', 1, 'أقرب إلى وسيلة. وقد يكون وراءها احتياج إلى الصحبة أو الراحة.'], ['أن أشعر بأن تعبي مرئي', 0, 'احتياج. ويمكن أن يُستجاب له بكلمة أو بمشاركة أو بغيرهما.'], ['هل تتولى عشاء الأولاد يوم الاثنين؟', 2, 'طلب. فهو فعل محدد، ويمكن أن يُجاب عنه بنعم أو لا أو بديل.']];
function vQuiz() {
  const st = {};
  const go = () => draw(shell('تدريب', 'تحقق من فهمك', null, 1, `<p>ما أقرب وصف لكل عبارة؟</p><ul class="mn-sort">${QZ.map((r, i) => `<li><p class="q">«${r[0]}»</p><div class="mn-ch">${['احتياج', 'وسيلة', 'طلب'].map((l, v) => `<button type="button" data-a="q" data-i="${i}" data-v="${v}" aria-pressed="${st[i] === v}">${l}</button>`).join('')}</div>${st[i] != null ? `<p class="mn-ans">${st[i] === r[1] ? 'صحيح. ' : 'انظر مرة أخرى: '}${r[2]}</p>` : ''}</li>`).join('')}</ul>${Object.keys(st).length === QZ.length ? '<p class="mn-note">اختر واحدة منها، واشرح لنفسك لماذا صنّفتها كذلك.</p>' : ''}${acts(link('home', 'ارجع إلى الوحدة', 1))}`), (a, b) => { st[b.dataset.i] = +b.dataset.v; go(); $(`[data-i="${b.dataset.i}"][aria-pressed=true]`).focus({ preventScroll: true }); });
  go();
}

const V = { quiz: vQuiz, case: vCase, map: vMap, express: () => vSkill('express'), listen: () => vSkill('listen'), practice: vPractice, talk: vTalk, follow: vFollow };
function route() {
  const h = location.hash.slice(1);
  if (!Object.hasOwn(V, h)) { if (h !== 'main') location.replace(UNIT); return; }
  const first = !view.firstChild;
  sync(); sync = () => {};                                // ما كُتب في الأداة السابقة يبقى في الصفحة
  V[h]();
  document.title = $('h1', view).textContent + ' · أنس بن عبدالرحمن الصامل';
  if (!first) { scrollTo(0, 0); $('h1', view).focus({ preventScroll: true }); }
}
view.addEventListener('input', () => { const e = $('.mn-err'); if (e) e.textContent = ''; });
addEventListener('hashchange', route); route();
}
