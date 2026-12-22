import { formulas, presets } from "../../profiles/sword-banner-mixed/data.json";
import { fieldRules, mapExample } from "../lib/payroll";

const defaultMode = "tier_estimate";

// Only settle an approach to the planner. Never consume a scroll or pull
// someone back into a panel they just left, even on a small trackpad gesture.
function alignPlanner(section) {
  const desktop = matchMedia("(min-width: 57.5em) and (prefers-reduced-motion: no-preference)");
  // Asynchronous scrolling can move the viewport before a passive wheel event.
  let previousY = window.scrollY;
  let origin = null;
  let timer;
  function start() {
    if (desktop.matches) origin ??= previousY;
  }
  function cancel() {
    clearTimeout(timer);
    origin = null;
  }
  function settle() {
    const from = origin;
    cancel();
    if (from == null || !desktop.matches || document.querySelector("dialog[open], #tool details[open]")) return;
    const {top, height} = section.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(section).scrollMarginTop);
    const gap = top - inset;
    const distance = Math.abs(gap);
    if (height + inset > innerHeight + 1 || distance < 2 || distance > Math.min(180, innerHeight * .23)) return;
    if (distance < Math.abs(scrollY + gap - from)) {
      section.scrollIntoView({behavior: "smooth", block: "start"});
    }
  }
  window.addEventListener("wheel", event => {
    if (!event.ctrlKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)) start();
  }, {passive:true});
  window.addEventListener("touchstart", start, {passive:true});
  window.addEventListener("keydown", event => {
    cancel();
    if (["PageUp", "PageDown", " "].includes(event.key) && event.target === document.body) start();
  });
  for (const type of ["pointerdown", "click", "resize", "focusin", "hashchange"]) window.addEventListener(type, cancel);
  window.addEventListener("scroll", () => {
    previousY = window.scrollY;
    if (origin == null) return;
    clearTimeout(timer);
    timer = setTimeout(settle, 140);
  }, {passive:true});
}

