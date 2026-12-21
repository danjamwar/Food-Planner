// Ingredient types: which section an ingredient appears in on "What can I make?".
// Guessed automatically from the name. Fix any wrong guesses in the offline editor
// (Ingredients tab → Type), which saves them in _data/ingredient_types.yml.

const ING_TYPES = (() => {
  const TYPES = ["Protein", "Veg & fruit", "Dairy & eggs", "Carbs & bread", "Sauces & condiments",
    "Spices & herbs", "Baking & sweet", "Other", "Equipment"];

  // Whole names (after simplifying) that need a specific answer.
  const PHRASES = {
    "lemon juice": "Veg & fruit", "lime juice": "Veg & fruit", "orange juice": "Veg & fruit",
    "lemon zest": "Veg & fruit", "orange zest": "Veg & fruit", "lemon wedge": "Veg & fruit",
    "spring onion": "Veg & fruit", "sweet potato": "Veg & fruit", "green bean": "Veg & fruit",
    "snow pea": "Veg & fruit", "bok choy": "Veg & fruit", "baby corn": "Veg & fruit",
    "sweet chili sauce": "Sauces & condiments", "peanut butter": "Sauces & condiments",
    "coconut milk": "Sauces & condiments", "tomato paste": "Sauces & condiments", "tomato puree": "Sauces & condiments",
    "tomato sauce": "Sauces & condiments", "diced tomato": "Veg & fruit", "sundried tomato": "Veg & fruit",
    "cream of mushroom soup": "Sauces & condiments", "chicken soup": "Sauces & condiments",
    "french onion soup mix": "Spices & herbs", "nutritional yeast": "Spices & herbs",
    "chili flake": "Spices & herbs", "red pepper flake": "Spices & herbs", "chili powder": "Spices & herbs",
    "garlic powder": "Spices & herbs", "cayenne pepper": "Spices & herbs", "sweet paprika": "Spices & herbs",
    "bay leave": "Spices & herbs", "bay leaf": "Spices & herbs", "italian herb": "Spices & herbs",
    "cumin seed": "Spices & herbs", "fennel seed": "Spices & herbs", "sesame seed": "Other", "poppy seed": "Other",
    "sweetened condensed milk": "Baking & sweet", "condensed milk": "Baking & sweet",
    "ice cream": "Baking & sweet", "lemon curd": "Baking & sweet", "golden syrup": "Baking & sweet",
    "maple syrup": "Baking & sweet", "icing sugar": "Baking & sweet", "brown sugar": "Baking & sweet",
    "choc chip": "Baking & sweet", "food colouring": "Baking & sweet", "red food colouring": "Baking & sweet",
    "sweet biscuit": "Baking & sweet", "puff pastry": "Carbs & bread", "rice cake": "Carbs & bread",
    "cob loaf": "Carbs & bread", "mountain bread": "Carbs & bread", "egg white": "Dairy & eggs", "egg yolk": "Dairy & eggs",
    "almond milk": "Dairy & eggs", "plant milk": "Dairy & eggs", "non dairy milk": "Dairy & eggs",
    "garlic butter": "Dairy & eggs", "chili oil": "Sauces & condiments", "sesame oil": "Sauces & condiments",
    "olive oil": "Other", "oil spray": "Other", "dried anchovy": "Protein", "dried chickpea": "Protein",
    "veg sausage": "Protein", "veggie sausage": "Protein", "seafood mix": "Protein", "mince meat": "Protein",
    "baking powder": "Baking & sweet", "baking soda": "Baking & sweet", "dried yeast": "Baking & sweet",
    "self raising flour": "Baking & sweet", "plain flour": "Baking & sweet", "vanilla essence": "Baking & sweet",
    "mango nectar": "Other", "red wine": "Sauces & condiments", "shredded coconut": "Baking & sweet",
    "frozen veg": "Veg & fruit", "frozen pea": "Veg & fruit", "chargrilled capsicum": "Veg & fruit",
    "canned bean": "Protein", "broad bean": "Protein", "split broad bean": "Protein", "red lentil": "Protein",
    "tuna in chili oil": "Protein", "pineapple slice": "Veg & fruit", "sweet dill pickle": "Sauces & condiments",
    "maggi seasoning": "Sauces & condiments", "tamari sauce": "Sauces & condiments",
    "toasted bread": "Carbs & bread", "pita bread": "Carbs & bread", "jumbo wrap": "Carbs & bread",
    "baking paper": "Equipment", "cling wrap": "Equipment", "plastic wrap": "Equipment", "paper towel": "Equipment",
    "baking tray": "Equipment", "muffin tin": "Equipment", "ice block mould": "Equipment", "icy pole mould": "Equipment"
  };

  // Single words (singular, as simplified names use them).
  const WORDS = {
    "Protein": ["chicken", "beef", "pork", "lamb", "mince", "bacon", "ham", "sausage", "chorizo", "salami",
      "prosciutto", "salmon", "tuna", "prawn", "shrimp", "fish", "anchovy", "squid", "calamari", "mussel",
      "seafood", "steak", "turkey", "duck", "tofu", "tempeh", "chickpea", "lentil", "bean", "veal", "kangaroo"],
    "Veg & fruit": ["onion", "garlic", "carrot", "potato", "tomato", "capsicum", "zucchini", "spinach", "broccoli",
      "broccolini", "cabbage", "lettuce", "celery", "mushroom", "eggplant", "pumpkin", "corn", "pea", "cucumber",
      "avocado", "lemon", "lime", "orange", "apple", "banana", "mango", "strawberry", "berry", "rhubarb",
      "grapefruit", "pear", "pineapple", "ginger", "chili", "chilli", "chilis", "chillis", "kale", "leek", "shallot", "beetroot",
      "parsnip", "cauliflower", "asparagus", "olive", "rocket", "vegetable", "veg", "sprout", "radish", "lemongrass",
      "greens", "salad", "fruit", "grape", "kiwi", "peach", "plum", "cherry", "date", "raisin", "sultana"],
    "Dairy & eggs": ["egg", "milk", "cheese", "cream", "butter", "yogurt", "yoghurt", "feta", "fetta", "parmesan",
      "mozzarella", "cheddar", "ricotta", "halloumi", "ghee", "custard", "tasty"],
    "Carbs & bread": ["rice", "pasta", "spaghetti", "noodle", "vermicelli", "bread", "tortilla", "wrap", "pita",
      "gnocchi", "couscous", "cous", "quinoa", "breadcrumb", "panko", "cracker", "linguine", "penne", "rigatoni",
      "fettuccine", "lasagne", "cannelloni", "macaroni", "taco", "bun", "roll", "pastry", "oat", "barley", "gem"],
    "Sauces & condiments": ["sauce", "soy", "mirin", "sake", "vinegar", "stock", "broth", "paste", "gochujang",
      "miso", "mayonnaise", "mayo", "ketchup", "mustard", "hummus", "tahini", "pesto", "salsa", "passata",
      "kecap", "manis", "sriracha", "honey", "jam", "kimchi", "sauerkraut", "pickle", "chutney", "relish",
      "gravy", "soup", "dressing", "wine", "cordial", "lemonade", "worcestershire", "dip", "nectar"],
    "Spices & herbs": ["cumin", "paprika", "coriander", "parsley", "basil", "oregano", "thyme", "rosemary", "mint",
      "dill", "cinnamon", "nutmeg", "turmeric", "pepper", "cayenne", "curry", "masala", "sumac", "fennel",
      "herb", "seasoning", "vegeta", "spice", "cardamom", "clove", "chive", "marjoram", "furikake", "caraway",
      "saffron", "allspice", "flake", "powder", "salt"],
    "Baking & sweet": ["flour", "sugar", "yeast", "vanilla", "chocolate", "cocoa", "syrup", "icing", "biscuit",
      "cornflour", "gelatine", "gelatin", "sprinkles", "marshmallow", "caramel", "essence", "coconut"],
    "Other": ["oil", "water", "nut", "cashew", "walnut", "almond", "peanut", "seed", "spray"],
    // Tools, not food: never count as missing, not shown as chips.
    "Equipment": ["toothpick", "alfoil", "foil", "skewer", "string", "twine", "mould", "mold", "tray", "tin", "ramekin"]
  };
  const BY_WORD = new Map();
  Object.entries(WORDS).forEach(([type, list]) => list.forEach((w) => BY_WORD.set(w, type)));

  const simplify = (name) => (typeof TIDY !== "undefined" ? TIDY.words(name) : String(name).toLowerCase().split(/\s+/));

  // Corrections from _data/ingredient_types.yml (name -> type), matched by the simplified name.
  let overrides = new Map();
  function setOverrides(obj) {
    overrides = new Map();
    Object.entries(obj || {}).forEach(([name, type]) => {
      if (TYPES.includes(type)) overrides.set(simplify(name).join(" "), type);
    });
  }

  // The automatic guess, ignoring corrections.
  function guess(name) {
    const raw = String(name).toLowerCase().replace(/[-_/]/g, " ").replace(/\s+/g, " ").trim();
    if (PHRASES[raw]) return PHRASES[raw];
    const words = simplify(name);
    const joined = words.join(" ");
    if (PHRASES[joined]) return PHRASES[joined];
    // Lists like "salt, pepper and chili flakes" or "rice, potato gems or tacos": use the first item.
    if (/,|\band\/or\b|\bor\b|\band\b/.test(raw)) {
      const first = raw.split(/,|\s+and\/or\s+|\s+or\s+|\s+and\s+/)[0].trim();
      if (first && first !== raw) return guess(first);
    }
    // Two-word phrases, then the last real word (English puts the main noun last), then any word.
    for (let i = words.length - 2; i >= 0; i--) {
      const two = words[i] + " " + words[i + 1];
      if (PHRASES[two]) return PHRASES[two];
    }
    const CUTS = ["breast", "thigh", "wing", "fillet", "piece", "bone", "on", "the", "leg", "drumstick"];
    for (let i = words.length - 1; i >= 0; i--) {
      if (CUTS.includes(words[i])) continue;
      if (BY_WORD.has(words[i])) return BY_WORD.get(words[i]);
    }
    for (const w of words) if (BY_WORD.has(w)) return BY_WORD.get(w);
    return "Other";
  }

  function typeOf(name) {
    return overrides.get(simplify(name).join(" ")) || guess(name);
  }

  function isOverridden(name) {
    return overrides.has(simplify(name).join(" "));
  }

  const isEquipment = (name) => typeOf(name) === "Equipment";

  return { TYPES, guess, typeOf, isOverridden, setOverrides, isEquipment };
})();

if (typeof window !== "undefined" && window.INGREDIENT_TYPE_OVERRIDES) ING_TYPES.setOverrides(window.INGREDIENT_TYPE_OVERRIDES);
if (typeof module !== "undefined") module.exports = ING_TYPES;
