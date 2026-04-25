const STORAGE_KEY = "interview-prep-tracker:v1";
const THEME_KEY = "interview-prep-theme";

const state = {
  questions: [],
  goal: 25,
  theme: "light",
  editingId: null,
};

const form = document.getElementById("questionForm");
const formTitle = document.getElementById("formTitle");
const questionIdInput = document.getElementById("questionId");
const titleInput = document.getElementById("titleInput");
const topicInput = document.getElementById("topicInput");
const descriptionInput = document.getElementById("descriptionInput");
const notesInput = document.getElementById("notesInput");
const cancelEditButton = document.getElementById("cancelEditButton");
const saveButton = document.getElementById("saveButton");
const searchInput = document.getElementById("searchInput");
const filterInput = document.getElementById("filterInput");
const questionList = document.getElementById("questionList");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
const progressPercent = document.getElementById("progressPercent");
const solvedCount = document.getElementById("solvedCount");
const streakCount = document.getElementById("streakCount");
const todayCount = document.getElementById("todayCount");
const goalInput = document.getElementById("goalInput");
const exportButton = document.getElementById("exportButton");
const themeToggle = document.getElementById("themeToggle");
const themeLabel = document.getElementById("themeLabel");
const template = document.getElementById("questionCardTemplate");

const topicCountElements = {
  HTML: document.getElementById("topicCountHTML"),
  CSS: document.getElementById("topicCountCSS"),
  JavaScript: document.getElementById("topicCountJavaScript"),
  SQL: document.getElementById("topicCountSQL"),
};

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  const savedTheme = localStorage.getItem(THEME_KEY);

  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      state.questions = Array.isArray(parsed.questions) ? parsed.questions : [];
      state.goal = Number.isFinite(parsed.goal) && parsed.goal > 0 ? parsed.goal : 25;
    } catch (error) {
      console.error("Failed to parse saved tracker data", error);
    }
  }

  if (savedTheme === "dark" || savedTheme === "light") {
    state.theme = savedTheme;
  }

  goalInput.value = state.goal;
  applyTheme();
}

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      questions: state.questions,
      goal: state.goal,
    }),
  );
}

function saveTheme() {
  localStorage.setItem(THEME_KEY, state.theme);
}

function getTodayKey() {
  return toLocalDateKey(new Date());
}

function toLocalDateKey(dateLike) {
  const date = new Date(dateLike);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(dateString) {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(dateString));
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `q-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function calculateStreak() {
  const uniqueDays = [...new Set(state.questions.map((question) => toLocalDateKey(question.createdAt)))].sort();

  if (uniqueDays.length === 0) {
    return 0;
  }

  let streak = 0;
  let cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  for (let index = uniqueDays.length - 1; index >= 0; index -= 1) {
    const day = new Date(`${uniqueDays[index]}T00:00:00`);
    const diff = Math.round((cursor - day) / 86400000);

    if (diff === 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }

    if (diff === 1 && streak === 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 2);
      continue;
    }

    break;
  }

  return streak;
}

function updateMetrics() {
  const total = state.questions.length;
  const goal = Math.max(1, state.goal);
  const percent = Math.min(100, Math.round((total / goal) * 100));
  const todayKey = getTodayKey();
  const todayTotal = state.questions.filter((question) => toLocalDateKey(question.createdAt) === todayKey).length;
  const streak = calculateStreak();

  solvedCount.textContent = String(total);
  todayCount.textContent = String(todayTotal);
  streakCount.textContent = `${streak} day${streak === 1 ? "" : "s"}`;
  progressText.textContent = `${total} of ${goal} completed`;
  progressPercent.textContent = `${percent}%`;
  progressFill.style.width = `${percent}%`;

  Object.entries(topicCountElements).forEach(([topic, element]) => {
    element.textContent = String(state.questions.filter((question) => question.topic === topic).length);
  });
}

function getFilteredQuestions() {
  const query = searchInput.value.trim().toLowerCase();
  const topicFilter = filterInput.value;

  return state.questions
    .filter((question) => {
      const matchesTopic = topicFilter === "All" || question.topic === topicFilter;
      const haystack = `${question.title} ${question.description} ${question.notes}`.toLowerCase();
      const matchesSearch = haystack.includes(query);
      return matchesTopic && matchesSearch;
    })
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

function renderQuestions() {
  const filteredQuestions = getFilteredQuestions();
  questionList.innerHTML = "";

  if (filteredQuestions.length === 0) {
    questionList.innerHTML = `
      <div class="empty-state">
        <h4>No matching questions yet</h4>
        <p>Start by adding a solved problem or adjust your search and filter.</p>
      </div>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();

  filteredQuestions.forEach((question) => {
    const clone = template.content.cloneNode(true);
    const card = clone.querySelector(".question-card");

    clone.querySelector(".question-card__topic").textContent = question.topic;
    clone.querySelector(".question-card__title").textContent = question.title;
    clone.querySelector(".question-card__date").textContent = formatDisplayDate(question.updatedAt);
    clone.querySelector(".question-card__description").textContent = question.description;
    clone.querySelector(".question-card__notes p").textContent =
      question.notes.trim() || "No extra notes added yet.";

    clone.querySelector(".question-card__edit").addEventListener("click", () => startEdit(question.id));
    clone.querySelector(".question-card__delete").addEventListener("click", () => deleteQuestion(question.id));

    card.dataset.id = question.id;
    fragment.appendChild(clone);
  });

  questionList.appendChild(fragment);
}

