import {
  DOCK_SIZE,
  GAME_MODES,
  GRID_SIZE,
  PIECE_SHAPES,
  SCORE_CONFIG,
  THEME_KEYS,
  getCollectorGoalConfig,
} from './constants.js';

let pieceUid = 1;

const TOTAL_WEIGHT = PIECE_SHAPES.reduce((sum, s) => sum + (s.weight || 1), 0);

export function createEmptyBoard(size = GRID_SIZE) {
  return Array.from({ length: size }, () => Array(size).fill(null));
}

export function getPieceDimensions(cells) {
  let maxRow = 0;
  let maxCol = 0;
  for (const [r, c] of cells) {
    if (r > maxRow) maxRow = r;
    if (c > maxCol) maxCol = c;
  }
  return { rows: maxRow + 1, cols: maxCol + 1 };
}

export function createPieceFromTemplate(template, themeKey, collectibleCellIndex = -1, collectibleType = null) {
  const { rows, cols } = getPieceDimensions(template.cells);
  return {
    uid: pieceUid++,
    shapeId: template.id,
    themeKey,
    cells: template.cells.map(([r, c]) => [r, c]),
    rows,
    cols,
    collectibleCellIndex,
    collectibleType: collectibleCellIndex >= 0 ? collectibleType : null,
  };
}

function pickWeightedShape(rng) {
  let r = rng() * TOTAL_WEIGHT;
  for (const shape of PIECE_SHAPES) {
    r -= shape.weight || 1;
    if (r <= 0) return shape;
  }
  return PIECE_SHAPES[0];
}

export function canPlacePiece(board, piece, anchorRow, anchorCol) {
  if (!piece) return false;
  const size = board.length;
  for (const [dr, dc] of piece.cells) {
    const r = anchorRow + dr;
    const c = anchorCol + dc;
    if (r < 0 || r >= size || c < 0 || c >= size) {
      return false;
    }
    if (board[r][c] !== null) {
      return false;
    }
  }
  return true;
}

export function canPieceFitAnywhere(board, piece) {
  if (!piece) return false;
  const size = board.length;
  const maxRow = size - piece.rows;
  const maxCol = size - piece.cols;
  for (let r = 0; r <= maxRow; r++) {
    for (let c = 0; c <= maxCol; c++) {
      if (canPlacePiece(board, piece, r, c)) {
        return true;
      }
    }
  }
  return false;
}

export function hasAnyValidMove(board, dock) {
  for (const piece of dock) {
    if (piece && canPieceFitAnywhere(board, piece)) {
      return true;
    }
  }
  return false;
}

export function getFullLines(board) {
  const size = board.length;
  const fullRows = [];
  const fullCols = [];

  for (let r = 0; r < size; r++) {
    let full = true;
    for (let c = 0; c < size; c++) {
      if (board[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) fullRows.push(r);
  }

  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (board[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) fullCols.push(c);
  }

  return { fullRows, fullCols };
}

export function isBoardEmpty(board) {
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c] !== null) return false;
    }
  }
  return true;
}

export function countBoardCollectibles(board, type) {
  let count = 0;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const cell = board[r][c];
      if (cell && cell.collectible === type) count++;
    }
  }
  return count;
}

export function generateDockPieces({
  count = DOCK_SIZE,
  rng = Math.random,
  board = null,
  mode = GAME_MODES.CLASSIC,
  collectibleType = null,
} = {}) {
  const pieces = [];
  const usedThemes = new Set();

  for (let i = 0; i < count; i++) {
    const shape = pickWeightedShape(rng);
    let themeKey = THEME_KEYS[Math.floor(rng() * THEME_KEYS.length)];
    // Prefer distinct colors in the 3-piece dock for crisp visual contrast
    if (usedThemes.has(themeKey) && usedThemes.size < THEME_KEYS.length) {
      const remaining = THEME_KEYS.filter((k) => !usedThemes.has(k));
      themeKey = remaining[Math.floor(rng() * remaining.length)];
    }
    usedThemes.add(themeKey);
    pieces.push(createPieceFromTemplate(shape, themeKey));
  }

  // Anti-frustration: ensure at least 1 generated piece can fit if any shape fits on the board
  if (board && !hasAnyValidMove(board, pieces)) {
    const fitting = PIECE_SHAPES.filter((tpl) =>
      canPieceFitAnywhere(board, createPieceFromTemplate(tpl, THEME_KEYS[0]))
    );
    if (fitting.length > 0) {
      const tpl = fitting[Math.floor(rng() * fitting.length)];
      const themeKey = THEME_KEYS[Math.floor(rng() * THEME_KEYS.length)];
      pieces[0] = createPieceFromTemplate(tpl, themeKey);
    }
  }

  // In Collector mode, attach a glowing gem or crown to 1–2 pieces in the dock
  if (mode === GAME_MODES.COLLECTOR && collectibleType) {
    const boardCount = board ? countBoardCollectibles(board, collectibleType) : 0;
    const attachCount = boardCount < 3 ? 2 : 1;
    const indices = [0, 1, 2];
    for (let k = 0; k < attachCount && indices.length > 0; k++) {
      const pick = Math.floor(rng() * indices.length);
      const slotIdx = indices.splice(pick, 1)[0];
      const p = pieces[slotIdx];
      if (p) {
        p.collectibleCellIndex = Math.floor(rng() * p.cells.length);
        p.collectibleType = collectibleType;
      }
    }
  }

  return pieces;
}

