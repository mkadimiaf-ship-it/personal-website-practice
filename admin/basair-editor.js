// محرر البصائر: المعاينة الحية للبطاقة وتحميلها، وقص الصورة. الرسم كله في assets/insights/card.js
(function () {
  if (!window.CMS || !CMS.React || !window.BasairCard) return;
  var R = CMS.React, h = R.createElement, Card = window.BasairCard;
  var INK = '#13343B', TEAL = '#2E7D7A', AMBER = '#D99A2B';
  var KEYS = ['title', 'subtitle', 'text', 'source', 'published', 'author'];

  function plainValue(v) { return v && v.toJS ? v.toJS() : v; }
  function reader(entry) { return function (k) { return entry ? plainValue(entry.getIn(['data', k])) : undefined; }; }

  // الصورة من المستودع أو من الجهاز قبل الحفظ. تُقرأ محتوىً لا رابطًا حتى يسمح المتصفح بتصدير PNG
  var cache = {};
  function loadImage(path, getAsset) {
    if (cache[path]) return cache[path];
    function decode(src) {
      return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
    }
    var asset = getAsset && getAsset(path);
    var job = Promise.resolve().then(function () {
      if (asset && asset.toBase64) return asset.toBase64().then(function (b) {
        if (/^data:/.test(b)) return decode(b);
        var ext = (/\.(\w+)$/.exec(path) || [])[1];
        return decode('data:image/' + ({ jpg: 'jpeg' }[ext] || ext || 'png') + ';base64,' + b);
      });
      return decode(String(asset ? asset.url || asset : path));
    }).catch(function (e) { delete cache[path]; throw e; });
    return (cache[path] = job);
  }
  function useImage(path, getAsset) {
    var st = R.useState({ path: '', img: null, bad: false }), v = st[0], set = st[1];
    R.useEffect(function () {
      var live = true;
      if (path) loadImage(path, getAsset).then(function (i) { if (live) set({ path: path, img: i, bad: false }); }, function () { if (live) set({ path: path, img: null, bad: true }); });
      return function () { live = false; };
    }, [path]);
    return path && v.path === path ? v : { img: null, bad: false };
  }
  function useFonts() {
    var st = R.useState(false);
    R.useEffect(function () { var live = true; Card.loadFonts().then(function () { if (live) st[1](true); }); return function () { live = false; }; }, []);
    return st[0];
  }

  function status(g) {
    if (!g) return null;
    if (g.over) {
      if (g.title && g.title.over) return ['bad', 'العنوان الرئيسي أطول من مساحته. اختصره.'];
      if (g.sub && g.sub.over) return ['bad', 'العنوان الثانوي أطول من مساحته. اختصره.'];
      return ['bad', 'النص تجاوز المساحة المناسبة، وسيظهر بخط أصغر من المقروء على الجوال. اختصر نحو ' + Math.max(5, Math.ceil((1 - 1 / g.fill) * 100)).toLocaleString('ar-SA-u-nu-arab') + '٪ منه.'];
    }
    if (g.tight) return ['ok', 'النص مناسب، وصُغّر الخط قليلًا ليتسع له القالب.'];
    return ['ok', 'النص مناسب لمساحة البطاقة.'];
  }
  function statusLine(s) {
    return s && h('p', { role: 'status', style: { margin: 0, padding: '10px 14px', borderRadius: '10px', fontSize: '14px', lineHeight: 1.7, fontWeight: 500,
      background: s[0] === 'bad' ? '#FBE9E7' : '#EEF4F3', color: s[0] === 'bad' ? '#8C1D18' : INK } }, s[1]);
  }

  /* ===== المعاينة الحية ===== */
  function CardPreview(props) {
    var get = reader(props.entry), ready = useFonts(), ref = R.useRef(null), sheet = R.useRef(null);
    var path = get('image') || '', im = useImage(path, props.getAsset), st = R.useState(null), info = st[0];
    var data = {}, crop = get('crop') || null;
    KEYS.forEach(function (k) { data[k] = get(k); });
    var sign = JSON.stringify([data, crop, path, !!im.img, ready]);
    R.useEffect(function () {
      if (!ready || (path && !im.img && !im.bad)) return;
      // يُرسم خارج إطار المعاينة، لأن الخطوط محمّلة في صفحة اللوحة نفسها
      var c = sheet.current || (sheet.current = document.createElement('canvas'));
      var g = Card.draw(c, Object.assign({}, data, { crop: crop, image: im.img, text: data.text || (data.title ? '' : 'يظهر نص البصيرة هنا أثناء الكتابة.'), title: data.title || 'العنوان الرئيسي' }));
      var v = ref.current;
      if (v) { v.width = Card.W; v.height = Card.H; v.getContext('2d').drawImage(c, 0, 0); }
      st[1](g);
    }, [sign]);
    function save() {
      sheet.current.toBlob(function (blob) {
        var a = document.createElement('a'), url = URL.createObjectURL(blob);
        a.href = url; a.download = 'basira-' + String(data.published || '').slice(0, 10) + '.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      }, 'image/png');
    }
    var can = ready && data.title && data.text;
    return h('div', { dir: 'rtl', lang: 'ar', style: { fontFamily: '"IBM Plex Sans Arabic",sans-serif', maxWidth: '420px', margin: '0 auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' } },
      im.bad ? statusLine(['bad', 'تعذّر عرض الصورة. جرّب رفعها من جديد بصيغة PNG أو JPEG.']) : data.text ? statusLine(status(info)) : null,
      h('canvas', { ref: ref, width: Card.W, height: Card.H, role: 'img', 'aria-label': 'معاينة البطاقة', style: { display: 'block', width: '100%', height: 'auto', borderRadius: '14px', background: '#0C2328' } }),
      h('button', { type: 'button', onClick: save, disabled: !can, style: { minHeight: '48px', border: 0, borderRadius: '999px', background: INK, color: '#fff', font: '500 16px "IBM Plex Sans Arabic",sans-serif', cursor: can ? 'pointer' : 'default', opacity: can ? 1 : .45 } }, 'تحميل البطاقة PNG'));
  }
  CMS.registerPreviewStyle('/assets/site/site.css', { collection: 'insights' });
  CMS.registerPreviewTemplate('insights', CardPreview);

  /* ===== قص الصورة ===== */
  function CropControl(props) {
    var get = reader(props.entry), path = get('image') || '', im = useImage(path, props.getAsset), ready = useFonts();
    var ref = R.useRef(null), drag = R.useRef(null), box = R.useRef({ w: 780, h: 455 });
    var v = Object.assign({ x: 50, y: 50, zoom: 1 }, plainValue(props.value) || {});
    var data = {}; KEYS.forEach(function (k) { data[k] = get(k); });
    var latest = R.useRef(v); latest.current = v;
    // صورة جديدة تبدأ من الوسط، لا من موضع الصورة السابقة
    var seen = R.useRef(null);
    R.useEffect(function () {
      if (seen.current !== null && seen.current !== path && !/^\/images\//.test(path)) props.onChange({ x: 50, y: 50, zoom: 1 });
      seen.current = path;
    }, [path]);
    R.useEffect(function () {
      var c = ref.current;
      if (!c || !im.img || !ready) return;
      var g = Card.draw(document.createElement('canvas'), Object.assign({}, data, { image: im.img, crop: v }));   // ارتفاع الإطار يتبع طول النص
      box.current = g.image;
      c.width = g.image.w; c.height = Math.round(g.image.h);
      var r = Card.cropRect(im.img.naturalWidth, im.img.naturalHeight, g.image.w, g.image.h, v);
      c.getContext('2d').drawImage(im.img, r.sx, r.sy, r.sw, r.sh, 0, 0, c.width, c.height);
    });
    function put(n) {
      var o = { x: Math.round(Math.min(100, Math.max(0, n.x)) * 10) / 10, y: Math.round(Math.min(100, Math.max(0, n.y)) * 10) / 10, zoom: Math.round(n.zoom * 100) / 100 };
      latest.current = o; props.onChange(o);
    }
    function move(dx, dy) {   // إزاحة بوحدات البطاقة
      var i = im.img, b = box.current, c = latest.current, r = Card.cropRect(i.naturalWidth, i.naturalHeight, b.w, b.h, c), k = r.sw / b.w;
      var fx = i.naturalWidth - r.sw, fy = i.naturalHeight - r.sh;
      put({ x: fx > .5 ? c.x - dx * k / fx * 100 : c.x, y: fy > .5 ? c.y - dy * k / fy * 100 : c.y, zoom: c.zoom });
    }
    if (!path) return h('p', { style: { margin: 0, fontSize: '14px', opacity: .75 } }, 'تظهر أداة القص هنا بعد رفع الصورة.');
    if (!im.img) return h('p', { style: { margin: 0, fontSize: '14px' } }, im.bad ? 'تعذّر عرض الصورة.' : 'تُحمَّل الصورة…');
    return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '520px' } },
      h('canvas', { ref: ref, id: props.forID, tabIndex: 0, role: 'application', 'aria-label': 'اسحب الصورة لضبط موضعها، أو استعمل مفاتيح الأسهم',
        style: { width: '100%', height: 'auto', display: 'block', boxSizing: 'border-box', border: '3px solid ' + AMBER, borderRadius: '14px', cursor: 'grab', touchAction: 'none' },
        onPointerDown: function (e) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = [e.clientX, e.clientY]; },
        onPointerMove: function (e) {
          if (!drag.current) return;
          var s = box.current.w / e.currentTarget.getBoundingClientRect().width, d = drag.current;
          drag.current = [e.clientX, e.clientY]; move((e.clientX - d[0]) * s, (e.clientY - d[1]) * s);
        },
        onPointerUp: function () { drag.current = null; }, onPointerCancel: function () { drag.current = null; },
        onKeyDown: function (e) {
          var d = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, -15], ArrowDown: [0, 15] }[e.key];
          if (d) { e.preventDefault(); move(d[0], d[1]); }
        } }),
      h('label', { style: { display: 'flex', alignItems: 'center', gap: '12px', fontSize: '14px' } }, 'التكبير',
        h('input', { type: 'range', min: 1, max: 3, step: .05, value: v.zoom, style: { flex: 1, accentColor: TEAL }, onChange: function (e) { put({ x: v.x, y: v.y, zoom: +e.target.value }); } }),
        h('button', { type: 'button', style: { minHeight: '36px', padding: '0 14px', border: '1px solid currentColor', borderRadius: '999px', background: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer' }, onClick: function () { put({ x: 50, y: 50, zoom: 1 }); } }, 'إعادة الضبط')),
      h('p', { style: { margin: 0, fontSize: '13px', opacity: .75 } }, 'اسحب الصورة داخل الإطار لاختيار الجزء الظاهر.'));
  }
  CMS.registerFieldType('basair-crop', CropControl);
})();
