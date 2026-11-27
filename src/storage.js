import { STORAGE_KEYS } from './constants.js';

export function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.BEST_SCORE);
    const parsed = Number.parseInt(raw ?? '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.BEST_SCORE, String(Math.max(0, Math.floor(score))));
  } catch {
    // Ignore storage errors
  }
}

export function loadMuted() {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.MUTED) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(isMuted) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.MUTED, isMuted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function loadLevel() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.LEVEL);
    const parsed = Number.parseInt(raw ?? '1', 10);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  } catch {
    return 1;
  }
}

export function saveLevel(level) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.LEVEL, String(Math.max(1, Math.floor(level))));
  } catch {
    // Ignore storage errors
  }
}
