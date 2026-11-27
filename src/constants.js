export const COLS = 10;
export const VISIBLE_ROWS = 18;
export const HIDDEN_ROWS = 2;
export const TOTAL_ROWS = VISIBLE_ROWS + HIDDEN_ROWS; // 20 total rows (0..1 hidden, 2..19 visible)

export const LOCK_DELAY_MS = 500;
export const MAX_LOCK_RESETS = 12;

export const STORAGE_KEYS = {
  BEST_SCORE: 'ngbb_best_score_v1',
  MUTED: 'ngbb_muted_v1',
  LEVEL: 'ngbb_level_v1',
};

export const SCORE_CONFIG = {
  SOFT_DROP_POINT: 1,
  HARD_DROP_POINT: 2,
  LINE_SCORES: [0, 100, 300, 500, 800],
  COMBO_BONUS: 50,
  PERFECT_CLEAR_BONUS: 600,
  LEVEL_COMPLETE_BONUS: 250,
};

/**
 * Rich 3D block color palettes: base, light highlight, dark shade, glow
 */
export const PIECE_THEMES = {
  I: { base: '#22d3ee', light: '#a5f3fc', dark: '#0e7490', glow: 'rgba(34, 211, 238, 0.45)' },
  O: { base: '#facc15', light: '#fef08a', dark: '#a16207', glow: 'rgba(250, 204, 21, 0.45)' },
  T: { base: '#a855f7', light: '#e9d5ff', dark: '#6b21a8', glow: 'rgba(168, 85, 247, 0.45)' },
  S: { base: '#34d399', light: '#a7f3d0', dark: '#047857', glow: 'rgba(52, 211, 153, 0.45)' },
  Z: { base: '#fb7185', light: '#fecdd3', dark: '#be123c', glow: 'rgba(251, 113, 133, 0.45)' },
  J: { base: '#60a5fa', light: '#bfdbfe', dark: '#1d4ed8', glow: 'rgba(96, 165, 250, 0.45)' },
  L: { base: '#fb923c', light: '#fed7aa', dark: '#c2410c', glow: 'rgba(251, 146, 60, 0.45)' },
};

/**
 * Balanced 7-piece set for 10x18 falling-block puzzle
 */
export const PIECE_SHAPES = [
  { id: 'I', cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  { id: 'O', cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { id: 'T', cells: [[0, 1], [1, 0], [1, 1], [1, 2]] },
  { id: 'S', cells: [[0, 1], [0, 2], [1, 0], [1, 1]] },
  { id: 'Z', cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
  { id: 'J', cells: [[0, 0], [1, 0], [1, 1], [1, 2]] },
  { id: 'L', cells: [[0, 2], [1, 0], [1, 1], [1, 2]] },
];

export function getLevelLinesTarget(level) {
  // Generous, steady progression: 6 lines for Lv.1, +2 per level (capped at 20)
  return Math.min(20, 6 + (level - 1) * 2);
}

export function getFallIntervalMs(level) {
  // Relaxed 850ms at Level 1, gradually speeding up across levels
  return Math.max(180, Math.round(850 * Math.pow(0.91, level - 1)));
}
