/* ============================================================================
 * app.js — 界面装配
 * 左：规格列表（公制 / 气动常用 / 全部）  右：三张图 + 参数表
 * ========================================================================== */
(function () {
  'use strict';

  var D = window.ThreadData;
  var C = window.ThreadCore;
  var Draw = window.ThreadDraw;
  var $ = function (id) { return document.getElementById(id); };

  /* 气动常用 16 个规格（M5/M6、10-32UNF、G1/8~1/2、R1/8~1/2、NPT1/16~1/2） */
  var GAS_IDS = ['m12', 'm13', 'unf-8', 'g1', 'g2', 'g3', 'g4',
    'r1', 'r2', 'r3', 'r4', 'n0', 'n1', 'n2', 'n3', 'n4'];

  var state = {
    tab: 'metric',
    series: 'all',
    q: '',
    unit: 'mm',
    sel: { t: 'metric', i: 15, p: 1.25 }
  };

  var DEFS = [];

  /* ------------------------------ 规格表 ------------------------------ */

  function buildDefs() {
    var i;

    D.METRIC.forEach(function (r, i) {
      DEFS.push({
        id: 'm' + i, series: 'metric',
        label: 'M' + C.trimNum(r[0]),
        sub: '粗牙 ' + r[1].toFixed(2),
        gasLabel: 'M' + C.trimNum(r[0]) + '×' + C.trimNum(r[1]),
        sel: { t: 'metric', i: i, p: r[1] }
      });
    });

    [['unc', 2], ['unf', 3], ['unef', 4]].forEach(function (pair) {
      var key = pair[0], col = pair[1];
      D.UNIFIED.forEach(function (r, i) {
        if (!r[col]) return;
        DEFS.push({
          id: key + '-' + i, series: key,
          label: (r[0].charAt(0) === '#' ? r[0] : r[0] + '"') + '-' + r[col],
          sub: key.toUpperCase(),
          gasLabel: r[0].replace('#', '') + '-' + r[col] + ' UNF',
          sel: { t: 'unified', i: i, series: key }
        });
      });
    });

    D.BSP.forEach(function (r, i) {
      DEFS.push({
        id: 'g' + i, series: 'bspp',
        label: 'G ' + r[0], sub: '平行',
        gasLabel: 'G' + r[0],
        sel: { t: 'bsp', i: i, r: false }
      });
      DEFS.push({
        id: 'r' + i, series: 'bspt',
        label: 'R ' + r[0], sub: '锥 1:16',
        gasLabel: 'R' + r[0],
        sel: { t: 'bsp', i: i, r: true }
      });
    });

    D.NPT.forEach(function (r, i) {
      DEFS.push({
        id: 'n' + i, series: 'npt',
        label: 'NPT ' + r[0], sub: r[1] + ' TPI',
        gasLabel: 'NPT ' + r[0],
        sel: { t: 'npt', i: i, f: false }
      });
      DEFS.push({
        id: 'nf' + i, series: 'nptf',
        label: 'NPTF ' + r[0], sub: '干密封',
        gasLabel: 'NPTF ' + r[0],
        sel: { t: 'npt', i: i, f: true }
      });
    });

    DEFS.forEach(function (d) {
      d.gas = GAS_IDS.indexOf(d.id) >= 0;
      d.spec = buildSpec(d.sel);
      d.res = C.compute(d.spec);
    });
  }

  function buildSpec(sel) {
    var r, col;
    if (sel.t === 'metric') {
      r = D.METRIC[sel.i];
      return C.metricSpec(r[0], sel.p, r[1]);
    }
    if (sel.t === 'unified') {
      r = D.UNIFIED[sel.i];
      col = { unc: 2, unf: 3, unef: 4 }[sel.series];
      return C.unifiedSpec(r[0], r[1], r[col], sel.series.toUpperCase());
    }
    if (sel.t === 'bsp') {
      r = D.BSP[sel.i];
      return C.bspSpec(r[0], r[1], r[2], r[3], !!sel.r, sel.r ? r[5] : r[4]);
    }
    if (sel.t === 'npt') {
      r = D.NPT[sel.i];
      return C.nptSpec(r, !!sel.f);
    }
    throw new Error('unknown sel');
  }

  function selKey(sel) {
    return [sel.t, sel.i, sel.p || 0, sel.series || '', sel.r ? 1 : 0, sel.f ? 1 : 0].join('|');
  }

  /* ------------------------------ 格式化 ------------------------------ */

  function L(v) {
    if (v == null || isNaN(v)) return '—';
    return state.unit === 'in' ? (v / 25.4).toFixed(4) : v.toFixed(3);
  }

  function U() { return state.unit === 'in' ? 'in' : 'mm'; }

  function tpiText(res) {
    var t = 25.4 / res.P;
    return Math.abs(t - Math.round(t)) < 0.06 ? String(Math.round(t)) : t.toFixed(1);
  }

  /* ------------------------------ 列表 ------------------------------ */

  function visibleDefs() {
    var base;
    if (state.tab === 'gas') base = DEFS.filter(function (d) { return d.gas; });
    else if (state.tab === 'metric') base = DEFS.filter(function (d) { return d.series === 'metric'; });
    else base = DEFS.filter(function (d) { return state.series === 'all' || d.series === state.series; });

    if (state.q) {
      var q = state.q.toLowerCase();
      base = base.filter(function (d) {
        var hay = (d.label + ' ' + d.sub + ' ' + d.res.designation + ' ' +
          (d.gasLabel || '') + ' ' + d.res.familyLabel).toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }
    return base;
  }

  function rowLabel(d) {
    if (state.tab === 'gas') return d.gasLabel;
    return d.label;
  }

  function renderList() {
    var list = visibleDefs();
    var key = selKey(state.sel);
    var html = '<thead><tr><th>规格</th><th>d</th><th>P</th><th>TPI</th><th>d₂</th><th>d₁</th><th>底孔</th></tr></thead><tbody>';

    list.forEach(function (d) {
      var on = selKey(d.sel) === key ? ' class="is-on"' : '';
      var r = d.res;
      html += '<tr data-id="' + d.id + '"' + on + '>' +
        '<td class="spec">' + rowLabel(d) + '<i>' + d.sub + '</i></td>' +
        '<td>' + L(r.d) + '</td>' +
        '<td>' + L(r.P) + '</td>' +
        '<td>' + tpiText(r) + '</td>' +
        '<td>' + L(r.d2) + '</td>' +
        '<td>' + L(r.d1) + '</td>' +
        '<td>' + L(r.tapDrill) + '</td>' +
        '</tr>';
    });
    html += '</tbody>';
    $('list').innerHTML = html;

    $('list').querySelectorAll('tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function () {
        var id = tr.getAttribute('data-id');
        var def = DEFS.filter(function (x) { return x.id === id; })[0];
        if (!def) return;
        state.sel = JSON.parse(JSON.stringify(def.sel));
        renderAll();
      });
    });

    $('count').textContent = list.length + ' 条';
    fillCompact();
  }

  /* ------------------------------ 紧凑栏（窄窗） ------------------------------ */

  var SERIES_LABEL = {
    metric: '公制 M', unc: 'UNC', unf: 'UNF', unef: 'UNEF',
    bspp: '管螺纹 G', bspt: '管螺纹 R', npt: 'NPT', nptf: 'NPTF'
  };

  function fillCompact() {
    var sel = $('cspec');
    if (!sel) return;
    var list = visibleDefs();
    var key = selKey(state.sel);
    var html = '';
    var group = null;

    list.forEach(function (d) {
      if (state.tab === 'all' && d.series !== group) {
        if (group) html += '</optgroup>';
        group = d.series;
        html += '<optgroup label="' + (SERIES_LABEL[group] || group) + '">';
      }
      var on = selKey(d.sel) === key ? ' selected' : '';
      html += '<option value="' + d.id + '"' + on + '>' +
        rowLabel(d) + ' · ' + d.sub + '</option>';
    });
    if (group) html += '</optgroup>';
    sel.innerHTML = html;
  }

  function syncTabs() {
    document.querySelectorAll('.tab, .ctab').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-tab') === state.tab);
    });
    var series = $('series');
    if (series) series.hidden = state.tab !== 'all';
  }

  function initPin() {
    var btn = $('btnPin');
    var api = window.desktop;
    if (!btn || !api || typeof api.isPinned !== 'function') return;

    function paint(on) {
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.title = on ? '已置顶：点击取消置顶' : '未置顶：点击置顶';
    }

    btn.hidden = false;
    api.isPinned().then(paint).catch(function () {});
    btn.addEventListener('click', function () {
      api.isPinned()
        .then(function (on) { return api.setPinned(!on); })
        .then(paint)
        .catch(function () {});
    });
  }

  /* ------------------------------ 详情 ------------------------------ */

  function renderDetail() {
    var spec = buildSpec(state.sel);
    var res = C.compute(spec);
    state.res = res;

    $('designation').textContent = res.designation;
    $('subtitle').textContent = res.familyLabel + ' · ' + res.standard;
    $('unitTag').textContent = '单位 ' + U();

    renderPitchPicker();

    var chips = [
      ['大径 d', L(res.d)],
      ['中径 d₂', L(res.d2)],
      ['小径 d₁', L(res.d1)],
      ['底孔', L(res.tapDrill)]
    ];
    $('chips').innerHTML = chips.map(function (c) {
      return '<div class="kpi"><b>' + c[1] + '</b><span>' + c[0] + '</span></div>';
    }).join('');

    renderParams(res);

    Draw.drawProfile($('svgProfile'), res, { unit: state.unit });
    Draw.drawSide($('svgSide'), res, { unit: state.unit });
    Draw.drawEnd($('svgEnd'), res, { unit: state.unit });
    Draw.drawCut($('svgCut'), res, { unit: state.unit });
  }

  function renderPitchPicker() {
    var box = $('pitchPick');
    if (state.sel.t !== 'metric') { box.hidden = true; return; }
    box.hidden = false;
    var r = D.METRIC[state.sel.i];
    var pitches = [r[1]].concat(r.slice(2));
    var sel = $('pitch');
    var html = '';
    pitches.forEach(function (p) {
      var label = (Math.abs(p - r[1]) < 1e-9 ? '粗牙 ' : '细牙 ') + p.toFixed(2);
      html += '<option value="' + p + '"' + (Math.abs(p - state.sel.p) < 1e-9 ? ' selected' : '') + '>' + label + '</option>';
    });
    sel.innerHTML = html;
  }

  function renderParams(res) {
    var rows = [];
    function sec(t) { rows.push({ sec: t }); }
    function row(k, v, note) { rows.push({ k: k, v: v, note: note || '' }); }

    sec('基本尺寸');
    row('大径 d', L(res.d), '公称直径');
    row('中径 d₂', L(res.d2), '配合与量规基准');
    row('小径 d₁', L(res.d1), '内螺纹基本值');
    row('外螺纹小径 d₃', L(res.d3), res.model === 'npt' ? '按 0.8P 牙高推算' : '牙底，ISO 965 设计值');
    row('螺距 P', L(res.P), '相邻同侧牙距离');
    row('牙数', tpiText(res) + ' TPI', '每英寸牙数');
    row('牙型角 α', res.angle + '°', res.model === 'whitworth' ? '惠氏圆弧牙顶' : '60° 截平');
    row('理论三角高 H', L(res.H), '未截顶的 V 形高');
    row('牙高 h', L(res.h1), '径向');
    row('牙顶宽 b', L(res.crestWidth), res.model === 'whitworth' ? '≈ P/6' : '= P/8');

    sec('加工参考');
    row('底孔', L(res.tapDrill), res.spec.tapDrill != null ? '标准表值' : '≈ d − P，约 75% 啮合');
    row('就近钻头', L(res.drillSug), '按 0.1 取整');

    sec('扫描切除刀口（SolidWorks）');
    row('槽口宽 w', L(res.cut.wTop), '= P − 牙顶宽');
    row('槽深 h₃', L(res.cut.depth), res.model === 'npt' ? '0.8P 牙高' : '顶边在大径 d，底边在 d₃');
    row('槽底宽 b′', L(res.cut.wBot), res.model === 'npt' ? 'NPT 平底' : '平底梯形方案');
    row('牙底圆角 R', res.cut.rRoot ? L(res.cut.rRoot) : '—',
      res.model === 'npt' ? '平底，不取圆角' : '圆角方案，与两侧牙侧相切');
    row('螺旋线基准直径', L(res.cut.helixDia), '轮廓深度中线过此圆');
    row('螺旋线螺距 / 圈数', L(res.P) + ' / 长度÷P', '扫描切除路径');

    if (res.spec.bsp) {
      sec('管螺纹基准');
      row('基准长度', L(res.spec.bsp.gauge), 'ISO 228 / ISO 7');
      row('锥度', res.taper ? '1 : 16' : '平行', res.taper ? 'R 系列，半角 1.79°' : 'G 系列');
    }

    if (res.npt) {
      sec('NPT 表值（ASME B1.20.1 / 英寸）');
      row('基准平面中径 E1', L(res.npt.E1), '距小端 L1');
      row('有效末端中径 E2', L(res.npt.E2), '距小端 L2');
      row('手拧合长度 L1', L(res.npt.L1), '');
      row('有效螺纹长 L2', L(res.npt.L2), '');
      row('螺纹总长 L4', L(res.npt.L4), '小端 → 大端');
      row('小端大径', L(res.npt.dSmall), 'D − L4/16');
      row('锥度', '1 : 16', '半角 1.79°');
    }

    sec('来源');
    row('标准', res.standard, '');

    var html = '';
    rows.forEach(function (r) {
      if (r.sec) html += '<tr class="sec"><td colspan="3">' + r.sec + '</td></tr>';
      else html += '<tr><td class="k">' + r.k + '</td><td class="v">' + r.v + '</td><td class="n">' + r.note + '</td></tr>';
    });
    $('params').innerHTML = html;

    var notes = res.notes.slice();
    notes.push('表中全部为基本尺寸（零公差），未含 6g/6H、2A/2B 等公差带。');
    notes.push('d₁ 是内螺纹小径，d₃ 是外螺纹牙底，两者相差约 0.144P，不要混用。');
    notes.push('② 刀口只针对外螺纹（螺栓/螺杆）。做螺母时轮廓是镜像，基准圆换成 d₁，牙顶宽也不同，别直接照抄这张图。');
    if (res.taper) {
      notes.push('这是锥螺纹：刀口要沿锥面扫掠（沿轴向每 16 mm 直径变化 1 mm），图中尺寸取基准平面处的直径。');
    }
    $('notes').innerHTML = notes.map(function (n) { return '<li>' + n + '</li>'; }).join('');
  }

  /* ------------------------------ 交互 ------------------------------ */

  function renderAll() {
    renderList();
    renderDetail();
  }

  function bind() {
    document.querySelectorAll('.tab, .ctab').forEach(function (b) {
      b.addEventListener('click', function () {
        state.tab = b.getAttribute('data-tab');
        syncTabs();
        renderList();
      });
    });

    function applySearch(value) {
      state.q = value.trim();
      if ($('q').value !== value) $('q').value = value;
      if ($('cq').value !== value) $('cq').value = value;
      renderList();
    }

    $('q').addEventListener('input', function (e) { applySearch(e.target.value); });
    $('cq').addEventListener('input', function (e) { applySearch(e.target.value); });

    $('series').addEventListener('change', function (e) {
      state.series = e.target.value;
      renderList();
    });

    $('cspec').addEventListener('change', function (e) {
      var def = DEFS.filter(function (x) { return x.id === e.target.value; })[0];
      if (!def) return;
      state.sel = JSON.parse(JSON.stringify(def.sel));
      renderAll();
    });

    $('pitch').addEventListener('change', function (e) {
      state.sel.p = parseFloat(e.target.value);
      renderAll();
    });

    document.querySelectorAll('.seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.seg-btn').forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        state.unit = b.getAttribute('data-unit');
        renderAll();
      });
    });

    $('btnPrint').addEventListener('click', function () { window.print(); });

    setupExport();
  }

  function fillSeries() {
    var opts = [
      ['all', '全部系列'],
      ['metric', '公制 M'],
      ['unc', 'UNC'],
      ['unf', 'UNF'],
      ['unef', 'UNEF'],
      ['bspp', '管螺纹 G'],
      ['bspt', '管螺纹 R'],
      ['npt', 'NPT'],
      ['nptf', 'NPTF']
    ];
    $('series').innerHTML = opts.map(function (o) {
      return '<option value="' + o[0] + '">' + o[1] + '</option>';
    }).join('');
  }

  /* 图内文字/尺寸线的样式只有一份（draw.js 里的 SVG_CSS），页面和导出共用 */
  function injectSvgCss() {
    if (document.querySelector('style[data-svg-css]')) return;
    var st = document.createElement('style');
    st.setAttribute('data-svg-css', '1');
    st.textContent = Draw.SVG_CSS;
    document.head.appendChild(st);
  }

  /* ------------------------------ 导出 ------------------------------ */

  function exportName(ext) {
    var d = (state.res && state.res.designation) || 'thread';
    return 'thread-' + d.replace(/[^\w.-]+/g, '_') + '.' + ext;
  }

  function downloadBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  function combinedSVGText() {
    return Draw.combineSVG(
      [$('svgProfile'), $('svgCut'), $('svgSide'), $('svgEnd')],
      state.res.designation
    );
  }

  function rasterizeCombined(cb) {
    var svg = combinedSVGText();
    var blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var img = new Image();
    img.onload = function () {
      var targetW = 2400;
      var scale = Math.max(1, targetW / img.width);
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0f141b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      cb(canvas);
    };
    img.onerror = function () { URL.revokeObjectURL(url); };
    img.src = url;
  }

  /* 基线 TIFF（未压缩 RGB，300 dpi），不依赖第三方库 */
  function encodeTiff(canvas) {
    var w = canvas.width;
    var h = canvas.height;
    var px = canvas.getContext('2d').getImageData(0, 0, w, h).data;

    var entries = 13;
    var ifdOffset = 8;
    var auxBits = ifdOffset + 2 + entries * 12 + 4;
    var auxX = auxBits + 6;
    var auxY = auxX + 8;
    var dataOffset = auxY + 8;
    var dataSize = w * h * 3;

    var buffer = new ArrayBuffer(dataOffset + dataSize);
    var view = new DataView(buffer);
    var bytes = new Uint8Array(buffer);

    view.setUint16(0, 0x4949, true);
    view.setUint16(2, 42, true);
    view.setUint32(4, ifdOffset, true);

    var p = ifdOffset;
    view.setUint16(p, entries, true);
    p += 2;

    function short(tag, value) {
      view.setUint16(p, tag, true);
      view.setUint16(p + 2, 3, true);
      view.setUint32(p + 4, 1, true);
      view.setUint16(p + 8, value, true);
      view.setUint16(p + 10, 0, true);
      p += 12;
    }
    function long(tag, value) {
      view.setUint16(p, tag, true);
      view.setUint16(p + 2, 4, true);
      view.setUint32(p + 4, 1, true);
      view.setUint32(p + 8, value, true);
      p += 12;
    }
    function offsetEntry(tag, type, count, offset) {
      view.setUint16(p, tag, true);
      view.setUint16(p + 2, type, true);
      view.setUint32(p + 4, count, true);
      view.setUint32(p + 8, offset, true);
      p += 12;
    }

    long(256, w);
    long(257, h);
    offsetEntry(258, 3, 3, auxBits);
    short(259, 1);
    short(262, 2);
    long(273, dataOffset);
    short(277, 3);
    long(278, h);
    long(279, dataSize);
    offsetEntry(282, 5, 1, auxX);
    offsetEntry(283, 5, 1, auxY);
    short(284, 1);
    short(296, 2);
    view.setUint32(p, 0, true);

    view.setUint16(auxBits, 8, true);
    view.setUint16(auxBits + 2, 8, true);
    view.setUint16(auxBits + 4, 8, true);
    view.setUint32(auxX, 300, true);
    view.setUint32(auxX + 4, 1, true);
    view.setUint32(auxY, 300, true);
    view.setUint32(auxY + 4, 1, true);

    var o = dataOffset;
    for (var i = 0; i < w * h; i++) {
      var s = i * 4;
      bytes[o++] = px[s];
      bytes[o++] = px[s + 1];
      bytes[o++] = px[s + 2];
    }

    return new Blob([buffer], { type: 'image/tiff' });
  }

  function exportPdf() {
    var name = exportName('pdf');
    if (window.desktop && typeof window.desktop.exportPdf === 'function') {
      window.desktop.exportPdf(name).catch(function () {});
    } else {
      window.print();
    }
  }

  function handleExport(fmt) {
    if (fmt === 'pdf') { exportPdf(); return; }

    if (fmt === 'svg') {
      downloadBlob(new Blob([combinedSVGText()], { type: 'image/svg+xml;charset=utf-8' }), exportName('svg'));
      return;
    }

    rasterizeCombined(function (canvas) {
      if (fmt === 'png') {
        canvas.toBlob(function (b) { if (b) downloadBlob(b, exportName('png')); }, 'image/png');
      } else if (fmt === 'jpg') {
        canvas.toBlob(function (b) { if (b) downloadBlob(b, exportName('jpg')); }, 'image/jpeg', 0.95);
      } else if (fmt === 'tif') {
        downloadBlob(encodeTiff(canvas), exportName('tif'));
      }
    });
  }

  function setupExport() {
    var btn = $('btnExport');
    var menu = $('exportMenu');
    if (!btn || !menu) return;

    function close() {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
      btn.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
    });

    menu.addEventListener('click', function (e) {
      var item = e.target.closest('button[data-fmt]');
      if (!item) return;
      close();
      handleExport(item.getAttribute('data-fmt'));
    });

    document.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  function init() {
    buildDefs();
    fillSeries();
    injectSvgCss();
    bind();
    syncTabs();
    initPin();
    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
