import {
  COLS,
  HIDDEN_ROWS,
  LOCK_DELAY_MS,
  PIECE_THEMES,
  VISIBLE_ROWS,
} from './constants.js';

const MAX_PARTICLES = 180;

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws a rich 3D beveled block with top/left highlight, bottom/right shade,
 * inner glossy sheen, and subtle drop shadow.
 */
export function drawBeveledBlock(ctx, x, y, size, themeKey, options = {}) {
  const theme = PIECE_THEMES[themeKey] || PIECE_THEMES.I;
  const pad = Math.max(1, size * 0.05);
  const bx = x + pad;
  const by = y + pad;
  const bw = size - pad * 2;
  const bh = size - pad * 2;
  const bevel = Math.max(2.5, bw * 0.16);
  const radius = Math.max(3, bw * 0.18);
  const alpha = options.alpha ?? 1;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Subtle drop shadow
  ctx.fillStyle = 'rgba(4, 8, 20, 0.45)';
  drawRoundedRect(ctx, bx + 1.5, by + 2.5, bw, bh, radius);
  ctx.fill();

  // Base fill with subtle vertical depth gradient
  const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
  grad.addColorStop(0, theme.light);
  grad.addColorStop(0.22, theme.base);
  grad.addColorStop(1, theme.dark);
  drawRoundedRect(ctx, bx, by, bw, bh, radius);
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip interior for crisp 3D bevel facets
  ctx.clip();

  // Top bevel highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bw, by);
  ctx.lineTo(bx + bw - bevel, by + bevel);
  ctx.lineTo(bx + bevel, by + bevel);
  ctx.closePath();
  ctx.fill();

  // Left bevel highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bevel, by + bevel);
  ctx.lineTo(bx + bevel, by + bh - bevel);
  ctx.lineTo(bx, by + bh);
  ctx.closePath();
  ctx.fill();

  // Bottom bevel shade
  ctx.fillStyle = 'rgba(6, 10, 24, 0.42)';
  ctx.beginPath();
  ctx.moveTo(bx, by + bh);
  ctx.lineTo(bx + bevel, by + bh - bevel);
  ctx.lineTo(bx + bw - bevel, by + bh - bevel);
  ctx.lineTo(bx + bw, by + bh);
  ctx.closePath();
  ctx.fill();

  // Right bevel shade
  ctx.fillStyle = 'rgba(6, 10, 24, 0.28)';
  ctx.beginPath();
  ctx.moveTo(bx + bw, by);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx + bw - bevel, by + bh - bevel);
  ctx.lineTo(bx + bw - bevel, by + bevel);
  ctx.closePath();
  ctx.fill();

  // Inner glossy specular pill
  const innerX = bx + bevel * 0.9;
  const innerY = by + bevel * 0.85;
  const innerW = bw - bevel * 1.8;
  const innerH = Math.max(2, (bh - bevel * 1.8) * 0.42);
  const gloss = ctx.createLinearGradient(innerX, innerY, innerX, innerY + innerH);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
  drawRoundedRect(ctx, innerX, innerY, innerW, innerH, radius * 0.5);
  ctx.fillStyle = gloss;
  ctx.fill();

  // Subtle inner rim highlight
  if (options.highlightGlow) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, bx + 0.75, by + 0.75, bw - 1.5, bh - 1.5, radius);
    ctx.stroke();
  }

  ctx.restore();
}

export class BoardRenderer {
  constructor(canvas, nextCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.nextCanvas = nextCanvas;
    this.nextCtx = nextCanvas.getContext('2d');

    this.dpr = 1;
    this.width = 0;
    this.height = 0;
    this.cellSize = 24;

    this.particles = [];
    this.trails = [];
    this.popups = [];
    this.clearFlashes = [];
    this.shakeTime = 0;
    this.shakeDuration = 220;
    this.shakeAmplitude = 0;

    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.cellSize = this.width / COLS;

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    const nextRect = this.nextCanvas.getBoundingClientRect();
    if (nextRect.width > 0 && nextRect.height > 0) {
      this.nextCanvas.width = Math.round(nextRect.width * this.dpr);
      this.nextCanvas.height = Math.round(nextRect.height * this.dpr);
    }
  }

  clearEffects() {
    this.particles.length = 0;
    this.trails.length = 0;
    this.popups.length = 0;
    this.clearFlashes.length = 0;
    this.shakeTime = 0;
    this.shakeAmplitude = 0;
  }

  addHardDropTrail(trail) {
    if (!trail || !trail.cells?.length) return;
    this.trails.push({
      themeKey: trail.themeKey,
      cells: trail.cells,
      age: 0,
      duration: 240,
    });
  }

