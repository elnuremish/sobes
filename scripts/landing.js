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

function setupLazyMedia() {
  const targets = document.querySelectorAll("#roles, #mentors, #reviews, #pricing .plan");
  const hydrated = new WeakSet();
  const onActivate = event => hydrate(event.currentTarget);
  function hydrate(target) {
    if (hydrated.has(target)) return;
    hydrated.add(target);
    observer.unobserve(target);
    target.removeEventListener("focusin", onActivate);
    target.removeEventListener("pointerdown", onActivate);
    for (const source of target.querySelectorAll("source[data-srcset]")) {
      source.srcset = source.dataset.srcset;
      source.removeAttribute("data-srcset");
    }
    for (const image of target.querySelectorAll("img[data-src]")) {
      image.loading = "eager";
      if (image.dataset.srcset) {
        image.srcset = image.dataset.srcset;
        image.removeAttribute("data-srcset");
      }
      image.src = image.dataset.src;
      image.removeAttribute("data-src");
    }
  }
  const observer = new IntersectionObserver((entries) => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      hydrate(target);
    }
  }, {rootMargin: mobile.matches ? "300px 0px" : "480px 0px"});
  for (const target of targets) {
    observer.observe(target);
    // Keyboard or rapid anchor navigation may activate an element before intersection.
    target.addEventListener("focusin", onActivate, {once:true});
    target.addEventListener("pointerdown", onActivate, {once:true,passive:true});
  }
}

function pauseOffscreenMedia() {
  const video = document.querySelector(".hero-video");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let posterReady = false;
  let requested = false;
  function updateVideo() {
    if (!visible || document.hidden || motion.matches) {
      if (!video.paused) video.pause();
      return;
    }
    if (!posterReady) return;
    if (!requested) {
      requested = true;
      video.src = video.dataset.src;
    }
    if (video.paused) video.play().catch(() => {});
  }
  // The hero poster is the first visual, not a blocking multi-MB video.
  const poster = new Image();
  poster.src = video.poster;
  poster.decode().catch(() => {}).then(() => {
    video.classList.add("poster-ready");
    requestAnimationFrame(() => {
      posterReady = true;
      updateVideo();
    });
  });
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (target === video) {
        visible = isIntersecting;
        updateVideo();
      } else {
        target.classList.toggle("offscreen", !isIntersecting);
      }
    }
  });
  document.querySelectorAll(".hero-video, .company-marquee, .intro, .stats")
    .forEach((el) => observer.observe(el));
  motion.addEventListener("change", updateVideo);
  function updateVisibility() {
    document.documentElement.classList.toggle("page-hidden", document.hidden);
    updateVideo();
  }
  document.addEventListener("visibilitychange", updateVisibility);
  updateVisibility();
}

function setupMarquee() {
  const track = document.querySelector(".company-marquee-track");
  const original = track.firstElementChild;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function rebuild() {
    const groups = motion.matches ? 1 : mobile.matches ? 2 : 4;
    while (track.children.length > groups) track.lastElementChild.remove();
    while (track.children.length < groups) {
      const copy = original.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      track.append(copy);
    }
  }
  mobile.addEventListener("change", rebuild);
  motion.addEventListener("change", rebuild);
  rebuild();
}

