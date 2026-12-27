<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    backdrop-filter="blur(4px)"
    @update:model-value="handleUpdateModelValue"
  >
    <q-card class="gc-modal-card text-white">
      <canvas ref="confettiCanvas" class="gc-confetti-canvas" aria-hidden="true" />

      <q-card-section class="row items-center q-pa-lg q-pb-md relative-position">
        <div
          class="gc-trophy-badge q-mr-md"
          :class="isRedWinner ? 'gc-trophy-badge--red' : 'gc-trophy-badge--yellow'"
        >
          <q-icon name="emoji_events" size="38px" :color="isRedWinner ? 'red-2' : 'amber-1'" />
        </div>
        <div>
          <div class="gc-modal-eyebrow">Game Over</div>
          <div class="gc-modal-title text-weight-bold">
            {{ isRedWinner ? 'Red Wins!' : 'Yellow Wins!' }}
          </div>
          <div class="text-subtitle2 text-grey-3">
            {{
              result?.reason === 'no-pieces'
                ? 'All opponent discs captured.'
                : 'No valid moves remaining.'
            }}
          </div>
        </div>
      </q-card-section>

      <q-separator class="gc-divider" />

      <q-card-section class="q-pa-lg q-gutter-md relative-position">
        <div class="gc-stat-row">
          <span class="text-grey-4">Mode</span>
          <strong>{{ result ? MODE_LABELS[result.mode] : '-' }}</strong>
        </div>
        <div class="gc-stat-row">
          <span class="text-grey-4">Remaining discs</span>
          <strong>
            <span class="gc-dot gc-dot--red" />Red {{ result?.counts.red ?? 0 }}
            <span class="q-mx-xs text-grey-5">·</span>
            <span class="gc-dot gc-dot--yellow" />Yellow {{ result?.counts.yellow ?? 0 }}
          </strong>
        </div>
        <div class="gc-stat-row">
          <span class="text-grey-4">Total moves</span>
          <strong>{{ result?.movesCount ?? 0 }}</strong>
        </div>
      </q-card-section>

      <q-card-actions align="right" class="q-px-lg q-pb-lg q-pt-xs q-gutter-sm relative-position">
        <q-btn
          unelevated
          no-caps
          label="Close"
          class="gc-pill-btn q-px-lg q-py-xs"
          @click="handleClose"
        />
        <q-btn
          unelevated
          no-caps
          label="Play Again"
          icon="play_arrow"
          class="gc-pill-btn gc-pill-btn--active q-px-xl q-py-xs"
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
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  await nextTick();
  const canvas = confettiCanvas.value;
  if (!canvas) return;

  const width = canvas.parentElement?.clientWidth ?? 580;
  const height = canvas.parentElement?.clientHeight ?? 380;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const particles: ConfettiParticle[] = Array.from({ length: 90 }, () => ({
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

watch(
  () => [props.modelValue, props.result] as const,
  ([open, result]) => {
    if (open && result) {
      void startConfetti();
    } else {
      stopConfetti();
    }
  },
  { immediate: true },
);

function handleUpdateModelValue(value: boolean): void {
  if (!value) stopConfetti();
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
  width: min(94vw, 600px);
  min-width: min(90vw, 380px);
  max-width: 640px;
  background: radial-gradient(circle at 50% 0%, #1d325a 0%, #0b1220 72%);
  border: 1px solid rgba(245, 166, 35, 0.65);
  border-radius: 22px;
  box-shadow:
    0 24px 56px rgba(0, 0, 0, 0.85),
    0 0 28px rgba(245, 158, 11, 0.24),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  animation: gc-modal-pop 0.24s cubic-bezier(0.2, 0.9, 0.3, 1.15);
}

@keyframes gc-modal-pop {
  from {
    transform: scale(0.92);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.gc-confetti-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 10;
}

.gc-modal-eyebrow {
  font-size: clamp(0.78rem, 1vw, 0.92rem);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: #fbbf24;
}

.gc-modal-title {
  font-size: clamp(1.65rem, 2.8vw, 2.25rem);
  line-height: 1.12;
  letter-spacing: 0.01em;
}

.gc-trophy-badge {
  width: 68px;
  height: 68px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.22);
  flex-shrink: 0;
}

.gc-trophy-badge--red {
  background: radial-gradient(
    circle at 30% 25%,
    rgba(239, 68, 68, 0.55) 0%,
    rgba(127, 29, 29, 0.9) 100%
  );
  box-shadow: 0 0 20px rgba(239, 68, 68, 0.45);
}

.gc-trophy-badge--yellow {
  background: radial-gradient(
    circle at 30% 25%,
    rgba(250, 204, 21, 0.55) 0%,
    rgba(180, 83, 9, 0.9) 100%
  );
  box-shadow: 0 0 20px rgba(250, 204, 21, 0.45);
}

.gc-divider {
  background: rgba(148, 163, 184, 0.18);
}

.gc-stat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 18px;
  font-size: clamp(0.98rem, 1.25vw, 1.15rem);
  border-radius: 14px;
  background: rgba(9, 15, 27, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.gc-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 5px;
  vertical-align: middle;
}

.gc-dot--red {
  background: radial-gradient(circle at 32% 28%, #ff9e9e 0%, #ef4444 45%, #991b1b 100%);
  box-shadow: 0 0 7px rgba(239, 68, 68, 0.7);
}

.gc-dot--yellow {
  background: radial-gradient(circle at 32% 28%, #fef08a 0%, #facc15 48%, #b45309 100%);
  box-shadow: 0 0 7px rgba(250, 204, 21, 0.7);
}

.gc-pill-btn {
  border-radius: 999px !important;
  border: 1px solid rgba(120, 152, 204, 0.28);
  background: rgba(19, 29, 49, 0.92);
  color: #e2e8f0;
  font-weight: 600;
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease,
    border-color 0.14s ease;
}

.gc-pill-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(251, 191, 36, 0.55);
}

.gc-pill-btn--active {
  background: linear-gradient(180deg, #ffc93c 0%, #f59e0b 65%, #d97706 100%) !important;
  color: #111827 !important;
  border-color: rgba(254, 240, 138, 0.85) !important;
  box-shadow:
    0 0 14px rgba(245, 158, 11, 0.42),
    inset 0 1px 0 rgba(255, 255, 255, 0.45);
}
</style>
