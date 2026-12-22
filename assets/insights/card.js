/* قالب البصائر – الإصدار 1.0
   محرك واحد يرسم البطاقة (1080×1920) في ثلاثة مواضع: معاينة لوحة الإدارة، وتحميلها منها، والتوليد عند النشر.
   المقاسات كلها بالبكسل، ومأخوذة من التصميم المعتمد. */
(function (root) {
  'use strict';
  var W = 1080, H = 1920, L = 150, R = 930, CW = R - L;
  var C = { bg: '#0C2328', teal: '#2E7D7A', amber: '#D99A2B', white: '#FFFFFF' };
  var FAMILY = '"Basair Plex Ar","Basair Plex La"';
  var SERIES = 'بصائر في النفس', WRITER = 'أنس الصامل', SITE = 'alsaml.com';
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var T = {
    headBase: 280.5,                     // سطر الرأس: الشعار والعبارة يمينًا، والكاتب والتاريخ يسارًا
    top: 320.5, bottom: 1511,            // حدود المحتوى بين الرأس ونهاية المصدر
    siteBase: 1640,                      // اسم الموقع: فوق المنطقة التي تغطيها أزرار سناب شات والقصص
    image: { min: 300, max: 620, line: 5, r: 20, after: 26 },
    title: { size: 49.3, min: 38, weight: 600, lh: 1.38, first: 60, last: 39, pad: 34, maxLines: 3, r: 18, after: 13 },
    sub: { size: 54, min: 34, weight: 700, lh: 1.3, first: 64, last: 41.5, pad: 34, maxLines: 2, r: 18 },
    body: { size: 37.7, min: 30, floor: 18, max: 46, weight: 500, lh: 1.62, first: 70, para: .45 },
    rule: { gap: 52, h: 2 }, source: { base: 52, lh: 40, after: 6 }
  };

  var fontsReady = null;
  function loadFonts(base) {
    if (fontsReady) return fontsReady;
    var jobs = [];
    [400, 500, 600, 700].forEach(function (w) {
      [['Ar', 'ar'], ['La', 'la']].forEach(function (s) {
        var src = typeof base === 'function' ? base(w, s[1]) : (base || '/assets/insights/fonts/') + 'plex-' + w + '-' + s[1] + '.woff2';
        jobs.push(new FontFace('Basair Plex ' + s[0], 'url("' + src + '") format("woff2")', { weight: String(w) }).load()
          .then(function (f) { document.fonts.add(f); }));
      });
    });
    fontsReady = Promise.all(jobs);
    fontsReady.catch(function () { fontsReady = null; });
    return fontsReady;
  }

  function font(ctx, weight, size) { ctx.font = weight + ' ' + size + 'px ' + FAMILY; }
  function str(v) { return String(v == null ? '' : v).trim(); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function plain(t) { return str(t).replace(/\*+/g, '').replace(/\r/g, ''); }
  function digits(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function arDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(v));
    return m && MONTHS[m[2] - 1] ? digits(+m[3]) + ' ' + MONTHS[m[2] - 1] + ' ' + digits(m[1]) : '';
  }

  // تقسيم النص إلى أسطر. إن بقيت في السطر الأخير كلمة يتيمة ضُيّق العرض قليلًا لتتوازن الأسطر
  function lines(ctx, text, width) {
    function fill(w) {
      var out = [], line = '';
      text.split(/\s+/).filter(Boolean).forEach(function (word) {
        var next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > w) { out.push(line); line = word; } else line = next;
      });
      if (line) out.push(line);
      return out;
    }
    var out = fill(width), n = out.length;
    if (n > 1 && ctx.measureText(out[n - 1]).width < width * .34) {
      for (var w = width - 12; w > width * .6; w -= 12) {
        var t = fill(w);
        if (t.length > n) break;
        out = t;
        if (ctx.measureText(t[n - 1]).width >= w * .5) break;
      }
    }
    return out;
  }
  function widest(ctx, ls) { return Math.max.apply(null, ls.map(function (l) { return ctx.measureText(l).width; }).concat(0)); }

  // شريط العنوان: يصغر الخط حتى يستقر في عدد الأسطر المسموح
  function bar(ctx, text, o) {
    if (!text) return null;
    var size = o.size, ls;
    for (;;) {
      font(ctx, o.weight, size);
      ls = lines(ctx, text, CW - 2 * o.pad);
      if ((ls.length <= o.maxLines && widest(ctx, ls) <= CW - 2 * o.pad) || size <= o.min) break;
      size = Math.max(o.min, size - 1);
    }
    var k = size / o.size, lh = size * o.lh;
    return { lines: ls, size: size, lh: lh, first: o.first * (.35 + .65 * k), h: o.first * (.35 + .65 * k) + (ls.length - 1) * lh + o.last, over: ls.length > o.maxLines };
  }
  function bodyBlock(ctx, text, size) {
    font(ctx, T.body.weight, size);
    var lh = size * T.body.lh, y = 0, rows = [];
    text.split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean).forEach(function (p, i) {
      if (i) y += lh * T.body.para;
      lines(ctx, p, CW).forEach(function (l) { rows.push({ text: l, y: y }); y += lh; });
    });
    return { rows: rows, size: size, h: Math.max(0, y - lh) };
  }

  function layout(ctx, d) {
    var title = bar(ctx, plain(d.title), T.title), sub = bar(ctx, plain(d.subtitle), T.sub);
    var text = plain(d.text), source = plain(d.source), hasImage = !!d.image;
    var src = null;
    if (source) {
      font(ctx, 600, 29.1);
      var label = ctx.measureText('المصدر').width, x = R - 34.5;
      font(ctx, 400, 28.2);
      src = { labelX: x, x: x - label - 20, lines: lines(ctx, source, x - label - 20 - L) };
    }
    var bars = (title ? title.h : 0) + (sub ? (title ? T.title.after : 0) + sub.h : 0);
    var tail = src ? T.rule.gap + T.source.base + (src.lines.length - 1) * T.source.lh + T.source.after : 12;
    var room = T.bottom - T.top - bars - tail;     // ما يتبقى للصورة والنص
    function first(size) { return text ? T.body.first * (.45 + .55 * size / T.body.size) : 0; }
    function need(b) { return first(b.size) + b.h; }

    var size = hasImage ? T.body.size : T.body.max, b = bodyBlock(ctx, text, size);
    var minImg = hasImage ? T.image.min + T.image.after : 0;
    while (need(b) + minImg > room && size > T.body.floor) {
      size = Math.max(T.body.floor, size - .5);
      b = bodyBlock(ctx, text, size);
    }
    var imgH = hasImage ? clamp(room - need(b) - T.image.after, T.image.min, T.image.max) : 0;
    var used = (hasImage ? imgH + T.image.after : 0) + bars + need(b) + tail;
    var y = T.top + Math.max(0, (T.bottom - T.top - used) * .42);   // توزيع الفراغ عند غياب عنصر
    var out = { size: size, tight: text && size < T.body.size - .01, over: !!text && size < T.body.min || !!(title && title.over) || !!(sub && sub.over), title: title, sub: sub, body: b, src: src };
    if (hasImage) { out.image = { x: L, y: y, w: CW, h: imgH }; y += imgH + T.image.after; }
    if (title) { out.titleY = y; y += title.h + (sub ? T.title.after : 0); }
    if (sub) { out.subY = y; y += sub.h; }
    out.bodyY = y + first(size);
    y = out.bodyY + b.h;
    if (src) { out.ruleY = y + T.rule.gap; out.srcY = out.ruleY + T.source.base; }
    // نسبة امتلاء مساحة النص، لعدّاد لوحة الإدارة
    var m = bodyBlock(ctx, text, T.body.min);
    out.fill = room - minImg > 0 ? need(m) / (room - minImg) : 2;
    return out;
  }

  function box(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  // قص الصورة: x وy موضع التركيز (0–100) وzoom نسبة التكبير
  function cropRect(iw, ih, w, h, crop) {
    var c = crop || {}, z = clamp(Number(c.zoom) || 1, 1, 4);
    var s = Math.max(w / iw, h / ih) * z, sw = w / s, sh = h / s;
    var px = c.x == null || c.x === '' ? 50 : clamp(Number(c.x), 0, 100), py = c.y == null || c.y === '' ? 50 : clamp(Number(c.y), 0, 100);
    return { sx: (iw - sw) * px / 100, sy: (ih - sh) * py / 100, sw: sw, sh: sh };
  }

  function draw(canvas, d) {
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.direction = 'rtl'; ctx.textBaseline = 'alphabetic'; ctx.imageSmoothingQuality = 'high';
    ctx.textRendering = 'geometricPrecision';   // المقاسات نفسها على كل جهاز، دون تقريب إلى حدود البكسل
    var g = layout(ctx, d);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

    // الزخرفة: طبقات النفس
    ctx.strokeStyle = 'rgba(255,255,255,.128)'; ctx.lineWidth = 3;
    [[2600, 860], [2540, 740], [2480, 620]].forEach(function (a) { ctx.beginPath(); ctx.arc(W / 2, a[0], a[1], 0, Math.PI * 2); ctx.stroke(); });

    // الرأس
    var k = .6, sx = R - 55.5, sy = 239.5;    // رمز «طبقات النفس» من assets/site/symbol-reversed.svg
    ctx.save(); ctx.translate(sx, sy); ctx.scale(k, k);
    ctx.strokeStyle = C.white; ctx.lineWidth = 5;
    [[50, 40], [61, 29], [72, 18]].forEach(function (c) { ctx.beginPath(); ctx.arc(50, c[0], c[1], 0, Math.PI * 2); ctx.stroke(); });
    ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc(50, 82.5, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = C.white; ctx.textAlign = 'right';
    font(ctx, 600, 31.5); ctx.fillText(SERIES, R - 68, T.headBase);
    ctx.textAlign = 'left';
    var date = arDate(d.published), nx = L;
    if (date) { font(ctx, 400, 28.1); ctx.fillText(date, L, T.headBase - 1); nx += ctx.measureText(date).width + 18; }
    font(ctx, 600, 28.1); ctx.fillText(str(d.author) || WRITER, nx, T.headBase - 1);

    if (g.image) {
      var b = g.image, im = d.image, iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, c = cropRect(iw, ih, b.w, b.h, d.crop);
      ctx.save(); box(ctx, b.x, b.y, b.w, b.h, T.image.r); ctx.clip();
      ctx.drawImage(im, c.sx, c.sy, c.sw, c.sh, b.x, b.y, b.w, b.h); ctx.restore();
      ctx.strokeStyle = C.amber; ctx.lineWidth = T.image.line; box(ctx, b.x, b.y, b.w, b.h, T.image.r); ctx.stroke();
    }
    ctx.textAlign = 'center';
    [[g.title, g.titleY, T.title, C.teal, C.white], [g.sub, g.subY, T.sub, C.amber, C.bg]].forEach(function (a) {
      if (!a[0]) return;
      ctx.fillStyle = a[3]; box(ctx, L, a[1], CW, a[0].h, a[2].r); ctx.fill();
      ctx.fillStyle = a[4]; font(ctx, a[2].weight, a[0].size);
      a[0].lines.forEach(function (l, i) { ctx.fillText(l, W / 2, a[1] + a[0].first + i * a[0].lh); });
    });
    ctx.fillStyle = C.white; font(ctx, T.body.weight, g.body.size);
    g.body.rows.forEach(function (r) { ctx.fillText(r.text, W / 2, g.bodyY + r.y); });

    if (g.src) {
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(L, g.ruleY, CW, T.rule.h);
      ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc(R - 11, g.srcY - 6, 10.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.white; ctx.textAlign = 'right';
      font(ctx, 600, 29.1); ctx.fillText('المصدر', g.src.labelX, g.srcY);
      font(ctx, 400, 28.2); g.src.lines.forEach(function (l, i) { ctx.fillText(l, g.src.x, g.srcY + i * T.source.lh); });
    }
    ctx.save(); ctx.direction = 'ltr'; ctx.textAlign = 'center'; ctx.fillStyle = C.white;
    font(ctx, 500, 28.1); ctx.fillText(SITE, W / 2, T.siteBase); ctx.restore();
    return g;
  }

  root.BasairCard = { version: '1.0', W: W, H: H, loadFonts: loadFonts, draw: draw, cropRect: cropRect };
})(typeof window !== 'undefined' ? window : globalThis);
