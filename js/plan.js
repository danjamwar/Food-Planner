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
const UNIT_ALIASES = {
  g: "g", gram: "g", grams: "g", kg: "kg", ml: "ml", l: "l", litre: "l", litres: "l", liter: "l", liters: "l",
  tsp: "tsp", teaspoon: "tsp", teaspoons: "tsp", tbsp: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp",
  cup: "cup", cups: "cup", clove: "clove", cloves: "clove", can: "can", cans: "can", tin: "tin", tins: "tin"
};

// "1½ tbsp" -> { n: 1.5, unit: "tbsp" }. Returns null for anything else ("to taste", "1, diced", "1–2 tbsp").
function parseQty(q) {
  const m = String(q).trim().toLowerCase().match(/^(\d+(?:\.\d+)?)?\s*([½¼¾⅓⅔⅛])?\s*([a-z]+)?$/);
  if (!m || (!m[1] && !m[2])) return null;
  const unit = m[3] ? UNIT_ALIASES[m[3]] : "";
  if (m[3] && !unit) return null;
  return { n: (m[1] ? parseFloat(m[1]) : 0) + (m[2] ? FRACTIONS[m[2]] : 0), unit };
}

function formatNumber(n) {
  const whole = Math.floor(n + 1e-9);
  const rest = n - whole;
  const frac = Object.entries(FRACTIONS).find(([, v]) => Math.abs(v - rest) < 0.02);
  if (rest < 0.02) return String(whole);
  if (frac) return (whole ? whole : "") + frac[0];
  return String(Math.round(n * 100) / 100);
}

// Add up quantities when they're all simple amounts in the same unit ("1 tbsp" + "2 tbsp" = "3 tbsp").
function combineQty(qtys) {
  const filled = qtys.filter((q) => q.trim());
  if (filled.length < 2) return null;
  const parsed = filled.map(parseQty);
  if (parsed.some((p) => !p) || new Set(parsed.map((p) => p.unit)).size !== 1) return null;
  const total = parsed.reduce((s, p) => s + p.n, 0);
  const unit = parsed[0].unit;
  const plural = unit && total > 1 && ["cup", "clove", "can", "tin"].includes(unit) ? "s" : "";
  return `${formatNumber(total)}${unit ? " " + unit + plural : ""}`;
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
  const list = [...items.values()].map((it) => ({ ...it, total: combineQty(it.uses.map((u) => u.qty)),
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
  return window.RECIPES.filter((r) => !inPlan(r.id))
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
