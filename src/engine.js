import {
  COLS,
  HIDDEN_ROWS,
  LOCK_DELAY_MS,
  MAX_LOCK_RESETS,
  PIECE_SHAPES,
  SCORE_CONFIG,
  TOTAL_ROWS,
  getFallIntervalMs,
  getLevelLinesTarget,
} from './constants.js';

let pieceUid = 1;

export function createEmptyBoard(rows = TOTAL_ROWS, cols = COLS) {
  return Array.from({ length: rows }, () => Array(cols).fill(null));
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

export function createPieceFromTemplate(template) {
  const { rows, cols } = getPieceDimensions(template.cells);
  return {
    uid: pieceUid++,
    shapeId: template.id,
    themeKey: template.id,
    cells: template.cells.map(([r, c]) => [r, c]),
    rows,
    cols,
  };
}

export function rotatePieceClockwise(piece) {
  if (!piece) return null;
  if (piece.shapeId === 'O') return piece;
  const rotatedCells = piece.cells.map(([r, c]) => [c, piece.rows - 1 - r]);
  const { rows, cols } = getPieceDimensions(rotatedCells);
  return {
    ...piece,
    cells: rotatedCells,
    rows,
    cols,
  };
}

export function canPlacePiece(board, piece, anchorRow, anchorCol) {
  if (!piece) return false;
  const totalRows = board.length;
  const totalCols = board[0].length;
  for (const [dr, dc] of piece.cells) {
    const r = anchorRow + dr;
    const c = anchorCol + dc;
    if (r < 0 || r >= totalRows || c < 0 || c >= totalCols) {
      return false;
    }
    if (board[r][c] !== null) {
      return false;
    }
  }
  return true;
}

export function getFullRows(board) {
  const fullRows = [];
  for (let r = 0; r < board.length; r++) {
    let full = true;
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) fullRows.push(r);
  }
  return fullRows;
}

export function isBoardEmpty(board) {
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c] !== null) return false;
    }
  }
  return true;
}

export class GameEngine {
  constructor({ bestScore = 0, level = 1, rng = Math.random } = {}) {
    this.rng = rng;
    this.bestScore = bestScore;
    this.level = Math.max(1, level);
    this.board = createEmptyBoard();
    this.bag = [];
    this.activePiece = null;
    this.activeRow = 0;
    this.activeCol = 0;
    this.nextPiece = null;
    this.score = 0;
    this.linesClearedTotal = 0;
    this.levelLines = 0;
    this.levelLinesTarget = getLevelLinesTarget(this.level);
    this.fallIntervalMs = getFallIntervalMs(this.level);
    this.combo = 0;

    // Pacing & Lock Delay timers (driven by rAF dt)
    this.gravityAccumMs = 0;
    this.lockTimerMs = 0;
    this.isGrounded = false;
    this.lockResets = 0;

    this.isPaused = false;
    this.isGameOver = false;
    this.isLevelComplete = false;

    this.startLevel(this.level, { keepScore: false });
  }

