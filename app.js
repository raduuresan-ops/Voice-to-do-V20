let recognition;
let isRecording = false;

let finalText = "";
let seenWords = new Set();
let autoSaveTriggered = false;

const textBox = document.getElementById("textBox");
const status = document.getElementById("status");

// ---------------- LOAD ----------------
function load() {
  render();
}
load();

// ---------------- BACKUP ----------------
function backup(tasks, history) {
  localStorage.setItem("backup_tasks", JSON.stringify(tasks));
  localStorage.setItem("backup_history", JSON.stringify(history));
}

function showBackup() {
  const data = localStorage.getItem("backup_tasks");
  alert(data ? "Backup disponibil în localStorage (backup_tasks)" : "Nu există backup");
}

// ---------------- HISTORY VIEW ----------------
function toggleHistoryView() {
  const todo = document.getElementById("todoContainer");
  const history = document.getElementById("historyContainer");

  if (history.style.display === "none") {
    history.style.display = "block";
    todo.style.display = "none";
  } else {
    history.style.display = "none";
    todo.style.display = "block";
  }
}

// ---------------- HELP ----------------
function toggleHelp() {
  const help = document.getElementById("helpContainer");
  const todo = document.getElementById("todoContainer");

  if (!help) return;

  if (help.style.display === "none") {
    help.style.display = "block";
    todo.style.display = "none";
  } else {
    help.style.display = "none";
    todo.style.display = "block";
  }
}

window.toggleHelp = toggleHelp;

// ---------------- VOICE ----------------
function parseVoiceMeta(text) {
  let priority = "";
  let due = "";

  if (text.includes("urgent")) priority = "urgent";
  if (text.includes("important")) priority = "important";

  const now = new Date();

  if (text.includes("maine")) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    due = d.toLocaleDateString("ro-RO");
  }

  if (text.includes("azi")) {
    due = now.toLocaleDateString("ro-RO");
  }

  return { priority, due };
}

function cleanTaskText(text) {
  return text
    .replace(/\burgent\b/gi, "")
    .replace(/\bimportant\b/gi, "")
    .replace(/\bazi\b/gi, "")
    .replace(/\bmaine\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function initSpeech() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  recognition = new SR();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "ro-RO";

  recognition.onresult = (event) => {
    let newWords = [];

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (!result.isFinal) continue;

      const words = result[0].transcript.trim().toLowerCase().split(/\s+/);

      for (let w of words) {
        if (seenWords.has(w)) continue;
        seenWords.add(w);
        newWords.push(w);
      }
    }

    if (newWords.length > 0) {
      finalText += newWords.join(" ") + " ";
      textBox.value = finalText.trim();

      const lastWord = newWords[newWords.length - 1];

      if ((lastWord === "save" || lastWord === "terminat") && !autoSaveTriggered) {
        autoSaveTriggered = true;
        setTimeout(() => autoSave(), 1500);
      }
    }
  };
}

// ---------------- RECORD ----------------
document.getElementById("btnRecord").onclick = () => {
  if (!recognition) initSpeech();

  if (!isRecording) {
    finalText = "";
    seenWords = new Set();
    autoSaveTriggered = false;
    textBox.value = "";

    recognition.start();
    isRecording = true;
    status.innerText = "🎙️ Recording...";
  } else {
    recognition.stop();
    isRecording = false;
    status.innerText = "⏹️ Stopped";
  }
};

// ---------------- SAVE ----------------
function autoSave() {
  let text = textBox.value.trim();

  if (!/(save|terminat)$/i.test(text)) return;

  text = text.replace(/(save|terminat)$/i, "").trim();
  if (!text) return;

  saveTask(text);
}

document.getElementById("btnSave").onclick = () => {
  const text = textBox.value.trim();
  if (!text) return;
  saveTask(text);
};

function saveTask(text) {
  let tasks = JSON.parse(localStorage.getItem("tasks") || "[]");
  let history = JSON.parse(localStorage.getItem("history") || "[]");

  const meta = parseVoiceMeta(text);
  text = cleanTaskText(text);

  const now = new Date();

  const item = {
    id: Date.now(),
    text,
    date: now.toLocaleString("ro-RO"),
    day: now.toLocaleDateString("ro-RO"),
    time: now.toLocaleTimeString("ro-RO"),
    done: false,
    priority: meta.priority,
    due: meta.due,
    action: "created"
  };

  tasks.unshift(item);

  localStorage.setItem("tasks", JSON.stringify(tasks));
  localStorage.setItem("history", JSON.stringify(history));

  backup(tasks, history);

  textBox.value = "";
  finalText = "";
  seenWords = new Set();

  render();
}

// ---------------- DONE ----------------
function markDone(id) {
  let tasks = JSON.parse(localStorage.getItem("tasks") || "[]");
  let history = JSON.parse(localStorage.getItem("history") || "[]");

  const item = tasks.find(t => t.id === id);
  if (!item) return;

  item.done = true;
  item.action = "done";

  history.unshift({ ...item });

  tasks = tasks.filter(t => t.id !== id);

  localStorage.setItem("tasks", JSON.stringify(tasks));
  localStorage.setItem("history", JSON.stringify(history));

  render();
}

