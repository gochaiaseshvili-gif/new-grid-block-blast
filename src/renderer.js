import { BLOCK_THEMES, GRID_SIZE } from './constants.js';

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
 * Draws a crisp glowing Gem (diamond) or Crown icon centered inside a block.
 */
export function drawCollectibleIcon(ctx, cx, cy, size, type, pulse = 0) {
  const scale = 1 + Math.sin(pulse) * 0.06;
  const r = size * 0.27 * scale;

  ctx.save();
  ctx.translate(cx, cy);

  if (type === 'gem') {
    // Soft glowing aura
    ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowBlur = 8;

    // Faceted diamond gem
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.05);
    ctx.lineTo(r * 0.95, -r * 0.22);
    ctx.lineTo(0, r * 1.08);
    ctx.lineTo(-r * 0.95, -r * 0.22);
    ctx.closePath();

    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, '#67e8f9');
    grad.addColorStop(1, '#ec4899');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 1.3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.stroke();

    // Inner facet highlight
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.22);
    ctx.lineTo(0, -r * 0.82);
    ctx.lineTo(r * 0.45, -r * 0.22);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();
  } else if (type === 'crown') {
    ctx.shadowColor = 'rgba(254, 240, 138, 0.95)';
    ctx.shadowBlur = 8;

    const w = r * 1.15;
    const h = r * 0.85;
    ctx.beginPath();
    ctx.moveTo(-w, h * 0.72);
    ctx.lineTo(-w * 0.92, -h * 0.55);
    ctx.lineTo(-w * 0.38, h * 0.08);
    ctx.lineTo(0, -h * 0.95);
    ctx.lineTo(w * 0.38, h * 0.08);
    ctx.lineTo(w * 0.92, -h * 0.55);
    ctx.lineTo(w, h * 0.72);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -h, 0, h);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.5, '#facc15');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 1.3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Center jewel dot
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, h * 0.22, Math.max(1.6, r * 0.19), 0, Math.PI * 2);
    ctx.fillStyle = '#f43f5e';
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders a tactile 3D glossy block with top/left highlight bevel,
 * subtle inner glow, crisp edges, and soft drop shadow.
 */
export function drawGlossyBlock(ctx, x, y, size, themeKey, options = {}) {
  const theme = BLOCK_THEMES[themeKey] || BLOCK_THEMES.cyan;
  const pad = Math.max(1.5, size * 0.055);
  const scale = options.scale ?? 1;
  const alpha = options.alpha ?? 1;

  const cx = x + size / 2;
  const cy = y + size / 2;
  const bw = (size - pad * 2) * scale;
  const bh = (size - pad * 2) * scale;
  const bx = cx - bw / 2;
  const by = cy - bh / 2;
  const bevel = Math.max(3, bw * 0.15);
  const radius = Math.max(4, bw * 0.2);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Soft drop shadow
  ctx.fillStyle = 'rgba(3, 7, 18, 0.52)';
  drawRoundedRect(ctx, bx + 1.5, by + 2.8, bw, bh, radius);
  ctx.fill();

  // Main vivid gradient body
  const bodyGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  bodyGrad.addColorStop(0, theme.light);
  bodyGrad.addColorStop(0.18, theme.mid);
  bodyGrad.addColorStop(0.68, theme.base);
  bodyGrad.addColorStop(1, theme.dark);

  drawRoundedRect(ctx, bx, by, bw, bh, radius);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Interior bevel facets + glossy top sheen
  ctx.save();
  ctx.clip();

  // Top luminous bevel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bw, by);
  ctx.lineTo(bx + bw - bevel, by + bevel);
  ctx.lineTo(bx + bevel, by + bevel);
  ctx.closePath();
  ctx.fill();

  // Left highlight bevel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bevel, by + bevel);
  ctx.lineTo(bx + bevel, by + bh - bevel);
  ctx.lineTo(bx, by + bh);
  ctx.closePath();
  ctx.fill();

  // Bottom shaded bevel
  ctx.fillStyle = 'rgba(4, 8, 22, 0.42)';
  ctx.beginPath();
  ctx.moveTo(bx, by + bh);
  ctx.lineTo(bx + bevel, by + bh - bevel);
  ctx.lineTo(bx + bw - bevel, by + bh - bevel);
  ctx.lineTo(bx + bw, by + bh);
  ctx.closePath();
  ctx.fill();

  // Right shaded bevel
  ctx.fillStyle = 'rgba(4, 8, 22, 0.26)';
  ctx.beginPath();
  ctx.moveTo(bx + bw, by);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx + bw - bevel, by + bh - bevel);
  ctx.lineTo(bx + bw - bevel, by + bevel);
  ctx.closePath();
  ctx.fill();

  // Glossy upper glass reflection pill
  const glossX = bx + bevel * 0.85;
  const glossY = by + bevel * 0.72;
  const glossW = bw - bevel * 1.7;
  const glossH = Math.max(3, (bh - bevel * 1.7) * 0.4);
  const glossGrad = ctx.createLinearGradient(glossX, glossY, glossX, glossY + glossH);
  glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
  drawRoundedRect(ctx, glossX, glossY, glossW, glossH, radius * 0.55);
  ctx.fillStyle = glossGrad;
  ctx.fill();

  ctx.restore();

  // Crisp outer edge highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, radius);
  ctx.stroke();

  // Collectible Gem / Crown icon if present
  if (options.collectible) {
    drawCollectibleIcon(ctx, cx, cy, bw, options.collectible, options.pulse ?? 0);
  }

  ctx.restore();
}

