/* ============================================================================
 * main.js — 桌面外壳主进程
 * 窗口：默认贴右缘、记住位置、启动即置顶、单实例、关闭即退出。
 * ========================================================================== */
'use strict';

const { app, BrowserWindow, ipcMain, screen, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const stateStore = require('./window-state');

const APP_TITLE = '螺纹参数表';
const PAGE = path.join(__dirname, '..', 'thread-params.html');
const ICON = path.join(__dirname, 'assets', 'icon.ico');

let win = null;

function stateFile() {
  return path.join(app.getPath('userData'), 'window-state.json');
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

  w.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = (input.key || '').toLowerCase();
    if (input.key === 'F5' || (input.control && key === 'r')) {
      event.preventDefault();
      w.webContents.reload();
    }
  });

  w.on('close', () => {
    if (w.isDestroyed()) return;
    stateStore.save(stateFile(), w.getNormalBounds());
  });

  return w;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('local.thread-params');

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
