import { ref } from 'vue';

const MUTE_STORAGE_KEY = 'checkers_master_pro_muted_v1';

type SoundEffect = 'select' | 'move' | 'capture' | 'multiJump' | 'king' | 'win' | 'invalid';

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function useCheckersAudio() {
  const isMuted = ref<boolean>(readMuted());
  let audioCtx: AudioContext | null = null;

  function ensureContext(): AudioContext | null {
    if (isMuted.value || typeof window === 'undefined') return null;

    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioContextCtor) return null;

    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        // Ignora bloqueio antes de gesto do usuário
      });
    }

    return audioCtx;
  }

  function playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delaySec = 0,
    endFreq?: number,
  ): void {
    const ctx = ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  }

  function playEffect(effect: SoundEffect): void {
    if (isMuted.value) return;

    switch (effect) {
      case 'select':
        playTone(520, 0.06, 'triangle', 0.05);
        break;
      case 'move':
        playTone(280, 0.09, 'sine', 0.08, 0, 190);
        break;
      case 'capture':
        playTone(220, 0.08, 'square', 0.06, 0, 110);
        playTone(640, 0.09, 'triangle', 0.06, 0.04, 880);
        break;
      case 'multiJump':
        playTone(240, 0.07, 'square', 0.055, 0, 120);
        playTone(720, 0.08, 'triangle', 0.065, 0.04, 960);
        playTone(1046.5, 0.12, 'triangle', 0.07, 0.11);
        break;
      case 'king':
        playTone(523.25, 0.11, 'triangle', 0.08, 0);
        playTone(659.25, 0.11, 'triangle', 0.08, 0.08);
        playTone(783.99, 0.18, 'triangle', 0.09, 0.16);
        break;
      case 'win':
        playTone(523.25, 0.13, 'triangle', 0.09, 0);
        playTone(659.25, 0.13, 'triangle', 0.09, 0.11);
        playTone(783.99, 0.13, 'triangle', 0.09, 0.22);
        playTone(1046.5, 0.36, 'triangle', 0.11, 0.34);
        playTone(659.25, 0.34, 'sine', 0.05, 0.34);
        playTone(783.99, 0.34, 'sine', 0.05, 0.34);
        break;
      case 'invalid':
        playTone(170, 0.11, 'sawtooth', 0.04, 0, 130);
        break;
    }
  }

  function toggleMute(): void {
    isMuted.value = !isMuted.value;
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, isMuted.value ? '1' : '0');
    } catch {
      // Ignora erros de storage
    }

    if (!isMuted.value) {
      ensureContext();
      playTone(600, 0.05, 'triangle', 0.04);
    }
  }

  return {
    isMuted,
    playEffect,
    toggleMute,
  };
}
