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
        @click="onCellClick(cell.index)"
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
import { BOARD_CELL_COUNT, BOARD_SIZE, GRID_CONNECT_THEME } from '../config/checkers.config';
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

function isSameCoord(coord: BoardCoord | null, x: number, y: number): boolean {
  return coord !== null && coord.x === x && coord.y === y;
}

const cells = computed(() => {
  const targetKeys = new Set(props.validTargets.map((t) => `${t.x},${t.y}`));
  const activePiece = props.lockedPiece ?? props.selected;

  return Array.from({ length: BOARD_CELL_COUNT }, (_, index) => {
    const { x, y } = fromIndex(index);
    const piece: PieceCode = props.board[index] ?? 0;
    const owner = getPieceOwner(piece);
    const isRed = owner === 1; // 1 = Red (Player 1 / bottom -> up), 2 = Yellow (AI / top -> down)
    const isKingPiece = piece !== 0 && isKing(piece);

    const isDark = isPlayableSquare(x, y);
    const isSelected = isSameCoord(props.selected, x, y);
    const isLocked = isSameCoord(props.lockedPiece, x, y);
    const isValidTarget = isDark && targetKeys.has(`${x},${y}`);
    const isCaptureTarget =
      activePiece !== null &&
      isValidTarget &&
      Math.max(Math.abs(x - activePiece.x), Math.abs(y - activePiece.y)) === 2;

    const pieceLabel =
      piece === 0 ? 'empty' : `${isRed ? 'red' : 'yellow'} ${isKingPiece ? 'king' : 'disc'}`;
    const targetLabel = isValidTarget
      ? isCaptureTarget
        ? ', capture target'
        : ', valid move'
      : '';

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
      ariaLabel: `Square ${x + 1}, ${y + 1}: ${pieceLabel}${targetLabel}`,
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

function onCellClick(index: number): void {
  const { x, y } = fromIndex(index);
  if (x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE) {
    emit('cell-click', x, y);
  }
}
</script>

<style scoped>
.board-frame {
  --board-size: min(100%, 66dvh);
  width: var(--board-size);
  max-width: 100%;
  aspect-ratio: 1 / 1;
  margin: 0 auto;
  padding: clamp(8px, 1.2vw, 14px);
  border-radius: 16px;
  border: 1px solid rgba(96, 165, 250, 0.35);
  box-shadow:
    0 18px 38px rgba(0, 0, 0, 0.72),
    0 0 24px rgba(29, 78, 216, 0.25),
    inset 0 2px 4px rgba(255, 255, 255, 0.28),
    inset 0 -3px 8px rgba(3, 10, 28, 0.65);
}

.board-grid {
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  grid-template-rows: repeat(8, 1fr);
  border-radius: 10px;
  overflow: hidden;
  border: 2px solid rgba(191, 219, 254, 0.2);
  box-shadow: inset 0 4px 12px rgba(0, 0, 0, 0.65);
}

@media (max-height: 680px) {
  .board-frame {
    --board-size: min(100%, calc(100dvh - 190px));
    padding: 8px;
  }
}

@media (min-width: 1280px) and (min-height: 760px) {
  .board-frame {
    --board-size: min(100%, calc(100dvh - 150px));
  }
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

/* Ponto especular secundário */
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

.gc-disc--king {
  transform: scale(1.04);
}

.gc-disc--yellow.gc-disc--king {
  box-shadow:
    0 3px 0 #5e3402,
    0 0 0 2px rgba(255, 255, 255, 0.92),
    0 0 14px rgba(250, 204, 21, 0.6);
}

.gc-disc--red.gc-disc--king {
  box-shadow:
    0 3px 0 #4a090c,
    0 0 0 2px rgba(255, 255, 255, 0.9),
    0 0 14px rgba(239, 68, 68, 0.55);
}

.gc-disc__crown {
  color: #ffffff;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.8));
}
</style>
