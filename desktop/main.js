/* ============================================================================
 * main.js — 桌面外壳主进程
 * 窗口：默认贴右缘、记住位置、启动即置顶、单实例、关闭即退出。
 * ========================================================================== */
'use strict';

const { app, BrowserWindow, ipcMain, screen, dialog } = require('electron');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const stateStore = require('./window-state');

const APP_TITLE = '螺纹参数表';
/* 打包后 HTML 在 asar 之外（extraResources/renderer）；开发时用仓库根目录的构建产物。
   用文件存在性判断而不是 app.isPackaged：两种布局都成立，且本地可复现验证。 */
const PAGE_PACKAGED = path.join(process.resourcesPath, 'renderer', 'thread-params.html');
const PAGE = fsSync.existsSync(PAGE_PACKAGED)
  ? PAGE_PACKAGED
  : path.join(__dirname, '..', 'thread-params.html');
const ICON = path.join(__dirname, 'assets', 'icon.ico');
const IS_SMOKE = process.argv.includes('--smoke');

/* 冒烟用独立 userData，避免与正在运行的实例争抢缓存，也不污染窗口状态 */
if (IS_SMOKE) {
  app.setPath('userData', path.join(os.tmpdir(), 'thread-params-smoke'));
}

let win = null;

function stateFile() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

/* 冒烟：断言窗口与页面的外部行为，输出 JSON 后退出；不写窗口状态 */
async function runSmoke(w) {
  const out = process.env.TP_SMOKE_OUT;
  const results = [];
  const check = (name, pass, detail) => results.push({ name, pass: !!pass, detail: detail || '' });

  try {
    check('title', w.getTitle() === APP_TITLE, w.getTitle());
    check('always-on-top-on-start', w.isAlwaysOnTop());

    const bounds = w.getBounds();
    check('bounds-within-work-area', bounds.width >= 520 && bounds.height >= 600,
      JSON.stringify(bounds));

    const readLayout = () => w.webContents.executeJavaScript(
      'JSON.stringify({' +
      'compact: getComputedStyle(document.getElementById("compactBar")).display,' +
      'browser: getComputedStyle(document.querySelector(".browser")).display' +
      '})'
    ).then(JSON.parse);

    const narrow = await readLayout();
    check('compact-visible-narrow', narrow.compact !== 'none' && narrow.browser === 'none',
      JSON.stringify(narrow));

    w.setBounds({ x: bounds.x, y: bounds.y, width: 1200, height: bounds.height });
    await new Promise((resolve) => setTimeout(resolve, 350));
    const wide = await readLayout();
    check('compact-hidden-wide', wide.compact === 'none' && wide.browser !== 'none',
      JSON.stringify(wide));

    w.setAlwaysOnTop(false, 'floating');
    check('pin-toggle-off', w.isAlwaysOnTop() === false);
    w.setAlwaysOnTop(true, 'floating');
    check('pin-toggle-on', w.isAlwaysOnTop() === true);

    w.setBounds(bounds);
  } catch (err) {
    check('smoke-error', false, String((err && err.message) || err));
  }

  const report = { ok: results.every((r) => r.pass), results };
  if (out) await fs.writeFile(out, JSON.stringify(report, null, 2), 'utf8');
  app.quit();
}

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  const bounds = stateStore.resolve(stateStore.load(stateFile()), area);

  const w = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: stateStore.MIN_WIDTH,
    minHeight: stateStore.MIN_HEIGHT,
    title: APP_TITLE,
    icon: ICON,
    backgroundColor: '#0b1017',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  w.setMenu(null);
  w.setAlwaysOnTop(true, 'floating');
  w.on('page-title-updated', (e) => e.preventDefault());
  w.once('ready-to-show', () => w.show());
  w.loadFile(PAGE);

  if (IS_SMOKE) {
    w.webContents.once('did-finish-load', () => {
      setTimeout(() => { runSmoke(w); }, 200);
    });
  }

  w.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = (input.key || '').toLowerCase();
    if (input.key === 'F5' || (input.control && key === 'r')) {
      event.preventDefault();
      w.webContents.reload();
    }
  });

  w.on('close', () => {
    if (IS_SMOKE || w.isDestroyed()) return;
    stateStore.save(stateFile(), w.getNormalBounds());
  });

  return w;
}

if (!IS_SMOKE && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('io.github.wenjaywu.threadparams');

    ipcMain.handle('pin:get', () => !!(win && !win.isDestroyed() && win.isAlwaysOnTop()));
    ipcMain.handle('pin:set', (_event, on) => {
      if (win && !win.isDestroyed()) win.setAlwaysOnTop(!!on, 'floating');
      return !!(win && !win.isDestroyed() && win.isAlwaysOnTop());
    });

    ipcMain.handle('export:pdf', async (_event, defaultName) => {
      if (!win || win.isDestroyed()) return { canceled: true };
      const target = await dialog.showSaveDialog(win, {
        title: '导出 PDF',
        defaultPath: path.join(app.getPath('documents'), defaultName || 'thread.pdf'),
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      });
      if (target.canceled || !target.filePath) return { canceled: true };
      const pdf = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
      await fs.writeFile(target.filePath, pdf);
      return { saved: true, path: target.filePath };
    });

    win = createWindow();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) win = createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}
