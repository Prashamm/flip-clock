const elements = {
  textDisplay: document.querySelector("#textDisplay"),
  typingInput: document.querySelector("#typingInput"),
  wpmValue: document.querySelector("#wpmValue"),
  accuracyValue: document.querySelector("#accuracyValue"),
  timeValue: document.querySelector("#timeValue"),
  restartButton: document.querySelector("#restartButton"),
  customTime: document.querySelector("#customTime"),
  difficultyButtons: document.querySelectorAll("[data-difficulty]"),
  timeButtons: document.querySelectorAll("[data-time]"),
  mistakeList: document.querySelector("#mistakeList"),
  themeToggle: document.querySelector("#themeToggle"),
  themeLabel: document.querySelector("#themeLabel"),
  themeIcon: document.querySelector(".theme-icon"),
  statusBadge: document.querySelector("#statusBadge"),
  summaryText: document.querySelector("#summaryText"),
  wpmChart: document.querySelector("#wpmChart"),
};

const wordBanks = {
  easy: [
    "sun", "blue", "walk", "home", "fresh", "light", "river", "happy", "green", "simple",
    "chair", "dream", "music", "paper", "garden", "quiet", "smile", "window", "morning", "soft"
  ],
  medium: [
    "Typing with steady rhythm helps build confidence and speed over time.",
    "A focused mind can turn ordinary practice into a smooth daily ritual.",
    "Clear feedback makes every keystroke useful during a timed challenge.",
    "Small improvements stack quickly when the session stays calm and precise.",
    "Modern tools should feel responsive, readable, and easy to trust."
  ],
  hard: [
    "Precision matters: 42 samples, 7 edge-cases, and one stubborn typo can skew results.",
    "Engineers debug asynchronous timers, nested state, and cross-browser input quirks daily.",
    "A well-tuned interface balances contrast, latency, accessibility, and measurable feedback.",
    "Complex phrases like micro-optimization, queue-based updates, and v2.8.14 demand focus.",
    "When punctuation appears - commas, semicolons; quotes, numbers, and symbols - accuracy shifts."
  ],
};

const state = {
  selectedDifficulty: "easy",
  selectedDuration: 30,
  timeLeft: 30,
  totalTyped: 0,
  correctTyped: 0,
  mistakes: {},
  wpmHistory: [],
  generatedText: "",
  timerId: null,
  elapsedSeconds: 0,
  isRunning: false,
  isFinished: false,
};

let wpmChart;

function getRandomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function generateTypingText(difficulty) {
  if (difficulty === "easy") {
    return Array.from({ length: 46 }, () => getRandomItem(wordBanks.easy)).join(" ");
  }

  const sentenceCount = difficulty === "medium" ? 5 : 6;
  return Array.from({ length: sentenceCount }, () => getRandomItem(wordBanks[difficulty])).join(" ");
}

