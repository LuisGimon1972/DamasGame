import { BOARD_CELL_COUNT, BOARD_SIZE } from '../config/checkers.config';
import type {
  BoardCoord,
  BoardMove,
  DifficultyLevel,
  HistorySnapshot,
  MoveResult,
  PieceCode,
  PieceCounts,
  PlayerSide,
} from '../types/checkers.types';

export function toIndex(x: number, y: number): number {
  return y * BOARD_SIZE + x;
}

export function fromIndex(index: number): BoardCoord {
  return {
    x: index % BOARD_SIZE,
    y: Math.floor(index / BOARD_SIZE),
  };
}

export function isInsideBoard(x: number, y: number): boolean {
  return x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE;
}

export function isPlayableSquare(x: number, y: number): boolean {
  return isInsideBoard(x, y) && (x + y) % 2 !== 0;
}

export function getPieceOwner(piece: PieceCode): PlayerSide | null {
  if (piece === 1 || piece === 3) return 1; // Red (Player 1 / bottom -> up)
  if (piece === 2 || piece === 4) return 2; // Yellow (Player 2 / AI / top -> down)
  return null;
}

export function isKing(piece: PieceCode): boolean {
  return piece === 3 || piece === 4;
}

export function createInitialBoard(): PieceCode[] {
  const board: PieceCode[] = Array<PieceCode>(BOARD_CELL_COUNT).fill(0);

  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (!isPlayableSquare(x, y)) continue;
      const idx = toIndex(x, y);
      if (y <= 2)
        board[idx] = 2; // Yellow (AI / top -> moves down)
      else if (y >= 5) board[idx] = 1; // Red (Player 1 / bottom -> moves up)
    }
  }

  return board;
}

export function hasCaptureFrom(board: PieceCode[], x0: number, y0: number): boolean {
  const piece = board[toIndex(x0, y0)] ?? 0;
  const owner = getPieceOwner(piece);
  if (!owner) return false;

  const opponent: PlayerSide = owner === 1 ? 2 : 1;
  const king = isKing(piece);

  for (const dy of [-2, 2]) {
    if (!king) {
      if (owner === 1 && dy > 0) continue;
      if (owner === 2 && dy < 0) continue;
    }

    for (const dx of [-2, 2]) {
      const xd = x0 + dx;
      const yd = y0 + dy;
      if (!isPlayableSquare(xd, yd)) continue;
      if ((board[toIndex(xd, yd)] ?? 0) !== 0) continue;

      const mid = board[toIndex((x0 + xd) / 2, (y0 + yd) / 2)] ?? 0;
      if (getPieceOwner(mid) === opponent) {
        return true;
      }
    }
  }

  return false;
}

export function validateAndApplyMove(
  board: PieceCode[],
  from: BoardCoord,
  to: BoardCoord,
  player: PlayerSide,
  lockedPiece: BoardCoord | null = null,
): MoveResult {
  const invalid: MoveResult = {
    valid: false,
    board,
    multiJump: false,
    captured: null,
    crowned: false,
  };

  if (lockedPiece && (lockedPiece.x !== from.x || lockedPiece.y !== from.y)) {
    return invalid;
  }

  if (!isPlayableSquare(from.x, from.y) || !isPlayableSquare(to.x, to.y)) {
    return invalid;
  }

  const origIdx = toIndex(from.x, from.y);
  const destIdx = toIndex(to.x, to.y);
  const piece = board[origIdx] ?? 0;

  if (getPieceOwner(piece) !== player) return invalid;
  if ((board[destIdx] ?? 0) !== 0) return invalid;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  const king = isKing(piece);
  const opponent: PlayerSide = player === 1 ? 2 : 1;

  const nextBoard = [...board];

  if (!lockedPiece && absDx === 1 && absDy === 1) {
    const canMove = king || (player === 1 && dy === -1) || (player === 2 && dy === 1);
    if (!canMove) return invalid;

    let finalPiece: PieceCode = piece;
    let crowned = false;
    if (piece === 1 && to.y === 0) {
      finalPiece = 3; // Red King
      crowned = true;
    } else if (piece === 2 && to.y === 7) {
      finalPiece = 4; // Yellow King
      crowned = true;
    }

    nextBoard[destIdx] = finalPiece;
    nextBoard[origIdx] = 0;

    return { valid: true, board: nextBoard, multiJump: false, captured: null, crowned };
  }

  if (absDx === 2 && absDy === 2) {
    if (!king) {
      if (player === 1 && dy > 0) return invalid;
      if (player === 2 && dy < 0) return invalid;
    }

    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    const midIdx = toIndex(midX, midY);
    const midPiece = nextBoard[midIdx] ?? 0;

    if (getPieceOwner(midPiece) !== opponent) return invalid;

    nextBoard[midIdx] = 0;
    nextBoard[origIdx] = 0;

    let finalPiece: PieceCode = piece;
    let crowned = false;
    if (piece === 1 && to.y === 0) {
      finalPiece = 3;
      crowned = true;
    } else if (piece === 2 && to.y === 7) {
      finalPiece = 4;
      crowned = true;
    }

    nextBoard[destIdx] = finalPiece;

    const multiJump = hasCaptureFrom(nextBoard, to.x, to.y);
    return {
      valid: true,
      board: nextBoard,
      multiJump,
      captured: { x: midX, y: midY },
      crowned,
    };
  }

  return invalid;
}

