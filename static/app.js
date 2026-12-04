const app = document.querySelector("#app");
const el = (tag, text, attrs = {}) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};
const button = (text, action, primary = false) => {
  const node = el("button", text, { type: "button" });
  if (primary) node.className = "primary";
  node.addEventListener("click", action);
  return node;
};
const label = (text, control) => {
  const node = el("label", text);
  node.append(control);
  return node;
};
const status = (text = "", error = false) => el("p", text, {
  role: error ? "alert" : "status", class: error ? "error" : "notice"
});
const panel = (title, narrow = false) => {
  const node = el("section", undefined, { class: narrow ? "panel narrow" : "panel" });
  node.append(el("h2", title));
  return node;
};
const reasons = {
  timeout: "Time ran out.",
  incorrect: "Incorrect answer.",
  complete: "You identified every image.",
  image_error: "An image could not load. Please ask a staff member."
};
async function api(path, method = "GET", payload) {
  const headers = {};
  if (method !== "GET") headers["X-Natton-Request"] = "1";
  if (payload !== undefined && !(payload instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(payload);
  }
  const response = await fetch(path, { method, headers, body: payload });
  const data = response.headers.get("content-type")?.includes("application/json") ? await response.json() : {};
  if (!response.ok) {
    const error = new Error(data.error || "Could not complete the request. Try again.");
    Object.assign(error, { status: response.status, data });
    throw error;
  }
  return data;
}
function formSubmit(form, action) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const feedback = form.querySelector('[role="alert"]');
    submit.disabled = true;
    if (feedback) feedback.textContent = "";
    try { await action(); }
    catch (error) { if (feedback) feedback.textContent = error.message; }
    finally { submit.disabled = false; }
  });
}
function actionButton(text, action, feedback) {
  const control = button(text, async () => {
    feedback.textContent = "";
    control.disabled = true;
    try { await action(); }
    catch (error) { feedback.textContent = error.message; }
    finally { control.disabled = false; }
  });
  return control;
}
function submitButton(text) {
  return el("button", text, { type: "submit", class: "primary" });
}
function table(headers, rows) {
  const wrapper = el("div", undefined, { class: "table-wrap" });
  const grid = el("table");
  const head = grid.createTHead().insertRow();
  head.append(...headers.map(title => el("th", title, { scope: "col" })));
  const body = grid.createTBody();
  for (const { values, current } of rows) {
    const row = body.insertRow();
    if (current) row.className = "current";
    for (const value of values) {
      const cell = row.insertCell();
      if (value instanceof Node) cell.append(value);
      else cell.textContent = value;
    }
  }
  wrapper.append(grid);
  return wrapper;
}

