const choices = document.querySelector(".choices");
const cards = [...choices.querySelectorAll(".choice")];
// Keep the Safari-safe blur layer synchronized, but never construct/decode
// hidden artwork when resuming the form at a later step.
let roleArtPrepared = false;
let baseArtworkRequested = false;
let baseArtworkReady = false;
let expansionsRequested = false;
let previewGate;
function decodeArt(image) {
  if (image.decode) return image.decode().catch(() => {});
  if (image.complete) return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => {
      image.removeEventListener("load", finish);
      image.removeEventListener("error", finish);
      resolve();
    };
    image.addEventListener("load", finish);
    image.addEventListener("error", finish);
    if (image.complete) finish();
  });
}
function requestArt(images) {
  for (const image of images) {
    image.srcset = image.dataset.srcset;
    image.src = image.dataset.src;
    image.removeAttribute("data-srcset");
    image.removeAttribute("data-src");
  }
  return Promise.all(images.map(decodeArt));
}
function requestExpansions() {
  if (!baseArtworkReady || expansionsRequested || roleScreen.hidden) return;
  expansionsRequested = true;
  for (const card of cards) {
    const art = [...card.querySelectorAll(".art.expanded")];
    if (!art.length) continue;
    requestArt(art).then(() => {
      if (art.every(image => image.naturalWidth)) card.classList.add("has-expanded-art");
    });
  }
}
function requestBaseArtwork() {
  if (baseArtworkRequested || roleScreen.hidden) return;
  baseArtworkRequested = true;
  Promise.all(cards.map(card => {
    const art = [...card.querySelectorAll(".base-art")];
    return requestArt(art).then(() => {
      if (art.every(image => image.naturalWidth)) {
        card.classList.add("has-base-art");
        card.querySelectorAll(".base-preview").forEach(image => image.remove());
      }
    });
  })).then(() => {
    baseArtworkReady = true;
    requestExpansions();
  });
}
function prepareRoleArt() {
  if (!roleArtPrepared) {
    roleArtPrepared = true;
    const previews = [];
    for (const card of cards) {
      const blur = card.querySelector(".blur");
      blur.setAttribute("aria-hidden", "true");
      card.querySelectorAll(":scope > .art").forEach(art => blur.append(art.cloneNode()));
      previews.push(...card.querySelectorAll(".base-preview"));
    }
    // Progressive previews never block interaction. A stalled preview must
    // not indefinitely prevent its full-resolution replacement from starting.
    const previewReady = Promise.all(previews.map(decodeArt));
    previewGate = new Promise(resolve => {
      const timer = setTimeout(resolve, 2500);
      previewReady.then(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
  if (!baseArtworkRequested) previewGate.then(requestBaseArtwork);
  requestExpansions();
}
const next = document.querySelector(".next");
const status = document.querySelector("#selection-status");
const dialog = document.querySelector(".other-dialog");
const list = document.querySelector(".role-list");
const search = document.querySelector(".search");
const done = document.querySelector(".dialog-done");
const other = choices.querySelector(".other");
const otherLabel = other.querySelector(".other-label");
const labels = {
  design: "Продуктовый дизайнер",
  frontend: "Frontend-разработчик",
  backend: "Backend-разработчик",
};
const professions = [
  ["Разработка", ["Frontend-разработчик", "Backend-разработчик", "Fullstack-разработчик", "Мобильный разработчик", "iOS-разработчик", "Android-разработчик", "Разработчик игр", "Embedded-разработчик", "Разработчик 1С", "Инженер-программист"]],
  ["Дизайн", ["Продуктовый дизайнер", "UX/UI-дизайнер", "UX-исследователь", "Графический дизайнер", "Веб-дизайнер", "Дизайнер интерфейсов", "Motion-дизайнер"]],
  ["Данные и аналитика", ["Аналитик данных", "Продуктовый аналитик", "Бизнес-аналитик", "Системный аналитик", "BI-аналитик", "Data Engineer", "Data Scientist", "ML Engineer", "AI Engineer", "Аналитик машинного обучения"]],
  ["Тестирование", ["QA Engineer", "Тестировщик", "QA Automation Engineer", "Инженер нагрузочного тестирования"]],
  ["Инфраструктура и безопасность", ["DevOps Engineer", "SRE Engineer", "Cloud Engineer", "Системный администратор", "Сетевой инженер", "Администратор баз данных", "Инженер информационной безопасности", "SOC-аналитик", "Пентестер"]],
  ["Продукт и управление", ["Product Manager", "Project Manager", "Product Owner", "Scrum Master", "Delivery Manager", "Технический руководитель", "IT-архитектор", "Solutions Architect"]],
  ["Другие IT-направления", ["Технический писатель", "Инженер технической поддержки", "IT-рекрутер", "Customer Success Manager", "SEO-специалист", "Digital-маркетолог", "CRM-специалист", "ERP-консультант", "No-code-разработчик"]],
];
let selected = null;
let otherRole = "";
const touchLayout = matchMedia("(hover: none)").matches;
const desktopLayout = matchMedia("(min-width: 768px)");
function expand(role) {
  if (choices.dataset.expanded !== role) choices.dataset.expanded = role;
}
function updateSelection(role, custom = "") {
  if (role === selected && (role !== "other" || custom === otherRole)) return;
  selected = role;
  if (role === "other") otherRole = custom;
  for (const card of cards) {
    const pressed = String(card.dataset.role === role);
    if (card.getAttribute("aria-pressed") !== pressed) card.setAttribute("aria-pressed", pressed);
  }
  const hasOther = Boolean(otherRole && role === "other");
  other.classList.toggle("has-role", hasOther);
  otherLabel.hidden = !hasOther;
  otherLabel.textContent = otherRole;
  other.setAttribute("aria-label", hasOther ? "Другое направление: "+otherRole : "Другое направление");
  next.disabled = !role || (role === "other" && !otherRole);
  const title = role === "other" ? otherRole : labels[role];
  status.textContent = title ? "Выбрано: " + title : "";
}
choices.addEventListener("pointermove", e => {
  if (touchLayout || e.pointerType === "touch") return;
  const card = e.target.closest(".choice");
  if (card && choices.contains(card)) expand(card.dataset.role);
});
choices.addEventListener("pointerleave", e => {
  if (!touchLayout && e.pointerType !== "touch") expand("other");
});
cards.forEach(card => {
  card.addEventListener("focus", () => { if (card.matches(":focus-visible")) expand(card.dataset.role); });
  card.addEventListener("click", e => {
    const role = card.dataset.role;
    if (touchLayout || e.pointerType === "touch" || e.detail === 0 || !desktopLayout.matches) expand(role);
    if (role === "other") {
      search.value = "";
      renderRoles();
      done.disabled = !otherRole;
      dialog.showModal();
      if (touchLayout) dialog.querySelector(".close").focus({preventScroll: true});
      else search.focus({preventScroll: true});
    } else updateSelection(role);
  });
});
let roleGroups;
let emptyRoleMessage;
function ensureRoleList() {
  if (roleGroups) return;
  const fragment = document.createDocumentFragment();
  roleGroups = professions.map(([group, roles]) => {
    const section = document.createElement("section");
    section.className = "role-group";
    const title = document.createElement("h3");
    title.textContent = group;
    const options = document.createElement("div");
    options.className = "role-options";
    const entries = roles.map(role => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "role-option";
      button.textContent = role;
      button.setAttribute("aria-pressed", String(role === otherRole));
      options.append(button);
      return {button, role, normalized: role.toLocaleLowerCase("ru")};
    });
    section.append(title, options);
    fragment.append(section);
    return {section, entries};
  });
  emptyRoleMessage = document.createElement("p");
  emptyRoleMessage.className = "role-empty";
  emptyRoleMessage.textContent = "Ничего не найдено";
  emptyRoleMessage.hidden = true;
  fragment.append(emptyRoleMessage);
  list.replaceChildren(fragment);
}
function updateRoleOptionSelection() {
  for (const {entries} of roleGroups) {
    for (const {button, role} of entries) {
      const pressed = String(role === otherRole);
      if (button.getAttribute("aria-pressed") !== pressed) button.setAttribute("aria-pressed", pressed);
    }
  }
}
function renderRoles() {
  ensureRoleList();
  const query = search.value.toLocaleLowerCase("ru").trim();
  let anyMatch = false;
  for (const {section, entries} of roleGroups) {
    let groupMatches = false;
    for (const {button, normalized} of entries) {
      const matching = normalized.includes(query);
      if (button.hidden === matching) button.hidden = !matching;
      groupMatches ||= matching;
    }
    if (section.hidden === groupMatches) section.hidden = !groupMatches;
    anyMatch ||= groupMatches;
  }
  if (emptyRoleMessage.hidden !== anyMatch) emptyRoleMessage.hidden = anyMatch;
  updateRoleOptionSelection();
  list.scrollTop = 0;
}
search.addEventListener("input", renderRoles);
list.addEventListener("click", event => {
  const button = event.target.closest(".role-option");
  if (!button || !list.contains(button) || button.hidden) return;
  updateSelection("other", button.textContent);
  updateRoleOptionSelection();
  done.disabled = false;
});
dialog.querySelector(".close").onclick = () => dialog.close();
done.onclick = () => {
  if (otherRole) updateSelection("other", otherRole);
  dialog.close();
};
dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

const roleScreen = document.querySelector(".role-selection");
const contextScreen = document.querySelector(".context-screen");
const calendarScreen = document.querySelector(".calendar-screen");
const contactScreen = document.querySelector(".contact-screen");
const loadingScreen = document.querySelector(".loading-screen");
const thanksScreen = document.querySelector(".thanks-screen");
const contactForm = document.querySelector(".contact-form");
let completing = false;
const contextForm = document.querySelector(".context-form");
const detail = document.querySelector(".detail-panel");
const toggle = detail.querySelector(".detail-toggle");
const region = detail.querySelector(".detail-region");
const textarea = detail.querySelector("textarea");
const store = (key, value) => { try { sessionStorage.setItem(key, value); } catch {} };
const load = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
function setOpen(open) {
  detail.classList.toggle("is-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  region.inert = !open;
}
toggle.addEventListener("click", () => {
  const opening = toggle.getAttribute("aria-expanded") !== "true";
  setOpen(opening);
});
const savedGoal = load("sobes-context-goal");
if (savedGoal) {
  for (const radio of contextForm.elements.goal) if (radio.value === savedGoal) radio.checked = true;
}
textarea.value = load("sobes-context-text") || "";
contextForm.addEventListener("change", () => store("sobes-context-goal", contextForm.elements.goal.value));
let contextDraftTimer;
let contextDraftDirty = false;
function flushContextDraft() {
  clearTimeout(contextDraftTimer);
  if (!contextDraftDirty || completing) return;
  contextDraftDirty = false;
  store("sobes-context-text", textarea.value);
}
textarea.addEventListener("input", () => {
  contextDraftDirty = true;
  clearTimeout(contextDraftTimer);
  contextDraftTimer = setTimeout(flushContextDraft, 160);
});
textarea.addEventListener("blur", flushContextDraft);
window.addEventListener("pagehide", flushContextDraft);
contextForm.addEventListener("submit", e => {
  e.preventDefault();
  store("sobes-context-goal", contextForm.elements.goal.value);
  flushContextDraft();
  history.pushState({step: "calendar"}, "", "#calendar");
  showCurrentStep(true);
});
const steps = {
  role: [roleScreen, "Собес — Выберите направление"],
  context: [contextScreen, "Собес — Расскажи о себе"],
  calendar: [calendarScreen, "Собес — Выбери удобное время"],
  contact: [contactScreen, "Собес — Как с тобой связаться?"],
};
let currentStep = null;
function showCurrentStep(focus = false) {
  if (completing) return;
  const hash = location.hash.slice(1);
  const step = selected && Object.hasOwn(steps, hash) ? hash : "role";
  // A history traversal can dispatch both popstate and hashchange.
  if (currentStep === step) return;
  if (currentStep === "context") flushContextDraft();
  currentStep = step;
  for (const [key, [screen]] of Object.entries(steps)) screen.hidden = key !== step;
  const [screen, title] = steps[step];
  document.title = title;
  if (step === "role") {
    if (selected && (touchLayout || !desktopLayout.matches)) expand(selected);
    prepareRoleArt();
  } else if (step === "calendar") {
    ensureCalendar();
    scheduleSlotReveal();
  }
  if (focus) {
    window.scrollTo(0, 0);
    if (step !== "role") screen.querySelector("h1").focus({preventScroll: true});
    else cards.find(card => card.dataset.role === selected)?.focus({preventScroll: true});
  }
}
next.onclick = () => {
  if (next.disabled) return;
  const title = selected === "other" ? otherRole : labels[selected];
  store("sobes-selected-role", title);
  store("sobes-selected-key", selected);
  history.pushState({step: "context"}, "", "#context");
  showCurrentStep(true);
};
window.addEventListener("popstate", () => showCurrentStep(true));
window.addEventListener("hashchange", () => showCurrentStep());

// Demo availability only: no network request or actual booking is performed.
const today = new Date(2026, 11, 24);
const lastDay = new Date(2026, 11, 30);
const localKey = date => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
const parseDate = key => { const [y,m,d] = key.split("-").map(Number); return new Date(y,m-1,d); };
const timeLabel = index => String(Math.floor(index/2)).padStart(2,"0") + ":" + (index%2 ? "30" : "00");
const dateAvailable = date => date >= today && date <= lastDay;
// Each day has one four-hour window; one or two half-hour slots are unavailable.
const availableSlots = date => {
  if (!dateAvailable(date)) return [];
  const day = date.getDate()-24;
  const start = [20, 28, 32, 24, 30, 22, 34][day];
  return Array.from({length:8},(_,i) => ({
    index: start+i, available: i !== (day+2)%8 && !(day%2===1 && i === (day+5)%8)
  }));
};
let chosenDate = new Date(today);
const savedDate = load("sobes-calendar-date");
const validSavedDate = savedDate && /^\d{4}-\d{2}-\d{2}$/.test(savedDate) && dateAvailable(parseDate(savedDate));
if (validSavedDate) chosenDate = parseDate(savedDate);
let chosenTime = validSavedDate ? Number(load("sobes-calendar-time")) : null;
if (!availableSlots(chosenDate).some(slot=>slot.index===chosenTime && slot.available)) chosenTime = null;
let viewMonth = new Date(chosenDate.getFullYear(), chosenDate.getMonth(), 1);
const monthTitle = calendarScreen.querySelector(".month-title");
const prevMonth = calendarScreen.querySelector(".month-prev");
const nextMonth = calendarScreen.querySelector(".month-next");
const days = calendarScreen.querySelector(".month-days");
const slots = calendarScreen.querySelector(".time-slots");
const calendarNext = calendarScreen.querySelector(".calendar-next");
let monthFormat;
let dayFormat;
let calendarRendered = false;
function ensureCalendar() {
  if (calendarRendered) return;
  monthFormat = new Intl.DateTimeFormat("ru", {month: "long", year: "numeric"});
  dayFormat = new Intl.DateTimeFormat("ru", {weekday: "long", day: "numeric", month: "long", year: "numeric"});
  calendarRendered = true;
  renderDays();
  renderSlots();
}
function updateSummary() {
  document.querySelector("#calendar-status").textContent = "Выбрана дата: "+dayFormat.format(chosenDate)+(chosenTime === null ? "" : ", "+timeLabel(chosenTime));
  calendarNext.disabled = chosenTime === null;
  store("sobes-calendar-date",localKey(chosenDate));
  store("sobes-calendar-time",chosenTime === null ? "" : String(chosenTime));
}
function renderSlots() {
  const fragment = document.createDocumentFragment();
  for (const slot of availableSlots(chosenDate)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "time-slot";
    button.dataset.time = String(slot.index);
    button.textContent = timeLabel(slot.index) + " – " + timeLabel(slot.index+1);
    button.setAttribute("aria-label",button.textContent+(slot.available?"":", недоступно"));
    button.disabled = !slot.available;
    button.setAttribute("aria-pressed",String(slot.index===chosenTime));
    button.onclick = () => {
      chosenTime = slot.index;
      slots.querySelectorAll("button").forEach(el=>el.setAttribute("aria-pressed",String(Number(el.dataset.time)===chosenTime)));
      updateSummary();
    };
    fragment.append(button);
  }
  slots.replaceChildren(fragment);
  slots.scrollTop = 0;
  scheduleSlotReveal();
  updateSummary();
}
let slotRevealFrame;
function scheduleSlotReveal() {
  if (chosenTime === null || slotRevealFrame) return;
  slotRevealFrame = requestAnimationFrame(revealSelectedSlot);
}
function revealSelectedSlot() {
  slotRevealFrame = null;
  if (chosenTime === null || calendarScreen.hidden) return;
  const activeSlot = slots.querySelector('[data-time="'+chosenTime+'"]');
  if (activeSlot && slots.clientHeight) {
    const area = slots.getBoundingClientRect(), item = activeSlot.getBoundingClientRect();
    if (item.bottom > area.bottom) slots.scrollTop += item.bottom-area.bottom;
    else if (item.top < area.top) slots.scrollTop -= area.top-item.top;
  }
}

function renderDays() {
  const monthText = monthFormat.format(viewMonth);
  monthTitle.textContent = monthText.charAt(0).toUpperCase()+monthText.slice(1);
  prevMonth.disabled = viewMonth <= new Date(today.getFullYear(),today.getMonth(),1);
  nextMonth.disabled = viewMonth >= new Date(lastDay.getFullYear(),lastDay.getMonth(),1);
  const fragment = document.createDocumentFragment();
  const first = new Date(viewMonth);
  first.setDate(1-((first.getDay()+6)%7));
  for (let i=0;i<42;i++) {
    const date = new Date(first);date.setDate(first.getDate()+i);
    const outside = date.getMonth()!==viewMonth.getMonth();
    const key = localKey(date);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "day"+(outside?" outside":"");
    button.textContent = String(date.getDate());
    button.dataset.date = key;
    button.disabled = outside || !dateAvailable(date);
    button.setAttribute("aria-label",dayFormat.format(date)+(button.disabled?", недоступно":""));
    button.setAttribute("aria-pressed",String(!outside && key===localKey(chosenDate)));
    if (key===localKey(today)) button.setAttribute("aria-current","date");
    button.onclick = () => {
      if (key!==localKey(chosenDate)) {
        chosenDate = date;chosenTime = null;
        days.querySelectorAll("button").forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.date===key)));
        renderSlots();
      }
    };
    fragment.append(button);
  }
  days.replaceChildren(fragment);
}
function changeMonth(delta) {
  viewMonth = new Date(viewMonth.getFullYear(),viewMonth.getMonth()+delta,1);
  renderDays();
}
prevMonth.onclick = () => changeMonth(-1);
nextMonth.onclick = () => changeMonth(1);
calendarNext.onclick = () => {
  if (!calendarNext.disabled) {
    updateSummary();
    history.pushState({step: "contact"}, "", "#contact");
    showCurrentStep(true);
  }
};
const nameInput = document.getElementById("contact-name");
const telegramInput = document.getElementById("contact-telegram");
const consentInput = document.getElementById("contact-consent");
const contactError = document.querySelector("#contact-error");
const submitContact = contactForm.querySelector(".contact-submit");
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
function showError(message, input) {
  contactError.textContent = message;
  contactError.hidden = false;
  input.focus();
}
function clearDraft() {
  try {
    for (const key of ["sobes-selected-role","sobes-selected-key","sobes-context-goal","sobes-context-text","sobes-calendar-date","sobes-calendar-time"]) sessionStorage.removeItem(key);
  } catch {}
}
let completionVersion = 0;
function resetCompletedForm() {
  completing = false;
  completionVersion++;
  otherRole = "";
  updateSelection(null);
  expand("other");
  contextForm.reset();
  textarea.value = "";
  setOpen(false);
  contextDraftDirty = false;
  clearTimeout(contextDraftTimer);
  chosenDate = new Date(today);
  chosenTime = null;
  viewMonth = new Date(today.getFullYear(),today.getMonth(),1);
  calendarRendered = false;
  days.replaceChildren();
  slots.replaceChildren();
  calendarNext.disabled = true;
  if (slotRevealFrame) cancelAnimationFrame(slotRevealFrame);
  slotRevealFrame = null;
  contactForm.reset();
  contactError.hidden = true;
  submitContact.disabled = false;
  loadingScreen.hidden = true;
  thanksScreen.hidden = true;
  thanksScreen.classList.remove("is-leaving");
  currentStep = null;
  history.replaceState(null, "", location.pathname + location.search);
  showCurrentStep();
}
// A Back navigation after completion can restore the same form from bfcache.
window.addEventListener("pageshow", event => {
  if (event.persisted && completing) resetCompletedForm();
});
contactForm.addEventListener("input", () => { contactError.hidden = true; });
contactForm.addEventListener("submit", async e => {
  e.preventDefault();
  if (completing) return;
  const name = nameInput.value.trim();
  const telegram = telegramInput.value.trim().replace(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\//i,"").replace(/^@/,"").replace(/\/$/,"");
  if (!name) return showError("Введите имя",nameInput);
  if (!/^[a-zA-Z0-9_]{5,32}$/.test(telegram)) return showError("Укажите имя пользователя в Telegram, например @username",telegramInput);
  if (!consentInput.checked) return showError("Подтвердите согласие на обработку данных",consentInput);
  // Prototype only: no personal information is transmitted or stored.
  completing = true;
  const version = ++completionVersion;
  contextDraftDirty = false;
  clearTimeout(contextDraftTimer);
  clearDraft();
  submitContact.disabled = true;
  contactForm.reset();
  window.sobesReachGoal?.("demo_finish");
  contactScreen.hidden = true;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reducedMotion) {
    loadingScreen.hidden = false;
    await wait(1000);
    if (completionVersion !== version) return;
    loadingScreen.hidden = true;
  }
  thanksScreen.hidden = false;
  await wait(2000);
  if (completionVersion !== version) return;
  thanksScreen.classList.add("is-leaving");
  if (!reducedMotion) await wait(600);
  if (completionVersion === version) location.replace("index.html");
});

// iOS Safari leaves layout viewport tall while the software keyboard is open.
if (window.visualViewport && matchMedia("(max-width: 767px)").matches) {
  const visual = window.visualViewport;
  const root = document.documentElement;
  let frame;
  let previousKeyboard = false;
  let previousHeight;
  let previousTop;
  const measure = () => {
    frame = null;
    const editing = document.activeElement?.matches("textarea, input:not([type=radio]):not([type=checkbox])");
    const keyboard = Boolean(editing && visual.height < window.innerHeight - 100);
    if (keyboard !== previousKeyboard) {
      root.classList.toggle("keyboard-open", keyboard);
      previousKeyboard = keyboard;
    }
    if (!keyboard) return;
    const {height, offsetTop} = visual;
    if (height !== previousHeight) {
      root.style.setProperty("--visual-height", height+"px");
      previousHeight = height;
    }
    if (offsetTop !== previousTop) {
      root.style.setProperty("--visual-top", offsetTop+"px");
      previousTop = offsetTop;
    }
  };
  const scheduleMeasure = () => {
    if (!frame) frame = requestAnimationFrame(measure);
  };
  visual.addEventListener("resize", scheduleMeasure, {passive: true});
  visual.addEventListener("scroll", scheduleMeasure, {passive: true});
  document.addEventListener("focusin", scheduleMeasure);
  document.addEventListener("focusout", scheduleMeasure);
}

if (["#context", "#calendar", "#contact"].includes(location.hash)) {
  const savedKey = load("sobes-selected-key");
  const savedRole = load("sobes-selected-role");
  if (savedKey === "other" && savedRole) updateSelection("other", savedRole);
  else if (Object.hasOwn(labels, savedKey)) updateSelection(savedKey);
  if (!selected) history.replaceState(null, "", location.pathname + location.search);
  showCurrentStep();
} else showCurrentStep();
