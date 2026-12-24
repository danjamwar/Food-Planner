// Cooking mode: a full-screen view for cooking from a phone or tablet.
// Big text, tick-off ingredients, one step at a time (or all steps), and the screen kept awake.
// Ticks are saved on this device, so they survive the page reloading.

(function () {
  const STATE_KEY = "foodPlanner.cooking";
  const SIZE_KEY = "foodPlanner.cookTextSize";
  const SIZES = [1, 1.15, 1.3, 1.5, 1.75];
  let recipe = null, steps = [], state = null, wakeLock = null, el = null;

  // ---------- Steps from the recipe (markdown method or plain steps) ----------
  function stepsOf(r) {
    if (!r.method) return (r.steps || []).map((s) => ({ heading: "", html: escapeHtml(s) }));
    const doc = new DOMParser().parseFromString(`<div>${r.method}</div>`, "text/html").body.firstChild;
    const out = [];
    let heading = "";
    [...doc.children].forEach((node) => {
      const tag = node.tagName;
      if (/^H[1-6]$/.test(tag)) { heading = node.textContent.trim(); return; }
      if (tag === "OL" || tag === "UL") { [...node.children].forEach((li) => out.push({ heading, html: li.innerHTML })); return; }
      if (node.textContent.trim()) out.push({ heading, html: node.innerHTML });
    });
    return out;
  }

  // ---------- Saved state ----------
  function loadState(id) {
    try {
      const s = JSON.parse(localStorage.getItem(STATE_KEY));
      if (s && s.id === id) return { ing: s.ing || [], done: s.done || [], step: s.step || 0, view: s.view || "ing", all: !!s.all };
    } catch {}
    return { ing: [], done: [], step: 0, view: "ing", all: false };
  }
  function saveState() { try { localStorage.setItem(STATE_KEY, JSON.stringify({ id: recipe.id, ...state })); } catch {} }
  function textSize() { const n = Number(localStorage.getItem(SIZE_KEY)); return SIZES.includes(n) ? n : SIZES[1]; }

  // ---------- Keep the screen awake ----------
  async function keepAwake() {
    const msg = el && el.querySelector(".cook-wake");
    if (!("wakeLock" in navigator)) {
      if (msg) { msg.innerHTML = `<span class="w-long">Screen may turn off</span><span class="w-short">💤 May sleep</span>`; msg.title = "This browser can't keep the screen on. Try Chrome, or Safari on iOS 16.4 or later, or turn up Auto-Lock in your phone's settings."; msg.classList.add("off"); }
      return;
    }
    try {
      if (wakeLock && !wakeLock.released) return;
      wakeLock = await navigator.wakeLock.request("screen");
      if (msg) { msg.innerHTML = `<span class="w-long">☀ Screen stays on</span><span class="w-short">☀ Awake</span>`; msg.title = "The screen won't turn off while cooking mode is open."; msg.classList.remove("off"); }
      wakeLock.addEventListener("release", () => {
        if (el && !el.hidden && msg) { msg.innerHTML = `<span class="w-long">Screen may turn off</span><span class="w-short">💤 May sleep</span>`; msg.classList.add("off"); }
      });
    } catch (err) {
      if (msg) { msg.innerHTML = `<span class="w-long">Screen may turn off</span><span class="w-short">💤 May sleep</span>`; msg.title = `Couldn't keep the screen on (${err.message}). Turning on battery saver can block this.`; msg.classList.add("off"); }
    }
  }
  function releaseWake() { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } }
  document.addEventListener("visibilitychange", () => {
    // The browser drops the lock when you switch apps; take it again when you come back.
    if (document.visibilityState === "visible" && el && !el.hidden) keepAwake();
  });

  // ---------- Drawing ----------
  function render() {
    const ingItems = el.querySelectorAll(".cook-ing .ingredients li");
    ingItems.forEach((li, n) => {
      const on = state.ing.includes(n);
      li.classList.toggle("done", on);
      li.setAttribute("aria-checked", on);
    });
    const ingLeft = ingItems.length - state.ing.length;
    el.querySelector('[data-view="ing"]').innerHTML = `Ingredients <em>${state.ing.length}/${ingItems.length}</em>`;
    el.querySelector('[data-view="steps"]').innerHTML = `Steps <em>${Math.min(state.step + 1, steps.length)}/${steps.length}</em>`;
    el.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === state.view));
    el.dataset.show = state.view;
    el.querySelector(".cook-ing-note").textContent = ingItems.length
      ? (ingLeft ? `Tap each one as you get it out. ${ingLeft} to go.` : "✓ Got everything!") : "";

    // One step at a time
    const s = steps[state.step];
    const one = el.querySelector(".cook-one");
    one.innerHTML = s ? `
      <p class="cook-step-count">Step ${state.step + 1} of ${steps.length}${s.heading ? ` · <span>${escapeHtml(s.heading)}</span>` : ""}</p>
      <div class="cook-step-text">${s.html}</div>` : `<p class="cook-step-text">This recipe has no method yet.</p>`;
    el.querySelector("#cook-back").disabled = state.step === 0;
    const last = state.step >= steps.length - 1;
    el.querySelector("#cook-next").textContent = last ? "✓ Finished" : "Next →";

    // All steps
    let lastHeading = null;
    el.querySelector(".cook-all").innerHTML = steps.map((st, n) => {
      const head = st.heading && st.heading !== lastHeading ? `<li class="cook-all-heading">${escapeHtml(st.heading)}</li>` : "";
      lastHeading = st.heading;
      return `${head}<li class="cook-all-step${state.done.includes(n) ? " done" : ""}${n === state.step ? " current" : ""}" data-step="${n}" role="checkbox" aria-checked="${state.done.includes(n)}" tabindex="0">
        <span class="cook-num">${n + 1}</span><div>${st.html}</div></li>`;
    }).join("");
    el.classList.toggle("show-all", state.all);
    el.querySelector("#cook-mode").textContent = state.all ? "One step at a time" : "Show all steps";
    el.style.setProperty("--cook-scale", textSize());
    saveState();
  }

  function build() {
    el = document.createElement("div");
    el.id = "cook";
    el.className = "cook";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Cooking mode");
    document.body.appendChild(el);

    el.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("#cook-close")) return close();
      const view = t.closest("[data-view]");
      if (view) { state.view = view.dataset.view; return render(); }
      const size = t.closest("[data-size]");
      if (size) {
        const i = SIZES.indexOf(textSize()) + Number(size.dataset.size);
        localStorage.setItem(SIZE_KEY, SIZES[Math.max(0, Math.min(SIZES.length - 1, i))]);
        return render();
      }
      if (t.closest("#cook-back")) return go(-1);
      if (t.closest("#cook-next")) return go(1);
      if (t.closest("#cook-mode")) { state.all = !state.all; return render(); }
      if (t.closest("#cook-reset")) { state.ing = []; state.done = []; state.step = 0; return render(); }
      if (t.closest("a")) return; // links inside the method still work
      const li = t.closest(".cook-ing .ingredients li");
      if (li) {
        const n = [...el.querySelectorAll(".cook-ing .ingredients li")].indexOf(li);
        state.ing = state.ing.includes(n) ? state.ing.filter((x) => x !== n) : [...state.ing, n];
        return render();
      }
      const step = t.closest("[data-step]");
      if (step) {
        const n = Number(step.dataset.step);
        state.done = state.done.includes(n) ? state.done.filter((x) => x !== n) : [...state.done, n];
        state.step = Math.min(n + (state.done.includes(n) ? 1 : 0), steps.length - 1);
        return render();
      }
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
      else if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-step], .cook-ing li")) { e.preventDefault(); e.target.click(); }
      else if (!state.all && state.view === "steps" && e.key === "ArrowRight") go(1);
      else if (!state.all && state.view === "steps" && e.key === "ArrowLeft") go(-1);
    });
    // Swipe left/right between steps.
    let sx = null, sy = null;
    el.addEventListener("touchstart", (e) => { if (e.target.closest(".cook-one")) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    el.addEventListener("touchend", (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    });
  }

  function go(d) {
    if (d > 0 && state.step >= steps.length - 1) {
      if (!state.done.includes(state.step)) state.done.push(state.step);
      saveState();
      if (typeof showToast === "function") showToast(`Enjoy your ${recipe.title}! 🍽`);
      return close();
    }
    if (d > 0 && !state.done.includes(state.step)) state.done.push(state.step);
    state.step = Math.max(0, Math.min(steps.length - 1, state.step + d));
    render();
    el.querySelector(".cook-one").scrollTop = 0;
  }

  function open(r) {
    recipe = r;
    steps = stepsOf(r);
    if (!el) build();
    state = loadState(r.id);
    if (state.step >= steps.length) state.step = 0;
    el.innerHTML = `
      <header class="cook-bar">
        <button type="button" id="cook-close" class="cook-close" aria-label="Close cooking mode">✕</button>
        <h2 class="cook-title">${escapeHtml(r.title)}</h2>
        <span class="cook-wake" aria-live="polite"></span>
        <span class="cook-size" role="group" aria-label="Text size">
          <button type="button" data-size="-1" aria-label="Smaller text">A−</button>
          <button type="button" data-size="1" aria-label="Bigger text">A+</button>
        </span>
      </header>
      <nav class="cook-tabs">
        <button type="button" data-view="ing">Ingredients</button>
        <button type="button" data-view="steps">Steps</button>
      </nav>
      <div class="cook-main">
        <section class="cook-ing">
          <h3 class="cook-col-title">Ingredients${Number(r.serves) > 0 ? ` <span>· serves ${Number(r.serves)}</span>` : ""}</h3>
          <p class="cook-ing-note hint"></p>
          ${ingredientListHtml(r)}
          <button type="button" class="link-btn cook-start-steps" data-view="steps">Got everything? Start the steps →</button>
        </section>
        <section class="cook-steps">
          <div class="cook-one"></div>
          <ol class="cook-all"></ol>
          <div class="cook-nav">
            <button type="button" id="cook-back" class="btn btn-secondary">← Back</button>
            <button type="button" id="cook-next" class="btn">Next →</button>
          </div>
          <div class="cook-foot">
            <button type="button" id="cook-mode" class="link-btn"></button>
            <button type="button" id="cook-reset" class="link-btn">Start again</button>
          </div>
        </section>
      </div>`;
    el.querySelectorAll(".cook-ing .ingredients li").forEach((li) => { li.setAttribute("role", "checkbox"); li.tabIndex = 0; });
    el.hidden = false;
    document.body.classList.add("cook-open");
    // The phone's back button closes cooking mode instead of leaving the page.
    if (location.hash !== "#cook") history.pushState({ cook: true }, "", "#cook");
    render();
    keepAwake();
    el.querySelector("#cook-close").focus();
  }

  function close(fromHistory = false) {
    if (!el || el.hidden) return;
    el.hidden = true;
    document.body.classList.remove("cook-open");
    releaseWake();
    if (!fromHistory && location.hash === "#cook") history.back();
    const btn = document.querySelector("[data-cook]");
    if (btn) btn.focus();
  }
  window.addEventListener("popstate", () => { if (location.hash !== "#cook") close(true); });

  // "Start cooking" buttons: <button data-cook="recipe-id">
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cook]");
    if (!b) return;
    const r = getRecipe(b.dataset.cook);
    if (r) open(r);
  });

  window.cookingMode = { open, close, stepsOf };
})();
