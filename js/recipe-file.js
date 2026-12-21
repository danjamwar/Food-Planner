// Reading and writing recipe files (_recipes/*.md) and preparing photos.
// Shared by the website and the offline editor (editor.html).

// Fields the forms know about. Anything else in a file (e.g. "cuisine") is kept as-is.
const KNOWN_FIELDS = ["title", "description", "image", "time", "serves", "tags", "ingredients"];

const yamlString = (v) => JSON.stringify(String(v ?? "")); // a quoted YAML string

// Extra details an ingredient can have (all optional):
//   part: which part of the recipe it's for, e.g. "brownie", "sauce"
//   or:   an alternative, e.g. "goats cheese"
//   note: a short note, e.g. "with skin"
//   optional: true when the recipe works without it
const INGREDIENT_EXTRAS = ["part", "or", "note"];

// Optional if ticked, or if the amount says so: "optional", "to serve", "to garnish".
// ("to taste" is NOT optional: it's a flexible amount of something the recipe needs.)
function isOptionalIngredient(i) {
  if (i.optional === true) return true;
  const q = String(i.qty || "").trim().toLowerCase();
  return /\boptional\b/.test(q) || /^(to serve|to garnish|for serving|garnish)\b/.test(q);
}

// The alternatives in an "or", e.g. "basil, oregano or parsley" -> ["basil", "oregano", "parsley"].
function ingredientAlternatives(i) {
  return String(i.or || "").split(/,|\s+(?:and\/or|or)\s+/i).map((s) => s.trim()).filter(Boolean);
}

function ingredientLine(i) {
  const fields = [`item: ${yamlString(i.item)}`, `qty: ${yamlString(i.qty)}`];
  INGREDIENT_EXTRAS.forEach((k) => { if (String(i[k] ?? "").trim()) fields.push(`${k}: ${yamlString(String(i[k]).trim())}`); });
  if (i.optional === true) fields.push("optional: true");
  return `  - { ${fields.join(", ")} }`;
}

// Recipe object -> file text.
function recipeToMarkdown(r) {
  const lines = [
    "---",
    `title: ${yamlString(r.title)}`,
    `description: ${yamlString(r.description)}`,
    ...(r.image ? [`image: ${yamlString(r.image)}`] : []),
    ...(Number(r.time) > 0 ? [`time: ${Number(r.time)}`] : []),
    ...(Number(r.serves) > 0 ? [`serves: ${Number(r.serves)}`] : []),
    `tags: [${(r.tags || []).map(yamlString).join(", ")}]`,
    "ingredients:",
    ...r.ingredients.map(ingredientLine)
  ];
  if (r.extra && Object.keys(r.extra).length && window.jsyaml) {
    lines.push(window.jsyaml.dump(r.extra, { lineWidth: -1 }).trimEnd());
  }
  lines.push("---", "", ...(r.steps || []).map((s, n) => `${n + 1}. ${s}`), "");
  return lines.join("\n");
}

// File text -> recipe object. Needs js/vendor/js-yaml.min.js on the page.
function parseRecipeFile(text, id) {
  const match = text.replace(/^﻿/, "").match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n([\s\S]*))?$/);
  if (!match) throw new Error("It doesn't start with a --- details section.");
  let data;
  try {
    data = window.jsyaml.load(match[1]) || {};
  } catch (err) {
    throw new Error(`The details section has a mistake: ${err.reason || err.message}`);
  }
  const steps = (match[2] || "")
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^(\d+[.)]|[-*])\s+/, ""))
    .filter(Boolean);
  const extra = {};
  Object.keys(data).forEach((k) => { if (!KNOWN_FIELDS.includes(k)) extra[k] = data[k]; });
  const tags = Array.isArray(data.tags) ? data.tags : data.tags ? String(data.tags).split(",") : [];
  return {
    id,
    title: String(data.title ?? id),
    description: String(data.description ?? ""),
    image: String(data.image ?? ""),
    time: data.time ?? "",
    serves: data.serves ?? "",
    tags: tags.map((t) => String(t).trim()).filter(Boolean),
    ingredients: (Array.isArray(data.ingredients) ? data.ingredients : []).map(cleanIngredient),
    steps,
    extra
  };
}

