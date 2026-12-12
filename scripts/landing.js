function initializeStats() {
  const section = document.querySelector(".stats");
  const cards = [...section.querySelectorAll("[data-stat]")];
  let active = 0;

  function highlight(center, viewportHeight) {
    const bounds = section.getBoundingClientRect();
    // A horizontal row shares the time it is on screen across all three cards.
    // In the mobile stack each card takes focus as it reaches the middle.
    const horizontal = document.documentElement.dataset.variant === "desktop";
    const travel = horizontal ? bounds.height + viewportHeight * 0.72 : bounds.height;
    const midpoint = bounds.top + window.scrollY + bounds.height / 2;
    const progress = (center - midpoint) / travel + 0.5;
    const next = Math.max(0, Math.min(cards.length - 1, Math.floor(progress * cards.length)));
    if (next === active) return;
    cards[active].classList.remove("is-active");
    cards[next].classList.add("is-active");
    active = next;
  }

  if (parent === window) {
    const update = () => highlight(scrollY + innerHeight / 2, innerHeight);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  } else {
    window.addEventListener("message", ({ source, data }) => {
      if (source === parent && data?.type === "sobes-viewport" && Number.isFinite(data.center))
        highlight(data.center, data.viewportHeight);
    });
  }
}
initializeStats();

function connectEmbeddedLayout() {
  if (window.parent === window) return;

  document.documentElement.classList.add("landing-embedded");
  window.addEventListener("message", (event) => {
    if (
      event.source !== window.parent ||
      event.data?.type !== "sobes-scroll-to"
    )
      return;
    const target = Array.from(document.querySelectorAll("[data-section]")).find(
      (section) => section.dataset.section === event.data.anchor,
    );
    if (!target) return;

    window.parent.postMessage(
      {
        type: "sobes-anchor",
        top: target.getBoundingClientRect().top + window.scrollY,
      },
      "*",
    );
  });
}

function initializeProgressiveBlur() {
  // Composite three blur passes with staggered masks to reproduce the Figma fade.
  const passes = [
    { factor: 0.26, from: 6, to: 29 },
    { factor: 0.47, from: 27, to: 60 },
    { factor: 0.84, from: 55, to: 100 },
  ];

  for (const overlay of document.querySelectorAll(".progressive-blur")) {
    const radius =
      getComputedStyle(overlay).backdropFilter.match(/^blur\(([\d.]+)px\)$/);
    if (!radius) continue;

    const layers = passes.map(({ factor, from, to }) => {
      const layer = overlay.cloneNode(false);
      layer.classList.add("blur-pass");
      layer.setAttribute("aria-hidden", "true");
      layer.style.backgroundColor = "transparent";
      layer.style.backdropFilter = `blur(${Number(radius[1]) * factor}px)`;
      layer.style.maskImage = `linear-gradient(var(--blur-direction, to bottom), transparent ${from}%, black ${to}%)`;
      return layer;
    });

    overlay.before(...layers);
    overlay.style.backdropFilter = "none";
    overlay.style.maskImage = "none";
  }
}

