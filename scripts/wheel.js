// Only ease mouse-wheel notches. Leave touch, trackpad momentum and zoom to the browser.
(() => {
  if (!matchMedia("(any-pointer: fine)").matches) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const embedded = window !== parent;
  const menu = document.querySelector("#menu");
  let scale = 1;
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
    if (reduced.matches || menu?.open || Math.abs(scrollY - position) > 2) return stop();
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
    if (menu?.open || reduced.matches) return;
    if (frame && delta * (target - position) < 0) stop();
    if (!frame) {
      position = target = scrollY;
      previousTime = performance.now();
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    target = Math.max(0, Math.min(max, target + delta));
    if (!frame && target !== position) frame = requestAnimationFrame(tick);
  }

  let sentStep = false;
  function cancel() {
    if (!embedded) return stop();
    if (sentStep) parent.postMessage({ type: "wheel-cancel" }, "*");
    sentStep = false;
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
        menu?.open ||
        reduced.matches ||
        event.ctrlKey ||
        event.shiftKey ||
        event.deltaX ||
        !deltaY ||
        !event.cancelable
      )
        return cancel();

      // Chromium reports pixel deltas in the zoomed frame's local coordinates.
      let delta = deltaY;
      if (deltaMode === 1) delta *= 16;
      else if (deltaMode === 0 && !notch(delta)) {
        delta *= scale;
        if (!notch(delta)) return cancel();
        delta = Math.round(delta);
      }
      event.preventDefault();
      if (embedded) {
        sentStep = true;
        parent.postMessage({ type: "wheel-step", delta, page: deltaMode === 2 }, "*");
      } else move(delta * (deltaMode === 2 ? innerHeight : 1));
    },
    { passive: false },
  );

  for (const name of ["pointerdown", "touchstart", "keydown"])
    window.addEventListener(name, cancel, { passive: true });

  const landing = document.querySelector("#landing");
  window.addEventListener("message", ({ source, data }) => {
    if (embedded && source === parent && data?.type === "sobes-scale") scale = data.scale;
    if (!landing || source !== landing.contentWindow) return;
    if (data?.type === "wheel-cancel") stop();
    if (data?.type === "wheel-step" && Number.isFinite(data.delta))
      move(data.delta * (data.page ? innerHeight : 1));
  });
})();
