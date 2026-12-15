/* Focus Tab — a Momentum-style new tab page.
 * F1 clock + greeting · F2 daily focus · F3 todos · F4 daily photo · F5 daily quote
 */
(() => {
  "use strict";

  // ---------- Storage (chrome.storage with a localStorage fallback for plain-file previews) ----------
  const hasChrome = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  const store = {
    async get(area, keys) {
      if (hasChrome) return chrome.storage[area].get(keys);
      const out = {};
      keys.forEach(k => {
        try { const v = localStorage.getItem(area + ":" + k); if (v !== null) out[k] = JSON.parse(v); } catch (_) {}
      });
      return out;
    },
    async set(area, obj) {
      if (hasChrome) return chrome.storage[area].set(obj);
      Object.entries(obj).forEach(([k, v]) => { try { localStorage.setItem(area + ":" + k, JSON.stringify(v)); } catch (_) {} });
    }
  };

  const DEFAULT_SETTINGS = { name: "", use24h: false, showFocus: true, showTodo: true, showQuote: true, showPhoto: true };
  const state = { settings: { ...DEFAULT_SETTINGS }, focus: null, todos: [], todoOpen: false, photo: null };

  const $ = id => document.getElementById(id);
  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const dayNumber = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

  // ---------- F1: Clock & greeting ----------
  function greetingFor(hour) {
    if (hour >= 5 && hour < 12) return "Good morning";
    if (hour >= 12 && hour < 18) return "Good afternoon";
    return "Good evening";
  }

  let lastDay = todayKey();
  function tick() {
    const now = new Date();
    const h = now.getHours(), m = String(now.getMinutes()).padStart(2, "0");
    if (state.settings.use24h) {
      $("clock").textContent = `${String(h).padStart(2, "0")}:${m}`;
      $("ampm").textContent = "";
    } else {
      $("clock").textContent = `${h % 12 || 12}:${m}`;
      $("ampm").textContent = h < 12 ? "AM" : "PM";
    }
    $("greeting-text").textContent = greetingFor(h);
    // Midnight rollover while the tab stays open
    if (todayKey() !== lastDay) { lastDay = todayKey(); renderFocus(); renderQuote(); loadPhoto(); }
  }

  function renderName() {
    const hasName = !!state.settings.name;
    $("onboarding").classList.toggle("hidden", hasName);
    $("main").classList.toggle("hidden", !hasName);
    if (hasName && $("name").getAttribute("contenteditable") !== "true") $("name").textContent = state.settings.name;
  }

  async function saveSettings(patch) {
    state.settings = { ...state.settings, ...patch };
    await store.set("sync", { settings: state.settings });
    applySettings();
  }

  $("name-input").addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    const v = e.target.value.trim();
    if (v) saveSettings({ name: v }).then(() => $("focus-input").focus());
  });

  // Double-click the name to edit inline
  const nameEl = $("name");
  nameEl.addEventListener("dblclick", () => {
    nameEl.setAttribute("contenteditable", "true");
    nameEl.focus();
    document.getSelection().selectAllChildren(nameEl);
  });
  function commitName() {
    if (nameEl.getAttribute("contenteditable") !== "true") return;
    nameEl.removeAttribute("contenteditable");
    const v = nameEl.textContent.trim();
    if (v) saveSettings({ name: v }); else nameEl.textContent = state.settings.name;
  }
  nameEl.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); commitName(); }
    if (e.key === "Escape") { nameEl.textContent = state.settings.name; nameEl.removeAttribute("contenteditable"); }
  });
  nameEl.addEventListener("blur", commitName);

  // ---------- F2: Daily focus ----------
  const PRAISE = ["Great work!", "Way to go!", "Nice job!", "You did it!", "Good job!"];

  function currentFocus() {
    return state.focus && state.focus.date === todayKey() ? state.focus : null;
  }

  function renderFocus() {
    const f = currentFocus();
    $("focus-prompt").classList.toggle("hidden", !!f);
    $("focus-display").classList.toggle("hidden", !f);
    if (f) {
      $("focus-text").textContent = f.text;
      $("focus-check").checked = !!f.done;
      $("focus-text").classList.toggle("done", !!f.done);
      $("focus-praise").textContent = f.done ? PRAISE[dayNumber() % PRAISE.length] : "";
    } else {
      $("focus-input").value = "";
    }
  }

  async function saveFocus(f) {
    state.focus = f;
    await store.set("local", { focus: f });
    renderFocus();
  }

  $("focus-input").addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    const v = e.target.value.trim();
    if (v) saveFocus({ text: v, done: false, date: todayKey() });
  });
  $("focus-check").addEventListener("change", e => saveFocus({ ...currentFocus(), done: e.target.checked }));
  $("focus-clear").addEventListener("click", () => saveFocus(null).then(() => $("focus-input").focus()));

  // ---------- F3: Todos ----------
  function renderTodos() {
    const list = $("todo-list");
    list.textContent = "";
    state.todos.forEach(t => {
      const li = document.createElement("li");
      li.classList.toggle("done", t.done);
      const cb = document.createElement("input");
      cb.type = "checkbox"; cb.checked = t.done; cb.setAttribute("aria-label", "Complete todo");
      cb.addEventListener("change", () => updateTodos(state.todos.map(x => x.id === t.id ? { ...x, done: cb.checked } : x)));
      const span = document.createElement("span");
      span.textContent = t.text;
      const del = document.createElement("button");
      del.className = "icon-btn"; del.textContent = "×"; del.setAttribute("aria-label", "Delete todo");
      del.addEventListener("click", () => updateTodos(state.todos.filter(x => x.id !== t.id)));
      li.append(cb, span, del);
      list.appendChild(li);
    });
    const open = state.todos.filter(t => !t.done).length;
    $("todo-count").textContent = state.todos.length ? `${open} left` : "";
    $("todo-empty").classList.toggle("hidden", state.todos.length > 0);
    $("todo-panel").classList.toggle("hidden", !(state.todoOpen && state.settings.showTodo));
  }

  async function updateTodos(todos) {
    state.todos = todos;
    await store.set("local", { todos });
    renderTodos();
  }

  $("todo-input").addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    const v = e.target.value.trim();
    if (!v) return;
    e.target.value = "";
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    updateTodos([...state.todos, { id, text: v, done: false }]);
  });

  $("todo-btn").addEventListener("click", async () => {
    state.todoOpen = !state.todoOpen;
    await store.set("local", { todoOpen: state.todoOpen });
    renderTodos();
    if (state.todoOpen) $("todo-input").focus();
  });

  // ---------- F4: Daily background photo ----------
  const GRADIENTS = [
    "linear-gradient(135deg, #1f4037 0%, #2c5364 50%, #99582a 100%)",
    "linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)",
    "linear-gradient(135deg, #42275a 0%, #734b6d 100%)",
    "linear-gradient(135deg, #134e5e 0%, #71b280 100%)",
    "linear-gradient(135deg, #3a1c71 0%, #d76d77 55%, #ffaf7b 100%)",
    "linear-gradient(135deg, #232526 0%, #414345 100%)",
    "linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)"
  ];
  const bg = $("bg");

  function setGradient() {
    bg.style.backgroundImage = GRADIENTS[dayNumber() % GRADIENTS.length];
  }

  async function loadPhoto(forceNew = false) {
    setGradient();
    if (!state.settings.showPhoto) return;
    let p = state.photo;
    if (forceNew || !p || p.date !== todayKey()) {
      p = { date: todayKey(), seed: forceNew ? Math.random().toString(36).slice(2, 10) : "focus-" + todayKey() };
      state.photo = p;
      await store.set("local", { photo: p });
    }
    const w = Math.min(2560, Math.round(screen.width * (window.devicePixelRatio || 1)));
    const h = Math.min(1600, Math.round(screen.height * (window.devicePixelRatio || 1)));
    const url = `https://picsum.photos/seed/${encodeURIComponent(p.seed)}/${w}/${h}`;
    const img = new Image();
    let settled = false;
    const timer = setTimeout(() => { settled = true; }, 5000); // 5 s → keep gradient
    img.onload = () => {
      if (settled) return;
      clearTimeout(timer);
      bg.style.backgroundImage = `url("${url}")`;
    };
    img.onerror = () => { clearTimeout(timer); settled = true; };
    img.src = url;
  }

  $("photo-btn").addEventListener("click", () => loadPhoto(true));

  // ---------- F5: Daily quote ----------
  function renderQuote() {
    const qs = window.QUOTES || [];
    if (!qs.length) return;
    const q = qs[dayNumber() % qs.length];
    $("quote-text").textContent = `“${q.text}”`;
    $("quote-author").textContent = `— ${q.author}`;
  }

  // ---------- Settings ----------
  function applySettings() {
    const s = state.settings;
    renderName();
    $("focus").classList.toggle("hidden", !s.showFocus);
    $("quote").classList.toggle("hidden", !s.showQuote || !s.name);
    $("todo-btn").classList.toggle("hidden", !s.showTodo);
    $("photo-btn").classList.toggle("hidden", !s.showPhoto);
    $("set-name").value = s.name;
    $("set-24h").checked = s.use24h;
    $("set-focus").checked = s.showFocus;
    $("set-todo").checked = s.showTodo;
    $("set-quote").checked = s.showQuote;
    $("set-photo").checked = s.showPhoto;
    renderTodos();
    tick();
  }

  $("settings-btn").addEventListener("click", () => $("settings-panel").classList.toggle("hidden"));
  $("set-name").addEventListener("change", e => { const v = e.target.value.trim(); if (v) saveSettings({ name: v }); });
  $("set-24h").addEventListener("change", e => saveSettings({ use24h: e.target.checked }));
  $("set-focus").addEventListener("change", e => saveSettings({ showFocus: e.target.checked }));
  $("set-todo").addEventListener("change", e => saveSettings({ showTodo: e.target.checked }));
  $("set-quote").addEventListener("change", e => saveSettings({ showQuote: e.target.checked }));
  $("set-photo").addEventListener("change", e => saveSettings({ showPhoto: e.target.checked }).then(() => loadPhoto()));

  // Close panels when clicking elsewhere
  document.addEventListener("click", e => {
    const sp = $("settings-panel");
    if (!sp.classList.contains("hidden") && !sp.contains(e.target) && e.target !== $("settings-btn")) sp.classList.add("hidden");
  });

  // ---------- Sync across open tabs ----------
  if (hasChrome && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.settings) { state.settings = { ...DEFAULT_SETTINGS, ...changes.settings.newValue }; applySettings(); }
      if (changes.focus) { state.focus = changes.focus.newValue || null; renderFocus(); }
      if (changes.todos) { state.todos = changes.todos.newValue || []; renderTodos(); }
      if (changes.todoOpen) { state.todoOpen = !!changes.todoOpen.newValue; renderTodos(); }
      if (changes.photo && changes.photo.newValue && state.photo && changes.photo.newValue.seed !== state.photo.seed) {
        state.photo = changes.photo.newValue; loadPhoto();
      }
    });
  }

  // ---------- Init ----------
  async function init() {
    setGradient();
    const [sync, local] = await Promise.all([
      store.get("sync", ["settings"]),
      store.get("local", ["focus", "todos", "todoOpen", "photo"])
    ]);
    state.settings = { ...DEFAULT_SETTINGS, ...(sync.settings || {}) };
    state.focus = local.focus || null;
    state.todos = local.todos || [];
    state.todoOpen = !!local.todoOpen;
    state.photo = local.photo || null;

    applySettings();
    renderFocus();
    renderQuote();
    loadPhoto();
    setInterval(tick, 1000);

    if (!state.settings.name) $("name-input").focus();
    else if (!currentFocus() && state.settings.showFocus) $("focus-input").focus();
  }

  init();
})();
