import { ref, readonly, onScopeDispose, getCurrentScope } from 'vue';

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

interface SdkAdResult {
  success: boolean;
  message?: string;
}

export interface GamePixSdkApi {
  lifecycle?: {
    loading?: (progress: number) => number | void;
    loaded?: () => Promise<unknown>;
    gameStart?: () => boolean;
  };

  ads?: {
    interstitial?: () => Promise<SdkAdResult>;
    reward?: () => Promise<SdkAdResult>;
  };

  events?: {
    on?: (event: string, callback: () => void) => (() => void) | void;

    off?: (event: string, callback: () => void) => void;
  };

  soundOn?: () => void;
  soundOff?: () => void;
}

declare global {
  interface Window {
    GamePix?: GamePixSdkApi;

    GamePixConfig?: {
      lifecycle?: 'manual';
    };
  }
}

export interface UseGamePixAdsOptions {
  onPause?: () => void;
  onResume?: () => void;
  onAdEvent?: (result: GamePixAdResult) => void;

  interstitialCooldownMs?: number;
  minRoundsBeforeInterstitial?: number;
  adTimeoutMs?: number;
  interstitialRetries?: number;

  devMockAds?: boolean;
  devMockDurationMs?: number;
}

const DEFAULTS = {
  interstitialCooldownMs: 45_000,
  minRoundsBeforeInterstitial: 1,
  adTimeoutMs: 22_000,
  interstitialRetries: 0,
  devMockAds: false,
  devMockDurationMs: 800,
} as const;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, Math.max(0, ms));
  });
}

function resolveLocale(): GamePixLocale {
  if (typeof navigator === 'undefined') return 'en';

  const lang = (navigator.language || 'en').slice(0, 2).toLowerCase();

  if (lang === 'pt' || lang === 'es' || lang === 'de') {
    return lang;
  }

  return 'en';
}

