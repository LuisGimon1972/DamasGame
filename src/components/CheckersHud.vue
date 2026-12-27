<template>
  <div class="gc-shell-card q-pa-md text-white">
    <div class="row items-start justify-between q-mb-sm">
      <div>
        <div class="text-subtitle1 text-weight-bold leading-tight">Checkers Master Pro</div>

        <div class="text-caption text-grey-4" role="status" aria-live="polite">
          {{ statusMessage }}
        </div>
      </div>

      <div class="row items-center q-gutter-xs">
        <!-- Áudio -->
        <q-btn
          round
          dense
          unelevated
          class="gc-icon-btn"
          :icon="isMuted ? 'volume_off' : 'volume_up'"
          :aria-label="isMuted ? 'Unmute sound' : 'Mute sound'"
          :aria-pressed="isMuted"
          size="sm"
          :disable="isGamePaused"
          @click="emit('toggle-mute')"
        />

        <!-- Novo jogo -->
        <q-btn
          unelevated
          dense
          no-caps
          class="gc-pill-btn gc-pill-btn--active q-px-md"
          icon="play_arrow"
          label="Novo Jogo"
          size="sm"
          :disable="isAiThinking || isGamePaused"
          @click="emit('reset')"
        />

        <!-- Desfazer -->
        <q-btn
          round
          dense
          unelevated
          class="gc-icon-btn"
          icon="undo"
          aria-label="Undo move"
          size="sm"
          :disable="!canUndo || isGamePaused"
          @click="emit('undo')"
        />
      </div>
    </div>

    <!-- Modos de jogo -->
    <div class="row q-col-gutter-xs q-mb-xs">
      <div class="col-6">
        <q-btn
          unelevated
          no-caps
          class="full-width gc-pill-btn"
          :class="{ 'gc-pill-btn--active': mode === 'pvp' }"
          label="PvP (2 Jogadores)"
          :disable="isAiThinking || isGamePaused"
          @click="emit('select-mode', 'pvp', 'easy')"
        />
      </div>

      <div class="col-6">
        <q-btn
          unelevated
          no-caps
          class="full-width gc-pill-btn"
          :class="{ 'gc-pill-btn--active': mode !== 'pvp' }"
          label="Contra IA"
          :disable="isAiThinking || isGamePaused"
          @click="emit('select-mode', 'pc-easy', 'easy')"
        />
      </div>
    </div>

    <!-- Dificuldade -->
    <div class="row q-col-gutter-xs q-mb-sm">
      <div class="col-6">
        <q-btn
          unelevated
          dense
          no-caps
          class="full-width gc-pill-btn"
          :class="{ 'gc-pill-btn--active': mode === 'pc-easy' }"
          label="Easy AI"
          :disable="isAiThinking || isGamePaused"
          @click="emit('select-mode', 'pc-easy', 'easy')"
        />
      </div>

      <div class="col-6">
        <q-btn
          unelevated
          dense
          no-caps
          class="full-width gc-pill-btn"
          :class="{ 'gc-pill-btn--active': mode === 'pc-hard' }"
          label="Hard AI"
          :disable="isAiThinking || isGamePaused"
          @click="emit('select-mode', 'pc-hard', 'hard')"
        />
      </div>
    </div>

    <!-- Placar -->
    <div class="gc-score-strip">
      <div class="text-center">
        <span class="gc-dot gc-dot--red" />
        <span>Red (P1)</span>

        <strong class="q-ml-xs text-amber-3">
          {{ counts.red }}
        </strong>
      </div>

      <div class="text-center gc-score-strip__mid">
        <span class="gc-dot gc-dot--yellow" />
        <span>Yellow (AI)</span>

        <strong class="q-ml-xs text-amber-3">
          {{ counts.yellow }}
        </strong>
      </div>

      <div class="text-center">
        <span>Moves</span>

        <strong class="q-ml-xs text-amber-3">
          {{ movesCount }}
        </strong>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { DifficultyLevel, GameMode, PieceCounts } from '../types/checkers.types';

withDefaults(
  defineProps<{
    mode: GameMode;
    statusMessage: string;
    counts: PieceCounts;
    movesCount: number;
    canUndo: boolean;
    isAiThinking: boolean;
    isMuted: boolean;

    // Bloqueia os controles durante anúncios.
    isGamePaused?: boolean;
  }>(),
  {
    isGamePaused: false,
  },
);

const emit = defineEmits<{
  'select-mode': [mode: GameMode, difficulty: DifficultyLevel];

  'toggle-mute': [];
  undo: [];
  reset: [];
}>();
</script>

<style scoped>
.gc-shell-card {
  background: rgba(11, 18, 32, 0.94);
  border: 1px solid rgba(245, 166, 35, 0.55);
  border-radius: 16px;
  box-shadow:
    0 18px 42px rgba(0, 0, 0, 0.7),
    inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.gc-pill-btn {
  border-radius: 999px !important;
  border: 1px solid rgba(120, 152, 204, 0.25);
  background: rgba(19, 29, 49, 0.9);
  color: #e2e8f0;
  font-weight: 600;
  letter-spacing: 0.01em;
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease,
    border-color 0.14s ease;
}

.gc-pill-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: rgba(251, 191, 36, 0.55);
}

.gc-pill-btn--active {
  background: linear-gradient(180deg, #ffc93c 0%, #f59e0b 65%, #d97706 100%) !important;
  color: #111827 !important;
  border-color: rgba(254, 240, 138, 0.8) !important;
  box-shadow:
    0 0 14px rgba(245, 158, 11, 0.42),
    inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.gc-icon-btn {
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 23, 42, 0.85);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
}

.gc-score-strip {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  align-items: center;
  background: rgba(9, 15, 27, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 10px;
  padding: 8px 12px;
  font-size: 0.82rem;
}

.gc-score-strip__mid {
  border-left: 1px solid rgba(148, 163, 184, 0.18);
  border-right: 1px solid rgba(148, 163, 184, 0.18);
}

.gc-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 6px;
}

.gc-dot--red {
  background: radial-gradient(circle at 32% 28%, #ff9e9e 0%, #ef4444 45%, #991b1b 100%);
  box-shadow: 0 0 8px rgba(239, 68, 68, 0.7);
}

.gc-dot--yellow {
  background: radial-gradient(circle at 32% 28%, #fef08a 0%, #facc15 48%, #b45309 100%);
  box-shadow: 0 0 8px rgba(250, 204, 21, 0.7);
}
</style>
