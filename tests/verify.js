/* ============================================================================
 * tests/verify.js — 数值校验（node tests/verify.js）
 * 期望值取自公开标准表：ISO 724、ASME B1.1、ISO 228-1、ASME B1.20.1
 * ========================================================================== */
'use strict';

const path = require('path');
const Data = require(path.join(__dirname, '..', 'data.js'));
const Core = require(path.join(__dirname, '..', 'core.js'));

let pass = 0, fail = 0;
const fails = [];

function close(actual, expected, tol, label) {
  const ok = Math.abs(actual - expected) <= tol;
  if (ok) pass++;
  else { fail++; fails.push(`${label}: got ${actual.toFixed(4)}, want ${expected} (±${tol})`); }
}
function ok(cond, label) {
  if (cond) pass++;
  else { fail++; fails.push(label); }
}

/* ---------- 1. 公制 ISO 724 基本尺寸 ---------- */
const metricGolden = [
  [1, 0.25, 0.838, 0.729],
  [2, 0.4, 1.740, 1.567],
  [3, 0.5, 2.675, 2.459],
  [4, 0.7, 3.545, 3.242],
  [5, 0.8, 4.480, 4.134],
  [6, 1.0, 5.350, 4.917],
  [8, 1.25, 7.188, 6.647],
  [10, 1.5, 9.026, 8.376],
  [12, 1.75, 10.863, 10.106],
  [16, 2.0, 14.701, 13.835],
  [20, 2.5, 18.376, 17.294],
  [24, 3.0, 22.051, 20.752]
];
for (const [d, P, d2, d1] of metricGolden) {
  const r = Core.compute(Core.metricSpec(d, P, P));
  close(r.d2, d2, 0.0015, `M${d}×${P} 中径`);
  close(r.d1, d1, 0.0015, `M${d}×${P} 小径`);
}

/* ---------- 2. d1 / d3 必须分开，不能混成一个「小径」 ---------- */
{
  const r = Core.compute(Core.metricSpec(6, 1, 1));
  close(r.d1, 4.917, 0.001, 'M6 d1');
  close(r.d3, 4.773, 0.001, 'M6 d3');
  ok(r.d1 - r.d3 > 0.13 && r.d1 - r.d3 < 0.15, 'M6 d1−d3 应约 0.144');
}

/* ---------- 3. 公制表健全性 ---------- */
for (const row of Data.METRIC) {
  const d = row[0], c = row[1];
  const r = Core.compute(Core.metricSpec(d, c, c));
  ok(r.d2 < d && r.d1 < r.d2 && r.d1 > 0, `M${d} 尺寸单调性`);
  ok(r.designation === 'M' + Core.trimNum(d), `M${d} 粗牙代号不带螺距`);
  for (const f of row.slice(2)) {
    ok(f < c, `M${d} 细牙 ${f} 应小于粗牙 ${c}`);
  }
}

/* ---------- 4. 细牙代号 ---------- */
{
  const r = Core.compute(Core.metricSpec(8, 1, 1.25));
  ok(r.designation === 'M8×1', 'M8×1 代号');
}

/* ---------- 5. 统一螺纹 ASME B1.1 ---------- */
const unifiedGolden = [
  ['#6', 0.138, 32, 0.11770, 0.10417],
  ['1/4', 0.25, 20, 0.21752, 0.19587],
  ['1/2', 0.5, 13, 0.45003, 0.41672]
];
for (const [label, dIn, tpi, d2, d1] of unifiedGolden) {
  const r = Core.compute(Core.unifiedSpec(label, dIn, tpi, 'UNC'));
  close(r.d2 / 25.4, d2, 0.00015, `UN ${label}-${tpi} 中径`);
  close(r.d1 / 25.4, d1, 0.00015, `UN ${label}-${tpi} 小径`);
}
{
  const r = Core.compute(Core.unifiedSpec('#10', 0.19, 32, 'UNF'));
  ok(r.designation === '#10-32 UNF', '10-32 UNF 代号');
}

