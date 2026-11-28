import { GAME_MODES, STORAGE_KEYS } from './constants.js';

export function loadBestScore(mode = GAME_MODES.CLASSIC) {
  try {
    const key = mode === GAME_MODES.COLLECTOR ? STORAGE_KEYS.COLLECTOR_BEST : STORAGE_KEYS.BEST_SCORE;
    const raw = window.localStorage.getItem(key);
    const parsed = Number.parseInt(raw ?? '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score, mode = GAME_MODES.CLASSIC) {
  try {
    const key = mode === GAME_MODES.COLLECTOR ? STORAGE_KEYS.COLLECTOR_BEST : STORAGE_KEYS.BEST_SCORE;
    window.localStorage.setItem(key, String(Math.max(0, Math.floor(score))));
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

export function loadMode() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.MODE);
    return raw === GAME_MODES.COLLECTOR ? GAME_MODES.COLLECTOR : GAME_MODES.CLASSIC;
  } catch {
    return GAME_MODES.CLASSIC;
  }
}

export function saveMode(mode) {
  try {
    const normalized = mode === GAME_MODES.COLLECTOR ? GAME_MODES.COLLECTOR : GAME_MODES.CLASSIC;
    window.localStorage.setItem(STORAGE_KEYS.MODE, normalized);
  } catch {
    // Ignore storage errors
  }
}
