// Display the same helmet while first-screen assets are actually loading.
// Fast loads do not show an artificial wait; failures never block the page.
(() => {
  const overlay = document.querySelector(".sobes-page-loader");
  if (!overlay) return;
  const imgs = [...document.querySelectorAll(".brand img, .choice > .art")];
  const poster = document.querySelector(".hero-video")?.poster;
  if (poster) {
    const img = new Image();
    img.src = poster;
    imgs.push(img);
  }
  const waits = imgs.filter(img => !img.complete).map(img => new Promise(resolve => {
    img.addEventListener("load", resolve, {once:true});
    img.addEventListener("error", resolve, {once:true});
  }));
  if (document.fonts && document.fonts.status !== "loaded") waits.push(document.fonts.ready);
  if (!waits.length) return;
  let finished = false;
  const timer = setTimeout(() => { if (!finished) overlay.hidden = false; }, 150);
  const close = () => { finished = true; clearTimeout(timer); overlay.hidden = true; };
  Promise.allSettled(waits).then(close);
  setTimeout(close, 6000);
  window.addEventListener("pageshow", close, {once:true});
})();
