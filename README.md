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
time: 30          # minutes
serves: 4
tags: [mexican, beef, family]
ingredients:
  - { item: beef mince, qty: 500 g }
  - { item: onion,      qty: "1, diced" }
  - { item: garlic,     qty: "2 cloves, crushed" }
---

1. Heat the oil in a pan and cook the onion and garlic until soft.
2. Add the beef mince and cook until browned.
```

- The part between the `---` lines is the recipe's details. Below it is the method, written as a numbered list.
- **`item`** is used for matching similar recipes, so keep names simple and consistent (always `garlic`, never `minced garlic`). Put amounts and prep in `qty`.
- Put a value in quotes if it contains a comma, a colon or a `#`, e.g. `qty: "1, diced"`.
- **`image`** is optional. Put photos in an `images` folder and use a path like `images/beef-tacos.jpg`, or use a full web link. Recipes without one just show no picture.
- **Adding new fields is fine**, e.g. `cuisine: Italian` or `image: images/tacos.jpg`. Recipes without the field still work. A page just needs updating to show it.

## Adding a recipe

**Easiest: use the form.** On the live site, go to **Add recipe**, fill it in and click **Save**, then **Add to GitHub**. GitHub opens with the new file already filled in, so just click **Commit changes**. The site updates in a minute or two.

**By hand:** copy an existing file in `_recipes`, rename it, edit it, then commit and push. You can do this on the GitHub website too: open the `_recipes` folder and choose **Add file → Create new file**.

## Editing a recipe

Open the recipe and click **Edit recipe**. Change it in the form and click **Save changes**, then **Update on GitHub**. That copies the updated recipe and opens the file in GitHub's editor. Select everything there (Ctrl+A), paste (Ctrl+V) and click **Commit changes**.

You can also just edit the file in `_recipes` directly.

## Site structure

```
_config.yml    Jekyll settings (tells GitHub Pages about the _recipes folder)
_recipes/      One .md file per recipe  <- add recipes here
index.html     Home: browse/search recipes + "search by ingredients"
recipe.html    Recipe detail (recipe.html?id=...) + similar recipes
add.html       Add-a-recipe form
about.html     How it works
css/styles.css Styles
js/recipes.js  Template that GitHub Pages turns into the recipe list
js/app.js      Shared code (matching, saving, GitHub link)
```

## Publishing on GitHub Pages

1. Push this folder to a GitHub repo on the `main` branch.
2. In the repo, go to **Settings → Pages**.
3. Under **Source**, pick **Deploy from a branch**, then choose `main` and `/ (root)`, and save.
4. The site goes live at `https://<username>.github.io/<repo>/` within a minute or two.

## Previewing on your PC

Because GitHub builds the recipe list, opening `index.html` straight from the folder shows no recipes (the page says so). Either check the live site after pushing, or install [Jekyll](https://jekyllrb.com/docs/installation/windows/) and run `jekyll serve` in this folder, then open http://localhost:4000.
