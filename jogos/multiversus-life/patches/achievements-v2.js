(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._ACHIEVEMENTS_V2_LOADED) return;
  window.MVLife._ACHIEVEMENTS_V2_LOADED = true;

  const STORAGE_KEY = "mv_life_achievements_v1";
  let PACK = window.MVLife._ACHIEVEMENTS_V2_DATA || null;

  // ==================== 1) PERSISTÊNCIA ROBUSTA DE CONQUISTAS ====================
  function loadUnlockedSet() {
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return new Set(parsed.filter(Boolean));
          if (parsed && typeof parsed === "object") return new Set(Object.keys(parsed).filter((k) => parsed[k]));
        }
      }
    } catch (_) {}
    return new Set();
  }

  function saveUnlockedSet(set) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(set)));
      }
    } catch (_) {}
  }

  function getCatalog() {
    const base = Array.isArray(window.MVLife?.Meta?.ACHIEVEMENTS) ? window.MVLife.Meta.ACHIEVEMENTS : [];
    const extra = Array.isArray(PACK?.achievements) ? PACK.achievements : [];
    const map = new Map();
    base.forEach((a) => { if (a?.id) map.set(a.id, a); });
    extra.forEach((a) => { if (a?.id) map.set(a.id, a); });
    return Array.from(map.values());
  }

  function showToast(ach) {
    if (typeof document === "undefined" || !ach) return;
    let host = document.getElementById("mv-ach-toast-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "mv-ach-toast-host";
      host.style.cssText = "position:fixed;bottom:18px;right:18px;z-index:9999;display:flex;flex-direction:column;gap:8px;pointer-events:none;";
      document.body.appendChild(host);
    }
    const toast = document.createElement("div");
    toast.style.cssText = "background:linear-gradient(135deg,rgba(24,24,48,0.96),rgba(48,24,18,0.96));border:1px solid rgba(251,191,36,0.75);color:#fef3c7;padding:10px 14px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.45);font-size:12px;max-width:300px;transition:opacity .35s;";
    toast.innerHTML = `<div style="font-size:10px;letter-spacing:.08em;color:#fbbf24;font-weight:700;">🏆 CONQUISTA DESBLOQUEADA ${ach.points ? `(+${ach.points} Legado)` : ""}</div><div style="font-weight:700;margin-top:2px;">${ach.icon || "🏅"} ${ach.title}</div><div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${ach.desc || ""}</div>`;
    host.appendChild(toast);
    setTimeout(() => { toast.style.opacity = "0"; setTimeout(() => toast.remove(), 400); }, 4200);
  }

  function unlockAchievement(id, runList) {
    if (!id) return false;
    const set = loadUnlockedSet();
    const isNew = !set.has(id);
    if (isNew) {
      set.add(id);
      saveUnlockedSet(set);
      const ach = getCatalog().find((a) => a.id === id);
      if (ach) showToast(ach);
    }
    if (Array.isArray(runList) && !runList.includes(id)) runList.push(id);
    return isNew;
  }

  function hasFlag(state, flag) {
    const k = String(flag || "").toLowerCase();
    return Boolean(state?._flags?.[k] || state?.eventDirector?.flags?.[k]);
  }

  function matchesCheck(state, chk) {
    if (!state || !chk) return false;
    if (chk.origin && String(state.originId || "").toLowerCase() !== chk.origin) return false;
    if (chk.location && String(state.locationId || "").toLowerCase() !== chk.location) return false;
    if (chk.cycleMin && Number(state.cycle || 0) < chk.cycleMin) return false;
    if (chk.levelMin && Number(state.level || state.runLevel || 1) < chk.levelMin) return false;
    if (chk.phaseIn && !chk.phaseIn.includes(String(state.phase || "").toLowerCase())) return false;
    if (chk.statMin) {
      for (const [k, minVal] of Object.entries(chk.statMin)) {
        if (Number(state.stats?.[k] || 0) < Number(minVal)) return false;
      }
    }
    if (chk.flagAny && !chk.flagAny.some((f) => hasFlag(state, f))) return false;
    if (chk.itemRarity) {
      const target = String(chk.itemRarity).toUpperCase();
      if (!(state.acquiredItems || []).some((it) => String(it?.rarity || "").toUpperCase() === target)) return false;
    }
    if (chk.hasRomance) {
      const bonds = Array.isArray(state.worldBonds) ? state.worldBonds : [];
      const hasBondRom = bonds.some((b) => b && (b.isRomance || b.relation === "romance"));
      if (!hasBondRom && !state.ascState?.apolloRomance && !hasFlag(state, "asc_tem_romance")) return false;
    }
    return true;
  }

  function evaluateAchievements(state) {
    if (!state || typeof state !== "object") return [];
    state.achievementsUnlocked = Array.isArray(state.achievementsUnlocked) ? state.achievementsUnlocked : [];
    const newly = [];
    const list = PACK?.achievements || [];
    for (const ach of list) {
      if (matchesCheck(state, ach.check)) {
        const wasNew = unlockAchievement(ach.id, state.achievementsUnlocked);
        if (wasNew) newly.push(ach.id);
      }
    }
    return newly;
  }

  function getLegacyPoints() {
    const unlocked = loadUnlockedSet();
    return getCatalog().reduce((sum, a) => sum + (unlocked.has(a.id) ? Number(a.points || 10) : 0), 0);
  }

  // ==================== 2) FORMATADOR DE LABELS DE ESCOLHA (TAG BONITA NO LUGAR DE +39 ARC) ====================
  function buildCleanChoiceDisplay(rawLabel, choiceObj = null) {
    const text = String(rawLabel || "");
    const tags = new Set();

    // Detecta atributos/recompensas por effects reais ou por texto entre parênteses
    const eff = choiceObj?.effects || {};
    if (eff.arcanismo > 0) tags.add("🔮 Arcanismo");
    if (eff.atletismo > 0) tags.add("💪 Atletismo");
    if (eff.experiencia > 0) tags.add("🧠 Experiência");
    if (eff.vontade > 0) tags.add("🔥 Vontade");
    if (eff.amizade > 0) tags.add("🤝 Amizade");
    if (eff.unidades > 0) tags.add("🪙 Recursos");
    if (eff.unidades < 0) tags.add("💸 Custo");
    if (eff.saude > 0) tags.add("💚 Saúde");
    if (eff.saude < 0) tags.add("⚠️ Risco");
    if (choiceObj?.questCombat) tags.add("⚔️ Combate");

    // Limpa parênteses que contenham números crus (+39 Arc, -10 Saúde, +120 XP, etc.) ou lixo de sanitizador
    const cleanText = text.replace(/\s*\(([^()]*)\)/g, (full, inner) => {
      const hasRawStat = /[+-]\s*\d+|recursos adicionais|avanço de personagem|aproximaçãoXP|\b(Arc|Atl|Exp|Von|Ami|Uni|XP|PG|HP|NX|Def)\b/i.test(inner);
      if (!hasRawStat) return full;

      if (/\b(Arc|Arcanismo)\b/i.test(inner)) tags.add("🔮 Arcanismo");
      if (/\b(Atl|Atletismo)\b/i.test(inner)) tags.add("💪 Atletismo");
      if (/\b(Exp|Experiência)\b/i.test(inner)) tags.add("🧠 Experiência");
      if (/\b(Von|Vontade)\b/i.test(inner)) tags.add("🔥 Vontade");
      if (/\b(Ami|Amizade|Vínculo|Romance)\b/i.test(inner)) tags.add("🤝 Vínculo");
      if (/\b(Uni|Unidades|recursos adicionais)\b/i.test(inner)) tags.add("🪙 Recursos");
      if (/\b(XP)\b/i.test(inner)) tags.add("⭐ Experiência");
      if (/Combate|PvE|Boss|Luta|1v2|1v3/i.test(inner)) tags.add("⚔️ Combate");
      if (/Drop|Relíquia|Simoso|Dualiso|Chamas|Coroa|Ampulheta|Passiva|Manto|Lança|Canvas/i.test(inner)) tags.add("🎁 Recompensa");
      if (/-\s*\d+\s*(Saúde|HP)|Risco|Mortal|Perde/i.test(inner)) tags.add("⚠️ Risco");
      if (/Sem Fuga/i.test(inner)) tags.add("🪓 Sem Fuga");
      return "";
    }).replace(/\s{2,}/g, " ").trim();

    return { cleanText: cleanText || text, tags: Array.from(tags).slice(0, 4) };
  }

  function polishChoiceButtonsInDom() {
    if (typeof document === "undefined") return;
    document.querySelectorAll(".ev-choice-btn, [data-ev-choice], .choice-btn").forEach((btn) => {
      if (btn.dataset.mvPolished === "1") return;
      const raw = btn.textContent || "";
      if (!raw.trim()) return;
      if (!/\([^)]*(?:[+-]\s*\d+|recursos adicionais|avanço de personagem|aproximaçãoXP)/i.test(raw)) return;
      const { cleanText, tags } = buildCleanChoiceDisplay(raw);
      btn.dataset.mvPolished = "1";
      const chipsHtml = tags.length
        ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">${tags.map((t) => `<span style="font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(148,163,184,0.16);border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;">${t}</span>`).join("")}</div>`
        : "";
      btn.innerHTML = `<div>${cleanText}</div>${chipsHtml}`;
    });
  }

  // ==================== 3) INTEGRAÇÃO COM META, RUN, PvE & EPILOGUE ====================
  function syncMetaCatalog() {
    const Meta = window.MVLife?.Meta;
    if (!Meta) return;
    if (Array.isArray(Meta.ACHIEVEMENTS) && Array.isArray(PACK?.achievements)) {
      const existing = new Set(Meta.ACHIEVEMENTS.map((a) => a.id));
      PACK.achievements.forEach((a) => {
        if (!existing.has(a.id)) Meta.ACHIEVEMENTS.push(a);
      });
    }
    if (!Meta._achV2Wrapped) {
      Meta._achV2Wrapped = true;
      const origUnlock = Meta.unlockAchievement;
      Meta.unlockAchievement = function (id, runList) {
        const r = unlockAchievement(id, runList);
        if (typeof origUnlock === "function") {
          try { origUnlock.apply(this, arguments); } catch (_) {}
        }
        return r;
      };
      Meta.getUnlockedAchievements = () => Array.from(loadUnlockedSet());
      Meta.getLegacyPoints = getLegacyPoints;
    }
  }

  function installWrappers() {
    syncMetaCatalog();

    const Run = window.MVLife?.Run;
    if (Run && !Run._achV2Wrapped) {
      Run._achV2Wrapped = true;
      ["stepCycle", "resolveCycleEvent", "saveRun"].forEach((fn) => {
        if (typeof Run[fn] === "function") {
          const orig = Run[fn];
          Run[fn] = function (state) {
            const res = orig.apply(this, arguments);
            const target = (res && typeof res === "object") ? res : state;
            if (target && typeof target === "object") evaluateAchievements(target);
            return res;
          };
        }
      });
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._achV2Wrapped) {
      PvE._achV2Wrapped = true;
      ["stepPveTurn", "finishPveAndReturn"].forEach((fn) => {
        if (typeof PvE[fn] === "function") {
          const orig = PvE[fn];
          PvE[fn] = function (state) {
            const res = orig.apply(this, arguments);
            if (state && state.activePve?.finished) evaluateAchievements(state);
            return res;
          };
        }
      });
    }

    const EP = window.MVLife?.Epilogue;
    if (EP && !EP._achV2Wrapped) {
      EP._achV2Wrapped = true;
      ["startEpilogue", "resolveEpilogueChoice"].forEach((fn) => {
        if (typeof EP[fn] === "function") {
          const orig = EP[fn];
          EP[fn] = function (state) {
            const res = orig.apply(this, arguments);
            if (state) evaluateAchievements(state);
            return res;
          };
        }
      });
    }
  }

  function applyPack(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._ACHIEVEMENTS_V2_DATA = data;
    syncMetaCatalog();
  }

  function init() {
    installWrappers();
    if (PACK) applyPack(PACK);
    else if (typeof fetch === "function") {
      fetch("./data/achievements-v2.json?v=3.18.0").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) applyPack(d); }).catch(() => {});
    }
    if (typeof MutationObserver === "function" && typeof document !== "undefined") {
      const obs = new MutationObserver(() => polishChoiceButtonsInDom());
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  init();
  if (typeof document !== "undefined") { document.addEventListener("DOMContentLoaded", init); setTimeout(init, 550); }

  window.MVLife.AchievementsV2 = {
    init,
    applyPack,
    getCatalog,
    loadUnlockedSet,
    unlockAchievement,
    evaluateAchievements,
    getLegacyPoints,
    buildCleanChoiceDisplay
  };
})();