/* ---------- 6. 管螺纹 G（ISO 228-1） ---------- */
const bspGolden = [
  ['1/8', 28, 9.728, 9.147, 8.566],
  ['1/2', 14, 20.955, 19.793, 18.631],
  ['1', 11, 33.249, 31.770, 30.291],
  ['3', 11, 87.884, 86.405, 84.927]
];
for (const [label, tpi, d, d2, d1] of bspGolden) {
  const r = Core.compute(Core.bspSpec(label, d, tpi, 10, false, null));
  close(r.d2, d2, 0.002, `G${label} 中径`);
  close(r.d1, d1, 0.002, `G${label} 小径`);
  ok(r.angle === 55, `G${label} 牙型角应 55°`);
}

/* ---------- 7. 管螺纹 G/R 同尺寸、锥度不同 ---------- */
{
  const g = Core.compute(Core.bspSpec('1/8', 9.728, 28, 4.0, false, 8.6));
  const rr = Core.compute(Core.bspSpec('1/8', 9.728, 28, 4.0, true, 8.8));
  close(g.d2, rr.d2, 1e-9, 'G/R 同规格中径应一致');
  ok(g.taper === 0 && Math.abs(rr.taper - 1 / 32) < 1e-12, 'G 平行 / R 锥 1:16');
}

/* ---------- 8. NPT 表自洽：中径沿 1:16 锥度变化 ---------- */
for (const row of Data.NPT) {
  const label = row[0], L1 = row[2], E1 = row[3], L2 = row[4], E2 = row[5], L4 = row[6];
  close((E2 - E1) / (L2 - L1), 1 / 16, 0.004, `NPT ${label} 锥度自洽`);
  ok(L4 > L2 && L2 > L1, `NPT ${label} 长度次序`);
}
{
  const r = Core.compute(Core.nptSpec(Data.NPT[1], false)); // 1/8 NPT
  ok(r.npt && Math.abs(r.npt.E1 - 0.3736 * 25.4) < 0.01, 'NPT 1/8 基准中径');
  ok(r.d1 > 0 && r.d1 < r.d2, 'NPT 小径小于中径');
}

/* ---------- 9. 牙型采样与标注宽度 ---------- */
{
  const r = Core.compute(Core.metricSpec(8, 1.25, 1.25));
  const pts = Core.profilePoints(r, 240);
  close(Math.max(...pts.map(p => p[1])), 4, 0.01, 'M8 牙顶半径');
  close(Math.min(...pts.map(p => p[1])), r.d1 / 2, 0.01, 'M8 牙底半径');
  close(r.crestWidth, 0.15625, 1e-9, 'M8 牙顶宽 = P/8');
  close(r.rootWidth, 0.3125, 1e-9, 'M8 牙底宽 = P/4');
}

/* ---------- 10. 每个规格条目都能算出来 ---------- */
{
  let n = 0;
  for (let i = 0; i < Data.METRIC.length; i++) {
    const r = Data.METRIC[i];
    for (const p of [r[1]].concat(r.slice(2))) {
      const res = Core.compute(Core.metricSpec(r[0], p, r[1]));
      if (!(isFinite(res.d2) && isFinite(res.d1) && res.d1 > 0)) { fail++; fails.push(`M${r[0]}×${p} 计算失败`); }
      else n++;
    }
  }
  for (const [label, dIn, u, f, e] of Data.UNIFIED) {
    [u, f, e].forEach((tpi, k) => {
      if (!tpi) return;
      const res = Core.compute(Core.unifiedSpec(label, dIn, tpi, ['UNC', 'UNF', 'UNEF'][k]));
      if (!(isFinite(res.d2) && res.d1 > 0)) { fail++; fails.push(`UN ${label}-${tpi} 计算失败`); }
      else n++;
    });
  }
  for (const row of Data.BSP) {
    [false, true].forEach(t => {
      const res = Core.compute(Core.bspSpec(row[0], row[1], row[2], row[3], t, null));
      if (!(isFinite(res.d2) && res.d1 > 0)) { fail++; fails.push(`BSP ${row[0]} 计算失败`); }
      else n++;
    });
  }
  ok(n > 180, `应能算出全部规格条目（实际 ${n} 条）`);
}

