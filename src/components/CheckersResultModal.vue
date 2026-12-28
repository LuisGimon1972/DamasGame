<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    backdrop-filter="blur(4px)"
    @update:model-value="handleUpdateModelValue"
    @show="handleDialogShow"
  >
    <q-card class="gc-modal-card text-white">
      <canvas ref="confettiCanvas" class="gc-confetti-canvas" aria-hidden="true" />

      <q-card-section class="row items-center no-wrap q-pa-md q-pb-sm relative-position gc-layer">
        <div
          class="gc-trophy-badge q-mr-md shrink-0"
          :class="isRedWinner ? 'gc-trophy-badge--red' : 'gc-trophy-badge--yellow'"
        >
          <q-icon name="emoji_events" size="34px" :color="isRedWinner ? 'red-2' : 'amber-1'" />
        </div>
        <div class="min-w-0">
          <div class="gc-modal-eyebrow">Game Over</div>
          <div class="gc-modal-title text-weight-bold">
            {{ isRedWinner ? 'Red Wins!' : 'Yellow Wins!' }}
          </div>
          <div class="gc-modal-subtitle">
            {{
              result?.reason === 'no-pieces'
                ? 'All opponent discs captured.'
                : 'No valid moves remaining.'
            }}
          </div>
        </div>
      </q-card-section>

      <q-separator class="gc-divider relative-position gc-layer" />

      <q-card-section class="q-pa-md gc-stats-section relative-position gc-layer">
        <div class="gc-stat-row">
          <span class="gc-stat-label">Mode</span>
          <strong class="gc-stat-value">{{ result ? MODE_LABELS[result.mode] : '-' }}</strong>
        </div>
        <div class="gc-stat-row">
          <span class="gc-stat-label">Remaining discs</span>
          <strong class="gc-stat-value gc-discs-summary">
            <span class="gc-dot gc-dot--red" aria-hidden="true" />Red {{ result?.counts.red ?? 0 }}
            <span class="q-mx-xs text-grey-5" aria-hidden="true">·</span>
            <span class="gc-dot gc-dot--yellow" aria-hidden="true" />Yellow
            {{ result?.counts.yellow ?? 0 }}
          </strong>
        </div>
        <div class="gc-stat-row">
          <span class="gc-stat-label">Total moves</span>
          <strong class="gc-stat-value">{{ result?.movesCount ?? 0 }}</strong>
        </div>
      </q-card-section>

      <q-card-actions
        align="right"
        class="q-px-md q-pb-md q-pt-none q-gutter-sm relative-position gc-layer"
      >
        <q-btn unelevated no-caps label="Close" class="gc-pill-btn q-px-md" @click="handleClose" />
        <q-btn
          unelevated
          no-caps
          label="Play Again"
          icon="play_arrow"
          class="gc-pill-btn gc-pill-btn--active q-px-lg"
          @click="handleRematch"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { MODE_LABELS } from '../config/checkers.config';
import type { CheckersGameResult } from '../types/checkers.types';

const props = defineProps<{
  modelValue: boolean;
  result: CheckersGameResult | null;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  rematch: [];
}>();

const isRedWinner = computed(() => props.result?.winner === 1);

const confettiCanvas = ref<HTMLCanvasElement | null>(null);
let rafId: number | null = null;
let confettiRunId = 0;

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  color: string;
}

const CONFETTI_COLORS = ['#fde047', '#ef4444', '#38bdf8', '#4ade80', '#f472b6', '#ffffff'];

