// Movie Finder — powered by the TVmaze API: https://www.tvmaze.com/api
// Free, no API key needed.
const API_BASE = "https://api.tvmaze.com";
const PAGE_SIZE = 40;

const $ = (id) => document.getElementById(id);

const ui = {
  form: $("search-form"),
  input: $("search-input"),
  status: $("status"),
  title: $("results-title"),
  results: $("results"),
  more: $("show-more"),
  dialog: $("details"),
  detailsBody: $("details-body"),
  filtersPanel: $("filters"),
  filtersToggle: $("filters-toggle"),
  filterCount: $("filter-count"),
  clear: $("clear-filters"),
  sort: $("sort"),
  minRating: $("min-rating"),
  minRatingValue: $("min-rating-value"),
  yearFrom: $("year-from"),
  yearTo: $("year-to"),
  language: $("language"),
  genres: $("genres"),
};

const state = {
  mode: "browse", // "browse" (popular shows) or "search"
  query: "",
  shows: [], // current dataset, in API order
  visible: PAGE_SIZE,
  filters: defaultFilters(),
};

let debounceTimer;
let requestId = 0;
let browseCache = null;

function defaultFilters() {
  return { genres: new Set(), minRating: 0, status: "all", yearFrom: null, yearTo: null, language: "all" };
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

async function api(path) {
  const res = await fetch(API_BASE + path);
  if (!res.ok) throw new Error(`TVmaze returned ${res.status}`);
  return res.json();
}

const searchShows = (q) => api(`/search/shows?q=${encodeURIComponent(q)}`).then((r) => r.map((x) => x.show));
const getShow = (id) => api(`/shows/${id}?embed[]=cast&embed[]=seasons`);

async function browseShows() {
  if (!browseCache) {
    // The first two index pages hold ~500 well-known shows.
    const pages = await Promise.all([api("/shows?page=0"), api("/shows?page=1")]);
    browseCache = pages.flat();
  }
  return browseCache;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false || child === "") continue;
    node.append(child);
  }
  return node;
}

// TVmaze summaries contain HTML; convert to plain text so nothing is injected.
function stripHtml(html) {
  if (!html) return "";
  return new DOMParser().parseFromString(html, "text/html").body.textContent.trim();
}

const yearOf = (show) => (show.premiered ? Number(show.premiered.slice(0, 4)) : null);
const ratingOf = (show) => (show.rating && show.rating.average) || 0;
const networkOf = (show) => (show.network && show.network.name) || (show.webChannel && show.webChannel.name) || "";
const initials = (name) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("");

function yearSpan(show) {
  const start = yearOf(show);
  if (!start) return "Year unknown";
  if (show.status === "Ended" && show.ended) {
    const end = show.ended.slice(0, 4);
    return String(start) === end ? end : `${start}–${end}`;
  }
  if (show.status === "Running") return `${start}–present`;
  return String(start);
}

// ---------------------------------------------------------------------------
// Filtering & sorting
// ---------------------------------------------------------------------------

function applyFilters(shows) {
  const f = state.filters;
  return shows.filter((s) => {
    if (f.genres.size && ![...f.genres].every((g) => s.genres.includes(g))) return false;
    if (f.minRating && ratingOf(s) < f.minRating) return false;
    if (f.status !== "all" && s.status !== f.status) return false;
    if (f.language !== "all" && s.language !== f.language) return false;
    const y = yearOf(s);
    if (f.yearFrom && (!y || y < f.yearFrom)) return false;
    if (f.yearTo && (!y || y > f.yearTo)) return false;
    return true;
  });
}

function applySort(shows) {
  const list = [...shows];
  switch (ui.sort.value) {
    case "rating": return list.sort((a, b) => ratingOf(b) - ratingOf(a));
    case "newest": return list.sort((a, b) => (yearOf(b) || 0) - (yearOf(a) || 0));
    case "oldest": return list.sort((a, b) => (yearOf(a) || 9999) - (yearOf(b) || 9999));
    case "name": return list.sort((a, b) => a.name.localeCompare(b.name));
    default:
      // "Best match": search keeps API relevance order; browse falls back to rating.
      return state.mode === "browse" ? list.sort((a, b) => ratingOf(b) - ratingOf(a)) : list;
  }
}

