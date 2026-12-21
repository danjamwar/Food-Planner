// Ingredient tidy-up helpers for the offline editor (editor.html).
// Finds ingredient names that are probably the same thing, e.g. "spring onion" / "spring onions",
// "chilli" / "chili", "cumin" / "ground cumin", "cilantro" / "coriander".
// These are only suggestions: you choose what gets merged.

const TIDY = (() => {
  // Different words for the same ingredient (left side is treated as the right side).
  const SYNONYMS = {
    "cilantro": "coriander",
    "scallion": "spring onion",
    "green onion": "spring onion",
    "shallot green": "spring onion",
    "shrimp": "prawn",
    "bell pepper": "capsicum",
    "courgette": "zucchini",
    "aubergine": "eggplant",
    "arugula": "rocket",
    "garbanzo bean": "chickpea",
    "cornstarch": "cornflour",
    "powdered sugar": "icing sugar",
    "confectioners sugar": "icing sugar",
    "ground beef": "beef mince",
    "minced beef": "beef mince",
    "ground pork": "pork mince",
    "minced pork": "pork mince",
    "ground chicken": "chicken mince",
    "minced chicken": "chicken mince",
    "ground lamb": "lamb mince",
    "minced lamb": "lamb mince",
    "heavy cream": "thickened cream",
    "double cream": "thickened cream",
    "stock": "broth",
    "mince meat": "mince",
    "minced meat": "mince",
    "meat mince": "mince"
  };

  // Spelling variants of single words.
  const SPELLING = {
    "chilli": "chili", "chile": "chili", "chillies": "chili", "chilies": "chili",
    "yoghurt": "yogurt", "coriandre": "coriander", "tumeric": "turmeric",
    "zuchini": "zucchini", "parmesan": "parmesan", "parmigiano": "parmesan"
  };

  // Words that describe how an ingredient is prepared, not what it is.
  const DESCRIPTORS = new Set([
    "ground", "fresh", "dried", "dry", "raw", "chopped", "minced", "sliced", "diced", "grated",
    "frozen", "whole", "large", "small", "medium", "finely", "roughly", "toasted", "unsalted",
    "salted", "crushed", "shredded", "peeled", "cooked", "canned", "tinned", "organic", "extra",
    "uncooked", "thinly", "thickly", "leftover", "boneless", "skinless", "trimmed", "halved", "quartered"
  ]);
  const FILLER = new Set(["or", "and", "and/or", "of", "with", "a", "the"]);

  function singular(word) {
    if (word.length <= 3) return word;
    if (/ies$/.test(word) && word.length > 4) return word.slice(0, -3) + "y";
    if (/oes$/.test(word)) return word.slice(0, -2);
    if (/(ch|sh|x|ss|z)es$/.test(word)) return word.slice(0, -2);
    if (/s$/.test(word) && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
    return word;
  }

  // The simplified words of a name (same rules as key(), but kept as separate words).
  function words(name) {
    return key(name, true);
  }

  // Cuts and forms of the same ingredient: "chicken" covers "chicken thighs", "salmon fillets",
  // "beef mince", "chicken pieces on the bone", and the other way round.
  // Anything else (soup, stock, sauce, cakes, vinegar…) is a different product.
  const CUTS = new Set(["breast", "thigh", "wing", "drumstick", "fillet", "mince", "piece", "leg", "steak",
    "chop", "cutlet", "tenderloin", "bone", "on", "the", "whole", "bbq", "roast", "rasher", "strip", "slice",
    "chunk", "cube", "loin", "shoulder", "belly", "shank", "portion", "maryland", "tail", "meat"]);
  const ANIMALS = new Set(["beef", "pork", "lamb", "chicken", "turkey", "veal", "kangaroo", "goat", "duck"]);
  function sameFamily(a, b) {
    const wa = words(a), wb = words(b);
    if (!wa.length || !wb.length) return false;
    const [small, big] = wa.length <= wb.length ? [wa, wb] : [wb, wa];
    if (!small.every((w) => big.includes(w))) return false;
    const extra = big.filter((w) => !small.includes(w));
    if (!extra.length) return false;
    if (extra.every((w) => CUTS.has(w))) return true;
    // A recipe that just says "mince" or "steak" is covered by "beef mince", "lamb steak", etc.
    return small.every((w) => CUTS.has(w)) && extra.every((w) => ANIMALS.has(w));
  }

  // A simplified "comparison key" for a name. Names with the same key are probably the same.
  function key(name, asWords = false) {
    let s = String(name).toLowerCase()
      .replace(/\(.*?\)/g, " ")        // drop notes in brackets: "peanuts (with skin)"
      .replace(/[-_/,.]/g, " ")
      .replace(/\s+/g, " ").trim();
    let words = s.split(" ").filter((w) => w && !FILLER.has(w)).map(singular).map((w) => SPELLING[w] || w);
    s = words.join(" ");
    if (SYNONYMS[s]) s = SYNONYMS[s];
    words = s.split(" ");
    const core = words.filter((w) => !DESCRIPTORS.has(w));
    if (core.length) words = core;
    s = words.join(" ");
    if (SYNONYMS[s]) s = SYNONYMS[s];
    if (asWords) return s.split(" ").filter(Boolean);
    return s.replace(/ /g, ""); // "cous cous" = "couscous"
  }

  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let diag = prev[0];
      prev[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const tmp = prev[j];
        prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
        diag = tmp;
      }
    }
    return prev[b.length];
  }

  // Likely typos: "corriander" vs "coriander".
  function closeEnough(a, b) {
    const len = Math.min(a.length, b.length);
    if (len < 5) return false;
    return distance(a, b) <= (len >= 10 ? 2 : 1);
  }

  // names: array of distinct (lower-case) ingredient names.
  // Returns groups (arrays of names) that are probably duplicates of each other.
  function findDuplicateGroups(names) {
    const parent = new Map(names.map((n) => [n, n]));
    const find = (n) => (parent.get(n) === n ? n : (parent.set(n, find(parent.get(n))), parent.get(n)));
    const join = (a, b) => parent.set(find(a), find(b));
    const keys = names.map((n) => [n, key(n)]);
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        const [a, ka] = keys[i], [b, kb] = keys[j];
        if (ka === kb || closeEnough(ka, kb)) join(a, b);
      }
    }
    const groups = new Map();
    names.forEach((n) => {
      const root = find(n);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(n);
    });
    return [...groups.values()].filter((g) => g.length > 1).map((g) => g.sort());
  }

  // Rename ingredients in one recipe. fromSet: lower-case names to replace; to: new name.
  // If the recipe ends up with the same ingredient twice, the rows are combined ("1 tbsp + 2 tsp").
  // Rows for different parts of a recipe (e.g. sugar for the brownie and for the cheesecake) are kept apart.
  function renameInRecipe(ingredients, fromSet, to) {
    const out = [];
    let changed = false;
    for (const ing of ingredients) {
      const lower = ing.item.trim().toLowerCase();
      const item = fromSet.has(lower) ? to : ing.item;
      if (item !== ing.item) changed = true;
      // Keep extra describing words as a note: "frozen spinach" -> "spinach", note "frozen".
      let note = ing.note || "";
      if (fromSet.has(lower)) {
        const toWords = to.toLowerCase().split(/\s+/);
        const oldWords = lower.replace(/[()]/g, " ").split(/\s+/).filter(Boolean);
        const extra = oldWords.filter((w) => !toWords.includes(w) && !toWords.includes(w.replace(/s$/, "")) && !toWords.includes(w + "s"));
        const contained = toWords.every((w) => oldWords.includes(w) || oldWords.includes(w + "s") || oldWords.includes(w.replace(/s$/, "")));
        if (contained && extra.length && !note.toLowerCase().includes(extra.join(" "))) {
          note = note ? `${extra.join(" ")}, ${note}` : extra.join(" ");
        }
      }
      const existing = out.find((o) => o.item.trim().toLowerCase() === item.trim().toLowerCase() &&
        (o.part || "") === (ing.part || "") && (o.or || "") === (ing.or || "") && (o.note || "") === note);
      if (existing && fromSet.has(lower)) {
        const qtys = [existing.qty, ing.qty].map((q) => q.trim()).filter(Boolean);
        existing.qty = [...new Set(qtys)].join(" + ");
        changed = true;
      } else {
        const row = { ...ing, item };
        if (note) row.note = note;
        out.push(row);
      }
    }
    return { ingredients: out, changed };
  }

  return { key, words, sameFamily, findDuplicateGroups, renameInRecipe };
})();

if (typeof module !== "undefined") module.exports = TIDY;