function stopConfetti(): void {
  confettiRunId += 1;
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  const canvas = confettiCanvas.value;
  const ctx = canvas?.getContext('2d');
  if (canvas && ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

async function startConfetti(): Promise<void> {
  stopConfetti();
  const runId = confettiRunId;

  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  await nextTick();
  if (runId !== confettiRunId) return;

  const canvas = confettiCanvas.value;
  if (!canvas) return;

  const width = canvas.parentElement?.clientWidth ?? 420;
  const height = canvas.parentElement?.clientHeight ?? 300;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const particles: ConfettiParticle[] = Array.from({ length: 80 }, () => ({
    x: width * (0.12 + Math.random() * 0.76),
    y: -16 - Math.random() * 80,
    vx: (Math.random() - 0.5) * 6.2,
    vy: 1.9 + Math.random() * 4.0,
    size: 5 + Math.random() * 6.5,
    rotation: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.25,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)] ?? '#fde047',
  }));

  const startTime = performance.now();
  const durationMs = 2600;

  const tick = (now: number) => {
    if (runId !== confettiRunId) return;

    const elapsed = now - startTime;
    ctx.clearRect(0, 0, width, height);

    const fade =
      elapsed > durationMs * 0.7
        ? Math.max(0, 1 - (elapsed - durationMs * 0.7) / (durationMs * 0.3))
        : 1;

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.055;
      p.vx *= 0.992;
      p.rotation += p.vr;

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
      ctx.restore();
    }

    if (elapsed < durationMs) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      stopConfetti();
    }
  };

  rafId = window.requestAnimationFrame(tick);
}

function handleDialogShow(): void {
  if (props.modelValue && props.result) {
    void startConfetti();
  }
}

watch(
  () => [props.modelValue, props.result] as const,
  ([open, result]) => {
    if (open && result) {
      void startConfetti();
    } else {
      stopConfetti();
    }
  },
  { flush: 'post' },
);

function handleUpdateModelValue(value: boolean): void {
  emit('update:modelValue', value);
}

function handleClose(): void {
  stopConfetti();
  emit('update:modelValue', false);
}

function handleRematch(): void {
  stopConfetti();
  emit('rematch');
}

onBeforeUnmount(() => {
  stopConfetti();
});
</script>

<style scoped>
.gc-modal-card {
  position: relative;
  overflow: hidden;
  width: min(92vw, 440px);
  max-height: 88dvh;
  background: linear-gradient(180deg, #13213d 0%, #09101f 100%) !important;
  border: 1px solid rgba(245, 166, 35, 0.65);
  border-radius: 16px;
  box-shadow:
    0 22px 54px rgba(0, 0, 0, 0.82),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  color: #f8fafc !important;
}

.gc-confetti-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 2;
}

.gc-layer {
  z-index: 1;
}

.gc-trophy-badge {
  width: 58px;
  height: 58px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.gc-trophy-badge--red {
  background: radial-gradient(circle at 35% 30%, #ef4444 0%, #7f1d1d 100%);
  box-shadow: 0 0 18px rgba(239, 68, 68, 0.45);
}

.gc-trophy-badge--yellow {
  background: radial-gradient(circle at 35% 30%, #f59e0b 0%, #78350f 100%);
  box-shadow: 0 0 18px rgba(245, 158, 11, 0.45);
}

.gc-modal-eyebrow {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #fbbf24;
  font-weight: 700;
}

.gc-modal-title {
  font-size: 1.3rem;
  line-height: 1.15;
  color: #ffffff;
}

.gc-modal-subtitle {
  font-size: 0.84rem;
  color: #cbd5e1;
  margin-top: 2px;
}

.gc-divider {
  background: rgba(148, 163, 184, 0.2);
}

.gc-stats-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.gc-stat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.9rem;
}

.gc-stat-label {
  color: #94a3b8;
}

.gc-stat-value {
  color: #f8fafc;
  text-align: right;
}

.gc-discs-summary {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.gc-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 5px;
}

.gc-dot--red {
  background: radial-gradient(circle at 32% 28%, #ff9e9e 0%, #ef4444 45%, #991b1b 100%);
}

.gc-dot--yellow {
  background: radial-gradient(circle at 32% 28%, #fef08a 0%, #facc15 48%, #b45309 100%);
}

.gc-pill-btn {
  border-radius: 999px !important;
  border: 1px solid rgba(148, 163, 184, 0.32);
  background: rgba(19, 29, 49, 0.92) !important;
  color: #e2e8f0 !important;
  font-weight: 600;
}

.gc-pill-btn--active {
  background: linear-gradient(180deg, #ffc93c 0%, #f59e0b 65%, #d97706 100%) !important;
  color: #0f172a !important;
  border-color: rgba(254, 240, 138, 0.85) !important;
}
</style>