  addRowClearEffect(clearedRowData, { clearScore = 0, linesCleared = 1, combo = 1, perfectClear = false } = {}) {
    if (!clearedRowData || clearedRowData.length === 0) return;

    const cs = this.cellSize;
    let avgVisRow = 0;

    for (const rowInfo of clearedRowData) {
      const visRow = rowInfo.row - HIDDEN_ROWS;
      avgVisRow += visRow;

      this.clearFlashes.push({
        visRow,
        age: 0,
        duration: 240,
      });

      // Wave-like particle burst sweeping left-to-right across the cleared row
      for (const { col, themeKey } of rowInfo.cells) {
        const theme = PIECE_THEMES[themeKey] || PIECE_THEMES.I;
        const cx = (col + 0.5) * cs;
        const cy = (visRow + 0.5) * cs;
        const waveDelay = col * 16;

        for (let k = 0; k < 3; k++) {
          if (this.particles.length >= MAX_PARTICLES) {
            this.particles.shift();
          }
          const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
          const speed = (65 + Math.random() * 115) * (cs / 24);
          this.particles.push({
            x: cx + (Math.random() - 0.5) * cs * 0.5,
            y: cy + (Math.random() - 0.5) * cs * 0.4,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 25,
            size: (2.5 + Math.random() * 3.5) * (cs / 24),
            color: k === 0 ? theme.light : theme.base,
            age: -waveDelay,
            duration: 380 + Math.random() * 180,
          });
        }
      }
    }

    avgVisRow /= clearedRowData.length;
    const popupY = Math.max(cs * 2, Math.min(this.height - cs * 2, (avgVisRow + 0.5) * cs));

    if (clearScore > 0) {
      this.popups.push({
        text: `+${clearScore}`,
        subtext: perfectClear
          ? 'PERFECT CLEAR!'
          : combo > 1
            ? `COMBO x${combo}!`
            : linesCleared === 4
              ? 'QUAD CLEAR!'
              : linesCleared === 3
                ? 'TRIPLE!'
                : linesCleared === 2
                  ? 'DOUBLE!'
                  : '',
        x: this.width / 2,
        y: popupY,
        age: 0,
        duration: 900,
        accent: perfectClear || linesCleared >= 4 ? '#facc15' : '#38bdf8',
      });
    }

    if (linesCleared >= 2 || combo >= 2) {
      this.shakeTime = this.shakeDuration;
      this.shakeAmplitude = Math.min(4.2, 1.8 + linesCleared * 0.65);
    }
  }

  renderNextPiece(piece) {
    const ctx = this.nextCtx;
    const w = this.nextCanvas.width / this.dpr;
    const h = this.nextCanvas.height / this.dpr;
    if (w <= 0 || h <= 0) return;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (piece) {
      const maxDim = Math.max(piece.cols, piece.rows, 2);
      const cell = Math.min((w - 8) / maxDim, (h - 6) / maxDim, 14);
      const totalW = piece.cols * cell;
      const totalH = piece.rows * cell;
      const ox = (w - totalW) / 2;
      const oy = (h - totalH) / 2;

      for (const [dr, dc] of piece.cells) {
        drawBeveledBlock(ctx, ox + dc * cell, oy + dr * cell, cell, piece.themeKey);
      }
    }

    ctx.restore();
  }