function renderText() {
  const inputValue = elements.typingInput.value;
  const characters = state.generatedText.split("");

  elements.textDisplay.innerHTML = characters
    .map((character, index) => {
      let className = "";

      if (index < inputValue.length) {
        className = inputValue[index] === character ? "correct" : "incorrect";
      } else if (index === inputValue.length && !state.isFinished) {
        className = "current";
      }

      const safeCharacter = character === " " ? "&nbsp;" : escapeHtml(character);
      return `<span class="${className}">${safeCharacter}</span>`;
    })
    .join("");
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function calculateWpm() {
  const elapsedMinutes = Math.max(state.elapsedSeconds, 1) / 60;
  return Math.round((state.totalTyped / 5) / elapsedMinutes);
}

function calculateAccuracy() {
  if (state.totalTyped === 0) {
    return 100;
  }

  return Math.round((state.correctTyped / state.totalTyped) * 100);
}

function updateMetrics() {
  elements.wpmValue.textContent = calculateWpm();
  elements.accuracyValue.textContent = `${calculateAccuracy()}%`;
  elements.timeValue.textContent = `${state.timeLeft}s`;
}

function updateTypingStats() {
  const inputValue = elements.typingInput.value;
  const previousMistakes = {};

  state.totalTyped = inputValue.length;
  state.correctTyped = 0;
  state.mistakes = previousMistakes;

  for (let index = 0; index < inputValue.length; index += 1) {
    const typedCharacter = inputValue[index];
    const expectedCharacter = state.generatedText[index];

    if (typedCharacter === expectedCharacter) {
      state.correctTyped += 1;
    } else {
      const key = expectedCharacter === " " ? "space" : expectedCharacter;
      state.mistakes[key] = (state.mistakes[key] || 0) + 1;
    }
  }
}

function startTimer() {
  if (state.isRunning || state.isFinished) {
    return;
  }

  state.isRunning = true;
  setStatus("running");

  state.timerId = setInterval(() => {
    state.elapsedSeconds += 1;
    state.timeLeft -= 1;
    recordWpmPoint();
    updateMetrics();
    updateChart();

    if (state.timeLeft <= 0) {
      endTest();
    }
  }, 1000);
}

function recordWpmPoint() {
  state.wpmHistory.push({
    second: state.elapsedSeconds,
    wpm: calculateWpm(),
  });
}

function endTest() {
  clearInterval(state.timerId);
  state.timerId = null;
  state.isRunning = false;
  state.isFinished = true;
  state.timeLeft = 0;
  elements.typingInput.disabled = true;
  renderText();
  updateMetrics();
  updateMistakeList();
  setStatus("finished");
  elements.summaryText.textContent = `Finished at ${calculateWpm()} WPM with ${calculateAccuracy()}% accuracy across ${state.totalTyped} characters.`;
}

function resetTest() {
  clearInterval(state.timerId);
  state.generatedText = generateTypingText(state.selectedDifficulty);
  state.timeLeft = state.selectedDuration;
  state.totalTyped = 0;
  state.correctTyped = 0;
  state.mistakes = {};
  state.wpmHistory = [];
  state.elapsedSeconds = 0;
  state.timerId = null;
  state.isRunning = false;
  state.isFinished = false;

  elements.typingInput.value = "";
  elements.typingInput.disabled = false;
  elements.typingInput.placeholder = "Start typing to begin...";
  elements.summaryText.textContent = "Press any key in the input to start. Use Esc or Tab to restart.";

  renderText();
  updateMetrics();
  updateMistakeList();
  setStatus("ready");
  updateChart();
  elements.typingInput.focus();
}

function updateMistakeList() {
  const mistakes = Object.entries(state.mistakes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  if (mistakes.length === 0) {
    elements.mistakeList.innerHTML = '<p class="empty-state">Mistakes will appear here as you type.</p>';
    return;
  }

  const highestCount = mistakes[0][1];
  elements.mistakeList.innerHTML = mistakes
    .map(([character, count]) => {
      const width = Math.max(10, Math.round((count / highestCount) * 100));
      return `
        <div class="mistake-item">
          <span class="mistake-key">${escapeHtml(character)}</span>
          <span class="mistake-bar"><span style="width: ${width}%"></span></span>
          <span class="mistake-count">${count}</span>
        </div>
      `;
    })
    .join("");
}

function setStatus(status) {
  const labels = {
    ready: "Ready",
    running: "Live",
    finished: "Done",
  };

  elements.statusBadge.className = `status-badge ${status === "ready" ? "" : status}`;
  elements.statusBadge.textContent = labels[status];
}

function initializeChart() {
  const chartContext = elements.wpmChart.getContext("2d");

  wpmChart = new Chart(chartContext, {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label: "WPM",
        data: [],
        borderColor: "#2563eb",
        backgroundColor: "rgba(37, 99, 235, 0.12)",
        borderWidth: 3,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.38,
        fill: true,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          displayColors: false,
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: "#7b8496",
            maxTicksLimit: 6,
          },
        },
        y: {
          beginAtZero: true,
          grid: {
            color: "rgba(123, 132, 150, 0.18)",
          },
          ticks: {
            color: "#7b8496",
            precision: 0,
          },
        },
      },
    },
  });
}

function updateChart() {
  wpmChart.data.labels = state.wpmHistory.map((point) => `${point.second}s`);
  wpmChart.data.datasets[0].data = state.wpmHistory.map((point) => point.wpm);
  wpmChart.data.datasets[0].borderColor = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  wpmChart.update();
}

function setDifficulty(difficulty) {
  state.selectedDifficulty = difficulty;
  elements.difficultyButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.difficulty === difficulty);
  });
  resetTest();
}

function setDuration(duration) {
  const safeDuration = Math.min(Math.max(Number(duration) || 30, 10), 300);
  state.selectedDuration = safeDuration;
  state.timeLeft = safeDuration;

  elements.timeButtons.forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.time) === safeDuration);
  });

  if (![30, 60].includes(safeDuration)) {
    elements.customTime.value = safeDuration;
  }

  resetTest();
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("typing-test-theme", theme);

  const isDark = theme === "dark";
  elements.themeLabel.textContent = isDark ? "Light" : "Dark";
  elements.themeIcon.textContent = isDark ? "L" : "D";
  document.querySelector('meta[name="theme-color"]').setAttribute("content", isDark ? "#10131a" : "#f6f7fb");

  if (wpmChart) {
    updateChart();
  }
}

function bindEvents() {
  elements.typingInput.addEventListener("input", () => {
    if (state.isFinished) {
      return;
    }

    startTimer();
    updateTypingStats();
    renderText();
    updateMetrics();
    updateMistakeList();

    if (elements.typingInput.value.length >= state.generatedText.length) {
      endTest();
    }
  });

  elements.restartButton.addEventListener("click", resetTest);

  elements.difficultyButtons.forEach((button) => {
    button.addEventListener("click", () => setDifficulty(button.dataset.difficulty));
  });

  elements.timeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      elements.customTime.value = "";
      setDuration(Number(button.dataset.time));
    });
  });

  elements.customTime.addEventListener("change", () => {
    setDuration(elements.customTime.value);
  });

  elements.themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      resetTest();
    }
  });
}

function initializeApp() {
  const savedTheme = localStorage.getItem("typing-test-theme") || "light";
  applyTheme(savedTheme);
  initializeChart();
  bindEvents();
  resetTest();
}

initializeApp();
