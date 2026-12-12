/* ============================================================================
 * preload.js — 页面与外壳之间唯一的桥（contextIsolation 开启）
 * 暴露：置顶状态读写、A4 PDF 导出（走系统保存框 + printToPDF）。
 * ========================================================================== */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  isPinned: function () { return ipcRenderer.invoke('pin:get'); },
  setPinned: function (on) { return ipcRenderer.invoke('pin:set', !!on); },
  exportPdf: function (name) { return ipcRenderer.invoke('export:pdf', name); }
});
