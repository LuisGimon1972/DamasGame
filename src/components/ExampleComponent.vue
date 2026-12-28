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

    <div class="gc-score-strip">
      <div class="gc-score-item">
        <span class="gc-dot gc-dot--red" />
        <span>P1</span>
        <strong class="text-amber-3">{{ counts.red }}</strong>
      </div>

      <div class="gc-score-item gc-score-strip__mid">
        <span class="gc-dot gc-dot--yellow" />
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
  width: fit-content;
  min-width: min(100%, 320px);
  max-width: 72%;
  margin-inline: auto;
  padding: clamp(4px, 0.55vh, 6px) clamp(6px, 0.8vw, 9px);
  display: flex;
  flex-direction: column;
  gap: clamp(3px, 0.45vh, 5px);
  background: rgba(11, 18, 32, 0.94);
  border: 1px solid rgba(245, 166, 35, 0.55);
  border-radius: 10px;
  box-shadow:
    0 10px 24px rgba(0, 0, 0, 0.65),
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
  font-size: clamp(0.76rem, 1.35vh, 0.9rem);
  font-weight: 700;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gc-status {
  font-size: clamp(0.6rem, 1vh, 0.7rem);
  line-height: 1.1;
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

.gc-mode-btn,
.gc-new-btn {
  min-height: 22px;
  height: clamp(22px, 2.9vh, 27px);
  padding: 0 6px;
  font-size: clamp(0.58rem, 1vh, 0.68rem);
}

.gc-pill-btn {
  border-radius: 999px !important;
  border: 1px solid rgba(120, 152, 204, 0.25);
  background: rgba(19, 29, 49, 0.9);
  color: #e2e8f0;
  font-weight: 600;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.gc-pill-btn--active {
  background: linear-gradient(180deg, #ffc93c 0%, #f59e0b 65%, #d97706 100%) !important;
  color: #111827 !important;
  border-color: rgba(254, 240, 138, 0.8) !important;
}

.gc-icon-btn {
  width: clamp(22px, 2.9vh, 27px);
  height: clamp(22px, 2.9vh, 27px);
  min-width: 22px;
  min-height: 22px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 23, 42, 0.85);
}

.gc-score-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: center;
  background: rgba(9, 15, 27, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 7px;
  padding: 3px 6px;
  font-size: clamp(0.58rem, 1vh, 0.7rem);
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
}

.gc-dot--yellow {
  background: radial-gradient(circle at 32% 28%, #fef08a 0%, #facc15 48%, #b45309 100%);
}
</style>