function setupScroll() {
  const header = document.querySelector(".masthead");
  const stats = document.querySelector(".stats");
  const cards = [...stats.children];
  let center, travel, frame = 0;
  let active = cards[0];
  let floating = header.classList.contains("is-floating");

  function update() {
    frame = 0;
    const y = scrollY;
    const nextFloating = floating ? y >= 20 : y >= 34;
    if (nextFloating !== floating) {
      floating = nextFloating;
      header.classList.toggle("is-floating", floating);
    }
    const progress = (y - center) / travel + 0.5;
    const next = cards[Math.max(0, Math.min(Math.floor(progress * cards.length), cards.length - 1))];
    if (next === active) return;
    active.classList.remove("is-active");
    next.classList.add("is-active");
    active = next;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function measure() {
    const { top, height } = stats.getBoundingClientRect();
    center = top + scrollY + (height - innerHeight) / 2;
    travel = height + (mobile.matches ? 0 : innerHeight * 0.72);
    schedule();
  }

  new ResizeObserver(measure).observe(stats);
  window.addEventListener("resize", measure, { passive: true });
  window.addEventListener("scroll", schedule, { passive: true });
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
setupLazyMedia();

// Carousel interaction and rendering
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function loop(value, count) {
  return ((value % count) + count) % count;
}

function translate(element, x, y = 0) {
  element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
}

// Let the phone scroll and snap on its compositor, even when JS is busy.
function touchStrip(viewport, onChange) {
  const slides = [...viewport.children].filter(el => !el.classList.contains("card-copy"));
  const count = slides.length;
  let index = Math.max(0, slides.findIndex(el => el.dataset.position === "0"));
  let touching = false;
  let timer = 0, lastScroll = 0;

  function edge(slide) {
    const copy = slide.cloneNode(true);
    copy.removeAttribute("data-position");
    copy.setAttribute("aria-hidden", "true");
    copy.classList.add("edge");
    return copy;
  }

  const before = edge(slides[count - 1]);
  const after = edge(slides[0]);
  viewport.prepend(before);
  viewport.append(after);
  viewport.classList.add("touch-strip");
  const width = () => (after.offsetLeft - before.offsetLeft) / (count + 1);
  let step = width();

  function go(slot, smooth = false) {
    viewport.scrollTo({
      left: (slot + 1) * step,
      behavior: smooth && !reducedMotion.matches ? "smooth" : "instant",
    });
  }

  function update() {
    const position = viewport.scrollLeft / step;
    const slot = Math.round(position) - 1;
    const next = loop(slot, count);
    if (next !== index) {
      onChange(next - index, next);
      index = next;
    }
    return position;
  }

  // Switch from an edge copy to its original only after scrolling has stopped.
  function rest() {
    clearTimeout(timer);
    timer = 0;
    if (touching) return;
    const position = update();
    if (Math.abs(position - Math.round(position)) * step < 2 &&
        (position < 0.5 || position > count + 0.5)) go(index);
  }

  function checkRest() {
    const remaining = 180 - (performance.now() - lastScroll);
    if (remaining > 0) timer = setTimeout(checkRest, remaining);
    else rest();
  }

  function schedule() {
    lastScroll = performance.now();
    if (!timer) timer = setTimeout(checkRest, 180);
  }

  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  viewport.addEventListener("scroll", () => { update(); schedule(); }, options);
  viewport.addEventListener("scrollend", rest, options);
  viewport.addEventListener("touchstart", () => { touching = true; }, options);
  function release() { touching = false; schedule(); }
  viewport.addEventListener("touchend", release, options);
  viewport.addEventListener("touchcancel", release, options);
  go(index);

  return {
    move(delta) {
      const slot = index + delta;
      go(slot < -1 || slot > count ? loop(slot, count) : slot, true);
    },
    resize() {
      const size = width();
      if (step === size) return;
      step = size;
      go(index);
    },
    destroy() {
      events.abort();
      clearTimeout(timer);
      viewport.classList.remove("touch-strip");
      before.remove();
      after.remove();
      viewport.scrollLeft = 0;
      return index;
    },
  };
}

function bindCarousel(section, viewport, { render, select, tap, touchSelect = select }) {
  let strip;
  // All positions are in slides relative to the last completed selection.
  let stride, drop;
  let position = 0;
  let target = 0;
  let velocity = 0;
  let frame = 0;
  let pointer, wheel;

  function paint(value) {
    position = value;
    render(position, stride, drop);
  }

  function measure() {
    if (strip) return strip.resize();
    const style = getComputedStyle(viewport);
    stride = viewport.getBoundingClientRect().width + parseFloat(style.columnGap);
    drop = parseFloat(style.rowGap) || 0;
    paint(position);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(wheel?.timer);
    wheel = pointer = undefined;
    velocity = 0;
  }

  function finish(step) {
    stop();
    target = 0;
    if (step) select(step);
    paint(0);
  }

  // Coalesce input without adding easing or lag under the finger.
  function follow(value) {
    target = value;
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint(target);
      });
    }
  }

  function settle(step, speed = 0) {
    stop();
    target = step;
    const distance = target - position;
    if (reducedMotion.matches || Math.abs(distance) * stride < 0.3) {
      finish(step);
      return;
    }

    // Critically damped motion. Limit the incoming speed to prevent overshoot.
    const rate = 0.026;
    velocity = Math.sign(distance) * Math.max(0,
      Math.min(speed * Math.sign(distance), rate * Math.abs(distance)));
    let last = performance.now();

    function animate(now) {
      const dt = Math.max(0, Math.min(40, now - last));
      last = now;
      const decay = Math.exp(-rate * dt);
      const error = position - target;
      const slope = velocity + rate * error;
      const remaining = (error + slope * dt) * decay;
      velocity = (velocity - rate * slope * dt) * decay;
      if (Math.abs(remaining) * stride < 0.25) {
        finish(target);
        return;
      }
      paint(target + remaining);
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }

  function advance(direction) {
    if (strip) return strip.move(direction);
    const base = pointer || wheel ? Math.round(position) : target;
    settle(base + direction, velocity);
  }

  const [previous, next] = section.querySelectorAll(".controls button");
  previous.onclick = () => advance(-1);
  next.onclick = () => advance(1);
  section.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    advance(event.key === "ArrowRight" ? 1 : -1);
  });

  function destination(start, end, threshold) {
    const origin = Math.round(start);
    const delta = end - origin;
    if (Math.abs(delta) < threshold) return origin;
    if (Math.abs(delta) < 0.5 && delta * (end - start) > 0) {
      return origin + Math.sign(delta);
    }
    return Math.round(end);
  }

  section.addEventListener("pointerdown", (event) => {
    if (strip || !event.isPrimary || event.button !== 0 || !viewport.contains(event.target)) return;
    stop();
    target = position;
    pointer = {
      id: event.pointerId,
      card: event.target.closest(".card"),
      start: position,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      dragging: false,
    };
    section.setPointerCapture(event.pointerId);
  });

  function trackPointer(event) {
    const next = pointer.start + (pointer.x - event.clientX) / stride;
    const dt = event.timeStamp - pointer.time;
    if (dt > 0) {
      const speed = (next - target) / dt;
      velocity += (speed - velocity) * (1 - Math.exp(-dt / 35));
      pointer.time = event.timeStamp;
    }
    follow(next);
  }

  section.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointer?.id) return;
    if (!pointer.dragging) {
      const dx = Math.abs(event.clientX - pointer.x);
      const dy = Math.abs(event.clientY - pointer.y);
      if (Math.max(dx, dy) < 4) return;
      if (dy > dx) return settle(Math.round(position));
      pointer.dragging = true;
    }
    trackPointer(event);
  });

  section.addEventListener("pointerup", (event) => {
    if (event.pointerId !== pointer?.id) return;
    if (!pointer.dragging) {
      const slot = pointer.card && tap?.(pointer.card, position);
      return settle(slot ?? Math.round(position));
    }
    // A held card should settle by position alone, even after a fast reversal.
    const paused = event.timeStamp - pointer.time > 55;
    trackPointer(event);
    const speed = paused ? 0 : velocity;
    const projection = Math.max(-0.09, Math.min(0.09, speed * 55));
    const threshold = Math.min(0.22, 110 / stride);
    const step = destination(pointer.start, target + projection, threshold);
    paint(target);
    settle(step, speed);
  });

  function cancelGesture(event) {
    if (event.pointerId === pointer?.id) settle(Math.round(position));
  }
  section.addEventListener("pointercancel", cancelGesture);
  section.addEventListener("lostpointercapture", (event) => {
    if (event.target === section) cancelGesture(event);
  });
  section.addEventListener("dragstart", (event) => event.preventDefault());

  function onWheel(event) {
    if (mobile.matches || pointer || event.ctrlKey) return;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    if (!wheel && (!event.cancelable || !viewport.contains(event.target))) return;
    if (event.cancelable) event.preventDefault();

    if (!wheel) {
      stop();
      target = position;
      wheel = { start: position };
    }
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stride : 1;
    follow(target + event.deltaX * unit / stride);
    clearTimeout(wheel.timer);
    wheel.timer = setTimeout(() => {
      settle(destination(wheel.start, target, 60 / stride));
    }, 85);
  }

  let wheelAttached = false;
  function syncWheel() {
    const needed = !mobile.matches;
    if (needed === wheelAttached) return;
    wheelAttached = needed;
    if (needed) section.addEventListener("wheel", onWheel, {passive:false});
    else section.removeEventListener("wheel", onWheel);
  }

  function reset() {
    syncWheel();
    stop();
    position = target = 0;
    const last = strip?.destroy();
    strip = null;
    select(tap ? 0 : last ?? 0);
    if (mobile.matches && (navigator.maxTouchPoints > 0 || matchMedia("(any-pointer: coarse)").matches)) {
      strip = touchStrip(viewport, touchSelect);
    } else {
      measure();
    }
  }
  mobile.addEventListener("change", reset);
  new ResizeObserver(measure).observe(viewport);
  reset();
  return step => strip ? strip.move(step) : settle(step);
}

