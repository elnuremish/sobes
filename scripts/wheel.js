// Only ease mouse-wheel notches. Leave touch, trackpad momentum and zoom to the browser.
(() => {
  if (!matchMedia("(any-pointer: fine)").matches) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const menu = document.querySelector("#menu");
  let frame = 0;
  let target = 0;
  let position = 0;
  let velocity = 0;
  let previousTime = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    velocity = 0;
  }

  // Critically damped motion keeps velocity continuous between consecutive notches.
  function tick(time) {
    if (reduced.matches || menu.open || Math.abs(scrollY - position) > 2) return stop();
    const dt = Math.max(0, Math.min(48, time - previousTime));
    previousTime = time;
    const rate = 0.023;
    const decay = Math.exp(-rate * dt);
    const offset = position - target;
    const slope = velocity + rate * offset;
    position = target + (offset + slope * dt) * decay;
    velocity = (velocity - rate * slope * dt) * decay;
    const done = Math.abs(position - target) < 0.5;
    scrollTo({ top: done ? target : position, behavior: "instant" });
    if (done) stop();
    else frame = requestAnimationFrame(tick);
  }

  function move(delta) {
    if (menu.open || reduced.matches) return;
    if (frame && delta * (target - position) < 0) stop();
    if (!frame) {
      position = target = scrollY;
      previousTime = performance.now();
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    target = Math.max(0, Math.min(max, target + delta));
    if (!frame && target !== position) frame = requestAnimationFrame(tick);
  }

  function notch(value) {
    return [100, 120].some(
      (unit) =>
        Math.abs(value) >= unit - 0.1 &&
        Math.abs(value - Math.round(value / unit) * unit) < 0.1,
    );
  }

  window.addEventListener(
    "wheel",
    (event) => {
      const { deltaMode, deltaY } = event;
      if (
        menu.open ||
        reduced.matches ||
        event.ctrlKey ||
        event.shiftKey ||
        event.deltaX ||
        !deltaY ||
        !event.cancelable
      )
        return stop();

      if (deltaMode === 0 && !notch(deltaY)) return stop();
      event.preventDefault();
      const unit = deltaMode === 2 ? innerHeight : deltaMode === 1 ? 16 : 1;
      move(deltaY * unit);
    },
    { passive: false },
  );

  for (const name of ["pointerdown", "touchstart", "keydown"])
    window.addEventListener(name, stop, { passive: true });
})();
