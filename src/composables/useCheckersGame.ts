import { computed, onBeforeUnmount, ref } from 'vue';

import { AI_THINK_DELAY_MS, MODE_LABELS, PLAYER_LABELS } from '../config/checkers.config';

import {
  chooseAiMove,
  countPieces,
  createHistorySnapshot,
  createInitialBoard,
  getAllValidMovesForPlayer,
  getPieceOwner,
  isKing,
  toIndex,
  validateAndApplyMove,
} from '../engine/checkersEngine';

import type {
  BoardCoord,
  CheckersGameResult,
  DifficultyLevel,
  GameMode,
  GameStatus,
  HistorySnapshot,
  PieceCode,
  PlayerSide,
} from '../types/checkers.types';

import { useCheckersAudio } from './useCheckersAudio';
import { useCheckersStorage } from './useCheckersStorage';

export function useCheckersGame() {
  const { stats, recordGameResult, resetStats } = useCheckersStorage();

  const { isMuted, playEffect, toggleMute } = useCheckersAudio();

  // =====================================================
  // ESTADO ORIGINAL
  // =====================================================

  const board = ref<PieceCode[]>(createInitialBoard());

  const turn = ref<PlayerSide>(1);

  const mode = ref<GameMode>('pvp');
  const difficulty = ref<DifficultyLevel>('easy');

  const status = ref<GameStatus>('playing');

  const selected = ref<BoardCoord | null>(null);
  const lockedPiece = ref<BoardCoord | null>(null);

  const history = ref<HistorySnapshot | null>(null);

  const statusMessage = ref(`${MODE_LABELS.pvp} — ${PLAYER_LABELS[1]} (Player 1) turn.`);

  const lastResult = ref<CheckersGameResult | null>(null);

  const movesCount = ref(0);
  const isAiThinking = ref(false);

  // =====================================================
  // CONTROLE DE PAUSA
  // =====================================================

  const isPaused = ref(false);

  let aiTimerId: ReturnType<typeof setTimeout> | null = null;

  let aiTimerStartedAt = 0;
  let aiRemainingMs = 0;

  let aiTurnPending = false;
  let disposed = false;

  // =====================================================
  // COMPUTED
  // =====================================================

  const counts = computed(() => countPieces(board.value));

  const winner = computed<PlayerSide | null>(() => lastResult.value?.winner ?? null);

  const canUndo = computed(() => history.value !== null && !isAiThinking.value && !isPaused.value);

  const validMovesForTurn = computed(() => {
    if (status.value === 'finished') return [];

    return getAllValidMovesForPlayer(board.value, turn.value, lockedPiece.value);
  });

  const validTargets = computed<BoardCoord[]>(() => {
    const activePiece = lockedPiece.value ?? selected.value;

    if (!activePiece) return [];

    return validMovesForTurn.value
      .filter((move) => move.from.x === activePiece.x && move.from.y === activePiece.y)
      .map((move) => move.to);
  });

  // =====================================================
  // TEMPORIZADOR DA IA
  // =====================================================

  function clearAiTimer(): void {
    if (aiTimerId !== null) {
      clearTimeout(aiTimerId);
      aiTimerId = null;
    }

    aiTurnPending = false;
    aiRemainingMs = 0;
    aiTimerStartedAt = 0;

    isAiThinking.value = false;
  }

  function startAiTimer(delay: number): void {
    if (disposed || isPaused.value || !aiTurnPending) {
      return;
    }

    if (aiTimerId !== null) {
      clearTimeout(aiTimerId);
    }

    aiRemainingMs = Math.max(0, delay);
    aiTimerStartedAt = Date.now();

    aiTimerId = setTimeout(() => {
      aiTimerId = null;

      if (disposed || isPaused.value) {
        return;
      }

      if (
        !aiTurnPending ||
        mode.value === 'pvp' ||
        turn.value !== 2 ||
        status.value === 'finished'
      ) {
        clearAiTimer();
        return;
      }

      aiTurnPending = false;
      isAiThinking.value = false;

      const chosen = chooseAiMove(board.value, 2, difficulty.value, lockedPiece.value);

      if (!chosen) {
        finalizeGame(1, 'no-moves');
        return;
      }

      commitMove(2, chosen.from, chosen.to, null);
    }, aiRemainingMs);
  }

  // =====================================================
  // PAUSAR JOGO
  // =====================================================

  function pauseGame(): void {
    if (disposed || isPaused.value) return;

    isPaused.value = true;

    if (aiTimerId !== null) {
      clearTimeout(aiTimerId);
      aiTimerId = null;

      const elapsed = Date.now() - aiTimerStartedAt;

      aiRemainingMs = Math.max(0, aiRemainingMs - elapsed);
    }

    console.info('[Checkers] Jogo pausado.');
  }

  // =====================================================
  // RETOMAR JOGO
  // =====================================================

  function resumeGame(): void {
    if (disposed || !isPaused.value) return;

    isPaused.value = false;

    if (aiTurnPending && mode.value !== 'pvp' && turn.value === 2 && status.value !== 'finished') {
      startAiTimer(aiRemainingMs);
    }

    console.info('[Checkers] Jogo retomado.');
  }

  // =====================================================
  // FINALIZAR PARTIDA
  // =====================================================

  function finalizeGame(winnerSide: PlayerSide, reason: 'no-pieces' | 'no-moves'): void {
    if (disposed || status.value === 'finished') return;

    clearAiTimer();

    status.value = 'finished';

    selected.value = null;
    lockedPiece.value = null;

    lastResult.value = {
      winner: winnerSide,
      reason,
      counts: countPieces(board.value),
      mode: mode.value,
      movesCount: movesCount.value,
    };

    recordGameResult(winnerSide, mode.value);

    playEffect('win');

    statusMessage.value =
      reason === 'no-pieces'
        ? `${PLAYER_LABELS[winnerSide]} wins! No opponent discs left.`
        : `${PLAYER_LABELS[winnerSide]} wins! Opponent has no valid moves.`;
  }

  // =====================================================
  // VERIFICAR VENCEDOR
  // =====================================================

  function evaluateWinner(nextTurn: PlayerSide): boolean {
    const currentCounts = countPieces(board.value);

    if (currentCounts.red === 0) {
      finalizeGame(2, 'no-pieces');
      return true;
    }

    if (currentCounts.yellow === 0) {
      finalizeGame(1, 'no-pieces');
      return true;
    }

    const moves = getAllValidMovesForPlayer(board.value, nextTurn, lockedPiece.value);

    if (moves.length === 0) {
      finalizeGame(nextTurn === 1 ? 2 : 1, 'no-moves');

      return true;
    }

    return false;
  }

  // =====================================================
  // REINICIAR PARTIDA
  // =====================================================

  function resetGame(nextMode?: GameMode, nextDifficulty?: DifficultyLevel): void {
    if (disposed || isPaused.value) return;

    clearAiTimer();

    if (nextMode) {
      mode.value = nextMode;
    }

    if (nextDifficulty) {
      difficulty.value = nextDifficulty;
    }

    board.value = createInitialBoard();

    turn.value = 1;
    status.value = 'playing';

    selected.value = null;
    lockedPiece.value = null;

    history.value = null;
    lastResult.value = null;

    movesCount.value = 0;

    statusMessage.value = `${MODE_LABELS[mode.value]} — ${PLAYER_LABELS[1]} (Player 1) turn.`;
  }

  // =====================================================
  // DESFAZER MOVIMENTO
  // =====================================================

  function undoMove(): void {
    if (disposed || isPaused.value || !history.value || isAiThinking.value) {
      return;
    }

    clearAiTimer();

    board.value = [...history.value.board];

    turn.value = history.value.turn;

    lockedPiece.value = history.value.multiJumpPiece ? { ...history.value.multiJumpPiece } : null;

    selected.value = lockedPiece.value;

    status.value = lockedPiece.value ? 'multi-jump' : 'playing';

    lastResult.value = null;
    history.value = null;

    movesCount.value = Math.max(0, movesCount.value - 1);

    playEffect('select');

    statusMessage.value = `Move undone. ${PLAYER_LABELS[turn.value]} turn.`;
  }

  // =====================================================
  // EXECUTAR MOVIMENTO
  // =====================================================

  function commitMove(
    actor: PlayerSide,
    from: BoardCoord,
    to: BoardCoord,
    snapshot: HistorySnapshot | null,
  ): boolean {
    if (disposed || isPaused.value) return false;

    const prevBoard = board.value;

    const prevCounts = countPieces(prevBoard);

    const prevPiece = prevBoard[toIndex(from.x, from.y)] ?? 0;

    const wasKing = prevPiece !== 0 && isKing(prevPiece);

    const res = validateAndApplyMove(prevBoard, from, to, actor, lockedPiece.value);

    if (!res.valid) return false;

    if (snapshot) {
      history.value = snapshot;
    }

    board.value = res.board;

    movesCount.value += 1;

    const nextCounts = countPieces(res.board);

    const captured = prevCounts.red + prevCounts.yellow > nextCounts.red + nextCounts.yellow;

    const movedPiece = res.board[toIndex(to.x, to.y)] ?? 0;

    const promoted = !wasKing && movedPiece !== 0 && isKing(movedPiece);

    if (promoted) {
      playEffect('king');
    } else if (captured) {
      playEffect('capture');
    } else {
      playEffect('move');
    }

    // =================================================
    // CAPTURAS MÚLTIPLAS
    // =================================================

    if (res.multiJump) {
      lockedPiece.value = { ...to };
      selected.value = { ...to };

      status.value = 'multi-jump';

      statusMessage.value =
        actor === 2
          ? `${PLAYER_LABELS[2]} AI multi-jump!`
          : 'Multi-jump! Continue capturing with the same disc.';

      if (actor === 2) {
        scheduleAiTurn();
      }

      return true;
    }

    // =================================================
    // PRÓXIMO TURNO
    // =================================================

    lockedPiece.value = null;
    selected.value = null;

    const nextTurn: PlayerSide = actor === 1 ? 2 : 1;

    turn.value = nextTurn;

    status.value = 'playing';

    statusMessage.value = `${PLAYER_LABELS[nextTurn]} turn.`;

    const ended = evaluateWinner(nextTurn);

    if (!ended && mode.value !== 'pvp' && nextTurn === 2) {
      scheduleAiTurn();
    }

    return true;
  }

  // =====================================================
  // AGENDAR JOGADA DA IA
  // =====================================================

  function scheduleAiTurn(): void {
    if (disposed || mode.value === 'pvp' || turn.value !== 2 || status.value === 'finished') {
      return;
    }

    clearAiTimer();

    aiTurnPending = true;
    isAiThinking.value = true;

    statusMessage.value = `${MODE_LABELS[mode.value]} is thinking...`;

    aiRemainingMs = AI_THINK_DELAY_MS[difficulty.value];

    if (!isPaused.value) {
      startAiTimer(aiRemainingMs);
    }
  }

  // =====================================================
  // CLIQUE NO TABULEIRO
  // =====================================================

  function handleSquareClick(x: number, y: number): void {
    if (disposed || isPaused.value || status.value === 'finished' || isAiThinking.value) {
      return;
    }

    if (mode.value !== 'pvp' && turn.value === 2) {
      return;
    }

    const piece = board.value[toIndex(x, y)] ?? 0;

    const owner = getPieceOwner(piece);

    if (owner === turn.value) {
      if (lockedPiece.value && (lockedPiece.value.x !== x || lockedPiece.value.y !== y)) {
        playEffect('invalid');

        statusMessage.value = 'Finish the multi-jump with the highlighted disc.';

        return;
      }

      if (
        selected.value &&
        selected.value.x === x &&
        selected.value.y === y &&
        !lockedPiece.value
      ) {
        selected.value = null;
        return;
      }

      selected.value = { x, y };

      playEffect('select');

      statusMessage.value = 'Disc selected. Choose a target square.';

      return;
    }

    if (!selected.value) return;

    const snapshot = createHistorySnapshot(board.value, turn.value, lockedPiece.value);

    const applied = commitMove(turn.value, selected.value, { x, y }, snapshot);

    if (!applied) {
      playEffect('invalid');

      statusMessage.value = 'Invalid move.';
    }
  }

  // =====================================================
  // LIMPEZA
  // =====================================================

  onBeforeUnmount(() => {
    disposed = true;
    clearAiTimer();
  });

  // =====================================================
  // RETORNO
  // =====================================================

  return {
    board,
    turn,
    mode,
    difficulty,
    status,

    selected,
    lockedPiece,
    validTargets,

    counts,
    winner,
    lastResult,

    movesCount,
    canUndo,
    statusMessage,
    isAiThinking,
    isMuted,

    isPaused,

    stats,

    resetGame,
    resetStats,
    toggleMute,
    undoMove,
    handleSquareClick,

    pauseGame,
    resumeGame,
  };
}
