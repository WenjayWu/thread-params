/* ============================================================================
 * tests/svg-smoke.js — 不依赖浏览器，检查三张图能否正常生成
 * 用法：node tests/svg-smoke.js
 * 检查项：坐标无 NaN/undefined、viewBox 正确、字符串长度合理
 * ========================================================================== */
'use strict';

const path = require('path');
const Data = require(path.join(__dirname, '..', 'data.js'));
const Core = require(path.join(__dirname, '..', 'core.js'));
globalThis.ThreadCore = Core;
require(path.join(__dirname, '..', 'draw.js'));
const Draw = globalThis.ThreadDraw;

function fakeSvg() {
  return {
    attrs: {},
    innerHTML: '',
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; }
  };
}

/* text / line 的坐标是否落在 viewBox 之内（容差 6px，给箭头和描边留量） */
function boundsFails(svg) {
  const vb = (svg.attrs.viewBox || '').split(/\s+/).map(Number);
  const W = vb[2], H = vb[3];
  const bad = [];
  if (!isFinite(W) || !isFinite(H)) return ['viewBox 不可解析'];

  let m;
  // 文字宽度粗估：中文按 12px、西文数字按 6.6px 一个字，用来抓标注溢出边界
  const estW = (s) => {
    let w = 0;
    for (const ch of s) w += ch.charCodeAt(0) > 255 ? 12 : 6.6;
    return w;
  };
  const t = /<text([^>]*)>([^<]*)<\/text>/g;
  const attr = (s, n) => {
    const mm = s.match(new RegExp('\\b' + n + '="([^"]*)"'));
    return mm ? mm[1] : null;
  };
  while ((m = t.exec(svg.innerHTML))) {
    const x = parseFloat(attr(m[1], 'x')), y = parseFloat(attr(m[1], 'y'));
    const anchor = attr(m[1], 'text-anchor') || 'start';
    const str = m[2] || '';
    const w = estW(str);
    const x0 = anchor === 'middle' ? x - w / 2 : (anchor === 'end' ? x - w : x);
    const x1 = x0 + w;
    if (x0 < -6 || x1 > W + 6 || y < -6 || y > H + 6) {
      bad.push(`text「${str}」(${x0.toFixed(0)}..${x1.toFixed(0)},${y})`);
    }
  }
  const l = /<line[^>]*\bx1="(-?[\d.]+)"[^>]*\by1="(-?[\d.]+)"[^>]*\bx2="(-?[\d.]+)"[^>]*\by2="(-?[\d.]+)"/g;
  while ((m = l.exec(svg.innerHTML))) {
    const xs = [+m[1], +m[3]], ys = [+m[2], +m[4]];
    for (let i = 0; i < 2; i++) {
      if (xs[i] < -6 || xs[i] > W + 6 || ys[i] < -6 || ys[i] > H + 6) bad.push(`line(${xs[i]},${ys[i]})`);
    }
  }
  return bad;
}

const cases = [
  ['M3', Core.metricSpec(3, 0.5, 0.5)],
  ['M8', Core.metricSpec(8, 1.25, 1.25)],
  ['M8x1', Core.metricSpec(8, 1, 1.25)],
  ['M20', Core.metricSpec(20, 2.5, 2.5)],
  ['M64', Core.metricSpec(64, 6, 6)],
  ['#10-32UNF', Core.unifiedSpec('#10', 0.19, 32, 'UNF')],
  ['G1/8', Core.bspSpec('1/8', 9.728, 28, 4, false, 8.6)],
  ['R1/2', Core.bspSpec('1/2', 20.955, 14, 8.2, true, 19.1)],
  ['NPT1/16', Core.nptSpec(Data.NPT[0], false)],
  ['NPT1/8', Core.nptSpec(Data.NPT[1], false)],
  ['NPT2', Core.nptSpec(Data.NPT[9], false)]
];

let pass = 0, fail = 0;
const fails = [];

for (const [label, spec] of cases) {
  const res = Core.compute(spec);
  for (const unit of ['mm', 'in']) {
    const a = fakeSvg(), b = fakeSvg(), c = fakeSvg(), d = fakeSvg();
    try {
      Draw.drawProfile(a, res, { unit });
      Draw.drawSide(b, res, { unit });
      Draw.drawEnd(c, res, { unit });
      Draw.drawCut(d, res, { unit });
    } catch (e) {
      fail++; fails.push(`${label}(${unit}) 抛错: ${e.message}`); continue;
    }
    for (const [name, svg] of [['剖面', a], ['侧视', b], ['端视', c], ['刀口', d]]) {
      const h = svg.innerHTML;
      const vb = svg.attrs.viewBox || '';
      const bad = /NaN|undefined|Infinity/.test(h);
      // 去掉十六进制颜色，避免 #33465e 被当成坐标数字
      const plain = h.replace(/#[0-9a-fA-F]{3,8}/g, ' ');
      const nums = (plain.match(/-?\d+\.?\d*/g) || []).map(Number);
      const huge = nums.some(n => Math.abs(n) > 20000);
      const outside = boundsFails(svg);
      if (!h || bad || huge || outside.length || !/^0 0 \d+ \d+$/.test(vb)) {
        fail++;
        fails.push(`${label} ${name}(${unit}): len=${h.length} NaN/undef=${bad} huge=${huge} viewBox="${vb}"` +
          (outside.length ? ' 越界: ' + outside.slice(0, 3).join(',') : ''));
      } else pass++;
    }
  }
}

/* 合并导出 */
try {
  const res = Core.compute(Core.metricSpec(8, 1.25, 1.25));
  const svgs = [fakeSvg(), fakeSvg(), fakeSvg(), fakeSvg()];
  Draw.drawProfile(svgs[0], res, { unit: 'mm' });
  Draw.drawSide(svgs[1], res, { unit: 'mm' });
  Draw.drawEnd(svgs[2], res, { unit: 'mm' });
  Draw.drawCut(svgs[3], res, { unit: 'mm' });
  const combined = Draw.combineSVG(svgs, 'M8');
  const groups = (combined.match(/<g transform=/g) || []).length;
  if (combined.startsWith('<svg') && combined.includes('</svg>') && !/NaN/.test(combined) && groups === 4) pass++;
  else { fail++; fails.push(`combineSVG 输出异常（<g> 数量 ${groups}，应为 4）`); }
} catch (e) {
  fail++; fails.push('combineSVG 抛错: ' + e.message);
}

console.log(`\nSVG 冒烟测试：通过 ${pass} 项，失败 ${fail} 项`);
if (fail) {
  fails.forEach(f => console.log('  ✗ ' + f));
  process.exit(1);
}
console.log('四张图在全部样例下均正常生成、无坐标越界 ✓');
