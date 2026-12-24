// Meal plan + shopping list. The plan is kept in this browser; "Send to phone" shares it as a link.

const PLAN_KEY = "foodPlanner.plan";
const TICKS_KEY = "foodPlanner.shopTicked";
const HAVE_KEY = "foodPlanner.shopHave"; // items marked "already have" by whoever sent the plan

function loadPlan() {
  try {
    const v = JSON.parse(localStorage.getItem(PLAN_KEY));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}

function savePlan(ids) {
  try { localStorage.setItem(PLAN_KEY, JSON.stringify([...new Set(ids)])); } catch {}
  updatePlanUI();
}

// Recipes in the plan that still exist on the site.
function planRecipes() {
  return loadPlan().map(getRecipe).filter(Boolean);
}

const inPlan = (id) => loadPlan().includes(id);

function togglePlan(id) {
  const plan = loadPlan();
  const adding = !plan.includes(id);
  savePlan(adding ? [...plan, id] : plan.filter((x) => x !== id));
  return adding;
}

function loadTicks() {
  try { return JSON.parse(localStorage.getItem(TICKS_KEY)) || {}; } catch { return {}; }
}
function saveTicks(t) {
  try { localStorage.setItem(TICKS_KEY, JSON.stringify(t)); } catch {}
}

function loadHave() {
  try { return new Set(JSON.parse(localStorage.getItem(HAVE_KEY)) || []); } catch { return new Set(); }
}
function saveHave(set) {
  try { localStorage.setItem(HAVE_KEY, JSON.stringify([...set])); } catch {}
}

// "＋ Plan" / "✓ In plan" button (used on cards and recipe pages).
function planButton(id, big = false) {
  const on = inPlan(id);
  return `<button type="button" class="plan-btn${on ? " in" : ""}${big ? " plan-btn-big" : ""}" data-plan="${escapeHtml(id)}"
    aria-pressed="${on}" title="${on ? "Remove from" : "Add to"} your meal plan">${on ? "✓ In plan" : "＋ Plan"}</button>`;
}

// Keep the nav count and every plan button up to date.
function updatePlanUI() {
  const count = planRecipes().length;
  document.querySelectorAll(".plan-count").forEach((el) => { el.textContent = count; el.hidden = !count; });
  document.querySelectorAll("[data-plan]").forEach((btn) => {
    const on = inPlan(btn.dataset.plan);
    btn.classList.toggle("in", on);
    btn.setAttribute("aria-pressed", on);
    btn.textContent = on ? "✓ In plan" : "＋ Plan";
  });
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-plan]");
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  const r = getRecipe(btn.dataset.plan);
  const added = togglePlan(btn.dataset.plan);
  if (typeof showToast === "function" && r) {
    showToast(added ? `Added ${r.title} to your meal plan.` : `Removed ${r.title} from your meal plan.`);
  }
  if (typeof window.onPlanChanged === "function") window.onPlanChanged();
});

document.addEventListener("DOMContentLoaded", updatePlanUI);

// ---------- Shopping list ----------
const FRACTIONS = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
// Volumes in ml (Australian measures: 1 tbsp = 20 ml, 1 cup = 250 ml), weights in g.
const VOLUME = { tsp: 5, tbsp: 20, cup: 250, ml: 1, l: 1000 };
const WEIGHT = { g: 1, kg: 1000 };
const UNIT_ALIASES = {
  gram: "g", grams: "g", gm: "g", kilogram: "kg", kilograms: "kg", kgs: "kg",
  millilitre: "ml", millilitres: "ml", milliliter: "ml", milliliters: "ml", mls: "ml",
  litre: "l", litres: "l", liter: "l", liters: "l",
  teaspoon: "tsp", teaspoons: "tsp", tsps: "tsp", tablespoon: "tbsp", tablespoons: "tbsp", tbsps: "tbsp", tbs: "tbsp",
  cups: "cup", cloves: "clove", cans: "can", tins: "tin", handfuls: "handful", heads: "head", bunches: "bunch",
  sheets: "sheet", slices: "slice", sticks: "stick", pinches: "pinch", punnets: "punnet", blocks: "block", packets: "packet"
};
const NO_PLURAL = new Set(["g", "kg", "ml", "l", "tsp", "tbsp"]);