function setupCarousel(section, onSelect) {
  const viewport = section.querySelector(".cards");
  const cards = [...viewport.children];
  const dots = section.querySelector(".pagination");
  const count = cards.length;
  let selected = cards[0];
  let order;
  let center = 0;

  // Only the desktop three-card layout needs the second mentor set.
  let desktop = count === 3 ? null : [cards[0], cards[1], cards[3], cards[2]];
  function desktopOrder() {
    if (!desktop) {
      desktop = cards.concat(cards.map((card) => {
        const copy = card.cloneNode(true);
        copy.classList.add("card-copy");
        copy.setAttribute("aria-hidden", "true");
        viewport.append(copy);
        return copy;
      }));
    }
    return desktop;
  }

  function slotAt(index, progress) {
    const half = order.length / 2;
    return loop(index - center - progress + half, order.length) - half;
  }

  function render(progress, stride, drop) {
    order.forEach((card, index) => {
      const slot = slotAt(index, progress);
      const t = Math.min(1, Math.abs(slot));
      translate(card, slot * stride, drop * t * t * (3 - 2 * t));
    });
  }

  function select(step) {
    const layout = mobile.matches ? cards : desktopOrder();
    if (layout !== order) {
      order = layout;
      center = order.indexOf(selected);
      if (mobile.matches && count === 3 && desktop) {
        for (const copy of desktop.slice(count)) copy.remove();
        desktop = null;
      }
    }
    center = loop(center + step, order.length);
    selected = order[center % count];
    order.forEach((card, index) => {
      const offset = loop(index - center, order.length);
      card.dataset.position = offset > order.length / 2 ? offset - order.length : offset;
      card.setAttribute("aria-hidden", String(index !== center));
    });
    cards.forEach((card, index) => {
      dots.children[index].setAttribute("aria-current", String(card === selected));
    });
    onSelect?.(selected.dataset.role);
  }

  function choose(card) {
    const offset = loop(order.indexOf(card) - center, count);
    move(offset > count / 2 ? offset - count : offset);
  }

  for (const card of cards) {
    const dot = document.createElement("button");
    dot.type = "button";
    const label = card.querySelector("span");
    dot.setAttribute("aria-label", label.textContent || label.querySelector("img").alt);
    dot.onclick = () => choose(card);
    dots.append(dot);
  }

  const move = bindCarousel(section, viewport, {
    render,
    select,
    tap: (card, position) => Math.round(position + slotAt(order.indexOf(card), position)),
  });
}

