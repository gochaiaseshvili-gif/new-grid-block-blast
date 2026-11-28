import { DOCK_SIZE, GAME_MODES, GRID_SIZE } from './constants.js';
import { canPieceFitAnywhere } from './engine.js';
import { BoardRenderer, renderPieceToCanvas } from './renderer.js';

const TOUCH_DRAG_LIFT_PX = 76;
const DOCK_CELL_PX = 21;

export class GameUI {
  constructor({ engine, sound, onBestScoreChange, onMuteChange, onModeChange }) {
    this.engine = engine;
    this.sound = sound;
    this.onBestScoreChange = onBestScoreChange;
    this.onMuteChange = onMuteChange;
    this.onModeChange = onModeChange;

    this.boardCanvas = document.getElementById('board-canvas');
    this.dockEl = document.getElementById('dock');
    this.dragLayerEl = document.getElementById('drag-layer');
    this.scoreEl = document.getElementById('score-value');
    this.bestScoreEl = document.getElementById('best-score-value');

    this.modeClassicBtn = document.getElementById('mode-classic-btn');
    this.modeCollectorBtn = document.getElementById('mode-collector-btn');
    this.goalBarEl = document.getElementById('goal-bar');
    this.goalIconEl = document.getElementById('goal-icon');
    this.goalStageEl = document.getElementById('goal-stage');
    this.goalFillEl = document.getElementById('goal-progress-fill');
    this.goalCountEl = document.getElementById('goal-count');

    this.muteBtnEl = document.getElementById('mute-btn');
    this.muteIconEl = document.getElementById('mute-icon');
    this.restartBtnEl = document.getElementById('restart-btn');

    this.overlayEl = document.getElementById('gameover-overlay');
    this.finalScoreEl = document.getElementById('final-score');
    this.finalBestEl = document.getElementById('final-best');
    this.modalRestartBtnEl = document.getElementById('modal-restart-btn');

    this.renderer = new BoardRenderer(this.boardCanvas);
    this.dockSlotEls = [];
    this.dragState = null;
    this.preview = null;
    this.lastFrameTime = 0;

    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerCancel = this._onPointerCancel.bind(this);

    this._buildDock();
    this._bindControls();
    window.addEventListener('resize', () => this.renderer.resize());

    this.syncMuteButton();
    this.syncModeUI();
    this.syncHUD();
    this.renderDock();
    this._startLoop();
  }