function readNumber(str) {
  const m = String(str).match(/^(\d+(?:\.\d+)?)?\s*([½¼¾⅓⅔⅛])?$/);
  if (!m || (!m[1] && !m[2])) return null;
  return (m[1] ? parseFloat(m[1]) : 0) + (m[2] ? FRACTIONS[m[2]] : 0);
}

// "1–2 tbsp" -> { lo: 1, hi: 2, unit: "tbsp" }; "250 g, softened" -> 250 g; "3" -> count.
// Returns null for things like "to taste" or "a handful".
function parseAmount(q) {
  let s = String(q).trim().toLowerCase().split(",")[0].replace(/\(.*?\)/g, "").trim();
  const m = s.match(/^([\d.]+\s*[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛])(?:\s*(?:–|-|to)\s*([\d.]+\s*[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛]))?\s*([a-z][a-z ]*)?$/);
  if (!m) return null;
  const lo = readNumber(m[1].replace(/\s+/g, "")), hi = m[2] ? readNumber(m[2].replace(/\s+/g, "")) : lo;
  if (lo === null || hi === null) return null;
  let unit = (m[3] || "").trim().split(/\s+/).slice(0, 2).join(" ");
  if (UNIT_ALIASES[unit]) unit = UNIT_ALIASES[unit];
  else if (unit && !unit.includes(" ") && unit.length > 3 && unit.endsWith("s")) unit = unit.slice(0, -1);
  else if (unit.includes(" ")) { const w = unit.split(" "); const last = UNIT_ALIASES[w[1]] || w[1].replace(/s$/, ""); unit = `${w[0]} ${last}`; }
  return { lo, hi, unit };
}

function formatNumber(n) {
  const whole = Math.floor(n + 1e-9);
  const rest = n - whole;
  const frac = Object.entries(FRACTIONS).find(([, v]) => Math.abs(v - rest) < 0.02);
  if (rest < 0.02) return String(whole);
  if (frac) return (whole ? whole : "") + frac[0];
  return String(Math.round(n * 100) / 100);
}
const quarter = (n) => Math.round(n * 4) / 4 || n;
const range = (lo, hi, f = formatNumber) => (Math.abs(lo - hi) < 1e-9 ? f(lo) : `${f(lo)}–${f(hi)}`);
const withUnit = (text, n, unit) => (unit ? `${text} ${unit}${n > 1 && !NO_PLURAL.has(unit) ? "s" : ""}` : text);