  _drawFromBag() {
    if (this.bag.length === 0) {
      this.bag = [...PIECE_SHAPES];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return createPieceFromTemplate(this.bag.pop());
  }

  startLevel(level, { keepScore = false } = {}) {
    this.level = Math.max(1, level);
    this.board = createEmptyBoard();
    this.bag = [];
    if (!keepScore) {
      this.score = 0;
      this.linesClearedTotal = 0;
    }
    this.levelLines = 0;
    this.levelLinesTarget = getLevelLinesTarget(this.level);
    this.fallIntervalMs = getFallIntervalMs(this.level);
    this.combo = 0;
    this.gravityAccumMs = 0;
    this.lockTimerMs = 0;
    this.isGrounded = false;
    this.lockResets = 0;
    this.isPaused = false;
    this.isGameOver = false;
    this.isLevelComplete = false;

    this.nextPiece = this._drawFromBag();
    this._spawnNextPiece();
  }

  reset() {
    this.startLevel(1, { keepScore: false });
  }

  retryLevel() {
    this.startLevel(this.level, { keepScore: false });
  }

  nextLevel() {
    this.startLevel(this.level + 1, { keepScore: true });
  }

  togglePause() {
    if (this.isGameOver || this.isLevelComplete) return this.isPaused;
    this.isPaused = !this.isPaused;
    return this.isPaused;
  }

  canInteract() {
    return Boolean(this.activePiece) && !this.isPaused && !this.isGameOver && !this.isLevelComplete;
  }

  _spawnNextPiece() {
    const piece = this.nextPiece || this._drawFromBag();
    this.nextPiece = this._drawFromBag();

    const spawnCol = Math.floor((COLS - piece.cols) / 2);
    // Spawn in the 2 hidden rows at top so tall/wide pieces enter smoothly
    const spawnRow = Math.max(0, HIDDEN_ROWS - piece.rows + 1);

    this.gravityAccumMs = 0;
    this.lockTimerMs = 0;
    this.lockResets = 0;

    if (!canPlacePiece(this.board, piece, spawnRow, spawnCol)) {
      // Fallback: try row 0
      if (canPlacePiece(this.board, piece, 0, spawnCol)) {
        this.activePiece = piece;
        this.activeRow = 0;
        this.activeCol = spawnCol;
        this._syncGroundedState();
        return true;
      }
      this.activePiece = null;
      this.isGameOver = true;
      return false;
    }

    this.activePiece = piece;
    this.activeRow = spawnRow;
    this.activeCol = spawnCol;
    this._syncGroundedState();
    return true;
  }

  _syncGroundedState() {
    if (!this.activePiece) {
      this.isGrounded = false;
      this.lockTimerMs = 0;
      return;
    }
    const groundedNow = !canPlacePiece(
      this.board,
      this.activePiece,
      this.activeRow + 1,
      this.activeCol
    );
    this.isGrounded = groundedNow;
    if (!groundedNow) {
      this.lockTimerMs = 0;
    }
  }

  _onSuccessfulManipulation() {
    const wasGrounded = this.isGrounded;
    this._syncGroundedState();
    // Reset lock delay when player slides or rotates while touching down
    if (wasGrounded && this.isGrounded && this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimerMs = 0;
      this.lockResets += 1;
    }
  }

  moveHorizontal(delta) {
    if (!this.canInteract()) return false;
    const nextCol = this.activeCol + delta;
    if (canPlacePiece(this.board, this.activePiece, this.activeRow, nextCol)) {
      this.activeCol = nextCol;
      this._onSuccessfulManipulation();
      return true;
    }
    return false;
  }

  rotateActive() {
    if (!this.canInteract()) return false;
    const rotated = rotatePieceClockwise(this.activePiece);
    // Smooth wall-kicks + subtle floor-kick
    const kicks = [
      [0, 0],
      [0, -1],
      [0, 1],
      [0, -2],
      [0, 2],
      [0, -3],
      [0, 3],
      [-1, 0],
      [-1, -1],
      [-1, 1],
    ];
    for (const [dr, dc] of kicks) {
      const r = this.activeRow + dr;
      const c = this.activeCol + dc;
      if (canPlacePiece(this.board, rotated, r, c)) {
        this.activePiece = rotated;
        this.activeRow = r;
        this.activeCol = c;
        this._onSuccessfulManipulation();
        return true;
      }
    }
    return false;
  }

  getGhostRow() {
    if (!this.activePiece) return this.activeRow;
    let row = this.activeRow;
    while (canPlacePiece(this.board, this.activePiece, row + 1, this.activeCol)) {
      row++;
    }
    return row;
  }

  getPreviewClearRows() {
    if (!this.activePiece) return [];
    const ghostRow = this.getGhostRow();
    const placedSet = new Set(
      this.activePiece.cells.map(([dr, dc]) => `${ghostRow + dr},${this.activeCol + dc}`)
    );
    const fullRows = [];
    for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
      let full = true;
      for (let c = 0; c < COLS; c++) {
        if (this.board[r][c] === null && !placedSet.has(`${r},${c}`)) {
          full = false;
          break;
        }
      }
      if (full) fullRows.push(r);
    }
    return fullRows;
  }

  /**
   * Advances gravity & lock-delay timers by deltaMs (called from rAF loop).
   */
  update(deltaMs) {
    if (!this.canInteract()) return { moved: false, locked: false };

    if (this.isGrounded) {
      this.lockTimerMs += deltaMs;
      if (this.lockTimerMs >= LOCK_DELAY_MS) {
        return this._lockActivePiece(0, false);
      }
      return { moved: false, locked: false };
    }

    this.gravityAccumMs += deltaMs;
    if (this.gravityAccumMs >= this.fallIntervalMs) {
      this.gravityAccumMs -= this.fallIntervalMs;
      if (canPlacePiece(this.board, this.activePiece, this.activeRow + 1, this.activeCol)) {
        this.activeRow += 1;
        this._syncGroundedState();
        return { moved: true, locked: false };
      }
      this._syncGroundedState();
    }

    return { moved: false, locked: false };
  }