let disposeRound = () => {};
function showScreen(...nodes) {
  disposeRound();
  disposeRound = () => {};
  app.replaceChildren(...nodes);
  app.focus();
}
async function showBoard(state) {
  const hero = el("section", undefined, { class: "hero" });
  const intro = el("div");
  intro.append(el("h1", "AI Image Recognition Challenge"), el("p", "Can you tell what\u2019s real?"));
  hero.append(intro, button("Start", showNickname, true));
  const board = panel("Leaderboard");
  if (state?.result) {
    const result = state.result;
    board.append(status(result.nickname + " earned " + result.score + " points. " + reasons[state.reason]));
  } else {
    board.append(el("p", "Decide whether each image is AI-generated or real before time runs out. Each correct answer earns 10 points."));
  }
  showScreen(hero, board);
  try {
    const rows = await api("/api/leaderboard");
    if (rows.length) {
      board.append(table(["Rank", "Nickname", "Score", "Correct", "Finished"],
        rows.map(row => ({
          values: [row.rank, row.nickname, row.score, row.correct, row.completed],
          current: row.id === state?.result?.id
        }))));
    } else board.append(el("p", "No results yet."));
  } catch (error) {
    board.append(status(error.message, true), button("Retry", () => showBoard(state)));
  }
}
function showNickname() {
  const screen = panel("Enter your nickname", true);
  const form = el("form");
  const input = el("input", undefined, { maxlength: "24", required: "", autocomplete: "off", name: "nickname" });
  form.append(label("Nickname", input), status("", true), submitButton("Start game"),
    button("Back to leaderboard", () => showBoard()));
  formSubmit(form, async () => {
    try {
      const state = await api("/api/runs", "POST", { nickname: input.value });
      await showRound(state);
    } catch (error) {
      input.focus();
      throw error;
    }
  });
  screen.append(form);
  showScreen(screen);
  input.focus();
}
async function resumableState() {
  const state = await api("/api/run");
  if (state.state === "playing") await showRound(state);
  else await showBoard(state);
}
async function showRound(state) {
  if (state.state !== "playing") return showBoard(state);
  const game = el("section", undefined, { class: "game", "aria-label": "Classify the image" });
  const stats = el("div", undefined, { class: "stats" });
  const seconds = el("span", "Loading image");
  stats.append(seconds, el("span", "Score " + state.score));
  const progress = el("progress", undefined, { "aria-label": "Time remaining", value: "0" });
  const stage = el("div", undefined, { class: "image-stage" });
  const image = el("img", undefined, { alt: "Image to classify" });
  const controls = el("div", undefined, { class: "answers" });
  const feedback = status("", true);
  let busy = true;
  let active = true;
  let interval;
  let imageUrl;
  const roundPath = "/api/rounds/" + encodeURIComponent(state.token);
  async function recover() {
    try { await resumableState(); }
    catch (error) {
      if (active) feedback.replaceChildren(document.createTextNode(error.message + " "), button("Reconnect", recover));
    }
  }
  async function choose(choice) {
    if (busy || !active) return;
    busy = true;
    for (const control of controls.children) control.disabled = true;
    try { await showRound(await api(roundPath + "/answer", "POST", { choice })); }
    catch (error) {
      if (error.status === 409 && error.data.state) await showRound(error.data);
      else await recover();
    }
  }
  const ai = button("AI-GENERATED", () => choose("ai"));
  const real = button("REAL IMAGE", () => choose("real"));
  ai.prepend(el("span", "1", { "aria-hidden": "true" }));
  real.prepend(el("span", "2", { "aria-hidden": "true" }));
  ai.disabled = real.disabled = true;
  controls.append(ai, real);
  game.append(stats, progress, stage, controls, feedback);
  showScreen(game);
  const keydown = event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "1") choose("ai");
    if (event.key === "2") choose("real");
  };
  document.addEventListener("keydown", keydown);
  disposeRound = () => {
    active = false;
    clearInterval(interval);
    document.removeEventListener("keydown", keydown);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  };
  try {
    const response = await fetch(roundPath + "/image");
    if (!response.ok) {
      const current = await api("/api/run");
      if (current.state !== "playing" || current.token !== state.token) return showRound(current);
      throw new Error("The image could not load.");
    }
    const blob = await response.blob();
    if (!active) return;
    imageUrl = URL.createObjectURL(blob);
    image.src = imageUrl;
    await image.decode();
    const current = await api("/api/run");
    if (!active) return;
    if (current.state !== "playing" || current.token !== state.token) return showRound(current);
    const duration = current.duration;
    const deadline = performance.now() + (current.deadline - current.now) * 1000;
    progress.max = duration;
    stage.append(image);
    busy = false;
    ai.disabled = real.disabled = false;
    function tick() {
      const remaining = Math.max(0, (deadline - performance.now()) / 1000);
      progress.value = Math.min(duration, remaining);
      seconds.textContent = Math.ceil(remaining) + " s";
      if (!remaining && !busy) {
        busy = true;
        ai.disabled = real.disabled = true;
        clearInterval(interval);
        recover();
      }
    }
    interval = setInterval(tick, 100);
    tick();
  } catch (error) {
    if (active) feedback.replaceChildren(document.createTextNode(error.message + " "), button("Reconnect", recover));
  }
}