function activeFilterCount() {
  const f = state.filters;
  return f.genres.size + (f.minRating ? 1 : 0) + (f.status !== "all" ? 1 : 0) +
    (f.language !== "all" ? 1 : 0) + (f.yearFrom ? 1 : 0) + (f.yearTo ? 1 : 0);
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderFilterOptions() {
  // Genres (with counts from the current dataset)
  const counts = new Map();
  for (const s of state.shows) for (const g of s.genres) counts.set(g, (counts.get(g) || 0) + 1);
  for (const g of state.filters.genres) if (!counts.has(g)) counts.set(g, 0);
  const genres = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  ui.genres.replaceChildren(
    ...(genres.length
      ? genres.map(([g, n]) =>
          el("button", {
            class: "chip", type: "button",
            "aria-pressed": String(state.filters.genres.has(g)),
            onclick: () => {
              state.filters.genres.has(g) ? state.filters.genres.delete(g) : state.filters.genres.add(g);
              refresh();
            },
          }, g, el("span", { class: "n" }, String(n)))
        )
      : [el("span", { class: "status" }, "No genres in these results")])
  );

  // Languages
  const langs = [...new Set(state.shows.map((s) => s.language).filter(Boolean))].sort();
  if (state.filters.language !== "all" && !langs.includes(state.filters.language)) langs.push(state.filters.language);
  ui.language.replaceChildren(
    el("option", { value: "all" }, "All languages"),
    ...langs.map((l) => el("option", { value: l }, l))
  );
  ui.language.value = state.filters.language;
}

function renderCard(show) {
  const rating = ratingOf(show);
  const summary = stripHtml(show.summary);
  const img = show.image && show.image.medium;

  return el("button", { class: "card", type: "button", onclick: () => openDetails(show.id), "aria-label": `${show.name}, ${yearSpan(show)}` },
    el("div", { class: "poster-wrap" },
      img
        ? el("img", { class: "poster", src: img, alt: "", loading: "lazy" })
        : el("div", { class: "poster placeholder" }, show.name),
      rating ? el("span", { class: "rating-badge" }, "★ ", rating.toFixed(1)) : null,
      show.status === "Running" ? el("span", { class: "status-dot" }, "On air") : null,
      el("div", { class: "overlay" },
        el("p", {}, show.genres.join(" · ") || "No genre listed"),
        summary ? el("p", {}, summary) : null
      )
    ),
    el("h3", { class: "card-title" }, show.name),
    el("p", { class: "card-meta" }, [yearSpan(show), networkOf(show)].filter(Boolean).join(" · "))
  );
}

function renderSkeletons(n = 12) {
  ui.results.replaceChildren(
    ...Array.from({ length: n }, () =>
      el("div", { class: "card skeleton", "aria-hidden": "true" },
        el("div", { class: "poster-wrap" }),
        el("div", { class: "sk-line" }),
        el("div", { class: "sk-line short" })
      )
    )
  );
  ui.more.hidden = true;
}

function renderEmpty(title, text) {
  ui.results.replaceChildren(el("div", { class: "empty" }, el("strong", {}, title), text));
  ui.more.hidden = true;
}

function refresh() {
  renderFilterOptions();

  const count = activeFilterCount();
  ui.filterCount.hidden = !count;
  ui.filterCount.textContent = count;

  const list = applySort(applyFilters(state.shows));
  const total = state.shows.length;

  ui.title.textContent = state.mode === "search" ? `Results for “${state.query}”` : "Popular shows";
  ui.status.textContent = count
    ? `${list.length} of ${total} match your filters`
    : `${total} title${total === 1 ? "" : "s"}`;

  if (!total) {
    renderEmpty("No results", `Nothing found for “${state.query}”. Try a different title.`);
    return;
  }
  if (!list.length) {
    renderEmpty("No matches", "No titles match these filters. Try loosening them or clear all.");
    return;
  }

  ui.results.replaceChildren(...list.slice(0, state.visible).map(renderCard));
  ui.more.hidden = list.length <= state.visible;
  ui.more.textContent = `Show more (${list.length - state.visible} left)`;
}

// ---------------------------------------------------------------------------
// Details dialog
// ---------------------------------------------------------------------------

async function openDetails(id) {
  ui.detailsBody.replaceChildren(el("div", { class: "d-loading" }, "Loading…"));
  ui.dialog.showModal();
  try {
    const show = await getShow(id);
    const cast = (show._embedded && show._embedded.cast) || [];
    const seasons = (show._embedded && show._embedded.seasons) || [];
    const rating = ratingOf(show);
    const img = show.image && (show.image.original || show.image.medium);

    ui.detailsBody.replaceChildren(
      el("div", { class: "d-banner", "aria-hidden": "true" }, img ? el("img", { src: img, alt: "" }) : null),
      el("div", { class: "d-main" },
        img ? el("img", { class: "d-poster", src: img, alt: `${show.name} poster` }) : el("div"),
        el("div", { class: "d-info" },
          el("h2", {}, show.name),
          el("div", { class: "d-sub" }, [yearSpan(show), networkOf(show), show.language].filter(Boolean).join(" · ")),
          el("div", { class: "d-stats" },
            rating ? el("div", { class: "stat rating" }, el("b", {}, `★ ${rating.toFixed(1)}`), "Rating") : null,
            el("div", { class: "stat" }, el("b", {}, show.status || "—"), "Status"),
            seasons.length ? el("div", { class: "stat" }, el("b", {}, String(seasons.length)), seasons.length === 1 ? "Season" : "Seasons") : null,
            show.runtime || show.averageRuntime ? el("div", { class: "stat" }, el("b", {}, `${show.runtime || show.averageRuntime} min`), "Runtime") : null
          ),
          el("div", { class: "d-genres" }, show.genres.map((g) => el("span", {}, g))),
          el("p", { class: "d-summary" }, stripHtml(show.summary) || "No summary available."),
          el("a", { class: "d-link", href: show.url, target: "_blank", rel: "noopener" }, "View on TVmaze →")
        )
      ),
      cast.length
        ? el("div", { class: "d-section" },
            el("h3", {}, "Cast"),
            el("div", { class: "cast" },
              cast.slice(0, 12).map((c) =>
                el("div", { class: "cast-member" },
                  c.person.image
                    ? el("img", { src: c.person.image.medium, alt: "", loading: "lazy" })
                    : el("div", { class: "avatar" }, initials(c.person.name)),
                  el("b", {}, c.person.name),
                  el("span", {}, c.character.name)
                )
              )
            )
          )
        : null
    );
  } catch (err) {
    ui.detailsBody.replaceChildren(el("div", { class: "d-loading" }, `Could not load details: ${err.message}`));
  }
}

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------

async function load(query) {
  query = query.trim();
  const id = ++requestId;
  state.query = query;
  state.mode = query ? "search" : "browse";
  state.visible = PAGE_SIZE;
  ui.title.textContent = query ? `Results for “${query}”` : "Popular shows";
  ui.status.textContent = "Loading…";
  renderSkeletons();

  try {
    const shows = query ? await searchShows(query) : await browseShows();
    if (id !== requestId) return; // a newer request has started
    state.shows = shows;
    refresh();
  } catch (err) {
    if (id !== requestId) return;
    state.shows = [];
    ui.status.textContent = "";
    renderEmpty("Something went wrong", `Could not reach TVmaze (${err.message}). Check your connection and try again.`);
  }
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

ui.form.addEventListener("submit", (e) => {
  e.preventDefault();
  clearTimeout(debounceTimer);
  load(ui.input.value);
});

ui.input.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => load(ui.input.value), 400);
});

