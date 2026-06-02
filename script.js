const app = document.getElementById("app");
const clockCard = document.getElementById("clockCard");
const timeDisplay = document.getElementById("timeDisplay");
const periodLabel = document.getElementById("periodLabel");
const dateLabel = document.getElementById("dateLabel");
const taskChip = document.getElementById("taskChip");
const palettePopover = document.getElementById("palettePopover");
const clockPopover = document.getElementById("clockPopover");
const appButton = document.getElementById("appButton");
const closeTodo = document.getElementById("closeTodo");
const clearTodos = document.getElementById("clearTodos");
const carryTodos = document.getElementById("carryTodos");
const formatButton = document.getElementById("formatButton");
const paletteButton = document.getElementById("paletteButton");
const clockButton = document.getElementById("clockButton");
const fullscreenButton = document.getElementById("fullscreenButton");
const secondsToggle = document.getElementById("secondsToggle");
const todoForm = document.getElementById("todoForm");
const todoInput = document.getElementById("todoInput");
const todoList = document.getElementById("todoList");
const completedBox = document.getElementById("completedBox");
const completedList = document.getElementById("completedList");
const todoDate = document.getElementById("todoDate");
const todoCount = document.getElementById("todoCount");
const completedCount = document.getElementById("completedCount");
const selectedDayLabel = document.getElementById("selectedDayLabel");
const prevDay = document.getElementById("prevDay");
const nextDay = document.getElementById("nextDay");
const calendarButton = document.getElementById("calendarButton");
const calendarPopover = document.getElementById("calendarPopover");
const calendarTitle = document.getElementById("calendarTitle");
const calendarSummary = document.getElementById("calendarSummary");
const calendarGrid = document.getElementById("calendarGrid");
const prevCalendarMonth = document.getElementById("prevCalendarMonth");
const nextCalendarMonth = document.getElementById("nextCalendarMonth");
const todayButton = document.getElementById("todayButton");
const yesterdayButton = document.getElementById("yesterdayButton");
const progressPercent = document.getElementById("progressPercent");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
const memoryStats = document.getElementById("memoryStats");
const toast = document.getElementById("toast");

const STORAGE_KEY = "aesthetic-flip-clock-db";
const API_STATE_URL = "/api/state";
const FILE_BACKED_STATE = /* TASK_STATE_START */ {
  "theme": "lavender",
  "is24Hour": false,
  "showSeconds": false,
  "days": {},
  "logs": []
} /* TASK_STATE_END */;
const defaultState = {
  theme: "lavender",
  is24Hour: false,
  showSeconds: false,
  days: {},
  logs: []
};

let state = clone(defaultState);
let selectedDate = todayKey();
let renderedValue = "";
let timerId = 0;
let toastId = 0;
let calendarViewDate = parseDateKey(selectedDate);
let fileStorageEnabled = false;

function clone(value) {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function two(value) {
  return String(Math.floor(value)).padStart(2, "0");
}

function dateKey(date) {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function todayKey() {
  return dateKey(new Date());
}

function parseDateKey(key) {
  const [year, month, day] = String(key).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function isDateKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key))) return false;
  return dateKey(parseDateKey(key)) === key;
}

function shiftDateKey(key, amount) {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + amount);
  return dateKey(date);
}

function yesterdayKey() {
  return shiftDateKey(todayKey(), -1);
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readBrowserState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeBrowserState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    showToast("Browser save is full or blocked.");
  }
}

function dayHasMemory(day) {
  return Boolean(day?.active?.length || day?.completed?.length);
}

function hasSavedMemory(savedState) {
  return Boolean(
    savedState?.logs?.length ||
    Object.values(savedState?.days || {}).some((day) => dayHasMemory(day))
  );
}

function normalizeTodo(todo, completed) {
  if (!todo || typeof todo.text !== "string") return null;

  const normalized = {
    id: todo.id || makeId(),
    text: todo.text,
    createdAt: todo.createdAt || new Date().toISOString()
  };

  if (todo.completedAt || completed) normalized.completedAt = todo.completedAt || new Date().toISOString();
  if (todo.carriedFrom) normalized.carriedFrom = todo.carriedFrom;
  if (todo.originalId) normalized.originalId = todo.originalId;
  return normalized;
}

function normalizeDay(day = {}) {
  return {
    active: Array.isArray(day.active) ? day.active.map((todo) => normalizeTodo(todo, false)).filter(Boolean) : [],
    completed: Array.isArray(day.completed) ? day.completed.map((todo) => normalizeTodo(todo, true)).filter(Boolean) : [],
    note: typeof day.note === "string" ? day.note : "",
    createdAt: day.createdAt || new Date().toISOString(),
    updatedAt: day.updatedAt || day.createdAt || new Date().toISOString()
  };
}

