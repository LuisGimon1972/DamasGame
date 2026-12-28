import { ref } from 'vue';
import { CHECKERS_STORAGE_KEY, DEFAULT_CHECKERS_STATS } from '../config/checkers.config';
import type { CheckersStorageRecord, GameMode, PlayerSide } from '../types/checkers.types';

type LegacyStorageRecord = Partial<CheckersStorageRecord> & {
  blackWins?: number;
};

function getSafeLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function toSafeCount(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback;
}

function readStorage(): CheckersStorageRecord {
  const storage = getSafeLocalStorage();
  if (!storage) return { ...DEFAULT_CHECKERS_STATS };

  try {
    const raw = storage.getItem(CHECKERS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CHECKERS_STATS };

    const parsed = JSON.parse(raw) as LegacyStorageRecord;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_CHECKERS_STATS };
    }

    const legacyRedCandidate = parsed.redWins ?? parsed.blackWins;

    return {
      redWins: toSafeCount(legacyRedCandidate, DEFAULT_CHECKERS_STATS.redWins),
      yellowWins: toSafeCount(parsed.yellowWins, DEFAULT_CHECKERS_STATS.yellowWins),
      pcWins: toSafeCount(parsed.pcWins, DEFAULT_CHECKERS_STATS.pcWins),
      gamesPlayed: toSafeCount(parsed.gamesPlayed, DEFAULT_CHECKERS_STATS.gamesPlayed),
    };
  } catch {
    return { ...DEFAULT_CHECKERS_STATS };
  }
}

function writeStorage(record: CheckersStorageRecord): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;

  try {
    storage.setItem(CHECKERS_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function useCheckersStorage() {
  const stats = ref<CheckersStorageRecord>(readStorage());

  function recordGameResult(winner: PlayerSide, mode: GameMode): void {
    const isRedWin = winner === 1;
    const isYellowWin = winner === 2;
    if (!isRedWin && !isYellowWin) return;

    const isPcWin = isYellowWin && mode !== 'pvp';

    const next: CheckersStorageRecord = {
      redWins: stats.value.redWins + (isRedWin ? 1 : 0),
      yellowWins: stats.value.yellowWins + (isYellowWin ? 1 : 0),
      pcWins: stats.value.pcWins + (isPcWin ? 1 : 0),
      gamesPlayed: stats.value.gamesPlayed + 1,
    };

    stats.value = next;
    writeStorage(next);
  }

  function resetStats(): void {
    const fresh: CheckersStorageRecord = { ...DEFAULT_CHECKERS_STATS };
    stats.value = fresh;
    writeStorage(fresh);
  }

  return {
    stats,
    recordGameResult,
    resetStats,
  };
}
