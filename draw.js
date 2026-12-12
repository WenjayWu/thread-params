/* ============================================================================
 * draw.js — 三张 SVG 工程图：牙型剖面 / 外螺纹侧视 / 端视
 * 全部由 core.js 的计算结果驱动，不写死任何尺寸。
 * ========================================================================== */
(function (root) {
  'use strict';

  var C = root.ThreadCore;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  function len(v, opt) {
    if (v == null || isNaN(v)) return '—';
    return (opt && opt.unit === 'in') ? (v / 25.4).toFixed(4) : v.toFixed(3);
  }

  function unitLabel(opt) { return (opt && opt.unit === 'in') ? 'in' : 'mm'; }

  function txt(x, y, s, cls, anchor) {
    return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" class="' + (cls || 'svg-t') +
      '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + s + '</text>';
  }

  function line(x1, y1, x2, y2, cls, extra) {
    return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) +
      '" y2="' + y2.toFixed(1) + '" class="' + (cls || 'svg-dim') + '"' + (extra || '') + '/>';
  }

  function dimH(x1, x2, y, label, marker) {
    return line(x1, y, x2, y, 'svg-dim', marker) + txt((x1 + x2) / 2, y - 6, label, 'svg-dimt', 'middle');
  }

  function dimV(x, y1, y2, label, side) {
    var t = line(x, y1, x, y2, 'svg-dim', ' marker-start="url(#arr)" marker-end="url(#arr)"');
    t += txt(x + (side === 'left' ? -8 : 8), (y1 + y2) / 2 + 4, label, 'svg-dimt', side === 'left' ? 'end' : 'start');
    return t;
  }

  var DEFS =
    '<defs>' +
    '<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">' +
    '<path d="M0,0 L10,5 L0,10 z" fill="#7f93ab"/></marker>' +
    '<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
    '<line x1="0" y1="0" x2="0" y2="7" stroke="#33465e" stroke-width="1"/></pattern>' +
    '</defs>';

  /* ============================ ① 牙型剖面 ============================ */

  function drawProfile(svg, res, opt) {
    opt = opt || {};
    var W = 760, H = 348;
    var P = res.P, R = res.d / 2, r2 = res.d2 / 2, r1 = res.d1 / 2, h = res.h1;
    var yMin = r1 - 0.42 * P, yMax = R + 0.40 * P;
    var xMin = -1.35 * P, xMax = 1.35 * P;
    var ml = 104, mr = 132, mt = 62, mb = 46;
    var s = Math.min((W - ml - mr) / (xMax - xMin), (H - mt - mb) / (yMax - yMin));
    var ox = ml + ((W - ml - mr) - (xMax - xMin) * s) / 2 - xMin * s;
    var oy = mt + ((H - mt - mb) - (yMax - yMin) * s) / 2;
    function X(x) { return ox + x * s; }
    function Y(r) { return oy + (yMax - r) * s; }

    var out = [DEFS];
    var n = 520, pts = [], i, x, t, r;

    for (i = 0; i <= n; i++) {
      x = xMin + (xMax - xMin) * i / n;
      t = C.profileT(res, ((x / P) % 1 + 1) % 1);
      pts.push([x, R - h * (1 - t)]);
    }

    // 实体
    var dPath = 'M ' + X(pts[0][0]).toFixed(1) + ' ' + Y(yMin).toFixed(1);
    for (i = 0; i < pts.length; i++) dPath += ' L ' + X(pts[i][0]).toFixed(1) + ' ' + Y(pts[i][1]).toFixed(1);
    dPath += ' L ' + X(pts[pts.length - 1][0]).toFixed(1) + ' ' + Y(yMin).toFixed(1) + ' Z';
    out.push('<path d="' + dPath + '" fill="#1a2a3d"/>');
    out.push('<path d="' + dPath + '" fill="url(#hatch)" opacity=".5"/>');

    // 内螺纹轮廓（外移示意间隙）
    var gap = 0.09 * h, ip = 'M ';
    for (i = 0; i <= n; i++) {
      x = xMin + (xMax - xMin) * i / n;
      t = C.profileT(res, ((x / P) % 1 + 1) % 1);
      ip += (i ? ' L ' : '') + X(x).toFixed(1) + ' ' + Y(R - h * (1 - t) + gap).toFixed(1);
    }
    out.push('<path d="' + ip + '" fill="none" stroke="#f0b866" stroke-width="1.5" stroke-dasharray="7 4"/>');
    out.push('<path d="' + ip + ' L ' + X(xMax).toFixed(1) + ' ' + Y(yMax).toFixed(1) +
      ' L ' + X(xMin).toFixed(1) + ' ' + Y(yMax).toFixed(1) + ' Z" fill="url(#hatch)" opacity=".22"/>');

    // 外轮廓
    var lp = '';
    for (i = 0; i < pts.length; i++) lp += (i ? ' L ' : 'M ') + X(pts[i][0]).toFixed(1) + ' ' + Y(pts[i][1]).toFixed(1);
    out.push('<path d="' + lp + '" fill="none" stroke="#7cc4ff" stroke-width="2.2" stroke-linejoin="round"/>');

    // 中径线 / 大径线
    out.push(line(X(xMin), Y(r2), X(xMax), Y(r2), 'svg-center'));
    out.push(line(X(xMin), Y(R), X(xMax), Y(R), 'svg-thin-dash'));

    // 牙型角（标在中间那个牙的牙顶；cx 必须走 X() 换算，不能直接写 0）
    var cx = X(0), cy = Y(R), fl = 0.32 * P * s;
    var ang = (res.angle / 2) * Math.PI / 180;
    out.push(line(cx, cy, cx - Math.sin(ang) * fl, cy + Math.cos(ang) * fl, 'svg-thin'));
    out.push(line(cx, cy, cx + Math.sin(ang) * fl, cy + Math.cos(ang) * fl, 'svg-thin'));
    out.push('<path d="M ' + (cx - 15).toFixed(1) + ' ' + (cy + 21).toFixed(1) +
      ' A 26 26 0 0 0 ' + (cx + 15).toFixed(1) + ' ' + (cy + 21).toFixed(1) +
      '" fill="none" stroke="#9fb3c8" stroke-width="1.1"/>');
    out.push(txt(cx, cy + 45, res.angle + '°', 'svg-ann', 'middle'));

    // 螺距
    out.push(line(X(0), Y(R) - 16, X(0), Y(R + 0.34 * P), 'svg-thin-dash'));
    out.push(line(X(P), Y(R) - 16, X(P), Y(R + 0.34 * P), 'svg-thin-dash'));
    out.push(dimH(X(0), X(P), Y(R + 0.28 * P), 'P = ' + len(P, opt) + ' ' + unitLabel(opt),
      ' marker-start="url(#arr)" marker-end="url(#arr)"'));

    // 牙顶宽
    var b = res.crestWidth;
    out.push(line(X(-b / 2), Y(R) - 4, X(-b / 2), Y(R) - 26, 'svg-thin-dash'));
    out.push(line(X(b / 2), Y(R) - 4, X(b / 2), Y(R) - 26, 'svg-thin-dash'));
    out.push(dimH(X(-b / 2), X(b / 2), Y(R) - 20, 'b = ' + len(b, opt),
      ' marker-start="url(#arr)" marker-end="url(#arr)"'));

    // 牙高（标注放左侧上方，避开右侧直径引线）
    var hx = X(xMax - 0.05 * P);
    out.push(line(X(xMin), Y(R), hx + 8, Y(R), 'svg-thin-dash'));
    out.push(line(X(xMin), Y(r1), hx + 8, Y(r1), 'svg-thin-dash'));
    out.push(line(hx, Y(R), hx, Y(r1), 'svg-dim', ' marker-start="url(#arr)" marker-end="url(#arr)"'));
    out.push(txt(hx - 10, (Y(R) + Y(r1)) / 2 - 18, 'h = ' + len(h, opt), 'svg-dimt', 'end'));

    // 直径引线
    var rows = [['d', res.d, R], ['d₂', res.d2, r2], ['d₁', res.d1, r1]];
    for (i = 0; i < rows.length; i++) {
      out.push(line(X(xMax - 0.06 * P), Y(rows[i][2]), X(xMax) + 30, Y(rows[i][2]), 'svg-leader'));
      out.push(txt(X(xMax) + 34, Y(rows[i][2]) + 4, rows[i][0] + ' = ' + len(rows[i][1], opt), 'svg-lbl', 'start'));
    }

    out.push(txt(ml - 10, H - 12, '纵轴 = 半径方向（向上为外径）· 内螺纹轮廓外移 ' +
      (gap * 1000).toFixed(0) + ' µm 以示意间隙 · 非 1:1', 'svg-note', 'start'));
    out.push(txt(W - 14, H - 12, '基本牙型 · 零公差', 'svg-note', 'end'));

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = out.join('');
  }

  /* ============================ ② 外螺纹侧视 ============================ */

  function drawSide(svg, res, opt) {
    opt = opt || {};
    var W = 430, H = 300;
    var nPitch = 5;
    var L = nPitch * res.P;
    var R = res.d / 2, r1 = res.d1 / 2;
    var ml = 34, mr = 92, mt = 52, mb = 42;
    var s = Math.min((W - ml - mr) / L, (H - mt - mb) / res.d);
    var x0 = ml + ((W - ml - mr) - L * s) / 2;
    var cy = mt + (H - mt - mb) / 2;
    var Rp = R * s, r1p = r1 * s, xe = x0 + L * s;

    var out = [DEFS];
    out.push('<rect x="' + x0.toFixed(1) + '" y="' + (cy - Rp).toFixed(1) + '" width="' + (L * s).toFixed(1) +
      '" height="' + (2 * Rp).toFixed(1) + '" fill="#1a2a3d" stroke="#7cc4ff" stroke-width="2" rx="1"/>');
    out.push(line(x0, cy - r1p, xe, cy - r1p, 'svg-thin'));
    out.push(line(x0, cy + r1p, xe, cy + r1p, 'svg-thin'));

    // 牙距刻线
    for (var k = 0; k <= nPitch; k++) {
      var xx = x0 + k * res.P * s;
      out.push(line(xx, cy - Rp, xx, cy - Rp + Math.min(Rp * 0.42, 9), 'svg-thin'));
      out.push(line(xx, cy + Rp, xx, cy + Rp - Math.min(Rp * 0.42, 9), 'svg-thin'));
    }

    // 螺距尺寸（标注合并成一行，避免与 P 字母叠字）
    var px1 = x0 + 1 * res.P * s, px2 = x0 + 2 * res.P * s;
    out.push(line(px1, cy - Rp - 6, px1, cy - Rp - 26, 'svg-thin-dash'));
    out.push(line(px2, cy - Rp - 6, px2, cy - Rp - 26, 'svg-thin-dash'));
    out.push(dimH(px1, px2, cy - Rp - 20, 'P = ' + len(res.P, opt) + ' ' + unitLabel(opt),
      ' marker-start="url(#arr)" marker-end="url(#arr)"'));

    // 直径
    out.push(line(xe, cy - Rp, xe + 24, cy - Rp, 'svg-leader'));
    out.push(line(xe, cy + Rp, xe + 24, cy + Rp, 'svg-leader'));
    out.push(dimV(xe + 24, cy - Rp, cy + Rp, 'd = ' + len(res.d, opt), 'right'));

    out.push(txt(x0, cy + Rp + 26, nPitch + ' 个牙距示意 · 右旋', 'svg-note', 'start'));
    out.push(txt(W - 12, H - 10, res.taper ? '锥度 1:16（直径沿轴向变化）' : '平行螺纹（无锥度）', 'svg-note', 'end'));

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = out.join('');
  }

  /* ============================ ③ 端视 ============================ */

  function drawEnd(svg, res, opt) {
    opt = opt || {};
    var W = 430, H = 300;
    var cx = W / 2, cy = H / 2 - 8;
    var R = res.d / 2, r2 = res.d2 / 2, r1 = res.d1 / 2;
    var s = 92 / Math.max(R, 1e-6);

    var out = [DEFS];
    out.push(line(cx - 118, cy, cx + 118, cy, 'svg-center'));
    out.push(line(cx, cy - 118, cx, cy + 118, 'svg-center'));
    out.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (R * s).toFixed(1) +
      '" fill="none" stroke="#7cc4ff" stroke-width="2"/>');
    out.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (r2 * s).toFixed(1) +
      '" fill="none" stroke="#9fb3c8" stroke-width="1.1" stroke-dasharray="10 3 2 3"/>');
    out.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (r1 * s).toFixed(1) +
      '" fill="none" stroke="#7cc4ff" stroke-width="1.1"/>');

    var items = [['d', res.d, R], ['d₂', res.d2, r2], ['d₁', res.d1, r1]];
    for (var i = 0; i < items.length; i++) {
      var ang = -Math.PI / 2 - 0.42 - i * 0.40;
      var px = cx + Math.cos(ang) * items[i][2] * s;
      var py = cy + Math.sin(ang) * items[i][2] * s;
      var lx = cx + Math.cos(ang) * 128, ly = cy + Math.sin(ang) * 128;
      out.push(line(px, py, lx, ly, 'svg-leader'));
      out.push(txt(lx + (i === 2 ? -6 : 4), ly, items[i][0] + ' = ' + len(items[i][1], opt),
        'svg-note', i === 2 ? 'end' : 'start'));
    }
    out.push(txt(cx, H - 12, '右旋（顺时针旋入）· 三径关系', 'svg-note', 'middle'));

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = out.join('');
  }

  /* ======================== ④ 扫描切除刀口（SolidWorks） ======================== */

  function drawCut(svg, res, opt) {
    opt = opt || {};
    var W = 760, H = 352;
    var c = res.cut;
    var beta = c.angle / 2 * Math.PI / 180;
    var out = [DEFS];
    var panels = [
      { x: 18, w: 356, round: false, title: '方案 A · 平底梯形', sub: '好建模，牙底是平的' },
      { x: 386, w: 356, round: true, title: '方案 B · 圆角牙底', sub: '贴基本牙型，牙底是圆弧' }
    ];
    var yTop = 78, areaH = 168, areaW = 210;

    for (var k = 0; k < panels.length; k++) {
      var pn = panels[k];
      var s = Math.min(areaW / c.wTop, areaH / Math.max(c.depth, 1e-6));
      var cx = pn.x + pn.w / 2 - 6;
      var halfTop = c.wTop / 2 * s;
      var halfBot = c.wBot / 2 * s;
      var D = c.depth * s;
      var yRoot = yTop + D;
      var rp = c.rRoot * s;

      // 母体材料（斜线示意）
      out.push('<rect x="' + (cx - halfTop - 44).toFixed(1) + '" y="' + (yTop - 13).toFixed(1) +
        '" width="' + (2 * halfTop + 88).toFixed(1) + '" height="' + (D + 39).toFixed(1) +
        '" fill="url(#hatch)" opacity=".4" rx="3"/>');

      // 刀口轮廓（被切掉的那块）
      var p = 'M ' + (cx - halfTop).toFixed(1) + ' ' + yTop.toFixed(1) + ' ';
      if (!pn.round) {
        p += 'L ' + (cx - halfBot).toFixed(1) + ' ' + yRoot.toFixed(1) + ' ';
        p += 'L ' + (cx + halfBot).toFixed(1) + ' ' + yRoot.toFixed(1) + ' ';
      } else {
        var yC = yRoot - rp, n = 22, i, th, px, py;
        p += 'L ' + (cx - rp * Math.cos(beta)).toFixed(1) + ' ' + (yC + rp * Math.sin(beta)).toFixed(1) + ' ';
        for (i = 1; i <= n; i++) {
          th = (Math.PI - beta) - (Math.PI - 2 * beta) * i / n;
          px = cx + rp * Math.cos(th);
          py = yC + rp * Math.sin(th);
          p += 'L ' + px.toFixed(1) + ' ' + py.toFixed(1) + ' ';
        }
      }
      p += 'L ' + (cx + halfTop).toFixed(1) + ' ' + yTop.toFixed(1) + ' Z';
      out.push('<path d="' + p + '" fill="#20405f" stroke="#7cc4ff" stroke-width="2.2" stroke-linejoin="round"/>');

      // 大径线 / 牙底线
      out.push(line(cx - halfTop - 40, yTop, cx + halfTop + 34, yTop, 'svg-thin-dash'));
      out.push(line(cx - halfTop - 40, yRoot, cx + halfTop + 34, yRoot, 'svg-thin-dash'));

      // 槽口宽
      out.push(dimH(cx - halfTop, cx + halfTop, yTop - 22,
        'w = ' + len(c.wTop, opt), ' marker-start="url(#arr)" marker-end="url(#arr)"'));

      // 槽深（标签压在尺寸线下端，避免右侧越界）
      var dimX = cx + halfTop + 18;
      out.push(line(dimX, yTop, dimX, yRoot, 'svg-dim', ' marker-start="url(#arr)" marker-end="url(#arr)"'));
      out.push(txt(dimX + 6, yRoot + 16, 'h₃ = ' + len(c.depth, opt), 'svg-dimt', 'start'));

      // 槽底宽 / 牙底圆角
      if (!pn.round) {
        out.push(line(cx - halfBot, yRoot + 6, cx - halfBot, yRoot + 22, 'svg-leader'));
        out.push(line(cx + halfBot, yRoot + 6, cx + halfBot, yRoot + 22, 'svg-leader'));
        out.push(dimH(cx - halfBot, cx + halfBot, yRoot + 20,
          'b = ' + len(c.wBot, opt), ' marker-start="url(#arr)" marker-end="url(#arr)"'));
      } else {
        out.push(txt(cx, yRoot - 26, 'R = ' + len(c.rRoot, opt), 'svg-dimt', 'middle'));
        out.push(line(cx + 16, yRoot - 22, cx + rp * Math.cos(Math.PI / 3),
          yC + rp * Math.sin(Math.PI / 3), 'svg-leader'));
      }

      // 牙型角
      var ax = cx - halfTop, ay = yTop;
      out.push(line(ax, ay, ax + 44, ay, 'svg-thin'));
      out.push(line(ax, ay, ax + 44 * Math.sin(beta), ay + 44 * Math.cos(beta), 'svg-thin'));
      out.push('<path d="M ' + (ax + 27).toFixed(1) + ' ' + ay.toFixed(1) +
        ' A 27 27 0 0 1 ' + (ax + 27 * Math.sin(beta)).toFixed(1) + ' ' + (ay + 27 * Math.cos(beta)).toFixed(1) +
        '" fill="none" stroke="#f0b866" stroke-width="1.2"/>');
      out.push(txt(ax + 42, ay + 30, c.angle + '°', 'svg-ann', 'start'));

      // 面板标题
      out.push(txt(cx, yRoot + 36, pn.title, 'svg-lbl', 'middle'));
      out.push(txt(cx, yRoot + 52, pn.sub, 'svg-note', 'middle'));
    }

    out.push(txt(18, H - 10,
      (res.model === 'npt'
        ? '刀口 = 牙槽：按 0.8P 牙高，顶边落在大径 d 圆上（锥螺纹取基准平面处）· 螺旋线基准直径 = '
        : '刀口 = 牙槽：顶边落在大径 d 圆上，底边落在牙底 d₃ 圆上 · 螺旋线基准直径 = ') +
      len(c.helixDia, opt) + ' ' + unitLabel(opt) + ' · 非 1:1', 'svg-note', 'start'));

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = out.join('');
  }

  /* ============================ 合并导出 ============================ */

  /* 图内文字/线宽。app.js 会把这段注入页面 <head>，导出 SVG 时原样内联，
     两边共用这一份，改这里就行。 */
  var SVG_CSS =
    '.svg-t{fill:#e3edf8;font:15px "Segoe UI",system-ui,sans-serif}' +
    '.svg-dim{stroke:#a9bccf;stroke-width:1}' +
    '.svg-dimt{fill:#d3e2f2;font:13.5px "Segoe UI",system-ui,sans-serif}' +
    '.svg-ann{fill:#f6c877;font:15px "Segoe UI",system-ui,sans-serif}' +
    '.svg-lbl{fill:#dcebff;font:15px "Segoe UI",system-ui,sans-serif}' +
    '.svg-note{fill:#aec1d4;font:13px "Segoe UI",system-ui,sans-serif}' +
    '.svg-thin{stroke:#8ba2b9;stroke-width:1}' +
    '.svg-thin-dash{stroke:#7d94ac;stroke-width:1;stroke-dasharray:4 4}' +
    '.svg-center{stroke:#7d94ac;stroke-width:1;stroke-dasharray:12 3 2 3}' +
    '.svg-leader{stroke:#8ba2b9;stroke-width:1}';

  function combineSVG(list, title) {
    if (!Array.isArray(list)) {          // 兼容旧写法 (a, b, c, title)
      var args = Array.prototype.slice.call(arguments);
      title = args.pop();
      list = args;
    }
    function inner(svg) {
      var vb = (svg.getAttribute('viewBox') || '0 0 760 348').split(/\s+/).map(Number);
      return { body: svg.innerHTML, w: vb[2], h: vb[3] };
    }
    var parts = list.map(inner);

    // 版式与页面一致：① 剖面独占一行，② 刀口独占一行（宽图），③④ 并排
    var rows = [[parts[0]]];
    if (parts.length >= 4) {
      rows.push([parts[1]]);
      rows.push([parts[2], parts[3]]);
    } else if (parts.length === 3) {
      rows.push([parts[1], parts[2]]);
    } else if (parts.length === 2) {
      rows.push([parts[1]]);
    }

    var gap = 22, pad = 24;
    var W = 0;
    rows.forEach(function (r) {
      var w = 0, h = 0;
      r.forEach(function (p) { w += p.w; h = Math.max(h, p.h); });
      r.maxH = h;
      W = Math.max(W, w + gap * (r.length - 1));
    });
    W += pad * 2;
    var H = 52;
    rows.forEach(function (r) { H += r.maxH + gap; });
    H += 26;

    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H +
      '" viewBox="0 0 ' + W + ' ' + H + '">';
    s += '<style>' + SVG_CSS + '</style>';
    s += '<rect width="100%" height="100%" fill="#0f141b"/>';
    s += '<text x="24" y="34" fill="#e8f1ff" font-size="20" font-family="Segoe UI, Microsoft YaHei, sans-serif">' +
      esc(title) + '</text>';
    var y = 52;
    rows.forEach(function (r) {
      var x = pad;
      r.forEach(function (p) {
        s += '<g transform="translate(' + x + ',' + y + ')">' + p.body + '</g>';
        x += p.w + gap;
      });
      y += r.maxH + gap;
    });
    s += '<text x="24" y="' + (H - 16) + '" fill="#8fa3ba" font-size="11" font-family="Segoe UI, sans-serif">' +
      '基本尺寸（零公差）· 非 1:1 · 数据源 ISO 261/68-1 · ASME B1.1 · ISO 228-1 · ISO 7-1 · ASME B1.20.1</text>';
    s += '</svg>';
    return s;
  }

  root.ThreadDraw = {
    drawProfile: drawProfile,
    drawSide: drawSide,
    drawEnd: drawEnd,
    drawCut: drawCut,
    combineSVG: combineSVG,
    SVG_CSS: SVG_CSS,
    len: len
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
