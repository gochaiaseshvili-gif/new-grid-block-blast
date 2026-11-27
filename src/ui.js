import { getLevelLinesTarget } from './constants.js';
import { BoardRenderer } from './renderer.js';

export class GameUI {
  constructor({ engine, sound, onBestScoreChange, onMuteChange, onLevelChange }) {
    this.engine = engine;
    this.sound = sound;
    this.onBestScoreChange = onBestScoreChange;
    this.onMuteChange = onMuteChange;
    this.onLevelChange = onLevelChange;

    this.boardCanvas = document.getElementById('board-canvas');
    this.nextCanvas = document.getElementById('next-canvas');
    this.scoreEl = document.getElementById('score-value');
    this.bestScoreEl = document.getElementById('best-score-value');
    this.levelBadgeEl = document.getElementById('level-badge');
    this.levelFillEl = document.getElementById('level-progress-fill');
    this.levelTextEl = document.getElementById('level-progress-text');

    this.pauseBtnEl = document.getElementById('pause-btn');
    this.pauseIconEl = document.getElementById('pause-icon');
    this.pausedBannerEl = document.getElementById('paused-banner');
    this.muteBtnEl = document.getElementById('mute-btn');
    this.muteIconEl = document.getElementById('mute-icon');
    this.restartBtnEl = document.getElementById('restart-btn');

    this.btnLeftEl = document.getElementById('btn-left');
    this.btnRotateEl = document.getElementById('btn-rotate');
    this.btnDropEl = document.getElementById('btn-drop');
    this.btnRightEl = document.getElementById('btn-right');

    this.levelOverlayEl = document.getElementById('level-overlay');
    this.levelCompleteTitleEl = document.getElementById('level-complete-title');
    this.levelBonusTextEl = document.getElementById('level-bonus-text');
    this.levelScoreValueEl = document.getElementById('level-score-value');
    this.nextGoalValueEl = document.getElementById('next-goal-value');
    this.nextLevelBtnEl = document.getElementById('next-level-btn');

    this.overlayEl = document.getElementById('gameover-overlay');
    this.finalScoreEl = document.getElementById('final-score');
    this.finalBestEl = document.getElementById('final-best');
    this.modalRetryBtnEl = document.getElementById('modal-retry-btn');
    this.modalRestartBtnEl = document.getElementById('modal-restart-btn');

    this.renderer = new BoardRenderer(this.boardCanvas, this.nextCanvas);
    this.gesture = null;
    this.lastFrameTime = 0;
    this.rafId = 0;

    this._bindControls();
    this._bindBoardGestures();
    this._bindKeyboard();
    window.addEventListener('resize', () => {
      this.renderer.resize();
      this.renderer.renderNextPiece(this.engine.nextPiece);
    });

    this.syncMuteButton();
    this.syncPauseButton();
    this.syncHUD();
    this._startLoop();
  }

  _startLoop() {
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(50, Math.max(0, now - this.lastFrameTime));
      this.lastFrameTime = now;

      try {
        const res = this.engine.update(dt);
        if (res.locked) {
          this._handleLockResult(res);
        }
        this.renderer.render(this.engine, dt);
      } catch (err) {
        console.error('Game loop error:', err);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _bindControls() {
    this.muteBtnEl.addEventListener('click', () => {
      const nextMuted = !this.sound.isMuted();
      this.sound.setMuted(nextMuted);
      this.syncMuteButton();
      this.onMuteChange?.(nextMuted);
    });

    this.pauseBtnEl.addEventListener('click', () => {
      this.engine.togglePause();
      this.syncPauseButton();
    });

    const handleRetryLevel = () => {
      this.engine.retryLevel();
      this.renderer.clearEffects();
      this.hideOverlays();
      this.syncPauseButton();
      this.syncHUD();
    };

    const handleRestartAll = () => {
      this.engine.reset();
      this.renderer.clearEffects();
      this.onLevelChange?.(this.engine.level);
      this.hideOverlays();
      this.syncPauseButton();
      this.syncHUD();
    };

    const handleNextLevel = () => {
      this.engine.nextLevel();
      this.renderer.clearEffects();
      this.onLevelChange?.(this.engine.level);
      this.hideOverlays();
      this.syncPauseButton();
      this.syncHUD();
    };

    this.restartBtnEl.addEventListener('click', handleRetryLevel);
    this.modalRetryBtnEl.addEventListener('click', handleRetryLevel);
    this.modalRestartBtnEl.addEventListener('click', handleRestartAll);
    this.nextLevelBtnEl.addEventListener('click', handleNextLevel);

    const bindTap = (el, fn) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        fn();
      });
    };