// Any ingredient (from a file or the site's data) -> { item, qty, part?, or?, note? } as plain text.
function cleanIngredient(i) {
  if (!i || typeof i !== "object") return { item: String(i ?? ""), qty: "" };
  const out = { item: String(i.item ?? ""), qty: String(i.qty ?? "") };
  INGREDIENT_EXTRAS.forEach((k) => {
    const v = Array.isArray(i[k]) ? i[k].join(", ") : String(i[k] ?? "").trim();
    if (v) out[k] = v;
  });
  if (i.optional === true || /^(true|yes)$/i.test(String(i.optional ?? ""))) out.optional = true;
  return out;
}

// Resize a chosen photo and convert it to JPEG.
// Returns { base64, fullDataUrl } (max 1600px) for saving and { preview } (max 800px) for showing.
async function prepareImage(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That file couldn't be read as an image. Try a JPG or PNG.");
  }
  const toJpeg = (max, quality) => {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // transparent PNGs get a white background
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  };
  const full = toJpeg(1600, 0.85);
  return { base64: full.split(",")[1], fullDataUrl: full, preview: toJpeg(800, 0.8) };
}

// ---------- Ingredient rows in forms (website form + offline editor) ----------
const COMMON_PARTS = ["base", "batter", "crumble", "dough", "dressing", "filling", "glaze", "icing",
  "marinade", "sauce", "topping", "to serve"];

// The "⋯" button and the hidden Part / Or / Note boxes for one ingredient row.
function ingredientExtrasHtml(i = {}) {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const has = INGREDIENT_EXTRAS.some((k) => String(i[k] ?? "").trim()) || i.optional === true;
  return {
    button: `<button type="button" class="more-btn${has ? " has-extras" : ""}" aria-expanded="${has}" title="Part of recipe, alternative, note">⋯</button>`,
    panel: `<div class="ing-extra"${has ? "" : " hidden"}>
        <label>Part <input class="ing-part" list="known-parts" placeholder="e.g. sauce, base" value="${esc(i.part)}" /></label>
        <label>Or <input class="ing-or" placeholder="alternative, e.g. goats cheese" value="${esc(i.or)}" /></label>
        <label>Note <input class="ing-note" placeholder="e.g. with skin" value="${esc(i.note)}" /></label>
        <label class="opt-label"><input type="checkbox" class="ing-optional"${i.optional === true ? " checked" : ""} /> Optional</label>
      </div>`
  };
}

// Read one form row back into an ingredient.
function readIngredientRow(row) {
  const val = (sel) => (row.querySelector(sel)?.value || "").trim();
  const out = { item: val(".ing-item").toLowerCase(), qty: val(".ing-qty") };
  const part = val(".ing-part").toLowerCase(), alt = val(".ing-or"), note = val(".ing-note");
  if (part) out.part = part;
  if (alt) out.or = alt;
  if (note) out.note = note;
  if (row.querySelector(".ing-optional")?.checked) out.optional = true;
  return out;
}

// Parts used in these recipes plus common ones, for the Part box suggestions.
function knownPartsHtml(recipes) {
  const set = new Set(COMMON_PARTS);
  recipes.forEach((r) => (r.ingredients || []).forEach((i) => i.part && set.add(String(i.part).toLowerCase())));
  return [...set].sort().map((p) => `<option value="${p.replace(/"/g, "&quot;")}">`).join("");
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".more-btn");
  if (!btn) return;
  const panel = btn.closest(".ingredient-row").querySelector(".ing-extra");
  panel.hidden = !panel.hidden;
  btn.setAttribute("aria-expanded", !panel.hidden);
  if (!panel.hidden) panel.querySelector("input").focus();
});