function normalizeState(savedState = {}) {
  const normalized = { ...clone(defaultState), ...savedState };
  normalized.days = {};
  Object.entries(savedState.days || {}).forEach(([key, day]) => {
    if (isDateKey(key)) normalized.days[key] = normalizeDay(day);
  });
  normalized.logs = Array.isArray(savedState.logs) ? savedState.logs.slice(-1000) : [];
  return normalized;
}

async function loadDatabase() {
  try {
    const response = await fetch(API_STATE_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("File storage unavailable");

    const fileSaved = normalizeState(await response.json());
    const browserSaved = normalizeState(readBrowserState());
    const shouldMigrateBrowserTasks = !hasSavedMemory(fileSaved) && hasSavedMemory(browserSaved);
    state = shouldMigrateBrowserTasks ? browserSaved : fileSaved;
    fileStorageEnabled = true;
    writeBrowserState();
    if (shouldMigrateBrowserTasks) saveDatabase();
  } catch {
    const browserSaved = readBrowserState();
    state = normalizeState(Object.keys(browserSaved).length ? browserSaved : FILE_BACKED_STATE);
  }

  selectedDate = todayKey();
  ensureDay(selectedDate);
}

function saveDatabase() {
  writeBrowserState();
  if (!fileStorageEnabled) return;

  fetch(API_STATE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state)
  }).catch(() => {
    fileStorageEnabled = false;
    showToast("File save paused. Browser save is still active.");
  });
}

function logAction(type, date, details = {}) {
  state.logs.push({ type, date, at: new Date().toISOString(), ...details });
  state.logs = state.logs.slice(-1000);
}

function ensureDay(key = todayKey()) {
  const safeKey = isDateKey(key) ? key : todayKey();
  if (!state.days[safeKey]) {
    state.days[safeKey] = normalizeDay();
    logAction("day-created", safeKey);
    saveDatabase();
  }

  return state.days[safeKey];
}

function ensureToday() {
  ensureDay(todayKey());
}

function touchDay(key) {
  ensureDay(key).updatedAt = new Date().toISOString();
}

function currentDay() {
  return ensureDay(selectedDate);
}

function todayDay() {
  return ensureDay(todayKey());
}

function clockGroups() {
  const now = new Date();
  let hours = now.getHours();
  periodLabel.textContent = hours >= 12 ? "PM" : "AM";

  if (!state.is24Hour) {
    hours = hours % 12 || 12;
  } else {
    periodLabel.textContent = "";
  }

  const groups = [two(hours), two(now.getMinutes())];
  if (state.showSeconds) groups.push(two(now.getSeconds()));
  return groups;
}

function buildClock(groups) {
  timeDisplay.innerHTML = "";

  groups.forEach((group, groupIndex) => {
    const block = document.createElement("section");
    block.className = groupIndex === 2 ? "time-block second-block" : "time-block";
    block.dataset.value = group;

    const value = document.createElement("span");
    value.className = "block-value";
    value.textContent = group;
    block.appendChild(value);

    if (groupIndex === 0) block.appendChild(periodLabel);
    timeDisplay.appendChild(block);
  });

  clockCard.classList.toggle("has-seconds", groups.length === 3);
}

function updateClock() {
  ensureToday();
  const groups = clockGroups();
  const nextValue = groups.join(":");

  if (renderedValue.split(":").length !== groups.length) {
    buildClock(groups);
  } else {
    timeDisplay.querySelectorAll(".time-block").forEach((block, index) => {
      const next = groups[index];
      if (block.dataset.value !== next) {
        block.dataset.value = next;
        block.querySelector(".block-value").textContent = next;
        block.classList.remove("tick");
        requestAnimationFrame(() => block.classList.add("tick"));
      }
    });
  }

  renderedValue = nextValue;
  dateLabel.textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
  updateTaskChip();
  scheduleTick();
}

function scheduleTick() {
  window.clearTimeout(timerId);
  timerId = window.setTimeout(updateClock, 1000 - (Date.now() % 1000) + 18);
}

function formatFullDate(key) {
  return parseDateKey(key).toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function formatShortDate(key) {
  return parseDateKey(key).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric"
  });
}

function relativeDayName(key) {
  if (key === todayKey()) return "Today";
  if (key === yesterdayKey()) return "Yesterday";
  return parseDateKey(key).toLocaleDateString(undefined, { weekday: "long" });
}

function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function taskCountForDate(key) {
  const day = state.days[key];
  return day ? day.active.length + day.completed.length : 0;
}

