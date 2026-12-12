/* ============================================================================
 * smoke.js — 应用级冒烟：拉起真实窗口自检后退出，输出逐项 pass/fail
 * 用法：node desktop/smoke.js
 * ========================================================================== */
'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const exe = path.join(process.env.LOCALAPPDATA || '', 'ThreadParamsApp', 'electron', 'electron.exe');
const appDir = __dirname;
const out = path.join(os.tmpdir(), 'tp-smoke-' + Date.now() + '.json');

if (!fs.existsSync(exe)) {
  console.error('找不到运行时：' + exe);
  process.exit(1);
}

const child = spawn(exe, [appDir, '--smoke'], {
  env: Object.assign({}, process.env, { TP_SMOKE_OUT: out }),
  stdio: 'inherit'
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
