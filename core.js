/* ============================================================================
 * core.js — 螺纹几何计算内核（无 DOM，可被 Node require 做校验）
 * ----------------------------------------------------------------------------
 * 基本牙型（ISO 68-1 / ASME B1.1）：
 *   H = P / (2·tan(θ/2))
 *   60°：H = 0.866025P，d2 = d − 3/4·H，d1 = d − 5/4·H，牙高 h = 5/8·H
 *   55°：H = 0.960491P，d2 = d − 2/3·H，d1 = d − 4/3·H，牙高 h = 2/3·H
 * 外螺纹牙底另给 d3 = d − 1.226869P（ISO 965-1 设计值），与内螺纹 d1 区分。
 * 全部为基本尺寸（零公差）。
 * ========================================================================== */
(function (root) {
  'use strict';

  var MM = 25.4;
  var SQRT3_2 = Math.sqrt(3) / 2;
  var DEG = Math.PI / 180;

  function frac(x) { return x - Math.floor(x); }

  /* ---------------- 基本牙型 ---------------- */

  function isoDims(d, P) {
    var H = SQRT3_2 * P;
    return {
      model: 'iso', angle: 60, H: H,
      h1: 0.625 * H,
      d2: d - 0.75 * H,
      d1: d - 1.25 * H,
      d3: d - 1.226869 * P
    };
  }

  function whitDims(d, P) {
    var H = P / (2 * Math.tan(27.5 * DEG));
    return {
      model: 'whitworth', angle: 55, H: H,
      h1: (2 / 3) * H,
      d2: d - (2 / 3) * H,
      d1: d - (4 / 3) * H,
      d3: d - (4 / 3) * H
    };
  }

  /* ---------------- 规格构造 ---------------- */

  function makeSpec(o) {
    return {
      family: o.family,
      familyLabel: o.familyLabel || '',
      standard: o.standard || '',
      designation: o.designation || '',
      model: o.model,
      d: o.d,
      P: o.P,
      tpi: o.tpi || (o.P ? MM / o.P : null),
      taper: o.taper || 0,
      npt: o.npt || null,
      bsp: o.bsp || null,
      tapDrill: o.tapDrill == null ? null : o.tapDrill,
      notes: o.notes || []
    };
  }

  function metricSpec(d, P, coarse) {
    var isCoarse = Math.abs(P - coarse) < 1e-9;
    return makeSpec({
      family: 'metric',
      familyLabel: '公制 ISO',
      standard: 'ISO 261 / ISO 68-1',
      designation: 'M' + trimNum(d) + (isCoarse ? '' : '×' + trimNum(P)),
      model: 'iso',
      d: d, P: P
    });
  }

  function unifiedSpec(label, dIn, tpi, seriesLabel) {
    return makeSpec({
      family: 'unified',
      familyLabel: '统一螺纹',
      standard: 'ASME B1.1',
      designation: label + '-' + tpi + ' ' + seriesLabel,
      model: 'iso',
      d: dIn * MM,
      P: MM / tpi,
      tpi: tpi
    });
  }

  function bspSpec(label, dMm, tpi, gauge, taper, tapDrill) {
    return makeSpec({
      family: taper ? 'bspt' : 'bspp',
      familyLabel: taper ? '管螺纹 R（锥）' : '管螺纹 G（平行）',
      standard: taper ? 'ISO 7-1' : 'ISO 228-1',
      designation: (taper ? 'R' : 'G') + ' ' + label,
      model: 'whitworth',
      d: dMm,
      P: MM / tpi,
      tpi: tpi,
      taper: taper ? 1 / 32 : 0,
      bsp: { gauge: gauge, label: label },
      tapDrill: tapDrill,
      notes: taper
        ? ['R 系列锥度 1:16，表中大径为基准平面处尺寸，沿轴向每 16 mm 直径变化 1 mm。']
        : ['G 系列为平行螺纹，尺寸即大径；密封靠端面或 O 圈，不靠牙侧。']
    });
  }

  function nptSpec(row, dryseal) {
    var label = row[0], tpi = row[1], L1 = row[2], E1 = row[3],
      L2 = row[4], E2 = row[5], L4 = row[6], D = row[7], drill = row[8];
    return makeSpec({
      family: dryseal ? 'nptf' : 'npt',
      familyLabel: dryseal ? 'NPTF 干密封' : 'NPT 锥管螺纹',
      standard: dryseal ? 'ASME B1.20.3' : 'ASME B1.20.1',
      designation: (dryseal ? 'NPTF ' : 'NPT ') + label,
      model: 'npt',
      d: D * MM,
      P: MM / tpi,
      tpi: tpi,
      taper: 1 / 32,
      npt: { L1: L1, E1: E1, L2: L2, E2: E2, L4: L4, D: D, drill: drill, label: label },
      tapDrill: drill,
      notes: dryseal
        ? ['NPTF 与 NPT 基本牙型尺寸相同，靠牙顶/牙底过盈实现干密封。']
        : ['NPT 采用 ASME B1.20.1 表值（L1/E1/L2/E2/L4 均为英寸），不做公式外推。']
    });
  }

  /* ---------------- 扫描切除刀口（SolidWorks 建模用） ----------------
   * 刀口 = 外螺纹的「牙槽」截面：顶边落在大径圆 d 上，底边落在牙底 d3 上。
   *   槽口宽 wTop = P − 牙顶宽 b
   *   槽深 h3   = (d − d3) / 2        （ISO：0.61343P；55°：0.64033P；NPT：0.8P）
   *   槽底宽 wBot = wTop − 2·h3·tan(α/2)
   *   圆角 r     = 与两侧牙侧相切的最大圆弧（ISO 为 H/6 = 0.14434P）
   * 螺旋线基准直径 D_h = d − h3：轮廓深度的中点落在螺旋线上时，
   * 顶边正好在大径、底边正好在 d3，扫描切除得到的就是基本牙型。
   * ------------------------------------------------------------------ */

  function cutProfile(res) {
    var P = res.P;
    var beta = (res.angle / 2) * DEG;
    var t = Math.tan(beta);
    var depth, crestFlat;

    if (res.model === 'npt') {
      depth = res.h1;                       // 0.8P：NPT 牙高
      crestFlat = Math.max(P - 2 * depth * t, 0) / 2;   // 顶/底等宽
    } else if (res.model === 'whitworth') {
      depth = (res.d - res.d3) / 2;          // 2H/3 = 0.64033P
      crestFlat = P / 6;
    } else {
      depth = (res.d - res.d3) / 2;          // 0.61343P，到外螺纹牙底 d3
      crestFlat = 0.125 * P;                 // 牙顶宽 b = P/8
    }

    var wTop = P - crestFlat;
    var wBot = Math.max(wTop - 2 * depth * t, 0);
    // 与两侧牙侧相切、最低点落在 d3 上的圆弧半径（60° 即 H/6 = 0.14434P；
    // 55° 即 0.13733P，与 BS 84 的惠氏圆弧一致）。NPT 为平底，不给圆弧。
    var rRoot = res.model === 'npt'
      ? 0
      : (wBot / 2) * Math.cos(beta) / (1 - Math.sin(beta));

    return {
      angle: res.angle,
      halfAngle: res.angle / 2,
      depth: depth,
      crestFlat: crestFlat,
      wTop: wTop,
      wBot: wBot,
      rRoot: rRoot,
      helixDia: res.d - depth,
      turnsPer: 1 / P
    };
  }

  /* ---------------- 计算 ---------------- */

  function compute(spec) {
    var d = spec.d, P = spec.P, r;

    if (spec.model === 'npt') {
      var n = spec.npt;
      var h = 0.8 * P;                 // mm
      var hIn = 0.8 / (spec.tpi || (MM / P));    // 同一牙高换算成英寸（NPT 表值是英寸）
      r = {
        model: 'npt', angle: 60, H: SQRT3_2 * P, h1: h,
        d2: n.E1 * MM,
        d1: (n.E1 - 2 * hIn) * MM,
        d3: (n.E1 - 2 * hIn) * MM
      };
      r.npt = {
        E1: n.E1 * MM, E2: n.E2 * MM,
        L1: n.L1 * MM, L2: n.L2 * MM, L4: n.L4 * MM,
        D: n.D * MM,
        dSmall: (n.D - n.L4 / 16) * MM,
        taper: 1 / 16
      };
    } else {
      r = spec.model === 'whitworth' ? whitDims(d, P) : isoDims(d, P);
    }

    var out = {
      spec: spec,
      family: spec.family,
      familyLabel: spec.familyLabel,
      standard: spec.standard,
      designation: spec.designation,
      model: r.model,
      angle: r.angle,
      d: d, P: P,
      tpi: spec.tpi || MM / P,
      H: r.H,
      h1: r.h1,
      d2: r.d2,
      d1: r.d1,
      d3: r.d3,
      taper: spec.taper || 0,
      npt: r.npt || null,
      notes: (spec.notes || []).slice()
    };

    out.tapDrill = spec.tapDrill != null ? spec.tapDrill : d - P;
    out.drillSug = Math.round(out.tapDrill * 10) / 10;
    out.crestWidth = out.model === 'whitworth' ? P / 6 : 0.125 * P;
    out.rootWidth = out.model === 'whitworth' ? P / 6 : 0.25 * P;
    out.cut = cutProfile(out);

    if (out.model === 'whitworth') {
      out.notes.push('55° 惠氏牙型牙顶/牙底为圆弧，d1 为基本值，实际牙底更饱满。');
    }
    if (out.d2 <= 0 || out.d1 <= 0) {
      out.notes.push('警告：牙距相对大径过大，几何已退化。');
    }
    return out;
  }

  /* ---------------- 牙型轮廓 ---------------- */

  function profileTISO(phase) {
    var x = phase > 0.5 ? phase - 1 : phase;
    var ax = Math.abs(x);
    if (ax <= 0.0625) return 1;
    if (ax >= 0.375) return 0;
    return 1 - (ax - 0.0625) / 0.3125;
  }

  function profileTWhit(phase) {
    var x = phase > 0.5 ? phase - 1 : phase;
    var ax = Math.abs(x);
    var flat = 0.0868;
    if (ax <= flat) return 1;
    if (ax >= 0.5 - flat) return 0;
    return 1 - (ax - flat) / (0.5 - 2 * flat);
  }

  function profileT(res, phase) {
    return res.model === 'whitworth' ? profileTWhit(phase) : profileTISO(phase);
  }

  function profilePoints(res, samples) {
    samples = samples || 64;
    var P = res.P, R = res.d / 2, h = res.h1;
    var pts = [];
    for (var i = 0; i <= samples; i++) {
      var x = -0.5 + i / samples;
      var t = profileT(res, frac(x + 1));
      pts.push([x * P, R - h * (1 - t)]);
    }
    return pts;
  }

  /* ---------------- 小工具 ---------------- */

  var COARSE = {
    1: 0.25, 1.2: 0.25, 1.4: 0.3, 1.6: 0.35, 1.8: 0.35, 2: 0.4, 2.2: 0.45,
    2.5: 0.45, 3: 0.5, 3.5: 0.6, 4: 0.7, 4.5: 0.75, 5: 0.8, 6: 1.0, 7: 1.0,
    8: 1.25, 9: 1.25, 10: 1.5, 11: 1.5, 12: 1.75, 14: 2.0, 16: 2.0, 18: 2.5,
    20: 2.5, 22: 2.5, 24: 3.0, 27: 3.0, 30: 3.5, 33: 3.5, 36: 4.0, 39: 4.0,
    42: 4.5, 45: 4.5, 48: 5.0, 52: 5.0, 56: 5.5, 60: 5.5, 64: 6.0
  };

  function coarseOf(d) { return COARSE[Math.round(d * 100) / 100] || null; }

  function trimNum(x) {
    return String(Math.round(x * 1000) / 1000);
  }

  var Core = {
    MM: MM,
    isoDims: isoDims,
    whitDims: whitDims,
    metricSpec: metricSpec,
    unifiedSpec: unifiedSpec,
    bspSpec: bspSpec,
    nptSpec: nptSpec,
    compute: compute,
    cutProfile: cutProfile,
    profileT: profileT,
    profilePoints: profilePoints,
    coarseOf: coarseOf,
    trimNum: trimNum
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.ThreadCore = Core;
})(typeof globalThis !== 'undefined' ? globalThis : this);