function initPayroll() {
  const root = document.querySelector("[data-payroll-calculator]");
  if (!root) return;
  alignPlanner(root.closest("#tool"));
  const key = "sword-banner-payroll-calc-v2";
  const q = (sel) => root.querySelector(sel);
  let activeMode = defaultMode;
  const hudFields = q("[data-hud-fields]");
  const tierFields = q("[data-tier-fields]");
  const wages = formulas.human_tier_wages || [0.75, 1.5, 2.25, 4.5, 7.5];
  const menFed = formulas.men_fed_per_food || 15;
  const warnDays = formulas.wage_warning_days || 15;
  const scaleDays = warnDays * 2;
  const byId = Object.fromEntries(presets.map((p) => [p.id, p]));
  const defaultPreset = presets.find((p) => p.mode === defaultMode) || presets[0];

  const els = {
    currentSilver: q("[data-current-silver]"),
    dailyPay: q("[data-daily-pay]"),
    troopCount: q("[data-troop-count]"),
    tiers: [1, 2, 3, 4, 5].map((t) => q(`[data-tier="${t}"]`)),
    payMult: q("[data-pay-mult]"),
    wageBuff: q("[data-wage-buff]"),
    reserveDays: q("[data-reserve-days]"),
    plannedCosts: q("[data-planned-costs]"),
    foodUnits: q("[data-food-units]"),
    lateWages: q("[data-late-wages]"),
  };

  // Blank reserve days restore the current preset's default (siege 15; early warband 5).
  let currentPresetId = defaultPreset?.id || "siege-prep";
  let reserveBlankFallback = Number(defaultPreset?.values?.reserve_days) || 15;
  let lastValidMult = Number(fieldRules.pay_level_mult.blank) || 1;
  let persistEnabled = true;
  let originalPlan;

  function presetReserve(id) {
    const preset = byId[id] || defaultPreset;
    const days = Number(preset?.values?.reserve_days);
    return Number.isFinite(days) && days >= 1 ? days : 15;
  }

  function setCurrentPreset(id) {
    if (!id || !byId[id]) return;
    currentPresetId = id;
    reserveBlankFallback = presetReserve(id);
  }
  const earlyPreset = byId["early-warband"];
  const hudDefaults = {
    daily_pay: earlyPreset?.values?.daily_pay ?? 18,
    troop_count: earlyPreset?.values?.troop_count ?? 15,
  };

  function isBlank(el) {
    return el == null || String(el.value ?? "").trim() === "";
  }

  function num(el, fallback = 0) {
    if (isBlank(el)) return fallback;
    const v = Number(el.value);
    return Number.isFinite(v) ? v : fallback;
  }

  function fmt(n, digits = 2) {
    return Number(n).toLocaleString("en-US", { maximumFractionDigits: digits });
  }

  function setRulesHint(messages) {
    const el = q("[data-input-rules]");
    if (!el) return;
    if (!messages.length) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.textContent = messages.join(" ");
  }

  function syncMode() {
    const tier = activeMode === "tier_estimate";
    // Restore stays reachable after previewing a different preset or tier.
    q('[data-screen="map"]').hidden = tier && !originalPlan;
    hudFields.hidden = tier;
    tierFields.hidden = !tier;
    q('.advanced-box').hidden = !tier;
    root.querySelectorAll("[data-mode-tab]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-mode-tab") === activeMode));
    });
    const label = q("[data-result-mode]");
    if (label) label.textContent = tier ? "Human tier estimate" : "From HUD Pay/d";
  }

  function applyValues(values, mode) {
    activeMode = mode || defaultMode;
    syncMode();
    if (!values) return;
    if (values.current_silver != null) els.currentSilver.value = values.current_silver;
    if (values.daily_pay != null) els.dailyPay.value = values.daily_pay;
    if (values.troop_count != null) els.troopCount.value = values.troop_count;
    [1, 2, 3, 4, 5].forEach((t) => {
      if (values[`tier${t}_count`] != null) els.tiers[t - 1].value = values[`tier${t}_count`];
    });
    if (values.pay_level_mult != null) els.payMult.value = values.pay_level_mult;
    if (values.wage_buff_percent != null) els.wageBuff.value = values.wage_buff_percent;
    if (values.reserve_days != null) els.reserveDays.value = values.reserve_days;
    if (values.planned_one_time_costs != null) els.plannedCosts.value = values.planned_one_time_costs;
    if (values.food_units != null) els.foodUnits.value = values.food_units;
    if (values.late_wages != null) els.lateWages.checked = Boolean(values.late_wages);
  }

  function readBounded(el, rule, blankValue, hints, label) {
    if (isBlank(el)) return blankValue;
    let v = Number(el.value);
    if (!Number.isFinite(v)) return blankValue;
    if (rule.integer) v = Math.floor(v);
    let next = v;
    if (rule.min != null) next = Math.max(rule.min, next);
    if (rule.max != null) next = Math.min(rule.max, next);
    if (next !== Number(el.value) || (rule.integer && Number(el.value) !== Math.floor(Number(el.value)))) {
      if (rule.max != null) hints.push(`${label} is limited to ${rule.min}–${rule.max}.`);
      else hints.push(`${label} must be a whole number of at least ${rule.min}.`);
    }
    return next;
  }

  function compute() {
    const mode = activeMode;
    let dailyPay = 0;
    let troopCount = 0;
    const hints = [];
    const currentSilver = readBounded(els.currentSilver, fieldRules.current_silver, fieldRules.current_silver.blank, hints, "Current Silver");
    const counts = els.tiers.map((el) => readBounded(el, fieldRules.tier_count, fieldRules.tier_count.blank, hints, "Tier count"));
    const subs = counts.map((c, i) => c * wages[i]);
    const rosterBase = subs.reduce((a, b) => a + b, 0);
    const rosterCount = counts.reduce((a, b) => a + b, 0);

    // Pay-level multiplier: blank → 1.0. Outside 0.1–3, keep the last valid value and hint.
    const multRule = fieldRules.pay_level_mult;
    let mult = lastValidMult;
    if (isBlank(els.payMult)) {
      mult = multRule.blank;
      lastValidMult = mult;
    } else {
      const typed = Number(els.payMult.value);
      if (!Number.isFinite(typed) || typed < multRule.min || typed > multRule.max) {
        mult = lastValidMult;
        hints.push(`Pay-level multiplier is limited to ${multRule.min}–${multRule.max}.`);
      } else {
        mult = typed;
        lastValidMult = typed;
      }
    }

    const buffPct = readBounded(els.wageBuff, fieldRules.wage_buff_percent, fieldRules.wage_buff_percent.blank, hints, "Wage buff percent");
    const buff = buffPct / 100;

    if (mode === "hud_daily_pay") {
      dailyPay = readBounded(els.dailyPay, fieldRules.daily_pay, fieldRules.daily_pay.blank, hints, "HUD Pay / day");
      troopCount = readBounded(els.troopCount, fieldRules.troop_count, fieldRules.troop_count.blank, hints, "Troop count");
    } else {
      dailyPay = rosterBase * mult * (1 - buff);
      troopCount = rosterCount;
    }

    // Reserve days: blank → current preset default, never a silent drop to 1.
    let reserveDays;
    if (isBlank(els.reserveDays)) {
      reserveDays = Math.max(fieldRules.reserve_days.min, reserveBlankFallback);
      hints.push(`Blank reserve days use the current preset default (${reserveDays}).`);
    } else {
      reserveDays = readBounded(els.reserveDays, fieldRules.reserve_days, reserveBlankFallback, hints, "Reserve days");
    }

    const planned = readBounded(els.plannedCosts, fieldRules.planned_one_time_costs, fieldRules.planned_one_time_costs.blank, hints, "Planned one-time costs");
    const foodUnits = readBounded(els.foodUnits, fieldRules.food_units, fieldRules.food_units.blank, hints, "Food units");
    const payrollReserve = dailyPay * reserveDays;
    const spendable = currentSilver - payrollReserve - planned;
    const daysAffordable = dailyPay > 0 ? Math.floor(currentSilver / dailyPay) : null;
    const foodDays = troopCount > 0 && !isBlank(els.foodUnits) ? Math.floor((foodUnits * menFed) / troopCount) : null;
    setRulesHint(hints);
    return { mode, dailyPay, troopCount, currentSilver, reserveDays, planned, payrollReserve, spendable, daysAffordable, foodDays, counts, subs, rosterBase, rosterCount, mult, buff };
  }

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let ready = false;
  let announcement;
  function setText(sel, text) {
    const el = q(sel);
    if (!el || el.textContent === text) return;
    el.textContent = text;
    // Keep the actual totals instantaneous, even during rapid stepper clicks.
    if (ready && !reducedMotion.matches && el.animate && el.matches("[data-kpi], [data-brief], [data-tier-sub], [data-status-pill]")) {
      el.getAnimations().filter(a => a.id === "tally").forEach(a => a.cancel());
      el.animate(
        { backgroundColor: ["color-mix(in srgb, currentColor 18%, transparent)", "transparent"] },
        { id: "tally", duration: 360, easing: "ease-out" },
      );
    }
  }

  function render(skipSaving = false) {
    const r = compute();
    setText('[data-kpi="daily"]', fmt(r.dailyPay));
    setText('[data-kpi="days"]', r.daysAffordable == null ? "n/a" : String(r.daysAffordable));
    setText('[data-kpi="spendable"]', fmt(r.spendable));
    setText('[data-kpi="reserve"]', fmt(r.payrollReserve));
    setText('[data-kpi="reserveDays"]', `(${fmt(r.reserveDays, 0)}d)`);
    setText('[data-kpi="food"]', r.foodDays == null ? "n/a" : `${r.foodDays} days`);
    setText('[data-kpi="troops"]', String(r.troopCount));

    for (const name of ["daily", "days", "spendable"]) {
      setText(`[data-brief="${name}"]`, q(`[data-kpi="${name}"]`).textContent);
    }
    let dailyNote = "";
    if (r.mode === "hud_daily_pay") {
      dailyNote = "from the map’s Pay/d";
    } else {
      dailyNote = r.rosterCount ? `for ${fmt(r.rosterCount)} ${r.rosterCount === 1 ? "soldier" : "soldiers"}` : "Set tier counts";
      if (r.mult !== 1 || r.buff !== 0) dailyNote += ` · ×${fmt(r.mult)} pay level · −${fmt(r.buff * 100, 0)}% buff`;
    }
    setText('[data-kpi-note="daily"]', dailyNote);
    setText("[data-breakdown]", r.mode === "tier_estimate" && r.rosterCount
      ? "Base wages · " + r.counts.map((c, i) => c ? `${c} × ${wages[i]}` : "").filter(Boolean).join(" + ") + ` = ${fmt(r.rosterBase)} silver/day`
      : "");

    r.subs.forEach((sub, i) => {
      setText(`[data-tier-sub="${i + 1}"]`, fmt(sub));
      q(`[data-step="-1"][data-step-for="tier${i + 1}"]`).setAttribute("aria-disabled", String(!num(els.tiers[i])));
    });
    setText("[data-roster-count]", String(r.rosterCount));
    setText("[data-roster-base]", fmt(r.rosterBase));

    const spendableEl = q('[data-kpi="spendable"]');
    if (spendableEl) spendableEl.closest(".kpi").classList.toggle("kpi-negative", r.spendable < 0);

    // Status: red below the 15-day warning band, gold from 15 up to 30 days, green at 30+ days.
    const status = q("[data-status]");
    let level = "safe";
    let pill = "Safe";
    let text = "";
    if (r.daysAffordable == null) {
      level = "idle";
      pill = "No payroll";
      text = "Set tier counts or a HUD Pay/d above 0 to see how many days your Silver lasts.";
    } else if (r.daysAffordable < warnDays) {
      level = "warning";
      pill = "Warning";
      text = `Your Silver covers ${r.daysAffordable} full ${r.daysAffordable === 1 ? "day" : "days"} of wages. The demo sounds a coin jingle below ${warnDays} days.`;
    } else if (r.daysAffordable < scaleDays) {
      level = "caution";
      pill = "Caution";
      text = `Your Silver covers ${r.daysAffordable} days of wages. Keep at least ${warnDays} days on hand to avoid a warning.`;
    } else {
      level = "safe";
      pill = "Safe";
      text = `Your Silver covers ${r.daysAffordable} days of wages, well above the ${warnDays}-day warning.`;
    }
    if (r.spendable < 0) {
      text += ` You need ${fmt(-r.spendable)} more Silver to cover your reserve and planned costs.`;
    }
    if (status) status.setAttribute("data-level", level);
    q(".pay-snapshot").classList.toggle("shortfall", r.spendable < 0);
    setText("[data-status-pill]", pill);
    setText("[data-status-text]", text);
    const fill = q("[data-status-fill]");
    if (fill) {
      const fraction = Math.min(1, (r.daysAffordable ?? 0) / scaleDays);
      fill.style.transform = `scaleX(${fraction})`;
      q("[data-status-track]").setAttribute("aria-label", r.daysAffordable == null ? pill :
        `${r.daysAffordable} days affordable. Warning below ${warnDays} days.`);
    }

    const desertion = q("[data-desertion]");
    if (desertion) {
      desertion.hidden = !els.lateWages.checked;
      desertion.textContent = "Desertion risk: late wages or low cohesion. Below -10 cohesion, men start deserting at night.";
    }

    root.querySelectorAll("[data-reserve-preset]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.getAttribute("data-reserve-preset")) === r.reserveDays));
    });

    // Announce one labeled result after typing or a burst of stepper presses.
    if (ready) {
      clearTimeout(announcement);
      announcement = setTimeout(() => {
        const days = r.daysAffordable == null ? "" : ` ${r.daysAffordable} days affordable.`;
        const risk = els.lateWages.checked ? " Desertion risk." : "";
        setText("[data-pay-summary]", `${pill}. ${fmt(r.dailyPay)} Silver per day.${days} ${fmt(r.spendable)} Silver spendable.${risk}`);
      }, 350);
    }

    if (skipSaving || !persistEnabled || originalPlan) return;
    try {
      localStorage.setItem(key, JSON.stringify({ ...readPlan(), pay_level_mult: storedPayMult() }));
    } catch (_) {}
  }

  function readPlan() {
    return {
      preset_id: currentPresetId,
      mode: activeMode,
      current_silver: els.currentSilver.value,
      daily_pay: els.dailyPay.value,
      troop_count: els.troopCount.value,
      tier1_count: els.tiers[0].value,
      tier2_count: els.tiers[1].value,
      tier3_count: els.tiers[2].value,
      tier4_count: els.tiers[3].value,
      tier5_count: els.tiers[4].value,
      pay_level_mult: els.payMult.value,
      wage_buff_percent: els.wageBuff.value,
      reserve_days: els.reserveDays.value,
      planned_one_time_costs: els.plannedCosts.value,
      food_units: els.foodUnits.value,
      late_wages: els.lateWages.checked,
    };
  }

  // Preview is ephemeral. Even edits and Reset leave the saved plan untouched.
  const trial = q("[data-try-map]");
  const trialNote = q("[data-trial-note]");
  const tip = trialNote.textContent;
  trial.onclick = () => {
    if (originalPlan) {
      const { values, mult, persist } = originalPlan;
      setCurrentPreset(values.preset_id);
      lastValidMult = mult;
      persistEnabled = persist;
      originalPlan = null;
      applyValues(values, values.mode);
    } else {
      originalPlan = { values: readPlan(), mult: lastValidMult, persist: persistEnabled };
      setCurrentPreset(defaultPreset.id);
      applyValues({
        ...defaultPreset.values,
        ...mapExample,
        reserve_days: 15, planned_one_time_costs: 0, food_units: "",
      }, "hud_daily_pay");
    }
    trial.textContent = originalPlan ? "Restore my plan" : "Try map example";
    trialNote.textContent = originalPlan ? "Preview · changes won’t be saved" : tip;
    render(true);
  };

  let restored = false;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved) {
      applyValues(saved, saved.mode);
      if (saved.preset_id) setCurrentPreset(saved.preset_id);
      const savedMult = Number(saved.pay_level_mult);
      const multRule = fieldRules.pay_level_mult;
      if (String(saved.pay_level_mult ?? "").trim() !== "" && (!Number.isFinite(savedMult) || savedMult < multRule.min || savedMult > multRule.max)) {
        els.payMult.value = String(multRule.blank);
        lastValidMult = Number(multRule.blank) || 1;
      } else if (Number.isFinite(savedMult)) {
        lastValidMult = savedMult;
      }
      restored = true;
    }
  } catch (_) {}
  if (!restored) {
    applyValues({ ...hudDefaults, ...(defaultPreset.values || {}) }, defaultMode);
    persistEnabled = false;
  }

  function jumpTo(target) {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth" });
  }
  q(".pay-snapshot").addEventListener("click", () => jumpTo(q("#pay-result")));
  q(".pay-edit").addEventListener("click", () => jumpTo(q('[data-mode-tab][aria-pressed="true"]')));
  document.querySelector("[data-open-hud]").onclick = () => {
    if (originalPlan) trial.click();
    q("[data-mode-tab=hud_daily_pay]").click();
    jumpTo(els.dailyPay);
  };
  root.querySelectorAll("[data-mode-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeMode = btn.getAttribute("data-mode-tab");
      syncMode();
      editAndRender();
    });
  });
  root.querySelectorAll("[data-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.getAttribute("aria-disabled") === "true") return;
      const input = q(`[data-tier="${btn.getAttribute("data-step-for").replace("tier", "")}"]`);
      if (!input) return;
      const next = Math.max(0, Math.floor(num(input)) + Number(btn.getAttribute("data-step")));
      input.value = String(next);
      if (!reducedMotion.matches && btn.animate) {
        const icon = btn.closest(".tier-row").querySelector(".tier-icon");
        icon.getAnimations().filter(a => a.id === "muster").forEach(a => a.cancel());
        icon.animate({ translate: ["0 0", "0 -5px", "0 0"] }, { id:"muster", duration:280 });
      }
      persistEnabled = true;
      render();
    });
  });
  root.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = byId[btn.getAttribute("data-preset")];
      if (!preset) return;
      setCurrentPreset(preset.id);
      applyValues(preset.values, preset.mode);
      persistEnabled = true;
      render();
    });
  });
  root.querySelectorAll("[data-reserve-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      els.reserveDays.value = btn.getAttribute("data-reserve-preset");
      persistEnabled = true;
      render();
    });
  });
  q("[data-reset]")?.addEventListener("click", () => {
    try {
      if (!originalPlan) localStorage.removeItem(key);
    } catch (_) {}
    persistEnabled = false;
    setCurrentPreset(defaultPreset?.id);
    lastValidMult = Number(fieldRules.pay_level_mult.blank) || 1;
    // Restore every field for both modes: HUD defaults + default (siege) tier/shared values.
    applyValues(
      {
        ...hudDefaults,
        ...(earlyPreset?.values || {}),
        ...(defaultPreset?.values || {}),
        pay_level_mult: defaultPreset?.values?.pay_level_mult ?? 1,
        wage_buff_percent: defaultPreset?.values?.wage_buff_percent ?? 0,
        late_wages: false,
        daily_pay: hudDefaults.daily_pay,
        troop_count: hudDefaults.troop_count,
      },
      defaultMode,
    );
    render();
  });
  function storedPayMult() {
    const rule = fieldRules.pay_level_mult;
    if (isBlank(els.payMult)) return els.payMult.value;
    const typed = Number(els.payMult.value);
    if (!Number.isFinite(typed) || typed < rule.min || typed > rule.max) return String(lastValidMult);
    return els.payMult.value;
  }

  function editAndRender() {
    persistEnabled = true;
    render();
  }
  root.querySelectorAll("input").forEach((el) => {
    el.addEventListener("input", editAndRender);
    el.addEventListener("change", editAndRender);
  });
  els.payMult?.addEventListener("blur", () => {
    const rule = fieldRules.pay_level_mult;
    if (isBlank(els.payMult)) return;
    const typed = Number(els.payMult.value);
    if (!Number.isFinite(typed) || typed < rule.min || typed > rule.max) {
      els.payMult.value = String(lastValidMult);
      render();
    }
  });

  // A shared link can open the map panel without changing a saved plan.
  const linkedMap = location.hash === "#map-hud";
  if (linkedMap) activeMode = "hud_daily_pay";
  syncMode();
  render(linkedMap);
  ready = true;
}

initPayroll();
