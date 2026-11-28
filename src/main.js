import { SoundFX } from './audio.js';
import { GAME_MODES } from './constants.js';
import { GameEngine } from './engine.js';
import {
  loadBestScore,
  loadMode,
  loadMuted,
  saveBestScore,
  saveMode,
  saveMuted,
} from './storage.js';
import { GameUI } from './ui.js';

const initialMode = loadMode();

const engine = new GameEngine({
  mode: initialMode,
  bestScores: {
    [GAME_MODES.CLASSIC]: loadBestScore(GAME_MODES.CLASSIC),
    [GAME_MODES.COLLECTOR]: loadBestScore(GAME_MODES.COLLECTOR),
  },
});

const sound = new SoundFX(loadMuted());

new GameUI({
  engine,
  sound,
  onBestScoreChange: (bestScore, mode) => saveBestScore(bestScore, mode),
  onMuteChange: (isMuted) => saveMuted(isMuted),
  onModeChange: (mode) => saveMode(mode),
});
