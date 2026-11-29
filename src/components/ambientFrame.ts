// Frame scheduler for purely decorative loops (incense, dust, weather, the patient's breath):
// paused while a dialog (title gate, overlays, modals) covers the desk, re-checked 4× a second.
// shortcut: no fps cap on phones — these loops advance a fixed step per frame, so a cap would slow them; make them time-based first.

/** Like requestAnimationFrame, but returns a cancel function. */
export function ambientFrame(cb: FrameRequestCallback): () => void {
  let raf = 0;
  let timer = 0;
  const run = () => {
    if (document.querySelector('[aria-modal="true"]')) timer = window.setTimeout(run, 250);
    else raf = requestAnimationFrame(cb);
  };
  run();
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
  };
}
