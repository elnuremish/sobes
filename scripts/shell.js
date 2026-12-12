const frame = document.querySelector("#landing");
const header = document.querySelector(".masthead-panel");
const layouts = {
  desktop: { width: 1512, height: 6100, footerTop: 5697 },
  mobile: { width: 393, height: 7165, footerTop: 6394 },
};

let mode;
let contentHeight;
let footerTop;
let scale;


const masthead = header.parentElement;

function updateFloatingMenu() {
  const panelTop = parseFloat(getComputedStyle(masthead).top);
  const initialTop = parseFloat(getComputedStyle(document.body).paddingTop);
  masthead.classList.toggle("is-floating", window.scrollY >= initialTop - panelTop);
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
    frame.src = mode + "/index.html?layout=embedded-v2";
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
    window.scrollTo(0, Math.max(0, top * scale - (header.offsetHeight + 24)));
  }
});

function updateViewport() {
  updateFloatingMenu();
  frame.contentWindow?.postMessage({
    type: "sobes-viewport",
    viewportHeight: window.innerHeight / scale,
    center: (window.innerHeight / 2 - frame.getBoundingClientRect().top) / scale,
  }, "*");
}

frame.addEventListener("load", updateViewport);
fitLanding();
window.addEventListener("resize", fitLanding);
window.addEventListener("scroll", updateViewport, { passive: true });
