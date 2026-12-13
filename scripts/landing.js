const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function initializeCompanyMarquee() {
  const track = document.querySelector(".company-marquee-track");
  const group = track.firstElementChild;
  // Two identical halves, each wide enough to fill the desktop strip.
  for (let i = 1; i < 4; i++) {
    const copy = group.cloneNode(true);
    copy.classList.add("company-marquee-repeat");
    copy.setAttribute("aria-hidden", "true");
    track.append(copy);
  }
}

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

function connectEmbeddedLayout() {
  if (window.parent === window) return;

  document.documentElement.classList.add("landing-embedded");
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.data?.type !== "sobes-scroll-to") return;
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
    const radius = getComputedStyle(overlay).backdropFilter.match(/^blur\(([\d.]+)px\)$/);
    if (!radius) continue;

    const layers = passes.map(({ factor, from, to }) => {
      const layer = overlay.cloneNode(false);
      layer.classList.add("blur-pass");
      layer.removeAttribute("data-figma-id");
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

function createPagination(container, labels, getCurrent, move) {
  labels.forEach((label, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", label);
    dot.onclick = () => {
      const delta = index - getCurrent();
      if (!delta) return;
      const wrapped = delta - Math.sign(delta) * labels.length;
      move(Math.abs(wrapped) < Math.abs(delta) ? wrapped : delta);
    };
    container.append(dot);
  });
}

function bindCarouselInput(carousel, selector, move) {
  let start;
  carousel.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });
  carousel.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || !event.target.closest(selector)) return;
    start = event;
    carousel.setPointerCapture(event.pointerId);
  });
  carousel.addEventListener("pointercancel", () => {
    start = null;
  });
  carousel.addEventListener("pointerup", (event) => {
    if (event.pointerId !== start?.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    const slot = Number(start.target.closest(selector).dataset.position);
    start = null;
    if (Math.abs(dx) > Math.max(35, Math.abs(dy))) move(dx < 0 ? 1 : -1);
    else if (slot && Math.hypot(dx, dy) < 8) move(slot);
  });
}

function initializeRoleCarousel() {
  const section = document.querySelector("[data-role-carousel]");
  const track = section.querySelector(".role-cards");
  const action = section.querySelector(".role-action");
  const dots = section.querySelector(".role-pagination");
  const otherRole = ["other", "Другое направление"];
  const frontend = ["frontend", "Frontend-разработчик"];
  const roles = [
    ["design", "Продуктовый дизайнер"],
    ["backend", "Backend-разработчик"],
    ...(dots ? [frontend, otherRole] : [otherRole, frontend]),
  ];
  let current = 0;
  const cards = roles.map(([key, label]) => {
    const card = document.createElement("div");
    card.className = "role-card";
    card.dataset.role = key;
    card.innerHTML = `
      <img class="role-flag" src="../media/roles/${key}.webp" alt="" draggable="false" decoding="async">
      <div class="role-fade progressive-blur"></div>
      ${
        key === "other"
          ? '<span class="role-badge role-plus"><img src="../media/roles/imgVector.svg" alt="Другое направление" draggable="false"></span>'
          : '<span class="role-badge">' + label + "</span>"
      }`;
    track.append(card);
    return card;
  });

  if (dots)
    createPagination(
      dots,
      roles.map(([, label]) => label),
      () => current,
      move,
    );

  function position(x) {
    return `translate(calc(${x} * var(--step)), ${x ? "var(--drop)" : "0px"})`;
  }

  function move(step) {
    current = (current + step + cards.length) % cards.length;
    cards.forEach((card, i) => {
      const offset = (i - current + cards.length) % cards.length;
      const slot = offset === cards.length - 1 ? -1 : offset;
      const previous = Number(card.dataset.position);
      const from = getComputedStyle(card).transform;
      card.getAnimations().forEach((animation) => animation.cancel());
      card.dataset.position = slot;
      card.style.transform = position(slot);
      card.setAttribute("aria-hidden", String(slot !== 0));
      dots?.children[i].setAttribute("aria-current", String(slot === 0));
      if (!step || reducedMotion.matches) return;
      // The fourth card stays outside the frame on the side it enters from.
      const start = previous === 2 ? position(2 * Math.sign(step)) : from;
      const end = slot === 2 ? position(-2 * Math.sign(step)) : position(slot);
      card.animate([{ transform: start }, { transform: end }], {
        duration: 380,
        easing: "cubic-bezier(.22,.7,.25,1)",
      });
    });
    const [key, label] = roles[current];
    const other = key === "other";
    action.textContent = other ? label : "Попробовать бесплатно";
    action.href = other ? "https://t.me/elnuremish" : "#mentors";
    action.target = other ? "_blank" : "_self";
    action.rel = "noopener noreferrer";
    action.setAttribute("aria-label", other ? label : action.textContent + " — " + label);
  }

  action.addEventListener("click", (event) => {
    const [key] = roles[current];
    if (key === "other") return;
    event.preventDefault();
    const mentors = document.querySelector(".mentor-carousel");
    const target = mentors.querySelector('[data-mentor="' + key + '"]');
    const step = Number(target.dataset.position);
    if (step) mentors.dispatchEvent(new CustomEvent("select-mentor", { detail: step }));
    if (window.parent === window) mentors.scrollIntoView();
    else
      window.parent.postMessage(
        {
          type: "sobes-anchor",
          top: mentors.getBoundingClientRect().top + scrollY,
        },
        "*",
      );
  });
  section.querySelectorAll(".role-controls button").forEach((button, index) => {
    button.onclick = () => move(index ? 1 : -1);
  });
  bindCarouselInput(section, ".role-card", move);
  move(0);
}

