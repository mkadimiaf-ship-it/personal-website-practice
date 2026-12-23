/* قالب البصائر – الإصدار 2.0، وفق الهوية البصرية 2.0 (08-Templates/story)
   محرك واحد يرسم البطاقة (1080×1920) في ثلاثة مواضع: معاينة لوحة الإدارة، وتحميلها منها، والتوليد عند النشر.
   المقاسات كلها بالبكسل. الرأس أنزل قليلًا من موضعه في القالب حتى لا تغطيه أزرار القصص. */
(function (root) {
  'use strict';
  var W = 1080, H = 1920, L = 84, R = 996, CW = R - L;
  var C = { bg: '#063C39', sun: '#F2B566', lines: '#65AA9D', white: '#FFFFFF' };
  var FAMILY = '"Basair Plex Ar","Basair Plex La"';
  var SERIES = 'بصائر في النفس', WRITER = 'أنس الصامل', SITE = 'alsaml.com';

  var T = {
    logo: { x: 706, y: 196, k: .25 }, siteBase: 247,      // رأس البطاقة: الشعار يمينًا وعنوان الموقع يسارًا
    top: 330, bottom: 1540,                               // حدود المحتوى بين الرأس وخطوط التضاريس
    image: { min: 300, max: 620, after: 50 },
    head: { dashW: 87, dashH: 8, kicker: 66, kickerSize: 38, after: 26 },   // الفاصل ثم اسم السلسلة
    title: { size: 65, min: 46, weight: 700, lh: 1.45, maxLines: 3 },
    sub: { size: 42, min: 32, weight: 500, lh: 1.45, maxLines: 2, before: 14 },
    body: { size: 39, min: 30, floor: 18, max: 46, weight: 400, lh: 1.7, before: 26, para: .4 },
    source: { size: 29, lh: 42, before: 34 }, author: { size: 34, before: 40 },
    contours: { y: 1590, sx: 1.08, sy: 1.25 }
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

  // العنوان: يصغر الخط حتى يستقر في عدد الأسطر المسموح
  function heading(ctx, text, o) {
    if (!text) return null;
    var size = o.size, ls;
    for (;;) {
      font(ctx, o.weight, size);
      ls = lines(ctx, text, CW);
      if ((ls.length <= o.maxLines && widest(ctx, ls) <= CW) || size <= o.min) break;
      size = Math.max(o.min, size - 1);
    }
    var lh = size * o.lh;
    return { lines: ls, size: size, lh: lh, h: ls.length * lh, over: ls.length > o.maxLines };
  }
  function bodyBlock(ctx, text, size) {
    font(ctx, T.body.weight, size);
    var lh = size * T.body.lh, y = 0, rows = [];
    text.split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean).forEach(function (p, i) {
      if (i) y += lh * T.body.para;
      lines(ctx, p, CW).forEach(function (l) { rows.push({ text: l, y: y }); y += lh; });
    });
    return { rows: rows, size: size, h: y };
  }

  // ترتيب العناصر من الأعلى: الصورة، فالفاصل واسم السلسلة، فالعنوان، فالنص، فالمصدر، فالكاتب
  function layout(ctx, d) {
    var title = heading(ctx, plain(d.title), T.title), sub = heading(ctx, plain(d.subtitle), T.sub);
    var text = plain(d.text), source = plain(d.source), hasImage = !!d.image, src = null;
    if (source) {
      font(ctx, 600, T.source.size);
      var x = R - ctx.measureText('المصدر').width - 18;
      font(ctx, 400, T.source.size);
      src = { x: x, lines: lines(ctx, source, x - L) };
    }
    var head = T.head.dashH + T.head.kicker + T.head.after + (title ? title.h : 0) + (sub ? T.sub.before + sub.h : 0);
    var tail = (src ? T.source.before + src.lines.length * T.source.lh : 0) + T.author.before + T.author.size;
    var room = T.bottom - T.top - head - tail;     // ما يتبقى للصورة والنص
    function need(b) { return text ? T.body.before + b.h : 0; }

    var size = hasImage ? T.body.size : T.body.max, b = bodyBlock(ctx, text, size);
    var minImg = hasImage ? T.image.min + T.image.after : 0;
    while (need(b) + minImg > room && size > T.body.floor) {
      size = Math.max(T.body.floor, size - .5);
      b = bodyBlock(ctx, text, size);
    }
    var imgH = hasImage ? clamp(room - need(b) - T.image.after, T.image.min, T.image.max) : 0;
    var used = (hasImage ? imgH + T.image.after : 0) + head + need(b) + tail;
    var y = T.top + Math.max(0, (T.bottom - T.top - used) * .42);   // توزيع الفراغ عند غياب عنصر
    var out = { size: size, tight: text && size < T.body.size - .01, over: !!text && size < T.body.min || !!(title && title.over) || !!(sub && sub.over), title: title, sub: sub, body: b, src: src };
    if (hasImage) { out.image = { x: L, y: y, w: CW, h: imgH }; y += imgH + T.image.after; }
    out.dashY = y; y += T.head.dashH + T.head.kicker; out.kickerY = y; y += T.head.after;
    if (title) { out.titleY = y; y += title.h; }
    if (sub) { y += T.sub.before; out.subY = y; y += sub.h; }
    if (text) { y += T.body.before; out.bodyY = y; y += b.h; }
    if (src) { y += T.source.before; out.srcY = y; y += src.lines.length * T.source.lh; }
    out.authorY = y + T.author.before + T.author.size * .8;
    // نسبة امتلاء مساحة النص، لعدّاد لوحة الإدارة
    var m = bodyBlock(ctx, text, T.body.min);
    out.fill = room - minImg > 0 ? need(m) / (room - minImg) : 2;
    return out;
  }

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

    // خطوط التضاريس (09-Icons/contours.svg) في أسفل البطاقة، والنصوص كلها فوقها
    ctx.save(); ctx.translate(0, T.contours.y); ctx.scale(T.contours.sx, T.contours.sy); ctx.strokeStyle = C.lines; ctx.lineWidth = 2;
    [0, 18, 36, 54, 72].forEach(function (y) { ctx.save(); ctx.translate(0, y); ctx.stroke(new Path2D('M0 93 C340 165 475 -38 720 32 Q850 78 1000 14')); ctx.restore(); });
    ctx.restore();

    // الشعار الأفقي للخلفية الداكنة، وعنوان الموقع
    LOGO.forEach(function (p) {
      ctx.save(); ctx.translate(T.logo.x + p[2] * T.logo.k, T.logo.y + p[3] * T.logo.k); ctx.scale(p[1] * T.logo.k, p[1] * T.logo.k);
      ctx.fillStyle = p[0] ? C.sun : C.white; ctx.fill(new Path2D(p[4])); ctx.restore();
    });
    ctx.save(); ctx.direction = 'ltr'; ctx.textAlign = 'left'; ctx.fillStyle = C.white;
    font(ctx, 500, 31); ctx.fillText(SITE, L, T.siteBase); ctx.restore();

    if (g.image) {
      var b = g.image, im = d.image, iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, c = cropRect(iw, ih, b.w, b.h, d.crop);
      ctx.drawImage(im, c.sx, c.sy, c.sw, c.sh, b.x, b.y, b.w, b.h);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = C.sun; ctx.fillRect(R - T.head.dashW, g.dashY, T.head.dashW, T.head.dashH);
    ctx.fillStyle = C.white; font(ctx, 400, T.head.kickerSize); ctx.fillText(SERIES, R, g.kickerY);
    [[g.title, g.titleY, T.title, C.white], [g.sub, g.subY, T.sub, C.sun]].forEach(function (a) {
      if (!a[0]) return;
      ctx.fillStyle = a[3]; font(ctx, a[2].weight, a[0].size);
      a[0].lines.forEach(function (l, i) { ctx.fillText(l, R, a[1] + i * a[0].lh + a[0].lh * .72); });
    });
    ctx.fillStyle = C.white; font(ctx, T.body.weight, g.body.size);
    g.body.rows.forEach(function (r) { ctx.fillText(r.text, R, g.bodyY + r.y + g.body.size * T.body.lh * .68); });
    if (g.src) {
      ctx.fillStyle = C.sun; font(ctx, 600, T.source.size); ctx.fillText('المصدر', R, g.srcY + T.source.lh * .7);
      ctx.fillStyle = C.white; font(ctx, 400, T.source.size);
      g.src.lines.forEach(function (l, i) { ctx.fillText(l, g.src.x, g.srcY + i * T.source.lh + T.source.lh * .7); });
    }
    ctx.fillStyle = C.white; font(ctx, 500, T.author.size); ctx.fillText(str(d.author) || WRITER, R, g.authorY);
    return g;
  }

  // 05-Web/header-reverse.svg كما هو: [شمس؟، المقياس، س، ص، المسار]
  var LOGO = [[1, 0.34589, 803.66, -77.5, "M280.6 452.6 C253.1 369.4 311.1 279.4 399.1 279.4 C436.4 279.4 470.1 297.4 488.8 323.3 Q388 397.5 280.6 452.6Z"], [0, 0.34589, 803.66, -77.5, "M186.8 657.7 Q185.2 570 210.1 499.6 C381.7 443.9 407.3 435.4 484.1 345.2 C509.5 315.3 531.4 298.3 579 316.9 C671 352 794.2 436.1 1030.8 479.2 Q1045.5 514.1 1054 562.1 C969 527 895.2 484.1 807.3 485.1 C664 482.9 551.8 578 186.8 657.7Z"], [0, 0.34589, 803.66, -77.5, "M193.2 708.8 C386 648.8 477 650.1 591 603.9 C677 570.1 781 511.3 858 511.3 C949 509 976 566.2 1059.2 601.9 Q1068.1 697 1035.5 785.7 C862.3 793.7 613.6 686.5 446 690.4 C336.9 700.8 322 724.8 211.2 778 Q198.1 745 193.2 709Z"], [0, 0.34589, 803.66, -77.5, "M225.3 817.1 C315.6 762.5 354.8 718.1 421.6 717.8 C546.1 717.9 688.8 827.1 1021.7 818.3 Q1005.5 856.4 981.9 886.4 C927 858 891.8 840.8 828.7 840.8 C679 835.5 556.5 913 312.6 949.5 Q260.4 895.7 225.3 817.1Z"], [0, 0.34589, 803.66, -77.5, "M351 985.6 C614.5 979 740.8 853.3 863.1 864.8 C907.7 868.7 946 880.2 978.4 893.8 C896 1016.9 767.3 1090 626 1090 C520 1090 422 1048 351 985.6Z"], [0, 3.78873, 15.14, 214.84, "M 13.46875 10.328125 C 9.59375 10.328125 6.632812 9.320312 4.59375 7.3125 C 2.5625 5.3125 1.546875 2.488281 1.546875 -1.15625 C 1.546875 -2.445312 1.722656 -3.878906 2.078125 -5.453125 C 2.441406 -7.035156 2.941406 -8.585938 3.578125 -10.109375 L 7.28125 -9 C 6.726562 -7.789062 6.28125 -6.546875 5.9375 -5.265625 C 5.59375 -3.992188 5.421875 -2.867188 5.421875 -1.890625 C 5.421875 0.0546875 5.992188 1.566406 7.140625 2.640625 C 8.296875 3.722656 9.875 4.265625 11.875 4.265625 L 15.0625 4.265625 C 16.269531 4.265625 17.28125 4.117188 18.09375 3.828125 C 18.914062 3.546875 19.578125 3.085938 20.078125 2.453125 C 20.578125 1.816406 20.941406 0.984375 21.171875 -0.046875 C 21.410156 -1.078125 21.53125 -2.335938 21.53125 -3.828125 L 21.53125 -31.859375 L 26.09375 -31.859375 L 26.09375 -5.640625 L 31 -5.640625 L 31 -1.15625 L 29.828125 0 L 25.828125 0 C 25.335938 3.53125 24.085938 6.132812 22.078125 7.8125 C 20.066406 9.488281 17.195312 10.328125 13.46875 10.328125 Z M 13.46875 10.328125 "], [0, 3.78873, 132.58, 214.84, "M 5 -2.453125 C 4.332031 -1.535156 3.523438 -0.894531 2.578125 -0.53125 C 1.628906 -0.175781 0.382812 0 -1.15625 0 L -1.15625 -4.484375 L 0 -5.640625 C 1.09375 -5.640625 1.878906 -5.835938 2.359375 -6.234375 C 2.847656 -6.640625 3.28125 -7.332031 3.65625 -8.3125 L 4.859375 -11.328125 C 5.203125 -12.210938 5.601562 -13.039062 6.0625 -13.8125 C 6.53125 -14.59375 7.0625 -15.257812 7.65625 -15.8125 C 8.257812 -16.375 8.945312 -16.8125 9.71875 -17.125 C 10.5 -17.445312 11.390625 -17.609375 12.390625 -17.609375 C 14.890625 -17.609375 16.800781 -16.570312 18.125 -14.5 C 19.445312 -12.4375 20.109375 -9.582031 20.109375 -5.9375 L 20.109375 -4.4375 L 16.484375 0.953125 Z M 7.140625 -7.65625 L 16.015625 -5.03125 L 16.015625 -5.9375 C 16.015625 -7.832031 15.601562 -9.300781 14.78125 -10.34375 C 13.96875 -11.394531 12.875 -11.921875 11.5 -11.921875 C 10.488281 -11.921875 9.664062 -11.644531 9.03125 -11.09375 C 8.40625 -10.550781 7.90625 -9.765625 7.53125 -8.734375 Z M 7.140625 -7.65625 "], [0, 3.78873, 214.94, 214.84, "M 11.015625 0 C 8.179688 0 6.09375 -0.628906 4.75 -1.890625 C 3.414062 -3.148438 2.75 -5.242188 2.75 -8.171875 L 2.75 -31.859375 L 7.359375 -31.859375 L 7.359375 -8.78125 C 7.359375 -7.550781 7.625 -6.71875 8.15625 -6.28125 C 8.6875 -5.851562 9.597656 -5.640625 10.890625 -5.640625 L 12.21875 -5.640625 L 12.21875 -1.15625 L 11.0625 0 Z M 11.015625 0 "], [0, 3.78873, 261.27, 214.84, "M 37.84375 0 C 36.800781 0 35.859375 -0.113281 35.015625 -0.34375 C 34.171875 -0.570312 33.375 -0.988281 32.625 -1.59375 C 30.875 -0.53125 28.40625 0 25.21875 0 L 12.78125 0 C 10.570312 0 8.878906 -0.425781 7.703125 -1.28125 C 6.523438 -2.144531 5.738281 -3.5 5.34375 -5.34375 L 5.125 -5.34375 C 4.75 -3.445312 4.078125 -2.082031 3.109375 -1.25 C 2.148438 -0.414062 0.726562 0 -1.15625 0 L -1.15625 -4.484375 L 0 -5.640625 L 1.328125 -5.640625 C 3.679688 -5.640625 4.859375 -6.71875 4.859375 -8.875 L 4.859375 -11.75 L 9.078125 -11.75 L 9.078125 -8.875 C 9.078125 -7.46875 9.492188 -6.53125 10.328125 -6.0625 L 12.3125 -9.515625 C 13.34375 -11.316406 14.390625 -12.832031 15.453125 -14.0625 C 16.515625 -15.300781 17.617188 -16.300781 18.765625 -17.0625 C 19.910156 -17.820312 21.113281 -18.375 22.375 -18.71875 C 23.644531 -19.0625 24.984375 -19.234375 26.390625 -19.234375 C 29.597656 -19.234375 32.023438 -18.359375 33.671875 -16.609375 C 35.328125 -14.859375 36.15625 -12.421875 36.15625 -9.296875 C 36.15625 -8.640625 36.117188 -8.015625 36.046875 -7.421875 C 35.972656 -6.835938 35.867188 -6.300781 35.734375 -5.8125 C 36.078125 -5.75 36.421875 -5.703125 36.765625 -5.671875 C 37.109375 -5.648438 37.46875 -5.640625 37.84375 -5.640625 L 39 -5.640625 L 39 -1.15625 Z M 25.21875 -5.640625 C 27.78125 -5.640625 29.585938 -5.90625 30.640625 -6.4375 C 31.703125 -6.96875 32.234375 -7.960938 32.234375 -9.421875 C 32.234375 -10.828125 31.816406 -11.875 30.984375 -12.5625 C 30.160156 -13.257812 28.84375 -13.609375 27.03125 -13.609375 L 25.734375 -13.609375 C 24.472656 -13.609375 23.367188 -13.539062 22.421875 -13.40625 C 21.472656 -13.28125 20.601562 -13.035156 19.8125 -12.671875 C 19.03125 -12.316406 18.304688 -11.816406 17.640625 -11.171875 C 16.984375 -10.523438 16.328125 -9.703125 15.671875 -8.703125 L 13.8125 -5.890625 L 13.953125 -5.640625 Z M 25.21875 -5.640625 "], [0, 3.78873, 409.04, 214.84, "M -1.15625 -4.484375 L 0 -5.640625 L 1.71875 -5.640625 C 2.863281 -5.640625 3.660156 -5.882812 4.109375 -6.375 C 4.554688 -6.863281 4.78125 -7.625 4.78125 -8.65625 L 4.78125 -31.859375 L 9.34375 -31.859375 L 9.34375 -8.65625 C 9.34375 -5.695312 8.757812 -3.519531 7.59375 -2.125 C 6.4375 -0.738281 4.476562 -0.03125 1.71875 0 L -1.15625 0 Z M -1.15625 -4.484375 "], [0, 3.78873, 455.04, 214.84, "M 2.75 -31.859375 L 7.359375 -31.859375 L 7.359375 0 L 2.75 0 Z M 2.75 -31.859375 "], [0, 3.78873, 531.86, 214.84, "M 39.734375 0.515625 C 38.242188 0.515625 37.082031 0.0703125 36.25 -0.8125 C 35.414062 -1.707031 34.84375 -3.085938 34.53125 -4.953125 L 34.3125 -4.953125 C 34.082031 -3.285156 33.515625 -2.039062 32.609375 -1.21875 C 31.703125 -0.40625 30.519531 0 29.0625 0 L 27.125 0 C 26.832031 3.5625 25.6875 6.179688 23.6875 7.859375 C 21.695312 9.535156 18.722656 10.375 14.765625 10.375 C 10.460938 10.375 7.179688 9.363281 4.921875 7.34375 C 2.671875 5.320312 1.546875 2.5 1.546875 -1.125 C 1.546875 -2.382812 1.722656 -3.722656 2.078125 -5.140625 C 2.441406 -6.566406 2.941406 -8.007812 3.578125 -9.46875 L 7.28125 -8.390625 C 6.726562 -7.210938 6.28125 -6.078125 5.9375 -4.984375 C 5.59375 -3.898438 5.421875 -2.898438 5.421875 -1.984375 C 5.421875 -0.00390625 6.101562 1.535156 7.46875 2.640625 C 8.832031 3.753906 10.734375 4.3125 13.171875 4.3125 L 16.359375 4.3125 C 18.679688 4.3125 20.382812 3.8125 21.46875 2.8125 C 22.5625 1.820312 23.109375 0.253906 23.109375 -1.890625 C 23.109375 -2.554688 23.035156 -3.359375 22.890625 -4.296875 C 22.753906 -5.242188 22.554688 -6.320312 22.296875 -7.53125 L 21.5625 -10.9375 L 25.734375 -11.75 L 26.90625 -5.640625 L 30.390625 -5.640625 C 31.710938 -5.640625 32.648438 -5.875 33.203125 -6.34375 C 33.765625 -6.820312 34.046875 -7.664062 34.046875 -8.875 L 34.046875 -11.75 L 38.265625 -11.75 L 38.265625 -8.875 C 38.265625 -7.582031 38.453125 -6.644531 38.828125 -6.0625 C 39.203125 -5.488281 39.847656 -5.203125 40.765625 -5.203125 L 41.375 -5.203125 C 42.195312 -5.203125 42.820312 -5.488281 43.25 -6.0625 C 43.6875 -6.644531 43.90625 -7.582031 43.90625 -8.875 L 43.90625 -13.46875 L 48.125 -13.46875 L 48.125 -8.875 C 48.125 -6.71875 49.203125 -5.640625 51.359375 -5.640625 L 52.984375 -5.640625 L 52.984375 -1.15625 L 51.828125 0 C 49.734375 0 48.125 -0.394531 47 -1.1875 C 45.882812 -1.976562 45.15625 -3.234375 44.8125 -4.953125 L 44.546875 -4.953125 C 44.378906 -3.054688 43.882812 -1.671875 43.0625 -0.796875 C 42.25 0.078125 41.140625 0.515625 39.734375 0.515625 Z M 39.734375 0.515625 "], [0, 3.78873, 732.64, 214.84, "M -1.15625 -4.484375 L 0 -5.640625 L 1.078125 -5.640625 C 3.085938 -5.640625 4.472656 -5.847656 5.234375 -6.265625 C 5.992188 -6.679688 6.375 -7.429688 6.375 -8.515625 C 6.375 -8.984375 6.335938 -9.566406 6.265625 -10.265625 C 6.191406 -10.972656 6.054688 -11.914062 5.859375 -13.09375 L 5.171875 -16.953125 L 9.390625 -17.65625 L 9.984375 -13.78125 C 10.128906 -12.800781 10.242188 -11.84375 10.328125 -10.90625 C 10.410156 -9.976562 10.453125 -9.179688 10.453125 -8.515625 C 10.453125 -5.585938 9.707031 -3.4375 8.21875 -2.0625 C 6.726562 -0.6875 4.347656 0 1.078125 0 L -1.15625 0 Z M 6.28125 -21.609375 C 5.59375 -21.609375 5.023438 -21.8125 4.578125 -22.21875 C 4.128906 -22.632812 3.90625 -23.304688 3.90625 -24.234375 C 3.90625 -25.179688 4.128906 -25.859375 4.578125 -26.265625 C 5.023438 -26.679688 5.59375 -26.890625 6.28125 -26.890625 L 7.015625 -26.890625 C 7.703125 -26.890625 8.265625 -26.679688 8.703125 -26.265625 C 9.148438 -25.859375 9.375 -25.179688 9.375 -24.234375 C 9.375 -23.304688 9.148438 -22.632812 8.703125 -22.21875 C 8.265625 -21.8125 7.703125 -21.609375 7.015625 -21.609375 Z M 6.28125 -21.609375 "], [0, 3.78873, 777.99, 214.84, "M 3.0625 -26.609375 L 7.65625 -26.609375 L 7.65625 0 L 3.0625 0 Z M 0.484375 -33.265625 L 2.203125 -33.265625 L 2.25 -33.4375 C 1.695312 -34.070312 1.421875 -34.832031 1.421875 -35.71875 C 1.421875 -36.894531 1.84375 -37.867188 2.6875 -38.640625 C 3.539062 -39.421875 4.613281 -39.8125 5.90625 -39.8125 C 6.675781 -39.8125 7.441406 -39.640625 8.203125 -39.296875 C 8.960938 -38.953125 9.585938 -38.492188 10.078125 -37.921875 L 8.140625 -35.296875 C 7.484375 -35.984375 6.738281 -36.328125 5.90625 -36.328125 C 5.414062 -36.328125 5.007812 -36.203125 4.6875 -35.953125 C 4.375 -35.710938 4.21875 -35.421875 4.21875 -35.078125 C 4.21875 -34.046875 5.222656 -33.53125 7.234375 -33.53125 L 10.296875 -33.53125 L 10.296875 -30.046875 L 0.484375 -30.046875 Z M 0.484375 -33.265625 "]];

  root.BasairCard = { version: '2.0', W: W, H: H, loadFonts: loadFonts, draw: draw, cropRect: cropRect };
})(typeof window !== 'undefined' ? window : globalThis);
