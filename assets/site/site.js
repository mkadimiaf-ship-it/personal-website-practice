// القائمة ونسخ البريد والبحث. كل جزء يعمل وحده إن غاب عنصره من الصفحة.
(function(){
  var $=function(id){return document.getElementById(id);};
  // روابط قديمة إلى أقسام كانت في الرئيسية: تُحوَّل إلى صفحاتها
  var id=location.hash.slice(1),moved={'latest-resources':'resources.html','interactive-tools':'tools.html','about':'about.html','latest-articles':'articles.html'};
  if($('searchDialog')){
    if(/^res-(cases|forms|skills|guides)$/.test(id))return location.replace('resources.html#'+id);
    if(moved.hasOwnProperty(id))return location.replace(moved[id]);
  }

  var drawer=$('drawer'),openBtn=$('menuOpen'),closeBtn=$('menuClose');
  if(drawer){
    var setMenu=function(open){drawer.hidden=!open;openBtn.setAttribute('aria-expanded',open);document.body.style.overflow=open?'hidden':'';};
    openBtn.addEventListener('click',function(){setMenu(true);closeBtn.focus();});
    closeBtn.addEventListener('click',function(){setMenu(false);openBtn.focus();});
    drawer.addEventListener('click',function(e){if(e.target.closest('nav a'))setMenu(false);});
    drawer.addEventListener('keydown',function(e){
      if(e.key==='Escape'){setMenu(false);openBtn.focus();}
      if(e.key!=='Tab')return;
      var f=drawer.querySelectorAll('a,button'),first=f[0],last=f[f.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });
    window.addEventListener('resize',function(){if(innerWidth>1219&&!drawer.hidden)setMenu(false);});
  }

  // «عن الموقع»: تُغلق بالضغط خارجها أو بمفتاح Esc
  var more=document.querySelector('.more');
  if(more){
    document.addEventListener('click',function(e){if(more.open&&(!more.contains(e.target)||e.target.closest('a')))more.open=false;});
    more.addEventListener('keydown',function(e){if(e.key==='Escape'){more.open=false;more.querySelector('summary').focus();}});
  }

  function copy(text){
    function fallback(){
      return new Promise(function(ok,no){
        var t=document.createElement('textarea'),done=false;t.value=text;t.style.cssText='position:fixed;opacity:0';
        document.body.appendChild(t);t.select();try{done=document.execCommand('copy');}catch(e){}t.remove();done?ok():no();
      });
    }
    return navigator.clipboard&&isSecureContext?navigator.clipboard.writeText(text).catch(fallback):fallback();
  }
  var btn=$('copyMail');
  if(btn)btn.addEventListener('click',function(){
    copy(btn.dataset.mail).then(function(){btn.textContent='نُسخ ✓';$('copyStatus').textContent='نُسخ البريد';setTimeout(function(){btn.textContent='نسخ البريد';},2000);},function(){$('copyStatus').textContent='تعذّر النسخ';});
  });

  // نسخ رابط الصفحة
  document.querySelectorAll('[data-copy-link]').forEach(function(b){
    var label=b.textContent,url=(document.querySelector('link[rel=canonical]')||location).href;
    b.addEventListener('click',function(){copy(url).then(function(){b.textContent='نُسخ الرابط ✓';},function(){b.textContent='تعذّر النسخ';}).then(function(){setTimeout(function(){b.textContent=label;},2000);});});
  });

  // طباعة المقالة، ومن نافذة الطباعة نفسها تُحفظ PDF
  document.querySelectorAll('[data-print-page]').forEach(function(b){b.addEventListener('click',function(){window.print();});});

  // القادم من وحدة إرشادية يجد في المورد رابط العودة إلى محطته. تكتبه assets/units/units.js على جهاز الزائر وحده
  try{
    var from=JSON.parse(localStorage.getItem('unit:back')),top=document.getElementById('main');
    if(from&&top&&from.p===location.pathname&&Date.now()-from.at<432e5&&/^\/units\/[a-z0-9-]+(\.html)?(#[\w-]+)?$/.test(from.u)){
      var strip=document.createElement('nav'),back=document.createElement('a'),arrow=document.createElement('span');
      strip.className='unit-back';strip.setAttribute('aria-label','العودة إلى الوحدة');
      back.className='wrap';back.href=from.u;arrow.textContent='→';arrow.setAttribute('aria-hidden','true');
      back.append(arrow,'العودة إلى الوحدة الإرشادية: '+from.t);strip.append(back);top.prepend(strip);
    }
  }catch(e){}

  // البحث المعرفي: يشمل المقالات بنصوصها والبصائر والأدوات والموارد والأقسام
  var form=$('searchForm');
  if(!form)return;
  var input=$('q'),box=$('results'),index=null,loading=null,on=-1;
  // توحيد الكتابة: بلا تشكيل، والهمزات والألف المقصورة والتاء المربوطة بصورة واحدة
  function norm(s){
    return s.toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي');
  }
  function load(){
    return loading||(loading=fetch(form.dataset.index).then(function(r){if(!r.ok)throw r;return r.json();}).then(function(d){
      index=d.map(function(i){return {i:i,t:norm(i.t),d:norm(i.d),x:norm(i.x)};});
    }).catch(function(e){loading=null;throw e;}));
  }
  function esc(s){return s.replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function terms(q){return norm(q).split(/[\s،؛:.؟?!«»"()]+/).filter(Boolean).map(function(w){return w.length>4&&w.slice(0,2)==='ال'?w.slice(2):w;});}
  function mark(s,ws){   // يُظلَّل اللفظ كما كُتب، مع تجاهل التشكيل
    return s.split(/(\s+)/).map(function(p){var n=norm(p);return p.trim()&&ws.some(function(w){return w.length>1&&n.indexOf(w)>-1;})?'<mark>'+esc(p)+'</mark>':esc(p);}).join('');
  }
  function snippet(r,ws){   // إن كان اللفظ في المتن فقط، يُعرض موضعه
    if(ws.some(function(w){return r.t.indexOf(w)>-1||r.d.indexOf(w)>-1;}))return r.i.d;
    var parts=r.i.x.split(/\s+/);
    for(var k=0;k<parts.length;k++)if(norm(parts[k]).indexOf(ws[0])>-1)return '…'+parts.slice(Math.max(0,k-7),k+12).join(' ')+'…';
    return r.i.d;
  }
  function find(q){
    var ws=terms(q);
    return {ws:ws,list:index.map(function(r){
      var s=0;
      for(var k=0;k<ws.length;k++){
        var h=(r.t.indexOf(ws[k])>-1?10:0)+(r.d.indexOf(ws[k])>-1?4:0)+(r.x.indexOf(ws[k])>-1?1:0);
        if(!h)return null;
        s+=h;
      }
      return {r:r,s:s};
    }).filter(Boolean).sort(function(a,b){return b.s-a.s;}).slice(0,12)};
  }
  function show(open){box.hidden=!open;input.setAttribute('aria-expanded',open);if(!open){on=-1;input.removeAttribute('aria-activedescendant');}}
  function render(){
    var q=input.value.trim();
    if(!terms(q).length){show(false);return Promise.resolve();}
    return load().then(function(){
      if(input.value.trim()!==q)return;
      var f=find(q);on=-1;input.removeAttribute('aria-activedescendant');
      box.innerHTML=f.list.length?f.list.map(function(m,k){var i=m.r.i;
        return '<a role="option" id="r'+k+'" tabindex="-1" href="'+esc(i.u)+'"><small>'+esc(i.k)+'</small><b>'+mark(i.t,f.ws)+'</b><span>'+mark(snippet(m.r,f.ws),f.ws)+'</span></a>';}).join('')
        :'<p>لا نتائج لـ«'+esc(q)+'». جرّب لفظًا آخر'+(document.querySelector('.nav a[href="articles.html"]')?'، أو تصفّح <a style="display:inline;padding:0" href="articles.html">المقالات</a>':'')+'.</p>';
      $('searchStatus').textContent=f.list.length?'عدد النتائج: '+f.list.length:'لا نتائج';
      show(true);
    },function(){box.innerHTML='<p>تعذّر تحميل البحث. تحقّق من الاتصال ثم أعد المحاولة.</p>';show(true);});
  }
  function pick(n){
    var a=box.querySelectorAll('[role=option]');if(!a.length)return;
    on=(n+a.length)%a.length;
    a.forEach(function(x,k){x.classList.toggle('on',k===on);x.setAttribute('aria-selected',k===on);});
    a[on].scrollIntoView({block:'nearest'});input.setAttribute('aria-activedescendant','r'+on);
  }
  input.addEventListener('focus',function(){load().catch(function(){});if(input.value)render();});
  input.addEventListener('input',render);
  input.addEventListener('keydown',function(e){
    if(e.key==='ArrowDown'&&!box.hidden){e.preventDefault();pick(on+1);}
    else if(e.key==='ArrowUp'&&!box.hidden){e.preventDefault();pick(on<0?-1:on-1);}
    else if(e.key==='Escape'){e.preventDefault();closeSearch();}
  });
  form.addEventListener('submit',function(e){
    e.preventDefault();var at=on;
    render().then(function(){var a=box.querySelectorAll('[role=option]');if(at>-1&&a[at])a[at].click();});
  });

  // نافذة البحث: تُفتح من أيقونة الشريط العلوي، وتُغلق بزر الإغلاق أو بالضغط خارج المربع أو بمفتاح Esc
  var dialog=$('searchDialog'),opener=$('searchOpen'),pressedOut=false;
  function openSearch(){if(!dialog.open)dialog.showModal();input.focus();input.select();}
  function closeSearch(){if(dialog.open)dialog.close();}
  function outside(e){return !e.target.closest('.search');}
  dialog.addEventListener('close',function(){show(false);});
  dialog.addEventListener('pointerdown',function(e){pressedOut=outside(e);});   // تحديد النص بالسحب إلى خارج المربع لا يغلقه
  dialog.addEventListener('click',function(e){if(pressedOut&&outside(e))closeSearch();});
  $('searchClose').addEventListener('click',closeSearch);
  box.addEventListener('click',function(e){if(e.target.closest('a'))closeSearch();});
  opener.setAttribute('role','button');opener.setAttribute('aria-haspopup','dialog');
  opener.addEventListener('click',function(e){e.preventDefault();openSearch();});
  opener.addEventListener('keydown',function(e){if(e.key===' '){e.preventDefault();openSearch();}});
  if(location.hash==='#q'){history.replaceState(null,'',location.pathname+location.search);openSearch();}   // القادم من أيقونة البحث في صفحة أخرى
})();
