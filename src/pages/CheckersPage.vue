<template>
  <div class="board-frame" :style="{ background: GRID_CONNECT_THEME.frameGradient }">
    <div class="board-grid" role="grid" aria-label="Checkers board">
      <button
        v-for="cell in cells"
        :key="cell.index"
        type="button"
        role="gridcell"
        class="board-cell"
        :class="cell.classes"
        :disabled="disabled || !cell.isDark"
        :tabindex="cell.isDark ? 0 : -1"
        :aria-label="cell.ariaLabel"
        :aria-pressed="cell.isSelected || cell.isLocked"
        @click="emit('cell-click', cell.x, cell.y)"
      >
        <span
          v-if="cell.showTargetDot"
          class="target-indicator"
          :class="{ 'target-indicator--capture': cell.isCaptureTarget }"
        />

        <span
          v-if="cell.piece !== 0"
          class="gc-disc"
          :class="[
            cell.isRed ? 'gc-disc--red' : 'gc-disc--yellow',
            { 'gc-disc--king': cell.isKing },
          ]"
        >
          <span class="gc-disc__ring">
            <q-icon
              v-if="cell.isKing"
              name="workspace_premium"
              size="18px"
              class="gc-disc__crown"
            />
          </span>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { BOARD_CELL_COUNT, GRID_CONNECT_THEME } from '../config/checkers.config';
import { fromIndex, getPieceOwner, isKing, isPlayableSquare } from '../engine/checkersEngine';
import type { BoardCoord, PieceCode } from '../types/checkers.types';

const props = defineProps<{
  board: PieceCode[];
  selected: BoardCoord | null;
  lockedPiece: BoardCoord | null;
  validTargets: BoardCoord[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  'cell-click': [x: number, y: number];
}>();

const coordKey = (x: number, y: number) => `${x},${y}`;

function isSameCoord(a: BoardCoord | null, x: number, y: number): boolean {
  return a !== null && a.x === x && a.y === y;
}

const cells = computed(() => {
  const targetKeys = new Set(props.validTargets.map((t) => coordKey(t.x, t.y)));
  const activePiece = props.lockedPiece ?? props.selected;

  return Array.from({ length: BOARD_CELL_COUNT }, (_, index) => {
    const { x, y } = fromIndex(index);
    const piece: PieceCode = props.board[index] ?? 0;
    const owner = getPieceOwner(piece);
    const isRed = owner === 1;
    const isKingPiece = piece !== 0 && isKing(piece);

    const isDark = isPlayableSquare(x, y);
    const isSelected = isSameCoord(props.selected, x, y);
    const isLocked = isSameCoord(props.lockedPiece, x, y);
    const isValidTarget = isDark && targetKeys.has(coordKey(x, y));

    const isCaptureTarget =
      activePiece !== null &&
      isValidTarget &&
      Math.max(Math.abs(x - activePiece.x), Math.abs(y - activePiece.y)) === 2;

    const pieceDesc =
      piece === 0 ? 'empty' : `${isRed ? 'red' : 'yellow'} ${isKingPiece ? 'king' : 'disc'}`;

    const targetDesc = isValidTarget ? (isCaptureTarget ? ', capture target' : ', valid move') : '';

    return {
      index,
      x,
      y,
      piece,
      isDark,
      isRed,
      isKing: isKingPiece,
      isSelected,
      isLocked,
      showTargetDot: isValidTarget && piece === 0,
      isCaptureTarget,
      ariaLabel: `Square ${x + 1}, ${y + 1}: ${pieceDesc}${targetDesc}`,
      classes: {
        'cell--dark': isDark,
        'cell--light': !isDark,
        'cell--selected': isSelected,
        'cell--locked': isLocked,
        'cell--target': isValidTarget,
      },
    };
  });
});
</script>

<style scoped>
.checkers-page {
  height: 100%;
  max-height: 100%;
  padding: 4px 6px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

.checkers-shell {
  width: 100%;
  max-width: 860px;
  height: 100%;
  margin: 0 auto;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.checkers-hud {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  flex: 0 0 auto;
}

.checkers-board-wrap {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  container-type: size;
}

.checkers-board-wrap :deep(> *) {
  width: min(96cqi, 96cqb);
  height: min(96cqi, 96cqb);
  max-width: 100%;
  max-height: 100%;
  aspect-ratio: 1 / 1;
}

@supports not (container-type: size) {
  .checkers-board-wrap :deep(> *) {
    width: auto;
    height: min(96%, 96vw);
    max-width: 100%;
    max-height: 100%;
    aspect-ratio: 1 / 1;
  }
}

@media (max-height: 620px) {
  .checkers-page {
    padding: 4px 8px;
  }

  .checkers-shell {
    width: min(94vw, 560px);
    gap: 4px;
  }
}

@media (min-width: 1280px) and (min-height: 700px) {
  .checkers-shell {
    width: min(90vw, 720px);
  }
}

.board-grid {
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  grid-template-rows: repeat(8, minmax(0, 1fr));
  border-radius: 10px;
  overflow: hidden;
  border: 2px solid rgba(191, 219, 254, 0.2);
  box-shadow: inset 0 4px 12px rgba(0, 0, 0, 0.65);
}

.board-cell {
  border: 0;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  position: relative;
}

.board-cell:disabled {
  cursor: default;
}

.cell--light {
  background: linear-gradient(180deg, #dbe4ee 0%, #c4d0de 100%);
}

.cell--dark {
  background: radial-gradient(circle at 50% 45%, #162238 0%, #0b1322 100%);
  box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.72);
}

.cell--selected {
  outline: 3px solid #ffffff;
  outline-offset: -3px;
  z-index: 2;
}

.cell--locked {
  outline: 3px solid #ffeb3b;
  outline-offset: -3px;
  z-index: 3;
}

.cell--target {
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.42);
}

.target-indicator {
  width: 34%;
  height: 34%;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.85);
  box-shadow: 0 0 12px rgba(255, 255, 255, 0.75);
  pointer-events: none;
  animation: pulse-target 1.2s ease-in-out infinite;
}

.target-indicator--capture {
  width: 68%;
  height: 68%;
  background: transparent;
  border: 3px dashed #ffca28;
  box-shadow: 0 0 14px rgba(255, 202, 40, 0.9);
}

@keyframes pulse-target {
  0%,
  100% {
    transform: scale(0.92);
    opacity: 0.75;
  }
  50% {
    transform: scale(1.08);
    opacity: 1;
  }
}

.gc-disc {
  width: 78%;
  height: 78%;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease;
}

.gc-disc::before {
  content: '';
  position: absolute;
  top: 14%;
  left: 20%;
  width: 52%;
  height: 34%;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at 50% 40%,
    rgba(255, 255, 255, 0.58) 0%,
    rgba(255, 255, 255, 0.16) 55%,
    rgba(255, 255, 255, 0) 100%
  );
  transform: rotate(-18deg);
  pointer-events: none;
  z-index: 2;
}

.gc-disc::after {
  content: '';
  position: absolute;
  top: 52%;
  left: 50%;
  width: 20%;
  height: 20%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 75%);
  pointer-events: none;
  z-index: 2;
}