function monthTaskStats(year, monthIndex) {
  const monthPrefix = `${year}-${two(monthIndex + 1)}-`;
  return Object.entries(state.days).reduce(
    (stats, [key, day]) => {
      if (!key.startsWith(monthPrefix)) return stats;
      if (dayHasMemory(day)) stats.days += 1;
      stats.active += day.active.length;
      stats.completed += day.completed.length;
      return stats;
    },
    { days: 0, active: 0, completed: 0 }
  );
}

function monthTitle(date) {
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function updateTaskChip() {
  const remaining = todayDay().active.length;
  taskChip.textContent = remaining === 1 ? "1 task left today" : `${remaining} tasks left today`;
}

function completionStats(day) {
  const active = day.active.length;
  const completed = day.completed.length;
  const total = active + completed;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  return { active, completed, total, percent };
}

function totalMemoryStats() {
  return Object.values(state.days).reduce(
    (totals, day) => {
      if (dayHasMemory(day)) totals.days += 1;
      totals.active += day.active.length;
      totals.completed += day.completed.length;
      return totals;
    },
    { days: 0, active: 0, completed: 0 }
  );
}

function renderCalendar() {
  const year = calendarViewDate.getFullYear();
  const month = calendarViewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const leadingDays = firstDay.getDay();
  const totalDays = daysInMonth(year, month);
  const stats = monthTaskStats(year, month);

  calendarTitle.textContent = monthTitle(calendarViewDate);
  calendarSummary.textContent = `${stats.days} saved days - ${stats.completed} done - ${stats.active} open`;
  calendarGrid.innerHTML = "";

  for (let index = 0; index < leadingDays; index += 1) {
    const empty = document.createElement("span");
    empty.className = "calendar-empty";
    calendarGrid.appendChild(empty);
  }

  for (let dayNumber = 1; dayNumber <= totalDays; dayNumber += 1) {
    const key = dateKey(new Date(year, month, dayNumber));
    const count = taskCountForDate(key);
    const button = document.createElement("button");
    button.className = "calendar-day";
    if (key === selectedDate) button.classList.add("active");
    if (key === todayKey()) button.classList.add("today");
    if (count) button.classList.add("has-tasks");
    button.type = "button";
    button.innerHTML = `
      <span>${dayNumber}</span>
      ${count ? `<small>${count}</small>` : ""}
    `;
    button.addEventListener("click", () => {
      selectDay(key, true);
      setCalendarOpen(false);
    });
    calendarGrid.appendChild(button);
  }
}

function renderTodos() {
  const day = currentDay();
  const stats = completionStats(day);
  const memory = totalMemoryStats();

  selectedDayLabel.textContent = selectedDate === todayKey() ? "Today" : formatFullDate(selectedDate);
  todoDate.textContent = `${relativeDayName(selectedDate)} - ${formatFullDate(selectedDate)}`;
  todoCount.textContent = stats.total ? `${stats.active} left of ${stats.total}` : "No tasks yet";
  completedCount.textContent = String(stats.completed);
  progressPercent.textContent = `${stats.percent}%`;
  progressFill.style.width = `${stats.percent}%`;
  progressText.textContent = stats.total ? `${stats.completed} of ${stats.total} done` : "No tasks yet";
  memoryStats.textContent = `${memory.days} saved days - ${memory.completed} done - ${memory.active} open`;
  todoInput.placeholder = selectedDate === todayKey() ? "Add something for today" : `Add task for ${formatShortDate(selectedDate)}`;
  carryTodos.disabled = !state.days[shiftDateKey(selectedDate, -1)]?.active?.length;

  updateTaskChip();
  renderTaskLists(day);
  renderCalendar();
}

function renderTaskLists(day) {
  todoList.innerHTML = day.active.length ? "" : '<li class="empty">Nothing open for this day.</li>';
  completedList.innerHTML = day.completed.length ? "" : '<li class="empty">Nothing completed yet.</li>';

  day.active.forEach((todo) => todoList.appendChild(todoElement(todo, false)));
  day.completed.forEach((todo) => completedList.appendChild(todoElement(todo, true)));
  if (day.completed.length && !completedBox.open) completedBox.open = true;
}

function todoElement(todo, completed) {
  const item = document.createElement("li");
  item.className = "todo-item";
  item.innerHTML = `
    <button class="check-button" type="button" aria-label="${completed ? "Move back to active" : "Mark complete"}">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12.5 9.2 17 19 7"></path>
      </svg>
    </button>
    <span>${escapeHtml(todo.text)}</span>
    <button class="delete-button" type="button" aria-label="Delete">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6h16"></path>
        <path d="M9 6V4h6v2"></path>
        <path d="m7 6 .8 14h8.4L17 6"></path>
        <path d="M10.5 10.5v5.8"></path>
        <path d="M13.5 10.5v5.8"></path>
      </svg>
    </button>
  `;

  item.querySelector(".check-button").addEventListener("click", () => {
    completed ? restoreTodo(todo.id) : completeTodo(todo.id);
  });
  item.querySelector(".delete-button").addEventListener("click", () => deleteTodo(todo.id, completed));
  return item;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function setCalendarOpen(open) {
  calendarPopover.classList.toggle("open", open);
  calendarButton.setAttribute("aria-expanded", String(open));
  if (open) {
    calendarViewDate = parseDateKey(selectedDate);
    renderCalendar();
  }
}

function selectDay(key, shouldFocus = false) {
  if (!isDateKey(key)) return;
  selectedDate = key;
  calendarViewDate = parseDateKey(selectedDate);
  ensureDay(selectedDate);
  renderTodos();
  if (shouldFocus) focusTodoInput();
}

function addTodo(text) {
  const clean = text.trim();
  if (!clean) return;

  const day = currentDay();
  const todo = { id: makeId(), text: clean, createdAt: new Date().toISOString() };
  day.active.unshift(todo);
  touchDay(selectedDate);
  logAction("add", selectedDate, { text: clean });
  saveDatabase();
  renderTodos();
}

function completeTodo(id) {
  const day = currentDay();
  const index = day.active.findIndex((todo) => todo.id === id);
  if (index < 0) return;

  const [todo] = day.active.splice(index, 1);
  todo.completedAt = new Date().toISOString();
  day.completed.unshift(todo);
  touchDay(selectedDate);
  logAction("complete", selectedDate, { text: todo.text });
  saveDatabase();
  renderTodos();
}

function restoreTodo(id) {
  const day = currentDay();
  const index = day.completed.findIndex((todo) => todo.id === id);
  if (index < 0) return;

  const [todo] = day.completed.splice(index, 1);
  delete todo.completedAt;
  day.active.unshift(todo);
  touchDay(selectedDate);
  logAction("restore", selectedDate, { text: todo.text });
  saveDatabase();
  renderTodos();
}

function deleteTodo(id, completed) {
  const day = currentDay();
  const list = completed ? day.completed : day.active;
  const index = list.findIndex((todo) => todo.id === id);
  if (index < 0) return;

  const [todo] = list.splice(index, 1);
  touchDay(selectedDate);
  logAction("delete", selectedDate, { text: todo.text });
  saveDatabase();
  renderTodos();
}

function deleteAllTodos() {
  const day = currentDay();
  const deletedCount = day.active.length + day.completed.length;
  if (!deletedCount) {
    focusTodoInput();
    return;
  }

  day.active = [];
  day.completed = [];
  touchDay(selectedDate);
  logAction("delete-all", selectedDate, { count: deletedCount });
  saveDatabase();
  renderTodos();
  showToast(`Deleted ${deletedCount} tasks from ${relativeDayName(selectedDate)}`);
  focusTodoInput();
}

function carryOverTodos() {
  const sourceKey = shiftDateKey(selectedDate, -1);
  const sourceDay = state.days[sourceKey];
  if (!sourceDay?.active?.length) {
    showToast("No unfinished tasks to carry over.");
    return;
  }

  const targetDay = currentDay();
  const existingText = new Set([...targetDay.active, ...targetDay.completed].map((todo) => todo.text.toLowerCase()));
  const carried = sourceDay.active
    .filter((todo) => !existingText.has(todo.text.toLowerCase()))
    .map((todo) => ({
      id: makeId(),
      text: todo.text,
      createdAt: new Date().toISOString(),
      carriedFrom: sourceKey,
      originalId: todo.id
    }));

  if (!carried.length) {
    showToast("Those tasks are already on this day.");
    return;
  }

  targetDay.active.unshift(...carried);
  touchDay(selectedDate);
  logAction("carry-over", selectedDate, { from: sourceKey, count: carried.length });
  saveDatabase();
  renderTodos();
  showToast(`Carried over ${carried.length} tasks`);
}

function syncUi() {
  app.dataset.theme = state.theme;
  formatButton.textContent = state.is24Hour ? "12h" : "24h";
  secondsToggle.checked = state.showSeconds;

  document.querySelectorAll(".swatch").forEach((swatch) => {
    swatch.classList.toggle("active", swatch.dataset.theme === state.theme);
  });
}

function togglePopover(popover) {
  const isOpen = popover.classList.contains("open");
  palettePopover.classList.remove("open");
  clockPopover.classList.remove("open");
  if (!isOpen) popover.classList.add("open");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastId);
  toastId = window.setTimeout(() => toast.classList.remove("show"), 2200);
}

function focusTodoInput() {
  requestAnimationFrame(() => {
    todoInput.focus();
    todoInput.select();
  });
}

function pressClock() {
  clockCard.classList.remove("press");
  requestAnimationFrame(() => clockCard.classList.add("press"));
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      app.classList.add("fullscreen-active");
    } else {
      await document.exitFullscreen();
      app.classList.remove("fullscreen-active");
    }
  } catch {
    app.classList.toggle("fullscreen-active");
    showToast("Browser blocked real fullscreen, using clean view");
  }
}

