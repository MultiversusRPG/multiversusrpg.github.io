(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._RELATIONS_UNIFIED_LOADED) return;
  window.MVLife._RELATIONS_UNIFIED_LOADED = true;

  let DATA = window.MVLife._RELATIONS_UNIFIED_DATA || null;
  let EP_REG = false;

  function getActiveRun() {
    if (window.MVLife?._ACTIVE_RUN) return window.MVLife._ACTIVE_RUN;
    try {
      if (typeof window.MVLife?.Run?.loadRun === "function") return window.MVLife.Run.loadRun();
    } catch (_) {}
    return null;
  }

  function applyFlags(state, flags) {
    if (!state || !Array.isArray(flags)) return;
    state._flags = state._flags || {};
    state.eventDirector = state.eventDirector || { flags: {} };
    state.eventDirector.flags = state.eventDirector.flags || {};
    flags.forEach((f) => {
      if (!f) return;
      const k = String(f).toLowerCase();
      state._flags[k] = true;
      state.eventDirector.flags[k] = true;
    });
  }

  function getTier(affinity, isRomance = false) {
    const val = Number(affinity || 0);
    if (isRomance && val >= 50) return { id: "romance", label: "Romance", icon: "💞", color: "#f472b6", assistChance: 0.5 };
    const tiers = DATA?.tiers || [
      { id: "inimigo", min: -100, max: -1, label: "Rival / Inimigo", icon: "💢", color: "#f87171", assistChance: 0 },
      { id: "conhecido", min: 0, max: 29, label: "Conhecido", icon: "👋", color: "#94a3b8", assistChance: 0 },
      { id: "aliado", min: 30, max: 59, label: "Aliado", icon: "🤝", color: "#38bdf8", assistChance: 0.22 },
      { id: "confidente", min: 60, max: 84, label: "Confidente", icon: "⭐", color: "#a855f7", assistChance: 0.34 },
      { id: "supremo", min: 85, max: 100, label: "Laço Supremo", icon: "💛", color: "#fbbf24", assistChance: 0.45 }
    ];
    return tiers.find((t) => val >= t.min && val <= t.max) || tiers[1];
  }

  function resolveTrainStat(role) {
    const map = DATA?.trainStatByRole || [];
    const txt = String(role || "");
    const hit = map.find((m) => m.rx && new RegExp(m.rx).test(txt));
    return hit || { stat: "vontade", label: "Vontade" };
  }

  // ==================== 1) SINCRONIZAÇÃO UNIFICADA DE TODOS OS VÍNCULOS DA RUN ====================
  function upsertBond(state, entry) {
    if (!state || !entry?.name) return null;
    state.worldBonds = Array.isArray(state.worldBonds) ? state.worldBonds : [];
    let b = state.worldBonds.find((x) => x && x.name === entry.name);
    if (!b) {
      b = {
        id: entry.id || `bond_${String(entry.name).toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
        name: entry.name,
        icon: entry.icon || "👤",
        role: entry.role || "Contato da Dimensão X",
        affinity: Number(entry.affinity || 20),
        relation: entry.isRomance ? "romance" : (Number(entry.affinity || 20) < 0 ? "inimigo" : "amigo"),
        isRomance: Boolean(entry.isRomance),
        lastInteractedCycle: 0
      };
      state.worldBonds.push(b);
    } else {
      if (entry.icon && !b.icon) b.icon = entry.icon;
      if (entry.role && (!b.role || b.role === "Contato da Dimensão X")) b.role = entry.role;
      if (typeof entry.affinityMin === "number") b.affinity = Math.max(Number(b.affinity || 0), entry.affinityMin);
      if (entry.isRomance) { b.isRomance = true; b.relation = "romance"; }
    }
    b.affinity = Math.max(-100, Math.min(100, Number(b.affinity || 0)));
    return b;
  }

  function syncAllRelations(state) {
    if (!state || typeof state !== "object") return [];
    state.worldBonds = Array.isArray(state.worldBonds) ? state.worldBonds : [];

    // 1) Sincroniza Portadores da Ascensão que já interagiram com o jogador
    const holders = state.ascState?.holders || [];
    holders.forEach((h) => {
      if (!h || h.isPlayer) return;
      if (Number(h.relation || 0) !== 0) {
        upsertBond(state, {
          id: `bond_asc_${h.arcId}`,
          name: h.holderName,
          icon: h.holderIcon || h.arcIcon || "🃏",
          role: `Portador de ${h.arcName} (Ascensão)`,
          affinity: Number(h.relation)
        });
      }
    });

    // 2) Marcos nomeados da Ascensão (Elena, Apolo, Treze/Crow)
    if (state.ascState?.elenaOutcome === "ascendeu") {
      upsertBond(state, { id: "bond_elena", name: "Elena", icon: "⭐", role: "A Estrela (Mt. Holly)", affinity: 80, affinityMin: 75 });
    }
    if (state.ascState?.apolloRomance) {
      upsertBond(state, { id: "bond_apolo", name: "Apolo", icon: "☀️", role: "O Sol (Aether / Olimpo)", affinity: 82, affinityMin: 78, isRomance: true });
    }
    const trezeOut = state.ascState?.extB?.trezeOutcome;
    if (trezeOut === "players_town" || trezeOut === "olimpiano") {
      upsertBond(state, { id: "bond_treze", name: "Treze (Crow)", icon: "🪶", role: trezeOut === "olimpiano" ? "13º Olimpiano" : "Aliado de Player's Town", affinity: 70, affinityMin: 65 });
    }

    // 3) Atualiza flags globais para conquistas e Epílogo
    const hasStrong = state.worldBonds.some((b) => Number(b.affinity || 0) >= 60);
    const hasRom = state.worldBonds.some((b) => b.isRomance || b.relation === "romance");
    const hasRival = state.worldBonds.some((b) => Number(b.affinity || 0) <= -20);
    if (hasStrong) applyFlags(state, ["rel_tem_aliado_forte"]);
    if (hasRom) applyFlags(state, ["rel_tem_romance"]);
    if (hasRival) applyFlags(state, ["rel_tem_rival"]);

    return state.worldBonds.sort((a, b) => Number(b.affinity || 0) - Number(a.affinity || 0));
  }

  // ==================== 2) INTERAÇÕES DIRETAS COM VÍNCULOS ====================
  function interactWithBond(state, bondId, action) {
    if (!state) return { ok: false, msg: "Run inválida." };
    syncAllRelations(state);
    const b = (state.worldBonds || []).find((x) => x && x.id === bondId);
    if (!b) return { ok: false, msg: "Vínculo não encontrado." };

    const cyc = Number(state.cycle || 1);
    if (Number(b.lastInteractedCycle || 0) === cyc && action !== "betray") {
      return { ok: false, msg: `Você já interagiu com ${b.name} neste ciclo (Ano ${cyc}).` };
    }

    state.stats = state.stats || {};
    let msg = "";

    if (action === "gift") {
      const uni = Number(state.stats.unidades || 0);
      if (uni < 25) return { ok: false, msg: "Precisa de 25 Unidades para presentear." };
      state.stats.unidades = uni - 25;
      b.affinity = Math.min(100, Number(b.affinity || 0) + 18);
      state.stats.amizade = Math.min(140, Number(state.stats.amizade || 0) + 3);
      b.lastInteractedCycle = cyc;
      msg = `🎁 Você presenteou ${b.name} (-25 Uni → Afinidade ${b.affinity} • +3 Ami).`;
    } else if (action === "train") {
      const stInfo = resolveTrainStat(b.role);
      b.affinity = Math.min(100, Number(b.affinity || 0) + 12);
      state.stats[stInfo.stat] = Math.min(140, Number(state.stats[stInfo.stat] || 0) + 4);
      b.lastInteractedCycle = cyc;
      msg = `⚔️ Treino conjunto com ${b.name} (+4 ${stInfo.label} • Afinidade ${b.affinity}).`;
    } else if (action === "romance") {
      if (Number(b.affinity || 0) < 60) return { ok: false, msg: `Precisa de 60+ Afinidade com ${b.name} para declarar romance (atual: ${b.affinity}).` };
      b.isRomance = true;
      b.relation = "romance";
      b.affinity = Math.min(100, Math.max(80, Number(b.affinity || 0) + 15));
      b.lastInteractedCycle = cyc;
      applyFlags(state, ["rel_tem_romance", "asc_tem_romance"]);
      msg = `💞 Romance oficializado com ${b.name}! Em combate, ${b.name} pode resgatar você à beira da queda!`;
    } else if (action === "betray") {
      b.isRomance = false;
      b.relation = "inimigo";
      b.affinity = -75;
      state.stats.unidades = Number(state.stats.unidades || 0) + 65;
      state.stats.experiencia = Math.min(140, Number(state.stats.experiencia || 0) + 6);
      applyFlags(state, ["rel_tem_rival"]);
      msg = `🗡️ Você rompeu e traiu ${b.name} (+65 Uni • +6 Exp • ${b.name} agora é seu Inimigo!).`;
    } else {
      return { ok: false, msg: "Ação desconhecida." };
    }

    syncAllRelations(state);
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${cyc}`, text: msg, chips: ["Vínculos", b.name] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    try { window.MVLife?.AchievementsV2?.evaluateAchievements?.(state); } catch (_) {}
    return { ok: true, msg, bond: b };
  }

  // ==================== 3) IMPACTO REAL NO PvE (ASSISTÊNCIA DE ALIADO + RESGATE DE ROMANCE) ====================
  function triggerCombatBondAssist(state) {
    const cb = state?.activePve;
    if (!cb || cb.finished || !state.fighter) return null;
    const bonds = syncAllRelations(state);
    if (!bonds.length) return null;

    const f = state.fighter;
    const hpRatio = Number(f.hp || 0) / Math.max(1, Number(f.hpMax || 180));

    // 1) Resgate de Emergência (1x por combate quando HP < 45% com Romance ou Confidente 75+)
    if (!cb._bondRescueUsed && hpRatio > 0 && hpRatio < 0.45) {
      const savior = bonds.find((b) => b.isRomance || Number(b.affinity || 0) >= 75);
      if (savior) {
        cb._bondRescueUsed = true;
        const healHp = Math.max(18, Math.round(Number(f.hpMax || 200) * 0.18));
        const recNx = Math.min(Number(f.nexusMax || 90) - Number(f.nexus || 0), 15);
        f.hp = Math.min(Number(f.hpMax || 200), Number(f.hp || 0) + healHp);
        f.nexus = Number(f.nexus || 0) + recNx;
        const log = `💞 [RESGATE DE VÍNCULO] ${savior.icon || "🤝"} ${savior.name} entrou na linha de fogo para cobrir você (+${healHp} HP • +${recNx} NX)!`;
        cb.logs = cb.logs || [];
        cb.logs.unshift(log);
        return { type: "rescue", by: savior.name, healHp, recNx, log };
      }
    }

    // 2) Ataque Coordenado (1x por combate com Aliado >= 30)
    if (!cb._bondStrikeUsed) {
      const ally = bonds.find((b) => Number(b.affinity || 0) >= 30);
      const target = (cb.enemies || []).find((e) => e && e.alive && Number(e.hp || 0) > 0);
      if (ally && target) {
        const tier = getTier(ally.affinity, ally.isRomance);
        if (Math.random() < (tier.assistChance || 0.25)) {
          cb._bondStrikeUsed = true;
          const dmg = Math.max(16, Math.round(Number(f.pg || 60) * 0.42 + Number(ally.affinity || 30) * 0.25));
          target.hp = Math.max(1, Number(target.hp || 0) - dmg);
          const log = `🤝 [ASSISTÊNCIA DE ALIADO] ${ally.icon || "⚔️"} ${ally.name} atacou em sincronia causando ${dmg} de dano em ${target.name}!`;
          cb.logs = cb.logs || [];
          cb.logs.unshift(log);
          return { type: "strike", by: ally.name, dmg, log };
        }
      }
    }
    return null;
  }

  function registerEpilogues() {
    const EP = window.MVLife?.Epilogue;
    if (!EP_REG && EP && typeof EP.registerExternalEvents === "function" && Array.isArray(DATA?.epilogueEvents)) {
      EP_REG = true;
      EP.registerExternalEvents(DATA.epilogueEvents);
    }
  }

  // ==================== 4) WRAPPERS (CICLOS, PvE & EPÍLOGO) ====================
  function installWrappers() {
    const Run = window.MVLife?.Run;
    if (Run && !Run._relUnifiedWrapped) {
      Run._relUnifiedWrapped = true;
      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          registerEpilogues();
          const res = origStep.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target) {
            const bonds = syncAllRelations(target);
            const alliesCount = bonds.filter((b) => Number(b.affinity || 0) >= 30).length;
            if (alliesCount >= 2 && target.stats) {
              target.stats.unidades = Number(target.stats.unidades || 0) + 8;
              target.stats.saude = Math.min(100, Number(target.stats.saude || 80) + 1);
            }
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._relUnifiedWrapped && typeof PvE.stepPveTurn === "function") {
      PvE._relUnifiedWrapped = true;
      const origTurn = PvE.stepPveTurn;
      PvE.stepPveTurn = function (state) {
        const res = origTurn.apply(this, arguments);
        if (state?.activePve && !state.activePve.finished) {
          triggerCombatBondAssist(state);
        }
        return res;
      };
    }
  }

  // ==================== 5) MODAL DE VÍNCULOS + BOTÃO FLUTUANTE LIMPO ====================
  function openRelationsModal(feedback = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    if (!run) return;
    const bonds = syncAllRelations(run);

    let modal = document.getElementById("mv-rel-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "mv-rel-modal";
      modal.style.cssText = "position:fixed;inset:0;z-index:9992;background:rgba(5,8,20,0.86);display:flex;align-items:center;justify-content:center;padding:16px;";
      document.body.appendChild(modal);
    }

    const rows = bonds.length ? bonds.map((b) => {
      const t = getTier(b.affinity, b.isRomance);
      const stInfo = resolveTrainStat(b.role);
      const used = Number(b.lastInteractedCycle || 0) === Number(run.cycle || 1);
      return `<div style="padding:10px;border-radius:8px;background:rgba(15,23,42,0.88);border:1px solid ${t.color}55;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div><strong style="color:#f8fafc;">${b.icon || "👤"} ${b.name}</strong> <span style="font-size:10.5px;color:#94a3b8;">• ${b.role}</span></div>
          <span style="font-size:11px;font-weight:700;color:${t.color};">${t.icon} ${t.label} (${b.affinity})</span>
        </div>
        <div style="display:flex;gap:5px;margin-top:7px;flex-wrap:wrap;">
          <button type="button" data-rel-act="gift" data-rel-id="${b.id}" ${used ? "disabled" : ""} style="padding:4px 8px;font-size:10.5px;border-radius:6px;background:#0c4a6e;color:#e0f2fe;border:1px solid #38bdf8;cursor:pointer;opacity:${used ? "0.45" : "1"};">🎁 Presentear (-25 Uni)</button>
          <button type="button" data-rel-act="train" data-rel-id="${b.id}" ${used ? "disabled" : ""} style="padding:4px 8px;font-size:10.5px;border-radius:6px;background:#3b0764;color:#f3e8ff;border:1px solid #a855f7;cursor:pointer;opacity:${used ? "0.45" : "1"};">⚔️ Treinar (+${stInfo.label})</button>
          ${!b.isRomance && b.affinity >= 60 ? `<button type="button" data-rel-act="romance" data-rel-id="${b.id}" ${used ? "disabled" : ""} style="padding:4px 8px;font-size:10.5px;border-radius:6px;background:#831843;color:#fce7f3;border:1px solid #f472b6;cursor:pointer;">💞 Declarar Romance</button>` : ""}
          ${b.affinity > -50 ? `<button type="button" data-rel-act="betray" data-rel-id="${b.id}" style="padding:4px 8px;font-size:10.5px;border-radius:6px;background:#450a0a;color:#fecaca;border:1px solid #ef4444;cursor:pointer;">🗡️ Trair (+65 Uni)</button>` : ""}
        </div>
      </div>`;
    }).join("") : `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:12px;">Você ainda não firmou vínculos nesta run. Conheça personagens nos continentes ou durante a Grande Ascensão!</div>`;

    modal.innerHTML = `
      <div style="width:100%;max-width:640px;max-height:86vh;overflow:auto;background:#0b1120;border:1px solid rgba(244,114,182,0.55);border-radius:14px;padding:16px;color:#f8fafc;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong style="font-size:15px;color:#fbcfe8;">💞 Relações & Vínculos da Jornada (${bonds.length})</strong>
          <button type="button" data-rel-close="1" style="padding:4px 10px;border-radius:6px;background:#1e293b;color:#cbd5e1;border:1px solid #475569;cursor:pointer;">✕</button>
        </div>
        <div style="font-size:11px;color:#cbd5e1;margin-bottom:10px;">Aliados (30+) atacam em sincronia no PvE. Confidentes (75+) e Romance resgatam você abaixo de 45% HP!</div>
        ${feedback ? `<div style="margin-bottom:10px;padding:7px 10px;border-radius:8px;background:rgba(244,114,182,0.18);border:1px solid rgba(244,114,182,0.45);color:#fce7f3;font-size:11.5px;">${feedback}</div>` : ""}
        ${rows}
      </div>
    `;
  }

  function injectLauncher() {
    if (typeof document === "undefined" || document.getElementById("mv-rel-hub-btn")) return;
    const btn = document.createElement("button");
    btn.id = "mv-rel-hub-btn";
    btn.type = "button";
    btn.textContent = "💞 Vínculos";
    btn.style.cssText = "position:fixed;bottom:16px;left:184px;z-index:9000;padding:8px 13px;border-radius:999px;font-size:12px;font-weight:700;background:linear-gradient(135deg,#831843,#3b0764);color:#fce7f3;border:1px solid rgba(244,114,182,0.7);box-shadow:0 6px 20px rgba(0,0,0,0.45);cursor:pointer;";
    btn.addEventListener("click", () => openRelationsModal());
    document.body.appendChild(btn);
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._REL_DOM_BOUND) return;
    window.MVLife._REL_DOM_BOUND = true;
    document.addEventListener("click", (e) => {
      const modal = document.getElementById("mv-rel-modal");
      if (!modal) return;
      if (e.target.closest("[data-rel-close]")) { modal.remove(); return; }
      const actBtn = e.target.closest("[data-rel-act]");
      if (actBtn && !actBtn.disabled) {
        const run = getActiveRun();
        const res = interactWithBond(run, actBtn.dataset.relId, actBtn.dataset.relAct);
        openRelationsModal(res.msg);
      }
    });
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._RELATIONS_UNIFIED_DATA = data;
    registerEpilogues();
    injectLauncher();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (DATA) applyData(DATA);
    else if (typeof fetch === "function") {
      fetch("./data/relations-unified.json?v=3.20.0").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) applyData(d); }).catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") { document.addEventListener("DOMContentLoaded", init); setTimeout(init, 620); }

  window.MVLife.RelationsEngine = {
    init, applyData, getTier, upsertBond, syncAllRelations,
    interactWithBond, triggerCombatBondAssist, openRelationsModal
  };
})();
