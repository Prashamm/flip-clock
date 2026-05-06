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
const formatButton = document.getElementById("formatButton");
const paletteButton = document.getElementById("paletteButton");
const clockButton = document.getElementById("clockButton");
const fullscreenButton = document.getElementById("fullscreenButton");
const secondsToggle = document.getElementById("secondsToggle");
const todoForm = document.getElementById("todoForm");
const todoInput = document.getElementById("todoInput");
const todoList = document.getElementById("todoList");
const completedList = document.getElementById("completedList");
const todoDate = document.getElementById("todoDate");
const todoCount = document.getElementById("todoCount");
const completedCount = document.getElementById("completedCount");
const toast = document.getElementById("toast");

const STORAGE_KEY = "aesthetic-flip-clock-db";
const defaultState = {
  theme: "lavender",
  is24Hour: false,
  showSeconds: false,
  days: {},
  logs: []
};

let state = structuredClone(defaultState);
let renderedValue = "";
let timerId = 0;
let toastId = 0;

function todayKey() {
  return new Date().toLocaleDateString("en-CA");
}

function loadDatabase() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    state = { ...structuredClone(defaultState), ...saved };
  } catch {
    state = structuredClone(defaultState);
  }

  ensureToday();
}

function saveDatabase() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function ensureToday() {
  const key = todayKey();
  if (!state.days[key]) {
    state.days[key] = { active: [], completed: [] };
    state.logs.push({ type: "daily-reset", date: key, at: new Date().toISOString() });
    saveDatabase();
  }
}

function two(value) {
  return String(Math.floor(value)).padStart(2, "0");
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

function currentDay() {
  ensureToday();
  return state.days[todayKey()];
}

function updateTaskChip() {
  const remaining = currentDay().active.length;
  taskChip.textContent = remaining === 1 ? "1 task left" : `${remaining} tasks left`;
}

function renderTodos() {
  const day = currentDay();
  todoDate.textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric"
  });
  todoCount.textContent = `${day.active.length} left`;
  completedCount.textContent = String(day.completed.length);
  updateTaskChip();

  todoList.innerHTML = "";
  completedList.innerHTML = day.completed.length ? "" : '<li class="empty">Nothing completed yet.</li>';

  day.active.forEach((todo) => todoList.appendChild(todoElement(todo, false)));
  day.completed.forEach((todo) => completedList.appendChild(todoElement(todo, true)));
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
  return text.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function addTodo(text) {
  const clean = text.trim();
  if (!clean) return;

  const day = currentDay();
  const todo = { id: crypto.randomUUID(), text: clean, createdAt: new Date().toISOString() };
  day.active.unshift(todo);
  state.logs.push({ type: "add", date: todayKey(), text: clean, at: todo.createdAt });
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
  state.logs.push({ type: "complete", date: todayKey(), text: todo.text, at: todo.completedAt });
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
  state.logs.push({ type: "restore", date: todayKey(), text: todo.text, at: new Date().toISOString() });
  saveDatabase();
  renderTodos();
}

function deleteTodo(id, completed) {
  const day = currentDay();
  const list = completed ? day.completed : day.active;
  const index = list.findIndex((todo) => todo.id === id);
  if (index < 0) return;

  const [todo] = list.splice(index, 1);
  state.logs.push({ type: "delete", date: todayKey(), text: todo.text, at: new Date().toISOString() });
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
  state.logs.push({ type: "delete-all", date: todayKey(), count: deletedCount, at: new Date().toISOString() });
  saveDatabase();
  renderTodos();
  showToast("Deleted all today's tasks");
  focusTodoInput();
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
  focusTodoInput();
});

closeTodo.addEventListener("click", () => {
  app.classList.remove("todo-open");
});

clearTodos.addEventListener("click", deleteAllTodos);
paletteButton.addEventListener("click", () => togglePopover(palettePopover));
clockButton.addEventListener("click", () => togglePopover(clockPopover));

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
  if (target instanceof Element && target.closest("button, input, summary, .todo-panel, .popover")) return;

  if (document.fullscreenElement || app.classList.contains("fullscreen-active")) {
    exitFullscreenView();
  } else {
    toggleFullscreen();
  }
});

document.addEventListener("fullscreenchange", () => {
  app.classList.toggle("fullscreen-active", Boolean(document.fullscreenElement));
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (key === "escape") {
    palettePopover.classList.remove("open");
    clockPopover.classList.remove("open");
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
});

loadDatabase();
syncUi();
renderTodos();
updateClock();
