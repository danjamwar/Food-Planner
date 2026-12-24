// Shared helpers used by every page.

const norm = (s) => s.trim().toLowerCase();

// ---- Recipes added in this browser (saved in localStorage) ----
const STORAGE_KEY = "foodPlanner.customRecipes";

function loadCustomRecipes() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function storeCustomRecipes(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    console.warn("Couldn't save to browser storage (it may be full).");
  }
}

function saveCustomRecipe(recipe) {
  storeCustomRecipes([...loadCustomRecipes(), recipe]);
  window.RECIPES.push({ ...recipe, custom: true });
}

function updateCustomRecipe(recipe) {
  storeCustomRecipes(loadCustomRecipes().map((r) => (r.id === recipe.id ? recipe : r)));
  window.RECIPES = window.RECIPES.map((r) => (r.custom && r.id === recipe.id ? { ...recipe, custom: true } : r));
}

function deleteCustomRecipe(id) {
  storeCustomRecipes(loadCustomRecipes().filter((r) => r.id !== id));
  window.RECIPES = window.RECIPES.filter((r) => !(r.custom && r.id === id));
}

function slugify(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "recipe";
}

function uniqueId(title) {
  const base = slugify(title);
  let id = base, n = 2;
  while (window.RECIPES.some((r) => r.id === id)) id = `${base}-${n++}`;
  return id;
}

// Your GitHub repo ("username/repo"), from _config.yml / GitHub Pages, or guessed from the URL.
function githubRepo() {
  if (window.GITHUB_REPO) return window.GITHUB_REPO;
  const host = location.hostname;
  if (host.endsWith(".github.io")) {
    const owner = host.split(".")[0];
    const first = location.pathname.split("/").filter(Boolean)[0];
    const repo = first && !first.includes(".") ? first : host;
    return `${owner}/${repo}`;
  }
  return null;
}

// Link that opens GitHub's "new file" page with the recipe already filled in.
function githubNewFileUrl(r, branch = "main") {
  const repo = githubRepo();
  if (!repo) return null;
  const params = new URLSearchParams({ filename: `${r.id}.md`, value: recipeToMarkdown(r) });
  return `https://github.com/${repo}/new/${branch}/_recipes?${params}`;
}

// Link to GitHub's editor for a recipe file that's already in the repo.
function githubEditUrl(id, branch = "main") {
  const repo = githubRepo();
  return repo ? `https://github.com/${repo}/edit/${branch}/_recipes/${encodeURIComponent(id)}.md` : null;
}

// Method as a list of plain-text steps (from the form, or from the rendered method HTML).
function stepsFromRecipe(r) {
  if (r.steps && r.steps.length) return r.steps;
  const div = document.createElement("div");
  div.innerHTML = r.method || "";
  let parts = [...div.querySelectorAll("li")];
  if (!parts.length) parts = [...div.querySelectorAll("p")];
  return parts.map((el) => el.textContent.replace(/\s+/g, " ").trim()).filter(Boolean);
}

