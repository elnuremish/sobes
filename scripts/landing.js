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
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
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

function pauseOffscreenMedia() {
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (target.matches("video")) {
        if (isIntersecting) target.play().catch(() => {});
        else target.pause();
      } else {
        target.classList.toggle("offscreen", !isIntersecting);
      }
    }
  });
  document
    .querySelectorAll(".hero-video, .company-marquee, .intro, .stats")
    .forEach((el) => observer.observe(el));
}

function setupMarquee() {
  const track = document.querySelector(".company-marquee-track");
  // Each half of the loop spans the full desktop strip.
  for (let i = 1; i < 4; i++) {
    const copy = track.firstElementChild.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    track.append(copy);
  }
}

function setupScroll() {
  const header = document.querySelector(".masthead");
  const stats = document.querySelector(".stats");
  const cards = [...stats.children];
  let center, travel;
  let active = cards[0];

  function update() {
    const floating = header.classList.contains("is-floating");
    if (floating ? scrollY < 20 : scrollY >= 34) header.classList.toggle("is-floating", !floating);

    const progress = (scrollY - center) / travel + 0.5;
    const index = Math.floor(progress * cards.length);
    const next = cards[Math.max(0, Math.min(index, cards.length - 1))];
    if (next === active) return;
    active.classList.remove("is-active");
    next.classList.add("is-active");
    active = next;
  }

  function measure() {
    const { top, height } = stats.getBoundingClientRect();
    center = top + scrollY + (height - innerHeight) / 2;
    travel = height + (mobile.matches ? 0 : innerHeight * 0.72);
    update();
  }

  new IntersectionObserver(([footer]) => {
    document.documentElement.classList.toggle("footer-visible", footer.isIntersecting);
  }).observe(document.querySelector("footer"));
  new ResizeObserver(measure).observe(stats);
  window.addEventListener("resize", measure);
  window.addEventListener("scroll", update, { passive: true });
  measure();
}

function setupFaq() {
  const questions = document.querySelectorAll("#faq button");
  for (const question of questions) {
    question.onclick = () => {
      const expand = question.getAttribute("aria-expanded") === "false";
      for (const button of questions) {
        button.setAttribute("aria-expanded", String(expand && button === question));
      }
    };
  }
}

const mobile = matchMedia("(max-width: 767px)");
setupMenu();
setupFaq();
setupMarquee();
setupScroll();
pauseOffscreenMedia();
