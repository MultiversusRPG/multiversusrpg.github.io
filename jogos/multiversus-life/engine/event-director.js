window.MVLife = window.MVLife || {};

window.MVLife.EventDirector = (() => {
  const LS_SEEN_EVENTS = "mv_life_seen_events_v1";
  const isSim = (state) => Boolean(window.MVLife._SIM_MODE || state?._isSim);

  function loadSeenMap() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_SEEN_EVENTS) || "{}");
      return (raw && typeof raw === "object") ? raw : {};
    } catch (_) {
      return {};
    }
  }

  function saveSeenMap(map) {
    if (window.MVLife._SIM_MODE) return;
    try { localStorage.setItem(LS_SEEN_EVENTS, JSON.stringify(map)); } catch (_) {}
  }

  function getSeenEventsMap() { return loadSeenMap(); }

  function isFirstTime(eventId, state) {
    if (!eventId || isSim(state)) return false;
    return !Boolean(loadSeenMap()[eventId]);
  }

  function markEventSeen(eventId, state) {
    if (!eventId || isSim(state)) return false;
    const map = loadSeenMap();
    const wasFirst = !Boolean(map[eventId]);
    if (wasFirst) {
      map[eventId] = Date.now();
      saveSeenMap(map);
    }
    return wasFirst;
  }

  function stampEventFirstTime(ev, state) {
    if (!ev || typeof ev !== "object") return ev;
    if (typeof ev._isFirstTime === "boolean") return ev;
    const evId = ev.id || ev.title || "";
    if (!evId || isSim(state)) {
      ev._isFirstTime = false;
      return ev;
    }
    ev._isFirstTime = markEventSeen(evId, state);
    return ev;
  }

  function ensureState(state) {
    if (!state) return { flags: {}, seenInRun: [], scheduled: [] };
    if (!state.eventDirector || typeof state.eventDirector !== "object") {
      state.eventDirector = { flags: {}, seenInRun: [], scheduled: [] };
    }
    if (!state.eventDirector.flags || typeof state.eventDirector.flags !== "object") state.eventDirector.flags = {};
    if (!Array.isArray(state.eventDirector.seenInRun)) state.eventDirector.seenInRun = [];
    if (!Array.isArray(state.eventDirector.scheduled)) state.eventDirector.scheduled = [];
    return state.eventDirector;
  }

  function getCatalog() {
    const raw = window.MVLife?._EVENTOS_FINAL?.events;
    return Array.isArray(raw) ? raw : [];
  }

  function getCurrentWarAct(state) {
    const d = Number(state?.day || 1);
    if (d <= 4) return 1;
    if (d <= 9) return 2;
    if (d <= 13) return 3;
    return 4;
  }

  
  function evaluateCondenser(state) {
    const f = { ...(state?._flags || {}), ...(state?.eventDirector?.flags || {}), ...(state?.epilogueV3?.flags || {}) };
    const comp = state?.quests?.completed || state?.questState?.completed || {};
    const qIds = Object.keys(comp);
    const qEndings = new Set(Object.values(comp).map((v) => v?.endingId).filter(Boolean));
    const dragonPts = Number(state?.endgame?.dragonPts || state?.endgame?.dragonPoints || state?.dragonPoints || 0);
    const bounty = Number(state?.endgame?.bounty || 0);
    let dragonScore = Math.min(40, Math.round(dragonPts * 0.4));
    let cpjaurScore = 0, betrayalScore = 0, arcanosHopeScore = 0;
    [["dragon_membro",14],["drg_m1_ok",10],["drg_m2_ok",12],["drg_m3_ok",12],["drg_m4_ok",14],["drg_m5_general",18],["drg_orks_derrotados",12],["drg_lobby_sabotado",14],["dragon_sem_lobby_secreto",30],["apoio_dragon_lobby",10],["entregou_carga_dragon",8],["akatsuki_dados_kaiba",12],["odegard_protegido",8],["triplestar_protegidas",8],["cxd_atacou_delta100",18],["cxd_defendeu_hub",16],["cxd_entregou_espiao_dice",14],["cxd_sabotou_oraculo",16],["cxd_libertou_alpha",16],["cxd_alianca_arcanos",24],["cxd_derrubou_cidadela_alpha",28],["cxd_protegeu_civis_guerra",10]].forEach(([k,p]) => { if (f[k]) dragonScore += p; });
    [["cpjaur_simpatizante",8],["cpjaur_carreira_ativa",12],["cpjaur_casta_zeta",8],["cpjaur_casta_delta",12],["cpjaur_casta_gama",14],["cpjaur_casta_beta",16],["cpjaur_casta_alpha",20],["cpjaur_casta_omega",28],["odegard_capturado_morto",10],["triplestar_sabotador",8],["antony_cisma",8],["cxd_defendeu_delta100",16],["cxd_atacou_dragon",20],["cxd_blindou_oraculo",16],["cxd_escoltou_alpha",14],["cxd_esmagou_resistencia",28],["cxd_impos_lei_marcial",10]].forEach(([k,p]) => { if (f[k]) cpjaurScore += p; });
    [["traiu_olheiro_dragon",15],["cxd_traiu_dragon",30],["cxd_vendeu_arcanos_omega",35],["dragon_psicose_1",15],["dragon_psicose_2",18]].forEach(([k,p]) => { if (f[k]) betrayalScore += p; });
    if (f.dragon_membro && (f.cxd_atacou_dragon || f.cpjaur_casta_alpha || f.cpjaur_casta_omega)) betrayalScore += 25;
    [["cxd_alianca_arcanos",22],["cxd_derrubou_cidadela_alpha",20],["cxd_atacou_delta100",10],["dragon_sem_lobby_secreto",20],["antony_bispo",10],["kirito_asuna_reunidos",10],["ep_coroa_npc_canon",15],["cxd_protegeu_civis_guerra",8]].forEach(([k,p]) => { if (f[k]) arcanosHopeScore += p; });
    if (qEndings.has("q1_viego_redeem")) { dragonScore += 12; arcanosHopeScore += 18; }
    if (qEndings.has("q4_tartaro_free")) { dragonScore += 10; arcanosHopeScore += 12; }
    if (qEndings.has("q6_kidnapped_free") || qIds.includes("q6_kidnapped")) { dragonScore += 8; arcanosHopeScore += 8; }
    if (qIds.includes("q2_dragon")) { dragonScore += 8; arcanosHopeScore += 8; }
    if (qIds.includes("q7_luta_digna")) { dragonScore += 10; arcanosHopeScore += 6; }
    if (qEndings.has("q1_cpjaur")) { cpjaurScore += 18; }
    if (bounty >= 5000000) dragonScore += 8;
    let outcome = "impasse";
    if (betrayalScore >= 25) outcome = "traicao_dragon";
    else if (dragonScore >= 65 && arcanosHopeScore >= 35 && dragonScore >= cpjaurScore + 20) outcome = "estrela_esperanca";
    else if (dragonScore >= 35 && dragonScore >= cpjaurScore + 10) outcome = "cpjaur_recua_nexus";
    else if (cpjaurScore >= 35 && cpjaurScore >= dragonScore + 10) outcome = "dragon_cai";
    return { cpjaur_vs_dragon: { dragonScore, cpjaurScore, betrayalScore, arcanosHopeScore, outcome } };
  }
  function matchCondenserRule(rule, state) {
    if (!rule || typeof rule !== "object") return true;
    const t = evaluateCondenser(state)[rule.track || "cpjaur_vs_dragon"];
    if (!t) return false;
    if (rule.outcome && t.outcome !== rule.outcome) return false;
    if (Array.isArray(rule.outcomes) && !rule.outcomes.includes(t.outcome)) return false;
    if (rule.metric) {
      const v = Number(t[rule.metric] || 0);
      if (rule.min != null && v < Number(rule.min)) return false;
      if (rule.max != null && v > Number(rule.max)) return false;
    }
    return true;
  }
  window.MVLife.Condenser = { evaluate: evaluateCondenser, match: matchCondenserRule };

  function checkConditions(state, when, phase) {
    if (!when || typeof when !== "object") return true;
    if (when.condenser && !matchCondenserRule(when.condenser, state)) return false;
    const ed = ensureState(state);
    const stats = state?.stats || {};
    const temp = state?.temperament || {};
    const eg = state?.endgame || {};
    const qs = state?.questState || {};

    if (when.phase && phase && when.phase !== phase) return false;
    if (when.cycleMin != null && Number(state?.cycle || 0) < Number(when.cycleMin)) return false;
    if (when.cycleMax != null && Number(state?.cycle || 0) > Number(when.cycleMax)) return false;
    if (when.dayMin != null && Number(state?.day || 0) < Number(when.dayMin)) return false;
    if (when.dayMax != null && Number(state?.day || 0) > Number(when.dayMax)) return false;

    if (when.act != null) {
      const curAct = getCurrentWarAct(state);
      const acts = Array.isArray(when.act) ? when.act : [when.act];
      if (!acts.map(Number).includes(curAct)) return false;
    }

    if (Array.isArray(when.origins) && when.origins.length && !when.origins.includes(state?.originId)) return false;
    if (Array.isArray(when.potentials) && when.potentials.length && !when.potentials.includes(state?.potential)) return false;
    if (Array.isArray(when.classes) && when.classes.length && !when.classes.includes(state?.classId)) return false;
    if (Array.isArray(when.locations) && when.locations.length && !when.locations.includes(state?.locationId)) return false;

    if (Array.isArray(when.areas) && when.areas.length) {
      const curArea = state?.currentAreaId || state?.areaId || "";
      if (!when.areas.includes(curArea)) return false;
    }

    if (when.statsMin && typeof when.statsMin === "object") {
      for (const [k, minVal] of Object.entries(when.statsMin)) {
        if (Number(stats[k] || 0) < Number(minVal)) return false;
      }
    }
    if (when.statsMax && typeof when.statsMax === "object") {
      for (const [k, maxVal] of Object.entries(when.statsMax)) {
        if (Number(stats[k] || 0) > Number(maxVal)) return false;
      }
    }
    if (when.tempMin && typeof when.tempMin === "object") {
      for (const [k, minVal] of Object.entries(when.tempMin)) {
        if (Number(temp[k] || 0) < Number(minVal)) return false;
      }
    }
    if (when.tempMax && typeof when.tempMax === "object") {
      for (const [k, maxVal] of Object.entries(when.tempMax)) {
        if (Number(temp[k] || 0) > Number(maxVal)) return false;
      }
    }

    if (when.hpPctMax != null) {
      const hpPct = state?.fighter?.hpMax
        ? Math.round((Number(state.fighter.hp || 0) / Number(state.fighter.hpMax || 1)) * 100)
        : Number(stats.saude ?? 100);
      if (hpPct > Number(when.hpPctMax)) return false;
    }

    if (when.hasBond === true && !(Array.isArray(state?.worldBonds) && state.worldBonds.length > 0)) return false;
    if (when.hasAlly === true) {
      const hasAlly = (state?.rivals || []).some((r) => r.alive !== false && (r.isAlly || r.relation === "ally" || Number(r.affinity || 0) >= 40));
      if (!hasAlly) return false;
    }
    if (when.hasNemesis === true) {
      const hasNem = (state?.rivals || []).some((r) => r.alive !== false && (r.isNemesis || r.relation === "nemesis" || Number(r.affinity || 0) <= -40));
      if (!hasNem) return false;
    }

    if (when.bountyMin != null && Number(eg.bounty || 0) < Number(when.bountyMin)) return false;
    if (when.dragonMin != null && Number(eg.dragonRep || eg.dragonRank || 0) < Number(when.dragonMin)) return false;

    if (when.questDone) {
      const qList = Array.isArray(when.questDone) ? when.questDone : [when.questDone];
      const completed = qs.completed || {};
      if (!qList.every((qId) => Boolean(completed[qId]))) return false;
    }

    if (Array.isArray(when.hasItem) && when.hasItem.length) {
      const ownedIds = new Set([
        ...(state?.acquiredItems || []).map((x) => x?.id),
        ...(state?.fighter?.items || []).map((x) => x?.id)
      ]);
      if (!when.hasItem.every((id) => ownedIds.has(id))) return false;
    }
    if (Array.isArray(when.hasPassive) && when.hasPassive.length) {
      const ownedPass = new Set([
        ...(state?.acquiredPassives || []).map((x) => x?.id),
        ...(state?.fighter?.passives || []).map((x) => x?.id)
      ]);
      if (!when.hasPassive.every((id) => ownedPass.has(id))) return false;
    }
    if (Array.isArray(when.hasJewel) && when.hasJewel.length) {
      const hasJ = (id) => window.MVLife?.Endgame?.hasJewel ? window.MVLife.Endgame.hasJewel(state, id) : (state?.endgame?.jewelsOwned || []).includes(id);
      if (!when.hasJewel.every(hasJ)) return false;
    }
    if (Array.isArray(when.hasFlags) && !when.hasFlags.every((f) => Boolean(ed.flags[f]))) return false;
    if (Array.isArray(when.notFlags) && when.notFlags.some((f) => Boolean(ed.flags[f]))) return false;

    return true;
  }

  function calcSpecificityWeight(ev, state) {
    let w = Math.max(1, Number(ev.weight || 10));
    const when = ev.when || {};
    const specificKeys = ["origins", "classes", "locations", "areas", "statsMin", "tempMin", "hpPctMax", "hasBond", "hasAlly", "hasNemesis", "bountyMin", "dragonMin", "questDone", "hasFlags"];
    let matches = 0;
    specificKeys.forEach((k) => { if (when[k] != null) matches += 1; });
    w *= (1 + matches * 0.35);
    if (isFirstTime(ev.id, state)) w *= 2.2;
    return w;
  }

  function weightedPick(items) {
    const total = items.reduce((acc, it) => acc + it.w, 0);
    if (total <= 0) return items[0]?.ev || null;
    let r = Math.random() * total;
    for (const it of items) {
      r -= it.w;
      if (r <= 0) return it.ev;
    }
    return items[items.length - 1]?.ev || null;
  }

  function materializeEvent(tpl, state, phase, ctx = {}) {
    const ed = ensureState(state);
    const cloned = JSON.parse(JSON.stringify(tpl));
    const locName = ctx.locName || state?.locationName || "Dimensão X";
    const areaName = ctx.areaName || (state?.areas || []).find((a) => a.id === state?.currentAreaId)?.name || "Setor do Lobby";
    const npcName = cloned.npcName || ctx.npcName || "Viajante";
    const npcImg = cloned.npcImg || ctx.npcImg || "";
    const rivalName = ctx.rivalName || (state?.rivals || []).find((r) => r.alive !== false)?.name || "Rival";
    const playerName = state?.name || "Viajante";

    const sub = (txt) => String(txt || "")
      .replace(/{LOCAL}/g, locName)
      .replace(/{AREA}/g, areaName)
      .replace(/{NPC}/g, npcName)
      .replace(/{RIVAL}/g, rivalName)
      .replace(/{NAME}/g, playerName);

    const rawChoices = Array.isArray(cloned.choices) ? cloned.choices : [];
    let filteredChoices = rawChoices.filter((c) => checkConditions(state, c.when, phase));
    if (!filteredChoices.length && rawChoices.length) filteredChoices = [rawChoices[rawChoices.length - 1]];

    filteredChoices.forEach((c) => {
      if (c.label) c.label = sub(c.label);
      if (c.log) c.log = sub(c.log);
    });

    if (cloned.id && !ed.seenInRun.includes(cloned.id)) ed.seenInRun.push(cloned.id);

    const materialized = {
      ...cloned,
      npcName,
      npcImg,
      rivalRef: cloned.rivalRef || rivalName,
      renderedText: sub(cloned.text || cloned.renderedText || ""),
      choices: filteredChoices,
      _fromDirector: true,
      _category: cloned.category || "basic"
    };
    return stampEventFirstTime(materialized, state);
  }

  function hasScheduledDue(state, phase) {
    const ed = ensureState(state);
    const catalog = getCatalog();
    const curTick = phase === "lobby" ? Number(state?.day || 1) : Number(state?.cycle || 1);
    return ed.scheduled.some((item) => {
      if (!item || (item.phase || "life") !== phase) return false;
      if (curTick < Number(item.triggerAt || 0)) return false;
      const tpl = catalog.find((e) => e.id === item.eventId);
      return Boolean(tpl && checkConditions(state, tpl.when, phase));
    });
  }

  function pickEvent(state, phase = "life", ctx = {}) {
    const ed = ensureState(state);
    const catalog = getCatalog();
    if (!catalog.length) return null;

    const curTick = phase === "lobby" ? Number(state?.day || 1) : Number(state?.cycle || 1);

    for (let i = 0; i < ed.scheduled.length; i++) {
      const item = ed.scheduled[i];
      if (!item || (item.phase || "life") !== phase) continue;
      if (curTick < Number(item.triggerAt || 0)) continue;
      const tpl = catalog.find((e) => e.id === item.eventId);
      if (tpl && checkConditions(state, tpl.when, phase)) {
        ed.scheduled.splice(i, 1);
        return materializeEvent(tpl, state, phase, ctx);
      }
    }

    const eligible = catalog.filter((ev) => {
      if (!ev || ev.continuationOnly) return false;
      const evPhase = ev.when?.phase || (ev.category === "lobby" ? "lobby" : "life");
      if (evPhase !== phase) return false;
      const once = ev.oncePerRun !== false;
      if (once && ev.id && ed.seenInRun.includes(ev.id)) return false;
      return checkConditions(state, ev.when, phase);
    });

    if (!eligible.length) return null;
    const weighted = eligible.map((ev) => ({ ev, w: calcSpecificityWeight(ev, state) }));
    const chosen = weightedPick(weighted);
    return chosen ? materializeEvent(chosen, state, phase, ctx) : null;
  }

  function applyChoiceOutcome(state, ch) {
    if (!state || !ch) return [];
    const ed = ensureState(state);

    if (Array.isArray(ch.setFlags)) {
      ch.setFlags.forEach((f) => { if (f) ed.flags[String(f)] = true; });
    }
    if (Array.isArray(ch.clearFlags)) {
      ch.clearFlags.forEach((f) => { if (f) delete ed.flags[String(f)]; });
    }

    if (ch.scheduleNext) {
      const list = Array.isArray(ch.scheduleNext) ? ch.scheduleNext : [ch.scheduleNext];
      list.forEach((sc) => {
        if (!sc || !sc.eventId) return;
        const targetPhase = sc.phase || (state.phase === "cycles" ? "life" : "lobby");
        let triggerAt;
        if (targetPhase === "lobby") {
          const baseDay = state.phase === "cycles" ? 0 : Number(state.day || 1);
          if (sc.dayMin != null) triggerAt = Number(sc.dayMin);
          else {
            const dMin = Math.max(1, Number(sc.delayMin || 1));
            const dMax = Math.max(dMin, Number(sc.delayMax || dMin));
            triggerAt = baseDay + dMin + Math.floor(Math.random() * (dMax - dMin + 1));
          }
        } else {
          const dMin = Math.max(1, Number(sc.delayMin || 2));
          const dMax = Math.max(dMin, Number(sc.delayMax || dMin));
          triggerAt = Number(state.cycle || 1) + dMin + Math.floor(Math.random() * (dMax - dMin + 1));
        }
        if (!ed.scheduled.some((x) => x.eventId === sc.eventId && x.phase === targetPhase)) {
          ed.scheduled.push({ eventId: sc.eventId, phase: targetPhase, triggerAt });
        }
      });
    }
    return [];
  }

  return {
    ensureState, getCatalog, getSeenEventsMap, isFirstTime, markEventSeen,
    stampEventFirstTime, checkConditions, hasScheduledDue, pickEvent, applyChoiceOutcome
  };
})();