function downloadRecipe(r) {
  const blob = new Blob([recipeToMarkdown(r)], { type: "text/markdown" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `${r.id}.md` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// The recipe list is built by GitHub Pages. Opened straight from a folder, it won't exist.
if (!Array.isArray(window.RECIPES)) {
  document.addEventListener("DOMContentLoaded", () => {
    const note = document.createElement("div");
    note.className = "notice";
    note.innerHTML = "The recipe list is built by GitHub Pages, so it only shows on the live site " +
      "(or when running Jekyll locally). Opened straight from a folder, only recipes saved in this browser appear.";
    document.querySelector("main")?.prepend(note);
  });
}

// Make sure every recipe has the fields the pages expect.
function normaliseRecipe(r) {
  return {
    ...r,
    tags: (r.tags || []).map((t) => String(t).trim().toLowerCase()).filter(Boolean),
    difficulty: cleanDifficulty(r.difficulty),
    goes_with: cleanGoesWith(r.goes_with),
    ingredients: (r.ingredients || []).map(cleanIngredient)
  };
}

// Set up the recipe list: recipes from the site, plus any saved in this browser.
// Recipes saved straight to GitHub are removed from this browser once the site has them.
function prepareRecipes(siteList) {
  window.SITE_RECIPES = (siteList || []).map(normaliseRecipe);
  window.RECIPES = [...window.SITE_RECIPES];
  const saved = loadCustomRecipes();
  const onSite = (r) => window.SITE_RECIPES.some((x) => x.id === r.id);
  const keep = saved.filter((r) => !(r.committed && onSite(r)));
  if (keep.length !== saved.length) storeCustomRecipes(keep);
  keep.forEach((r) => { if (!onSite(r)) window.RECIPES.push({ ...r, custom: true }); });
}
prepareRecipes(window.RECIPES);

// ---- Check for updates ----
// Downloads the newest recipe list from the site (skipping the browser's cached copy),
// then tells the page to redraw. Each page sets window.onRecipesUpdated to redraw itself.
async function checkForUpdates() {
  if (location.protocol === "file:") throw new Error("Checking for updates only works on the live site.");
  let res;
  try { res = await fetch("js/recipes.js", { cache: "reload" }); }
  catch { throw new Error("Couldn't reach the site. Check your internet connection and try again."); }
  if (!res.ok) throw new Error("Couldn't reach the site. Please try again in a moment.");
  const text = await res.text();
  const fresh = {};
  try { new Function("window", text)(fresh); } catch { fresh.RECIPES = null; }
  if (!Array.isArray(fresh.RECIPES)) throw new Error("Checking for updates only works on the live site.");

  const before = new Map(window.SITE_RECIPES.map((r) => [r.id, JSON.stringify(r)]));
  const after = fresh.RECIPES.map(normaliseRecipe);
  const added = after.filter((r) => !before.has(r.id));
  const updated = after.filter((r) => before.has(r.id) && before.get(r.id) !== JSON.stringify(r));
  const removed = window.SITE_RECIPES.filter((r) => !after.some((x) => x.id === r.id));

  if (fresh.GITHUB_REPO) window.GITHUB_REPO = fresh.GITHUB_REPO;
  prepareRecipes(fresh.RECIPES);
  if (typeof window.onRecipesUpdated === "function") window.onRecipesUpdated();
  return { added, updated, removed };
}

function updateSummary({ added, updated, removed }) {
  if (!added.length && !updated.length && !removed.length) return "You're up to date.";
  const names = (list) => list.map((r) => r.title).join(", ");
  const parts = [];
  if (added.length) parts.push(`${added.length} new: ${names(added)}`);
  if (updated.length) parts.push(`${updated.length} updated: ${names(updated)}`);
  if (removed.length) parts.push(`${removed.length} removed: ${names(removed)}`);
  return `Recipes refreshed (${parts.join(" · ")}).`;
}

function showToast(message, isError = false, action = null) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = Object.assign(document.createElement("div"), { id: "toast", className: "toast" });
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  if (action) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "toast-action", textContent: action.label });
    b.addEventListener("click", () => { toast.classList.remove("show"); action.run(); });
    toast.appendChild(b);
  }
  toast.classList.toggle("toast-error", isError);
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 6000);
}

document.addEventListener("DOMContentLoaded", () => {
  const nav = document.querySelector(".site-header nav");
  if (!nav) return;
  const btn = Object.assign(document.createElement("button"), {
    className: "nav-btn", type: "button", textContent: "↻ Check for updates",
    title: "Load the newest recipes from the site"
  });
  nav.appendChild(btn);
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    btn.textContent = "Checking…";
    try {
      showToast(updateSummary(await checkForUpdates()));
    } catch (err) {
      showToast(err.message, true);
    }
    btn.disabled = false;
    btn.textContent = "↻ Check for updates";
  });
});

