import assert from 'node:assert/strict';
import { GAME_MODES, GRID_SIZE, PIECE_SHAPES, SCORE_CONFIG } from '../src/constants.js';
import {
  GameEngine,
  canPlacePiece,
  createEmptyBoard,
  createPieceFromTemplate,
  hasAnyValidMove,
} from '../src/engine.js';

const byId = Object.fromEntries(PIECE_SHAPES.map((s) => [s.id, s]));

// 1. Placement validation (bounds & overlap)
{
  const board = createEmptyBoard();
  const square = createPieceFromTemplate(byId.square2, 'cyan');
  assert.equal(canPlacePiece(board, square, 0, 0), true);
  assert.equal(canPlacePiece(board, square, 6, 6), true);
  assert.equal(canPlacePiece(board, square, 7, 6), false);

  board[1][1] = { themeKey: 'orange', collectible: null };
  assert.equal(canPlacePiece(board, square, 0, 0), false);
}

// 2. Classic mode: preview clear lines, simultaneous row + col clear, perfect clear bonus
{
  const engine = new GameEngine({ mode: GAME_MODES.CLASSIC });
  for (let i = 1; i < GRID_SIZE; i++) {
    engine.board[0][i] = { themeKey: 'cyan', collectible: null };
    engine.board[i][0] = { themeKey: 'emerald', collectible: null };
  }
  engine.dock = [
    createPieceFromTemplate(byId.single, 'yellow'),
    createPieceFromTemplate(byId.single, 'orange'),
    createPieceFromTemplate(byId.single, 'coral'),
  ];

  const preview = engine.getPreviewClearLines(0, 0, 0);
  assert.deepEqual(preview.fullRows, [0]);
  assert.deepEqual(preview.fullCols, [0]);

  const res = engine.placeDockPiece(0, 0, 0);
  assert.equal(res.placed, true);
  assert.equal(res.linesCleared, 2);
  assert.equal(res.combo, 1);
  assert.equal(res.perfectClear, true);
  const expected =
    SCORE_CONFIG.CELL_POINTS +
    2 * SCORE_CONFIG.LINE_POINTS +
    SCORE_CONFIG.MULTI_LINE_BONUS +
    SCORE_CONFIG.PERFECT_CLEAR_BONUS;
  assert.equal(res.pointsEarned, expected);
  assert.equal(engine.score, expected);
  assert.equal(engine.bestScore, expected);
}

// 3. Consecutive combo streak & dock refill
{
  const engine = new GameEngine({ mode: GAME_MODES.CLASSIC });
  engine.board[7][7] = { themeKey: 'violet', collectible: null };
  for (let c = 1; c < GRID_SIZE; c++) {
    engine.board[0][c] = { themeKey: 'cyan', collectible: null };
    engine.board[1][c] = { themeKey: 'cyan', collectible: null };
  }
  engine.dock = [
    createPieceFromTemplate(byId.single, 'coral'),
    createPieceFromTemplate(byId.single, 'coral'),
    createPieceFromTemplate(byId.single, 'coral'),
  ];

  const r1 = engine.placeDockPiece(0, 0, 0);
  assert.equal(r1.combo, 1);

  const r2 = engine.placeDockPiece(1, 1, 0);
  assert.equal(r2.combo, 2);
  assert.equal(
    r2.pointsEarned,
    SCORE_CONFIG.CELL_POINTS + SCORE_CONFIG.LINE_POINTS + SCORE_CONFIG.COMBO_BONUS
  );

  const r3 = engine.placeDockPiece(2, 5, 5);
  assert.equal(r3.linesCleared, 0);
  assert.equal(r3.combo, 0);
  assert.equal(r3.refilled, true);
  assert.equal(engine.dock.filter(Boolean).length, 3);
}

// 4. Collector mode: gem collection & advancing from Goal 1 (gems) to Goal 2 (crowns)
{
  const engine = new GameEngine({ mode: GAME_MODES.COLLECTOR });
  assert.equal(engine.goalStage, 1);
  assert.equal(engine.goalType, 'gem');
  assert.equal(engine.goalTarget, 4);

  // Set up row 0 with 4 gems + 3 normal blocks, leaving (0,0) empty
  engine.board = createEmptyBoard();
  for (let c = 1; c < GRID_SIZE; c++) {
    engine.board[0][c] = { themeKey: 'emerald', collectible: c <= 4 ? 'gem' : null };
  }
  engine.dock = [
    createPieceFromTemplate(byId.single, 'yellow'),
    createPieceFromTemplate(byId.single, 'cyan'),
    createPieceFromTemplate(byId.single, 'orange'),
  ];

  const res = engine.placeDockPiece(0, 0, 0);
  assert.equal(res.placed, true);
  assert.equal(res.collectedItems.length, 4);
  assert.equal(res.goalCompleted, true);
  assert.equal(res.completedGoalStage, 1);
  // Advanced to Goal 2 (crown)
  assert.equal(engine.goalStage, 2);
  assert.equal(engine.goalType, 'crown');
  assert.equal(engine.goalCollected, 0);
}

// 5. Game Over detection when no remaining dock piece can fit
{
  const engine = new GameEngine({ mode: GAME_MODES.CLASSIC });
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      engine.board[r][c] = (r + c) % 2 === 0 ? { themeKey: 'violet', collectible: null } : null;
    }
  }
  engine.dock = [
    createPieceFromTemplate(byId.single, 'cyan'),
    createPieceFromTemplate(byId.square2, 'coral'),
    null,
  ];
  assert.equal(hasAnyValidMove(engine.board, engine.dock), true);

  const res = engine.placeDockPiece(0, 0, 1);
  assert.equal(res.placed, true);
  assert.equal(res.isGameOver, true);
  assert.equal(engine.isGameOver, true);
}

console.log('All upgraded 8x8 Classic + Collector engine tests passed!');
