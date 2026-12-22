// Only gate genuinely visible first-screen assets; never impose a fixed delay.
(() => {
  const overlay = document.querySelector(".sobes-page-loader");
  if (!overlay) return;

  const roleScreen = document.querySelector(".role-selection");
  const video = document.querySelector(".hero-video");

  function ready(img) {
    if (img.decode) return img.decode().catch(() => {});
    if (img.complete) return Promise.resolve();
    return new Promise(resolve => {
      const finish = () => {
        img.removeEventListener("load", finish);
        img.removeEventListener("error", finish);
        resolve();
      };
      img.addEventListener("load", finish);
      img.addEventListener("error", finish);
      if (img.complete) finish();
    });
  }
  const waits = [...document.querySelectorAll(".brand img")].map(ready);
  // Reuse the same decode promise already created by each page.
  if (roleScreen?.previewReady && !roleScreen.hidden) waits.push(roleScreen.previewReady);
  if (video?.posterReady) waits.push(video.posterReady);
  // Geist is preloaded with font-display: swap; never block usable artwork on a font.
  if (!waits.length) return;

  let finished = false;
  const timer = setTimeout(() => {
    if (!finished) overlay.hidden = false;
  }, 150);
  const deadline = setTimeout(close, 6000);
  function close() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    clearTimeout(deadline);
    overlay.hidden = true;
    window.removeEventListener("pageshow", restored);
  }
  function restored(event) {
    if (event.persisted) close();
  }
  window.addEventListener("pageshow", restored);
  Promise.allSettled(waits).then(close);
})();