// ---------- Matching ----------
// Ingredients are compared by a simplified "key", so "carrot" matches "carrots", "chilli" matches "chili",
// and "ground cumin" matches "cumin" (see js/ingredient-tidy.js).
// Pantry basics (the "staples" list in _config.yml) don't count towards matches.
// Rare ingredients count for more than common ones: sharing gochujang says more than sharing garlic.
const DEFAULT_STAPLES = ["water", "salt", "pepper", "black pepper", "salt and pepper", "oil", "olive oil",
  "vegetable oil", "cooking oil", "canola oil", "sugar", "ice"];

function ingKey(name) {
  return typeof TIDY !== "undefined" ? TIDY.key(name) : norm(name);
}

function isStaple(name) {
  const list = Array.isArray(window.STAPLES) && window.STAPLES.length ? window.STAPLES : DEFAULT_STAPLES;
  if (!isStaple.keys || isStaple.list !== list) { isStaple.keys = new Set(list.map(ingKey)); isStaple.list = list; }
  return isStaple.keys.has(ingKey(name));
}

// Equipment (toothpicks, foil…) is listed in recipes but never counts as an ingredient.
function isEquipment(name) {
  return typeof ING_TYPES !== "undefined" && ING_TYPES.isEquipment(name);
}

// "salt, pepper and cayenne" -> ["salt", "pepper", "cayenne"]. Single names give [].
// Only plain lists ("a, b and c"); names with "or" are alternatives, not lists.
function listParts(name) {
  const n = String(name).trim();
  if (!/,/.test(n) || /\bor\b|and\/or/i.test(n)) return [];
  return n.split(/,|\s+and\s+/i).map((s) => s.trim()).filter(Boolean);
}

// A recipe's ingredients for matching: key -> name (basics left out).
function matchKeys(recipe) {
  const map = new Map();
  recipe.ingredients.forEach((i) => {
    const name = i.item.trim();
    if (!name || isStaple(name) || isEquipment(name)) return;
    const parts = listParts(name);
    if (parts.length) { // "salt, pepper and cayenne": match on the parts
      parts.forEach((p) => { if (!isStaple(p)) { const pk = ingKey(p); if (pk && !map.has(pk)) map.set(pk, p.toLowerCase()); } });
      return;
    }
    const k = ingKey(name);
    if (k && !map.has(k)) map.set(k, name.toLowerCase());
  });
  return map;
}

// Weight for each ingredient: used in fewer recipes = counts for more.
function ingredientWeights() {
  const used = new Map();
  window.RECIPES.forEach((r) => matchKeys(r).forEach((_, k) => used.set(k, (used.get(k) || 0) + 1)));
  const total = Math.max(window.RECIPES.length, 1);
  return (k) => Math.log(1 + total / (used.get(k) || 1));
}

const weightOf = (keys, w) => [...keys].reduce((sum, k) => sum + w(k), 0);

function getRecipe(id) {
  return window.RECIPES.find((r) => r.id === id);
}

// All unique ingredient names across every recipe, sorted A–Z (used for typing suggestions).
function allIngredients() {
  const set = new Set();
  window.RECIPES.forEach((r) => r.ingredients.forEach((i) => i.item.trim() && set.add(norm(i.item))));
  return [...set].sort();
}