export class GameEngine {
  constructor({
    mode = GAME_MODES.CLASSIC,
    bestScores = { [GAME_MODES.CLASSIC]: 0, [GAME_MODES.COLLECTOR]: 0 },
    rng = Math.random,
  } = {}) {
    this.rng = rng;
    this.mode = mode === GAME_MODES.COLLECTOR ? GAME_MODES.COLLECTOR : GAME_MODES.CLASSIC;
    this.bestScores = {
      [GAME_MODES.CLASSIC]: bestScores[GAME_MODES.CLASSIC] || 0,
      [GAME_MODES.COLLECTOR]: bestScores[GAME_MODES.COLLECTOR] || 0,
    };

    this.board = createEmptyBoard();
    this.dock = [];
    this.score = 0;
    this.combo = 0;
    this.isGameOver = false;

    // Collector mode mini-goal state
    this.goalStage = 1;
    this.goalType = 'gem';
    this.goalTarget = 4;
    this.goalCollected = 0;

    this.reset();
  }

  get bestScore() {
    return this.bestScores[this.mode] || 0;
  }

  setMode(nextMode) {
    const normalized = nextMode === GAME_MODES.COLLECTOR ? GAME_MODES.COLLECTOR : GAME_MODES.CLASSIC;
    if (this.mode === normalized) return false;
    this.mode = normalized;
    this.reset();
    return true;
  }

  _initGoal(stage) {
    const cfg = getCollectorGoalConfig(stage);
    this.goalStage = cfg.stage;
    this.goalType = cfg.type;
    this.goalTarget = cfg.target;
    this.goalCollected = 0;
  }

