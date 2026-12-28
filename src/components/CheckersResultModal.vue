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
            <span class="gc-dot gc-dot--red" aria-hidden="true" />Red {{ result?.counts.red ?? 0 }}
            <span class="q-mx-xs text-grey-5" aria-hidden="true">·</span>
            <span class="gc-dot gc-dot--yellow" aria-hidden="true" />Yellow
            {{ result?.counts.yellow ?? 0 }}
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
  emit('update:modelValue', value);
}

function handleClose(): void {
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
