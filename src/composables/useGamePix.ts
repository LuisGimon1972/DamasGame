import { onBeforeUnmount, readonly, ref } from 'vue';

export type GamePixLocale = 'de' | 'en' | 'es' | 'pt';

export type GamePixAdKind = 'interstitial' | 'reward';

export type GamePixAdStatus =
  'idle' | 'loading' | 'showing' | 'granted' | 'dismissed' | 'cooldown' | 'unavailable' | 'error';

export interface GamePixAdResult {
  kind: GamePixAdKind;
  success: boolean;
  rewardGranted: boolean;
  status: GamePixAdStatus;
  message?: string;
  durationMs: number;
  fromFallback?: boolean;
}

export interface GamePixAdMetrics {
  interstitialAttempts: number;
  interstitialShown: number;
  interstitialSkippedByCooldown: number;
  rewardAttempts: number;
  rewardGranted: number;
  rewardDismissed: number;
  adErrors: number;
  lastAdAt: number | null;
  lastInterstitialAt: number | null;
}

type SdkMaybePromise<T = unknown> = Promise<T> | T;

export interface GamePixSdkApi {
  gameLoading?: (progress: number) => void;
  loaded?: () => SdkMaybePromise;
  gameReady?: () => void;
  gameAction?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  updateScore?: (score: number) => void;
  updateLevel?: (level: number) => void;
  happyMoment?: (type?: string) => void;
  interstitialAd?: () => SdkMaybePromise;
  rewardAd?: () => SdkMaybePromise;
  lifecycle?: {
    loading?: (progress: number) => void;
    loaded?: () => SdkMaybePromise;
    gameStart?: () => void;
  };
  ads?: {
    interstitial?: () => SdkMaybePromise;
    reward?: () => SdkMaybePromise;
  };
}

declare global {
  interface Window {
    GamePix?: GamePixSdkApi;
    gpx?: () => GamePixSdkApi;
  }
}

export interface UseGamePixAdsOptions {
  /** Pausa o ciclo, a entrada e silencia o áudio */
  onPause?: () => void;
  /** Retoma o áudio e retira a pausa do jogo */
  onResume?: () => void;
  /** Registo opcional de eventos/falhas de anúncios */
  onAdEvent?: (result: GamePixAdResult) => void;
  /** Intervalo mínimo entre intersticiais (ms) */
  interstitialCooldownMs?: number;
  /** Número mínimo de rondas/fases concluídas antes do 1.º intersticial */
  minRoundsBeforeInterstitial?: number;
  /** Tempo limite por tentativa de anúncio (ms) */
  adTimeoutMs?: number;
  /** Novas tentativas automáticas em falha transitória (apenas intersticial) */
  interstitialRetries?: number;
  /** Ativa o modo simulado fora do SDK para testes locais */
  devMockAds?: boolean;
  /** Duração simulada no devMockAds (ms) */
  devMockDurationMs?: number;
}

interface AdCallable {
  fn: (...args: unknown[]) => SdkMaybePromise;
  ctx: unknown;
}

const DEFAULTS = {
  interstitialCooldownMs: 45_000,
  minRoundsBeforeInterstitial: 1,
  adTimeoutMs: 22_000,
  interstitialRetries: 1,
  devMockAds: false,
  devMockDurationMs: 800,
} as const;

function waitWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout: () => T,
): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(onTimeout());
      }
    }, timeoutMs);

    promise
      .then((value) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(value);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(onTimeout());
        }
      });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function useGamePix(options: UseGamePixAdsOptions = {}) {
  const cfg = { ...DEFAULTS, ...options };

  const locale = ref<GamePixLocale>('en');
  const isSdkDetected = ref(false);
  const isLoaded = ref(false);
  const isPausedBySdk = ref(false);
  const isAdPlaying = ref(false);
  const adStatus = ref<GamePixAdStatus>('idle');
  const lastAdResult = ref<GamePixAdResult | null>(null);
  const cooldownRemainingMs = ref(0);

  const metrics = ref<GamePixAdMetrics>({
    interstitialAttempts: 0,
    interstitialShown: 0,
    interstitialSkippedByCooldown: 0,
    rewardAttempts: 0,
    rewardGranted: 0,
    rewardDismissed: 0,
    adErrors: 0,
    lastAdAt: null,
    lastInterstitialAt: null,
  });

  let disposed = false;
  let completedRounds = 0;
  let lastInterstitialAt = 0;
  let gameplayActive = false;
  let lastScoreSent: number | null = null;
  let lastLevelSent: number | null = null;
  let lastProgressSent = 100;
  let activeAdRun: Promise<GamePixAdResult> | null = null;
  let waitTimer: number | null = null;
  let cooldownTimer: number | null = null;
  let pauseDepth = 0;

  const getSdk = (): GamePixSdkApi | undefined => {
    if (typeof window === 'undefined') return undefined;
    try {
      return typeof window.gpx === 'function' ? window.gpx() : window.GamePix;
    } catch {
      return undefined;
    }
  };

  const getAdCallable = (
    api: GamePixSdkApi | undefined,
    kind: GamePixAdKind,
  ): AdCallable | null => {
    if (!api) return null;
    if (kind === 'interstitial') {
      if (typeof api.interstitialAd === 'function') {
        return { fn: api.interstitialAd, ctx: api };
      }
      if (typeof api.ads?.interstitial === 'function') {
        return { fn: api.ads.interstitial, ctx: api.ads };
      }
      return null;
    }
    if (typeof api.rewardAd === 'function') {
      return { fn: api.rewardAd, ctx: api };
    }
    if (typeof api.ads?.reward === 'function') {
      return { fn: api.ads.reward, ctx: api.ads };
    }
    return null;
  };

  const syncCooldown = () => {
    const elapsed = Date.now() - lastInterstitialAt;
    const remaining =
      lastInterstitialAt === 0 ? 0 : Math.max(0, cfg.interstitialCooldownMs - elapsed);
    cooldownRemainingMs.value = remaining;

    if (remaining === 0 && cooldownTimer !== null) {
      window.clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
  };

  const startCooldownTicker = () => {
    syncCooldown();
    if (cooldownRemainingMs.value > 0 && cooldownTimer === null) {
      cooldownTimer = window.setInterval(syncCooldown, 500);
    }
  };

  const pushPause = () => {
    if (disposed) return;
    pauseDepth += 1;
    if (pauseDepth === 1) {
      isPausedBySdk.value = true;
      cfg.onPause?.();
    }
  };

  const popResume = () => {
    if (pauseDepth === 0) return;
    pauseDepth -= 1;
    if (pauseDepth === 0) {
      isPausedBySdk.value = false;
      if (!disposed) {
        cfg.onResume?.();
      }
    }
  };

  const flushPendingSdk = () => {
    const api = getSdk();
    if (!api || disposed) return;

    isSdkDetected.value = true;

    try {
      api.gameLoading?.(lastProgressSent);
      api.lifecycle?.loading?.(lastProgressSent);

      if (!isLoaded.value) {
        isLoaded.value = true;
        if (typeof api.loaded === 'function') {
          void Promise.resolve(api.loaded()).catch(() => undefined);
        } else if (typeof api.lifecycle?.loaded === 'function') {
          void Promise.resolve(api.lifecycle.loaded()).catch(() => undefined);
        } else {
          api.gameReady?.();
        }
      }

      if (gameplayActive) {
        api.gameplayStart?.();
        api.lifecycle?.gameStart?.();
      }

      if (lastLevelSent !== null) api.updateLevel?.(lastLevelSent);
      if (lastScoreSent !== null) api.updateScore?.(lastScoreSent);
    } catch {
      // Sem bloqueio fora do host oficial
    }
  };

  const clearWaitTimer = () => {
    if (waitTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(waitTimer);
      waitTimer = null;
    }
  };

  const reportLoading = (progress: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));
    lastProgressSent = clamped;
    const api = getSdk();
    if (!api) return;
    try {
      api.gameLoading?.(clamped);
      api.lifecycle?.loading?.(clamped);
    } catch {
      // Sem bloqueio
    }
  };

  const init = async (initialProgress = 100): Promise<boolean> => {
    disposed = false;
    locale.value = 'en';
    reportLoading(initialProgress);

    const api = getSdk();
    if (api) {
      isSdkDetected.value = true;
      try {
        if (typeof api.loaded === 'function') {
          await waitWithTimeout(Promise.resolve(api.loaded()), 5_000, () => undefined);
        } else if (typeof api.lifecycle?.loaded === 'function') {
          await waitWithTimeout(Promise.resolve(api.lifecycle.loaded()), 5_000, () => undefined);
        } else {
          api.gameReady?.();
        }
        isLoaded.value = true;
        return true;
      } catch {
        isLoaded.value = true;
        return false;
      }
    }

    if (typeof window !== 'undefined' && waitTimer === null) {
      let attempts = 0;
      waitTimer = window.setInterval(() => {
        attempts += 1;
        flushPendingSdk();
        if (isSdkDetected.value || attempts >= 40 || disposed) {
          clearWaitTimer();
        }
      }, 250);
    }

    return false;
  };

  const gameplayStart = () => {
    gameplayActive = true;
    const api = getSdk();
    if (!api) return;
    try {
      api.gameplayStart?.();
      api.lifecycle?.gameStart?.();
      api.gameAction?.();
    } catch {
      // Sem bloqueio
    }
  };

  const gameplayStop = () => {
    const wasActive = gameplayActive;
    gameplayActive = false;
    if (!wasActive) return;
    try {
      getSdk()?.gameplayStop?.();
    } catch {
      // Sem bloqueio
    }
  };

  const notifyGameStart = () => gameplayStart();

  const updateScore = (score: number) => {
    if (score === lastScoreSent) return;
    lastScoreSent = score;
    try {
      getSdk()?.updateScore?.(score);
    } catch {
      // Sem bloqueio
    }
  };

  const updateLevel = (levelNumber: number) => {
    if (levelNumber === lastLevelSent) return;
    lastLevelSent = levelNumber;
    try {
      getSdk()?.updateLevel?.(levelNumber);
    } catch {
      // Sem bloqueio
    }
  };

  const happyMoment = (type?: string) => {
    try {
      getSdk()?.happyMoment?.(type);
    } catch {
      // Sem bloqueio
    }
  };

  const resetProgressTracking = () => {
    lastScoreSent = null;
    lastLevelSent = null;
  };

  const recordRoundComplete = () => {
    completedRounds += 1;
  };

  const canShowInterstitial = (force = false): { allowed: boolean; reason?: string } => {
    if (disposed) return { allowed: false, reason: 'Composable disposed' };
    if (activeAdRun) return { allowed: false, reason: 'Ad already in progress' };
    if (force) return { allowed: true };

    if (completedRounds < cfg.minRoundsBeforeInterstitial) {
      return { allowed: false, reason: 'Minimum rounds not reached' };
    }

    syncCooldown();
    if (cooldownRemainingMs.value > 0) {
      return {
        allowed: false,
        reason: `Cooldown active (${Math.ceil(cooldownRemainingMs.value / 1000)}s)`,
      };
    }

    return { allowed: true };
  };

  const finalizeResult = (result: GamePixAdResult): GamePixAdResult => {
    const normalized: GamePixAdResult = {
      kind: result.kind,
      success: result.success,
      rewardGranted: result.rewardGranted,
      status: result.status,
      durationMs: result.durationMs,
      ...(result.message !== undefined ? { message: result.message } : {}),
      ...(result.fromFallback !== undefined ? { fromFallback: result.fromFallback } : {}),
    };

    adStatus.value = normalized.status;
    lastAdResult.value = normalized;
    metrics.value.lastAdAt = Date.now();
    if (!normalized.success && normalized.status === 'error') {
      metrics.value.adErrors += 1;
    }
    cfg.onAdEvent?.(normalized);
    return normalized;
  };

  const executeAd = async (
    kind: GamePixAdKind,
    opts: { force?: boolean; retries?: number } = {},
  ): Promise<GamePixAdResult> => {
    if (disposed) {
      return finalizeResult({
        kind,
        success: false,
        rewardGranted: false,
        status: 'unavailable',
        message: 'Composable disposed',
        durationMs: 0,
      });
    }

    if (activeAdRun) {
      return finalizeResult({
        kind,
        success: false,
        rewardGranted: false,
        status: 'showing',
        message: 'Ad already in progress',
        durationMs: 0,
      });
    }

    const startedAt = Date.now();

    if (kind === 'interstitial') {
      metrics.value.interstitialAttempts += 1;
      const gate = canShowInterstitial(opts.force ?? false);
      if (!gate.allowed) {
        metrics.value.interstitialSkippedByCooldown += 1;
        return finalizeResult({
          kind: 'interstitial',
          success: false,
          rewardGranted: false,
          status: 'cooldown',
          message: gate.reason ?? 'Interstitial blocked by cooldown',
          durationMs: 0,
        });
      }
    } else {
      metrics.value.rewardAttempts += 1;
    }

    const api = getSdk();
    const adCallable = getAdCallable(api, kind);

    if (!adCallable) {
      if (cfg.devMockAds) {
        isAdPlaying.value = true;
        adStatus.value = 'showing';
        pushPause();

        try {
          await sleep(cfg.devMockDurationMs);
        } finally {
          isAdPlaying.value = false;
          popResume();
        }

        const granted = kind === 'reward';
        if (kind === 'interstitial') {
          lastInterstitialAt = Date.now();
          metrics.value.lastInterstitialAt = lastInterstitialAt;
          metrics.value.interstitialShown += 1;
          startCooldownTicker();
        } else {
          metrics.value.rewardGranted += 1;
        }

        return finalizeResult({
          kind,
          success: true,
          rewardGranted: granted,
          status: granted ? 'granted' : 'dismissed',
          message: 'Mock ad completed',
          durationMs: Date.now() - startedAt,
          fromFallback: true,
        });
      }

      return finalizeResult({
        kind,
        success: false,
        rewardGranted: false,
        status: 'unavailable',
        message: 'GamePix ad method not available',
        durationMs: 0,
      });
    }

    const run = async (): Promise<GamePixAdResult> => {
      if (!isLoaded.value) {
        await init();
      }

      isAdPlaying.value = true;
      adStatus.value = 'loading';
      pushPause();

      const maxAttempts = 1 + Math.max(0, opts.retries ?? 0);
      let ok = false;
      let timedOut = false;
      let message = 'Ad completed';

      try {
        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          if (disposed) break;
          adStatus.value = 'showing';
          const outcome = await waitWithTimeout(
            Promise.resolve(adCallable.fn.call(adCallable.ctx)).then((raw) => {
              if (raw === null) {
                return { ok: false, timedOut: false, message: 'Ad cancelled' };
              }
              if (typeof raw === 'object' && raw !== null) {
                const obj = raw as { reward?: boolean; success?: boolean; message?: string };
                if (kind === 'reward') {
                  const granted =
                    typeof obj.reward === 'boolean' ? obj.reward : obj.success === true;
                  return {
                    ok: granted,
                    timedOut: false,
                    message: obj.message ?? (granted ? 'Reward granted' : 'Reward dismissed'),
                  };
                }
                const shown =
                  typeof obj.success === 'boolean'
                    ? obj.success
                    : typeof obj.reward === 'boolean'
                      ? obj.reward
                      : true;
                return {
                  ok: shown,
                  timedOut: false,
                  message: obj.message ?? 'Ad completed',
                };
              }
              if (kind === 'reward') {
                return { ok: raw === true, timedOut: false, message: 'Reward check' };
              }
              return { ok: raw !== false, timedOut: false, message: 'Ad completed' };
            }),
            cfg.adTimeoutMs,
            () => ({ ok: false, timedOut: true, message: 'Ad timeout' }),
          );

          ok = outcome.ok;
          timedOut = outcome.timedOut;
          message = outcome.message;
          if (ok) break;
          if (attempt < maxAttempts) {
            await sleep(400 * attempt);
          }
        }

        const durationMs = Date.now() - startedAt;

        if (kind === 'interstitial') {
          if (ok) {
            lastInterstitialAt = Date.now();
            metrics.value.lastInterstitialAt = lastInterstitialAt;
            metrics.value.interstitialShown += 1;
            startCooldownTicker();
            return finalizeResult({
              kind: 'interstitial',
              success: true,
              rewardGranted: false,
              status: 'dismissed',
              message,
              durationMs,
            });
          }

          return finalizeResult({
            kind: 'interstitial',
            success: false,
            rewardGranted: false,
            status: timedOut ? 'error' : 'dismissed',
            message: message || 'Interstitial not shown',
            durationMs,
          });
        }

        if (ok) {
          metrics.value.rewardGranted += 1;
          return finalizeResult({
            kind: 'reward',
            success: true,
            rewardGranted: true,
            status: 'granted',
            message,
            durationMs,
          });
        }

        metrics.value.rewardDismissed += 1;
        return finalizeResult({
          kind: 'reward',
          success: false,
          rewardGranted: false,
          status: timedOut ? 'error' : 'dismissed',
          message: message || 'Reward not completed',
          durationMs,
        });
      } catch (err) {
        return finalizeResult({
          kind,
          success: false,
          rewardGranted: false,
          status: 'error',
          message: err instanceof Error ? err.message : 'Ad execution failed',
          durationMs: Date.now() - startedAt,
        });
      } finally {
        isAdPlaying.value = false;
        popResume();
        activeAdRun = null;
      }
    };

    activeAdRun = run();
    return activeAdRun;
  };

  const showInterstitial = (force = false) =>
    executeAd('interstitial', { force, retries: cfg.interstitialRetries });

  const showRewarded = () => executeAd('reward', { force: true, retries: 0 });

  const dispose = () => {
    disposed = true;
    clearWaitTimer();
    if (cooldownTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
    gameplayStop();
  };

  onBeforeUnmount(() => {
    dispose();
  });

  return {
    locale: readonly(locale),
    isSdkDetected: readonly(isSdkDetected),
    isLoaded: readonly(isLoaded),
    isPausedBySdk: readonly(isPausedBySdk),
    isAdPlaying: readonly(isAdPlaying),
    adStatus: readonly(adStatus),
    lastAdResult: readonly(lastAdResult),
    cooldownRemainingMs: readonly(cooldownRemainingMs),
    metrics: readonly(metrics),
    init,
    reportLoading,
    notifyGameStart,
    gameplayStart,
    gameplayStop,
    updateScore,
    updateLevel,
    happyMoment,
    resetProgressTracking,
    recordRoundComplete,
    canShowInterstitial,
    showInterstitial,
    showRewarded,
    dispose,
  };
}