export function useGamePix(options: UseGamePixAdsOptions = {}) {
  const cfg = {
    ...DEFAULTS,
    ...options,
  };

  // =====================================================
  // ESTADOS
  // =====================================================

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
  let initialized = false;

  let loadedSent = false;
  let loadingPromise: Promise<void> | null = null;

  let gameplayActive = false;
  let gameStartSent = false;

  let completedRounds = 0;
  let lastInterstitialAt = 0;

  let lastScoreSent: number | null = null;
  let lastLevelSent: number | null = null;
  let lastProgressSent = 100;

  let adInProgress = false;

  let cooldownTimer: ReturnType<typeof setInterval> | null = null;

  let paused = false;
  let audioMutedByGamePix = false;

  let unsubscribePause: (() => void) | void;
  let unsubscribeResume: (() => void) | void;

  // =====================================================
  // SDK
  // =====================================================

  function getSdk(): GamePixSdkApi | undefined {
    if (typeof window === 'undefined') {
      return undefined;
    }

    return window.GamePix;
  }

  function isManualLifecycle(): boolean {
    return typeof window !== 'undefined' && window.GamePixConfig?.lifecycle === 'manual';
  }

  // =====================================================
  // CONTROLE DE ÁUDIO
  // =====================================================

  function soundOff(): void {
    if (disposed || audioMutedByGamePix) return;

    audioMutedByGamePix = true;

    console.info('[GamePix] Comando soundOff recebido.');

    // O áudio real deve ser silenciado pelo jogo.
    // O callback onPause é responsável por isso.
  }

  function soundOn(): void {
    if (disposed || !audioMutedByGamePix || paused) {
      return;
    }

    audioMutedByGamePix = false;

    console.info('[GamePix] Comando soundOn recebido.');
  }

  // =====================================================
  // PAUSA E RETOMADA
  // =====================================================

  function pauseGame(): void {
    if (disposed || paused) return;

    paused = true;
    isPausedBySdk.value = true;

    soundOff();

    try {
      cfg.onPause?.();
    } catch (error) {
      console.error('[GamePix] Erro ao pausar:', error);
    }
  }

  function resumeGame(): void {
    if (disposed || !paused) return;

    paused = false;
    isPausedBySdk.value = false;

    try {
      cfg.onResume?.();
    } catch (error) {
      console.error('[GamePix] Erro ao retomar:', error);
    }

    soundOn();
  }

  // =====================================================
  // EVENTOS
  // =====================================================

  function registerEvents(): void {
    const api = getSdk();

    if (!api) return;

    // Compatibilidade experimental com o Preview.
    api.soundOn = soundOn;
    api.soundOff = soundOff;

    if (typeof api.events?.on !== 'function') {
      console.warn('[GamePix] API de eventos indisponível.');
      return;
    }

    unsubscribePause = api.events.on('pause', pauseGame);

    unsubscribeResume = api.events.on('resume', resumeGame);

    console.info('[GamePix] Eventos pause/resume registrados.');
  }

  // =====================================================
  // CARREGAMENTO
  // =====================================================

  function reportLoading(progress: number): void {
    if (!Number.isFinite(progress)) return;

    const value = Math.max(0, Math.min(100, Math.round(progress)));

    lastProgressSent = value;

    if (!isManualLifecycle() || disposed) return;

    try {
      getSdk()?.lifecycle?.loading?.(value);
    } catch (error) {
      console.warn('[GamePix] Erro no progresso:', error);
    }
  }

  async function loaded(): Promise<void> {
    if (loadedSent || disposed) return;

    if (loadingPromise) {
      await loadingPromise;
      return;
    }

    const api = getSdk();

    if (!api) {
      console.warn('[GamePix] SDK não disponível.');
      return;
    }

    if (!isManualLifecycle()) {
      loadedSent = true;
      isLoaded.value = true;
      return;
    }

    loadingPromise = (async (): Promise<void> => {
      try {
        if (typeof api.lifecycle?.loaded !== 'function') {
          console.warn('[GamePix] lifecycle.loaded indisponível.');
          return;
        }

        await api.lifecycle.loaded();

        if (disposed) return;

        loadedSent = true;
        isLoaded.value = true;

        console.info('[GamePix] Carregamento concluído.');
      } catch (error) {
        console.error('[GamePix] Erro no carregamento:', error);
      }
    })();

    try {
      await loadingPromise;
    } finally {
      loadingPromise = null;
    }
  }

  // =====================================================
  // INICIALIZAÇÃO
  // =====================================================

  async function init(initialProgress = 100): Promise<boolean> {
    if (disposed) return false;

    if (!initialized) {
      locale.value = resolveLocale();

      const api = getSdk();

      if (!api) {
        console.warn('[GamePix] SDK não encontrado.');
        return false;
      }

      initialized = true;
      isSdkDetected.value = true;

      registerEvents();

      console.info('[GamePix] SDK v3 inicializado.', {
        ads: Boolean(api.ads),
        interstitial: typeof api.ads?.interstitial === 'function',
        reward: typeof api.ads?.reward === 'function',
        lifecycle: Boolean(api.lifecycle),
        events: Boolean(api.events),
        manual: isManualLifecycle(),
      });
    }

    reportLoading(initialProgress);

    await loaded();

    return isLoaded.value;
  }

  // =====================================================
  // GAMEPLAY
  // =====================================================

  function gameplayStart(): void {
    if (disposed || gameplayActive) return;

    gameplayActive = true;

    const sendGameStart = (): void => {
      if (disposed || !gameplayActive || !loadedSent || gameStartSent) {
        return;
      }

      if (!isManualLifecycle()) return;

      const lifecycle = getSdk()?.lifecycle;

      if (typeof lifecycle?.gameStart !== 'function') {
        console.warn('[GamePix] lifecycle.gameStart indisponível.');
        return;
      }

      try {
        const result = lifecycle.gameStart();

        gameStartSent = true;

        console.info('[GamePix] lifecycle.gameStart:', result);
      } catch (error) {
        console.error('[GamePix] Erro em gameStart:', error);
      }
    };

    if (loadedSent) {
      sendGameStart();
    } else {
      void init(lastProgressSent).then(sendGameStart);
    }
  }

  function gameplayStop(): void {
    gameplayActive = false;
  }

  function notifyGameStart(): void {
    gameplayStart();
  }

  // =====================================================
  // PROGRESSO
  // =====================================================

  function updateScore(score: number): void {
    if (!Number.isFinite(score)) return;
    if (score === lastScoreSent) return;

    lastScoreSent = score;
  }

  function updateLevel(levelNumber: number): void {
    if (!Number.isFinite(levelNumber)) return;
    if (levelNumber === lastLevelSent) return;

    lastLevelSent = levelNumber;
  }

  function happyMoment(): void {
    // Mantido para compatibilidade com o jogo.
  }

  function resetProgressTracking(): void {
    lastScoreSent = null;
    lastLevelSent = null;
  }

  function recordRoundComplete(): void {
    completedRounds++;
  }

  // =====================================================
  // COOLDOWN
  // =====================================================

  function syncCooldown(): void {
    const elapsed = Date.now() - lastInterstitialAt;

    const remaining =
      lastInterstitialAt === 0 ? 0 : Math.max(0, cfg.interstitialCooldownMs - elapsed);

    cooldownRemainingMs.value = remaining;

    if (remaining === 0 && cooldownTimer !== null) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
  }

  function startCooldownTicker(): void {
    syncCooldown();

    if (cooldownRemainingMs.value > 0 && cooldownTimer === null) {
      cooldownTimer = setInterval(syncCooldown, 500);
    }
  }

  function canShowInterstitial(force = false): {
    allowed: boolean;
    reason?: string;
  } {
    if (disposed) {
      return {
        allowed: false,
        reason: 'Composable disposed',
      };
    }

    if (adInProgress) {
      return {
        allowed: false,
        reason: 'Ad already in progress',
      };
    }

    if (force) {
      return { allowed: true };
    }

    if (completedRounds < cfg.minRoundsBeforeInterstitial) {
      return {
        allowed: false,
        reason: 'Minimum rounds not reached',
      };
    }

    syncCooldown();

    if (cooldownRemainingMs.value > 0) {
      return {
        allowed: false,
        reason: 'Cooldown active',
      };
    }

    return { allowed: true };
  }

  // =====================================================
  // RESULTADOS E MÉTRICAS
  // =====================================================

  function finalizeResult(result: GamePixAdResult): GamePixAdResult {
    adStatus.value = result.status;
    lastAdResult.value = result;

    metrics.value.lastAdAt = Date.now();

    if (result.status === 'error') {
      metrics.value.adErrors++;
    }

    try {
      cfg.onAdEvent?.(result);
    } catch (error) {
      console.error('[GamePix] Erro no callback do anúncio:', error);
    }

    return result;
  }

  // =====================================================
  // EXECUÇÃO DE ANÚNCIOS
  // =====================================================

  async function executeAd(kind: GamePixAdKind, force = false): Promise<GamePixAdResult> {
    const startedAt = Date.now();

    const failure = (status: GamePixAdStatus, message: string): GamePixAdResult => ({
      kind,
      success: false,
      rewardGranted: false,
      status,
      message,
      durationMs: Date.now() - startedAt,
    });

    if (disposed) {
      return failure('unavailable', 'Composable disposed');
    }

    if (adInProgress) {
      return failure('showing', 'Ad already in progress');
    }

    if (kind === 'interstitial') {
      metrics.value.interstitialAttempts++;

      const gate = canShowInterstitial(force);

      if (!gate.allowed) {
        metrics.value.interstitialSkippedByCooldown++;

        return finalizeResult(failure('cooldown', gate.reason ?? 'Interstitial blocked'));
      }
    } else {
      metrics.value.rewardAttempts++;
    }

    adInProgress = true;

    let diagnosticTimer: ReturnType<typeof setTimeout> | undefined;

    try {
      // Mock opcional apenas no ambiente de desenvolvimento.
      if (import.meta.env.DEV && cfg.devMockAds) {
        isAdPlaying.value = true;
        adStatus.value = 'showing';

        pauseGame();

        try {
          await sleep(cfg.devMockDurationMs);
        } finally {
          resumeGame();
        }

        const granted = kind === 'reward';

        if (granted) {
          metrics.value.rewardGranted++;
        } else {
          lastInterstitialAt = Date.now();

          metrics.value.lastInterstitialAt = lastInterstitialAt;

          metrics.value.interstitialShown++;

          startCooldownTicker();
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

      const ready = await init(lastProgressSent);

      if (!ready || disposed) {
        return finalizeResult(failure('unavailable', 'GamePix SDK not ready'));
      }

      const ads = getSdk()?.ads;

      if (!ads) {
        return finalizeResult(failure('unavailable', 'GamePix ads API unavailable'));
      }

      const adMethod = kind === 'interstitial' ? ads.interstitial : ads.reward;

      if (typeof adMethod !== 'function') {
        return finalizeResult(failure('unavailable', 'GamePix ad method unavailable'));
      }

      isAdPlaying.value = true;
      adStatus.value = 'loading';

      console.info(`[GamePix] Solicitando anúncio ${kind}...`);

      if (cfg.adTimeoutMs > 0) {
        diagnosticTimer = setTimeout(() => {
          console.warn('[GamePix] Anúncio ainda pendente após', cfg.adTimeoutMs, 'ms.');
        }, cfg.adTimeoutMs);
      }

      // O SDK gerencia os eventos pause/resume.
      const result = await adMethod.call(ads);

      console.info(`[GamePix] Resultado ${kind}:`, result);

      if (result?.success === true) {
        if (kind === 'interstitial') {
          lastInterstitialAt = Date.now();

          metrics.value.lastInterstitialAt = lastInterstitialAt;

          metrics.value.interstitialShown++;

          startCooldownTicker();
        } else {
          metrics.value.rewardGranted++;
        }

        return finalizeResult({
          kind,
          success: true,
          rewardGranted: kind === 'reward',
          status: kind === 'reward' ? 'granted' : 'dismissed',
          ...(result.message !== undefined ? { message: result.message } : {}),
          durationMs: Date.now() - startedAt,
        });
      }

      if (kind === 'reward') {
        metrics.value.rewardDismissed++;
      }

      return finalizeResult(failure('dismissed', result?.message ?? 'Ad not shown'));
    } catch (error) {
      return finalizeResult(
        failure('error', error instanceof Error ? error.message : 'Ad execution failed'),
      );
    } finally {
      if (diagnosticTimer) {
        clearTimeout(diagnosticTimer);
      }

      isAdPlaying.value = false;
      adInProgress = false;
    }
  }

  // =====================================================
  // INTERSTITIAL
  // =====================================================

  function showInterstitial(force = false): Promise<GamePixAdResult> {
    return executeAd('interstitial', force);
  }

  // =====================================================
  // REWARDED
  // =====================================================

  function showRewarded(): Promise<GamePixAdResult> {
    return executeAd('reward', true);
  }

  // =====================================================
  // LIMPEZA
  // =====================================================

  function dispose(): void {
    if (disposed) return;

    disposed = true;

    const api = getSdk();

    if (typeof unsubscribePause === 'function') {
      unsubscribePause();
    } else {
      api?.events?.off?.('pause', pauseGame);
    }

    if (typeof unsubscribeResume === 'function') {
      unsubscribeResume();
    } else {
      api?.events?.off?.('resume', resumeGame);
    }

    if (api) {
      if (api.soundOn === soundOn) {
        delete api.soundOn;
      }

      if (api.soundOff === soundOff) {
        delete api.soundOff;
      }
    }

    if (cooldownTimer !== null) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }

    gameplayActive = false;
    initialized = false;
    paused = false;
    audioMutedByGamePix = false;
  }

  if (getCurrentScope()) {
    onScopeDispose(dispose);
  }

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
    loaded,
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
