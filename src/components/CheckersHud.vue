<template>
  <div class="gc-shell-card text-white">
    <div class="gc-top-row">
      <div class="gc-title-wrap">
        <div class="gc-title">Checkers Master Pro</div>
        <div class="gc-status text-grey-4" role="status" aria-live="polite">
          {{ statusMessage }}
        </div>
      </div>

      <div class="gc-actions">
        <q-btn
          round
          dense
          unelevated
          class="gc-icon-btn"
          :icon="isMuted ? 'volume_off' : 'volume_up'"
          :aria-label="isMuted ? 'Unmute sound' : 'Mute sound'"
          :aria-pressed="isMuted"
          :disable="isGamePaused"
          @click="emit('toggle-mute')"
        />

        <q-btn
          unelevated
          dense
          no-caps
          class="gc-pill-btn gc-pill-btn--active gc-new-btn"
          icon="play_arrow"
          label="New"
          :disable="isAiThinking || isGamePaused"
          @click="emit('reset')"
        />

        <q-btn
          round
          dense
          unelevated
          class="gc-icon-btn"
          icon="undo"
          aria-label="Undo move"
          :disable="!canUndo || isGamePaused"
          @click="emit('undo')"
        />
      </div>
    </div>

    <!-- Modos e dificuldade numa grelha compacta -->
    <div class="gc-modes-grid">
      <q-btn
        unelevated
        dense
        no-caps
        class="gc-pill-btn gc-mode-btn"
        :class="{ 'gc-pill-btn--active': mode === 'pvp' }"
        label="PvP"
        :disable="isAiThinking || isGamePaused"
        @click="emit('select-mode', 'pvp', 'easy')"
      />

      <q-btn
        unelevated
        dense
        no-caps
        class="gc-pill-btn gc-mode-btn"
        :class="{ 'gc-pill-btn--active': mode !== 'pvp' }"
        label="vs AI"
        :disable="isAiThinking || isGamePaused"
        @click="emit('select-mode', 'pc-easy', 'easy')"
      />

      <q-btn
        unelevated
        dense
        no-caps
        class="gc-pill-btn gc-mode-btn"
        :class="{ 'gc-pill-btn--active': mode === 'pc-easy' }"
        label="Easy"
        :disable="isAiThinking || isGamePaused"
        @click="emit('select-mode', 'pc-easy', 'easy')"
      />

      <q-btn
        unelevated
        dense
        no-caps
        class="gc-pill-btn gc-mode-btn"
        :class="{ 'gc-pill-btn--active': mode === 'pc-hard' }"
        label="Hard"
        :disable="isAiThinking || isGamePaused"
        @click="emit('select-mode', 'pc-hard', 'hard')"
      />
    </div>

    <!-- Placar -->
    <div class="gc-score-strip">
      <div class="gc-score-item">
        <span class="gc-dot gc-dot--red" aria-hidden="true" />
        <span>P1</span>
        <strong class="text-amber-3">{{ counts.red }}</strong>
      </div>

      <div class="gc-score-item gc-score-strip__mid">
        <span class="gc-dot gc-dot--yellow" aria-hidden="true" />
        <span>AI</span>
        <strong class="text-amber-3">{{ counts.yellow }}</strong>
      </div>

      <div class="gc-score-item">
        <span>Moves</span>
        <strong class="text-amber-3">{{ movesCount }}</strong>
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
  width: min(100%, 520px);
  margin-inline: auto;
  padding: clamp(4px, 0.6vh, 8px) clamp(7px, 1vw, 10px);
  display: flex;
  flex-direction: column;
  gap: clamp(3px, 0.45vh, 5px);
  background: rgba(11, 18, 32, 0.94);
  border: 1px solid rgba(245, 166, 35, 0.55);
  border-radius: 12px;
  box-shadow:
    0 12px 28px rgba(0, 0, 0, 0.65),
    inset 0 1px 0 rgba(255, 255, 255, 0.04);
  box-sizing: border-box;
}

.gc-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}

.gc-title-wrap {
  min-width: 0;
  flex: 1 1 auto;
}

.gc-title {
  font-size: clamp(0.76rem, 1.4vh, 0.94rem);
  font-weight: 700;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gc-status {
  font-size: clamp(0.6rem, 1.05vh, 0.72rem);
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gc-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.gc-modes-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}

.gc-mode-btn {
  min-height: 22px;
  height: clamp(22px, 3vh, 28px);
  padding: 0 5px;
  font-size: clamp(0.6rem, 1.05vh, 0.7rem);
}

.gc-new-btn {
  min-height: 22px;
  height: clamp(22px, 3vh, 28px);
  padding: 0 8px;
  font-size: clamp(0.62rem, 1.1vh, 0.72rem);
}

.gc-pill-btn {
  border-radius: 999px !important;
  border: 1px solid rgba(120, 152, 204, 0.25);
  background: rgba(19, 29, 49, 0.9);
  color: #e2e8f0;
  font-weight: 600;
  letter-spacing: 0.01em;
  white-space: nowrap;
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
    0 0 10px rgba(245, 158, 11, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.gc-icon-btn {
  width: clamp(22px, 3vh, 28px);
  height: clamp(22px, 3vh, 28px);
  min-width: 22px;
  min-height: 22px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 23, 42, 0.85);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
}

.gc-score-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: center;
  background: rgba(9, 15, 27, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 8px;
  padding: 3px 6px;
  font-size: clamp(0.6rem, 1.05vh, 0.72rem);
  line-height: 1.1;
}

.gc-score-item {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gc-score-strip__mid {
  border-left: 1px solid rgba(148, 163, 184, 0.18);
  border-right: 1px solid rgba(148, 163, 184, 0.18);
}

.gc-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.gc-dot--red {
  background: radial-gradient(circle at 32% 28%, #ff9e9e 0%, #ef4444 45%, #991b1b 100%);
  box-shadow: 0 0 6px rgba(239, 68, 68, 0.7);
}

.gc-dot--yellow {
  background: radial-gradient(circle at 32% 28%, #fef08a 0%, #facc15 48%, #b45309 100%);
  box-shadow: 0 0 6px rgba(250, 204, 21, 0.7);
}

@media (max-width: 520px) and (orientation: portrait) {
  .gc-shell-card {
    max-width: 96%;
  }

  .gc-modes-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
