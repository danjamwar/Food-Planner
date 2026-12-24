# Food-Planner

A web page hosted on GitHub that lets you select a recipe and see other recipes with similar ingredients, or search by the ingredients you have.

## How recipes are stored

**Each recipe is its own file in the `_recipes` folder**, e.g. `_recipes/beef-tacos.md`. The file name (without `.md`) is the recipe's ID in its web address, so use lowercase words joined with dashes.

When you push to GitHub, GitHub Pages (Jekyll) reads every file in `_recipes` and builds the recipe list (`js/recipes.js`) automatically. You never edit `js/recipes.js` by hand.

### Recipe file format

```markdown
---
title: Beef Tacos
description: Spiced beef mince in taco shells with fresh salad and cheese.
image: images/beef-tacos.jpg   # optional
time: 30          # minutes (optional)
serves: 4         # optional
tags: [mexican, beef, family]
difficulty: 2            # optional, 1 (very easy) to 5 (very hard)
goes_with: ["guacamole"] # optional, ids (file names) of recipes that go well with it
ingredients:
  - { item: beef mince, qty: 500 g }
  - { item: onion,      qty: "1, diced" }
  - { item: garlic,     qty: "2 cloves, crushed" }
  - { item: feta,       qty: 100 g, or: goats cheese }
  - { item: sugar,      qty: ½ cup, part: cheesecake, note: caster is best }
---

1. Heat the oil in a pan and cook the onion and garlic until soft.
2. Add the beef mince and cook until browned.
```

- Each ingredient can also have (all optional):
  - **`part`**: which part of the recipe it's for, e.g. `part: sauce`, `part: brownie`. If every part's ingredients sit together (and unlabelled ones come first), the recipe page shows them under headings; otherwise each part is shown as a small label.
  - **`or`**: an alternative, shown as "feta *or goats cheese*".
  - **`note`**: a short note shown under the name, e.g. `note: with skin`.
  - **`optional: true`**: the recipe works without it, so it never counts as missing in "What can I make?". Amounts of `optional`, `to serve` or `to garnish` are treated as optional automatically; `to taste` is not.
  Keep these out of the name itself (no brackets), so the same ingredient always has the same name for matching and the shopping list.
- The part between the `---` lines is the recipe's details. Below it is the method, written as a numbered list.
- **`item`** is used for matching similar recipes, so keep names simple and consistent (always `garlic`, never `minced garlic`). Put amounts and prep in `qty`.
- Put a value in quotes if it contains a comma, a colon or a `#`, e.g. `qty: "1, diced"`.
- **`image`** is optional. Photos live in the `images` folder and are named after the recipe (`images/beef-tacos.jpg`). A full web link works too. Recipes without one just show no picture.
- **Adding new fields is fine**, e.g. `cuisine: Italian` or `image: images/tacos.jpg`. Recipes without the field still work. A page just needs updating to show it.

## Goes well with

`goes_with: ["fried-rice"]` links recipes. Links show both ways (`goesWithFor()` in `js/app.js`): the recipe page lists linked recipes under the tags and in a "🔗 Goes well with" section with **＋ Add all to meal plan**. The edit forms show "Also linked from …" for links stored on the other recipe. Hidden recipes are left out.

## Cooking mode and phones

On a recipe page, **👩‍🍳 Start cooking** (`js/cook.js`) opens a full-screen view: tick-off ingredients, one step at a time (Next/Back, swipe, arrow keys) or all steps, text size A−/A+, and the Screen Wake Lock API to keep the screen on (re-taken when you come back to the tab). Steps come from the numbered list in the recipe body; `##` headings in the body label the steps under them. Ticks are saved per device (`foodPlanner.cooking`) and the page reopens cooking mode after a reload (`#cook`).

The website's add/edit form (`add.html`) is laid out for phones: stacked ingredient cards with ▲▼ reorder, 16px inputs (no iPhone zoom), a sticky Save bar and a method box that grows as you type.

## Meal plan and shopping list

Click **＋ Plan** on recipes, then open **Meal plan** (`plan.html`). It shows your meals, suggests recipes that reuse what you're buying, and builds a combined shopping list with tick-off boxes (made for phones). Items used by several recipes show a **Total** plus each recipe's amount; totals convert Australian measures (tsp 5 ml, tbsp 20 ml, cup 250 ml, g/kg). **Send to your phone** gives a QR code and a link (`plan.html#plan=id1,id2`) that opens the same plan on another device. The plan and ticks are stored in the browser.

## What can I make?

The home page's **What can I make?** tab: tick what you have and recipes are grouped by how many ingredients are missing (Ready to cook / Missing 1 / Missing 2 / 3+), with the missing items named. Pantry basics (`staples`) count as had, an `or` alternative counts, optional ingredients never count, and cuts/forms count as the ingredient ("chicken" ⇄ "chicken thighs", "beef mince" ⇄ "mince", but not "chicken stock" or "rice cakes"). **＋ Plan & shop** adds the recipe to the meal plan and marks what you have as "already have", so the shopping list shows only what's missing. Ticks are remembered in the browser.