async function exitFullscreenView() {
  if (!document.fullscreenElement && !app.classList.contains("fullscreen-active")) return;

  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    }
  } finally {
    app.classList.remove("fullscreen-active");
  }
}

function isTypingTarget(target) {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable;
}

appButton.addEventListener("click", () => {
  app.classList.add("todo-open");
  palettePopover.classList.remove("open");
  clockPopover.classList.remove("open");
  renderTodos();
  focusTodoInput();
});

closeTodo.addEventListener("click", () => {
  app.classList.remove("todo-open");
});

clearTodos.addEventListener("click", deleteAllTodos);
carryTodos.addEventListener("click", carryOverTodos);
paletteButton.addEventListener("click", () => togglePopover(palettePopover));
clockButton.addEventListener("click", () => togglePopover(clockPopover));
prevDay.addEventListener("click", () => selectDay(shiftDateKey(selectedDate, -1), true));
nextDay.addEventListener("click", () => selectDay(shiftDateKey(selectedDate, 1), true));
todayButton.addEventListener("click", () => selectDay(todayKey(), true));
yesterdayButton.addEventListener("click", () => selectDay(yesterdayKey(), true));
calendarButton.addEventListener("click", () => setCalendarOpen(!calendarPopover.classList.contains("open")));
prevCalendarMonth.addEventListener("click", () => {
  calendarViewDate = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() - 1, 1);
  renderCalendar();
});
nextCalendarMonth.addEventListener("click", () => {
  calendarViewDate = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() + 1, 1);
  renderCalendar();
});