function resetForm() {
  form.reset();
  questionIdInput.value = "";
  topicInput.value = "HTML";
  formTitle.textContent = "Add Solved Question";
  saveButton.textContent = "Save Question";
  cancelEditButton.hidden = true;
  state.editingId = null;
}

function upsertQuestion(event) {
  event.preventDefault();

  const payload = {
    title: titleInput.value.trim(),
    topic: topicInput.value,
    description: descriptionInput.value.trim(),
    notes: notesInput.value.trim(),
  };

  if (!payload.title || !payload.description) {
    return;
  }

  const now = new Date().toISOString();

  if (state.editingId) {
    state.questions = state.questions.map((question) =>
      question.id === state.editingId
        ? { ...question, ...payload, updatedAt: now }
        : question,
    );
  } else {
    state.questions.push({
      id: createId(),
      ...payload,
      createdAt: now,
      updatedAt: now,
    });
  }

  saveState();
  resetForm();
  render();
}

function startEdit(id) {
  const question = state.questions.find((entry) => entry.id === id);

  if (!question) {
    return;
  }

  state.editingId = id;
  questionIdInput.value = id;
  titleInput.value = question.title;
  topicInput.value = question.topic;
  descriptionInput.value = question.description;
  notesInput.value = question.notes;
  formTitle.textContent = "Edit Question";
  saveButton.textContent = "Update Question";
  cancelEditButton.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteQuestion(id) {
  const question = state.questions.find((entry) => entry.id === id);

  if (!question) {
    return;
  }

  const confirmed = window.confirm(`Delete "${question.title}" from your tracker?`);
  if (!confirmed) {
    return;
  }

  state.questions = state.questions.filter((entry) => entry.id !== id);
  saveState();

  if (state.editingId === id) {
    resetForm();
  }

  render();
}

function exportToCsv() {
  if (state.questions.length === 0) {
    window.alert("Add at least one question before exporting.");
    return;
  }

  const headers = ["Title", "Topic", "Description", "Notes", "Created At", "Updated At"];
  const rows = state.questions.map((question) => [
    question.title,
    question.topic,
    question.description,
    question.notes,
    question.createdAt,
    question.updatedAt,
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "interview-preparation-tracker.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function applyTheme() {
  document.body.classList.toggle("dark-theme", state.theme === "dark");
  themeLabel.textContent = state.theme === "dark" ? "Light mode" : "Dark mode";
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  applyTheme();
  saveTheme();
}

function handleGoalChange() {
  const parsedGoal = Number(goalInput.value);
  state.goal = Number.isFinite(parsedGoal) && parsedGoal > 0 ? parsedGoal : 25;
  goalInput.value = state.goal;
  saveState();
  updateMetrics();
}

function render() {
  updateMetrics();
  renderQuestions();
}

form.addEventListener("submit", upsertQuestion);
cancelEditButton.addEventListener("click", resetForm);
searchInput.addEventListener("input", renderQuestions);
filterInput.addEventListener("change", renderQuestions);
goalInput.addEventListener("change", handleGoalChange);
exportButton.addEventListener("click", exportToCsv);
themeToggle.addEventListener("click", toggleTheme);

loadState();
resetForm();
render();