- **Grouped by type:** chips are grouped into Protein, Veg & fruit, Dairy & eggs, Carbs & bread, Sauces & condiments, Spices & herbs, Baking & sweet, Other and Equipment, most-used first (`js/ingredient-types.js` guesses the type from the name). Corrections live in `_data/ingredient_types.yml` (`name: Type`), which the offline editor's Ingredients tab writes for you.
- **🏠 My pantry:** things you nearly always have; always counted (saved per device).
- **★ Must include:** click ☆ next to a ticked ingredient to put recipes with it first. Results are grouped by how many ★ items they use (all, then fewer), fewest missing first in each group, so nothing disappears just because no recipe has every ★ item.
- **Favourites ♥ and hidden recipes:** ♡ on cards and recipe pages; the ♡ Favourites filter shows only favourites, and favourites win ties in What can I make. Hide removes a recipe from Browse, What can I make, similar recipes and plan suggestions; "Show hidden (N)" brings it back. Both are stored per device (`foodPlanner.favourites`, `foodPlanner.hidden`).
- **Filters:** tags (click any #tag, or pick in the filter bar; several tags = recipes with all of them) and a maximum difficulty. They apply to Browse and What can I make and are saved per device.
- **Equipment** (toothpicks, alfoil, skewers, baking paper…) is its own type: it never counts as missing and goes in "Basics & equipment" on the shopping list.
- **Combined items** like "salt, pepper and cayenne" count as had when you have every part; only the missing parts are named.
- On phones each section shows 6 chips, and a floating "See N recipes ↓" button jumps to the results.
- On the meal plan's shopping list, an `or` alternative is shown per recipe, with a 💡 tip when the alternative is already on the list or is a pantry basic.

## How matching works

- Ingredient names are compared by a simplified key, so plurals, spelling variants, synonyms and words like "ground"/"fresh" don't stop a match (`js/ingredient-tidy.js`).
- Pantry basics listed under `staples:` in `_config.yml` are ignored for matching and go in a separate shopping-list section. Edit that list as you like.
- Each ingredient is weighted by how rare it is across all recipes, so sharing an unusual ingredient counts for more.

## Adding or editing a recipe

Use **Add recipe** on the live site, or **Edit recipe** on any recipe page. You can choose a photo in the form. It's resized automatically and saved as `images/<recipe-id>.jpg`.

### Connect to GitHub once (recommended)

Then **Save** puts the recipe file *and* its photo onto GitHub in one commit, with nothing else to click. The site updates in about a minute.

1. Go to GitHub → Settings → Developer settings → **Fine-grained tokens → Generate new token** ([direct link](https://github.com/settings/personal-access-tokens/new)).
2. Under **Repository access**, choose **Only select repositories** and pick `Food-Planner`.
3. Under **Repository permissions**, set **Contents** to **Read and write**.
4. Generate it, then paste it into **GitHub connection** at the top of the Add recipe page.

The token is stored only in that browser. Use **Disconnect** on shared computers. When the token expires, just make a new one.

### Without connecting

After saving, the form walks you through it:

1. **Add to GitHub** opens GitHub with the recipe file filled in. Click **Commit changes**. (For edits, **Update on GitHub** copies the new version and opens the file. Select all, paste and commit.)
2. If you chose a photo, **Download photo** gives you the resized, correctly named file, and **Open GitHub upload page** opens the `images` folder. Drag it in and commit.

### Offline, on your computer

Open `editor.html` from this folder in **Chrome or Edge** (double-click it). Click **Select your Food-Planner folder** and allow access. You can then pick any recipe (or **+ New**), edit it in a form and **Save** (Ctrl+S). Changes and photos are written straight into `_recipes` and `images`. Commit and push to publish them. Any extra fields in a recipe file (e.g. `cuisine`) are kept. `editor.html` is excluded from the website.

The editor's **Ingredients** tab lists every ingredient name with the recipes that use it, suggests likely duplicates (plurals, spelling variants like chilli/chili, synonyms like cilantro/coriander, "ground cumin" vs "cumin", small typos), and lets you merge or rename names across all recipe files at once, with a preview and Undo.

### By hand

Copy a file in `_recipes`, rename it and edit it. Put any photo in `images` and add an `image:` line. Then commit and push.

## Site structure

```
_config.yml    Jekyll settings (tells GitHub Pages about the _recipes folder)
_recipes/      One .md file per recipe  <- add recipes here
images/        Recipe photos
index.html     Home: browse/search recipes + "search by ingredients"
recipe.html    Recipe detail (recipe.html?id=...) + similar recipes
plan.html      Meal plan + shopping list
add.html       Add/edit form (on the website)
editor.html    Offline editor (open from your folder in Chrome/Edge)
about.html     How it works
css/styles.css Styles
js/recipes.js  Template that GitHub Pages turns into the recipe list
js/app.js      Shared code (matching, saving, GitHub links)
js/github.js   Saving straight to GitHub (token, one-commit upload)
js/recipe-file.js  Reading/writing recipe files and resizing photos (site + editor)
js/ingredient-tidy.js  Ingredient name keys (matching), duplicate suggestions + renaming (editor)
js/plan.js     Meal plan storage, plan buttons, shopping list
js/cook.js     Cooking mode (recipe page)
js/ingredient-types.js  Ingredient sections for "What can I make?" (+ _data/ingredient_types.yml corrections)
js/vendor/qrcode.js  QR codes for "Send to your phone" (MIT)
js/vendor/     js-yaml (reads recipe files in the offline editor)
```

## Publishing on GitHub Pages

1. Push this folder to a GitHub repo on the `main` branch.
2. In the repo, go to **Settings → Pages**.
3. Under **Source**, pick **Deploy from a branch**, then choose `main` and `/ (root)`, and save.
4. The site goes live at `https://<username>.github.io/<repo>/` within a minute or two.

## Previewing on your PC

Because GitHub builds the recipe list, opening `index.html` straight from the folder shows no recipes (the page says so). Either check the live site after pushing, or install [Jekyll](https://jekyllrb.com/docs/installation/windows/) and run `jekyll serve` in this folder, then open http://localhost:4000.
