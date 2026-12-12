const frame = document.querySelector("#landing");
const header = document.querySelector(".masthead-panel");
const layouts = {
  desktop: { width: 1512, height: 6100, footerTop: 5697 },
  mobile: { width: 393, height: 7165, footerTop: 6394 },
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


const masthead = header.parentElement;

let floatingAt = 0;

function measureHeader() {
  const panelTop = parseFloat(getComputedStyle(masthead).top);
  const initialTop = parseFloat(getComputedStyle(document.body).paddingTop);
  floatingAt = initialTop - panelTop;
}

function fitLanding() {
  const viewport = document.documentElement.clientWidth;
  const nextMode = viewport < 768 ? "mobile" : "desktop";
  const layout = layouts[nextMode];

  if (mode !== nextMode) {
    mode = nextMode;
    contentHeight = layout.height;
    footerTop = layout.footerTop;
    document.documentElement.dataset.layout = mode;
    frame.src = mode + "/index.html?layout=embedded-20261213b";
  }

  scale = Math.min(viewport, layout.width) / layout.width;
  frame.style.width = layout.width + "px";
  frame.style.height = contentHeight + "px";
  frame.style.zoom = scale;
  document.documentElement.style.setProperty("--frame-scale", scale);
  document.documentElement.style.setProperty(
    "--footer-top",
    footerTop * scale + "px",
  );
  measureHeader();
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
    if (Number.isFinite(footer) && footer >= 0 && footer < height)
      footerTop = footer;
    fitLanding();
  }
  if (
    type === "sobes-anchor" &&
    Number.isFinite(top) &&
    top >= 0 &&
    top <= contentHeight
  ) {
    pendingAnchor = undefined;
    window.scrollTo(0, Math.max(0, top * scale - (header.offsetHeight + 24)));
  }
});

function updateViewport() {
  masthead.classList.toggle("is-floating", window.scrollY >= floatingAt);
  frame.contentWindow?.postMessage({
    type: "sobes-viewport",
    viewportHeight: window.innerHeight / scale,
    center: (window.innerHeight / 2 - frame.getBoundingClientRect().top) / scale,
  }, "*");
}

frame.addEventListener("load", () => {
  measureHeader();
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
    await Promise.allSettled(panel.getAnimations().map(animation => animation.finished));
    menu.close();
    trigger.setAttribute("aria-expanded", "false");
    if (anchor) requestSection(anchor);
  }

  menu.addEventListener("cancel", event => {
    event.preventDefault();
    closeMenu();
  });
  menu.addEventListener("click", event => {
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