// Total of several amounts, e.g. ["1 tbsp", "2 tsp", "to taste"] -> "1½ tbsp, plus to taste".
// Metric is added up (g/kg, ml/L). Spoons and cups are added up when they're mixed
// (Australian measures). Different kinds of amount are joined: "4 cloves + 2 tbsp".
function totalQty(qtys) {
  const groups = new Map(); // kind -> { lo, hi, units:Set }
  const other = [];
  qtys.map((q) => String(q || "").trim()).filter(Boolean).forEach((q) => {
    const a = parseAmount(q);
    if (!a) { if (!other.includes(q.toLowerCase())) other.push(q.toLowerCase()); return; }
    let kind = "u:" + a.unit, f = 1;
    if (VOLUME[a.unit]) { kind = "volume"; f = VOLUME[a.unit]; }
    else if (WEIGHT[a.unit]) { kind = "weight"; f = WEIGHT[a.unit]; }
    const g = groups.get(kind) || { lo: 0, hi: 0, units: new Set(), unit: a.unit };
    g.lo += a.lo * f; g.hi += a.hi * f; g.units.add(a.unit);
    groups.set(kind, g);
  });
  const parts = [...groups.entries()].map(([kind, g]) => {
    if (kind === "weight") return g.hi >= 1000 ? `${range(g.lo / 1000, g.hi / 1000)} kg` : `${range(g.lo, g.hi)} g`;
    if (kind === "volume") {
      const u = [...g.units];
      if (u.length === 1) return withUnit(range(g.lo / VOLUME[u[0]], g.hi / VOLUME[u[0]]), g.hi / VOLUME[u[0]], u[0]);
      if (u.includes("ml") || u.includes("l")) return g.hi >= 1000 ? `${range(g.lo / 1000, g.hi / 1000)} L` : `${range(g.lo, g.hi)} ml`;
      const unit = u.includes("cup") && g.hi >= 62.5 ? "cup" : g.hi >= 20 ? "tbsp" : "tsp";
      const lo = quarter(g.lo / VOLUME[unit]), hi = quarter(g.hi / VOLUME[unit]);
      return withUnit(range(lo, hi), hi, unit);
    }
    return withUnit(range(g.lo, g.hi), g.hi, g.unit);
  });
  if (!parts.length) return other.join(", ");
  return parts.join(" + ") + (other.length ? `, plus ${other.join(", ")}` : "");
}

// recipes -> { toBuy: [...], basics: [...] }, each item { key, name, uses: [{ qty, recipe }], total }
function buildShoppingList(recipes) {
  const items = new Map();
  recipes.forEach((r) => {
    r.ingredients.forEach((i) => {
      const name = i.item.trim();
      if (!name) return;
      const key = ingKey(name);
      // Basics, equipment and lists made only of basics ("salt and pepper") go in "check you have these".
      const basic = isStaple(name) || isEquipment(name) || (listParts(name).length > 0 && listParts(name).every(isStaple));
      if (!items.has(key)) items.set(key, { key, name: name.toLowerCase(), staple: basic, uses: [], alts: [] });
      const it = items.get(key);
      it.uses.push({ qty: i.qty.trim(), recipe: r.title, part: i.part || "", optional: isOptionalIngredient(i),
        alts: ingredientAlternatives(i) });
      if (i.or && !it.alts.includes(i.or)) it.alts.push(i.or);
    });
  });
  const list = [...items.values()].map((it) => ({ ...it, total: it.uses.length > 1 ? totalQty(it.uses.map((u) => u.qty)) : "",
      optional: it.uses.every((u) => u.optional) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  // When an item's alternative is also on the list (or is a basic), say so: buying one may cover both.
  const sameThing = (a, b) => ingKey(a) === ingKey(b) || (typeof TIDY !== "undefined" && TIDY.sameFamily(a, b));
  list.forEach((it) => {
    it.altHints = [];
    it.uses.forEach((u) => u.alts.forEach((alt) => {
      const other = list.find((o) => o !== it && sameThing(o.name, alt));
      if (other || isStaple(alt)) it.altHints.push({ alt, recipe: u.recipe, otherKey: other ? other.key : null, staple: !other });
    }));
  });
  return { toBuy: list.filter((i) => !i.staple), basics: list.filter((i) => i.staple) };
}

// Recipes that reuse what's already on the shopping list, best first.
function planSuggestions(limit = 4) {
  const plan = planRecipes();
  if (!plan.length) return [];
  const w = ingredientWeights();
  const buying = new Map();
  plan.forEach((r) => matchKeys(r).forEach((name, k) => buying.set(k, name)));
  return visibleRecipes().filter((r) => !inPlan(r.id))
    .map((r) => {
      const keys = matchKeys(r);
      const shared = [...keys.keys()].filter((k) => buying.has(k)).sort((a, b) => w(b) - w(a));
      return { recipe: r, shared: shared.map((k) => keys.get(k)), extra: keys.size - shared.length,
               score: keys.size ? weightOf(shared, w) / weightOf(keys.keys(), w) : 0 };
    })
    .filter((s) => s.shared.length)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
