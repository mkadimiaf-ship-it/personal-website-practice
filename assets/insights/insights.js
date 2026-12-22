// القائمة ونسخ البريد: منقولة من قالب المقالة
(function(){
  var drawer=document.getElementById('drawer'),
      openBtn=document.getElementById('menuOpen'),
      closeBtn=document.getElementById('menuClose');
  function openMenu(){drawer.hidden=false;openBtn.setAttribute('aria-expanded','true');document.body.style.overflow='hidden';closeBtn.focus();}
  function closeMenu(){drawer.hidden=true;openBtn.setAttribute('aria-expanded','false');document.body.style.overflow='';}
  openBtn.addEventListener('click',openMenu);
  closeBtn.addEventListener('click',function(){closeMenu();openBtn.focus();});
  drawer.addEventListener('click',function(e){if(e.target.closest('nav a'))closeMenu();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!drawer.hidden){closeMenu();openBtn.focus();}});
  window.addEventListener('resize',function(){if(window.innerWidth>760&&!drawer.hidden)closeMenu();});

  var btn=document.getElementById('copyMail'),status=document.getElementById('copyStatus');
  btn.addEventListener('click',function(){
    var mail=btn.getAttribute('data-mail');
    function done(){btn.textContent='نُسخ ✓';status.textContent='نُسخ البريد';setTimeout(function(){btn.textContent='نسخ البريد';},2000);}
    if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(mail).then(done,fallback);}else{fallback();}
    function fallback(){var t=document.createElement('textarea');t.value=mail;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{document.execCommand('copy');done();}catch(e){}document.body.removeChild(t);}
  });
})();

// المشاركة
(function(){
  function copy(url){
    if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(url);
    return new Promise(function(ok,no){
      var t=document.createElement('textarea');t.value=url;t.style.position='fixed';t.style.opacity='0';
      document.body.appendChild(t);t.select();
      var done=false;try{done=document.execCommand('copy');}catch(e){}
      t.remove();done?ok():no();
    });
  }
  function copyWith(btn){
    var label=btn.textContent;
    copy(btn.dataset.url).then(function(){btn.textContent='نُسخ الرابط ✓';},function(){btn.textContent='تعذّر النسخ';})
      .then(function(){setTimeout(function(){btn.textContent=label;},2000);});
  }
  document.querySelectorAll('[data-native]').forEach(function(b){if(navigator.share)b.hidden=false;});
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-copy],[data-native],[data-share]');
    if(!b||b.disabled)return;
    if(!b.hasAttribute('data-copy')&&navigator.share){
      navigator.share({title:b.dataset.title,url:b.dataset.url}).catch(function(err){if(err.name!=='AbortError')copyWith(b);});
    }else copyWith(b);
  });
})();

// البحث والتصفية والعرض على دفعات في صفحة الأرشيف
(function(){
  var list=document.getElementById('insList');
  if(!list)return;
  var STEP=12,shown=STEP,index=null,loading=null,topic='',
      cards=[].slice.call(list.children),
      q=document.getElementById('insQ'),key=document.getElementById('insKey'),
      topics=document.getElementById('insTopics'),more=document.getElementById('insMore'),
      status=document.getElementById('insStatus');

  function norm(s){
    return s.toLowerCase().replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
      .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  }
  var ar=function(n){return n.toLocaleString('ar-SA-u-nu-arab');};
  function countText(n){
    if(n===0)return 'لا توجد بصائر مطابقة. جرّب كلمة أخرى أو أزل التصفية.';
    if(n===1)return 'بصيرة واحدة';
    if(n===2)return 'بصيرتان';
    return ar(n)+(n<=10?' بصائر':' بصيرة');
  }
  // النصوص الكاملة تُحمَّل عند أول بحث فقط؛ وإن تعذّر ذلك يُبحث في نص البطاقات
  function load(){
    return loading||(loading=fetch(list.dataset.index).then(function(r){if(!r.ok)throw 0;return r.json();})
      .catch(function(){return {};}).then(function(d){
        index={};cards.forEach(function(c){index[c.dataset.slug]=norm(d[c.dataset.slug]||c.textContent);});render();
      }));
  }
  function render(){
    var words=q?norm(q.value).split(' ').filter(Boolean):[],k=key?key.value:'';
    if(words.length&&!index){load();return;}
    var hit=cards.filter(function(c){
      return (!topic||c.dataset.topic===topic)&&(!k||c.dataset.keys.split('|').indexOf(k)>=0)&&
        words.every(function(w){return index[c.dataset.slug].indexOf(w)>=0;});
    });
    cards.forEach(function(c){c.hidden=true;});
    hit.slice(0,shown).forEach(function(c){c.hidden=false;});
    more.hidden=hit.length<=shown;
    status.textContent=countText(hit.length);
    if(topics)topics.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.topic===topic));});
  }
  function reset(){
    shown=STEP;render();
    var p=new URLSearchParams();
    if(q&&q.value.trim())p.set('q',q.value.trim());
    if(topic)p.set('topic',topic);
    if(key&&key.value)p.set('key',key.value);
    try{history.replaceState(null,'',location.pathname+(p.toString()?'?'+p:''));}catch(e){}
  }
  var start=new URLSearchParams(location.search);
  if(q){q.value=start.get('q')||'';q.addEventListener('focus',load,{once:true});q.addEventListener('input',reset);}
  if(key){key.value=start.get('key')||'';if(key.selectedIndex<0)key.value='';key.addEventListener('change',reset);}
  if(topics){
    var want=start.get('topic')||'';
    topics.querySelectorAll('button').forEach(function(b){if(b.dataset.topic===want)topic=want;});
    topics.addEventListener('click',function(e){var b=e.target.closest('button');if(b){topic=b.dataset.topic;reset();}});
  }
  more.addEventListener('click',function(){
    var first=cards.filter(function(c){return !c.hidden;}).length;
    shown+=STEP;render();
    var next=cards.filter(function(c){return !c.hidden;})[first];
    if(next)next.querySelector('h2 a').focus();
  });
  render();
})();
