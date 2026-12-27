export type PlayerSide = 1 | 2;
export type PieceCode = 0 | 1 | 2 | 3 | 4;
export type GameMode = 'pvp' | 'pc-easy' | 'pc-hard';
export type DifficultyLevel = 'easy' | 'hard';
export type GameStatus = 'idle' | 'playing' | 'multi-jump' | 'finished';

export interface BoardCoord {
  x: number;
  y: number;
}

export interface BoardMove {
  from: BoardCoord;
  to: BoardCoord;
  isCapture: boolean;
}

export interface MoveResult {
  valid: boolean;
  board: PieceCode[];
  multiJump: boolean;
  captured: BoardCoord | null;
  crowned: boolean;
}

export interface HistorySnapshot {
  board: PieceCode[];
  turn: PlayerSide;
  multiJumpPiece: BoardCoord | null;
}

export interface PieceCounts {
  red: number;
  yellow: number;
}

export interface CheckersGameResult {
  winner: PlayerSide;
  reason: 'no-pieces' | 'no-moves';
  counts: PieceCounts;
  mode: GameMode;
  movesCount: number;
}

export interface CheckersStorageRecord {
  redWins: number;
  yellowWins: number;
  pcWins: number;
  gamesPlayed: number;
}
