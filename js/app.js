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

// ---- Turning a recipe into a _recipes/*.md file ----
const q = (v) => JSON.stringify(String(v ?? "")); // quoted YAML string

function recipeToMarkdown(r) {
  const lines = [
    "---",
    `title: ${q(r.title)}`,
    `description: ${q(r.description)}`,
    ...(r.image ? [`image: ${q(r.image)}`] : []),
    `time: ${Number(r.time) || 0}`,
    `serves: ${Number(r.serves) || 0}`,
    `tags: [${(r.tags || []).map(q).join(", ")}]`,
    "ingredients:",
    ...r.ingredients.map((i) => `  - { item: ${q(i.item)}, qty: ${q(i.qty)} }`),
    "---",
    "",
    ...(r.steps || []).map((s, n) => `${n + 1}. ${s}`),
    ""
  ];
  return lines.join("\n");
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
window.RECIPES = (window.RECIPES || []).map((r) => ({
  ...r,
  tags: r.tags || [],
  ingredients: (r.ingredients || []).map((i) => ({ item: String(i.item ?? ""), qty: String(i.qty ?? "") }))
}));

// Merge browser-saved recipes into the main list (skip any already on GitHub).
// Recipes that were saved straight to GitHub are removed from this browser once the live site has them.
(() => {
  const saved = loadCustomRecipes();
  const onSite = (r) => window.RECIPES.some((x) => x.id === r.id);
  const keep = saved.filter((r) => !(r.committed && onSite(r)));
  if (keep.length !== saved.length) storeCustomRecipes(keep);
  keep.forEach((r) => { if (!onSite(r)) window.RECIPES.push({ ...r, custom: true }); });
})();

function ingredientSet(recipe) {
  return new Set(recipe.ingredients.map((i) => norm(i.item)));
}

function getRecipe(id) {
  return window.RECIPES.find((r) => r.id === id);
}

// All unique ingredient names across every recipe, sorted A–Z.
function allIngredients() {
  const set = new Set();
  window.RECIPES.forEach((r) => ingredientSet(r).forEach((i) => set.add(i)));
  return [...set].sort();
}

// Recipes similar to `recipe`, ranked by Jaccard similarity (shared / total unique).
function similarRecipes(recipe) {
  const base = ingredientSet(recipe);
  return window.RECIPES.filter((r) => r.id !== recipe.id)
    .map((r) => {
      const other = ingredientSet(r);
      const shared = [...base].filter((i) => other.has(i));
      const union = new Set([...base, ...other]);
      return { recipe: r, shared, score: shared.length / union.size };
    })
    .filter((m) => m.shared.length > 0)
    .sort((a, b) => b.score - a.score);
}

// Recipes ranked by how many of the chosen ingredients they use.
function recipesUsing(chosen) {
  const picked = chosen.map(norm);
  return window.RECIPES.map((r) => {
    const set = ingredientSet(r);
    const shared = picked.filter((i) => set.has(i));
    return { recipe: r, shared, score: shared.length / set.size };
  })
    .filter((m) => m.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length || b.score - a.score);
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
           .join("")}</div>
       </div>`
    : "";
  return `
    <a class="card" href="recipe.html?id=${encodeURIComponent(r.id)}">
      ${imageSrc(r) ? `<img class="card-img" src="${escapeHtml(imageSrc(r))}" alt="" loading="lazy" />` : ""}
      <div class="card-body">
        <h3>${escapeHtml(r.title)}</h3>
        <p>${escapeHtml(r.description)}</p>
        <div class="meta">⏱ ${r.time} min · 👥 Serves ${r.serves}</div>
        ${matchHtml}
      </div>
    </a>`;
}
