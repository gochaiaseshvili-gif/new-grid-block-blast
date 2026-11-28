export const GRID_SIZE = 8;
export const DOCK_SIZE = 3;

export const GAME_MODES = {
  CLASSIC: 'classic',
  COLLECTOR: 'collector',
};

export const STORAGE_KEYS = {
  BEST_SCORE: 'ngbb_best_score_v1',
  COLLECTOR_BEST: 'ngbb_collector_best_v1',
  MUTED: 'ngbb_muted_v1',
  MODE: 'ngbb_mode_v1',
};

export const SCORE_CONFIG = {
  CELL_POINTS: 2,
  LINE_POINTS: 20,
  MULTI_LINE_BONUS: 15,
  COMBO_BONUS: 20,
  PERFECT_CLEAR_BONUS: 200,
  COLLECTIBLE_POINTS: 25,
  GOAL_COMPLETE_BONUS: 150,
};

/**
 * High-contrast, vivid glossy 3D block palettes against deep dark navy/slate
 */
export const BLOCK_THEMES = {
  orange: {
    base: '#f97316',
    light: '#fed7aa',
    mid: '#fb923c',
    dark: '#c2410c',
    glow: 'rgba(249, 115, 22, 0.5)',
  },
  cyan: {
    base: '#06b6d4',
    light: '#a5f3fc',
    mid: '#22d3ee',
    dark: '#0e7490',
    glow: 'rgba(6, 182, 212, 0.5)',
  },
  emerald: {
    base: '#10b981',
    light: '#a7f3d0',
    mid: '#34d399',
    dark: '#047857',
    glow: 'rgba(16, 185, 129, 0.5)',
  },
  yellow: {
    base: '#eab308',
    light: '#fef08a',
    mid: '#facc15',
    dark: '#a16207',
    glow: 'rgba(250, 204, 21, 0.5)',
  },
  coral: {
    base: '#f43f5e',
    light: '#fecdd3',
    mid: '#fb7185',
    dark: '#be123c',
    glow: 'rgba(244, 63, 94, 0.5)',
  },
  violet: {
    base: '#8b5cf6',
    light: '#ddd6fe',
    mid: '#a78bfa',
    dark: '#5b21b6',
    glow: 'rgba(139, 92, 246, 0.5)',
  },
};

export const THEME_KEYS = Object.keys(BLOCK_THEMES);

/**
 * Balanced 8x8 puzzle piece shapes for smooth, comfortable pacing
 */
export const PIECE_SHAPES = [
  // Single
  { id: 'single', cells: [[0, 0]], weight: 2 },

  // 2-cell lines
  { id: 'line2_h', cells: [[0, 0], [0, 1]], weight: 3 },
  { id: 'line2_v', cells: [[0, 0], [1, 0]], weight: 3 },

  // 3-cell lines
  { id: 'line3_h', cells: [[0, 0], [0, 1], [0, 2]], weight: 3 },
  { id: 'line3_v', cells: [[0, 0], [1, 0], [2, 0]], weight: 3 },

  // 4-cell lines
  { id: 'line4_h', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 2 },
  { id: 'line4_v', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 2 },

  // Small L-shapes (3 cells)
  { id: 'l3_tl', cells: [[0, 0], [1, 0], [0, 1]], weight: 2 },
  { id: 'l3_tr', cells: [[0, 0], [0, 1], [1, 1]], weight: 2 },
  { id: 'l3_bl', cells: [[0, 0], [1, 0], [1, 1]], weight: 2 },
  { id: 'l3_br', cells: [[0, 1], [1, 0], [1, 1]], weight: 2 },

  // 2x2 square
  { id: 'square2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 3 },

  // Compact T-shapes (4 cells)
  { id: 't_up', cells: [[0, 1], [1, 0], [1, 1], [1, 2]], weight: 2 },
  { id: 't_down', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 2 },

  // 2x3 / 3x2 rectangles (light weight for variety without crowding)
  { id: 'rect_2x3', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 1 },
  { id: 'rect_3x2', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], weight: 1 },
];

export function getCollectorGoalConfig(goalStage) {
  const type = goalStage % 2 === 1 ? 'gem' : 'crown';
  const target = Math.min(12, 4 + Math.floor((goalStage - 1) * 1.5));
  return { stage: goalStage, type, target };
}