function setupReviews() {
  const section = document.querySelector("#reviews");
  const track = section.querySelector(".review-track");
  let cards = [...track.children];
  const originals = [...cards];
  const dots = section.querySelector(".pagination");
  let active = cards[0];
  let lastBoundary, lastStride;

  function updateDots(card) {
    active = card;
    originals.forEach((item, index) => {
      dots.children[index].setAttribute("aria-current", String(item === active));
    });
  }
  for (const card of originals) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", card.querySelector("h2").textContent);
    dot.onclick = () => {
      const offset = loop(cards.indexOf(card) - cards.indexOf(active), cards.length);
      move(offset > cards.length / 2 ? offset - cards.length : offset);
    };
    dots.append(dot);
  }

  function render(progress, stride) {
    // Move the strip as one layer. Only recycle a card when it leaves the strip.
    const boundary = Math.floor(progress);
    if (boundary !== lastBoundary || stride !== lastStride) {
      cards.forEach((card, index) => {
        const slot = loop(index - boundary, cards.length) + boundary;
        translate(card, (slot - index) * stride);
      });
      lastBoundary = boundary;
      lastStride = stride;
    }
    translate(track, -progress * stride);
  }

  function select(step) {
    const shift = loop(step, cards.length);
    if (shift) {
      if (shift <= cards.length / 2) track.append(...cards.slice(0, shift));
      else track.prepend(...cards.slice(shift));
      cards = [...track.children];
    }
    lastBoundary = undefined;
    updateDots(cards[0]);
    cards.forEach((card, index) => {
      card.setAttribute("aria-hidden", String(index >= (mobile.matches ? 1 : 3)));
    });
  }

  function touchSelect(_, current) {
    updateDots(cards[current]);
    cards.forEach((card, i) => card.setAttribute("aria-hidden", String(i !== current)));
  }
  const move = bindCarousel(section, track, { render, select, touchSelect });
}

