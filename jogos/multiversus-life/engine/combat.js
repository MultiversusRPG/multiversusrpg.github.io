window.MVLife = window.MVLife || {};

window.MVLife.Combat = (() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ARROW_STEP = 0.12;

  const RANK_POWER_MULT = {
    "C": 0.85, "C+": 0.92, "B": 1.00, "B+": 1.08, "A": 1.16, "A+": 1.24,
    "S": 1.34, "S+": 1.44, "SS": 1.56, "SS+": 1.68, "MV": 1.82
  };
  const getSkillRankMult = (sk) => RANK_POWER_MULT[sk?.rank] || 1.0;


  const FLAVOR_TEXTS = {
    fisico: [
      "{A} avança em curta distância e desfere um golpe brutal contra {D}",
      "{A} quebra a distância num piscar de olhos e acerta um impacto direto em {D}",
      "{A} gira o corpo e aplica uma investida física pesada sobre {D}",
      "{A} pressiona {D} com uma sequência corpo a corpo implacável"
    ],
    magico: [
      "{A} canaliza Energia Nexus e dispara uma descarga arcana em {D}",
      "{A} traça um selo no ar e explode uma onda de Poder contra {D}",
      "{A} sobrecarrega seus circuitos e projeta um feixe concentrado em {D}",
      "{A} distorce o espaço ao redor de {D} com um pulso mágico"
    ],
    disparos: [
      "{A} lê a trajetória pelos Sentidos e acerta um disparo cirúrgico em {D}",
      "{A} dispara uma rajada precisa cortando a linha de visão de {D}",
      "{A} encontra uma brecha à distância e crava um projétil em {D}",
      "{A} antecipa o passo de {D} e acerta um tiro limpo em movimento"
    ],
    contra: [
      "{A} lê o movimento de {D}, desvia por centímetros e pune no contra-ataque",
      "{A} apara o ímpeto de {D} e devolve a força num golpe seco",
      "{A} espera o último instante e crava um contra-ataque preciso em {D}"
    ],
    defesa: [
      "{A} fecha a guarda, absorve o choque e devolve um empurrão tático em {D}",
      "{A} ergue uma postura defensiva sólida e força {D} a recuar"
    ]
  };
  const pickFlavor = (key, aName, dName) => {
    const arr = FLAVOR_TEXTS[key] || FLAVOR_TEXTS.fisico;
    return arr[Math.floor(Math.random() * arr.length)].replace(/{A}/g, aName).replace(/{D}/g, dName);
  };
 // Cada seta (▲ ou ▼) vale ±12%, até 3 setas (±36%)

  function formatArrows(n) {
    const c = clamp(Math.round(n || 0), -3, 3);
    if (c > 0) return "▲".repeat(c);
    if (c < 0) return "▼".repeat(Math.abs(c));
    return "—";
  }

  function recordPendingCombatEffect(state, side, effect) {
    const key = side === "player" ? "pendingPlayerEffects" : "pendingEnemyEffects";
    if (!Array.isArray(state[key])) state[key] = [];
    state[key].push({ ...effect, turns: effect.turns || 1 });
  }

  // Triângulo: ataque > contra > defesa > ataque
  function getTriangleMult(actA, actB) {
    if (actA === actB) return 1.0;
    if (
      (actA === "ataque" && actB === "contra") ||
      (actA === "contra" && actB === "defesa") ||
      (actA === "defesa" && actB === "ataque")
    ) return 1.20;
    if (
      (actB === "ataque" && actA === "contra") ||
      (actB === "contra" && actA === "defesa") ||
      (actB === "defesa" && actA === "ataque")
    ) return 0.84;
    return 1.0;
  }

  function getScaleMult(scale, scenario) {
    if (scenario === "1v1") return scale === "anti-unidade" ? 1.15 : (scale === "anti-exercito" ? 0.85 : 1.0);
    if (scenario === "fortaleza") return scale === "anti-fortaleza" ? 1.25 : (scale === "anti-unidade" ? 0.80 : 1.0);
    if (scenario === "exercito") return scale === "anti-exercito" ? 1.15 : (scale === "anti-unidade" ? 0.85 : 1.0);
    return 1.0;
  }

  function rollLuck() {
    const d20 = Math.floor(Math.random() * 20) + 1;
    let mult = 1.0, label = "Fluxo Normal";
    if (d20 <= 3) { mult = 0.85 + (d20 - 1) * 0.02; label = "Azar"; }
    else if (d20 <= 16) { mult = 0.90 + ((d20 - 4) / 12) * 0.17; label = "Normal"; }
    else if (d20 <= 19) { mult = 1.08 + (d20 - 17) * 0.02; label = "Sorte"; }
    else { mult = 1.15; label = "Crítico!"; }
    return { d20, mult: Number(mult.toFixed(2)), label };
  }

  function drawPassives(fighter, focusTag) {
    const pool = fighter.passives || [];
    if (!pool.length) return [];
    const weighted = pool.map((p) => ({ p, w: p.tag === focusTag ? 3 : 1 }));
    const picked = [];
    for (let k = 0; k < Math.min(2, weighted.length); k++) {
      const total = weighted.reduce((a, x) => a + x.w, 0);
      let r = Math.random() * total;
      let idx = 0;
      for (let i = 0; i < weighted.length; i++) {
        r -= weighted[i].w;
        if (r <= 0) { idx = i; break; }
      }
      picked.push(weighted[idx].p);
      weighted.splice(idx, 1);
    }
    return picked;
  }

  function tickDurations(fighter, target, log) {
    const keep = [];
    for (const b of fighter.buffs || []) {
      if (b.effectType === "buff_def") {
        const heal = Math.round(fighter.hpMax * 0.04);
        fighter.hp = Math.min(fighter.hpMax, fighter.hp + heal);
        log.push(`✨ [${fighter.name}] ${b.name} regenera +4% HP (${b.turns}t).`);
      } else if (b.effectType === "dot") {
        const dmg = Math.round(target.hpMax * (b.value / 100));
        target.hp = Math.max(0, target.hp - dmg);
        log.push(`🔥 [${target.name}] sofre ${b.value}% HP de ${b.name} (${b.turns}t).`);
      }
      b.turns -= 1;
      if (b.turns > 0) keep.push(b);
    }
    fighter.buffs = keep;
  }

  // Calcula o dano de um golpe SEM aplicar imediatamente (para permitir troca simultânea justa)
  function computeStrike({ attacker, defender, action, attackMode, oppAction, activeSkill, reactionMode, scenario, useWeakpoint, spMode, arrowMod, pgMult = 1, defMult = 1 }) {
    const notes = [];
    const SE = window.MVLife?.SystemEffects;
    const nexusCost = activeSkill
      ? (SE?.getSkillRealCost ? SE.getSkillRealCost(attacker, activeSkill) : Number(activeSkill.cost ?? activeSkill.nexusCost ?? 14))
      : 3;
    let exhausted = false;

    if (Number(attacker.nexus || 0) < nexusCost) {
      attacker.nexus = 0;
      exhausted = true;
      attacker.hp = Math.max(1, attacker.hp - Math.round(attacker.hpMax * 0.03));
      notes.push("Exaustão (0 NX)");
    } else {
      attacker.nexus = Math.max(0, Number(attacker.nexus || 0) - nexusCost);
      if (activeSkill && SE?.markSkillUsed) SE.markSkillUsed(attacker, activeSkill, attacker._combatTurn || 1);
    }

    if (activeSkill && activeSkill.kind === "duration") {
      attacker.buffs.push({
        name: activeSkill.name,
        effectType: activeSkill.effectType,
        value: activeSkill.value,
        turns: activeSkill.duration
      });
      // Impacto imediato para não perder o turno inteiro de tempo
      let instantDmg = 0;
      if (activeSkill.effectType === "dot") {
        instantDmg = Math.round(defender.hpMax * 0.16);
      } else if (activeSkill.effectType === "buff_def") {
        attacker.hp = Math.min(attacker.hpMax, attacker.hp + Math.round(attacker.hpMax * 0.08));
        instantDmg = Math.round(defender.hpMax * 0.06);
      }
      return {
        dmgReal: instantDmg, dmgPct: Number(((instantDmg / defender.hpMax) * 100).toFixed(1)), exhausted, pg: 0,
        summary: `🌀 ${attacker.name} ativou ${activeSkill.name} (-${nexusCost} NX) e já pressionou (-${Math.round((instantDmg/defender.hpMax)*100)}% HP)!`
      };
    }

    // Atributo principal balanceado por classe/ação (Corpo não domina mais tudo sozinho)
    const clsId = attacker.cls?.id || "";
    let attrKey = activeSkill ? activeSkill.attr : (action === "contra" ? "coordenacao" : "corpo");
    if (!activeSkill && action === "ataque") {
      if (attackMode === "magico") attrKey = "poder";
      else if (attackMode === "disparos") attrKey = "sentidos";
      else if (attackMode === "fisico") attrKey = "corpo";
      else attrKey = attacker.cls?.focus || "corpo";
    }
    const reactKey = oppAction === "defesa" ? "corpo" : "coordenacao";

    // Selo de Comando "Vencer": +3 em todos os atributos no ataque + 1 seta em habilidades ativas
    const spBoost = spMode === "vencer" ? 3 : 0;
    let totalArrows = (arrowMod || 0) + (spMode === "vencer" && activeSkill ? 1 : 0);
    if (spMode === "vencer") notes.push("⚡ Selo Vencer (+3 Atrib" + (activeSkill ? " +▲ Ativa" : "") + ")");

    if (window.MVLife?.CombatCore?.hydrateFighter) {
      window.MVLife.CombatCore.hydrateFighter(attacker, "Atacante");
      window.MVLife.CombatCore.hydrateFighter(defender, "Defensor");
    }
    const aAttrs = attacker?.attrs || {};
    const dAttrs = defender?.attrs || {};
    const atribAtac = (aAttrs[attrKey] || 10) + spBoost;
    const atribReat = Math.max(dAttrs[reactKey] || 8, dAttrs.mente || 8, dAttrs.coordenacao || 8);

    // 7 Habilidades Fixas de Classe (agora ativas de verdade!)
    let classMult = 1.0;
    let defClassBonus = 0;
    if (clsId === "berserker") { classMult *= (action === "ataque" ? 1.19 : 1.11); if (action === "ataque") notes.push("Fúria +19%"); }
    if (clsId === "cacador") { classMult *= ((!activeSkill || activeSkill.scale === "anti-unidade") ? 1.14 : 1.08); }
    if (clsId === "arcanista") { classMult *= (activeSkill ? 1.29 : 1.17); if (activeSkill) notes.push("Sobrecarga +29%"); }
    if (clsId === "sombra") { classMult *= (action === "contra" ? 1.17 : 1.09); if (action === "contra") notes.push("Passo Fantasma +17%"); }
    if (clsId === "estrategista") { classMult *= 1.25; notes.push("Tática +25%"); }
    if (clsId === "diplomata") { classMult *= 1.29; notes.push("Pressão +29%"); }
    if (clsId === "vanguarda") { classMult *= 1.21; notes.push("Muralha +21%"); }
    if (attacker.origin?.mods?.pgPct) { classMult *= (1 + attacker.origin.mods.pgPct); }

    if (defender.cls?.id === "vanguarda" && oppAction === "defesa") defClassBonus += 14;
    if (defender.cls?.id === "berserker" && oppAction === "defesa") defClassBonus -= 8;

    const focusTag = activeSkill ? "magica" : (action === "contra" ? "evasiva" : "fisica");
    const drawn = drawPassives(attacker, focusTag);
    const passivePg = drawn.reduce((a, p) => a + Math.round((p.pgBonus || 0) * getSkillRankMult(p)), 0);
    const luck = rollLuck();

    const featMult = atribAtac >= atribReat + 2 ? 1.12 : 1.0;
    const rancorMult = attacker.affinity < 0 ? (1 + Math.abs(attacker.affinity) * 0.05) : 1.0;
    const triMult = activeSkill ? 1.06 : getTriangleMult(action, oppAction);
    const infoMult = 1 + (attacker.infoKnown / 100) * 0.12;

    const wpReq = clsId === "estrategista" ? 55 : 70;
    const wpActive = Boolean(useWeakpoint && (attacker.infoKnown >= wpReq || spMode === "vencer"));
    const activeFx = (activeSkill && !exhausted && SE?.resolveActiveSkillEffects)
      ? SE.resolveActiveSkillEffects(attacker, defender, activeSkill, null, { oppAction, reactionMode })
      : { notes: [], extraPen: 0, extraMult: 1 };
    if (activeFx.notes?.length) notes.push(...activeFx.notes);
    const _hookCtx = { attacker, defender, action, attackMode, oppAction, activeSkill, pgMult, defMult, extraPen: 0, notes };
    if (window.MVLife?.CombatCore?.runHooks) window.MVLife.CombatCore.runHooks("onBeforeStrike", _hookCtx);
    pgMult = _hookCtx.pgMult || pgMult;
    defMult = _hookCtx.defMult || defMult;
    let pen = (activeSkill?.penetration || 0) + (activeFx.extraPen || 0) + (_hookCtx.extraPen || 0);
    if (wpActive) { pen += 0.35; notes.push("🎯 Ponto Fraco"); }

    if (attacker?.matterForgedTurn != null) { totalArrows += 1; notes.push("🪨 Forja da Matéria (+25% • +1▲)"); }
    const clampedArrows = clamp(totalArrows, -3, 3);
    const arrowMult = 1 + clampedArrows * ARROW_STEP;
    if (clampedArrows !== 0) notes.push(`Buff ${formatArrows(clampedArrows)}`);

    const activeScaled = activeSkill ? Math.round((activeSkill.bonusPg || 0) * getSkillRankMult(activeSkill)) : 0;
    const itemPgBonus = (attacker.items || []).reduce((a, it) => a + (Number(it.pgBonus ?? it.pg) || 0), 0);
    const seAtkMods = window.MVLife?.SystemEffects?.getCombatModifiers
      ? window.MVLife.SystemEffects.getCombatModifiers(attacker, defender)
      : (window.MVLife?.Endgame?.getKarsusCombatMods ? window.MVLife.Endgame.getKarsusCombatMods(attacker) : { pgMult: 1, defFlat: 0, arrowBonus: 0 });
    const _matterMult = (attacker?.matterForgedTurn != null) ? 1.25 : 1.0;
    const karsusAtkMult = (seAtkMods.pgMult || 1) * _matterMult;
    const base = 20 + (atribAtac * 2.8) + activeScaled + passivePg + itemPgBonus;
    const fatorAtrib = clamp(1 + (atribAtac - atribReat) / 20, 0.65, 1.60);
    const rankMult = 1 + (attacker?.rank?.bonusPct || 0) * 0.32;
    const multSituacao = featMult * rancorMult * rankMult * classMult * arrowMult * (exhausted ? 0.80 : 1.0);
    const pg = base * fatorAtrib * triMult * multSituacao * luck.mult * (karsusAtkMult || 1) * (activeFx.extraMult || 1) * pgMult;

    const scale = activeSkill ? activeSkill.scale : "anti-unidade";
    const danoBruto = pg * getScaleMult(scale, scenario) * infoMult;

    const seDefMods = window.MVLife?.SystemEffects?.getCombatModifiers
      ? window.MVLife.SystemEffects.getCombatModifiers(defender, attacker)
      : (window.MVLife?.Endgame?.getKarsusCombatMods ? window.MVLife.Endgame.getKarsusCombatMods(defender) : { defFlat: 0 });
    const itemDefBonus = (defender.items || []).reduce((a, it) => a + (Number(it.defBonus ?? it.def) || 0), 0)
      + (seDefMods.defFlat || 0);
    const defBuff = itemDefBonus + (defender.buffs || []).filter((b) => b.effectType === "buff_def").reduce((a, b) => a + b.value, 0);
    const defPostura = (oppAction === "defesa" ? 16 : 6) + (reactionMode === "recuar" ? 22 : 0) + defClassBonus;
    const defAtrib = (Math.max(defender.attrs.corpo, defender.attrs.coordenacao, defender.attrs.mente) * 0.45 + defender.attrs.poder * 0.25);
    const reducaoReal = Math.max(0, (defPostura + defAtrib * 0.5 + defBuff) * clamp(1 - pen, 0.30, 1.0) * defMult);

    const danoMinPct = (oppAction === "defesa" || reactionMode === "recuar") ? 0.03 : 0.05;
    const danoMin = Math.round(defender.hpMax * danoMinPct);
    const danoRealRaw = Math.max(danoMin, danoBruto - reducaoReal);
    const danoReal = Math.round(Math.min(defender.hpMax * 0.44, danoRealRaw));
    const dmgPct = Number(((danoReal / defender.hpMax) * 100).toFixed(1));

    return {
      dmgReal: danoReal, dmgPct, exhausted, pg: Math.round(pg), d20: luck.d20,
      summary:
        `⚔️ ${activeSkill ? `${attacker.name} libera [${activeSkill.name}${activeSkill.rank ? " (Rank " + activeSkill.rank + ")" : ""}] contra ${defender.name}` : pickFlavor(action === "ataque" ? (attackMode || "fisico") : action, attacker.name, defender.name)} → ` +
        `-${dmgPct}% HP (${danoReal}) | PG ${Math.round(pg)} • d20:${luck.d20}` +
        (notes.length ? ` • [${notes.join(" | ")}]` : "")
    };
  }

  function resolveTurn(state, playerChoice, aiChoiceOverride = null) {
    if (window.MVLife?.CombatCore?.hydrateCombatState) window.MVLife.CombatCore.hydrateCombatState(state);
    if (playerChoice?.freeAction) {
      const bonus = executeFreeAction(state, playerChoice.freeAction, playerChoice.masteryLevel || 1, { chargeMana: false });
      return {
        log: bonus.ok ? [] : [bonus.msg],
        aiChoice: null,
        bonusOnly: true
      };
    }
    /* BASIC_ATK_3NX_FIXED */
    const _wnSnap = { pHp: state.player?.hp || 0, pNx: state.player?.nexus || 0, eHp: state.enemy?.hp || 0, eNx: state.enemy?.nexus || 0 };
    const _pBefore = { hp: state.player?.hp || 0, nx: state.player?.nexus || 0 };
    const _eBefore = { hp: state.enemy?.hp || 0, nx: state.enemy?.nexus || 0 };
    if (["atk_corpo", "atk_poder", "atk_sentidos"].includes(playerChoice)) {
      state.player.nexus = Math.max(0, (state.player.nexus || 0) - 3);
    }
    
    const p = state.player;
    const e = state.enemy;
    const log = [];
    const snap = { pHp: p.hp, pNx: p.nexus, eHp: e.hp, eNx: e.nexus };
    state.turn += 1;

    // Iniciativa nas 2 primeiras rodadas (Coordenação + Sentidos + bônus de quem decidiu atacar)
    if (state.turn === 1 && !state.initChecked) {
      state.initChecked = true;
      const pInit = p.attrs.coordenacao + p.attrs.sentidos + (state.initiator === "player" ? 4 : 0);
      const eInit = e.attrs.coordenacao + e.attrs.sentidos + (state.initiator === "enemy" ? 4 : 0);
      state.initWinner = pInit >= eInit ? "player" : "enemy";
      log.push(`⚡ Iniciativa (${pInit} vs ${eInit}): ${state.initWinner === "player" ? p.name : e.name} recebe ▲ nas 2 primeiras rodadas!`);
    }

    let pArrow = ((state.turn <= 2 && state.initWinner === "player") ? 1 : 0) + (state.pendingPlayerArrow || 0);
    if (window.MVLife?.CombatCore?.runEnemyBonusAction) window.MVLife.CombatCore.runEnemyBonusAction(state, typeof log !== "undefined" ? log : null);
    let eArrow = ((state.turn <= 2 && state.initWinner === "enemy") ? 1 : 0) + (state.pendingEnemyArrow || 0);
    const pPgMult = Number(state.pendingPlayerPgMult || 1);
    const eDefMult = Number(state.pendingEnemyDefMult || 1);
    if (!playerChoice.spMode && state.pendingSpMode) playerChoice.spMode = state.pendingSpMode;
    state.pendingPlayerArrow = 0;
    state.pendingEnemyArrow = 0;
    state.pendingPlayerEffects = [];
    state.pendingEnemyEffects = [];
    state.pendingPlayerPgMult = 1;
    state.pendingEnemyDefMult = 1;
    state.pendingEnemyActiveReaction = null;
    state.pendingSpMode = "";
    state.usedFreeThisTurn = false;
    if (state.player) state.player.matterForgedTurn = null;
    if (window.MVLife?.CombatCore?.tickCooldowns) window.MVLife.CombatCore.tickCooldowns(state);
    state.nextAiIntent = null;

    // Selos de Comando (4 modos oficiais)
    const spMode = playerChoice.spMode || "";
    if (spMode && p.systemPoints > 0) {
      if (spMode === "recuar") {
        p.systemPoints -= 1;
        state.ended = true;
        state.winner = "fuga";
        log.push(`💨 [Selo: Recuar] ${p.name} gastou 1 Selo de Comando e fugiu instantaneamente!`);
        return { log, aiChoice: null };
      } else if (spMode === "cura_hp") {
        p.systemPoints -= 1;
        const h = Math.round(p.hpMax * 0.40);
        p.hp = Math.min(p.hpMax, p.hp + h);
        log.push(`💚 [Selo: Curar HP] ${p.name} recuperou +40% HP (+${h} real).`);
      } else if (spMode === "cura_nx") {
        p.systemPoints -= 1;
        const nx = Math.round(p.nexusMax * 0.40);
        p.nexus = Math.min(p.nexusMax, p.nexus + nx);
        log.push(`🔷 [Selo: Curar Energia Nexus] ${p.name} recuperou +40% Energia Nexus (+${nx} real).`);
      } else if (spMode === "vencer") {
        p.systemPoints -= 1;
      }
    }


    // Golpe Vital (Assassino / Sombra): exige 1 Selo, 50% de chance de acertar direto na Saúde (alto risco de Hit-Kill)
    if (playerChoice.action === "vital") {
      if (p.systemPoints <= 0) {
        log.push(`⚠ ${p.name} precisa de pelo menos 1 Selo de Comando para tentar um Golpe Vital!`);
        return { log, aiChoice: null };
      }
      p.systemPoints -= 1;
      const isAssassin = p.cls?.id === "sombra";
      const chance = isAssassin ? 0.50 : 0.35;
      const hit = Math.random() < chance;
      if (hit) {
        const lethal = Math.random() < (isAssassin ? 0.65 : 0.40);
        const saudeDmg = lethal ? 100 : 55;
        e.saude = Math.max(0, (e.saude ?? 100) - saudeDmg);
        if (e.saude <= 0) {
          e.hp = 0;
          state.ended = true;
          state.winner = "player";
          log.push(`🗡️ [GOLPE VITAL • HIT-KILL!] ${p.name} gastou 1 Selo, atravessou a guarda de ${e.name} e atingiu um ponto vital letal! (Saúde do alvo → 0%)`);
          return { log, aiChoice: null };
        } else {
          log.push(`🗡️ [GOLPE VITAL] ${p.name} acertou um ponto vital em ${e.name}! (-${saudeDmg} Saúde direta → Saúde do alvo: ${e.saude}%)`);
        }
      } else {
        log.push(`💨 [GOLPE VITAL FALHOU] ${p.name} gastou 1 Selo, mas ${e.name} pressentiu a lâmina no último instante!`);
      }
      playerChoice.action = "defesa";
    }

    const aiChoice = aiChoiceOverride || state._lockedAiIntent || pickAiAction(e, p);
    state._lockedAiIntent = null;
    if (aiChoice?.freeAction) {
      const aName = e.archetype?.name || "Rival";
      if (aiChoice.freeAction === "debuff_player") {
        pArrow -= 1;
        log.push(`🪄 [${aName}] ${e.name} usou Quebra de Guarda (▼ em você nesta rodada)!`);
      } else if (aiChoice.freeAction === "buff_self") {
        eArrow += 1;
        log.push(`🪄 [${aName}] ${e.name} ativou Foco Tático (▲ para o rival nesta rodada)!`);
      }
    }
    if (aiChoice?.action === "fuga" && !state.isFeastFight) {
      if (Math.random() < 0.55) {
        state.ended = true;
        state.winner = "fuga";
        log.push(`💨 [${e.archetype?.name || "Rival"}] ${e.name} recuou taticamente e escapou do confronto!`);
        return { log, aiChoice };
      } else {
        log.push(`⚠️ ${e.name} tentou fugir, mas você bloqueou a saída!`);
        aiChoice.action = "defesa";
      }
    }
    if (aiChoice?.spMode && e.systemPoints > 0) {
      if (aiChoice.spMode === "cura_hp") {
        e.systemPoints -= 1;
        e.hp = Math.min(e.hpMax, e.hp + Math.round(e.hpMax * 0.40));
        log.push(`💚 [Selo Rival] ${e.name} gastou 1 Selo e recuperou +40% HP!`);
      } else if (aiChoice.spMode === "cura_nx") {
        e.systemPoints -= 1;
        e.nexus = Math.min(e.nexusMax, e.nexus + Math.round(e.nexusMax * 0.40));
        log.push(`🔷 [Selo Rival] ${e.name} gastou 1 Selo e recuperou +40% Nexus!`);
      } else if (aiChoice.spMode === "vencer") {
        e.systemPoints -= 1;
        log.push(`⚡ [Selo Rival] ${e.name} ativou VENCER (+3 Atributos)!`);
      }
    }

    // Fuga normal (sem Selos): se esquivar foge cedendo +15% Exposição; se falhar sofre golpe de oportunidade
    if (playerChoice.action === "fuga") {
      const pScore = p.attrs.coordenacao + p.attrs.sentidos + (p.cls.id === "sombra" || p.cls.id === "cacador" ? 4 : 0) + Math.random() * 12;
      const eScore = e.attrs.sentidos + e.attrs.coordenacao + Math.random() * 10;
      if (pScore >= eScore) {
        state.ended = true;
        state.winner = "fuga";
        state.exposure = clamp((state.exposure || 0) + 15, 0, 100);
        e.affinity = clamp(e.affinity - 1, -5, 5);
        log.push(`💨 ${p.name} esquivou e escapou sem gastar Selo! (Cedeu +15% Exposição ao rival).`);
        return { log, aiChoice };
      } else {
        const oppDmg = Math.round(p.hpMax * 0.12);
        p.hp = Math.max(0, p.hp - oppDmg);
        log.push(`⚠️ ${p.name} não conseguiu esquivar na fuga e sofreu golpe de oportunidade (-12% HP / -${oppDmg})!`);
        if (p.hp <= 0) {
          state.ended = true; state.winner = "enemy";
          log.push(`💀 ${p.name} caiu durante a tentativa de fuga!`);
          return { log, aiChoice };
        }
        playerChoice.action = "defesa";
      }
    }

    // Conversar (Charme -> Afinidade)
    if (playerChoice.action === "conversar") {
      const bonus = p.cls.id === "diplomata" ? 4 : 0;
      const roll = p.attrs.charme + bonus + Math.random() * 10;
      const diff = 14 + Math.max(0, -e.affinity * 3) - (e.archetype?.talkMod || 0);
      if (roll >= diff) {
        e.affinity = clamp(e.affinity + 1, -5, 5);
        log.push(`💬 ${p.name} acalmou os ânimos! Afinidade com ${e.name}: ${e.affinity > 0 ? "+" : ""}${e.affinity}/4.`);
        if (e.affinity >= 4) {
          state.ended = true;
          state.winner = "alianca";
          log.push(`🤝 Aliança definitiva fechada com ${e.name}!`);
        }
        return { log, aiChoice };
      } else {
        log.push(`💢 ${e.name} ignorou a conversa e atacou!`);
        playerChoice.action = "defesa";
      }
    }

    // TROCA SIMULTÂNEA: calcula ambos os golpes antes de aplicar HP (corrige vantagem injusta de quem bate 1º)
    const pReact = playerChoice.reactionMode || "frente";
    const r1 = pReact === "recuar"
      ? { dmgReal: 0, summary: `🛡️ ${p.name} recuou para reduzir o dano da habilidade inimiga!` }
      : computeStrike({
          attacker: p, defender: e,
          action: playerChoice.action, attackMode: playerChoice.attackMode, oppAction: aiChoice.action,
          activeSkill: playerChoice.activeSkill || null,
          reactionMode: "frente", scenario: state.scenario,
          useWeakpoint: playerChoice.useWeakpoint,
          spMode: spMode === "vencer" ? "vencer" : "",
          arrowMod: pArrow,
          pgMult: pPgMult,
          defMult: eDefMult
        });

    const r2 = computeStrike({
      attacker: e, defender: p,
      action: aiChoice.action, oppAction: playerChoice.action,
      activeSkill: aiChoice.activeSkill || null,
      reactionMode: pReact, scenario: state.scenario,
      useWeakpoint: aiChoice.useWeakpoint || false,
      spMode: aiChoice.spMode || "",
      arrowMod: eArrow,
      defMult: 1
    });

    state.lastEnemyActionId = aiChoice;
    const _cc = window.MVLife?.CombatCore;
    const d1 = _cc?.absorbWithBarrier ? _cc.absorbWithBarrier(e, r1.dmgReal, log) : r1.dmgReal;
    const d2 = _cc?.absorbWithBarrier ? _cc.absorbWithBarrier(p, r2.dmgReal, log) : r2.dmgReal;
    e.hp = Math.max(0, e.hp - d1);
    p.hp = Math.max(0, p.hp - d2);
    log.push(r1.summary, r2.summary);
    if (_cc?.runHooks) {
      _cc.runHooks("onAfterStrike", { attacker: p, defender: e, dmgReal: d1, activeSkill: playerChoice.activeSkill, logs: log });
      _cc.runHooks("onAfterStrike", { attacker: e, defender: p, dmgReal: d2, activeSkill: aiChoice.activeSkill, logs: log });
    }
    if (p.hp > 0 && e.hp > 0) {
      tickDurations(p, e, log);
      tickDurations(e, p, log);
      if (_cc?.tickStatuses) {
        _cc.tickStatuses(p, log);
        _cc.tickStatuses(e, log);
      }
      if (_cc?.runHooks) _cc.runHooks("onTurnEnd", { state, player: p, enemy: e, logs: log });
    }

    p.infoKnown = clamp(p.infoKnown + 8, 0, 100);
    e.infoKnown = p.infoKnown;
    const expGain = playerChoice.activeSkill ? 14 : 6;
    state.exposure = clamp((state.exposure || 0) + expGain, 0, 100);
    state.lastDeltas = {
      pHp: Math.round(((p.hp - snap.pHp) / p.hpMax) * 100),
      pNx: p.nexus - snap.pNx,
      eHp: Math.round(((e.hp - snap.eHp) / e.hpMax) * 100),
      eNx: e.nexus - snap.eNx
    };

    if (e.hp <= 0 || p.hp <= 0) {
      state.ended = true;
      state.winner = e.hp <= 0 && p.hp > 0 ? "player" : (p.hp <= 0 && e.hp > 0 ? "enemy" : "empate");
      log.push(`🏁 FIM DO CONFRONTO (Turno ${state.turn}): Vencedor = ${state.winner === "player" ? p.name : state.winner === "enemy" ? e.name : "Empate"}.`);
    }

    
    // Recuo Tático do Inimigo (<32% HP, diferente de Rendição!) + Pop-up Colorido da Rodada
    if (!state.ended && (state.turn || 0) >= 2 && !state.enemy?.isSystemDestroyer) {
      const eRatio = (state.enemy?.hp || 0) / Math.max(1, state.enemy?.hpMax || 100);
      const clsE = String(state.enemy?.classId || state.enemy?.cls?.id || "").toLowerCase();
      if (eRatio > 0 && eRatio <= 0.32 && clsE !== "berserker" && Math.random() < 0.34) {
        state.ended = true;
        state.winner = "enemy_retreat";
        (state.history = state.history || []).unshift("🏃 [RECUO TÁTICO] Ferido (" + Math.round(eRatio * 100) + "% HP), " + (state.enemy?.name || "o rival") + " recuou do confronto para sobreviver!");
      }
    }
    const pDmgTaken = Math.max(0, _pBefore.hp - (state.player?.hp || 0));
    const pHealed   = Math.max(0, (state.player?.hp || 0) - _pBefore.hp);
    const pNxSpent  = Math.max(0, _pBefore.nx - (state.player?.nexus || 0));
    const eDmgTaken = Math.max(0, _eBefore.hp - (state.enemy?.hp || 0));
    const eHealed   = Math.max(0, (state.enemy?.hp || 0) - _eBefore.hp);
    if (window.MVLife?.WarNarrative?.enrichTurnResult) window.MVLife.WarNarrative.enrichTurnResult(state, playerChoice, _wnSnap);
    state.lastRoundPopup = {
      round: state.turn || 1,
      pDmgTaken, pHealed, pNxSpent, eDmgTaken, eHealed,
      headline: state.winner === "enemy_retreat" ? "🏃 O Rival Recuou Taticamente!" : (state.ended ? (state.winner === "player" ? "🏆 Vitória no Confronto!" : "💀 Queda em Combate!") : ("⚔️ Resultado da Rodada " + (state.turn || 1))),
      lines: (state.history || []).slice(0, 3)
    };

    return { log, aiChoice };
  }

  function pickAiAction(ai, opp, preferredSkillId = '') {
    if (ai?.archetype && window.MVLife?.AI?.decideAiCombatTurn) {
      return window.MVLife.AI.decideAiCombatTurn(ai, opp, preferredSkillId);
    }
    const r = Math.random();
    if (ai.nexus >= 10 && r < 0.34 && ai.actives?.length) {
      let skill = (preferredSkillId && ai.actives.find((x) => x.id === preferredSkillId)) || ai.actives[Math.floor(Math.random() * ai.actives.length)];
      if (skill.kind === "duration" && (ai.buffs || []).some((b) => b.name === skill.name)) {
        const inst = ai.actives.filter((x) => x.kind !== "duration");
        if (inst.length) skill = inst[Math.floor(Math.random() * inst.length)];
        else return { action: "ataque", activeSkill: null };
      }
      return { action: "ataque", activeSkill: skill };
    }
    const opts = ["ataque", "defesa", "contra"];
    return { action: opts[Math.floor(Math.random() * opts.length)], activeSkill: null };
  }

  function runBatchSimulation(cfgA, cfgB, scenario, count, rules, skillIdA = '', skillIdB = '') {
    let winsA = 0, winsB = 0, draws = 0;
    let totalTurns = 0, maxDmgPct = 0, sumDmgA = 0, hitsA = 0, exhaustions = 0;

    for (let i = 0; i < count; i++) {
      const a = window.MVLife.Stats.buildFighter(cfgA, rules);
      const b = window.MVLife.Stats.buildFighter(cfgB, rules);
      const st = { player: a, enemy: b, scenario, turn: 0, ended: false, winner: null, initiator: i % 2 === 0 ? "player" : "enemy" };

      while (!st.ended && st.turn < 30) {
        const chA = pickAiAction(a, b, skillIdA);
        const chB = pickAiAction(b, a, skillIdB);
        const prevB = b.hp;
        resolveTurn(st, {
          action: chA.action, activeSkill: chA.activeSkill,
          useWeakpoint: a.infoKnown >= 70 && Math.random() < 0.4,
          spMode: (a.hp < a.hpMax * 0.4 && a.systemPoints > 0) ? "cura_hp" : ""
        }, {
          ...chB,
          useWeakpoint: b.infoKnown >= 70 && Math.random() < 0.4,
          spMode: (b.hp < b.hpMax * 0.4 && b.systemPoints > 0) ? "cura_hp" : ""
        });
        const pct = ((prevB - b.hp) / b.hpMax) * 100;
        if (pct > 0) { sumDmgA += pct; hitsA += 1; if (pct > maxDmgPct) maxDmgPct = pct; }
        if (a.nexus === 0) exhaustions += 1;
      }

      totalTurns += st.turn;
      if (st.winner === "player") winsA += 1;
      else if (st.winner === "enemy") winsB += 1;
      else draws += 1;
    }

    const avgTurns = (totalTurns / count).toFixed(1);
    const avgHitA = hitsA ? (sumDmgA / hitsA).toFixed(1) : "0.0";
    const sampleA = window.MVLife.Stats.buildFighter(cfgA, rules);
    const sampleB = window.MVLife.Stats.buildFighter(cfgB, rules);

    const reportText = [
      `=== RELATÓRIO DE BALANCEAMENTO — MULTIVERSUS LIFE (FASE 2) ===`,
      `Simulações: ${count} lutas | Cenário: ${scenario} | Troca Simultânea + Skills Ativas`,
      `Lutador A: ${sampleA.name} (${sampleA.origin.name}/${sampleA.cls.name}/Pot ${sampleA.potential.code}) — HP ${sampleA.hpMax} | NX ${sampleA.nexusMax}`,
      `Lutador B: ${sampleB.name} (${sampleB.origin.name}/${sampleB.cls.name}/Pot ${sampleB.potential.code}) — HP ${sampleB.hpMax} | NX ${sampleB.nexusMax}`,
      `Vitórias A: ${winsA} (${((winsA / count) * 100).toFixed(1)}%) | Vitórias B: ${winsB} (${((winsB / count) * 100).toFixed(1)}%) | Empates: ${draws}`,
      `Média de turnos: ${avgTurns}t | Hit Médio A: ${avgHitA}% | Máx Hit: ${maxDmgPct.toFixed(1)}% (Teto 44%)`
    ].join("\n");

    return { winsA, winsB, draws, avgTurns, avgHitA, maxDmgPct: maxDmgPct.toFixed(1), exhaustions, reportText };
  }

  async function runFullDiagnosticSuite(rules, onProgress) {
    const yieldUI = () => new Promise((r) => setTimeout(r, 15));
    const lvl = { C: 25, B: 55, A: 95, S: 135, SS: 170, MV: 210 };
    const mk = (name, pot, cls, ori = "humano") => ({
      name, originId: ori, classId: cls, potential: pot, locationId: "cidade_progresso",
      stats: { arcanismo: lvl[pot], atletismo: lvl[pot], experiencia: lvl[pot], vontade: lvl[pot], amizade: lvl[pot], saude: 75, unidades: 50 },
      systemPoints: 2, infoKnown: 55
    });

    const lines = ["=== RELATÓRIO DE TESTES GERAIS — MULTIVERSUS LIFE (FASE 2: SIMULTÂNEO + SKILLS) ==="];
    const clsStats = {};
    rules.classes.forEach((c) => { clsStats[c.id] = { name: c.name, w: 0, l: 0, turns: 0, fights: 0, mirrorW: 0, mirrorF: 0 }; });
    const totalPairs = rules.classes.length * rules.classes.length;
    let done = 0;

    for (const cA of rules.classes) {
      for (const cB of rules.classes) {
        const res = runBatchSimulation(mk(cA.name, "A", cA.id), mk(cB.name, "A", cB.id), "1v1", 30, rules);
        if (cA.id === cB.id) { clsStats[cA.id].mirrorW += res.winsA; clsStats[cA.id].mirrorF += 30; }
        else { clsStats[cA.id].w += res.winsA; clsStats[cA.id].l += res.winsB; clsStats[cA.id].turns += Number(res.avgTurns) * 30; clsStats[cA.id].fights += 30; }
        done++;
        if (done % 5 === 0) { onProgress?.(Math.round((done / (totalPairs + 12)) * 100), `Torneio de Classes (${done}/${totalPairs})...`); await yieldUI(); }
      }
    }

    lines.push("\n[1. TORNEIO DE CLASSES 7x7 — Potencial A | 1v1]");
    const ranked = Object.values(clsStats).sort((a, b) => (b.w / b.fights) - (a.w / a.fights));
    ranked.forEach((st) => {
      const wr = ((st.w / st.fights) * 100).toFixed(1);
      const flag = Number(wr) >= 62 ? " ⚠ OVER" : (Number(wr) <= 38 ? " ⚠ FRACA" : " ✔ OK");
      lines.push(`• ${st.name.padEnd(13)} | WR: ${wr.padStart(5)}% | Méd: ${(st.turns / st.fights).toFixed(1)}t | Espelho: ${Math.round((st.mirrorW / st.mirrorF) * 100)}%${flag}`);
    });

    onProgress?.(72, "Testando Origens 4x4...");
    await yieldUI();
    lines.push("\n[2. TORNEIO DE ORIGENS 4x4 — Vanguarda / Potencial A]");
    const oriStats = {};
    rules.origins.forEach((o) => { oriStats[o.id] = { name: o.name, w: 0, f: 0 }; });
    for (const oA of rules.origins) {
      for (const oB of rules.origins) {
        if (oA.id === oB.id) continue;
        const r = runBatchSimulation(mk(oA.name, "A", "vanguarda", oA.id), mk(oB.name, "A", "vanguarda", oB.id), "1v1", 40, rules);
        oriStats[oA.id].w += r.winsA; oriStats[oA.id].f += 40;
      }
    }
    Object.values(oriStats).sort((a, b) => (b.w / b.f) - (a.w / a.f)).forEach((o) => {
      const wr = ((o.w / o.f) * 100).toFixed(1);
      const flag = Number(wr) >= 60 ? " ⚠ OVER" : (Number(wr) <= 40 ? " ⚠ FRACA" : " ✔ OK");
      lines.push(`• ${o.name.padEnd(11)} | WR: ${wr.padStart(5)}% (${o.w}/${o.f})${flag}`);
    });

    onProgress?.(82, "Testando Escada de Potenciais...");
    await yieldUI();
    lines.push("\n[3. ESCADA DE POTENCIAIS — Menor (A) vs Maior (B) | 60 lutas]");
    for (const [p1, p2] of [["C", "B"], ["B", "A"], ["A", "S"], ["S", "SS"], ["SS", "MV"], ["B", "S"]]) {
      const r = runBatchSimulation(mk(p1, p1, "vanguarda"), mk(p2, p2, "vanguarda"), "1v1", 60, rules);
      lines.push(`• ${p1.padEnd(2)} vs ${p2.padEnd(2)} | Menor: ${((r.winsA / 60) * 100).toFixed(1)}% | Maior: ${((r.winsB / 60) * 100).toFixed(1)}% | Méd: ${r.avgTurns}t | HitMéd: ${r.avgHitA}% | Máx: ${r.maxDmgPct}%`);
    }

    onProgress?.(92, "Testando Habilidades Ativas & Cenários...");
    await yieldUI();
    lines.push("\n[4. HABILIDADES ATIVAS — Arcanista (Ativa) vs Vanguarda (Aleatória) | 50 lutas]");
    for (const sk of rules.actives) {
      const r = runBatchSimulation(mk(sk.name, "A", "arcanista"), mk("Vanguarda", "A", "vanguarda"), "1v1", 50, rules, sk.id, "");
      lines.push(`• ${sk.name.padEnd(22)} (${sk.scale.padEnd(14)}) | WR: ${((r.winsA / 50) * 100).toFixed(1).padStart(5)}% | Méd: ${r.avgTurns}t | MáxHit: ${r.maxDmgPct}%`);
    }

    lines.push("\n[5. CENÁRIOS — Arcanista vs Vanguarda (Pot A | 50 lutas)]");
    for (const sc of ["1v1", "fortaleza", "exercito"]) {
      const r = runBatchSimulation(mk("Arcanista", "A", "arcanista"), mk("Vanguarda", "A", "vanguarda"), sc, 50, rules);
      lines.push(`• ${sc.padEnd(9)} | Arcanista: ${((r.winsA / 50) * 100).toFixed(1)}% | Vanguarda: ${((r.winsB / 50) * 100).toFixed(1)}% | Empates: ${r.draws} | Méd: ${r.avgTurns}t`);
    }

    onProgress?.(100, "Concluído!");
    return lines.join("\n");
  }


  // Garante um intent da IA para a rodada atual (usado para dar indício se Info >= 30%)
  function ensureEnemyIntent(state) {
    if (!state._lockedAiIntent) {
      state._lockedAiIntent = pickAiAction(state.enemy, state.player);
    }
    return state._lockedAiIntent;
  }

  function preparePlayerTurn(state, playerChoice) {
    if (window.MVLife?.CombatCore?.hydrateCombatState) window.MVLife.CombatCore.hydrateCombatState(state);
    if (!state || state.ended) return { ok: false, msg: "Combate já encerrado." };
    if (!playerChoice || typeof playerChoice !== "object") {
      return { ok: false, msg: "Ação principal inválida." };
    }
    if (playerChoice.freeAction) {
      return {
        ok: true,
        requiresReaction: false,
        bonusOnly: true,
        result: resolveTurn(state, playerChoice)
      };
    }
    if (state.pendingEnemyActiveReaction) {
      return { ok: true, requiresReaction: true, intent: state.pendingEnemyActiveReaction.aiChoice };
    }

    const aiChoice = ensureEnemyIntent(state);
    if (aiChoice?.activeSkill) {
      state.pendingEnemyActiveReaction = {
        playerChoice: { ...playerChoice },
        aiChoice
      };
      return { ok: true, requiresReaction: true, intent: aiChoice };
    }
    return {
      ok: true,
      requiresReaction: false,
      result: resolveTurn(state, playerChoice, aiChoice)
    };
  }

  function resolveActiveSkillReaction(state, reactionMode, activeSkill = null) {
    const pending = state?.pendingEnemyActiveReaction;
    if (!pending) return { ok: false, msg: "Não há habilidade ativa aguardando reação." };
    const _aliasMap = { defender: "recuar", defesa: "recuar", atacar: "frente", ataque: "frente" };
    reactionMode = _aliasMap[String(reactionMode || "").toLowerCase()] || reactionMode;
    if (!["frente", "recuar", "ativa"].includes(reactionMode)) {
      return { ok: false, msg: "Resposta à habilidade ativa inválida." };
    }
    if (reactionMode === "ativa" && !activeSkill) {
      return { ok: false, msg: "Selecione uma habilidade ativa para responder." };
    }

    const playerChoice = { ...pending.playerChoice, reactionMode };
    if (reactionMode === "ativa") {
      playerChoice.action = "ataque";
      playerChoice.attackMode = undefined;
      playerChoice.activeSkill = activeSkill;
    }
    state.pendingEnemyActiveReaction = null;
    return {
      ok: true,
      result: resolveTurn(state, playerChoice, pending.aiChoice)
    };
  }

  function cancelActiveSkillReaction(state) {
    if (!state?.pendingEnemyActiveReaction) return false;
    state.pendingEnemyActiveReaction = null;
    return true;
  }

  // Retorna recomendação tática baseada na Informação conhecida sobre o rival
  function getTacticalHint(state) {
    const info = Number(state.player?.infoKnown) || 0;
    if (info < 30) return null;
    const intent = ensureEnemyIntent(state);
    // Counter do triângulo: ataque > contra > defesa > ataque
    let rec = "ataque";
    if (intent.action === "ataque") rec = "defesa";
    else if (intent.action === "defesa") rec = "contra";
    else if (intent.action === "contra") rec = "ataque";
    const acc = Math.min(90, 45 + Math.floor(info * 0.45));
    return { recommended: rec, accuracy: acc, enemyUsingActive: Boolean(intent.activeSkill) };
  }

  // Ação bônus: executa na hora e aparece no chat sem passar o turno.

  const MASTER_BASE_COSTS = {
    heal_emerg: 30,
    debuff_rival: 25,
    buff_self: 25,
    scan: 20,
    ki_burst: 25,
    chakra_clone: 20,
    reiatsu_crush: 25,
    haki_armor: 25,
    bleed_cut: 20,
    aegis_pulse: 22,
    nexus_siphon: 18,
    counter_read: 20,
    tactical_zone: 26,
    z_zenkai_pulse: 22,
    z_zanzoken: 20,
    bleach_shunpo_step: 20,
    bleach_kido_bakudo: 22,
    op_kenbunshoku: 20,
    op_haoshoku_glare: 26,
    naruto_kawarimi: 22,
    naruto_genjutsu_glint: 22,
    cyber_sandevistan_flash: 24,
    cyber_quickhack_breach: 20
  };
  function getMasterActionCost(freeType, masteryLevel = 1) {
    const base = MASTER_BASE_COSTS[freeType] || 25;
    const discount = Math.max(0, (Number(masteryLevel) || 1) - 1) * 5;
    return Math.max(10, base - discount);
  }

  function executeFreeAction(state, freeType, masteryLevel = 1, { chargeMana = true } = {}) {
    if (!state || state.ended) return { ok: false, msg: "Combate já encerrado." };
    /* precisionBonusApplied */
      if (state.usedFreeThisTurn) return { ok: false, msg: "Você já usou sua Ação Bônus nesta rodada." };
      const pStats = state.player?.stats || state.fighter?.stats || {};
      const precVal = Number(pStats.precisao ?? state.player?.precisao ?? state.player?.accuracy ?? state.player?.infoKnown ?? 0);
      const precMult = 1 + Math.min(0.35, Math.max(0, precVal) / 250);
    const p = state.player;
    const e = state.enemy;
    let msg = "";

    const mLvl = Math.max(1, Math.min(3, Number(masteryLevel) || 1));
    const manaCost = chargeMana ? getMasterActionCost(freeType, mLvl) : 0;
    if (chargeMana && typeof state.masterMana !== "number") state.masterMana = p.nexusMax || 100;
    if (chargeMana && typeof state.masterManaMax !== "number") state.masterManaMax = p.nexusMax || 100;
    if (chargeMana && state.masterMana < manaCost) {
      const failMsg = `⚠ [Mana Insuficiente] Precisa de ${manaCost} Mana Diária (atual: ${state.masterMana}/${state.masterManaMax}).`;
      state.history.push(failMsg);
      return { ok: false, msg: failMsg };
    }
    if (chargeMana) state.masterMana -= manaCost;
    const mName = mLvl === 3 ? "Maestria" : (mLvl === 2 ? "Perícia" : "Iniciação");
    if (freeType === "debuff_rival") {
      const arrows = mLvl >= 2 ? 2 : 1;
      state.pendingEnemyArrow = (state.pendingEnemyArrow || 0) - arrows;
      recordPendingCombatEffect(state, "enemy", {
        name: "Quebra de Guarda", effectType: "debuff", source: `Ação Bônus • ${mName}`,
        context: `${arrows} ${arrows === 1 ? "seta" : "setas"} contra o rival na próxima resolução`
      });
      msg = `🪄 [Lutador • ${mName}] ${p.name} usou Quebra de Guarda! (${e.name} sofre ${"▼".repeat(arrows)} nesta rodada).`;
    } else if (freeType === "buff_self") {
      const arrows = mLvl >= 2 ? 2 : 1;
      state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + arrows;
      recordPendingCombatEffect(state, "player", {
        name: "Foco Tático", effectType: "buff", source: `Ação Bônus • ${mName}`,
        context: `${arrows} ${arrows === 1 ? "seta" : "setas"} na próxima resolução`
      });
      msg = `🪄 [Militar • ${mName}] ${p.name} ativou Foco Tático! (Você recebe ${"▲".repeat(arrows)} nesta rodada).`;
    } else if (freeType === "scan") {
      const gain = mLvl === 3 ? 32 : (mLvl === 2 ? 22 : 14);
      p.infoKnown = clamp((p.infoKnown || 0) + gain, 0, 100);
      e.infoKnown = p.infoKnown;
      msg = `🪄 [Investigação • ${mName}] ${p.name} analisou o alvo (+${gain}% Info → ${p.infoKnown}%).`;
    } else if (freeType === "heal_emerg") {
      if (state.usedEmergencyHeal) return { ok: false, msg: "Cura de Emergência já foi usada nesta batalha." };
      state.usedEmergencyHeal = true;
      const pctHeal = mLvl === 3 ? 26 : (mLvl === 2 ? 18 : 12);
      const h = Math.round(p.hpMax * (pctHeal / 100));
      p.hp = Math.min(p.hpMax, p.hp + h);
      msg = `🪄 [Alquimia • ${mName}] ${p.name} aplicou Cura de Emergência (+${pctHeal}% HP / +${h} real).`;
    } else if (freeType === "ki_burst") {
      const arrows = mLvl >= 2 ? 2 : 1;
      const nxGain = Math.round(p.nexusMax * (mLvl === 3 ? 0.18 : 0.10));
      state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + arrows;
      recordPendingCombatEffect(state, "player", {
        name: "Ki Elevado", effectType: "buff", source: `Ação Bônus • ${mName}`,
        context: `${arrows} ${arrows === 1 ? "seta" : "setas"} na próxima resolução`
      });
      p.nexus = Math.min(p.nexusMax, p.nexus + nxGain);
      msg = `🔥 [Ki • ${mName}] ${p.name} elevou o Ki! (${"▲".repeat(arrows)} nesta rodada e +${nxGain} NX).`;
    } else if (freeType === "bleed_cut") {
      const pct = mLvl === 3 ? 0.10 : (mLvl === 2 ? 0.08 : 0.06);
      const turns = mLvl === 3 ? 3 : 2;
      window.MVLife?.CombatCore?.applyStatus?.(e, { id: "bleed", name: "Sangramento", turns, value: pct });
      if (mLvl >= 3) state.pendingEnemyArrow = (state.pendingEnemyArrow || 0) - 1;
      msg = `🩸 [Cirurgia Tática • ${mName}] ${p.name} aplicou Sangria Cirúrgica (${Math.round(pct * 100)}% HP/t por ${turns}t${mLvl >= 3 ? " + ▼" : ""})!`;
    } else if (freeType === "aegis_pulse") {
      const pct = mLvl === 3 ? 0.24 : (mLvl === 2 ? 0.18 : 0.12);
      const val = Math.round((p.hpMax || 150) * pct);
      window.MVLife?.CombatCore?.applyStatus?.(p, { id: "barrier", name: "Égide Instantânea", turns: 2, value: val });
      if (mLvl >= 3) p.nexus = Math.min(p.nexusMax || 80, (p.nexus || 0) + 10);
      msg = `🛡️ [Arte da Égide • ${mName}] ${p.name} ergueu Barreira de ${val} HP (2t${mLvl >= 3 ? " + 10 NX" : ""})!`;
    } else if (freeType === "nexus_siphon") {
      const drain = mLvl === 3 ? 22 : (mLvl === 2 ? 16 : 10);
      const stolen = Math.min(e.nexus || 0, drain);
      e.nexus = Math.max(0, (e.nexus || 0) - stolen);
      p.nexus = Math.min(p.nexusMax || 80, (p.nexus || 0) + drain);
      if (mLvl >= 3) state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 1;
      msg = `⚡ [Sifão Arcano • ${mName}] ${p.name} drenou ${stolen} NX de ${e.name} e absorveu +${drain} NX${mLvl >= 3 ? " (+▲)" : ""}!`;
    } else if (freeType === "counter_read") {
      state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 1;
      if (mLvl >= 2) window.MVLife?.CombatCore?.applyStatus?.(e, { id: "guard_break", name: "Quebra-Guarda", turns: mLvl === 3 ? 3 : 2, value: 1 });
      msg = `👁️ [Contra-Leitura • ${mName}] ${p.name} leu a postura de ${e.name} (+▲${mLvl >= 2 ? " + Quebra-Guarda" : ""})!`;
    } else if (freeType === "tactical_zone") {
      const turns = mLvl === 3 ? 3 : 2;
      window.MVLife?.CombatCore?.applyStatus?.(p, { id: "zone", name: "Zona", turns, value: 1 });
      if (mLvl >= 2) state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 1;
      msg = `🔥 [Fluxo da Zona • ${mName}] ${p.name} despertou Zona (+25% PG, +20% penetração por ${turns}t${mLvl >= 2 ? " + ▲" : ""})!`;
    } else if (freeType === "z_zenkai_pulse") {
      const lowHp = (p.hp || 0) < (p.hpMax || 150) * 0.5;
      if (lowHp) {
        const nxGain = Math.round((p.nexusMax || 80) * (mLvl === 3 ? 0.28 : (mLvl === 2 ? 0.20 : 0.14)));
        state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 2;
        p.nexus = Math.min(p.nexusMax || 80, (p.nexus || 0) + nxGain);
        msg = `🟠 [Pulso Zenkai • ${mName}] ${p.name} converteu a dor em poder (+▲▲ e +${nxGain} NX)!`;
      } else {
        window.MVLife?.CombatCore?.applyStatus?.(p, { id: "zone", name: "Zona Zenkai", turns: mLvl === 3 ? 3 : 2, value: 1 });
        msg = `🟠 [Pulso Zenkai • ${mName}] ${p.name} elevou o Ki e entrou em Zona (${mLvl === 3 ? 3 : 2}t)!`;
      }
    } else if (freeType === "z_zanzoken") {
      const arrows = mLvl >= 2 ? 2 : 1;
      const bar = Math.round((p.hpMax || 150) * (mLvl === 3 ? 0.18 : (mLvl === 2 ? 0.14 : 0.10)));
      state.pendingEnemyArrow = (state.pendingEnemyArrow || 0) - arrows;
      window.MVLife?.CombatCore?.applyStatus?.(p, { id: "barrier", name: "Zanzoken", turns: 2, value: bar });
      msg = `💨 [Zanzoken • ${mName}] ${p.name} deixou uma imagem residual (-${"▼".repeat(arrows)} em ${e.name} + Barreira ${bar} HP)!`;
    } else if (freeType === "bleach_shunpo_step") {
      state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 1;
      window.MVLife?.CombatCore?.applyStatus?.(e, { id: "guard_break", name: "Quebra-Guarda", turns: mLvl === 3 ? 3 : 2, value: 1 });
      if (mLvl >= 3) p.nexus = Math.min(p.nexusMax || 80, (p.nexus || 0) + 10);
      msg = `⚔️ [Shunpo • ${mName}] ${p.name} surgiu no ponto cego de ${e.name} (+▲ + Quebra-Guarda${mLvl >= 3 ? " + 10 NX" : ""})!`;
    } else if (freeType === "bleach_kido_bakudo") {
      const drain = mLvl === 3 ? 20 : (mLvl === 2 ? 15 : 10);
      const arrows = mLvl >= 3 ? 2 : 1;
      const stolen = Math.min(e.nexus || 0, drain);
      e.nexus = Math.max(0, (e.nexus || 0) - stolen);
      state.pendingEnemyArrow = (state.pendingEnemyArrow || 0) - arrows;
      msg = `⛓️ [Bakudō • ${mName}] ${p.name} selou ${e.name} (-${stolen} NX e -${"▼".repeat(arrows)})!`;
    } else if (freeType === "op_kenbunshoku") {
      const infoG = mLvl === 3 ? 35 : (mLvl === 2 ? 26 : 18);
      const bar = Math.round((p.hpMax || 150) * (mLvl === 3 ? 0.18 : (mLvl === 2 ? 0.14 : 0.10)));
      p.infoKnown = clamp((p.infoKnown || 0) + infoG, 0, 100);
      e.infoKnown = p.infoKnown;
      state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 1;
      window.MVLife?.CombatCore?.applyStatus?.(p, { id: "barrier", name: "Visão do Futuro", turns: 2, value: bar });
      msg = `👁️ [Haki da Observação • ${mName}] ${p.name} previu o ataque (+${infoG}% Info, +▲ e Barreira ${bar} HP)!`;
    } else if (freeType === "op_haoshoku_glare") {
      const arrows = mLvl >= 3 ? 2 : 1;
      state.pendingEnemyArrow = (state.pendingEnemyArrow || 0) - arrows;
      window.MVLife?.CombatCore?.applyStatus?.(e, { id: "guard_break", name: "Quebra-Guarda", turns: 2, value: 1 });
      if (mLvl >= 3) window.MVLife?.CombatCore?.applyStatus?.(p, { id: "zone", name: "Haki do Rei", turns: 2, value: 1 });
      msg = `👑 [Olhar do Conquistador • ${mName}] ${p.name} oprimiu ${e.name} (Quebra-Guarda + -${"▼".repeat(arrows)}${mLvl >= 3 ? " + Zona" : ""})!`;
    } else if (freeType === "naruto_kawarimi") {
      const bar = Math.round((p.hpMax || 150) * (mLvl === 3 ? 0.28 : (mLvl === 2 ? 0.22 : 0.16)));
      if (Array.isArray(p.statuses)) p.statuses = p.statuses.filter((s) => s.id !== "bleed" && s.id !== "guard_break");
      window.MVLife?.CombatCore?.applyStatus?.(p, { id: "barrier", name: "Kawarimi", turns: 2, value: bar });
      msg = `🪵 [Substituição • ${mName}] ${p.name} limpou debuffs (Sangramento/Quebra-Guarda) e ergueu Barreira de ${bar} HP!`;
    } else if (freeType === "naruto_genjutsu_glint") {
      const arrows = mLvl >= 2 ? 2 : 1;
      const pct = mLvl === 3 ? 0.10 : (mLvl === 2 ? 0.08 : 0.06);
      state.pendingEnemyArrow = (state.pendingEnemyArrow || 0) - arrows;
      window.MVLife?.CombatCore?.applyStatus?.(e, { id: "bleed", name: "Sangramento Psíquico", turns: 2, value: pct });
      msg = `🌀 [Genjutsu Ocular • ${mName}] ${p.name} prendeu ${e.name} em ilusão (-${"▼".repeat(arrows)} + Sangramento ${Math.round(pct * 100)}%/t)!`;
    } else if (freeType === "cyber_sandevistan_flash") {
      const selfDmg = mLvl >= 3 ? 0 : Math.round((p.hpMax || 150) * (mLvl === 2 ? 0.03 : 0.05));
      if (selfDmg > 0) p.hp = Math.max(1, (p.hp || 1) - selfDmg);
      state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 1;
      window.MVLife?.CombatCore?.applyStatus?.(p, { id: "zone", name: "Sandevistan", turns: mLvl === 3 ? 3 : 2, value: 1 });
      msg = `⚡ [Sandevistan • ${mName}] ${p.name} acelerou o tempo neural (Zona + ▲${selfDmg > 0 ? `, sobrecarga -${selfDmg} HP` : ", sem sobrecarga"})!`;
    } else if (freeType === "cyber_quickhack_breach") {
      const drain = mLvl === 3 ? 24 : (mLvl === 2 ? 18 : 12);
      const infoG = mLvl === 3 ? 30 : (mLvl === 2 ? 22 : 15);
      const stolen = Math.min(e.nexus || 0, drain);
      e.nexus = Math.max(0, (e.nexus || 0) - stolen);
      p.infoKnown = clamp((p.infoKnown || 0) + infoG, 0, 100);
      e.infoKnown = p.infoKnown;
      window.MVLife?.CombatCore?.applyStatus?.(e, { id: "guard_break", name: "Brecha de Sistema", turns: 2, value: 1 });
      msg = `💻 [Quickhack: Brecha • ${mName}] ${p.name} invadiu ${e.name} (Quebra-Guarda, -${stolen} NX e +${infoG}% Info)!`;
    } else if (freeType === "chakra_clone") {
      const infoG = mLvl === 3 ? 24 : (mLvl === 2 ? 16 : 12);
      state.pendingEnemyArrow = (state.pendingEnemyArrow || 0) - 1;
      recordPendingCombatEffect(state, "enemy", {
        name: "Clones das Sombras", effectType: "debuff", source: `Ação Bônus • ${mName}`,
        context: "Interferência na próxima resolução"
      });
      p.infoKnown = clamp((p.infoKnown || 0) + infoG, 0, 100);
      e.infoKnown = p.infoKnown;
      msg = `🌀 [Chakra • ${mName}] ${p.name} criou Clones das Sombras! (▼ no rival e +${infoG}% Info).`;
    } else if (freeType === "reiatsu_crush") {
      const arrows = mLvl >= 2 ? 2 : 1;
      const drain = mLvl === 3 ? 16 : 10;
      state.pendingEnemyArrow = (state.pendingEnemyArrow || 0) - arrows;
      recordPendingCombatEffect(state, "enemy", {
        name: "Pressão Espiritual", effectType: "debuff", source: `Ação Bônus • ${mName}`,
        context: `${arrows} ${arrows === 1 ? "seta" : "setas"} na próxima resolução`
      });
      e.nexus = Math.max(0, e.nexus - drain);
      msg = `⚔️ [Reiatsu • ${mName}] ${p.name} liberou Pressão Espiritual! (${"▼".repeat(arrows)} no rival e -${drain} NX inimigo).`;
    } else if (freeType === "haki_armor") {
      const hPct = mLvl === 3 ? 14 : (mLvl === 2 ? 10 : 8);
      const h = Math.round(p.hpMax * (hPct / 100));
      state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 1;
      recordPendingCombatEffect(state, "player", {
        name: "Revestimento de Haki", effectType: "buff", source: `Ação Bônus • ${mName}`,
        context: "Bônus na próxima resolução"
      });
      p.hp = Math.min(p.hpMax, p.hp + h);
      msg = `🛡️ [Haki • ${mName}] ${p.name} revestiu o corpo com Haki! (▲ próprio e +${hPct}% HP).`;
    } else {
      return { ok: false, msg: "Ação Bônus inválida." };
    }

    state.usedFreeThisTurn = true;
      if (precVal > 0 && Array.isArray(state.log)) state.log.push("🎯 [Precisão " + Math.round(precVal) + "] Vetor de precisão aplicado à Ação Bônus (x" + precMult.toFixed(2) + ").");
    const bonusMessage = `✨ [Ação Bônus] ${msg}${chargeMana ? ` (-${manaCost} Mana Diária)` : ""}`;
    state.history.push(bonusMessage);
    return { ok: true, msg: bonusMessage };
  }

  // Selo de Comando instantâneo sem passar o turno (exceto Recuar que encerra a luta)
  function executeInstantSp(state, spType) {
    if (!state || state.ended) return { ok: false, msg: "Combate já encerrado." };
    const p = state.player;
    if ((p.systemPoints || 0) <= 0) return { ok: false, msg: "Sem Selos de Comando disponíveis." };

    let msg = "";
    if (spType === "vencer") {
      if (state.pendingSpMode === "vencer") return { ok: false, msg: "Selo Vencer já está ativo nesta rodada." };
      p.systemPoints -= 1;
      state.pendingSpMode = "vencer";
      state.pendingPlayerArrow = (state.pendingPlayerArrow || 0) + 1;
      recordPendingCombatEffect(state, "player", {
        name: "Selo Vencer", effectType: "buff", source: "Selo de Comando",
        context: "+3 em atributos e bônus no próximo ataque desta rodada"
      });
      msg = `⚡ [Selo: VENCER] ${p.name} gastou 1 Selo! (+3 em todos os atributos e ▲ no próximo ataque desta rodada).`;
    } else if (spType === "cura_hp") {
      p.systemPoints -= 1;
      const h = Math.round(p.hpMax * 0.40);
      p.hp = Math.min(p.hpMax, p.hp + h);
      msg = `💚 [Selo: CURAR HP] ${p.name} gastou 1 Selo e recuperou +40% HP (+${h} real).`;
    } else if (spType === "cura_nx") {
      p.systemPoints -= 1;
      const nx = Math.round(p.nexusMax * 0.40);
      p.nexus = Math.min(p.nexusMax, p.nexus + nx);
      msg = `🔷 [Selo: CURAR NEXUS] ${p.name} gastou 1 Selo e recuperou +40% Energia Nexus (+${nx} real).`;
    } else if (spType === "recuar") {
      p.systemPoints -= 1;
      state.ended = true;
      state.winner = "fuga";
      msg = `💨 [Selo: VOLTAR] ${p.name} gastou 1 Selo e escapou instantaneamente do confronto!`;
    }
    state.history.push(msg);
    return { ok: true, msg };
  }

  
  async function runExpansionDiagnosticSuite(rules, expansionData, extraArgs, onProgress) {
    const yieldUI = () => new Promise((r) => setTimeout(r, 15));
    const lines = ["=== RELATÓRIO DA EXPANSÃO FASE 3 (BIG 4 ANIMES + 8 CONTINENTES + 20 GUERRAS) ==="];
    const mk = (name, pot, cls, ori = "humano", items = []) => ({
      name, originId: ori, classId: cls, potential: pot, locationId: "cidade_progresso",
      stats: { arcanismo: 95, atletismo: 95, experiencia: 95, vontade: 95, amizade: 95, saude: 75, unidades: 50 },
      systemPoints: 2, infoKnown: 55, items
    });

    onProgress?.(20, "Testando 8 Habilidades Ativas dos Animes...");
    await yieldUI();
    lines.push("\n[1. HABILIDADES ATIVAS DOS ANIMES — Classe Ideal (Ativa) vs Vanguarda | 40 lutas]");
    const attrToCls = { corpo: "berserker", coordenacao: "sombra", sentidos: "cacador", poder: "arcanista", mente: "arcanista" };
    for (const sk of (expansionData.animeActives || [])) {
      const idealCls = attrToCls[sk.attr] || "arcanista";
      const scen = sk.scale === "anti-fortaleza" ? "fortaleza" : (sk.scale === "anti-exercito" ? "exercito" : "1v1");
      const r = runBatchSimulation(mk(sk.name, "A", idealCls), mk("Vanguarda", "A", "vanguarda"), scen, 40, rules, sk.id, "");
      lines.push(`• [${sk.universe.padEnd(11)}] ${sk.name.padEnd(22)} (${idealCls.padEnd(9)}/${scen.padEnd(9)}) | WR: ${((r.winsA / 40) * 100).toFixed(1).padStart(5)}% | Méd: ${r.avgTurns}t | MáxHit: ${r.maxDmgPct}%`);
    }

    onProgress?.(55, "Testando Kits Iniciais dos 8 Continentes...");
    await yieldUI();
    lines.push("\n[2. KITS REGIONAIS (ITEM INICIAL DO CONTINENTE) — vs Base Sem Item | 40 lutas]");
    for (const [locId, st] of Object.entries(expansionData.regionalStarters || {})) {
      const r = runBatchSimulation(mk(locId, "A", "vanguarda", "humano", [st.item]), mk("Sem Item", "A", "vanguarda", "humano", []), "1v1", 40, rules);
      lines.push(`• ${locId.padEnd(16)} (${st.item.name.padEnd(28)}) | WR: ${((r.winsA / 40) * 100).toFixed(1).padStart(5)}% | Técnica: ${st.technique.name}`);
    }

    onProgress?.(80, "Simulando 20 Guerras Completas (Ritmo até o Feast)...");
    await yieldUI();
    let reachedFeast = 0;
    const champCls = {};
    const champOri = {};
    for (let i = 0; i < 20; i++) {
      const txt = window.MVLife.Run.simulateWar(extraArgs);
      if (txt.includes("🔥 FEAST:")) reachedFeast += 1;
      const m = txt.match(/👑 CAMPEÃO DA GUERRA: .*?\(([^/]+)\/([^|\s]+)/);
      if (m) {
        champOri[m[1].trim()] = (champOri[m[1].trim()] || 0) + 1;
        champCls[m[2].trim()] = (champCls[m[2].trim()] || 0) + 1;
      }
    }
    lines.push(`\n[3. RITMO DE 20 GUERRAS COMPLETAS (MAPA 9 ÁREAS + ADJACÊNCIA)]`);
    lines.push(`• Guerras que chegaram ao FEAST: ${reachedFeast}/20 (${Math.round((reachedFeast/20)*100)}%)`);
    lines.push(`• Campeões por Classe: ${Object.entries(champCls).map(([k,v]) => k + ":" + v).join(" | ") || "—"}`);
    lines.push(`• Campeões por Origem: ${Object.entries(champOri).map(([k,v]) => k + ":" + v).join(" | ") || "—"}`);

    // [4. AUDITORIA DE REGEN & CUSTO/POTÊNCIA DAS TÉCNICAS]
    lines.push("\n[4. AUDITORIA DE REGEN NOTURNA & CUSTO/POTÊNCIA DAS ATIVAS]");
    const sampleP = window.MVLife.Stats.buildFighter(mk("Amostra", "A", "vanguarda"), rules);
    const recPct = Math.round(Math.min(0.75, 0.25 + sampleP.attrs.corpo * 0.015) * 100);
    lines.push(`• Regen Jogador (Pot A, Saúde ≥40%): +${recPct}% HP/noite | Regen NPC: +25% HP/noite | Custo hit básico: 3 NX`);
    (expansionData.animeActives || []).slice(0, 5).forEach((sk) => {
      const ratio = ((sk.bonusPg || 18) / Math.max(1, sk.nexusCost)).toFixed(2);
      lines.push(`• ${sk.name.padEnd(22)} | Custo: ${String(sk.nexusCost).padStart(2)} NX (${(sk.nexusCost/3).toFixed(1)}x básico) | Bônus PG/NX: ${ratio}`);
    });
    onProgress?.(100, "Concluído!");
    return lines.join("\n");
  }

  return {
    runExpansionDiagnosticSuite, resolveTurn, pickAiAction, runBatchSimulation,
    runFullDiagnosticSuite, formatArrows, getMasterActionCost, executeFreeAction,
    executeInstantSp, getTacticalHint, ensureEnemyIntent, preparePlayerTurn, computeStrike,
    resolveActiveSkillReaction, cancelActiveSkillReaction
  };
})();
