window.MVLife = window.MVLife || {};

window.MVLife.SystemEffects = (() => {
  const RARITY_TIERS = {
    C:  { rank: 1, label: "Comum",       mult: 1.00 },
    B:  { rank: 2, label: "Tático",      mult: 1.05 },
    A:  { rank: 3, label: "Avançado",    mult: 1.10 },
    S:  { rank: 4, label: "Elite",       mult: 1.18 },
    SS: { rank: 5, label: "Lendário",    mult: 1.28 },
    MV: { rank: 6, label: "Multiversal", mult: 1.42 }
  };

  const CUSTOM_REGISTRY = {
    fx_siphon_blade:     { combat: { dmgVsLowHp: { threshold: 0.35, pgPct: 0.14 } }, active: { nxDrain: 8 } },
    fx_nexus_overclock:  { combat: { costFlatDelta: -3, dmgVsLowHp: { threshold: 0.35, pgPct: 0.12 } } },
    fx_shadow_cloak:     { war: { nightExposureMod: -4, infoGainBonus: 5 } },
    fx_iron_will:        { combat: { onLowHp: { threshold: 0.40, arrow: 1 }, defFlat: 4 } },
    fx_reality_fracture: { combat: { pgPct: 0.12 }, active: { breakGuard: 0.40, applyDebuffArrow: 1 } }
  };

  function getRarityMeta(rarity) {
    const key = String(rarity || "B").toUpperCase();
    return RARITY_TIERS[key] || RARITY_TIERS.B;
  }

  function mergeArsenalFinal(rules, expansionData, data) {
    if (!data || typeof data !== "object") return data;
    window.MVLife._ARSENAL_FINAL = data;
    const addUnique = (arr, extra) => {
      if (!Array.isArray(arr) || !Array.isArray(extra)) return;
      extra.forEach((x) => {
        if (x?.id && !arr.some((y) => y.id === x.id)) arr.push(x);
      });
    };
    if (rules) {
      if (!Array.isArray(rules.items)) rules.items = [];
      if (!Array.isArray(rules.passives)) rules.passives = [];
      if (!Array.isArray(rules.actives)) rules.actives = [];
      if (!Array.isArray(rules.freeActions)) rules.freeActions = [];
      addUnique(rules.items, data.items);
      addUnique(rules.passives, data.passives);
      addUnique(rules.actives, data.actives);
      addUnique(rules.freeActions, data.freeActions);
    }
    if (expansionData) {
      if (!Array.isArray(expansionData.items)) expansionData.items = [];
      addUnique(expansionData.items, data.items);
    }
    return data;
  }

  function registerEffect(id, def) {
    if (!id || !def || typeof def !== "object") return;
    CUSTOM_REGISTRY[String(id)] = def;
  }

  function collectSources(stateOrFighter) {
    if (!stateOrFighter || typeof stateOrFighter !== "object") return [];
    const seen = new Set();
    const out = [];
    const pushList = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((x) => {
        if (!x || typeof x !== "object") return;
        const key = x.id || x.name;
        if (key && seen.has(key)) return;
        if (key) seen.add(key);
        out.push(x);
      });
    };
    pushList(stateOrFighter.acquiredItems);
    pushList(stateOrFighter.items);
    pushList(stateOrFighter.fighter?.items);
    pushList(stateOrFighter.acquiredPassives);
    pushList(stateOrFighter.passives);
    pushList(stateOrFighter.fighter?.passives);
    if (stateOrFighter.originTrait) out.push(stateOrFighter.originTrait);
    if (stateOrFighter.originBasePassive) out.push(stateOrFighter.originBasePassive);
    if (stateOrFighter.fighter?.originBasePassive) out.push(stateOrFighter.fighter.originBasePassive);
    return out;
  }

  function getHooksFor(src) {
    const base = (src && typeof src.hooks === "object") ? src.hooks : {};
    const reg = src?.effectId && CUSTOM_REGISTRY[src.effectId] ? CUSTOM_REGISTRY[src.effectId] : {};
    return {
      life: { ...(reg.life || {}), ...(base.life || {}) },
      war: { ...(reg.war || {}), ...(base.war || {}) },
      combat: { ...(reg.combat || {}), ...(base.combat || {}) },
      lobbyAction: base.lobbyAction || reg.lobbyAction || null,
      combatAction: base.combatAction || reg.combatAction || null
    };
  }

  // -------------------- 1. HOOKS DE VIDA (CICLOS) --------------------
  function applyCycleHooks(state, gains = {}) {
    const out = { ...gains };
    const sources = collectSources(state);
    sources.forEach((src) => {
      const life = getHooksFor(src).life;
      if (life.cycleUnits) out.unidades = (Number(out.unidades) || 0) + Number(life.cycleUnits);
      if (life.focusBonus && typeof life.focusBonus === "object") {
        Object.entries(life.focusBonus).forEach(([stat, pct]) => {
          if (Number(out[stat]) > 0) {
            out[stat] = Math.round(Number(out[stat]) * (1 + Number(pct)));
          }
        });
      }
      if (life.saudeProtect && Number(out.saude) < 0) {
        out.saude = Math.round(Number(out.saude) * Math.max(0, 1 - Number(life.saudeProtect)));
      }
    });
    return out;
  }

  // -------------------- 2. HOOKS DE GUERRA / LOBBY --------------------
  function getWarModifiers(state) {
    const EG = window.MVLife?.Endgame;
    let nexusCostMult = EG?.getNexusCostMult ? EG.getNexusCostMult(state) : 1.0;
    let regenMult = EG?.getEternityRegenMult ? EG.getEternityRegenMult(state) : 1.0;
    let freeTeleport = Boolean(EG?.canFreeTeleportWithEnergyJewel?.(state));
    let nightExposureMod = 0;
    let infoGainBonus = 0;

    collectSources(state).forEach((src) => {
      const w = getHooksFor(src).war;
      if (w.nexusCostMult) nexusCostMult *= Number(w.nexusCostMult);
      if (w.regenMult) regenMult *= Number(w.regenMult);
      if (w.freeTeleport) freeTeleport = true;
      if (w.nightExposureMod) nightExposureMod += Number(w.nightExposureMod);
      if (w.infoGainBonus) infoGainBonus += Number(w.infoGainBonus);
    });

    return {
      nexusCostMult: Math.max(0.25, Number(nexusCostMult.toFixed(3))),
      regenMult: Number(regenMult.toFixed(3)),
      freeTeleport,
      nightExposureMod,
      infoGainBonus
    };
  }

  function computeSkillNexusCost(fighter, baseCost, state = null) {
    const raw = Math.max(0, Number(baseCost) || 0);
    if (!raw) return 0;
    const EG = window.MVLife?.Endgame;
    let mult = EG?.getNexusCostMult ? EG.getNexusCostMult(fighter || state) : 1.0;
    let flat = 0;
    collectSources(fighter || state).forEach((src) => {
      const c = getHooksFor(src).combat;
      if (c.costMult) mult *= Number(c.costMult);
      if (c.costFlatDelta) flat += Number(c.costFlatDelta);
    });
    return Math.max(1, Math.round(raw * mult + flat));
  }

  // -------------------- 3. HOOKS DE COMBATE --------------------
  function getCombatModifiers(attacker, defender = null, combat = null) {
    const EG = window.MVLife?.Endgame;
    const karsus = EG?.getKarsusCombatMods ? EG.getKarsusCombatMods(attacker) : { pgMult: 1, defFlat: 0, arrowBonus: 0 };
    let pgMult = Number(karsus.pgMult) || 1;
    let defFlat = Number(karsus.defFlat) || 0;
    let arrowBonus = Number(karsus.arrowBonus) || 0;
    let nxOnDefend = 0;

    const hpRatio = (Number(attacker?.hp) || 0) / Math.max(1, Number(attacker?.hpMax) || 100);
    const oppRatio = (Number(defender?.hp) || 100) / Math.max(1, Number(defender?.hpMax) || 100);

    collectSources(attacker).forEach((src) => {
      const c = getHooksFor(src).combat;
      if (c.pgPct) pgMult += Number(c.pgPct);
      if (c.defFlat) defFlat += Number(c.defFlat);
      if (c.nxOnDefend) nxOnDefend += Math.min(2, Math.max(1, Math.round(Number(c.nxOnDefend) * 0.45)));
      if (c.onLowHp && hpRatio <= Number(c.onLowHp.threshold || 0.4)) {
        arrowBonus += Number(c.onLowHp.arrow || 0);
      }
      if (c.dmgVsLowHp && oppRatio <= Number(c.dmgVsLowHp.threshold || 0.35)) {
        pgMult += Number(c.dmgVsLowHp.pgPct || 0);
      }
    });

    return {
      pgMult: Number(pgMult.toFixed(3)),
      defFlat: Math.round(defFlat),
      arrowBonus: Math.max(-2, Math.min(3, arrowBonus)),
      nxOnDefend: Math.min(3, Math.max(0, Math.round(nxOnDefend)))
    };
  }

  // -------------------- 4. AÇÕES ESPECIAIS (LOBBY & COMBATE) --------------------
  function getAvailableLobbyActions(state) {
    const EG = window.MVLife?.Endgame;
    const list = [];
    if (!state) return list;

    if (EG?.hasJewel?.(state, "jewel_eternity")) {
      const used = state.endgame?.eternityUsedDay === state.day;
      list.push({
        id: "jewel_eternity_turn",
        icon: "⏳",
        label: used ? "Eternidade (Usada hoje)" : "Joia da Eternidade: +1 Turno",
        disabled: used,
        desc: "Concede +1 turno extra de manhã/noite hoje (+33% regen passiva)."
      });
    }
    if (EG?.hasJewel?.(state, "jewel_matter")) {
      list.push({
        id: "jewel_matter_base",
        icon: "🪨",
        label: "Joia da Matéria: Base Instantânea",
        disabled: Boolean(state.playerBase?.instantMatterBase && state.playerBase?.zone === state.currentZone),
        desc: "Ergue instantaneamente uma Fortaleza Completa (Nível 4) na área atual."
      });
    }
    if (EG?.hasJewel?.(state, "jewel_reality")) {
      list.push({
        id: "jewel_reality_swap",
        icon: "🌟",
        label: "Joia do Desejo: Trocar Área",
        disabled: false,
        desc: "Substitui permanentemente a área atual por outra área aleatória do Multiverso."
      });
    }
    if (EG?.hasJewel?.(state, "jewel_energy")) {
      list.push({
        id: "jewel_energy_teleport",
        icon: "⚡",
        label: "Joia da Energia: Teleporte Livre",
        disabled: false,
        desc: "Teleporta instantaneamente para outra área aberta; habilidades Nexus custam 50% menos."
      });
    }
    return list;
  }

  function buildLobbyEffectsPanelHtml(state) {
    const actions = getAvailableLobbyActions(state);
    const EG = window.MVLife?.Endgame;
    const crown = EG?.getKarsusCrownTier ? EG.getKarsusCrownTier(state) : null;
    if (!actions.length && (!crown || crown.count === 0)) return "";
    return `
      <div class="se-panel" style="margin:8px 0;padding:10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(232,185,90,0.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="color:#fde68a;font-size:12px;">✨ PODERES DE JOIAS & EFEITOS ESPECIAIS</strong>
          ${crown && crown.count > 0 ? `<small style="color:#38bdf8;">👑 ${crown.title}</small>` : ""}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${actions.map((a) => `
            <button type="button" class="btn" data-se-lobby="${a.id}" ${a.disabled ? "disabled" : ""} title="${a.desc}" style="font-size:11.5px;padding:6px 10px;">
              ${a.icon} ${a.label}
            </button>`).join("")}
        </div>
      </div>`;
  }

  function executeLobbyEffectAction(state, actionId, deps = {}) {
    const EG = window.MVLife?.Endgame;
    if (!EG || !state) return { ok: false, msg: "Sistema de efeitos indisponível." };
    if (actionId === "jewel_eternity_turn") return EG.useEternityExtraTurn(state);
    if (actionId === "jewel_matter_base") return EG.useMatterInstantBase(state);
    if (actionId === "jewel_reality_swap") {
      const catalog = deps.adventureAreas || window.MVLife?._ADVENTURE_AREAS || [];
      return EG.useRealitySwapArea(state, catalog);
    }
    if (actionId === "jewel_energy_teleport") {
      const catalog = deps.adventureAreas || window.MVLife?._ADVENTURE_AREAS || [];
      return EG.useEnergyFreeTeleport(state, catalog);
    }
    return { ok: false, msg: "Ação especial desconhecida." };
  }

  function getAvailableCombatActions(combat) {
    const EG = window.MVLife?.Endgame;
    const list = [];
    if (!combat?.player) return list;
    const turn = combat.turn || 1;
    if (EG?.hasJewel?.(combat.player, "jewel_matter")) {
      list.push({
        id: "jewel_matter_forge",
        icon: "🪨",
        label: "Forja da Matéria (+▲ Livre)",
        disabled: combat._matterUsedTurn === turn
      });
    }
    if (EG?.hasJewel?.(combat.player, "jewel_reality")) {
      list.push({
        id: "jewel_reality_shift",
        icon: "🌟",
        label: "Mudança de Realidade (▼ Área)",
        disabled: combat._realityUsedTurn === turn
      });
    }
    const freeList = Array.isArray(combat.player.freeActions) ? combat.player.freeActions : [];
    freeList.forEach((fa) => {
      if (!fa?.id) return;
      const usedOnce = fa.hooks?.freeAction?.oncePerCombat && combat._usedFreeOnce?.[fa.id];
      const onCd = isSkillOnCooldown(combat.player, fa, turn);
      list.push({
        id: "free:" + fa.id,
        icon: fa.icon || "⚡",
        label: fa.name || fa.id,
        disabled: Boolean(usedOnce || onCd)
      });
    });
    return list;
  }

  function buildCombatEffectsBarHtml(combat) {
    const actions = getAvailableCombatActions(combat);
    if (!actions.length) return "";
    return `
      <div class="se-combat-bar" style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;">
        ${actions.map((a) => `
          <button type="button" class="btn" data-se-combat="${a.id}" ${a.disabled ? "disabled" : ""} style="font-size:11.5px;padding:5px 10px;border-color:rgba(232,185,90,0.6);">
            ${a.icon} ${a.label}
          </button>`).join("")}
      </div>`;
  }

  function executeCombatEffectAction(combat, actionId) {
    const EG = window.MVLife?.Endgame;
    if (!EG || !combat) return { ok: false, msg: "Combate indisponível." };
    if (actionId === "jewel_matter_forge") return EG.useMatterCombatForge(combat);
    if (actionId === "jewel_reality_shift") return EG.useRealityShift(combat);
    if (String(actionId || "").startsWith("free:")) {
      const faId = String(actionId).slice(5);
      const fa = (combat.player?.freeActions || []).find((x) => x.id === faId);
      if (!fa) return { ok: false, msg: "Ação livre não encontrada." };
      const h = fa.hooks?.freeAction || {};
      const turn = combat.turn || 1;
      if (h.oncePerCombat && combat._usedFreeOnce?.[fa.id]) return { ok: false, msg: "Ação livre já usada neste combate." };
      if (isSkillOnCooldown(combat.player, fa, turn)) return { ok: false, msg: "Ação livre em recarga." };
      if (h.arrowSelf) combat.pendingPlayerArrow = (combat.pendingPlayerArrow || 0) + Number(h.arrowSelf);
      if (h.arrowEnemy) combat.pendingEnemyArrow = (combat.pendingEnemyArrow || 0) - Math.abs(Number(h.arrowEnemy));
      if (h.healHpPct) combat.player.hp = Math.min(combat.player.hpMax || 100, (combat.player.hp || 0) + Math.round((combat.player.hpMax || 100) * Number(h.healHpPct)));
      if (h.healNx) combat.player.nexus = Math.min(combat.player.nexusMax || 60, (combat.player.nexus || 0) + Number(h.healNx));
      if (h.oncePerCombat) { combat._usedFreeOnce = combat._usedFreeOnce || {}; combat._usedFreeOnce[fa.id] = true; }
      if (h.cooldown) markSkillUsed(combat.player, { id: fa.id, cooldown: h.cooldown }, turn);
      const msg = `${fa.icon || "⚡"} [${fa.name}] Ação livre executada!`;
      (combat.history = combat.history || []).push(msg);
      return { ok: true, msg };
    }
    return { ok: false, msg: "Ação de combate desconhecida." };
  }

  // -------------------- 5. MOTOR DE HABILIDADES ATIVAS (CUSTO, COOLDOWN & EFEITOS) --------------------
  function getSkillRealCost(actor, skill, state = null) {
    if (!skill) return 0;
    const base = Number(skill.cost ?? skill.nexusCost ?? 14);
    if (base <= 0) return 0;
    return computeSkillNexusCost(actor, base, state);
  }

  function isSkillOnCooldown(actor, skill, currentTurn = 1) {
    if (!actor || !skill?.id) return false;
    const readyAt = Number(actor._skillReadyTurn?.[skill.id] || 0);
    return readyAt > Number(currentTurn || 1);
  }

  function markSkillUsed(actor, skill, currentTurn = 1) {
    if (!actor || !skill?.id) return;
    const cd = Number(skill.cooldown || skill.hooks?.active?.cooldown || 0);
    if (cd > 0) {
      actor._skillReadyTurn = actor._skillReadyTurn || {};
      actor._skillReadyTurn[skill.id] = Number(currentTurn || 1) + cd + 1;
    }
  }

  function canUseActiveSkill(actor, skill, currentTurn = 1, state = null) {
    if (!actor || !skill) return { ok: false, reason: "Habilidade inválida", cost: 0 };
    const cost = getSkillRealCost(actor, skill, state);
    const curNx = Number(actor.nexus || 0);
    if (curNx < cost) return { ok: false, reason: `Nexus insuficiente (${curNx}/${cost})`, cost };
    if (isSkillOnCooldown(actor, skill, currentTurn)) {
      const rem = Number(actor._skillReadyTurn[skill.id]) - Number(currentTurn || 1);
      return { ok: false, reason: `Em recarga (${rem} turno(s))`, cost };
    }
    return { ok: true, reason: "", cost };
  }

  function resolveActiveSkillEffects(attacker, defender, skill, combat = null, ctx = {}) {
    const notes = [];
    if (!attacker || !skill) return { notes, extraPen: 0, extraMult: 1 };
    const h = getHooksFor(skill).combat || {};
    const actH = skill.hooks?.active || {};
    let extraPen = 0;
    let extraMult = 1;

    if (actH.breakGuard && (ctx.oppAction === "defesa" || ctx.reactionMode === "recuar")) {
      extraPen += Number(actH.breakGuard) || 0.35;
      notes.push("💥 Quebra-Guarda");
    }
    if (actH.executeThreshold && defender) {
      const dRatio = (Number(defender.hp) || 0) / Math.max(1, Number(defender.hpMax) || 100);
      if (dRatio <= Number(actH.executeThreshold)) {
        extraMult += Number(actH.executeBonus || 0.25);
        notes.push("☠️ Execução");
      }
    }
    if (actH.nxDrain && defender) {
      const drained = Math.min(Number(defender.nexus || 0), Number(actH.nxDrain));
      if (drained > 0) {
        defender.nexus = Math.max(0, Number(defender.nexus || 0) - drained);
        notes.push(`🌀 Drenou ${drained} NX`);
      }
    }
    if (actH.nxRefund) {
      const turnKey = Number(combat?.turn || attacker._combatTurn || 1);
      if (attacker._lastNxRefundTurn !== turnKey) {
        const gain = Math.min(4, Math.max(1, Math.round(Number(actH.nxRefund) * 0.5)));
        attacker.nexus = Math.min(Number(attacker.nexusMax || 100), Number(attacker.nexus || 0) + gain);
        attacker._lastNxRefundTurn = turnKey;
        notes.push(`🔷 +${gain} NX (Retorno)`);
      }
    }
    if (actH.applyDebuffArrow) {
      const dec = Math.min(2, Math.max(1, Math.abs(Number(actH.applyDebuffArrow) || 1)));
      if (combat) {
        const isPlayerAtk = combat.player === attacker;
        if (isPlayerAtk) combat.pendingEnemyArrow = (combat.pendingEnemyArrow || 0) - dec;
        else combat.pendingPlayerArrow = (combat.pendingPlayerArrow || 0) - dec;
      }
      notes.push(`😨 Pressão (-${dec}▼ p/ próx. troca)`);
    }
    if (actH.shieldPct) {
      const val = Math.round((Number(attacker.hpMax) || 100) * Number(actH.shieldPct));
      attacker.buffs = attacker.buffs || [];
      attacker.buffs.push({ name: skill.name || "Barreira", effectType: "buff_def", value: Math.max(6, Math.round(val * 0.4)), turns: 2 });
      notes.push("🛡️ Barreira Ativa");
    }
    if (h.pgPct) extraMult += Number(h.pgPct);

    return { notes, extraPen, extraMult };
  }

  let _boundGlobal = false;
  function bindGlobalListeners() {
    if (_boundGlobal || typeof document === "undefined") return;
    _boundGlobal = true;
    document.addEventListener("click", (ev) => {
      const lobbyBtn = ev.target?.closest?.("[data-se-lobby]");
      if (lobbyBtn && !lobbyBtn.disabled) {
        const actionId = lobbyBtn.getAttribute("data-se-lobby");
        const run = window.RUN || window.MVLife?._ACTIVE_RUN || null;
        if (!run) return;
        const res = executeLobbyEffectAction(run, actionId, { adventureAreas: window.MVLife?._ADVENTURE_AREAS || [] });
        if (res?.msg) {
          run.chronicle = run.chronicle || [];
          run.chronicle.unshift({ meta: `Dia ${run.day || 1}`, text: res.msg, chips: ["✨ SystemEffects"] });
        }
        window.dispatchEvent(new CustomEvent("mv:system-effect-applied", { detail: { scope: "lobby", actionId, res } }));
        return;
      }
      const combatBtn = ev.target?.closest?.("[data-se-combat]");
      if (combatBtn && !combatBtn.disabled) {
        const actionId = combatBtn.getAttribute("data-se-combat");
        const run = window.RUN || window.MVLife?._ACTIVE_RUN || null;
        const combat = run?.activeCombat || null;
        if (!combat) return;
        const res = executeCombatEffectAction(combat, actionId);
        window.dispatchEvent(new CustomEvent("mv:system-effect-applied", { detail: { scope: "combat", actionId, res } }));
      }
    });
  }
  bindGlobalListeners();

  return {
    RARITY_TIERS, getRarityMeta, mergeArsenalFinal,
    registerEffect, collectSources, getHooksFor, bindGlobalListeners,
    applyCycleHooks, getWarModifiers, computeSkillNexusCost, getCombatModifiers,
    getAvailableLobbyActions, buildLobbyEffectsPanelHtml, executeLobbyEffectAction,
    getAvailableCombatActions, buildCombatEffectsBarHtml, executeCombatEffectAction,
    getSkillRealCost, isSkillOnCooldown, markSkillUsed, canUseActiveSkill, resolveActiveSkillEffects
  };
})();
