// Frame loop for purely decorative animation (incense, dust, weather, the patient's breath):
// paused while a dialog (title gate, overlays, modals) covers the desk, re-checked 4× a second,
// and capped at 30 fps on touch screens to save the phone's battery.

const FRAME_60 = 1000 / 60;
const MIN_GAP = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 1000 / 30 - 3 : 0;

/** k = how many 60 fps frames elapsed since the last step (1 on desktop, ~2 on phones, max 4). */
export function stepScale(gapMs: number): number {
  return Math.min(Math.max(gapMs / FRAME_60, 0.5), 4);
}

/** Runs `step(k)` once per frame; multiply every per-frame increment by k so speed is the same at any fps. */
export function ambientLoop(step: (k: number) => void): () => void {
  let raf = 0;
  let timer = 0;
  let last = 0;
  const tick = (now: number) => {
    if (last && now - last < MIN_GAP) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const k = last ? stepScale(now - last) : 1;
    last = now;
    step(k);
    schedule();
  };
  const schedule = () => {
    if (document.querySelector('[aria-modal="true"]')) {
      last = 0;
      timer = window.setTimeout(schedule, 250);
    } else raf = requestAnimationFrame(tick);
  };
  schedule();
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
  };
}