function initializeFaq() {
  const faq = document.querySelector("[data-landing-section]");
  const footer = document.querySelector("[data-landing-footer]");
  const page = faq.parentElement;
  const originalHeight = page.offsetHeight;
  const footerTop = footer.offsetTop;
  const faqHeight = faq.offsetHeight;
  const controls = [...faq.querySelectorAll("[data-faq-answer]")].map((row, index) => {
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
      height: originalHeight,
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
  });

  function toggle(control) {
    const { button, answer, questionHeight } = control;
    const opening = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(opening));
    answer.hidden = false;
    cancelAnimationFrame(control.animation);

    const from = control.height;
    const to = questionHeight + (opening ? 6 + answer.offsetHeight : 0);
    const start = performance.now();
    const duration = reducedMotion.matches ? 0 : 340;

    function animate(now) {
      const t = duration ? Math.min(1, Math.max(0, now - start) / duration) : 1;
      const progress = t * t * (3 - 2 * t);
      control.height = from + (to - from) * progress;
      answer.style.opacity = Math.min(1, (control.height - questionHeight) / 32);
      layoutFaq();
      if (t < 1) control.animation = requestAnimationFrame(animate);
      else answer.hidden = !opening;
    }
    animate(start);
  }

  function layoutFaq() {
    let offset = 0;
    for (const { row, height, originalTop, originalHeight } of controls) {
      row.style.top = originalTop + offset + "px";
      row.style.height = height + "px";
      offset += height - originalHeight;
    }
    offset = Math.round(offset);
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

function initializeMentors() {
  const carousel = document.querySelector(".mentor-carousel");
  const cards = [...carousel.querySelectorAll(".mentor-card")];
  for (const card of cards) {
    const photo = card.querySelector(".mentor-photo");
    card.querySelector(".mentor-bottom-blur").append(photo.cloneNode());
  }
  const pagination = carousel.querySelector(".mentor-pagination");
  let current = 0;
  function move(direction) {
    current = (current + direction + cards.length) % cards.length;
    cards.forEach((card, index) => {
      const previous = Number(card.dataset.position);
      const offset = (index - current + cards.length) % cards.length;
      const position = offset === cards.length - 1 ? -1 : offset;
      const from = getComputedStyle(card).transform;
      card.getAnimations().forEach((animation) => animation.cancel());
      card.dataset.position = position;
      card.setAttribute("aria-hidden", String(position !== 0));
      if (pagination)
        pagination.children[index].setAttribute("aria-current", String(position === 0));
      if (!direction || reducedMotion.matches) return;

      // The card crossing the loop boundary enters from the outer edge.
      const entering = Math.abs(previous - position) === 2;
      const initial = entering
        ? { transform: "translate(" + position * 200 + "%, var(--slide-drop))", opacity: 0 }
        : { transform: from };
      card.animate([initial, { transform: getComputedStyle(card).transform, opacity: 1 }], {
        duration: 380,
        easing: "cubic-bezier(.22,.7,.25,1)",
      });
    });
  }

  if (pagination) {
    const labels = cards.map((card) => card.querySelector(".mentor-role").textContent);
    createPagination(pagination, labels, () => current, move);
  } else {
    carousel.querySelector(".previous-slide").onclick = () => move(-1);
    carousel.querySelector(".next-slide").onclick = () => move(1);
  }
  carousel.addEventListener("select-mentor", (event) => move(event.detail));
  bindCarouselInput(carousel, ".mentor-card", move);
  move(0);
}

function initializeReviews() {
  const section = document.querySelector(".testimonials");
  const track = section.querySelector(".review-track");
  const mobile = document.documentElement.dataset.variant === "mobile";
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
      if (direction < 0) tracks.forEach((row) => row.prepend(row.lastElementChild));
      if (!reducedMotion.matches) {
        const [first, second] = track.children;
        const shift = mobile
          ? `translateY(${first.offsetTop - second.offsetTop}px)`
          : `translateX(${first.offsetLeft - second.offsetLeft}px)`;
        const transforms = direction > 0 ? ["none", shift] : [shift, "none"];
        const targets = mobile ? [...track.children] : tracks;
        const animations = targets.map((card) =>
          card.animate(
            { transform: transforms },
            { duration: 420, easing: "cubic-bezier(.25,.75,.25,1)" },
          ),
        );
        await Promise.allSettled(animations.map((animation) => animation.finished));
      }
      if (direction > 0) tracks.forEach((row) => row.append(row.firstElementChild));
      updateVisibility();
    }
    moving = false;
  }

  section.querySelectorAll("[data-step]").forEach((button) => {
    button.addEventListener("click", () => move(Number(button.dataset.step)));
  });
  section.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });

  let start;
  track.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    start = event;
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener("pointercancel", () => {
    start = null;
  });
  track.addEventListener("pointerup", (event) => {
    if (event.pointerId !== start?.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(35, Math.abs(dy))) move(dx < 0 ? 1 : -1);
  });
  updateVisibility();
}

// The carousel creates its blur overlays before they are initialized.
connectEmbeddedLayout();
initializeStats();
initializeCompanyMarquee();
initializeMentors();
initializeRoleCarousel();
initializeReviews();
initializeProgressiveBlur();
initializeFaq();
