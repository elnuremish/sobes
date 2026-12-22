const choices = document.querySelector(".choices");
const cards = [...choices.querySelectorAll(".choice")];
// A synchronized copy of the exact flag artwork avoids browser-specific
// backdrop-filter clipping and sampling artifacts inside rounded cards.
cards.forEach(card => {
  const blur = card.querySelector(".blur");
  blur.setAttribute("aria-hidden", "true");
  card.querySelectorAll(":scope > .art").forEach(art => blur.append(art.cloneNode()));
});
const next = document.querySelector(".next");
const status = document.querySelector("#selection-status");
const dialog = document.querySelector(".other-dialog");
const list = document.querySelector(".role-list");
const search = document.querySelector(".search");
const done = document.querySelector(".dialog-done");
const other = choices.querySelector(".other");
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
function expand(role) { choices.dataset.expanded = role; }
function updateSelection(role, custom = "") {
  selected = role;
  if (role === "other") otherRole = custom;
  cards.forEach(card => card.setAttribute("aria-pressed", String(card.dataset.role === role)));
  const label = other.querySelector(".other-label");
  other.classList.toggle("has-role", Boolean(otherRole && role === "other"));
  label.hidden = !(otherRole && role === "other");
  label.textContent = otherRole;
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
    if (touchLayout || e.pointerType === "touch" || e.detail === 0 || !matchMedia("(min-width: 768px)").matches) expand(role);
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
function renderRoles() {
  const query = search.value.toLocaleLowerCase("ru").trim();
  list.replaceChildren();
  for (const [group, roles] of professions) {
    const matching = roles.filter(role => role.toLocaleLowerCase("ru").includes(query));
    if (!matching.length) continue;
    const section = document.createElement("section");
    section.className = "role-group";
    const title = document.createElement("h3");
    title.textContent = group;
    const options = document.createElement("div");
    options.className = "role-options";
    for (const role of matching) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "role-option";
      button.textContent = role;
      button.setAttribute("aria-pressed", String(role === otherRole));
      button.onclick = () => {
        updateSelection("other", role);
        list.querySelectorAll(".role-option").forEach(option => option.setAttribute("aria-pressed", String(option.textContent === role)));
        done.disabled = false;
      };
      options.append(button);
    }
    section.append(title, options);
    list.append(section);
  }
  if (!list.children.length) {
    const message = document.createElement("p");
    message.className = "role-empty";
    message.textContent = "Ничего не найдено";
    list.append(message);
  }
}
search.addEventListener("input", renderRoles);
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
textarea.addEventListener("input", () => store("sobes-context-text", textarea.value));
contextForm.addEventListener("submit", e => {
  e.preventDefault();
  store("sobes-context-goal", contextForm.elements.goal.value);
  store("sobes-context-text", textarea.value);
  history.pushState({step: "calendar"}, "", "#calendar");
  showCurrentStep(true);
});
function showCurrentStep(focus = false) {
  const atContext = location.hash === "#context" && Boolean(selected);
  const atCalendar = location.hash === "#calendar" && Boolean(selected);
  const atContact = location.hash === "#contact" && Boolean(selected);
  if (completing) return;
  roleScreen.hidden = atContext || atCalendar || atContact;
  contextScreen.hidden = !atContext;
  calendarScreen.hidden = !atCalendar;
  if (atCalendar) requestAnimationFrame(revealSelectedSlot);
  contactScreen.hidden = !atContact;
  document.title = atContact ? "Собес — Как с тобой связаться?" : atCalendar ? "Собес — Выбери удобное время" : atContext ? "Собес — Расскажи о себе" : "Собес — Выберите направление";
  if (focus) {
    window.scrollTo(0, 0);
    if (atContact) contactScreen.querySelector("h1").focus({preventScroll: true});
    else if (atCalendar) calendarScreen.querySelector("h1").focus({preventScroll: true});
    else if (atContext) contextScreen.querySelector("h1").focus({preventScroll: true});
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
if (["#context", "#calendar", "#contact"].includes(location.hash)) {
  const savedKey = load("sobes-selected-key");
  const savedRole = load("sobes-selected-role");
  if (savedKey === "other" && savedRole) updateSelection("other", savedRole);
  else if (Object.hasOwn(labels, savedKey)) updateSelection(savedKey);
  if (!selected) history.replaceState(null, "", location.pathname + location.search);
  showCurrentStep();
}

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
const monthFormat = new Intl.DateTimeFormat("ru",{month:"long",year:"numeric"});
const dayFormat = new Intl.DateTimeFormat("ru",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
function updateSummary() {
  document.querySelector("#calendar-status").textContent = "Выбрана дата: "+dayFormat.format(chosenDate)+(chosenTime === null ? "" : ", "+timeLabel(chosenTime));
  calendarNext.disabled = chosenTime === null;
  store("sobes-calendar-date",localKey(chosenDate));
  store("sobes-calendar-time",chosenTime === null ? "" : String(chosenTime));
}
function renderSlots() {
  slots.replaceChildren();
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
    slots.append(button);
  }
  slots.scrollTop = 0;
  revealSelectedSlot();
  updateSummary();
}
function revealSelectedSlot() {
  if (chosenTime === null) return;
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
  days.replaceChildren();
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
    days.append(button);
  }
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
renderDays();
renderSlots();

const nameInput = contactForm.elements.name;
const telegramInput = contactForm.elements.telegram;
const consentInput = contactForm.elements.consent;
const contactError = document.querySelector("#contact-error");
const submitContact = contactForm.querySelector(".contact-submit");
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
function showError(message, input) {
  contactError.textContent = message;
  contactError.hidden = false;
  input.focus();
}
function resetApplicant() {
  contactForm.reset();
  contactError.hidden = true;
  submitContact.disabled = false;
  otherRole = "";
  updateSelection(null);
  expand("other");
  contextForm.reset();
  textarea.value = "";
  setOpen(false);
  chosenDate = new Date(today);
  chosenTime = null;
  viewMonth = new Date(today.getFullYear(),today.getMonth(),1);
  renderDays(); renderSlots();
  try {
    for (const key of ["sobes-selected-role","sobes-selected-key","sobes-context-goal","sobes-context-text","sobes-calendar-date","sobes-calendar-time"]) sessionStorage.removeItem(key);
  } catch {}
}
function returnToLanding() {
  resetApplicant();
  thanksScreen.hidden = true;
  thanksScreen.classList.remove("is-leaving");
  completing = false;
  // The standalone preview carries the actual landing as an embedded offline document.
  const source = document.querySelector("#preview-landing-source");
  if (source) {
    history.replaceState({step:"landing"},"", "#landing");
    const frame = document.createElement("iframe");
    frame.className = "preview-landing";
    frame.title = "Собес — Сервис для карьерного роста";
    frame.srcdoc = JSON.parse(source.textContent);
    document.body.append(frame);
    document.title = frame.title;
    const restart = e => {
      if (e.source !== frame.contentWindow || e.data !== "sobes-preview-start") return;
      window.removeEventListener("message",restart);
      frame.remove();
      history.replaceState(null,"",location.pathname+location.search);
      showCurrentStep();
    };
    window.addEventListener("message",restart);
  } else location.replace("index.html");
}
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
  submitContact.disabled = true;
  contactForm.reset();
  contactScreen.hidden = true;
  loadingScreen.hidden = false;
  await wait(1000);
  loadingScreen.hidden = true;
  thanksScreen.hidden = false;
  await wait(2000);
  thanksScreen.classList.add("is-leaving");
  await wait(matchMedia("(prefers-reduced-motion: reduce)").matches?0:600);
  returnToLanding();
});

// iOS Safari leaves layout viewport tall while the software keyboard is open.
if (window.visualViewport && matchMedia("(max-width: 767px)").matches) {
  const visual = window.visualViewport;
  const root = document.documentElement;
  const measure = () => {
    const editing = document.activeElement?.matches("textarea, input:not([type=radio]):not([type=checkbox])");
    const keyboard = editing && visual.height < window.innerHeight - 100;
    root.classList.toggle("keyboard-open", Boolean(keyboard));
    if (keyboard) {
      root.style.setProperty("--visual-height", visual.height+"px");
      root.style.setProperty("--visual-top", visual.offsetTop+"px");
    }
  };
  visual.addEventListener("resize", measure, {passive: true});
  visual.addEventListener("scroll", measure, {passive: true});
  document.addEventListener("focusin", measure);
  document.addEventListener("focusout", () => requestAnimationFrame(measure));
}