// Ingredients to pick from on the home page: one entry per key, basics left out.
function ingredientChoices() {
  const byKey = new Map();
  const add = (name, k) => {
    if (!byKey.has(k)) byKey.set(k, {});
    byKey.get(k)[name] = (byKey.get(k)[name] || 0) + 1;
  };
  window.RECIPES.forEach((r) => {
    matchKeys(r).forEach(add);
    // Alternatives ("feta or goats cheese") can be picked too.
    r.ingredients.forEach((i) => ingredientAlternatives(i).forEach((alt) => {
      if (!isStaple(alt) && !isEquipment(alt)) add(alt.toLowerCase(), ingKey(alt));
    }));
  });
  return [...byKey].map(([key, names]) => ({ key, name: Object.entries(names).sort((a, b) => b[1] - a[1])[0][0],
    count: Object.values(names).reduce((x, y) => x + y, 0) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Recipes similar to `recipe`: weighted share of ingredients in common (0–1).
function similarRecipes(recipe) {
  const w = ingredientWeights();
  const base = matchKeys(recipe);
  return visibleRecipes().filter((r) => r.id !== recipe.id)
    .map((r) => {
      const other = matchKeys(r);
      const shared = [...base.keys()].filter((k) => other.has(k)).sort((a, b) => w(b) - w(a));
      const union = new Set([...base.keys(), ...other.keys()]);
      return { recipe: r, shared: shared.map((k) => base.get(k)), score: union.size ? weightOf(shared, w) / weightOf(union, w) : 0 };
    })
    .filter((m) => m.shared.length > 0)
    .sort((a, b) => b.score - a.score);
}

// Recipes ranked by how many of the chosen ingredients (keys) they use.
function recipesUsing(chosenKeys) {
  return window.RECIPES.map((r) => {
    const keys = matchKeys(r);
    const shared = chosenKeys.filter((k) => keys.has(k));
    return { recipe: r, shared: shared.map((k) => keys.get(k)), needed: keys.size, score: keys.size ? shared.length / keys.size : 0 };
  })
    .filter((m) => m.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length || b.score - a.score);
}

// ---------- What can I make? ----------
// today: Set of ingredient keys ticked for today; pantry: Set of keys you always have.
// must: Set of keys a recipe has to include. Pantry basics (staples) always count as had.
// An ingredient is covered if you have it, any of its "or" alternatives, or a cut/form of it
// ("chicken" covers "chicken thighs"). Optional ingredients never count as missing.
// Returns recipes that use at least one of today's ticks (or of your pantry if nothing is ticked
// today), fewest missing first.
function whatCanIMake(today, { pantry = new Set(), must = new Set() } = {}) {
  const choices = ingredientChoices();
  const namesFor = (keys) => choices.filter((c) => keys.has(c.key)).map((c) => c.name);
  const finder = (keys) => {
    const names = namesFor(keys);
    return (n) => keys.has(ingKey(n)) || (typeof TIDY !== "undefined" && names.some((h) => TIDY.sameFamily(h, n)));
  };
  const inToday = finder(today), inPantry = finder(pantry);
  const mustList = namesFor(must);
  const optionsOf = (i) => [i.item, ...ingredientAlternatives(i)];
  const anyToday = today.size > 0;

  // A combined item ("salt, pepper and cayenne") is had if you have every part (basics count).
  const listHad = (name, find) => {
    const parts = listParts(name);
    return parts.length > 0 && parts.every((p) => isStaple(p) || find(p));
  };
  const listHadAny = (name) => listHad(name, (p) => inToday(p) || inPantry(p));
  const favs = readIdSet(FAV_KEY);
  return visibleRecipes().map((r) => {
    const needed = [], missing = [], usingToday = [], usingPantry = [], seen = new Set();
    r.ingredients.forEach((i) => {
      const name = i.item.trim();
      if (!name || isStaple(name) || isEquipment(name)) return;
      if (listParts(name).length && listParts(name).every(isStaple)) return; // all basics
      const key = optionsOf(i).map(ingKey).sort().join("|");
      if (seen.has(key)) return; // same ingredient listed for two parts
      seen.add(key);
      const t = optionsOf(i).some(inToday) || (listHadAny(name) && listParts(name).some((x) => inToday(x)));
      const p = !t && (optionsOf(i).some(inPantry) || listHadAny(name));
      if (t) usingToday.push(name.toLowerCase());
      if (p) usingPantry.push(name.toLowerCase());
      if (isOptionalIngredient(i)) return;
      needed.push(i);
      if (!t && !p) {
        // For a combined item, name only the parts you don't have: "cayenne", not "salt, pepper and cayenne".
        const parts = listParts(name);
        const lacking = parts.filter((x) => !isStaple(x) && !inToday(x) && !inPantry(x));
        missing.push(parts.length && lacking.length ? { ...i, item: lacking.join(", ") } : i);
      }
    });
    // ★ items: how many this recipe uses (recipes with more come first; none are hidden).
    const mustMatched = mustList.filter((m) => r.ingredients.some((i) => optionsOf(i).some((n) =>
      ingKey(n) === ingKey(m) || (typeof TIDY !== "undefined" && TIDY.sameFamily(m, n))))).length;
    return { recipe: r, needed: needed.length, missing, usingToday, usingPantry,
             using: [...usingToday, ...usingPantry], mustMatched, mustTotal: mustList.length };
  })
    .filter((m) => (anyToday ? m.usingToday.length > 0 : m.usingPantry.length > 0))
    .sort((a, b) => b.mustMatched - a.mustMatched || a.missing.length - b.missing.length ||
      (favs.has(b.recipe.id) ? 1 : 0) - (favs.has(a.recipe.id) ? 1 : 0) || b.usingToday.length - a.usingToday.length ||
      b.using.length - a.using.length || a.needed - b.needed);
}

// "coconut milk", "feta or goats cheese"
const ingredientLabel = (i) => i.item.trim().toLowerCase() + (i.or ? ` or ${i.or}` : "");

// Difficulty as stars: ★★★☆☆ (only when rated).
function difficultyHtml(r) {
  const n = cleanDifficulty(r.difficulty);
  return n ? `<span class="difficulty-wrap" title="Difficulty ${n} of 5: ${DIFFICULTY_LABELS[n]}">Difficulty <span class="difficulty" aria-label="${n} of 5">${difficultyStars(n)}</span></span>` : "";
}

// Clickable tag chips (filter the recipe list when clicked).
function tagChipsHtml(r, max = 4) {
  const tags = (r.tags || []).slice(0, max);
  return tags.length ? `<div class="card-tags">${tags.map((t) => `<button type="button" class="tag-chip" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`).join("")}</div>` : "";
}

// Clicking a tag: the home page filters by it (window.onTagClick); other pages go to the home page.
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tag]");
  if (!t) return;
  e.preventDefault(); e.stopPropagation();
  if (typeof window.onTagClick === "function") window.onTagClick(t.dataset.tag);
  else location.href = `index.html?tag=${encodeURIComponent(t.dataset.tag)}`;
});

// ---------- Favourites ♥ and hidden recipes (saved on this device) ----------
const FAV_KEY = "foodPlanner.favourites";
const HIDDEN_KEY = "foodPlanner.hidden";
function readIdSet(key) { try { return new Set(JSON.parse(localStorage.getItem(key)) || []); } catch { return new Set(); } }
function writeIdSet(key, set) { try { localStorage.setItem(key, JSON.stringify([...set])); } catch {} }
function isFavourite(id) { return readIdSet(FAV_KEY).has(id); }
function isHidden(id) { return readIdSet(HIDDEN_KEY).has(id); }
function favouriteCount() { const f = readIdSet(FAV_KEY); return window.RECIPES.filter((r) => f.has(r.id)).length; }
function hiddenCount() { const h = readIdSet(HIDDEN_KEY); return window.RECIPES.filter((r) => h.has(r.id)).length; }
function toggleIdIn(key, id, on) {
  const set = readIdSet(key);
  if (on === undefined) on = !set.has(id);
  on ? set.add(id) : set.delete(id);
  writeIdSet(key, set);
  return on;
}
// Recipes that aren't hidden (used for similar recipes, What can I make and plan suggestions).
function visibleRecipes() { const h = readIdSet(HIDDEN_KEY); return window.RECIPES.filter((r) => !h.has(r.id)); }

function favButton(id, big = false) {
  const on = isFavourite(id);
  return `<button type="button" class="fav-btn${on ? " in" : ""}${big ? " fav-btn-big" : ""}" data-fav="${escapeHtml(id)}" aria-pressed="${on}" title="${on ? "Remove from favourites" : "Add to favourites"}">${on ? "♥" : "♡"}${big ? (on ? " Favourite" : " Favourite") : ""}</button>`;
}
function hideButton(id, big = false) {
  const on = isHidden(id);
  return `<button type="button" class="hide-btn${big ? " btn btn-secondary" : ""}" data-hide="${escapeHtml(id)}" title="${on ? "Show this recipe again" : "Hide this recipe (you can show hidden recipes again from the home page)"}">${on ? "👁 Unhide" : (big ? "🚫 Hide recipe" : "Hide")}</button>`;
}
function updateFavButtons() {
  document.querySelectorAll("[data-fav]").forEach((b) => {
    const on = isFavourite(b.dataset.fav), big = b.classList.contains("fav-btn-big");
    b.classList.toggle("in", on); b.setAttribute("aria-pressed", on);
    b.textContent = (on ? "♥" : "♡") + (big ? " Favourite" : "");
    b.title = on ? "Remove from favourites" : "Add to favourites";
  });
}
// Pages can set window.onRecipePrefsChanged to redraw lists when something is hidden/unhidden or favourited.
function prefsChanged(kind) {
  updateFavButtons();
  if (typeof window.onRecipePrefsChanged === "function") window.onRecipePrefsChanged(kind);
}
document.addEventListener("click", (e) => {
  const fav = e.target.closest("[data-fav]");
  const hide = e.target.closest("[data-hide]");
  if (!fav && !hide) return;
  e.preventDefault(); e.stopPropagation();
  const id = (fav || hide).dataset.fav || (fav || hide).dataset.hide;
  const r = getRecipe(id); const name = r ? r.title : "Recipe";
  if (fav) {
    const on = toggleIdIn(FAV_KEY, id);
    showToast(on ? `♥ Added ${name} to your favourites.` : `Removed ${name} from your favourites.`);
    prefsChanged("fav");
  } else {
    const on = toggleIdIn(HIDDEN_KEY, id);
    showToast(on ? `Hid ${name}. It won't show up in lists on this device.` : `${name} is showing again.`, false,
      { label: "Undo", run: () => { toggleIdIn(HIDDEN_KEY, id, !on); showToast(on ? `${name} is showing again.` : `Hid ${name}.`); prefsChanged("hide"); } });
    prefsChanged("hide");
  }
});

// ---------- "Goes well with" (links work both ways) ----------
// Recipes this one links to, then recipes that link to this one. Hidden or missing recipes are left out.
function goesWithFor(r) {
  const hidden = readIdSet(HIDDEN_KEY);
  const ids = [...(r.goes_with || [])];
  window.RECIPES.forEach((o) => { if (o.id !== r.id && (o.goes_with || []).includes(r.id)) ids.push(o.id); });
  return [...new Set(ids)].filter((id) => id !== r.id && !hidden.has(id)).map(getRecipe).filter(Boolean);
}

// ---------- Filters shared by Browse and What can I make (saved on this device) ----------
const FILTERS_KEY = "foodPlanner.filters";
function loadFilters() {
  try { const f = JSON.parse(localStorage.getItem(FILTERS_KEY)) || {}; return { tags: f.tags || [], maxDifficulty: Number(f.maxDifficulty) || 0, favOnly: !!f.favOnly }; }
  catch { return { tags: [], maxDifficulty: 0, favOnly: false }; }
}
function saveFilters(f) { try { localStorage.setItem(FILTERS_KEY, JSON.stringify(f)); } catch {} }
// Recipe has every chosen tag, and is rated at or below the chosen difficulty.
function passesFilters(r, f) {
  if (f.tags.length && !f.tags.every((t) => r.tags.includes(t))) return false;
  if (f.maxDifficulty && !(r.difficulty && r.difficulty <= f.maxDifficulty)) return false;
  if (f.favOnly && !isFavourite(r.id)) return false;
  return true;
}
// All tags with how many recipes use them, most used first.
function allTags() {
  const count = {};
  window.RECIPES.forEach((r) => r.tags.forEach((t) => { count[t] = (count[t] || 0) + 1; }));
  return Object.entries(count).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag, n]) => ({ tag, n }));
}

