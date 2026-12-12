/* ============================================================================
 * smoke.js — 应用级冒烟：拉起真实窗口自检后退出，输出逐项 pass/fail
 * 用法：node desktop/smoke.js
 * ========================================================================== */
'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/* 运行时来源：
   1. TP_ELECTRON 环境变量 —— 运行时被系统完整性标签挡住时，指定一份可执行的副本；
   2. node_modules 里的 electron —— npm install 之后各平台通用。 */
function resolveElectron() {
  if (process.env.TP_ELECTRON) return process.env.TP_ELECTRON;
  try {
    const p = require('electron');
    if (typeof p === 'string' && p) return p;
  } catch (err) {
    /* 未安装 electron：交给下面的报错分支 */
  }
  return '';
}

const exe = resolveElectron();
const appDir = __dirname;
const out = path.join(os.tmpdir(), 'tp-smoke-' + Date.now() + '.json');

if (!exe || !fs.existsSync(exe)) {
  console.error('找不到 Electron 运行时：' + (exe || '(未安装)'));
  console.error('请先在本目录执行 npm install，或用环境变量 TP_ELECTRON 指定 electron 可执行文件。');
  process.exit(1);
}

const child = spawn(exe, [appDir, '--smoke'], {
  env: Object.assign({}, process.env, { TP_SMOKE_OUT: out }),
  stdio: 'inherit'
});

child.on('error', function (err) {
  console.error('启动 Electron 失败：' + err.message);
  process.exit(1);
});

child.on('exit', function () {
  if (!fs.existsSync(out)) {
    console.error('冒烟没有产出结果文件');
    process.exit(1);
  }
  const report = JSON.parse(fs.readFileSync(out, 'utf8'));
  report.results.forEach(function (r) {
    console.log((r.pass ? '  ok  ' : '  FAIL') + ' ' + r.name + (r.detail ? ' — ' + r.detail : ''));
  });
  const passed = report.results.filter(function (r) { return r.pass; }).length;
  const failed = report.results.length - passed;
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  fs.rmSync(out, { force: true });
  process.exit(report.ok ? 0 : 1);
});
