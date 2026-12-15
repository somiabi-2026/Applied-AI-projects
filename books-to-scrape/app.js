// Book Finder — reads the "books" table from Supabase through its REST API (PostgREST).
// Filtering, sorting and paging all happen in the database; the page only shows the results.

const PAGE_SIZE = 24;
const CFG = window.BOOKS_CONFIG || {};
const API = (CFG.supabaseUrl || "").replace(/\/$/, "") + "/rest/v1/books";

const state = { q: "", category: "", minRating: 0, minPrice: "", maxPrice: "", sort: "title.asc", page: 0 };
const $ = (id) => document.getElementById(id);
let requestId = 0;

// ---------- Small helpers ----------
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children) if (c != null) node.append(c);   // strings become text, never HTML
  return node;
}
const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);
const money = (v) => "£" + Number(v).toFixed(2);
const enc = encodeURIComponent;
const safeUrl = (u) => (/^https:\/\//i.test(u || "") ? u : "#");   // only real web links, never "javascript:"

// Call the Supabase REST API. Returns the rows and, if asked, the total number of matches.
async function api(query, withCount = false) {
  const headers = { apikey: CFG.publishableKey };
  if (withCount) headers.Prefer = "count=exact";
  const res = await fetch(`${API}?${query}`, { headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Supabase returned ${res.status}`);
  }
  const total = Number((res.headers.get("Content-Range") || "").split("/")[1]);
  return { rows: await res.json(), total };
}

// Turn the current filters into PostgREST query parameters.
function buildQuery() {
  const p = ["select=upc,title,category,price_incl_tax,rating,image_url,stock_count"];
  const q = state.q.replace(/[,()*%\\]/g, " ").trim();          // characters with a special meaning in PostgREST
  if (q) p.push(`title=ilike.${enc("*" + q + "*")}`);
  if (state.category) p.push(`category=eq.${enc(state.category)}`);
  if (state.minRating) p.push(`rating=gte.${state.minRating}`);
  const price = [];
  if (state.minPrice !== "") price.push(`price_incl_tax.gte.${Number(state.minPrice)}`);
  if (state.maxPrice !== "") price.push(`price_incl_tax.lte.${Number(state.maxPrice)}`);
  if (price.length) p.push(`and=(${price.join(",")})`);
  p.push(`order=${state.sort}`, `limit=${PAGE_SIZE}`, `offset=${state.page * PAGE_SIZE}`);
  return p.join("&");
}

// ---------- Rendering ----------
function showError(msg) {
  $("error").textContent = msg;
  $("error").classList.toggle("hidden", !msg);
}

function card(b) {
  return el("button", { class: "card", type: "button", onclick: () => openDetails(b.upc), "aria-label": b.title },
    el("div", { class: "cover" }, el("img", { src: safeUrl(b.image_url), alt: "", loading: "lazy" })),
    el("div", { class: "card-body" },
      el("div", { class: "card-title" }, b.title),
      el("div", { class: "muted small" }, b.category),
      el("div", { class: "card-meta" },
        el("span", { class: "stars", title: `${b.rating} out of 5` }, stars(b.rating)),
        el("span", { class: "price" }, money(b.price_incl_tax)))));
}

async function load() {
  const id = ++requestId;
  $("grid").classList.add("loading");
  try {
    const { rows, total } = await api(buildQuery(), true);
    if (id !== requestId) return;                                // a newer search has started; ignore this one
    showError("");
    $("grid").replaceChildren(...(rows.length ? rows.map(card) : [el("p", { class: "muted empty" }, "No books match these filters.")]));
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    $("count").textContent = `${total} book${total === 1 ? "" : "s"}`;
    $("title").textContent = state.q ? `Results for “${state.q.trim()}”` : (state.category || "All books");
    $("page").textContent = `Page ${state.page + 1} of ${pages}`;
    $("prev").disabled = state.page === 0;
    $("next").disabled = state.page + 1 >= pages;
  } catch (e) {
    if (id === requestId) showError("Could not load books: " + e.message);
  } finally {
    if (id === requestId) $("grid").classList.remove("loading");
  }
}

async function openDetails(upc) {
  const dlg = $("details");
  dlg.replaceChildren(el("p", { class: "muted" }, "Loading…"));
  dlg.showModal();
  try {
    const { rows: [b] } = await api(`upc=eq.${enc(upc)}&select=*`);
    dlg.replaceChildren(
      el("button", { class: "close", type: "button", "aria-label": "Close", onclick: () => dlg.close() }, "×"),
      el("div", { class: "detail" },
        el("img", { src: safeUrl(b.image_url), alt: `Cover of ${b.title}` }),
        el("div", {},
          el("h2", {}, b.title),
          el("p", { class: "muted" }, b.category),
          el("p", { class: "stars big" }, stars(b.rating), el("span", { class: "muted small" }, `  ${b.rating}/5 · ${b.num_reviews} reviews`)),
          el("dl", {},
            el("dt", {}, "Price"), el("dd", {}, `${money(b.price_incl_tax)} (excl. tax ${money(b.price_excl_tax)}, tax ${money(b.tax)})`),
            el("dt", {}, "Availability"), el("dd", {}, b.in_stock ? `In stock (${b.stock_count})` : "Out of stock"),
            el("dt", {}, "UPC"), el("dd", {}, b.upc)),
          el("p", { class: "desc" }, b.description || "No description available."),
          el("a", { href: safeUrl(b.product_url), target: "_blank", rel: "noopener" }, "View on books.toscrape.com ↗"))));
  } catch (e) {
    dlg.replaceChildren(el("p", { class: "error" }, "Could not load this book: " + e.message));
  }
}

// Fill the category dropdown with every category and its number of books.
async function loadCategories() {
  const { rows } = await api("select=category&limit=10000");
  const counts = {};
  rows.forEach((r) => (counts[r.category] = (counts[r.category] || 0) + 1));
  Object.keys(counts).sort().forEach((c) => $("category").append(el("option", { value: c }, `${c} (${counts[c]})`)));
}

// ---------- Events ----------
function update(patch) { Object.assign(state, patch, { page: 0 }); load(); }

// Typing waits 250 ms before searching. It always reads all three text fields, so typing
// quickly in one box can never cancel a change made in another.
let timer;
const readTyped = () => update({ q: $("q").value, minPrice: $("minPrice").value, maxPrice: $("maxPrice").value });
["q", "minPrice", "maxPrice"].forEach((id) =>
  $(id).addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(readTyped, 250); }));
$("sort").addEventListener("change", (e) => update({ sort: e.target.value }));
$("category").addEventListener("change", (e) => update({ category: e.target.value }));
$("rating").addEventListener("click", (e) => {
  const r = e.target.dataset.r;
  if (r === undefined) return;
  [...$("rating").children].forEach((b) => b.classList.toggle("active", b === e.target));
  update({ minRating: Number(r) });
});
$("prev").addEventListener("click", () => { state.page--; load(); window.scrollTo({ top: 0, behavior: "smooth" }); });
$("next").addEventListener("click", () => { state.page++; load(); window.scrollTo({ top: 0, behavior: "smooth" }); });
$("clear").addEventListener("click", () => {
  ["q", "minPrice", "maxPrice"].forEach((id) => ($(id).value = ""));
  $("category").value = ""; $("sort").value = "title.asc";
  [...$("rating").children].forEach((b, i) => b.classList.toggle("active", i === 0));
  update({ q: "", category: "", minRating: 0, minPrice: "", maxPrice: "", sort: "title.asc" });
});
$("details").addEventListener("click", (e) => { if (e.target === $("details")) $("details").close(); });  // click outside closes

// ---------- Start ----------
if (!CFG.supabaseUrl || !CFG.publishableKey || CFG.publishableKey.includes("your-")) {
  showError("Missing Supabase settings: fill in config.js (see README).");
} else {
  load();
  loadCategories().catch((e) => showError("Could not load categories: " + e.message));
}