// "⏱ 30 min · 👥 Serves 4", leaving out whichever isn't filled in.
function recipeMeta(r) {
  const parts = [];
  if (Number(r.time) > 0) parts.push(`⏱ ${Number(r.time)} min`);
  if (Number(r.serves) > 0) parts.push(`👥 Serves ${Number(r.serves)}`);
  if (r.difficulty) parts.push(difficultyHtml(r));
  return parts.length ? `<div class="meta">${parts.join(" · ")}</div>` : "";
}

// Ingredient list for the recipe page.
// Shown under part headings ("Brownie", "Cheesecake") when the parts are grouped together;
// otherwise each part is a small label so the order is never changed.
function ingredientListHtml(r) {
  const row = (i, showPart) => `
    <li>
      <span class="ing-name">${escapeHtml(i.item)}${i.or ? ` <span class="ing-alt-text">or ${escapeHtml(i.or)}</span>` : ""}${
        showPart && i.part ? ` <span class="ing-part-tag">${escapeHtml(i.part)}</span>` : ""}${
        i.optional === true && !/optional/i.test(i.qty) ? ` <span class="ing-opt-tag">optional</span>` : ""}${
        i.note ? `<span class="ing-note-text">${escapeHtml(i.note)}</span>` : ""}</span>
      <span class="qty">${escapeHtml(i.qty)}</span>
    </li>`;
  const list = r.ingredients;
  const parts = list.map((i) => i.part || "");
  const named = parts.filter(Boolean);
  // Headings work if: no unlabelled item comes after a labelled one, and each part is in one block.
  const firstPart = parts.findIndex(Boolean);
  const blocks = parts.filter((p, n) => p && p !== parts[n - 1]);
  const useHeadings = named.length > 0 && parts.slice(firstPart).every(Boolean) && new Set(blocks).size === blocks.length;
  if (!useHeadings) return `<ul class="ingredients">${list.map((i) => row(i, true)).join("")}</ul>`;
  let html = "", open = false, current = null;
  list.forEach((i) => {
    const p = i.part || "";
    if (!open || p !== current) {
      if (open) html += "</ul>";
      if (p) html += `<h3 class="ing-heading">${escapeHtml(p.charAt(0).toUpperCase() + p.slice(1))}</h3>`;
      html += `<ul class="ingredients">`;
      open = true; current = p;
    }
    html += row(i, false);
  });
  return html + "</ul>";
}

