// حفظ البطاقة ومشاركتها ونسخ رابطها: في نافذة التكبير وفي صفحة البصيرة
(function(){
  function copy(text){
    if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(text);
    return new Promise(function(ok,no){
      var t=document.createElement('textarea'),done=false;
      t.value=text;t.style.position='fixed';t.style.opacity='0';
      (document.querySelector('dialog[open]')||document.body).appendChild(t);t.select();
      try{done=document.execCommand('copy');}catch(e){}
      t.remove();done?ok():no();
    });
  }
  // data: يعيد بيانات البطاقة المعروضة {png,name,title,url}
  function bind(box,data){
    var note=box.querySelector('.ins-note'),files={},timer;
    function say(t){clearTimeout(timer);note.textContent=t;if(t)timer=setTimeout(function(){note.textContent='';},6000);}
    function copyLink(d,done){copy(d.url).then(function(){say(done);},function(){say('تعذّر النسخ. الرابط: '+d.url);});}
    function canFiles(d){
      try{return !!(navigator.canShare&&navigator.canShare({files:[new File([''],d.name,{type:'image/png'})]}));}catch(e){return false;}
    }
    function load(d){
      var f=files[d.png]||(files[d.png]={});
      return f.job||(f.job=fetch(d.png).then(function(r){if(!r.ok)throw new Error('http');return r.blob();})
        .then(function(b){return f.file=new File([b],d.name,{type:'image/png'});}).catch(function(e){delete files[d.png];throw e;}));
    }
    var share=box.querySelector('[data-share]');
    // التحميل يبدأ مع اللمس، لأن المتصفح يشترط أن تُفتح نافذة المشاركة عقب الضغط مباشرة
    share.addEventListener('pointerdown',function(){var d=data();if(canFiles(d))load(d).catch(function(){});});
    share.addEventListener('click',function(){
      var d=data();
      say('');
      if(canFiles(d)){
        var ready=files[d.png]&&files[d.png].file;
        (ready?navigator.share({files:[ready]}):load(d).then(function(f){return navigator.share({files:[f]});})).catch(function(e){
          if(e.name==='AbortError')return;
          say(e.name==='NotAllowedError'?'البطاقة جاهزة. اضغط «مشاركة» مرة أخرى.':'تعذّرت المشاركة. احفظ البطاقة ثم أرسلها من جهازك.');
        });
      }else if(navigator.share){
        navigator.share({title:d.title,url:d.url}).catch(function(e){if(e.name!=='AbortError')copyLink(d,'نُسخ الرابط، فألصقه حيث تشاء.');});
      }else copyLink(d,'متصفحك لا يفتح نافذة المشاركة، فنُسخ الرابط. ولإرسال البطاقة صورةً اضغط «حفظ البطاقة».');
    });
    box.querySelector('[data-copy]').addEventListener('click',function(){copyLink(data(),'نُسخ الرابط ✓');});
    return {clear:function(){say('');}};
  }

  var one=document.querySelector('[data-insight]');
  if(one)bind(one,function(){return one.dataset;});

  var gallery=document.getElementById('insGallery');
  if(!gallery)return;
  var STEP=15,shown=STEP,items=[].slice.call(gallery.children),more=document.getElementById('insMore'),
      view=document.getElementById('insView'),img=view.querySelector('img'),save=view.querySelector('[data-save]'),
      current=null,home=location.pathname+location.search,title=document.title;

  function render(){
    items.forEach(function(li,i){li.hidden=i>=shown;});
    more.hidden=items.length<=shown;
  }
  more.addEventListener('click',function(){
    var next=items[shown];
    shown+=STEP;render();
    if(next)next.querySelector('a').focus({preventScroll:true});
  });
  render();

  if(!view.showModal)return;   // متصفح قديم: الضغط يفتح صفحة البصيرة
  var ui=bind(view,function(){return current.dataset;});
  function open(a){
    current=a;ui.clear();
    img.src=a.querySelector('img').currentSrc||a.querySelector('img').src;   // المصغّرة فورًا ثم النسخة الكاملة
    var full=new Image();full.onload=function(){if(current===a)img.src=full.src;};full.src=a.dataset.view;
    img.alt=a.querySelector('img').alt;
    save.href=a.dataset.png;save.download=a.dataset.name;
    view.showModal();document.title=a.dataset.title;
    document.documentElement.style.overflow='hidden';
    // يظهر الرابط الدائم في شريط العنوان، وزر الرجوع يغلق البطاقة
    try{history.pushState({basira:1},'',a.getAttribute('href'));}catch(e){}
  }
  gallery.addEventListener('click',function(e){
    var a=e.target.closest('a');
    if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();open(a);
  });
  view.addEventListener('click',function(e){if(e.target===view||e.target.closest('[data-close]'))view.close();});
  view.addEventListener('close',function(){
    document.documentElement.style.overflow='';document.title=title;
    if(history.state&&history.state.basira)history.back();
  });
  window.addEventListener('popstate',function(){if(view.open)view.close();});
  window.addEventListener('pageshow',function(e){if(e.persisted&&view.open&&location.pathname===home)view.close();});
})();
