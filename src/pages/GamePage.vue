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
        @select-mode="handleSelectMode"
        @toggle-mute="game.toggleMute"
        @undo="game.undoMove"
        @reset="game.resetGame()"
      />

      <CheckersBoard
        :board="game.board.value"
        :selected="game.selected.value"
        :locked-piece="game.lockedPiece.value"
        :valid-targets="game.validTargets.value"
        :disabled="game.status.value === 'finished' || game.isAiThinking.value"
        @cell-click="(x, y) => game.handleSquareClick(x, y)"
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
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import CheckersBoard from '../components/CheckersBoard.vue';
import CheckersHud from '../components/CheckersHud.vue';
import CheckersResultModal from '../components/CheckersResultModal.vue';
import { useCheckersGame } from '../composables/useCheckersGame';
import type { DifficultyLevel, GameMode } from '../types/checkers.types';

const game = useCheckersGame();
const resultModalOpen = ref(false);

watch(
  () => game.lastResult.value,
  (res) => {
    resultModalOpen.value = Boolean(res);
  },
);

function handleSelectMode(nextMode: GameMode, nextDifficulty: DifficultyLevel): void {
  game.resetGame(nextMode, nextDifficulty);
}

function handleRematch(): void {
  resultModalOpen.value = false;
  game.resetGame();
}

function handleKeyDown(event: KeyboardEvent): void {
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

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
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
