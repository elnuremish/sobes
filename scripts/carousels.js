const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function bindControls(section, selector, move) {
  const [previous, next] = section.querySelectorAll(".controls button");
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  section.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });

  let start;
  section.addEventListener("pointerdown", (event) => {
    const card = event.target.closest(selector);
    if (!card || !event.isPrimary || event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY, id: event.pointerId, card };
    section.setPointerCapture(event.pointerId);
  });
  section.addEventListener("pointercancel", () => { start = null; });
  section.addEventListener("pointermove", (event) => {
    if (event.pointerId !== start?.id || !mobile.matches) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < Math.max(18, Math.abs(dy) * 1.2)) return;
    start = null;
    move(dx < 0 ? 1 : -1);
  });
  section.addEventListener("pointerup", (event) => {
    if (event.pointerId !== start?.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const slot = Number(start.card.dataset.position);
    start = null;
    if (Math.abs(dx) > Math.max(mobile.matches ? 14 : 35, Math.abs(dy))) move(dx < 0 ? 1 : -1);
    else if (slot && Math.hypot(dx, dy) < 8) move(slot);
  });
}

function setupCarousel(section, onSelect) {
  const cards = [...section.querySelectorAll(".card")];
  const dots = section.querySelector(".pagination");
  const count = cards.length;
  let selected = cards[0];

  for (const card of cards) {
    const dot = document.createElement("button");
    dot.type = "button";
    const label = card.querySelector("span").textContent || card.querySelector("span img").alt;
    dot.setAttribute("aria-label", label);
    dot.onclick = () => move(Number(card.dataset.position));
    dots.append(dot);
  }

  function position(slot) {
    return `translate(calc(${slot} * var(--step)), ${slot ? "var(--drop)" : "0px"})`;
  }

  function move(step) {
    // Desktop shows frontend on the left. Mobile ends with the custom direction.
    const order = mobile.matches || count === 3 ? cards : [cards[0], cards[1], cards[3], cards[2]];
    const index = (order.indexOf(selected) + step + count) % count;
    selected = order[index];
    const animate = step && !reducedMotion.matches;
    const starts = animate ? cards.map((card) => getComputedStyle(card).transform) : [];

    cards.forEach((card, i) => {
      const offset = (order.indexOf(card) - index + count) % count;
      const slot = offset === count - 1 ? -1 : offset;
      const previous = Number(card.dataset.position);
      card.getAnimations().forEach((animation) => animation.cancel());
      card.dataset.position = slot;
      card.style.transform = position(slot);
      card.setAttribute("aria-hidden", String(slot !== 0));
      dots.children[i].setAttribute("aria-current", String(slot === 0));
      if (!animate) return;

      // Wrap outside the visible cards instead of crossing the center.
      const wrap = count === 3 && Math.abs(previous - slot) === 2;
      const from = wrap || previous === 2 ? position(2 * Math.sign(step)) : starts[i];
      const to = slot === 2 ? position(-2 * Math.sign(step)) : position(slot);
      card.animate([{ transform: from, opacity: wrap ? 0 : 1 }, { transform: to, opacity: 1 }], {
        duration: mobile.matches ? 260 : 380,
        easing: "cubic-bezier(.22,.7,.25,1)",
      });
    });
    onSelect?.(selected.dataset.role);
  }

  bindControls(section, ".card", move);
  mobile.addEventListener("change", () => move(0));
  move(0);
  return (key) => {
    const card = cards.find((item) => item.dataset.role === key);
    if (card && card !== selected) move(Number(card.dataset.position));
  };
}

function setupReviews() {
  const section = document.querySelector("#reviews");
  const track = section.querySelector(".review-track");
  let pending = 0;
  let moving = false;

  function updateVisibility() {
    [...track.children].forEach((card, i) => {
      card.setAttribute("aria-hidden", String(i >= (mobile.matches ? 1 : 3)));
    });
  }

  async function move(step) {
    pending += step;
    if (moving) return;
    moving = true;
    while (pending) {
      const direction = Math.sign(pending);
      pending -= direction;
      if (direction < 0) track.prepend(track.lastElementChild);
      if (!reducedMotion.matches) {
        const shift = "translateX(calc(-100% - 0.8rem))";
        const transform = direction > 0 ? ["none", shift] : [shift, "none"];
        await track.animate({ transform }, {
          duration: 420,
          easing: "cubic-bezier(.25,.75,.25,1)",
        }).finished;
      }
      if (direction > 0) track.append(track.firstElementChild);
      updateVisibility();
    }
    moving = false;
  }

  bindControls(section, ".review-track", move);
  mobile.addEventListener("change", updateVisibility);
  updateVisibility();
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