  render(engine, dtMs) {
    if (this.width === 0 || this.height === 0) {
      this.resize();
      if (this.width === 0 || this.height === 0) return;
    }
    const ctx = this.ctx;

    const cs = this.cellSize;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Gentle micro-shake on multi-line clears
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dtMs);
      const ratio = this.shakeTime / this.shakeDuration;
      const amp = this.shakeAmplitude * ratio;
      const sx = (Math.random() - 0.5) * 2 * amp;
      const sy = (Math.random() - 0.5) * 2 * amp;
      ctx.translate(sx, sy);
    }

    // 1. Dark-indigo / slate board background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(1, '#111b33');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle crisp grid cells
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      const x = Math.round(c * cs) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let r = 1; r < VISIBLE_ROWS; r++) {
      const y = Math.round(r * cs) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // 2. Hard-drop light trails (behind active/landed blocks)
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const t = this.trails[i];
      t.age += dtMs;
      if (t.age >= t.duration) {
        this.trails.splice(i, 1);
        continue;
      }
      const alpha = (1 - t.age / t.duration) * 0.38;
      const theme = PIECE_THEMES[t.themeKey] || PIECE_THEMES.I;
      for (const seg of t.cells) {
        const y0 = Math.max(0, (seg.fromRow - HIDDEN_ROWS) * cs);
        const y1 = (seg.toRow - HIDDEN_ROWS + 1) * cs;
        if (y1 <= y0) continue;
        const grad = ctx.createLinearGradient(0, y0, 0, y1);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(1, theme.light);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.fillRect(seg.col * cs + 2, y0, cs - 4, y1 - y0);
        ctx.restore();
      }
    }

    // 3. Landed 3D blocks
    for (let r = HIDDEN_ROWS; r < HIDDEN_ROWS + VISIBLE_ROWS; r++) {
      const visRow = r - HIDDEN_ROWS;
      for (let c = 0; c < COLS; c++) {
        const themeKey = engine.board[r][c];
        if (themeKey) {
          drawBeveledBlock(ctx, c * cs, visRow * cs, cs, themeKey);
        }
      }
    }

    // 4. Active piece: Ghost landing outline + clear anticipation + falling 3D piece
    const piece = engine.activePiece;
    if (piece) {
      const ghostRow = engine.getGhostRow();
      const previewClearRows = engine.getPreviewClearRows();

      // Golden shimmer on rows that will clear at landing position
      if (previewClearRows.length > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.lineWidth = 1.5;
        for (const r of previewClearRows) {
          const visRow = r - HIDDEN_ROWS;
          if (visRow >= 0 && visRow < VISIBLE_ROWS) {
            ctx.fillRect(1, visRow * cs + 1, this.width - 2, cs - 2);
            ctx.strokeRect(1, visRow * cs + 1, this.width - 2, cs - 2);
          }
        }
        ctx.restore();
      }

      // Ghost piece outline
      const theme = PIECE_THEMES[piece.themeKey] || PIECE_THEMES.I;
      for (const [dr, dc] of piece.cells) {
        const visRow = ghostRow + dr - HIDDEN_ROWS;
        const col = engine.activeCol + dc;
        if (visRow < 0 || visRow >= VISIBLE_ROWS) continue;
        const pad = Math.max(1.5, cs * 0.08);
        ctx.save();
        drawRoundedRect(ctx, col * cs + pad, visRow * cs + pad, cs - pad * 2, cs - pad * 2, cs * 0.18);
        ctx.fillStyle = theme.glow;
        ctx.globalAlpha = 0.24;
        ctx.fill();
        ctx.globalAlpha = 0.78;
        ctx.strokeStyle = theme.light;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.restore();
      }

      // Active falling piece (slight gentle pulse during 500ms lock delay)
      const lockProgress = engine.isGrounded ? Math.min(1, engine.lockTimerMs / LOCK_DELAY_MS) : 0;
      const activeAlpha = engine.isGrounded ? 1 - lockProgress * 0.22 : 1;

      for (const [dr, dc] of piece.cells) {
        const visRow = engine.activeRow + dr - HIDDEN_ROWS;
        const col = engine.activeCol + dc;
        if (visRow < 0 || visRow >= VISIBLE_ROWS) continue;
        drawBeveledBlock(ctx, col * cs, visRow * cs, cs, piece.themeKey, {
          alpha: activeAlpha,
          highlightGlow: true,
        });
      }
    }

    // 5. Row clear wave flash
    for (let i = this.clearFlashes.length - 1; i >= 0; i--) {
      const f = this.clearFlashes[i];
      f.age += dtMs;
      if (f.age >= f.duration) {
        this.clearFlashes.splice(i, 1);
        continue;
      }
      const p = f.age / f.duration;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.72;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, f.visRow * cs, this.width, cs);
      ctx.restore();
    }

    // 6. Wave particles (strict cleanup every frame)
    const dtSec = dtMs / 1000;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dtMs;
      if (p.age < 0) continue; // Waiting for wave delay
      if (p.age >= p.duration) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 320 * dtSec; // Gentle gravity
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;

      const life = 1 - p.age / p.duration;
      ctx.save();
      ctx.globalAlpha = life;
      ctx.fillStyle = p.color;
      drawRoundedRect(ctx, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size, p.size * 0.3);
      ctx.fill();
      ctx.restore();
    }

    // 7. Floating score popups (+100, +300, Combo!)
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dtMs;
      if (pop.age >= pop.duration) {
        this.popups.splice(i, 1);
        continue;
      }
      const t = pop.age / pop.duration;
      const yOffset = -t * 42;
      const alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (pop.subtext) {
        ctx.font = `800 ${Math.round(cs * 0.56)}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = '#0b1220';
        ctx.fillText(pop.subtext, pop.x + 1, pop.y + yOffset - cs * 0.65 + 1.5);
        ctx.fillStyle = pop.accent;
        ctx.fillText(pop.subtext, pop.x, pop.y + yOffset - cs * 0.65);
      }

      ctx.font = `900 ${Math.round(cs * 0.78)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = '#0b1220';
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + yOffset + 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pop.text, pop.x, pop.y + yOffset);
      ctx.restore();
    }

    ctx.restore();
  }
}