  _seedCollectorBlocks(count = 3) {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < 80) {
      attempts++;
      const r = 1 + Math.floor(this.rng() * (GRID_SIZE - 2));
      const c = 1 + Math.floor(this.rng() * (GRID_SIZE - 2));
      if (this.board[r][c] !== null) continue;
      const themeKey = THEME_KEYS[Math.floor(this.rng() * THEME_KEYS.length)];
      this.board[r][c] = { themeKey, collectible: this.goalType };
      placed++;
    }
  }

  reset() {
    this.board = createEmptyBoard();
    this.score = 0;
    this.combo = 0;
    this.isGameOver = false;

    if (this.mode === GAME_MODES.COLLECTOR) {
      this._initGoal(1);
      this._seedCollectorBlocks(3);
    }

    this.dock = generateDockPieces({
      count: DOCK_SIZE,
      rng: this.rng,
      board: this.board,
      mode: this.mode,
      collectibleType: this.mode === GAME_MODES.COLLECTOR ? this.goalType : null,
    });
  }

  canPlaceDockPiece(dockIndex, anchorRow, anchorCol) {
    const piece = this.dock[dockIndex];
    return canPlacePiece(this.board, piece, anchorRow, anchorCol);
  }

  getPreviewClearLines(dockIndex, anchorRow, anchorCol) {
    const piece = this.dock[dockIndex];
    if (!canPlacePiece(this.board, piece, anchorRow, anchorCol)) {
      return { fullRows: [], fullCols: [] };
    }
    const placedSet = new Set(piece.cells.map(([dr, dc]) => `${anchorRow + dr},${anchorCol + dc}`));
    const fullRows = [];
    const fullCols = [];

    for (let r = 0; r < GRID_SIZE; r++) {
      let full = true;
      for (let c = 0; c < GRID_SIZE; c++) {
        if (this.board[r][c] === null && !placedSet.has(`${r},${c}`)) {
          full = false;
          break;
        }
      }
      if (full) fullRows.push(r);
    }

    for (let c = 0; c < GRID_SIZE; c++) {
      let full = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (this.board[r][c] === null && !placedSet.has(`${r},${c}`)) {
          full = false;
          break;
        }
      }
      if (full) fullCols.push(c);
    }

    return { fullRows, fullCols };
  }

  placeDockPiece(dockIndex, anchorRow, anchorCol) {
    if (this.isGameOver) return { placed: false };
    const piece = this.dock[dockIndex];
    if (!canPlacePiece(this.board, piece, anchorRow, anchorCol)) {
      return { placed: false };
    }

    const placedCells = [];
    piece.cells.forEach(([dr, dc], idx) => {
      const r = anchorRow + dr;
      const c = anchorCol + dc;
      const collectible =
        idx === piece.collectibleCellIndex && piece.collectibleType ? piece.collectibleType : null;
      this.board[r][c] = { themeKey: piece.themeKey, collectible };
      placedCells.push([r, c]);
    });

    this.dock[dockIndex] = null;

    const { fullRows, fullCols } = getFullLines(this.board);
    const linesCleared = fullRows.length + fullCols.length;
    const clearedCellMap = new Map();
    const collectedItems = [];

    if (linesCleared > 0) {
      for (const r of fullRows) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const key = `${r},${c}`;
          if (!clearedCellMap.has(key) && this.board[r][c]) {
            clearedCellMap.set(key, { row: r, col: c, ...this.board[r][c] });
          }
        }
      }
      for (const c of fullCols) {
        for (let r = 0; r < GRID_SIZE; r++) {
          const key = `${r},${c}`;
          if (!clearedCellMap.has(key) && this.board[r][c]) {
            clearedCellMap.set(key, { row: r, col: c, ...this.board[r][c] });
          }
        }
      }

      for (const item of clearedCellMap.values()) {
        this.board[item.row][item.col] = null;
        if (item.collectible) {
          collectedItems.push(item);
        }
      }

      this.combo += 1;
    } else {
      this.combo = 0;
    }

    const perfectClear = linesCleared > 0 && isBoardEmpty(this.board);

    const placementPoints = piece.cells.length * SCORE_CONFIG.CELL_POINTS;
    let clearPoints = 0;
    if (linesCleared > 0) {
      const baseLineScore = linesCleared * SCORE_CONFIG.LINE_POINTS;
      const multiLineBonus =
        linesCleared > 1 ? (linesCleared - 1) * SCORE_CONFIG.MULTI_LINE_BONUS : 0;
      const streakBonus = this.combo > 1 ? (this.combo - 1) * SCORE_CONFIG.COMBO_BONUS : 0;
      clearPoints = baseLineScore + multiLineBonus + streakBonus;
    }

    let collectiblePoints = 0;
    let goalCompleted = false;
    let completedGoalStage = 0;

    if (this.mode === GAME_MODES.COLLECTOR && collectedItems.length > 0) {
      const matchingCount = collectedItems.filter((i) => i.collectible === this.goalType).length;
      if (matchingCount > 0) {
        collectiblePoints = matchingCount * SCORE_CONFIG.COLLECTIBLE_POINTS;
        this.goalCollected += matchingCount;

        if (this.goalCollected >= this.goalTarget) {
          goalCompleted = true;
          completedGoalStage = this.goalStage;
          collectiblePoints += SCORE_CONFIG.GOAL_COMPLETE_BONUS;
          this._initGoal(this.goalStage + 1);
          // Re-tag any remaining collectibles on board or dock to keep visuals crisp, and seed 2 new ones
          this._seedCollectorBlocks(2);
        }
      }
    }

    const perfectBonus = perfectClear ? SCORE_CONFIG.PERFECT_CLEAR_BONUS : 0;
    const pointsEarned = placementPoints + clearPoints + collectiblePoints + perfectBonus;
    this.score += pointsEarned;

    let isNewBest = false;
    if (this.score > this.bestScores[this.mode]) {
      this.bestScores[this.mode] = this.score;
      isNewBest = true;
    }

    let refilled = false;
    if (this.dock.every((slot) => slot === null)) {
      this.dock = generateDockPieces({
        count: DOCK_SIZE,
        rng: this.rng,
        board: this.board,
        mode: this.mode,
        collectibleType: this.mode === GAME_MODES.COLLECTOR ? this.goalType : null,
      });
      refilled = true;
    }

    this.isGameOver = !hasAnyValidMove(this.board, this.dock);

    return {
      placed: true,
      placedCells,
      clearedCells: Array.from(clearedCellMap.values()),
      fullRows,
      fullCols,
      linesCleared,
      combo: this.combo,
      perfectClear,
      collectedItems,
      goalCompleted,
      completedGoalStage,
      pointsEarned,
      clearScore: clearPoints + perfectBonus + collectiblePoints,
      isNewBest,
      refilled,
      isGameOver: this.isGameOver,
    };
  }
}
