// Ease discrete wheel notches. Touch, pinch and high-resolution trackpads keep native scrolling.
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const embedded = window !== parent;
  let target = 0;
  let frame = 0;
  let previousTime = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function tick(time) {
    const elapsed = Math.min(64, time - previousTime);
    previousTime = time;
    const distance = target - scrollY;
    if (Math.abs(distance) < 1.5) {
      scrollTo({ top: target, behavior: "instant" });
      stop();
      return;
    }
    const step = Math.max(1, Math.abs(distance) * (1 - Math.exp(-elapsed / 70)));
    scrollTo({ top: scrollY + Math.sign(distance) * step, behavior: "instant" });
    frame = requestAnimationFrame(tick);
  }

  function move(delta) {
    const max = document.documentElement.scrollHeight - innerHeight;
    target = Math.max(0, Math.min(max, (frame ? target : scrollY) + delta));
    if (!frame) {
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function cancel() {
    if (embedded) parent.postMessage({ type: "wheel-cancel" }, "*");
    else stop();
  }

  window.addEventListener(
    "wheel",
    (event) => {
      if (document.querySelector("#menu[open]")) return;
      const stepped =
        event.deltaMode !== 0 ||
        (Math.abs(event.deltaY) >= 80 &&
          Number.isInteger(event.deltaY) &&
          (event.deltaY % 100 === 0 || event.deltaY % 120 === 0));
      if (
        !stepped ||
        reduced.matches ||
        event.ctrlKey ||
        event.shiftKey ||
        event.deltaX ||
        !event.cancelable
      ) {
        cancel();
        return;
      }
      event.preventDefault();
      let delta = event.deltaY;
      if (event.deltaMode === 1) delta *= 16;
      if (embedded)
        parent.postMessage({ type: "wheel-step", delta, page: event.deltaMode === 2 }, "*");
      else move(delta * (event.deltaMode === 2 ? innerHeight : 1));
    },
    { passive: false },
  );

  for (const name of ["pointerdown", "touchstart", "keydown"])
    window.addEventListener(name, cancel, { passive: true });

  const landing = document.querySelector("#landing");
  if (landing)
    window.addEventListener("message", ({ source, data }) => {
      if (source !== landing.contentWindow) return;
      if (data?.type === "wheel-cancel") stop();
      if (data?.type === "wheel-step" && Number.isFinite(data.delta))
        move(data.delta * (data.page ? innerHeight : 1));
    });
})();
