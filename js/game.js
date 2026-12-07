"use strict";
const groups = [
  { id:"high", title:"High-level", file:"data/high-level.json" },
  { id:"systems", title:"Low-level & systems", file:"data/systems.json" },
  { id:"dev", title:"Web & development", file:"data/development.json" }
];
const topics = [
  { id:"basics", title:"Basics & output", color:"#0755a5" },
  { id:"variables", title:"Variables & types", color:"#f57613" },
  { id:"loops", title:"Loops & conditions", color:"#60b537" },
  { id:"functions", title:"Functions", color:"#79449b" },
  { id:"collections", title:"Collections", color:"#00afc1" },
  { id:"classes", title:"Classes & objects", color:"#2865b6" },
  { id:"memory", title:"Memory & systems", color:"#e92532" },
  { id:"web", title:"Web & data", color:"#79449b" }
];
const $ = id => document.getElementById(id);
let bank = [], questions = [], index = 0, correct = 0, currentTopic = "all";
let mode = "topic", randomDeck = [], randomRound = 0, lastRandomId = null;
const normalize = value => value.trim().toLowerCase().replace(/\s+/g," ");
function shuffle(items) {
  const result = [...items];
  for(let i=result.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
function route() {
  const page = location.hash.slice(1);
  const active = ["home","play","settings"].includes(page) ? page : "home";
  document.documentElement.dataset.page = active;
  for(const id of ["home","play","settings"]) $(id).hidden = id !== active;
  for(const link of document.querySelectorAll("nav [data-page]")) {
    if(link.dataset.page===active) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("hashchange",route);
route();

const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const themeKey = "lang-hunt-theme";
let theme = "system";
try {
  const saved = localStorage.getItem(themeKey);
  if(["light","dark","system"].includes(saved)) theme = saved;
} catch {}
function applyTheme() {
  const effective = theme === "system" ? (systemTheme.matches ? "dark" : "light") : theme;
  document.documentElement.dataset.theme = effective;
  document.querySelector('meta[name="theme-color"]').content = effective==="dark" ? "#12151b" : "#faf9f6";
  for(const radio of document.querySelectorAll('input[name="theme"]')) radio.checked = radio.value === theme;
}
function saveTheme(value) {
  theme = value;
  applyTheme();
  try {
    if(value==="system") localStorage.removeItem(themeKey);
    else localStorage.setItem(themeKey,value);
    $("theme-note").textContent = "Appearance preference saved.";
  } catch {
    $("theme-note").textContent = "Appearance changed for this visit. Local storage is unavailable.";
  }
}
for(const radio of document.querySelectorAll('input[name="theme"]')) radio.addEventListener("change",()=>saveTheme(radio.value));
$("reset-theme").addEventListener("click",()=>saveTheme("system"));
if(systemTheme.addEventListener) systemTheme.addEventListener("change",applyTheme);
else if(systemTheme.addListener) systemTheme.addListener(applyTheme);
applyTheme();

async function initialize() {
  try {
    const banks=await Promise.all(groups.map(async group=>{
      const response=await fetch(group.file);
      if(!response.ok) throw new Error("Could not load "+group.file);
      const rows=await response.json();
      if(!Array.isArray(rows)||!rows.length) throw new Error("Empty question bank");
      return rows.map(q=>({...q,category:group.title,group:group.id}));
    }));
    bank=banks.flat();
    const count=new Set(bank.map(q=>q.language)).size;
    $("about-count").textContent=bank.length+" snippets / "+count+" languages & syntaxes";
    $("status").hidden=true;
    $("topic-menu").hidden=false;
    renderTopics();
    $("random-start").disabled=false;
    $("random-status").hidden=true;
  } catch(error) {
    console.error(error);
    $("status").textContent="Could not load questions. Please refresh the page.";
    $("about-count").textContent="Unavailable";
    $("random-start").disabled=true;
    $("random-status").textContent="Could not load questions. Please refresh the page.";
  }
}
function filtered(topic) {
  const category=$("category-filter").value;
  return bank.filter(q=>(category==="all"||q.group===category)&&(topic==="all"||q.topic===topic));
}
function renderTopics() {
  $("topics").replaceChildren();
  for(const topic of [{id:"all",title:"All topics",color:"#0755a5"},...topics]) {
    const count=filtered(topic.id).length;
    const button=document.createElement("button");
    button.type="button";
    button.className="topic"+(topic.id==="all"?" all":"");
    button.style.setProperty("--topic-color",topic.color);
    const title=document.createElement("strong");
    title.textContent=topic.title;
    const meta=document.createElement("span");
    meta.textContent=count ? count+" "+(count===1?"question":"questions") : "No questions in this category";
    button.append(title,meta);
    button.disabled=!count;
    button.addEventListener("click",()=>start(topic.id));
    $("topics").append(button);
  }
}
$("category-filter").addEventListener("change",renderTopics);
function start(topic) {
  const selected=filtered(topic);
  if(!selected.length) return;
  mode="topic";
  currentTopic=topic;
  // Preserve high-level → systems → development order; randomize inside each group.
  questions=groups.flatMap(group=>shuffle(selected.filter(q=>q.group===group.id)));
  index=0;
  correct=0;
  $("session-title").textContent=topics.find(t=>t.id===topic)?.title||"All topics";
  $("back-topics").textContent="← All topics";
  $("chooser").hidden=true;
  $("session").hidden=false;
  $("finished").hidden=true;
  $("round").hidden=false;
  render();
  $("answer").focus();
}
// Keep one shuffled deck for this page visit, even when switching topics.
function takeRandomQuestion() {
  if (!randomDeck.length) {
    randomDeck=shuffle(bank);
    const end=randomDeck.length-1;
    // Avoid repeating the final card immediately at the cycle boundary.
    if(end>0 && randomDeck[end].id===lastRandomId) {
      [randomDeck[0],randomDeck[end]]=[randomDeck[end],randomDeck[0]];
    }
  }
  const q=randomDeck.pop();
  if(q) lastRandomId=q.id;
  return q;
}
function startRandom() {
  if(!bank.length) return;
  mode="random";
  randomRound=1;
  index=0;
  correct=0;
  questions=[takeRandomQuestion()];
  $("session-title").textContent="Random Play";
  $("back-topics").textContent="← Back to Home";
  $("chooser").hidden=true;
  $("session").hidden=false;
  $("finished").hidden=true;
  $("round").hidden=false;
  location.hash="play";
  route();
  render();
  $("answer").focus();
}
function showTopics(focus=true) {
  mode="topic";
  $("session").hidden=true;
  $("chooser").hidden=false;
  renderTopics();
  if(focus && !$("topic-menu").hidden) $("category-filter").focus();
}
$("random-start").addEventListener("click",startRandom);
$("home-start").addEventListener("click",event=>{
  event.preventDefault();
  showTopics(false);
  location.hash="play";
  route();
  if(!$("topic-menu").hidden) $("category-filter").focus();
});
$("back-topics").addEventListener("click",()=>{
  if(mode==="random") {
    showTopics(false);
    location.hash="home";
    route();
    $("random-start").focus();
  } else showTopics();
});
$("choose-another").addEventListener("click",()=>showTopics());
function render() {
  const q=questions[index];
  $("category").textContent=mode==="random"?"Mixed topics":q.category;
  $("progress").textContent=mode==="random"?"Question "+randomRound:(index+1)+" / "+questions.length;
  $("round-track").hidden=mode==="random";
  $("bar").style.width=mode==="random"?"0%":((index+1)/questions.length*100)+"%";
  $("snippet").textContent=q.code;
  $("answer").value="";
  $("guess-form").hidden=false;
  $("feedback").hidden=true;
  $("options").replaceChildren();
  $("options").hidden=true;
  $("hint").disabled=false;
  $("hint").textContent="Need a hint?";
}
$("hint").addEventListener("click",()=>{
  if($("hint").disabled||$("guess-form").hidden) return;
  for(const option of shuffle(questions[index].options)) {
    const button=document.createElement("button");
    button.type="button";
    button.textContent=option;
    button.setAttribute("aria-pressed","false");
    button.addEventListener("click",()=>{
      $("answer").value=option;
      syncOptions();
    });
    $("options").append(button);
  }
  $("options").hidden=false;
  $("hint").disabled=true;
  $("hint").textContent="Hint revealed";
  syncOptions();
  $("options").firstElementChild?.focus();
});
function syncOptions() {
  for(const button of $("options").children) {
    button.setAttribute("aria-pressed",String(normalize(button.textContent)===normalize($("answer").value)));
  }
}
$("answer").addEventListener("input",syncOptions);
$("guess-form").addEventListener("submit",event=>{
  event.preventDefault();
  if($("guess-form").hidden) return;
  const guess=normalize($("answer").value);
  if(!guess) return;
  const q=questions[index];
  const accepted=[q.language,...q.aliases].map(normalize);
  const isCorrect=accepted.includes(guess);
  if(isCorrect) correct++;
  $("guess-form").hidden=true;
  $("feedback").hidden=false;
  $("result").textContent=isCorrect?"Correct!":"Not quite!";
  $("result").className=isCorrect?"correct":"incorrect";
  $("language").textContent="Language: "+q.language;
  $("explanation").textContent=q.explanation;
  $("next").textContent=mode!=="random"&&index+1===questions.length?"See results":"Next question";
  $("next").focus();
});
$("next").addEventListener("click",()=>{
  if($("feedback").hidden||$("round").hidden) return;
  if(mode==="random") {
    questions=[takeRandomQuestion()];
    randomRound++;
    index=0;
    render();
    $("answer").focus();
    return;
  }
  index++;
  if(index>=questions.length) {
    $("round").hidden=true;
    $("finished").hidden=false;
    $("summary").textContent="You identified "+correct+" of "+questions.length+" snippets.";
    $("restart").focus();
  } else {
    render();
    $("answer").focus();
  }
});
$("restart").addEventListener("click",()=>start(currentTopic));
initialize();