/* ---------- 11. SolidWorks 扫描切除刀口 ---------- */
{
  const r = Core.compute(Core.metricSpec(6, 1, 1));          // M6×1
  const c = r.cut;
  close(c.wTop, 0.875, 0.001, 'M6×1 槽口宽 = 0.875P');
  close(c.depth, 0.61343, 0.001, 'M6×1 槽深 = 0.61343P');
  close(c.wBot, 0.16667, 0.001, 'M6×1 槽底宽 = 0.16667P');
  close(c.rRoot, 0.14434, 0.0005, 'M6×1 牙底圆角 = H/6');
  close(c.helixDia, 5.38657, 0.001, 'M6×1 螺旋线基准直径 = d − 槽深');
  close(c.wTop + c.crestFlat, 1.0, 1e-9, '槽口宽 + 牙顶宽 = P');
  close(r.d - 2 * c.depth, r.d3, 1e-9, '槽底正好落在 d₃ 圆上');
}
{
  const g = Core.compute(Core.bspSpec('1/8', 9.728, 28, 4.0, false, 8.6));   // 55°
  close(g.cut.rRoot / g.P, 0.13733, 0.0005, 'G1/8 牙底圆角 = 0.1373P（惠氏圆弧）');
  ok(g.cut.angle === 55, 'G1/8 刀口牙型角 55°');
}
{
  const n = Core.compute(Core.nptSpec(Data.NPT[1], false));
  close(n.cut.depth / n.P, 0.8, 0.001, 'NPT 刀口槽深 = 0.8P');
  close(n.cut.crestFlat, n.cut.wBot, 1e-9, 'NPT 牙顶宽 = 牙底宽');
  ok(n.cut.rRoot === 0, 'NPT 平底，不给圆角');
}
{
  // 全部规格：刀口参数必须有限、为正、槽底窄于槽口
  const specs = [];
  for (const row of Data.METRIC) {
    for (const p of [row[1]].concat(row.slice(2))) specs.push(Core.metricSpec(row[0], p, row[1]));
  }
  for (const [label, dIn, u, f, e] of Data.UNIFIED) {
    [u, f, e].forEach((tpi, k) => {
      if (tpi) specs.push(Core.unifiedSpec(label, dIn, tpi, ['UNC', 'UNF', 'UNEF'][k]));
    });
  }
  for (const row of Data.BSP) {
    [false, true].forEach(t => specs.push(Core.bspSpec(row[0], row[1], row[2], row[3], t, null)));
  }
  for (const row of Data.NPT) {
    [false, true].forEach(f => specs.push(Core.nptSpec(row, f)));
  }

  let bad = 0;
  for (const s of specs) {
    const res = Core.compute(s), c = res.cut;
    const good = c && isFinite(c.wTop) && isFinite(c.depth) && isFinite(c.wBot) &&
      isFinite(c.rRoot) && isFinite(c.helixDia) &&
      c.wTop > 0 && c.depth > 0 && c.wBot >= 0 && c.wBot < c.wTop && c.helixDia > 0;
    if (!good) { bad++; fails.push('刀口参数非法: ' + res.designation); }
  }
  ok(bad === 0, `全部 ${specs.length} 条规格刀口参数自洽`);
}

console.log(`\n通过 ${pass} 项，失败 ${fail} 项`);
if (fail) {
  console.log('\n失败明细：');
  fails.forEach(f => console.log('  ✗ ' + f));
  process.exit(1);
}
console.log('全部校验通过 ✓');