  _startLoop() {
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      requestAnimationFrame(tick);
      const dt = Math.min(50, Math.max(0, now - this.lastFrameTime));
      this.lastFrameTime = now;
      try {
        this.renderer.render(this.engine, this.preview, dt);
      } catch (err) {
        console.error('Render error:', err);
      }
    };
    requestAnimationFrame(tick);
  }

  _buildDock() {
    this.dockEl.innerHTML = '';
    this.dockSlotEls = [];
    for (let i = 0; i < DOCK_SIZE; i++) {
      const slot = document.createElement('div');
      slot.className = 'dock-slot';
      slot.dataset.slotIndex = String(i);
      slot.addEventListener('pointerdown', (e) => this._startDrag(e, i));
      this.dockEl.appendChild(slot);
      this.dockSlotEls.push(slot);
    }
  }

  _bindControls() {
    this.muteBtnEl.addEventListener('click', () => {
      const nextMuted = !this.sound.isMuted();
      this.sound.setMuted(nextMuted);
      this.syncMuteButton();
      this.onMuteChange?.(nextMuted);
    });

    const handleRestart = () => {
      this._cancelDrag();
      this.engine.reset();
      this.renderer.clearEffects();
      this.hideGameOver();
      this.syncHUD();
      this.renderDock();
    };

    this.restartBtnEl.addEventListener('click', handleRestart);
    this.modalRestartBtnEl.addEventListener('click', handleRestart);

    const switchMode = (mode) => {
      if (!this.engine.setMode(mode)) return;
      this._cancelDrag();
      this.renderer.clearEffects();
      this.hideGameOver();
      this.onModeChange?.(mode);
      this.syncModeUI();
      this.syncHUD();
      this.renderDock();
      // Recalculate canvas size in case goal bar visibility changed height
      requestAnimationFrame(() => this.renderer.resize());
    };

    this.modeClassicBtn.addEventListener('click', () => switchMode(GAME_MODES.CLASSIC));
    this.modeCollectorBtn.addEventListener('click', () => switchMode(GAME_MODES.COLLECTOR));
  }

  _vibrate(pattern) {
    if (!this.sound.isMuted() && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported environments
      }
    }
  }

  syncMuteButton() {
    const muted = this.sound.isMuted();
    this.muteBtnEl.setAttribute('aria-pressed', String(muted));
    this.muteBtnEl.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    this.muteIconEl.textContent = muted ? '🔇' : '🔊';
  }

  syncModeUI() {
    const isCollector = this.engine.mode === GAME_MODES.COLLECTOR;
    this.modeClassicBtn.classList.toggle('active', !isCollector);
    this.modeClassicBtn.setAttribute('aria-pressed', String(!isCollector));
    this.modeCollectorBtn.classList.toggle('active', isCollector);
    this.modeCollectorBtn.setAttribute('aria-pressed', String(isCollector));
    this.goalBarEl.classList.toggle('hidden', !isCollector);
  }

  syncHUD() {
    this.scoreEl.textContent = String(this.engine.score);
    this.bestScoreEl.textContent = String(this.engine.bestScore);

    if (this.engine.mode === GAME_MODES.COLLECTOR) {
      const { goalStage, goalType, goalCollected, goalTarget } = this.engine;
      const pct = Math.min(100, Math.round((goalCollected / Math.max(1, goalTarget)) * 100));
      this.goalIconEl.textContent = goalType === 'crown' ? '👑' : '💎';
      this.goalStageEl.textContent = `Goal ${goalStage}`;
      this.goalFillEl.style.width = `${pct}%`;
      this.goalCountEl.textContent = `${goalCollected} / ${goalTarget}`;
    }
  }

  renderDock() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (let i = 0; i < DOCK_SIZE; i++) {
      const slotEl = this.dockSlotEls[i];
      const piece = this.engine.dock[i];
      slotEl.innerHTML = '';
      slotEl.classList.remove('empty', 'dragging', 'unplaceable');

      if (!piece) {
        slotEl.classList.add('empty');
        continue;
      }

      if (!canPieceFitAnywhere(this.engine.board, piece)) {
        slotEl.classList.add('unplaceable');
      }

      const maxDim = Math.max(piece.rows, piece.cols);
      const cellPx = maxDim >= 4 ? 17 : maxDim === 3 ? 19 : DOCK_CELL_PX;
      const canvas = document.createElement('canvas');
      canvas.className = 'dock-piece-canvas';
      renderPieceToCanvas(canvas, piece, cellPx, dpr);
      slotEl.appendChild(canvas);
    }
  }

  _startDrag(event, dockIndex) {
    if (this.engine.isGameOver || this.dragState) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;

    const piece = this.engine.dock[dockIndex];
    if (!piece) return;

    event.preventDefault();
    this.sound.playPickup();

    const boardRect = this.boardCanvas.getBoundingClientRect();
    const cellSize = boardRect.width / GRID_SIZE;
    const liftY = event.pointerType === 'touch' ? TOUCH_DRAG_LIFT_PX : 0;

    const ghost = document.createElement('canvas');
    ghost.className = 'drag-ghost';
    renderPieceToCanvas(ghost, piece, cellSize);
    this.dragLayerEl.innerHTML = '';
    this.dragLayerEl.appendChild(ghost);

    const ghostWidth = piece.cols * cellSize;
    const ghostHeight = piece.rows * cellSize;

    this.dockSlotEls[dockIndex].classList.add('dragging');

    this.dragState = {
      pointerId: event.pointerId,
      dockIndex,
      piece,
      ghost,
      ghostWidth,
      ghostHeight,
      liftY,
      boardLeft: boardRect.left,
      boardTop: boardRect.top,
      cellSize,
      target: null,
    };

    window.addEventListener('pointermove', this._onPointerMove, { passive: false });
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);

    this._updateDragPosition(event.clientX, event.clientY);
  }

  _onPointerMove(event) {
    if (!this.dragState || event.pointerId !== this.dragState.pointerId) return;
    event.preventDefault();
    this._updateDragPosition(event.clientX, event.clientY);
  }

  _updateDragPosition(clientX, clientY) {
    const state = this.dragState;
    if (!state) return;

    const left = clientX - state.ghostWidth / 2;
    const top = clientY - state.ghostHeight / 2 - state.liftY;
    state.ghost.style.transform = `translate3d(${left}px, ${top}px, 0)`;

    const anchorCol = Math.round((left - state.boardLeft) / state.cellSize);
    const anchorRow = Math.round((top - state.boardTop) / state.cellSize);

    const inBoundsCells = [];
    state.piece.cells.forEach(([dr, dc], idx) => {
      const r = anchorRow + dr;
      const c = anchorCol + dc;
      if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) {
        const collectible =
          idx === state.piece.collectibleCellIndex && state.piece.collectibleType
            ? state.piece.collectibleType
            : null;
        inBoundsCells.push({ r, c, collectible });
      }
    });

    if (inBoundsCells.length === 0) {
      state.target = null;
      this.preview = null;
      return;
    }

    const isValid = this.engine.canPlaceDockPiece(state.dockIndex, anchorRow, anchorCol);
    state.target = { row: anchorRow, col: anchorCol, isValid };

    let clearRows = [];
    let clearCols = [];
    if (isValid) {
      const lines = this.engine.getPreviewClearLines(state.dockIndex, anchorRow, anchorCol);
      clearRows = lines.fullRows;
      clearCols = lines.fullCols;
    }

    this.preview = {
      isValid,
      themeKey: state.piece.themeKey,
      cells: inBoundsCells,
      clearRows,
      clearCols,
    };
  }

  _onPointerUp(event) {
    if (!this.dragState || event.pointerId !== this.dragState.pointerId) return;

    const { dockIndex, target } = this.dragState;
    this._cancelDrag();

    if (!target) return;

    if (!target.isValid) {
      this.sound.playInvalid();
      return;
    }

    const result = this.engine.placeDockPiece(dockIndex, target.row, target.col);
    if (!result.placed) {
      this.sound.playInvalid();
      return;
    }

    this.syncHUD();
    this.renderDock();
    this.renderer.triggerPlacementPop(result.placedCells);

    if (result.linesCleared > 0) {
      this.renderer.triggerClearEffects(result);
      this.sound.playClear(result.linesCleared, result.combo);
      if (result.goalCompleted) {
        this.sound.playGoalComplete();
      } else if (result.collectedItems.length > 0) {
        this.sound.playGemCollect();
      }
      this._vibrate([14, 24, 20]);
    } else {
      this.sound.playPlace();
      this._vibrate(10);
    }

    if (result.isNewBest) {
      this.onBestScoreChange?.(this.engine.bestScore, this.engine.mode);
    }

    if (result.isGameOver) {
      setTimeout(() => {
        this.sound.playGameOver();
        this.showGameOver();
      }, 280);
    }
  }

  _onPointerCancel(event) {
    if (!this.dragState || event.pointerId !== this.dragState.pointerId) return;
    this._cancelDrag();
  }

  _cancelDrag() {
    if (!this.dragState) return;
    const { dockIndex } = this.dragState;
    this.dockSlotEls[dockIndex]?.classList.remove('dragging');
    this.dragLayerEl.innerHTML = '';
    this.preview = null;
    this.dragState = null;

    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
  }

  showGameOver() {
    this.finalScoreEl.textContent = String(this.engine.score);
    this.finalBestEl.textContent = String(this.engine.bestScore);
    this.overlayEl.classList.remove('hidden');
  }

  hideGameOver() {
    this.overlayEl.classList.add('hidden');
  }
}
