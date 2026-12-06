"use strict";
const groups = [
  { title: "High-level", file: "data/high-level.json" },
  { title: "Low-level & systems", file: "data/systems.json" },
  { title: "Web & development", file: "data/development.json" }
];
const $ = id => document.getElementById(id);
const ui = Object.fromEntries([
  "status", "round", "category", "progress", "bar", "snippet", "guess-form",
  "answer", "options", "hint", "feedback", "result", "language", "explanation",
  "next", "finished", "summary", "restart"
].map(id => [id, $(id)]));
let questions = [], index = 0, correct = 0;
const normalize = value => value.trim().toLowerCase().replace(/\s+/g, " ");
function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
async function initialize() {
  try {
    const banks = await Promise.all(groups.map(async group => {
      const response = await fetch(group.file);
      if (!response.ok) throw new Error("Could not load " + group.file);
      const bank = await response.json();
      if (!Array.isArray(bank) || !bank.length) throw new Error("Empty question bank");
      return bank.map(question => ({...question, category: group.title}));
    }));
    questions = banks.flat();
    ui.status.hidden = true;
    restart();
  } catch (error) {
    console.error(error);
    ui.status.textContent = "Could not load questions. Please refresh the page.";
  }
}
function restart() {
  index = 0;
  correct = 0;
  ui.finished.hidden = true;
  ui.round.hidden = false;
  render();
}
function render() {
  const question = questions[index];
  ui.category.textContent = question.category;
  ui.progress.textContent = (index + 1) + " / " + questions.length;
  ui.bar.style.width = ((index + 1) / questions.length * 100) + "%";
  ui.snippet.textContent = question.code;
  ui.answer.value = "";
  ui["guess-form"].hidden = false;
  ui.feedback.hidden = true;
  ui.options.replaceChildren();
  ui.options.hidden = true;
  ui.hint.disabled = false;
  ui.hint.textContent = "Need a hint?";
}
ui.hint.addEventListener("click", () => {
  const question = questions[index];
  for (const option of shuffle(question.options)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = option;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      ui.answer.value = option;
      syncOptions();
    });
    ui.options.append(button);
  }
  ui.options.hidden = false;
  ui.hint.disabled = true;
  ui.hint.textContent = "Hint revealed";
  syncOptions();
});
function syncOptions() {
  for (const button of ui.options.children) {
    button.setAttribute("aria-pressed", String(normalize(button.textContent) === normalize(ui.answer.value)));
  }
}
ui.answer.addEventListener("input", syncOptions);
ui["guess-form"].addEventListener("submit", event => {
  event.preventDefault();
  if (ui["guess-form"].hidden) return;
  const guess = normalize(ui.answer.value);
  if (!guess) return;
  const question = questions[index];
  const accepted = [question.language, ...question.aliases].map(normalize);
  const isCorrect = accepted.includes(guess);
  if (isCorrect) correct++;
  ui["guess-form"].hidden = true;
  ui.feedback.hidden = false;
  ui.result.textContent = isCorrect ? "Correct!" : "Not quite!";
  ui.result.className = isCorrect ? "correct" : "incorrect";
  ui.language.textContent = "Language: " + question.language;
  ui.explanation.textContent = question.explanation;
  ui.next.textContent = index + 1 === questions.length ? "See results" : "Next question";
  ui.next.focus();
});
ui.next.addEventListener("click", () => {
  index++;
  if (index >= questions.length) {
    ui.round.hidden = true;
    ui.finished.hidden = false;
    ui.summary.textContent = "You identified " + correct + " of " + questions.length + " code snippets.";
    ui.restart.focus();
  } else {
    render();
    ui.answer.focus();
  }
});
ui.restart.addEventListener("click", restart);
initialize();
