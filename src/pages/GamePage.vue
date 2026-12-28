<template>
  <q-page class="checkers-page flex flex-center bg-grey-10 select-none">
    <div
      class="checkers-shell"
      :class="{ 'is-ad-locked': isGameBlocked }"
      :inert="isGameBlocked || undefined"
    >
      <CheckersHud
        class="checkers-hud shrink-0"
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

      <div class="checkers-board-wrap">
        <CheckersBoard
          :board="game.board.value"
          :selected="game.selected.value"
          :locked-piece="game.lockedPiece.value"
          :valid-targets="game.validTargets.value"
          :disabled="isGameBlocked || game.status.value === 'finished' || game.isAiThinking.value"
          @cell-click="handleCellClick"
        />
      </div>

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
let isStartingGame = false;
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

    const targetMuted = mutedBeforeAd;
    mutedBeforeAd = null;

    if (targetMuted !== null && game.isMuted.value !== targetMuted) {
      game.toggleMute();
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
    isStartingGame ||
    gamepix.isPausedBySdk.value ||
    gamepix.isAdPlaying.value,
);

function ensureEnglishDefault(): void {
  const candidate = game as unknown as {
    setLocale?: (locale: string) => void;
    locale?: { value?: string };
  };
  if (typeof candidate.setLocale === 'function') {
    candidate.setLocale('en');
  } else if (candidate.locale && 'value' in candidate.locale) {
    candidate.locale.value = 'en';
  }
}

onMounted(async () => {
  isUnmounted = false;
  ensureEnglishDefault();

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

  isStartingGame = true;

  try {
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

    ensureEnglishDefault();
    gamepix.notifyGameStart();
  } finally {
    isStartingGame = false;
  }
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
  width: 100%;
  height: 100%;
  min-height: 0 !important;
  max-height: 100%;
  padding: clamp(4px, 0.9vh, 14px) clamp(6px, 1.4vw, 20px);
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow: hidden;
  box-sizing: border-box;
}

.checkers-shell {
  width: min(98vw, 860px);
  height: 100%;
  max-height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: clamp(4px, 0.8vh, 10px);
  overflow: hidden;
  box-sizing: border-box;
}

.checkers-shell.is-ad-locked {
  pointer-events: none;
  user-select: none;
}

.checkers-hud {
  flex: 0 0 auto;
  min-width: 0;
}

.checkers-board-wrap {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.checkers-board-wrap :deep(> *) {
  max-width: 100%;
  max-height: 100%;
}

@media (max-height: 500px) {
  .checkers-page {
    padding: 4px 6px;
  }

  .checkers-shell {
    gap: 4px;
  }
}
</style>