    bindTap(this.btnLeftEl, () => this._moveHorizontal(-1));
    bindTap(this.btnRightEl, () => this._moveHorizontal(1));
    bindTap(this.btnRotateEl, () => this._rotate());
    bindTap(this.btnDropEl, () => this._hardDrop());
  }

  _bindBoardGestures() {
    this.boardCanvas.addEventListener('pointerdown', (e) => {
      if (!this.engine.canInteract()) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      this.boardCanvas.setPointerCapture?.(e.pointerId);

      const now = performance.now();
      this.gesture = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastStepX: e.clientX,
        lastStepY: e.clientY,
        startTime: now,
        axis: null, // 'x' or 'y' once locked in, preventing accidental drops while swiping horizontally
        didMove: false,
      };
    });

    this.boardCanvas.addEventListener('pointermove', (e) => {
      if (!this.gesture || e.pointerId !== this.gesture.pointerId) return;
      if (!this.engine.canInteract()) return;

      const g = this.gesture;
      const totalDx = e.clientX - g.startX;
      const totalDy = e.clientY - g.startY;
      const stepPx = Math.max(18, this.renderer.cellSize * 0.9);

      // Lock primary drag axis once movement exceeds 14px so horizontal swipes never trigger drops
      if (!g.axis && (Math.abs(totalDx) > 14 || Math.abs(totalDy) > 14)) {
        g.axis = Math.abs(totalDx) >= Math.abs(totalDy) ? 'x' : 'y';
      }

      if (g.axis === 'x') {
        const dx = e.clientX - g.lastStepX;
        if (Math.abs(dx) >= stepPx) {
          const steps = Math.trunc(dx / stepPx);
          const dir = Math.sign(steps);
          for (let i = 0; i < Math.abs(steps); i++) {
            this._moveHorizontal(dir);
          }
          g.lastStepX += steps * stepPx;
          g.didMove = true;
        }
      } else if (g.axis === 'y') {
        // Gentle controlled soft drop on downward drag (1 row per step)
        const dy = e.clientY - g.lastStepY;
        if (dy >= stepPx) {
          const res = this.engine.softDropStep();
          if (res.moved) {
            this.sound.playSoftDrop();
            this.syncScores();
            if (res.isNewBest) {
              this.onBestScoreChange?.(this.engine.bestScore);
            }
          }
          g.lastStepY += stepPx;
          g.didMove = true;
        }
      }
    });

    const endGesture = (e) => {
      if (!this.gesture || e.pointerId !== this.gesture.pointerId) return;
      const g = this.gesture;
      this.gesture = null;

      if (!this.engine.canInteract()) return;

      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      const elapsed = Math.max(1, performance.now() - g.startTime);
      const vy = dy / elapsed; // px per ms

      // Deliberate fast flick down -> Hard Drop (only if not swiping horizontally)
      if (g.axis !== 'x' && dy > 52 && dy > Math.abs(dx) * 1.5 && vy > 0.85 && elapsed < 260) {
        this._hardDrop();
        return;
      }

      // Clean tap on the board -> Rotate clockwise
      if (!g.didMove && Math.abs(dx) < 14 && Math.abs(dy) < 14) {
        this._rotate();
      }
    };

    this.boardCanvas.addEventListener('pointerup', endGesture);
    this.boardCanvas.addEventListener('pointercancel', () => {
      this.gesture = null;
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'p' || e.key === 'P') {
        this.engine.togglePause();
        this.syncPauseButton();
        return;
      }
      if (!this.engine.canInteract()) return;

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          this._moveHorizontal(-1);
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          this._moveHorizontal(1);
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
        case 'r':
        case 'R':
          e.preventDefault();
          this._rotate();
          break;
        case 'ArrowDown':
        case 's':
        case 'S': {
          e.preventDefault();
          const res = this.engine.softDropStep();
          if (res.moved) {
            this.sound.playSoftDrop();
            this.syncScores();
            if (res.isNewBest) {
              this.onBestScoreChange?.(this.engine.bestScore);
            }
          }
          break;
        }
        case ' ':
          e.preventDefault();
          this._hardDrop();
          break;
      }
    });
  }

  _moveHorizontal(delta) {
    if (this.engine.moveHorizontal(delta)) {
      this.sound.playMove();
    }
  }

  _rotate() {
    if (this.engine.rotateActive()) {
      this.sound.playRotate();
    }
  }

  _hardDrop() {
    const res = this.engine.hardDrop();
    if (res.locked) {
      if (res.trail) {
        this.renderer.addHardDropTrail(res.trail);
      }
      this._handleLockResult(res);
    }
  }

  _handleLockResult(result) {
    this.syncHUD();

    if (result.linesCleared > 0) {
      this.renderer.addRowClearEffect(result.clearedRowData, {
        clearScore: result.clearScore,
        linesCleared: result.linesCleared,
        combo: result.combo,
        perfectClear: result.perfectClear,
      });
      this.sound.playClear(result.linesCleared, result.combo);
      this._vibrate([12, 22, 18]);
    } else if (result.isHardDrop) {
      this.sound.playHardDrop();
      this._vibrate(12);
    } else {
      this.sound.playLock();
      this._vibrate(8);
    }

    if (result.isNewBest) {
      this.onBestScoreChange?.(this.engine.bestScore);
    }

    if (result.levelCompleted) {
      setTimeout(() => {
        this.sound.playLevelComplete();
        this._vibrate([18, 30, 26]);
        this.showLevelComplete(result.levelBonus);
      }, 280);
    } else if (result.isGameOver) {
      setTimeout(() => {
        this.sound.playGameOver();
        this.showGameOver();
      }, 240);
    }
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

  syncPauseButton() {
    const paused = this.engine.isPaused;
    this.pauseBtnEl.setAttribute('aria-pressed', String(paused));
    this.pauseBtnEl.setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
    this.pauseIconEl.textContent = paused ? '▶' : '⏸';
    this.pausedBannerEl.classList.toggle('hidden', !paused);
  }

  syncScores() {
    this.scoreEl.textContent = String(this.engine.score);
    this.bestScoreEl.textContent = String(this.engine.bestScore);
  }

  syncHUD() {
    this.syncScores();
    const { level, levelLines, levelLinesTarget } = this.engine;
    const pct = Math.min(100, Math.round((levelLines / Math.max(1, levelLinesTarget)) * 100));
    this.levelBadgeEl.textContent = `LVL ${level}`;
    this.levelFillEl.style.width = `${pct}%`;
    this.levelTextEl.textContent = `${Math.min(levelLines, levelLinesTarget)} / ${levelLinesTarget} lines`;
    this.renderer.renderNextPiece(this.engine.nextPiece);
  }

  showLevelComplete(levelBonus) {
    this.levelCompleteTitleEl.textContent = `Level ${this.engine.level} Cleared!`;
    this.levelBonusTextEl.textContent = `+${levelBonus}`;
    this.levelScoreValueEl.textContent = String(this.engine.score);
    this.nextGoalValueEl.textContent = `${getLevelLinesTarget(this.engine.level + 1)} lines`;
    this.levelOverlayEl.classList.remove('hidden');
  }

  showGameOver() {
    this.finalScoreEl.textContent = String(this.engine.score);
    this.finalBestEl.textContent = String(this.engine.bestScore);
    this.overlayEl.classList.remove('hidden');
  }

  hideOverlays() {
    this.levelOverlayEl.classList.add('hidden');
    this.overlayEl.classList.add('hidden');
  }
}
