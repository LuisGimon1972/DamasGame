import type {
  CheckersStorageRecord,
  DifficultyLevel,
  GameMode,
  PlayerSide,
} from '../types/checkers.types';

export const BOARD_SIZE = 8;
export const BOARD_CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

export const CHECKERS_DEFAULT_LOCALE = 'en' as const;
export const CHECKERS_STORAGE_KEY = 'checkers_master_pro_stats_v1';

export const DEFAULT_CHECKERS_STATS: CheckersStorageRecord = {
  redWins: 0,
  yellowWins: 0,
  pcWins: 0,
  gamesPlayed: 0,
};

export const PLAYER_LABELS: Record<PlayerSide, string> = {
  1: 'Red',
  2: 'Yellow',
};

export const MODE_LABELS: Record<GameMode, string> = {
  pvp: 'PvP (2 Players)',
  'pc-easy': 'PC Easy',
  'pc-hard': 'PC Hard',
};

export const AI_THINK_DELAY_MS: Record<DifficultyLevel, number> = {
  easy: 380,
  hard: 520,
};

export const CHECKERS_THEME = {
  frameGradient: 'linear-gradient(145deg, #1e3c72 0%, #0d47a1 55%, #07285c 100%)',
  lightSquare: '#cfd8dc',
  darkSquare: '#1b263b',
  redDisc: '#e53935',
  yellowDisc: '#fdd835',
} as const;

/** @deprecated Use CHECKERS_THEME instead. */
export const GRID_CONNECT_THEME = CHECKERS_THEME;