/**
 * Renders a piece cleanly onto a standalone canvas (used for dock slots & floating drag ghost).
 */
export function renderPieceToCanvas(canvas, piece, cellSize, dpr = Math.min(window.devicePixelRatio || 1, 2)) {
  const width = Math.ceil(piece.cols * cellSize);
  const height = Math.ceil(piece.rows * cellSize);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  piece.cells.forEach(([r, c], idx) => {
    const collectible =
      idx === piece.collectibleCellIndex && piece.collectibleType ? piece.collectibleType : null;
    drawGlossyBlock(ctx, c * cellSize, r * cellSize, cellSize, piece.themeKey, { collectible });
  });

  ctx.restore();
}

export class BoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.width = 0;
    this.height = 0;
    this.cellSize = 40;
    this.elapsedSec = 0;

    this.particles = [];
    this.popups = [];
    this.clearFlashes = [];
    this.placePops = new Map(); // "r,c" -> ageMs
    this.shakeTime = 0;
    this.shakeDuration = 200;
    this.shakeAmplitude = 0;

    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.cellSize = this.width / GRID_SIZE;

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  clearEffects() {
    this.particles.length = 0;
    this.popups.length = 0;
    this.clearFlashes.length = 0;
    this.placePops.clear();
    this.shakeTime = 0;
    this.shakeAmplitude = 0;
  }

  triggerPlacementPop(placedCells) {
    for (const [r, c] of placedCells) {
      this.placePops.set(`${r},${c}`, 0);
    }
  }

  triggerClearEffects(result) {
    const cs = this.cellSize;

    for (const item of result.clearedCells) {
      const theme = BLOCK_THEMES[item.themeKey] || BLOCK_THEMES.cyan;
      const cx = (item.col + 0.5) * cs;
      const cy = (item.row + 0.5) * cs;
      const waveDelay = (item.col + item.row) * 8;

      this.clearFlashes.push({
        row: item.row,
        col: item.col,
        age: 0,
        duration: 220,
      });

      const burstCount = item.collectible ? 6 : 3;
      for (let k = 0; k < burstCount; k++) {
        if (this.particles.length >= MAX_PARTICLES) {
          this.particles.shift();
        }
        const angle = Math.random() * Math.PI * 2;
        const speed = (65 + Math.random() * 125) * (cs / 40);
        this.particles.push({
          x: cx + (Math.random() - 0.5) * cs * 0.4,
          y: cy + (Math.random() - 0.5) * cs * 0.4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          size: (3 + Math.random() * 4) * (cs / 40),
          color: item.collectible ? '#fef08a' : k === 0 ? theme.light : theme.mid,
          age: -waveDelay,
          duration: 360 + Math.random() * 160,
        });
      }
    }

    // Subtle micro screen-shake (gentle, never overdone)
    this.shakeTime = this.shakeDuration;
    this.shakeAmplitude = Math.min(3.8, 1.5 + result.linesCleared * 0.7);

    // Floating callout (COMBO x2, DOUBLE CLEAR, GOAL COMPLETE, +score)
    let title = '';
    if (result.goalCompleted) {
      title = `GOAL ${result.completedGoalStage} COMPLETE!`;
    } else if (result.perfectClear) {
      title = 'PERFECT CLEAR!';
    } else if (result.combo > 1) {
      title = `COMBO x${result.combo}`;
    } else if (result.linesCleared >= 3) {
      title = `${result.linesCleared}x MEGA CLEAR!`;
    } else if (result.linesCleared === 2) {
      title = 'DOUBLE CLEAR';
    }

    const avgRow =
      result.clearedCells.reduce((acc, c) => acc + c.row, 0) / Math.max(1, result.clearedCells.length);
    const popupY = Math.max(cs * 1.4, Math.min(this.height - cs * 1.4, (avgRow + 0.5) * cs));

    this.popups.push({
      title,
      scoreText: `+${result.pointsEarned}`,
      x: this.width / 2,
      y: popupY,
      age: 0,
      duration: 920,
      accent: result.goalCompleted || result.perfectClear ? '#facc15' : '#22d3ee',
    });
  }

  render(engine, preview, dtMs) {
    if (this.width === 0 || this.height === 0) {
      this.resize();
      if (this.width === 0 || this.height === 0) return;
    }

    this.elapsedSec += dtMs / 1000;
    const pulse = this.elapsedSec * 4.2;
    const ctx = this.ctx;
    const cs = this.cellSize;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Subtle micro screen-shake decay
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dtMs);
      const amp = this.shakeAmplitude * (this.shakeTime / this.shakeDuration);
      ctx.translate((Math.random() - 0.5) * 2 * amp, (Math.random() - 0.5) * 2 * amp);
    }

    // 1. Deep dark navy/slate board background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, '#0b1224');
    bgGrad.addColorStop(1, '#101a33');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle recessed empty cells
    const cellPad = Math.max(2, cs * 0.065);
    const cellRadius = Math.max(4, cs * 0.16);
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const x = c * cs + cellPad;
        const y = r * cs + cellPad;
        const w = cs - cellPad * 2;
        drawRoundedRect(ctx, x, y, w, w, cellRadius);
        ctx.fillStyle = '#16233f';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 2. Highlight rows & columns that WILL clear when placing the dragged piece
    const previewClearRowSet = new Set(preview?.clearRows || []);
    const previewClearColSet = new Set(preview?.clearCols || []);
    if (preview?.isValid && (previewClearRowSet.size > 0 || previewClearColSet.size > 0)) {
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.lineWidth = 2;
      for (const r of previewClearRowSet) {
        drawRoundedRect(ctx, 2, r * cs + 2, this.width - 4, cs - 4, cellRadius);
        ctx.fill();
        ctx.stroke();
      }
      for (const c of previewClearColSet) {
        drawRoundedRect(ctx, c * cs + 2, 2, cs - 4, this.height - 4, cellRadius);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Placed 3D glossy blocks (with smooth placement pop animation)
    for (const [key, age] of this.placePops.entries()) {
      const nextAge = age + dtMs;
      if (nextAge >= 170) {
        this.placePops.delete(key);
      } else {
        this.placePops.set(key, nextAge);
      }
    }

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = engine.board[r][c];
        if (!cell) continue;
        const popAge = this.placePops.get(`${r},${c}`);
        let scale = 1;
        if (popAge !== undefined) {
          const t = popAge / 170;
          scale = t < 0.6 ? 0.82 + (t / 0.6) * 0.24 : 1.06 - ((t - 0.6) / 0.4) * 0.06;
        }
        drawGlossyBlock(ctx, c * cs, r * cs, cs, cell.themeKey, {
          scale,
          collectible: cell.collectible,
          pulse,
        });

        // Subtle golden rim if this placed block is part of a line about to clear
        if (preview?.isValid && (previewClearRowSet.has(r) || previewClearColSet.has(c))) {
          ctx.save();
          drawRoundedRect(ctx, c * cs + cellPad, r * cs + cellPad, cs - cellPad * 2, cs - cellPad * 2, cellRadius);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 4. Ghost preview on target cells while dragging
    if (preview && preview.cells.length > 0) {
      const theme = BLOCK_THEMES[preview.themeKey] || BLOCK_THEMES.cyan;
      for (const { r, c, collectible } of preview.cells) {
        if (preview.isValid) {
          drawGlossyBlock(ctx, c * cs, r * cs, cs, preview.themeKey, {
            alpha: 0.46,
            collectible,
            pulse,
          });
          ctx.save();
          drawRoundedRect(ctx, c * cs + cellPad, r * cs + cellPad, cs - cellPad * 2, cs - cellPad * 2, cellRadius);
          ctx.strokeStyle = theme.light;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          drawRoundedRect(ctx, c * cs + cellPad, r * cs + cellPad, cs - cellPad * 2, cs - cellPad * 2, cellRadius);
          ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
          ctx.fill();
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 5. Clear cell flashes
    for (let i = this.clearFlashes.length - 1; i >= 0; i--) {
      const f = this.clearFlashes[i];
      f.age += dtMs;
      if (f.age >= f.duration) {
        this.clearFlashes.splice(i, 1);
        continue;
      }
      const alpha = (1 - f.age / f.duration) * 0.78;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      drawRoundedRect(ctx, f.col * cs + cellPad, f.row * cs + cellPad, cs - cellPad * 2, cs - cellPad * 2, cellRadius);
      ctx.fill();
      ctx.restore();
    }

    // 6. Particle bursts (strictly cleaned every frame)
    const dtSec = dtMs / 1000;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dtMs;
      if (p.age < 0) continue;
      if (p.age >= p.duration) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 300 * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;

      const life = 1 - p.age / p.duration;
      ctx.save();
      ctx.globalAlpha = life;
      ctx.fillStyle = p.color;
      drawRoundedRect(ctx, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size, p.size * 0.35);
      ctx.fill();
      ctx.restore();
    }

    // 7. Floating combo / score callouts
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dtMs;
      if (pop.age >= pop.duration) {
        this.popups.splice(i, 1);
        continue;
      }
      const t = pop.age / pop.duration;
      const yOffset = -t * 44;
      const alpha = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (pop.title) {
        ctx.font = `900 ${Math.round(cs * 0.44)}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = 'rgba(4, 8, 22, 0.88)';
        ctx.fillText(pop.title, pop.x + 1.5, pop.y + yOffset - cs * 0.45 + 1.5);
        ctx.fillStyle = pop.accent;
        ctx.fillText(pop.title, pop.x, pop.y + yOffset - cs * 0.45);
      }

      ctx.font = `900 ${Math.round(cs * 0.6)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = 'rgba(4, 8, 22, 0.88)';
      ctx.fillText(pop.scoreText, pop.x + 1.5, pop.y + yOffset + 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pop.scoreText, pop.x, pop.y + yOffset);
      ctx.restore();
    }

    ctx.restore();
  }
}