// ---------------- RESTORE ----------------
function restoreTask(id) {
  let tasks = JSON.parse(localStorage.getItem("tasks") || "[]");
  let history = JSON.parse(localStorage.getItem("history") || "[]");

  const item = history.find(h => h.id === id);
  if (!item) return;

  item.done = false;
  item.action = "restored";

  tasks.unshift(item);
  history = history.filter(h => h.id !== id);

  localStorage.setItem("tasks", JSON.stringify(tasks));
  localStorage.setItem("history", JSON.stringify(history));

  render();
}

// ---------------- DELETE ----------------
function deleteTask(id) {
  let tasks = JSON.parse(localStorage.getItem("tasks") || "[]");

  const item = tasks.find(t => t.id === id);

  if (item) {
    let history = JSON.parse(localStorage.getItem("history") || "[]");
    item.action = "deleted";
    history.unshift(item);
    localStorage.setItem("history", JSON.stringify(history));
  }

  tasks = tasks.filter(t => t.id !== id);
  localStorage.setItem("tasks", JSON.stringify(tasks));

  render();
}

function deleteHistory(id) {
  let history = JSON.parse(localStorage.getItem("history") || "[]");
  history = history.filter(h => h.id !== id);
  localStorage.setItem("history", JSON.stringify(history));
  render();
}

// ---------------- EDIT ----------------
function startEdit(id, type) {
  render("", id, type);

  setTimeout(() => {
    const el = document.getElementById(`edit-${id}`);
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, 100);
}

function saveEdit(id, type) {
  const input = document.getElementById(`edit-${id}`);
  if (!input) return;

  const newText = input.value.trim();
  if (!newText) return;

  let list = JSON.parse(localStorage.getItem(type) || "[]");
  const item = list.find(x => x.id === id);
  if (!item) return;

  item.text = newText;
  item.action = "edited";

  localStorage.setItem(type, JSON.stringify(list));

  render();
}

// ---------------- WHATSAPP ----------------
function formatTask(t) {
  return `${t.text} (${t.day} ${t.time})`;
}

function sendWhatsApp(text) {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`);
}

// ---------------- SEARCH ----------------
document.getElementById("searchBox").addEventListener("input", (e) => {
  render(e.target.value.toLowerCase());
});

// ---------------- EXPORT ----------------
function exportPDF() {
  const tasks = JSON.parse(localStorage.getItem("tasks") || "[]");
  const win = window.open("");

  win.document.write("<table border='1'><tr><th>#</th><th>Text</th><th>Data</th><th>Ora</th></tr>");

  tasks.forEach((t, i) => {
    win.document.write(`<tr><td>${i + 1}</td><td>${t.text}</td><td>${t.day}</td><td>${t.time}</td></tr>`);
  });

  win.document.write("</table>");
  win.print();
}

function exportCSV() {
  const tasks = JSON.parse(localStorage.getItem("tasks") || "[]");

  let csv = "Nr,Text,Data,Ora\n";

  tasks.forEach((t, i) => {
    csv += `${i + 1},"${t.text}",${t.day},${t.time}\n`;
  });

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "todo.csv";
  a.click();
}

// ---------------- RENDER ----------------
function render(filter = "", editId = null, editType = null) {
  let tasks = JSON.parse(localStorage.getItem("tasks") || "[]");

  tasks.sort((a, b) => {
    if (a.priority === "urgent") return -1;
    if (b.priority === "urgent") return 1;
    if (a.priority === "important") return -1;
    if (b.priority === "important") return 1;
    return 0;
  });

  const history = JSON.parse(localStorage.getItem("history") || "[]");

  document.getElementById("stats").innerText = `Total: ${tasks.length}`;

  const filtered = tasks.filter(t =>
    t.text.toLowerCase().includes(filter)
  );

  document.getElementById("todoList").innerHTML = filtered.map(t => {
    let extra = "";

    if (t.priority === "urgent") extra += " 🔴";
    if (t.priority === "important") extra += " 🟡";
    if (t.due) extra += ` 📅 ${t.due}`;

    if (editId === t.id && editType === "tasks") {
      return `
        <div class="item">
          <input id="edit-${t.id}" value="${t.text}" />
          <button onclick="saveEdit(${t.id}, 'tasks')">💾 Save</button>
        </div>
      `;
    }

    return `
      <div class="item">
        <input type="checkbox" class="selectTask"/>
        <button class="doneBtn" onclick="markDone(${t.id})">✔</button>

        <div>${t.text}${extra}</div>
        <small>${t.day} ${t.time}</small><br/>

        <button onclick="startEdit(${t.id}, 'tasks')">✏️ Edit</button>
        <button onclick="sendWhatsApp('${formatTask(t)}')">WhAp</button>
        <button class="deleteBtn" onclick="deleteTask(${t.id})">Șterge</button>
      </div>
    `;
  }).join("");

  const doneHistory = history.filter(h => h.done);

  document.getElementById("historyList").innerHTML = doneHistory.map(h => {
    if (editId === h.id && editType === "history") {
      return `
        <div class="item">
          <input id="edit-${h.id}" value="${h.text}" />
          <button onclick="saveEdit(${h.id}, 'history')">💾 Save</button>
        </div>
      `;
    }

    return `
      <div class="item">
        <b>[done]</b><br/>
        ${h.text}<br/>
        <small>${h.day} ${h.time}</small><br/>

        <button onclick="restoreTask(${h.id})">↩ Restore</button>
        <button onclick="startEdit(${h.id}, 'history')">✏️ Edit</button>
        <button class="deleteBtn" onclick="deleteHistory(${h.id})">🗑️ Delete</button>
      </div>
    `;
  }).join("");
}