setupCarousel(document.querySelector("#mentors"));
const roles = document.querySelector("#roles");
const action = roles.querySelector(".action");
setupCarousel(roles, (key) => {
  const other = key === "other";
  if (action.classList.contains("other-direction") === other) return;
  action.classList.toggle("other-direction", other);
  action.textContent = other ? "Другое направление" : "Попробовать бесплатно";
});
setupReviews();

// Desktop mouse-wheel easing
// Only ease mouse-wheel notches. Leave touch, trackpad momentum and zoom to the browser.
(() => {
  const desktop = matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const menu = document.querySelector("#menu");
  let frame = 0;
  let target = 0;
  let position = 0;
  let velocity = 0;
  let previousTime = 0;
  let max = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    velocity = 0;
  }

  // Critically damped motion keeps velocity continuous between consecutive notches.
  function tick(time) {
    if (reduced.matches || menu.open || Math.abs(scrollY - position) > 2) return stop();
    const dt = Math.max(0, Math.min(48, time - previousTime));
    previousTime = time;
    const rate = 0.023;
    const decay = Math.exp(-rate * dt);
    const offset = position - target;
    const slope = velocity + rate * offset;
    position = target + (offset + slope * dt) * decay;
    velocity = (velocity - rate * slope * dt) * decay;
    const done = Math.abs(position - target) < 0.5;
    scrollTo({ top: done ? target : position, behavior: "instant" });
    if (done) stop();
    else frame = requestAnimationFrame(tick);
  }

  function move(delta) {
    if (menu.open || reduced.matches) return;
    if (frame && delta * (target - position) < 0) stop();
    if (!frame) {
      position = target = scrollY;
      previousTime = performance.now();
      max = document.documentElement.scrollHeight - innerHeight;
    }
    target = Math.max(0, Math.min(max, target + delta));
    if (!frame && target !== position) frame = requestAnimationFrame(tick);
  }

  function notch(value) {
    return [100, 120].some(
      (unit) =>
        Math.abs(value) >= unit - 0.1 &&
        Math.abs(value - Math.round(value / unit) * unit) < 0.1,
    );
  }

  function onWheel(event) {
      const { deltaMode, deltaY } = event;
      if (
        menu.open ||
        reduced.matches ||
        event.ctrlKey ||
        event.shiftKey ||
        event.deltaX ||
        !deltaY ||
        !event.cancelable
      )
        return stop();

      if (deltaMode === 0 && !notch(deltaY)) return stop();
      event.preventDefault();
      const unit = deltaMode === 2 ? innerHeight : deltaMode === 1 ? 16 : 1;
      move(deltaY * unit);
  }

  let attached = false;
  function sync() {
    const needed = desktop.matches && !reduced.matches;
    if (needed === attached) return;
    attached = needed;
    if (needed) {
      window.addEventListener("wheel", onWheel, {passive:false});
      for (const name of ["resize", "pointerdown", "touchstart", "keydown"])
        window.addEventListener(name, stop, {passive:true});
    } else {
      window.removeEventListener("wheel", onWheel);
      for (const name of ["resize", "pointerdown", "touchstart", "keydown"])
        window.removeEventListener(name, stop);
      stop();
    }
  }
  desktop.addEventListener("change", sync);
  reduced.addEventListener("change", sync);
  sync();
})();