.gc-disc__ring {
  width: 78%;
  height: 78%;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
}

.gc-disc--red {
  background: radial-gradient(
    circle at 38% 30%,
    #ff7b7b 0%,
    #e03a3e 46%,
    #8f161b 86%,
    #5c0b0e 100%
  );
  box-shadow:
    0 3px 0 #4a090c,
    0 7px 14px rgba(0, 0, 0, 0.65),
    inset 0 0 0 2px rgba(255, 190, 190, 0.35),
    inset 0 -4px 8px rgba(45, 4, 6, 0.72);
}

.gc-disc--red::after {
  opacity: 0.25;
}

.gc-disc--red .gc-disc__ring {
  border: 2px solid rgba(255, 210, 210, 0.38);
  box-shadow:
    inset 0 2px 4px rgba(255, 255, 255, 0.22),
    inset 0 -3px 6px rgba(40, 0, 0, 0.55);
}

.gc-disc--yellow {
  background: radial-gradient(
    circle at 38% 30%,
    #fff7a8 0%,
    #f5c418 48%,
    #c47d08 86%,
    #7c4703 100%
  );
  box-shadow:
    0 3px 0 #5e3402,
    0 7px 14px rgba(0, 0, 0, 0.65),
    inset 0 0 0 2px rgba(255, 245, 180, 0.5),
    inset 0 -4px 8px rgba(92, 48, 2, 0.65);
}

.gc-disc--yellow::after {
  opacity: 0.85;
}

.gc-disc--yellow .gc-disc__ring {
  border: 2px solid rgba(255, 248, 200, 0.55);
  box-shadow:
    inset 0 2px 5px rgba(255, 255, 255, 0.38),
    inset 0 -3px 6px rgba(92, 48, 2, 0.45);
}

.gc-disc--king {
  transform: scale(1.04);
}

.gc-disc--red.gc-disc--king {
  box-shadow:
    0 3px 0 #4a090c,
    0 0 0 2px rgba(255, 255, 255, 0.9),
    0 0 14px rgba(239, 68, 68, 0.55);
}

.gc-disc--yellow.gc-disc--king {
  box-shadow:
    0 3px 0 #5e3402,
    0 0 0 2px rgba(255, 255, 255, 0.92),
    0 0 14px rgba(250, 204, 21, 0.6);
}

.gc-disc__crown {
  color: #ffffff;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.8));
}
</style>
