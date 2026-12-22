const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function loop(value, count) {
  return ((value % count) + count) % count;
}

function bindCarousel(section, viewport, cardSelector, { render, select, tap }) {
  const [previous, next] = section.querySelectorAll(".controls button");
  let offset = 0;
  let frame = 0;
  let wheelEnd;
  let gesture;

  function stride() {
    const gap = parseFloat(getComputedStyle(viewport).columnGap);
    return viewport.getBoundingClientRect().width + gap;
  }

  function show(value) {
    offset = value;
    render(value);
  }

  function finish(step) {
    select(step);
    show(0);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(wheelEnd);
  }

  function settle(step) {
    stop();
    gesture = undefined;
    if (reducedMotion.matches || Math.abs(step - offset) < 0.001) {
      finish(step);
      return;
    }
    const start = offset;
    const duration = Math.min(380, 150 + 160 * Math.abs(step - start));
    const started = performance.now();

    function animate(now) {
      const elapsed = Math.max(0, Math.min(1, (now - started) / duration));
      const eased = 1 - (1 - elapsed) ** 3;
      show(start + (step - start) * eased);
      if (elapsed < 1) frame = requestAnimationFrame(animate);
      else {
        frame = 0;
        finish(step);
      }
    }

    frame = requestAnimationFrame(animate);
  }

  previous.onclick = () => settle(-1);
  next.onclick = () => settle(1);
  section.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    settle(event.key === "ArrowRight" ? 1 : -1);
  });

  function release(start, threshold, width) {
    if (Math.abs(offset - start) * width < threshold) return Math.round(start);
    return Math.round(start) + Math.sign(offset - start);
  }

  function drag(value) {
    show(Math.max(-1, Math.min(1, value)));
  }

  section.addEventListener("pointerdown", (event) => {
    const card = event.target.closest(cardSelector);
    if (!card || !event.isPrimary || event.button !== 0) return;
    stop();
    gesture = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: offset,
      width: stride(),
      card,
      axis: null,
    };
  });

  section.addEventListener("pointermove", (event) => {
    if (event.pointerId !== gesture?.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      gesture.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (gesture.axis === "x") section.setPointerCapture(event.pointerId);
    }
    if (gesture.axis === "x") {
      drag(gesture.start - dx / gesture.width);
    }
  });

  section.addEventListener("pointerup", (event) => {
    if (event.pointerId !== gesture?.id) return;
    const { card, start, width, axis, x } = gesture;
    const threshold = Math.min(110, width * 0.22);
    if (axis === "x") {
      drag(start - (event.clientX - x) / width);
      const nearest = Math.round(offset);
      settle(Math.abs(start) > 0.02 ? nearest : release(start, threshold, width));
    } else {
      settle((axis === null && tap?.(card)) || Math.round(start));
    }
  });

  function cancelGesture(event) {
    if (event.pointerId === gesture?.id) settle(Math.round(gesture.start));
  }
  section.addEventListener("pointercancel", cancelGesture);
  section.addEventListener("lostpointercapture", (event) => {
    if (event.target === section) cancelGesture(event);
  });
  section.addEventListener("pointerleave", (event) => {
    if (gesture?.axis !== "x") cancelGesture(event);
  });
  section.addEventListener("dragstart", (event) => event.preventDefault());

  section.addEventListener("wheel", (event) => {
    if (mobile.matches || gesture || event.ctrlKey || !event.cancelable) return;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    if (!event.target.closest(cardSelector) && !viewport.contains(event.target)) return;
    event.preventDefault();

    stop();
    const width = stride();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
    drag(offset + event.deltaX * unit / width);
    wheelEnd = setTimeout(() => settle(release(0, 60, width)), 120);
  }, { passive: false });

  mobile.addEventListener("change", () => {
    stop();
    gesture = undefined;
    finish(0);
  });
  finish(0);
  return settle;
}

function setupCarousel(section, onSelect) {
  const viewport = section.querySelector(".cards");
  const cards = [...viewport.querySelectorAll(".card")];
  const count = cards.length;
  const dots = section.querySelector(".pagination");
  let selected = cards[0];
  let order;

  // With three cards, let the same mentor leave and enter at opposite edges.
  const copies = count === 3 ? cards.map((card) => {
    const copy = card.cloneNode(true);
    copy.classList.add("card-copy");
    copy.setAttribute("aria-hidden", "true");
    viewport.append(copy);
    return copy;
  }) : [];

  function place(card, position) {
    card.style.transform = `translate(calc(${position} * var(--step)), calc(${Math.min(1, Math.abs(position))} * var(--drop)))`;
  }

  function render(progress) {
    const current = order.indexOf(selected);
    cards.forEach((card, i) => {
      const position = loop(order.indexOf(card) - current - progress + count / 2, count) - count / 2;
      place(card, position);
      if (copies[i]) place(copies[i], position - Math.sign(position || 1) * count);
    });
  }

  function select(step) {
    // Keep the existing desktop sequence and the custom direction last on phones.
    order = mobile.matches || count === 3 ? cards : [cards[0], cards[1], cards[3], cards[2]];
    selected = order[loop(order.indexOf(selected) + step, count)];
    const current = order.indexOf(selected);
    cards.forEach((card, i) => {
      const offset = loop(order.indexOf(card) - current, count);
      card.dataset.position = offset === count - 1 ? -1 : offset;
      card.setAttribute("aria-hidden", String(card !== selected));
      dots.children[i].setAttribute("aria-current", String(card === selected));
    });
    onSelect?.(selected.dataset.role);
  }

  for (const card of cards) {
    const dot = document.createElement("button");
    dot.type = "button";
    const label = card.querySelector("span");
    dot.setAttribute("aria-label", label.textContent || label.querySelector("img").alt);
    dot.onclick = () => move(Number(card.dataset.position));
    dots.append(dot);
  }

  const move = bindCarousel(section, viewport, ".card:not(.card-copy)", {
    render,
    select,
    tap: (card) => Number(card.dataset.position),
  });
  return (key) => {
    const card = cards.find((item) => item.dataset.role === key);
    if (card && card !== selected) move(Number(card.dataset.position));
  };
}

function setupReviews() {
  const section = document.querySelector("#reviews");
  const track = section.querySelector(".review-track");

  function render(progress) {
    const count = track.children.length;
    [...track.children].forEach((card, index) => {
      // The desktop viewport is narrower than three full slide steps.
      const position = loop(index - progress + 1, count) - 1;
      card.style.transform = `translateX(calc(${position - index} * var(--step)))`;
    });
  }

  function select(step) {
    if (step < 0) track.prepend(track.lastElementChild);
    if (step > 0) track.append(track.firstElementChild);
    [...track.children].forEach((card, index) => {
      card.setAttribute("aria-hidden", String(index >= (mobile.matches ? 1 : 3)));
    });
  }

  bindCarousel(section, track, ".review-track article", { render, select });
}

const selectMentor = setupCarousel(document.querySelector("#mentors"));
const roles = document.querySelector("#roles");
const action = roles.querySelector(".action");
setupCarousel(roles, (key) => {
  const other = key === "other";
  action.textContent = other ? "Другое направление" : "Попробовать бесплатно";
  action.href = other ? "https://t.me/elnuremish" : "#mentors";
  action.target = other ? "_blank" : "_self";
  action.onclick = other ? null : () => selectMentor(key);
});
setupReviews();
