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

function fitLanding() {
  const viewport = document.documentElement.clientWidth;
  const nextMode = viewport < 768 ? "mobile" : "desktop";
  const layout = layouts[nextMode];

  if (mode !== nextMode) {
    mode = nextMode;
    contentHeight = layout.height;
    footerTop = layout.footerTop;
    document.documentElement.dataset.layout = mode;
    frame.src = mode + "/index.html?layout=embedded-16b9aa1517d8";
  }

  scale = Math.min(viewport, layout.width) / layout.width;
  frame.style.width = layout.width + "px";
  frame.style.height = contentHeight + "px";
  frame.style.zoom = scale;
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

function updateViewport() {
  masthead.classList.toggle("is-floating", window.scrollY >= floatingAt);
  frame.contentWindow?.postMessage(
    {
      type: "sobes-viewport",
      viewportHeight: window.innerHeight / scale,
      center: (window.innerHeight / 2 - frame.getBoundingClientRect().top) / scale,
    },
    "*",
  );
}

frame.addEventListener("load", () => {
  updateViewport();
  // A menu click can precede the embedded page's message listener.
  if (pendingAnchor) requestSection(pendingAnchor);
});
fitLanding();
window.addEventListener("resize", fitLanding);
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