// Picture to show: the browser copy of a just-added photo, else the image path/link.
function imageSrc(r) {
  return r.imageData || r.image || "";
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

// Card markup. `match` is optional: { shared: [...], label: "..." }
function recipeCard(r, match) {
  const matchHtml = match
    ? `<div class="match">
         <span class="match-label">${escapeHtml(match.label)}</span>
         <div class="chips">${match.shared
           .map((i) => `<span class="chip chip-shared">${escapeHtml(i)}</span>`)
           .join("")}${(match.pantry || []).map((i) => `<span class="chip chip-pantry" title="From your pantry">${escapeHtml(i)}</span>`).join("")}</div>
         ${match.missing && match.missing.length ? `
         <span class="match-label missing-label">Missing</span>
         <div class="chips">${match.missing.map((i) => `<span class="chip chip-missing">${escapeHtml(i)}</span>`).join("")}</div>` : ""}
         ${match.action || ""}
       </div>`
    : "";
  const href = `recipe.html?id=${encodeURIComponent(r.id)}`;
  return `
    <article class="card${isHidden(r.id) ? " is-hidden" : ""}${isFavourite(r.id) ? " is-fav" : ""}">
      ${imageSrc(r) ? `<img class="card-img" src="${escapeHtml(imageSrc(r))}" alt="" loading="lazy" />` : ""}
      <div class="card-body">
        <h3><a class="card-link" href="${href}">${escapeHtml(r.title)}</a></h3>
        <p>${escapeHtml(r.description)}</p>
        ${recipeMeta(r)}
        ${tagChipsHtml(r)}
        ${matchHtml}
        <div class="card-actions">${favButton(r.id)}${hideButton(r.id)}</div>
      </div>
      ${typeof planButton === "function" ? planButton(r.id) : ""}
    </article>`;
}