export function getAllValidMovesForPlayer(
  board: PieceCode[],
  player: PlayerSide,
  lockedPiece: BoardCoord | null = null,
): BoardMove[] {
  const captures: BoardMove[] = [];
  const normals: BoardMove[] = [];

  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (lockedPiece && (lockedPiece.x !== x || lockedPiece.y !== y)) continue;
      const piece = board[toIndex(x, y)] ?? 0;
      if (getPieceOwner(piece) !== player) continue;

      for (const dy of [-2, -1, 1, 2]) {
        for (const dx of [-2, -1, 1, 2]) {
          if (Math.abs(dx) !== Math.abs(dy)) continue;
          const to: BoardCoord = { x: x + dx, y: y + dy };
          const res = validateAndApplyMove(board, { x, y }, to, player, lockedPiece);
          if (!res.valid) continue;

          const move: BoardMove = { from: { x, y }, to, isCapture: Math.abs(dx) === 2 };
          if (move.isCapture) captures.push(move);
          else normals.push(move);
        }
      }
    }
  }

  return captures.length > 0 ? captures : normals;
}

export function evaluateBoard(board: PieceCode[], perspective: PlayerSide = 2): number {
  let score = 0;

  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const piece = board[toIndex(x, y)] ?? 0;
      if (piece === 0) continue;

      const owner = getPieceOwner(piece);
      const king = isKing(piece);

      let value = king ? 160 : 100;
      if (!king) {
        value += owner === 2 ? y * 8 : (BOARD_SIZE - 1 - y) * 8;
      }
      if (x >= 2 && x <= 5 && y >= 2 && y <= 5) {
        value += 12;
      }

      score += owner === perspective ? value : -value;
    }
  }

  return score;
}

export function chooseAiMove(
  board: PieceCode[],
  player: PlayerSide,
  difficulty: DifficultyLevel,
  lockedPiece: BoardCoord | null = null,
): BoardMove | null {
  const moves = getAllValidMovesForPlayer(board, player, lockedPiece);
  if (moves.length === 0) return null;

  if (difficulty === 'easy') {
    const captures = moves.filter((m) => m.isCapture);
    const pool = captures.length > 0 ? captures : moves;
    return pool[Math.floor(Math.random() * pool.length)] ?? null;
  }

  const opponent: PlayerSide = player === 1 ? 2 : 1;
  let bestScore = -Infinity;
  let bestMoves: BoardMove[] = [];

  for (const move of moves) {
    const res = validateAndApplyMove(board, move.from, move.to, player, lockedPiece);
    if (!res.valid) continue;

    let score = evaluateBoard(res.board, player);
    if (move.isCapture) score += 45;
    if (res.crowned) score += 60;
    if (res.multiJump) score += 75;

    const replyMoves = getAllValidMovesForPlayer(
      res.board,
      res.multiJump ? player : opponent,
      res.multiJump ? move.to : null,
    );

    if (res.multiJump) {
      const followUpCapture = replyMoves.some((m) => m.isCapture);
      if (followUpCapture) score += 50;
    } else if (replyMoves.some((m) => m.isCapture)) {
      score -= 85;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  if (bestMoves.length === 0) return moves[0] ?? null;
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? null;
}

export function countPieces(board: PieceCode[]): PieceCounts {
  let yellow = 0;
  let red = 0;
  for (const p of board) {
    if (p === 1 || p === 3) red++;
    else if (p === 2 || p === 4) yellow++;
  }
  return { yellow, red };
}

export function createHistorySnapshot(
  board: PieceCode[],
  turn: PlayerSide,
  lockedPiece: BoardCoord | null,
): HistorySnapshot {
  return {
    board: [...board],
    turn,
    multiJumpPiece: lockedPiece ? { ...lockedPiece } : null,
  };
}
