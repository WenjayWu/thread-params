/* ============================================================================
 * build.mjs — 把 index.html + styles.css + 四个 js 内联成一个单文件
 * 用法：node build.mjs
 * ========================================================================== */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(root, f), 'utf8');

const html = read('index.html');
const css = read('styles.css');
const js = ['data.js', 'core.js', 'draw.js', 'app.js']
  .map((f) => `/* ==== ${f} ==== */\n` + read(f))
  .join('\n\n');

let out = html.replace(
  '<link rel="stylesheet" href="styles.css">',
  `<style>\n${css}\n</style>`
);

const startTag = '<script src="data.js"></script>';
const endTag = '</script>';
const start = out.indexOf(startTag);
const appTagAt = out.indexOf('<script src="app.js">');
const end = out.indexOf(endTag, appTagAt) + endTag.length;

if (start < 0 || appTagAt < 0) throw new Error('找不到脚本引用块');
out = out.slice(0, start) + `<script>\n${js}\n</script>` + out.slice(end);

const target = join(root, 'thread-params.html');
writeFileSync(target, out, 'utf8');

const kb = (Buffer.byteLength(out, 'utf8') / 1024).toFixed(1);
console.log(`已生成 thread-params.html（${kb} KB，单文件、无外部依赖）`);
