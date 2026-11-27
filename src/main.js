import { SoundFX } from './audio.js';
import { GameEngine } from './engine.js';
import {
  loadBestScore,
  loadLevel,
  loadMuted,
  saveBestScore,
  saveLevel,
  saveMuted,
} from './storage.js';
import { GameUI } from './ui.js';

const engine = new GameEngine({
  bestScore: loadBestScore(),
  level: loadLevel(),
});

const sound = new SoundFX(loadMuted());

new GameUI({
  engine,
  sound,
  onBestScoreChange: (bestScore) => saveBestScore(bestScore),
  onMuteChange: (isMuted) => saveMuted(isMuted),
  onLevelChange: (level) => saveLevel(level),
});