  softDropStep() {
    if (!this.canInteract()) return { moved: false, locked: false };
    if (canPlacePiece(this.board, this.activePiece, this.activeRow + 1, this.activeCol)) {
      this.activeRow += 1;
      this.gravityAccumMs = 0;
      this.score += SCORE_CONFIG.SOFT_DROP_POINT;
      let isNewBest = false;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        isNewBest = true;
      }
      this._syncGroundedState();
      return { moved: true, locked: false, isNewBest };
    }
    return { moved: false, locked: false };
  }

  hardDrop() {
    if (!this.canInteract()) return { moved: false, locked: false };
    const startRow = this.activeRow;
    const ghostRow = this.getGhostRow();
    const dropDistance = Math.max(0, ghostRow - startRow);
    const trail = {
      themeKey: this.activePiece.themeKey,
      cells: this.activePiece.cells.map(([dr, dc]) => ({
        col: this.activeCol + dc,
        fromRow: startRow + dr,
        toRow: ghostRow + dr,
      })),
    };
    this.activeRow = ghostRow;
    const res = this._lockActivePiece(dropDistance * SCORE_CONFIG.HARD_DROP_POINT, true);
    res.trail = trail;
    return res;
  }

  _lockActivePiece(dropBonus = 0, isHardDrop = false) {
    const piece = this.activePiece;
    const placedCells = [];
    let lockedEntirelyAboveVisible = true;

    for (const [dr, dc] of piece.cells) {
      const r = this.activeRow + dr;
      const c = this.activeCol + dc;
      this.board[r][c] = piece.themeKey;
      placedCells.push([r, c]);
      if (r >= HIDDEN_ROWS) {
        lockedEntirelyAboveVisible = false;
      }
    }

    const fullRows = getFullRows(this.board);
    const linesCleared = fullRows.length;
    const clearedRowData = [];

    if (linesCleared > 0) {
      for (const r of fullRows) {
        clearedRowData.push({
          row: r,
          cells: this.board[r].map((themeKey, c) => ({ col: c, themeKey })),
        });
      }

      const fullRowSet = new Set(fullRows);
      const remainingRows = [];
      for (let r = 0; r < TOTAL_ROWS; r++) {
        if (!fullRowSet.has(r)) {
          remainingRows.push(this.board[r]);
        }
      }
      while (remainingRows.length < TOTAL_ROWS) {
        remainingRows.unshift(Array(COLS).fill(null));
      }
      this.board = remainingRows;
      this.combo += 1;
      this.linesClearedTotal += linesCleared;
      this.levelLines += linesCleared;
    } else {
      this.combo = 0;
    }

    const perfectClear = linesCleared > 0 && isBoardEmpty(this.board);
    const lineBase = SCORE_CONFIG.LINE_SCORES[Math.min(linesCleared, 4)] ?? linesCleared * 200;
    const comboPoints = linesCleared > 0 && this.combo > 1 ? (this.combo - 1) * SCORE_CONFIG.COMBO_BONUS : 0;
    const perfectBonus = perfectClear ? SCORE_CONFIG.PERFECT_CLEAR_BONUS : 0;

    let pointsEarned = dropBonus + lineBase + comboPoints + perfectBonus;

    let levelCompleted = false;
    if (this.levelLines >= this.levelLinesTarget) {
      levelCompleted = true;
      this.isLevelComplete = true;
      this.activePiece = null;
      pointsEarned += SCORE_CONFIG.LEVEL_COMPLETE_BONUS;
    }

    this.score += pointsEarned;

    let isNewBest = false;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      isNewBest = true;
    }

    if (lockedEntirelyAboveVisible && !levelCompleted) {
      this.activePiece = null;
      this.isGameOver = true;
    } else if (!levelCompleted) {
      this._spawnNextPiece();
    }

    return {
      moved: false,
      locked: true,
      isHardDrop,
      placedCells,
      fullRows,
      clearedRowData,
      linesCleared,
      combo: this.combo,
      perfectClear,
      clearScore: lineBase + comboPoints + perfectBonus,
      pointsEarned,
      isNewBest,
      levelCompleted,
      levelBonus: levelCompleted ? SCORE_CONFIG.LEVEL_COMPLETE_BONUS : 0,
      isGameOver: this.isGameOver,
    };
  }
}
