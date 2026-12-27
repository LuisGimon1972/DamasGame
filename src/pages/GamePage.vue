<template>
  <q-page class="checkers-page flex flex-center bg-grey-10">
    <div class="checkers-shell">
      <CheckersHud
        class="q-mb-sm"
        :mode="game.mode.value"
        :status-message="game.statusMessage.value"
        :counts="game.counts.value"
        :moves-count="game.movesCount.value"
        :can-undo="game.canUndo.value"
        :is-ai-thinking="game.isAiThinking.value"
        :is-muted="game.isMuted.value"
        :is-game-paused="isGameBlocked"
        @select-mode="handleSelectMode"
        @toggle-mute="handleToggleMute"
        @undo="handleUndo"
        @reset="handleReset"
      />

      <CheckersBoard
        :board="game.board.value"
        :selected="game.selected.value"
        :locked-piece="game.lockedPiece.value"
        :valid-targets="game.validTargets.value"
        :disabled="isGameBlocked || game.status.value === 'finished' || game.isAiThinking.value"
        @cell-click="handleCellClick"
      />

      <CheckersResultModal
        v-model="resultModalOpen"
        :result="game.lastResult.value"
        @rematch="handleRematch"
      />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import CheckersBoard from '../components/CheckersBoard.vue';
import CheckersHud from '../components/CheckersHud.vue';
import CheckersResultModal from '../components/CheckersResultModal.vue';

import { useCheckersGame } from '../composables/useCheckersGame';
import { useGamePix } from '../composables/useGamePix';

import type { DifficultyLevel, GameMode } from '../types/checkers.types';

// =====================================================
// ESTADO
// =====================================================

const game = useCheckersGame();

const resultModalOpen = ref(false);
const isAdTransitioning = ref(false);
const isPausedByGamePix = ref(false);

let isUnmounted = false;
let roundResultRegistered = false;
let mutedBeforeAd: boolean | null = null;

const gamepix = useGamePix({
  interstitialCooldownMs: 45_000,
  minRoundsBeforeInterstitial: 1,
  adTimeoutMs: 22_000,

  onPause: () => {
    if (isUnmounted) return;

    isPausedByGamePix.value = true;

    game.pauseGame();

    if (mutedBeforeAd === null) {
      mutedBeforeAd = game.isMuted.value;
    }

    if (!game.isMuted.value) {
      game.toggleMute();
    }

    console.info('[GamePix] Checkers pausado.');
  },

  onResume: () => {
    if (isUnmounted) return;

    isPausedByGamePix.value = false;

    if (mutedBeforeAd !== null) {
      if (game.isMuted.value !== mutedBeforeAd) {
        game.toggleMute();
      }

      mutedBeforeAd = null;
    }

    game.resumeGame();

    console.info('[GamePix] Checkers retomado.');
  },
});

const isGameBlocked = computed(
  () =>
    game.isPaused.value ||
    isPausedByGamePix.value ||
    isAdTransitioning.value ||
    gamepix.isPausedBySdk.value ||
    gamepix.isAdPlaying.value,
);

onMounted(async () => {
  isUnmounted = false;

  window.addEventListener('keydown', handleKeyDown);

  const ready = await gamepix.init(100);

  if (isUnmounted) return;

  if (ready) {
    console.info('[GamePix] Checkers SDK pronto.');
  }

  gamepix.notifyGameStart();
});

watch(
  () => game.lastResult.value,
  (result) => {
    resultModalOpen.value = Boolean(result);

    if (result && !roundResultRegistered) {
      roundResultRegistered = true;

      gamepix.gameplayStop();
      gamepix.recordRoundComplete();

      console.info('[GamePix] Partida concluída.');
    }
  },
);

async function showAdBetweenRounds(): Promise<void> {
  if (isUnmounted || isAdTransitioning.value || gamepix.isAdPlaying.value) {
    return;
  }

  isAdTransitioning.value = true;

  try {
    const result = await gamepix.showInterstitial();

    console.info('[GamePix] Resultado do anúncio:', result);
  } catch (error) {
    console.error('[GamePix] Erro no anúncio:', error);
  } finally {
    isAdTransitioning.value = false;
  }
}

async function startNewGame(mode?: GameMode, difficulty?: DifficultyLevel): Promise<void> {
  if (isGameBlocked.value) return;

  const wasFinished = game.status.value === 'finished' || Boolean(game.lastResult.value);

  if (wasFinished) {
    await showAdBetweenRounds();
  }

  if (isUnmounted) return;

  resultModalOpen.value = false;
  roundResultRegistered = false;

  if (mode !== undefined && difficulty !== undefined) {
    game.resetGame(mode, difficulty);
  } else {
    game.resetGame();
  }

  gamepix.notifyGameStart();
}

function handleReset(): void {
  void startNewGame();
}

function handleSelectMode(mode: GameMode, difficulty: DifficultyLevel): void {
  void startNewGame(mode, difficulty);
}

function handleRematch(): void {
  void startNewGame();
}

function handleCellClick(x: number, y: number): void {
  if (isGameBlocked.value) return;
  if (game.status.value === 'finished') return;
  if (game.isAiThinking.value) return;

  game.handleSquareClick(x, y);
}

function handleToggleMute(): void {
  if (isGameBlocked.value) return;

  game.toggleMute();
}

function handleUndo(): void {
  if (isGameBlocked.value) return;

  game.undoMove();
}

function handleKeyDown(event: KeyboardEvent): void {
  if (isGameBlocked.value) return;

  const target = event.target as HTMLElement | null;

  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  ) {
    return;
  }

  if (event.key === 'm' || event.key === 'M') {
    event.preventDefault();

    game.toggleMute();
  }
}

onBeforeUnmount(() => {
  isUnmounted = true;

  window.removeEventListener('keydown', handleKeyDown);

  gamepix.gameplayStop();
});
</script>

<style scoped>
.checkers-page {
  min-height: 100dvh;
  padding: clamp(8px, 1.4vh, 20px) clamp(12px, 2vw, 28px);
}

.checkers-shell {
  width: min(94vw, 760px);
  display: flex;
  flex-direction: column;
}

@media (max-height: 620px) {
  .checkers-page {
    padding: 6px 10px;
  }

  .checkers-shell {
    width: min(96vw, 640px);
  }
}

@media (min-width: 1280px) and (min-height: 740px) {
  .checkers-shell {
    width: min(92vw, 860px);
  }
}
</style>