formatButton.addEventListener("click", () => {
  state.is24Hour = !state.is24Hour;
  renderedValue = "";
  saveDatabase();
  syncUi();
  updateClock();
});

secondsToggle.addEventListener("change", () => {
  state.showSeconds = secondsToggle.checked;
  renderedValue = "";
  saveDatabase();
  syncUi();
  updateClock();
});

document.querySelectorAll(".swatch").forEach((button) => {
  button.addEventListener("click", () => {
    state.theme = button.dataset.theme;
    saveDatabase();
    syncUi();
  });
});

todoForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = todoInput.value;
  todoInput.value = "";
  addTodo(value);
  focusTodoInput();
});

fullscreenButton.addEventListener("click", toggleFullscreen);
clockCard.addEventListener("click", pressClock);

document.addEventListener("dblclick", (event) => {
  if (event.button !== 0) return;
  const target = event.target;
  if (target instanceof Element && target.closest("button, input, textarea, summary, .todo-panel, .popover")) return;

  if (document.fullscreenElement || app.classList.contains("fullscreen-active")) {
    exitFullscreenView();
  } else {
    toggleFullscreen();
  }
});

document.addEventListener("click", (event) => {
  const target = event.target;
  if (target instanceof Element && target.closest(".calendar-popover, .calendar-toggle")) return;
  setCalendarOpen(false);
});

document.addEventListener("fullscreenchange", () => {
  app.classList.toggle("fullscreen-active", Boolean(document.fullscreenElement));
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (key === "escape") {
    palettePopover.classList.remove("open");
    clockPopover.classList.remove("open");
    setCalendarOpen(false);
    app.classList.remove("todo-open");
  }

  if (key === "f" && !isTypingTarget(event.target)) {
    event.preventDefault();
    if (document.fullscreenElement || app.classList.contains("fullscreen-active")) {
      exitFullscreenView();
    } else {
      toggleFullscreen();
    }
  }

  if (app.classList.contains("todo-open") && !isTypingTarget(event.target)) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectDay(shiftDateKey(selectedDate, -1));
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectDay(shiftDateKey(selectedDate, 1));
    }
  }
});

async function startApp() {
  await loadDatabase();
  syncUi();
  renderTodos();
  updateClock();
}

startApp();