function initializeRoleCarousel() {
  const section = document.querySelector("[data-role-carousel]");
  const slots = ["previous", "current", "next"].map((slot) =>
    section.querySelector(`[data-role-label="${slot}"]`),
  );
  if (slots.some((slot) => !slot)) return;

  const roles = slots.map((slot) => slot.textContent.trim());
  const controls = document.createElement("div");
  controls.className = "role-controls";
  let active = 1;

  function move(step) {
    active = (active + step + roles.length) % roles.length;
    slots.forEach((slot, position) => {
      slot.textContent =
        roles[(active + position - 1 + roles.length) % roles.length];
      slot.classList.add("role-label-flow");
      slot.parentElement.classList.add("role-label-flow");
      slot.parentElement.parentElement.classList.add("role-badge-fit");
    });
  }

  for (const [step, label, icon] of [
    [-1, "Предыдущая специальность", "M15 4l-8 8 8 8"],
    [1, "Следующая специальность", "M9 4l8 8-8 8"],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.innerHTML = `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="${icon}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    button.addEventListener("click", () => move(step));
    controls.append(button);
  }

  slots[1].setAttribute("aria-live", "polite");
  section.append(controls);
}

function initializeFaq() {
  const faq = document.querySelector("[data-landing-section]");
  const footer = document.querySelector("[data-landing-footer]");
  const page = faq.parentElement;
  const originalHeight = page.offsetHeight;
  const footerTop = footer.offsetTop;
  const faqHeight = faq.offsetHeight;
  const controls = [...faq.querySelectorAll("[data-faq-answer]")].map(
    (row, index) => {
      const button = row.firstElementChild;
      const originalHeight = row.offsetHeight;
      const existingAnswer = button.nextElementSibling;
      const answer = existingAnswer || document.createElement("span");
      if (!existingAnswer) {
        answer.className = "faq-extra-answer";
        answer.textContent = row.dataset.faqAnswer;
        answer.hidden = true;
        row.append(answer);
      }
      answer.id = "faq-answer-" + (index + 1);
      button.setAttribute("role", "button");
      button.tabIndex = 0;
      button.setAttribute("aria-controls", answer.id);
      button.setAttribute("aria-expanded", String(Boolean(existingAnswer)));
      button.classList.add("faq-question");
      const control = {
        row,
        button,
        answer,
        originalHeight,
        originalTop: row.offsetTop,
        questionHeight: button.offsetHeight,
      };
      button.addEventListener("click", () => toggle(control));
      button.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggle(control);
      });
      return control;
    },
  );

  function toggle({ button, answer }) {
    const open = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!open));
    button.classList.add("faq-question-toggled");
    answer.hidden = open;

    let offset = 0;
    for (const control of controls) {
      const { row, answer, originalTop, originalHeight, questionHeight } =
        control;
      const height =
        questionHeight + (answer.hidden ? 0 : 6 + answer.offsetHeight);
      row.style.top = originalTop + offset + "px";
      row.style.height = height + "px";
      offset += height - originalHeight;
    }

    faq.style.height = faqHeight + offset + "px";
    footer.style.top = footerTop + offset + "px";
    page.style.height = originalHeight + offset + "px";
    document.querySelector(".landing-stage").style.height = page.style.height;
    window.parent.postMessage(
      {
        type: "sobes-layout-height",
        height: originalHeight + offset,
        footer: footerTop + offset,
      },
      "*",
    );
  }
}

connectEmbeddedLayout();
initializeProgressiveBlur();
initializeRoleCarousel();
initializeFaq();

function initializeMentors() {
  const carousel = document.querySelector(".mentor-carousel");
  const cards = [...carousel.querySelectorAll(".mentor-card")];
  const pagination = carousel.querySelector(".mentor-pagination");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let start;

  function move(direction) {
    current = (current + direction + cards.length) % cards.length;
    cards.forEach((card, index) => {
      const previous = Number(card.dataset.position);
      const offset = (index - current + cards.length) % cards.length;
      const position = offset === cards.length - 1 ? -1 : offset;
      const from = getComputedStyle(card).transform;
      card.getAnimations().forEach(animation => animation.cancel());
      card.dataset.position = position;
      card.setAttribute("aria-hidden", String(position !== 0));
      if (pagination) pagination.children[index].setAttribute("aria-current", String(position === 0));
      if (!direction || reducedMotion.matches) return;

      // The card crossing the loop boundary enters from the outer edge.
      const entering = Math.abs(previous - position) === 2;
      const initial = entering
        ? { transform: 'translate(' + position * 200 + '%, var(--slide-drop))', opacity: 0 }
        : { transform: from };
      card.animate([initial, { transform: getComputedStyle(card).transform, opacity: 1 }],
        { duration: 380, easing: "cubic-bezier(.22,.7,.25,1)" });
    });
  }

  if (pagination) {
    cards.forEach((card, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("aria-label", card.querySelector(".mentor-role").textContent);
      dot.onclick = () => {
        if (index !== current) move(index === (current + 1) % cards.length ? 1 : -1);
      };
      pagination.append(dot);
    });
  } else {
    carousel.querySelector(".previous-slide").onclick = () => move(-1);
    carousel.querySelector(".next-slide").onclick = () => move(1);
  }
  carousel.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });
  carousel.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || !event.target.closest(".mentor-card")) return;
    start = event;
    carousel.setPointerCapture(event.pointerId);
  });
  carousel.addEventListener("pointercancel", () => { start = null; });
  carousel.addEventListener("pointerup", event => {
    if (event.pointerId !== start?.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    const slot = Number(start.target.closest(".mentor-card").dataset.position);
    start = null;
    if (Math.abs(dx) > Math.max(35, Math.abs(dy))) move(dx < 0 ? 1 : -1);
    else if (slot && Math.hypot(dx, dy) < 8) move(slot);
  });
  move(0);
}
initializeMentors();

function initializeReviews() {
  const section = document.querySelector(".testimonials");
  const track = section.querySelector(".review-track");
  const mobile = document.documentElement.dataset.variant === "mobile";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tracks = [track];
  const edge = section.querySelector(".review-edge");
  if (edge) {
    const copy = track.cloneNode(true);
    copy.removeAttribute("aria-live");
    edge.append(copy);
    tracks.push(copy);
  }
  let pending = 0;
  let moving = false;

  function updateVisibility() {
    [...track.children].forEach((card, i) => {
      card.setAttribute("aria-hidden", String(i >= (mobile ? 2 : 3)));
    });
  }

  async function move(step) {
    pending += step;
    if (moving) return;
    moving = true;
    while (pending) {
      const direction = Math.sign(pending);
      pending -= direction;
      // Rotate the offscreen card before moving back, or after moving forward.
      if (direction < 0) tracks.forEach(row => row.prepend(row.lastElementChild));
      if (!reduced.matches) {
        const [first, second] = track.children;
        const shift = mobile
          ? `translateY(${first.offsetTop - second.offsetTop}px)`
          : `translateX(${first.offsetLeft - second.offsetLeft}px)`;
        const transforms = direction > 0 ? ["none", shift] : [shift, "none"];
        const targets = mobile ? [...track.children] : tracks;
        const animations = targets.map(card => card.animate(
          { transform: transforms },
          { duration: 420, easing: "cubic-bezier(.25,.75,.25,1)" }
        ));
        await Promise.allSettled(animations.map(animation => animation.finished));
      }
      if (direction > 0) tracks.forEach(row => row.append(row.firstElementChild));
      updateVisibility();
    }
    moving = false;
  }

  section.querySelectorAll("[data-step]").forEach(button => {
    button.addEventListener("click", () => move(Number(button.dataset.step)));
  });
  section.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });

  let start;
  track.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = event;
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener("pointercancel", () => { start = null; });
  track.addEventListener("pointerup", event => {
    if (event.pointerId !== start?.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(35, Math.abs(dy))) move(dx < 0 ? 1 : -1);
  });
  updateVisibility();
}
initializeReviews();
