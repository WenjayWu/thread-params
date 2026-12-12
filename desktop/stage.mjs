/* ============================================================================
 * stage.mjs — 把根目录的单文件构建产物复制进 desktop/renderer/
 * electron-builder 以 extraResources 把它打到安装包（asar 之外）：
 *   resources/renderer/thread-params.html
 * 用法：node stage.mjs
 * ========================================================================== */
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', 'thread-params.html');
const outDir = join(here, 'renderer');
const out = join(outDir, 'thread-params.html');

if (!existsSync(src)) {
  console.error('找不到 thread-params.html —— 先在仓库根目录运行：node build.mjs');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(src, out);
console.log(`已暂存 renderer/thread-params.html（${(statSync(out).size / 1024).toFixed(1)} KB）`);
