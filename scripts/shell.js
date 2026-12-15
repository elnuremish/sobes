const frame = document.querySelector("#landing");
const masthead = document.querySelector(".masthead");
const header = masthead.querySelector(".masthead-panel");
const layouts = {
  desktop: { width: 1512, height: 6100, footerTop: 5697 },
  mobile: { width: 393, height: 6852, footerTop: 6081 },
};

let pendingAnchor;

function requestSection(anchor) {
  pendingAnchor = anchor;
  frame.contentWindow.postMessage({ type: "sobes-scroll-to", anchor }, "*");
}

let mode;
let contentHeight;
let footerTop;
let scale;
let floatingAt;
let stats;
let activeStat = -1;
let lastWidth;
let lastHeight;

function resizeViewport() {
  // Mobile browser toolbars resize the visible area without changing the layout.
  if (lastWidth !== document.documentElement.clientWidth) fitLanding();
  else {
    lastHeight = innerHeight;
    updateViewport();
  }
}

function fitLanding() {
  const viewport = document.documentElement.clientWidth;
  lastWidth = viewport;
  lastHeight = innerHeight;
  const nextMode = viewport < 768 ? "mobile" : "desktop";
  const layout = layouts[nextMode];

  if (mode !== nextMode) {
    mode = nextMode;
    stats = undefined;
    activeStat = -1;
    contentHeight = layout.height;
    footerTop = layout.footerTop;
    document.documentElement.dataset.layout = mode;
    frame.src = mode + "/index.html?layout=embedded-f055c0b8194c";
  }

  scale = Math.min(viewport, layout.width) / layout.width;
  frame.style.width = layout.width + "px";
  frame.style.height = contentHeight + "px";
  if (Number(frame.style.zoom) !== scale) {
    frame.style.zoom = scale;
    sendScale();
  }
  document.documentElement.style.setProperty("--frame-scale", scale);
  document.documentElement.style.setProperty("--footer-top", footerTop * scale + "px");
  // Measure only when layout changes, not on every scroll event.
  const stickyTop = parseFloat(getComputedStyle(masthead).top);
  floatingAt = Math.max(32, parseFloat(getComputedStyle(document.body).paddingTop) - stickyTop);
  updateViewport();
}

document.querySelector(".brand").addEventListener("click", (event) => {
  event.preventDefault();
  window.scrollTo(0, 0);
});

window.addEventListener("message", (event) => {
  if (event.source !== frame.contentWindow) return;
  const { type, height, footer, top } = event.data || {};
  if (type === "sobes-stats" && Number.isFinite(top) && height > 0) {
    stats = event.data;
    activeStat = -1;
    updateViewport();
    return;
  }
  if (
    type === "sobes-layout-height" &&
    Number.isInteger(height) &&
    height >= 5000 &&
    height <= 12000
  ) {
    contentHeight = height;
    if (Number.isFinite(footer) && footer >= 0 && footer < height) footerTop = footer;
    fitLanding();
  }
  if (type === "sobes-anchor" && Number.isFinite(top) && top >= 0 && top <= contentHeight) {
    pendingAnchor = undefined;
    window.scrollTo(0, Math.max(0, top * scale - (header.offsetHeight + 24)));
  }
});

function sendScale() {
  frame.contentWindow?.postMessage({ type: "sobes-scale", scale }, "*");
}

function updateViewport() {
  const y = window.scrollY;
  const floating = masthead.classList.contains("is-floating");
  if (floating ? y < floatingAt - 12 : y >= floatingAt)
    masthead.classList.toggle("is-floating", !floating);

  // The frame starts at page origin. Only send a message when the active card changes.
  if (!stats) return;
  const center = (y + lastHeight / 2) / scale;
  const travel = stats.height + (mode === "desktop" ? (lastHeight / scale) * 0.72 : 0);
  const progress = (center - stats.top - stats.height / 2) / travel + 0.5;
  const index = Math.max(0, Math.min(stats.count - 1, Math.floor(progress * stats.count)));
  if (index === activeStat) return;
  activeStat = index;
  frame.contentWindow.postMessage({ type: "sobes-stat", index }, "*");
}

frame.addEventListener("load", () => {
  sendScale();
  updateViewport();
  // A menu click can precede the embedded page's message listener.
  if (pendingAnchor) requestSection(pendingAnchor);
});
fitLanding();
window.addEventListener("resize", resizeViewport);
window.addEventListener("scroll", updateViewport, { passive: true });

function setupMenu() {
  const menu = document.querySelector("#menu");
  const trigger = document.querySelector(".menu-icon");
  const panel = menu.querySelector(".menu-panel");

  trigger.addEventListener("click", () => {
    menu.showModal();
    menu.focus({ preventScroll: true });
    trigger.setAttribute("aria-expanded", "true");
    panel.scrollTop = 0;
    panel.getBoundingClientRect();
    menu.classList.add("is-open");
  });

  async function closeMenu(anchor) {
    if (!menu.classList.contains("is-open")) return;
    menu.classList.remove("is-open");
    await Promise.allSettled(panel.getAnimations().map((animation) => animation.finished));
    menu.close();
    trigger.setAttribute("aria-expanded", "false");
    if (anchor) requestSection(anchor);
  }

  menu.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeMenu();
  });
  menu.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link) {
      event.preventDefault();
      closeMenu(link.hash.slice(1));
    } else if (event.target === menu || event.target.closest(".menu-close")) {
      closeMenu();
    }
  });
}
setupMenu();
