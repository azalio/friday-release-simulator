const STORAGE_KEY = "friday-release-sound-enabled";

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    ctx = new AudioContext();
  }
  if (ctx.state === "suspended") {
    ctx.resume();
  }
  return ctx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(enabled));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("sound-toggle"));
    }
  } catch {}
}

export function toggleSound(): boolean {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  if (next) getCtx();
  return next;
}

export function playTick(): void {
  if (!isSoundEnabled()) return;
  const c = getCtx();
  if (!c) return;

  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.15, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.06);
  osc.connect(gain).connect(c.destination);
  osc.start(c.currentTime);
  osc.stop(c.currentTime + 0.06);
}

export function playWarning(): void {
  if (!isSoundEnabled()) return;
  const c = getCtx();
  if (!c) return;

  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(220, c.currentTime);
  osc.frequency.linearRampToValueAtTime(330, c.currentTime + 0.15);
  osc.frequency.linearRampToValueAtTime(220, c.currentTime + 0.3);
  osc.frequency.linearRampToValueAtTime(330, c.currentTime + 0.45);
  gain.gain.setValueAtTime(0.12, c.currentTime);
  gain.gain.setValueAtTime(0.12, c.currentTime + 0.4);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.55);
  osc.connect(gain).connect(c.destination);
  osc.start(c.currentTime);
  osc.stop(c.currentTime + 0.55);
}

export function playLose(): void {
  if (!isSoundEnabled()) return;
  const c = getCtx();
  if (!c) return;

  const freqs = [220, 261.63, 311.13];
  freqs.forEach((freq, i) => {
    const osc = c!.createOscillator();
    const gain = c!.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    const start = c!.currentTime + i * 0.2;
    gain.gain.setValueAtTime(0.1, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 1.2);
    osc.connect(gain).connect(c!.destination);
    osc.start(start);
    osc.stop(start + 1.2);
  });
}

export function playVictory(): void {
  if (!isSoundEnabled()) return;
  const c = getCtx();
  if (!c) return;

  const freqs = [523.25, 659.25, 783.99, 1046.5];
  freqs.forEach((freq, i) => {
    const osc = c!.createOscillator();
    const gain = c!.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = c!.currentTime + i * 0.12;
    gain.gain.setValueAtTime(0.13, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    osc.connect(gain).connect(c!.destination);
    osc.start(start);
    osc.stop(start + 0.5);
  });
}

export function doVibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

export function playTimeout(): void {
  if (!isSoundEnabled()) return;
  const c = getCtx();
  if (!c) return;

  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(150, c.currentTime);
  osc.frequency.linearRampToValueAtTime(80, c.currentTime + 0.4);
  gain.gain.setValueAtTime(0.2, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5);
  osc.connect(gain).connect(c.destination);
  osc.start(c.currentTime);
  osc.stop(c.currentTime + 0.5);

  doVibrate([50, 30, 50, 30, 50]);
}
