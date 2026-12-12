/* ============================================================================
 * window-state.js — 窗口位置/尺寸的纯逻辑（不依赖 Electron，可单测）
 * 规则：首次贴主屏右缘；越界或过小回退默认；状态文件损坏静默忽略。
 * ========================================================================== */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_WIDTH = 860;
const DEFAULT_HEIGHT = 900;
const MIN_WIDTH = 520;
const MIN_HEIGHT = 600;
const EDGE_GAP = 16;
const TOP_GAP = 12;
const MIN_VISIBLE = 120;

function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function defaultBounds(area) {
  const width = Math.min(DEFAULT_WIDTH, Math.max(MIN_WIDTH, area.width));
  const height = Math.min(DEFAULT_HEIGHT, Math.max(MIN_HEIGHT, area.height));
  const x = Math.max(area.x, area.x + area.width - width - EDGE_GAP);
  const y = Math.max(area.y, area.y + TOP_GAP);
  return { x: Math.round(x), y: Math.round(y), width: width, height: height };
}

function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isNum(raw.x) || !isNum(raw.y) || !isNum(raw.width) || !isNum(raw.height)) return null;
  return { x: raw.x, y: raw.y, width: raw.width, height: raw.height };
}

function visibleEnough(bounds, area) {
  const left = Math.max(bounds.x, area.x);
  const top = Math.max(bounds.y, area.y);
  const right = Math.min(bounds.x + bounds.width, area.x + area.width);
  const bottom = Math.min(bounds.y + bounds.height, area.y + area.height);
  return right - left >= MIN_VISIBLE && bottom - top >= MIN_VISIBLE;
}

function resolve(raw, area) {
  const fallback = defaultBounds(area);
  const saved = sanitize(raw);
  if (!saved) return fallback;

  const width = Math.min(Math.max(Math.round(saved.width), MIN_WIDTH), area.width);
  const height = Math.min(Math.max(Math.round(saved.height), MIN_HEIGHT), area.height);
  const bounds = {
    x: Math.round(saved.x),
    y: Math.round(saved.y),
    width: width,
    height: height
  };
  return visibleEnough(bounds, area) ? bounds : fallback;
}

function load(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    return null;
  }
}

function save(file, bounds) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(bounds), 'utf8');
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = {
  DEFAULT_WIDTH,
  DEFAULT_HEIGHT,
  MIN_WIDTH,
  MIN_HEIGHT,
  defaultBounds,
  resolve,
  load,
  save,
  sanitize
};
