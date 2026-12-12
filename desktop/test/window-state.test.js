/* ============================================================================
 * window-state 单测：默认位置、越界回退、最小尺寸、序列化往返、坏数据。
 * 运行：node desktop/test/window-state.test.js
 * ========================================================================== */
'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const S = require('../window-state');

const AREA = { x: 0, y: 0, width: 1707, height: 928 };
let passed = 0;
let failed = 0;

function ok(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ok  ' + name);
  } catch (err) {
    failed += 1;
    console.log('  FAIL ' + name + ' — ' + err.message);
  }
}

console.log('window-state');

ok('首次启动贴右缘、顶部留边，尺寸 860×900', () => {
  const b = S.defaultBounds(AREA);
  assert.deepStrictEqual(b, { x: 1707 - 860 - 16, y: 12, width: 860, height: 900 });
});

ok('工作区比默认窗口小时收进工作区', () => {
  const b = S.defaultBounds({ x: 0, y: 0, width: 600, height: 700 });
  assert.strictEqual(b.width, 600);
  assert.strictEqual(b.height, 700);
  assert.ok(b.x >= 0, 'x 不应为负');
});

ok('没有存档时用默认位置', () => {
  assert.deepStrictEqual(S.resolve(null, AREA), S.defaultBounds(AREA));
});

ok('损坏数据（字段类型不对）回退默认', () => {
  assert.deepStrictEqual(S.resolve({ x: 'a', y: 1, width: 2, height: 3 }, AREA), S.defaultBounds(AREA));
});

ok('窗口被拖到屏幕外时回退默认', () => {
  const saved = { x: 5000, y: 4000, width: 700, height: 800 };
  assert.deepStrictEqual(S.resolve(saved, AREA), S.defaultBounds(AREA));
});

ok('过小尺寸抬到最小值', () => {
  const b = S.resolve({ x: 100, y: 100, width: 300, height: 300 }, AREA);
  assert.strictEqual(b.width, S.MIN_WIDTH);
  assert.strictEqual(b.height, S.MIN_HEIGHT);
});

ok('正常尺寸原样恢复', () => {
  const saved = { x: 300, y: 200, width: 640, height: 820 };
  assert.deepStrictEqual(S.resolve(saved, AREA), saved);
});

ok('只露出一点点也算越界，回退默认', () => {
  const saved = { x: AREA.width - 50, y: 100, width: 700, height: 800 };
  assert.deepStrictEqual(S.resolve(saved, AREA), S.defaultBounds(AREA));
});

ok('保存与读取往返一致', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-state-'));
  const file = path.join(dir, 'window-state.json');
  const bounds = { x: 10, y: 20, width: 720, height: 900 };
  assert.strictEqual(S.save(file, bounds), true);
  assert.deepStrictEqual(S.load(file), bounds);
  fs.rmSync(dir, { recursive: true, force: true });
});

ok('读取不存在的文件返回 null', () => {
  assert.strictEqual(S.load(path.join(os.tmpdir(), 'tp-missing-' + Date.now() + '.json')), null);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