ui.sort.addEventListener("change", () => { state.visible = PAGE_SIZE; refresh(); });

ui.minRating.addEventListener("input", () => {
  state.filters.minRating = Number(ui.minRating.value);
  ui.minRatingValue.textContent = state.filters.minRating ? `${state.filters.minRating.toFixed(1)}+` : "Any";
  state.visible = PAGE_SIZE;
  refresh();
});

document.querySelectorAll('input[name="status"]').forEach((r) =>
  r.addEventListener("change", () => { state.filters.status = r.value; state.visible = PAGE_SIZE; refresh(); })
);

function readYear(input) {
  const n = parseInt(input.value, 10);
  return n >= 1900 && n <= 2100 ? n : null;
}
ui.yearFrom.addEventListener("input", () => { state.filters.yearFrom = readYear(ui.yearFrom); refresh(); });
ui.yearTo.addEventListener("input", () => { state.filters.yearTo = readYear(ui.yearTo); refresh(); });

ui.language.addEventListener("change", () => { state.filters.language = ui.language.value; state.visible = PAGE_SIZE; refresh(); });

ui.clear.addEventListener("click", () => {
  state.filters = defaultFilters();
  ui.minRating.value = 0;
  ui.minRatingValue.textContent = "Any";
  ui.yearFrom.value = "";
  ui.yearTo.value = "";
  document.querySelector('input[name="status"][value="all"]').checked = true;
  state.visible = PAGE_SIZE;
  refresh();
});

ui.more.addEventListener("click", () => { state.visible += PAGE_SIZE; refresh(); });

ui.filtersToggle.addEventListener("click", () => {
  const open = ui.filtersPanel.classList.toggle("open");
  ui.filtersToggle.setAttribute("aria-expanded", String(open));
});

$("close-details").addEventListener("click", () => ui.dialog.close());
ui.dialog.addEventListener("click", (e) => { if (e.target === ui.dialog) ui.dialog.close(); });

// Start with popular shows so filters are useful straight away.
load("");
