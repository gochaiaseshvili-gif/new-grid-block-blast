import assert from 'node:assert/strict';
import {
  COLS,
  HIDDEN_ROWS,
  LOCK_DELAY_MS,
  PIECE_SHAPES,
  SCORE_CONFIG,
  TOTAL_ROWS,
  VISIBLE_ROWS,
  getFallIntervalMs,
} from '../src/constants.js';
import {
  GameEngine,
  canPlacePiece,
  createEmptyBoard,
  createPieceFromTemplate,
} from '../src/engine.js';

const byId = Object.fromEntries(PIECE_SHAPES.map((s) => [s.id, s]));

// 1. Grid dimensions (10x18 visible + 2 hidden rows = 20 total) & pacing
{
  const board = createEmptyBoard();
  assert.equal(board.length, TOTAL_ROWS);
  assert.equal(board[0].length, COLS);
  assert.equal(VISIBLE_ROWS, 18);
  assert.equal(HIDDEN_ROWS, 2);
  assert.equal(getFallIntervalMs(1), 850);
  assert.ok(getFallIntervalMs(2) < 850 && getFallIntervalMs(2) > 700);
}

// 2. Lock delay (500ms) & reset on slide/rotate while grounded
{
  const engine = new GameEngine({ bestScore: 0, level: 1 });
  engine.activePiece = createPieceFromTemplate(byId.O);
  engine.activeRow = TOTAL_ROWS - 2; // Touching bottom
  engine.activeCol = 4;
  engine._syncGroundedState();
  assert.equal(engine.isGrounded, true);

  // Advance 400ms -> should NOT lock yet
  let res = engine.update(400);
  assert.equal(res.locked, false);
  assert.equal(engine.lockTimerMs, 400);

  // Slide right while grounded -> resets lockTimerMs to 0
  assert.equal(engine.moveHorizontal(1), true);
  assert.equal(engine.lockTimerMs, 0);

  // Advance 450ms -> still not locked; advance another 60ms -> locks!
  assert.equal(engine.update(450).locked, false);
  res = engine.update(60);
  assert.equal(res.locked, true);
  assert.equal(engine.board[TOTAL_ROWS - 1][5], 'O');
}

// 3. Wall-kick rotation, ghost landing, preview clear rows, and hard drop trail
{
  const engine = new GameEngine({ bestScore: 0, level: 1 });
  // Fill bottom row except cols 6..9
  for (let c = 0; c < 6; c++) {
    engine.board[TOTAL_ROWS - 1][c] = 'J';
  }
  // Place vertical I-piece at right wall (col 9)
  engine.activePiece = createPieceFromTemplate(byId.I);
  engine.activeRow = 4;
  engine.activeCol = 6;
  // Rotate to vertical, move to right wall, rotate back -> wall-kick inward
  assert.equal(engine.rotateActive(), true);
  engine.activeCol = 9;
  assert.equal(engine.rotateActive(), true);
  assert.equal(engine.activePiece.cols, 4);
  assert.equal(engine.activeCol, 6);

  assert.equal(engine.getGhostRow(), TOTAL_ROWS - 1);
  assert.deepEqual(engine.getPreviewClearRows(), [TOTAL_ROWS - 1]);

  const dropRes = engine.hardDrop();
  assert.equal(dropRes.locked, true);
  assert.equal(dropRes.linesCleared, 1);
  assert.ok(dropRes.trail && dropRes.trail.cells.length === 4);
  assert.ok(dropRes.clearScore >= SCORE_CONFIG.LINE_SCORES[1]);
}

// 4. Gravity collapse on row clear & Level completion
{
  const engine = new GameEngine({ bestScore: 0, level: 1 });
  engine.levelLines = engine.levelLinesTarget - 1;
  // Put a floating block above bottom row
  engine.board[TOTAL_ROWS - 2][0] = 'T';
  for (let c = 0; c < 6; c++) {
    engine.board[TOTAL_ROWS - 1][c] = 'S';
  }
  engine.activePiece = createPieceFromTemplate(byId.I);
  engine.activeRow = 2;
  engine.activeCol = 6;

  const res = engine.hardDrop();
  assert.equal(res.linesCleared, 1);
  assert.equal(res.levelCompleted, true);
  assert.equal(engine.board[TOTAL_ROWS - 1][0], 'T');
  assert.equal(engine.board[TOTAL_ROWS - 2][0], null);

  engine.nextLevel();
  assert.equal(engine.level, 2);
  assert.equal(engine.isLevelComplete, false);
  assert.equal(engine.fallIntervalMs, getFallIntervalMs(2));
}

// 5. Game Over when spawn area is blocked
{
  const engine = new GameEngine({ bestScore: 0, level: 1 });
  // Fill spawn columns in hidden rows and top visible row
  for (let r = 0; r <= HIDDEN_ROWS; r++) {
    for (let c = 2; c < 8; c++) {
      engine.board[r][c] = 'Z';
    }
  }
  engine.activePiece = createPieceFromTemplate(byId.O);
  engine.activeRow = 0;
  engine.activeCol = 0;
  engine.board[2][0] = 'L';
  engine._syncGroundedState();

  const res = engine.update(LOCK_DELAY_MS + 10);
  assert.equal(res.locked, true);
  assert.equal(res.isGameOver, true);
  assert.equal(engine.isGameOver, true);
}

console.log('All 10x18 3D falling-block engine tests passed!');
