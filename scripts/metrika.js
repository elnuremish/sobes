(() => {
  const counter = 115448561;
  const page = window.location;
  // Keep the entire QA/commission demo session out of real visitor statistics.
  const excluded = new URLSearchParams(page.search).has("analytics_off");
  let sessionExcluded = excluded;
  try {
    if (excluded) sessionStorage.setItem("sobes-analytics-off", "1");
    sessionExcluded = sessionExcluded || sessionStorage.getItem("sobes-analytics-off") === "1";
  } catch {}
  if (page.protocol !== "https:" || page.hostname !== "elnuremish.github.io" ||
      !page.pathname.startsWith("/sobes/") || sessionExcluded) return;

  // Asynchronous tag. No Webvisor, click maps or personal data payloads.
  window.ym = window.ym || function () {
    (window.ym.a = window.ym.a || []).push(arguments);
  };
  window.ym.l = Date.now();
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://mc.yandex.ru/metrika/tag.js?id=" + counter;
  document.head.appendChild(script);
  window.ym(counter, "init", {
    ssr: true,
    webvisor: false,
    clickmap: false,
    trackLinks: false,
    trackHash: false,
    accurateTrackBounce: true,
    ecommerce: false
  });

  // Anonymous event names only, never form text, names, Telegram IDs or selected slots.
  window.sobesReachGoal = function (goal) {
    if (goal !== "demo_start" && goal !== "demo_finish") return;
    try { window.ym(counter, "reachGoal", goal); } catch {}
  };

  if (page.pathname.endsWith("/selection.html")) window.sobesReachGoal("demo_start");
})();