const labelOptions = [["", "Choose label"], ["ai", "AI-generated"], ["real", "Real image"]];
function select(options, value = "") {
  const node = el("select");
  for (const [id, text] of options) node.append(el("option", text, { value: id }));
  node.value = value;
  return node;
}
function showLogin() {
  const screen = panel("Staff sign-in", true);
  const form = el("form");
  const password = el("input", undefined, { type: "password", required: "", autocomplete: "current-password" });
  form.append(label("Admin password", password), status("", true), submitButton("Sign in"));
  formSubmit(form, async () => {
    await api("/api/admin/login", "POST", { password: password.value });
    await showAdmin("library");
  });
  screen.append(form);
  showScreen(screen);
}
async function showAdmin(tab) {
  const heading = el("h1", "Admin");
  const bar = el("nav", undefined, { class: "toolbar", "aria-label": "Admin sections" });
  const feedback = status("", true);
  for (const [id, title] of [["library", "Image Library"], ["settings", "Game Settings"], ["results", "Results"]]) {
    const control = button(title, () => showAdmin(id), tab === id);
    if (tab === id) control.setAttribute("aria-current", "page");
    bar.append(control);
  }
  bar.append(actionButton("Sign out", async () => {
    await api("/api/admin/logout", "POST");
    showLogin();
  }, feedback));
  const content = panel({ library: "Image Library", settings: "Game Settings", results: "Results" }[tab]);
  showScreen(heading, bar, feedback, content);
  try {
    if (tab === "library") await libraryView(content);
    if (tab === "settings") await settingsView(content);
    if (tab === "results") await resultsView(content);
  } catch (error) {
    if (error.status === 401 && content.isConnected) showLogin();
    else content.append(status(error.message, true), button("Retry", () => showAdmin(tab)));
  }
}
async function libraryView(content) {
  const state = await api("/api/admin/library");
  const categories = state.categories.map(category => [String(category.id), category.name]);
  const categoryOptions = [["", "No category"], ...categories];
  const feedback = status("", true);
  const counts = el("p");
  const filters = el("form", undefined, { class: "toolbar" });
  const search = el("input", undefined, { type: "search" });
  const kind = select([["", "All labels"], ...labelOptions.slice(1)]);
  const category = select([["", "All categories"], ...categories]);
  const active = select([["", "All statuses"], ["1", "Active"], ["0", "Inactive"]]);
  filters.append(label("Search", search), label("Label", kind), label("Category", category),
    label("Status", active), submitButton("Filter"));
  const list = el("div", undefined, { class: "items" });
  async function refresh() {
    const params = new URLSearchParams({ q: search.value, label: kind.value, category: category.value, status: active.value });
    draw(await api("/api/admin/library?" + params));
  }
  function draw(data) {
    const { ai, real } = data.counts;
    const missingAi = Math.max(0, data.minimum - ai.active);
    const missingReal = Math.max(0, data.minimum - real.active);
    counts.textContent = "AI: " + ai.active + " active / " + ai.total + " total. Real: " + real.active + " active / " + real.total + " total.";
    if (missingAi || missingReal) counts.textContent += " To open play, add or activate " + missingAi + " AI and " + missingReal + " real images.";
    list.replaceChildren();
    if (!data.images.length) list.append(el("p", "No matching images."));
    for (const row of data.images) {
      const item = el("article", undefined, { class: "item" });
      const url = "/api/admin/images/" + row.id;
      const preview = el("img", undefined, { src: url + "/preview", alt: "", loading: "lazy" });
      const title = el("strong", row.filename);
      const rowLabel = select(labelOptions.slice(1), row.label);
      const rowCategory = select(categoryOptions, String(row.category || ""));
      const rowActive = select([["1", "Active"], ["0", "Inactive"]], String(row.active));
      const message = status("", true);
      item.append(preview, title, button("Preview", () => showPreview(url + "/preview", row.filename)),
        label("Label", rowLabel), label("Category", rowCategory), label("Status", rowActive),
        actionButton("Save", async () => {
          await api(url, "PATCH", { label: rowLabel.value, category: rowCategory.value, active: rowActive.value === "1" });
          await refresh();
        }, message),
        actionButton("Delete", async () => {
          if (!window.confirm("Delete " + row.filename + " from the library?")) return;
          await api(url, "DELETE");
          await refresh();
        }, message), message);
      list.append(item);
    }
  }
  filters.addEventListener("submit", async event => {
    event.preventDefault();
    feedback.textContent = "";
    try { await refresh(); }
    catch (error) { feedback.textContent = error.message; }
  });
  const categoryForm = el("form", undefined, { class: "toolbar" });
  const name = el("input", undefined, { required: "", maxlength: "40" });
  categoryForm.append(label("New category", name), submitButton("Add category"), status("", true));
  formSubmit(categoryForm, async () => {
    await api("/api/admin/categories", "POST", { name: name.value });
    await showAdmin("library");
  });
  content.append(counts, uploadForm(categoryOptions, refresh), categoryForm, filters, feedback, list);
  draw(state);
}
function showPreview(src, name) {
  const dialog = el("dialog");
  dialog.append(el("img", undefined, { src, alt: name }), button("Close", () => dialog.close()));
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
}
function uploadForm(categories, refresh) {
  const form = el("form");
  const picker = el("input", undefined, { type: "file", multiple: "", accept: "image/jpeg,image/png,image/webp" });
  const staging = el("div", undefined, { class: "items" });
  const results = el("ul");
  let pending = [];
  function draw() {
    staging.replaceChildren();
    for (const entry of pending) {
      const row = el("div", undefined, { class: "item" });
      row.append(el("strong", entry.file.name), button("Preview", () => {
        const url = URL.createObjectURL(entry.file);
        showPreview(url, entry.file.name);
        document.querySelector("dialog[open]").addEventListener("close", () => URL.revokeObjectURL(url));
      }), label("Label", entry.kind), label("Category", entry.category));
      staging.append(row);
    }
  }
  picker.addEventListener("change", () => {
    results.replaceChildren();
    pending = Array.from(picker.files, file => {
      const kind = select(labelOptions);
      kind.required = true;
      return { file, kind, category: select(categories) };
    });
    draw();
  });
  form.append(label("Upload JPEG, PNG, or WebP (up to 20 files, 10 MB each)", picker), staging,
    submitButton("Upload images"), status("", true), results);
  formSubmit(form, async () => {
    if (!pending.length || pending.length > 20) throw new Error("Select 1 to 20 images.");
    const body = new FormData();
    for (const entry of pending) {
      body.append("image", entry.file);
      body.append("label", entry.kind.value);
      body.append("category", entry.category.value);
    }
    const response = await api("/api/admin/images", "POST", body);
    results.replaceChildren(...response.results.map(result =>
      el("li", result.filename + ": " + (result.error || (result.active ? "Uploaded" : "Uploaded as inactive")))));
    pending = pending.filter((entry, index) => response.results[index].error);
    if (!pending.length) picker.value = "";
    draw();
    await refresh();
  });
  return form;
}
async function settingsView(content) {
  const settings = await api("/api/admin/settings");
  const form = el("form");
  const seconds = el("input", undefined, { type: "number", required: "", min: "5", max: "60", value: settings.seconds });
  const saved = status();
  form.append(label("Seconds per image", seconds), el("p", "Changes apply to new games."), submitButton("Save settings"), status("", true), saved);
  formSubmit(form, async () => {
    await api("/api/admin/settings", "POST", { seconds: seconds.valueAsNumber });
    saved.textContent = "Timer saved.";
  });
  content.append(form);
}
async function resultsView(content) {
  const rows = await api("/api/admin/results");
  const feedback = status("", true);
  content.append(el("a", "Export CSV", { href: "/api/admin/results.csv" }), feedback);
  if (!rows.length) return content.append(el("p", "No completed games yet."));
  content.append(table(["Nickname", "Score", "Correct", "Finished", "Outcome", "Visibility"], rows.map(row => ({
    values: [row.nickname, row.score, row.correct, row.completed, reasons[row.reason],
      actionButton(row.hidden ? "Restore" : "Hide", async () => {
        await api("/api/admin/results/" + row.id, "PATCH", { hidden: !row.hidden });
        await showAdmin("results");
      }, feedback)]
  }))));
}

if (document.body.dataset.admin === "yes") showAdmin("library");
else resumableState().catch(error => showScreen(status(error.message, true), button("Reload", () => location.reload())));
