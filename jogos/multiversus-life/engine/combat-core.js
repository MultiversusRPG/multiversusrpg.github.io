window.MVLife = window.MVLife || {};

window.MVLife.CombatCore = (() => {
  const DEFAULT_ATTR_KEYS = ["corpo", "coordenacao", "sentidos", "mente", "charme", "comando", "poder"];

  function getSkillNxCost(skill, stateOrFighter = null) {
    if (!skill || typeof skill !== "object") return 8;
    const raw = Number(skill.nexusCost ?? skill.cost ?? skill.nxCost);
    let base = 8;
    if (Number.isFinite(raw) && raw > 0) {
      base = Math.round(raw);
    } else {
      const rk = String(skill.rank || skill.rarity || "B").toUpperCase();
      if (rk === "MV" || rk === "SS") base = 16;
      else if (rk === "S+" || rk === "S") base = 14;
      else if (rk === "A+" || rk === "A") base = 11;
      else if (rk === "B+" || rk === "B") base = 8;
      else base = 6;
    }
    const passives = stateOrFighter?.acquiredPassives || stateOrFighter?.fighter?.passives || stateOrFighter?.passives || [];
    let discount = 0;
    if (Array.isArray(passives)) {
      passives.forEach((ps) => {
        const txt = String((ps?.desc || "") + " " + (ps?.effectText || "") + " " + (ps?.name || "")).toLowerCase();
        const m = txt.match(/-(\d+)\s*(?:custo de\s*)?nx/);
        if (m) discount += Number(m[1]) || 0;
      });
    }
    return Math.max(1, base - discount);
  }

  // Garante que qualquer lutador (Player, Rival, Nêmesis, Boss de Quest) tenha ficha completa
  function hydrateFighter(f, fallbackName = "Combatente") {
    if (!f || typeof f !== "object") {
      return {
        name: fallbackName,
        hp: 100, hpMax: 100, nexus: 50, nexusMax: 50, pg: 50, def: 8,
        attrs: { corpo: 9, coordenacao: 9, sentidos: 9, mente: 9, charme: 8, comando: 8, poder: 9 },
        actives: [], passives: [], items: [], buffs: [], infoKnown: 30, affinity: 0
      };
    }

    const basePg = Math.max(25, Number(f.pg) || 55);
    const derivedAttr = Math.max(6, Math.min(20, Math.round(basePg / 5.5)));

    if (!f.attrs || typeof f.attrs !== "object") f.attrs = {};
    DEFAULT_ATTR_KEYS.forEach((k) => {
      if (!Number.isFinite(Number(f.attrs[k])) || Number(f.attrs[k]) <= 0) {
        f.attrs[k] = derivedAttr;
      }
    });

    f.hpMax = Math.max(40, Number(f.hpMax || f.hp || 120));
    if (!Number.isFinite(Number(f.hp))) f.hp = f.hpMax;
    f.nexusMax = Math.max(30, Number(f.nexusMax || f.nexus || 60));
    if (!Number.isFinite(Number(f.nexus))) f.nexus = f.nexusMax;
    if (!Number.isFinite(Number(f.def))) f.def = Math.max(4, Math.round(basePg * 0.16));
    if (!Number.isFinite(Number(f.infoKnown))) f.infoKnown = 30;
    if (!Number.isFinite(Number(f.affinity))) f.affinity = 0;

    if (!Array.isArray(f.actives)) f.actives = [];
    f.actives.forEach((sk) => {
      if (sk && typeof sk === "object") {
        const _nx = getSkillNxCost(sk, f);
        sk.cost = _nx;
        sk.nexusCost = _nx;
        if (!sk.attr) sk.attr = "poder";
        if (!Number.isFinite(Number(sk.bonusPg))) sk.bonusPg = 18;
      }
    });

    if (!f.rank || typeof f.rank !== "object") {
      const rCode = String(f.rank || f.potential || (basePg >= 90 ? "S" : basePg >= 70 ? "A" : basePg >= 50 ? "B" : "C")).toUpperCase();
      const pctMap = { C: 0.05, B: 0.12, A: 0.22, S: 0.35, SS: 0.48, MV: 0.65 };
      f.rank = { code: rCode, bonusPct: pctMap[rCode] ?? 0.12 };
    } else if (!Number.isFinite(Number(f.rank.bonusPct))) {
      f.rank.bonusPct = 0.12;
    }
    if (!f.cls || typeof f.cls !== "object") {
      f.cls = { id: String(f.classId || ""), name: String(f.classId || "Combatente"), focus: "corpo" };
    }
    if (!f.origin || typeof f.origin !== "object") {
      f.origin = { id: String(f.originId || "humano"), name: String(f.originId || "Humano"), mods: {} };
    } else if (!f.origin.mods) {
      f.origin.mods = {};
    }
    if (!Array.isArray(f.passives)) f.passives = [];
    if (!Array.isArray(f.items)) f.items = [];
    if (!Array.isArray(f.buffs)) f.buffs = [];
    return f;
  }

  function hydrateCombatState(combat) {
    if (!combat || typeof combat !== "object") return combat;
    combat.player = hydrateFighter(combat.player, "Você");
    combat.enemy = hydrateFighter(combat.enemy, "Oponente");
    combat.actionCooldowns = combat.actionCooldowns || {};
    combat.log = Array.isArray(combat.log) ? combat.log : [];
    combat.history = Array.isArray(combat.history) ? combat.history : [];

    // Abertura dramática (Nêmesis ou Personalidade Composta do Lobby)
    if (!combat._coreIntroLogged) {
      combat._coreIntroLogged = true;
      const rv = combat.rivalRef || combat.enemy;
      if (rv?.isNemesis) {
        combat.history.push(`💀 [Confronto de Nêmesis] ${combat.enemy.name} encara você com rancor antigo — cada golpe aqui é pessoal.`);
      } else if (rv?.compositeLabel) {
        combat.history.push(`🎭 [Duelo no Lobby] ${combat.enemy.name} (${rv.compositeLabel}) entra em postura de combate.`);
      }
    }
    return combat;
  }

  function tickCooldowns(combat) {
    if (!combat?.actionCooldowns) return;
    Object.keys(combat.actionCooldowns).forEach((k) => {
      combat.actionCooldowns[k] = Math.max(0, Number(combat.actionCooldowns[k] || 0) - 1);
      if (combat.actionCooldowns[k] <= 0) delete combat.actionCooldowns[k];
    });
  }

  // =========================================================================
  // REGISTRO MODULAR DE AÇÕES BÔNUS (Expansível • Desbloqueio por Ficha)
  // =========================================================================
  function pushPendingEffect(combat, side, eff) {
    if (!combat) return;
    const key = side === "player" ? "pendingPlayerEffects" : "pendingEnemyEffects";
    if (!Array.isArray(combat[key])) combat[key] = [];
    combat[key].push({ ...eff, turns: eff.turns || 1 });
  }

  const BONUS_ACTIONS = [
    {
      id: "core_second_wind",
      icon: "🩸",
      label: "Segundo Fôlego",
      costMana: 20,
      cooldown: 99, // 1x por luta
      desc: "Recupera +14% HP na hora e estabiliza sua postura (1x por batalha).",
      isUnlocked: () => true,
      execute: (combat) => {
        const p = hydrateFighter(combat.player);
        const heal = Math.max(12, Math.round(p.hpMax * 0.14));
        p.hp = Math.min(p.hpMax, p.hp + heal);
        return `🩸 [Segundo Fôlego] Você recuperou +${heal} HP e firmou a respiração!`;
      }
    },
    {
      id: "core_tactical_read",
      icon: "🔍",
      label: "Leitura de Combate",
      costMana: 15,
      cooldown: 2,
      desc: "Requer Exp ≥ 30: revela +20% Info do alvo e garante +1▲ de postura nesta rodada.",
      isUnlocked: (run) => Number(run?.stats?.experiencia || 0) >= 30 || run?.classId === "estrategista",
      execute: (combat) => {
        const p = hydrateFighter(combat.player);
        p.infoKnown = Math.min(100, (p.infoKnown || 30) + 20);
        if (combat.rivalRef) combat.rivalRef.infoKnown = Math.min(100, (combat.rivalRef.infoKnown || 30) + 20);
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 1);
        pushPendingEffect(combat, "player", { name: "Leitura de Combate", effectType: "buff", source: "Ação Bônus", context: "+1▲ postura e +25% Info nesta rodada" });
        return "🔍 [Leitura de Combate] Brechas mapeadas (+20% Info e +1▲ postura nesta rodada)!";
      }
    },
    {
      id: "core_nexus_surge",
      icon: "⚡",
      label: "Sobrecarga de Nexus",
      costMana: 20,
      cooldown: 2,
      desc: "Requer Arc ≥ 35 ou Arcanista: +8 NX imediato e +1▲ nas técnicas desta rodada.",
      isUnlocked: (run) => Number(run?.stats?.arcanismo || 0) >= 35 || run?.classId === "arcanista",
      execute: (combat) => {
        const p = hydrateFighter(combat.player);
        p.nexus = Math.min(p.nexusMax, p.nexus + 8);
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 1);
        pushPendingEffect(combat, "player", { name: "Sobrecarga de Nexus", effectType: "buff", source: "Ação Bônus", context: "+1▲ postura e +10 NX nesta rodada" });
        return "⚡ [Sobrecarga de Nexus] Fluxo acelerado (+8 NX e +1▲ postura nesta rodada)!";
      }
    },
    {
      id: "core_guard_break",
      icon: "🛡️",
      label: "Postura Quebra-Guarda",
      costMana: 18,
      cooldown: 2,
      desc: "Requer Atl ≥ 35 ou Berserker/Vanguarda: reduz -15% Def do inimigo nesta rodada.",
      isUnlocked: (run) => Number(run?.stats?.atletismo || 0) >= 35 || ["berserker", "vanguarda"].includes(run?.classId),
      execute: (combat) => {
        const e = hydrateFighter(combat.enemy);
        e.def = Math.max(0, Math.round((e.def || 8) * 0.85));
        combat.pendingEnemyArrow = Math.max(-3, (Number(combat.pendingEnemyArrow) || 0) - 1);
        pushPendingEffect(combat, "enemy", { name: "Postura Quebra-Guarda", effectType: "debuff", source: "Ação Bônus", context: "-1▼ postura e -20% Def nesta rodada" });
        return `🛡️ [Postura Quebra-Guarda] A defesa de ${e.name} rachou (-15% Def e -1▼ postura)!`;
      }
    },
    {
      id: "core_mind_pressure",
      icon: "🎭",
      label: "Pressão Psicológica",
      costMana: 15,
      cooldown: 2,
      desc: "Requer Von ≥ 35 ou Ami ≥ 40: intimida o alvo (-1▼ postura e -12% PG no turno).",
      isUnlocked: (run) => Number(run?.stats?.vontade || 0) >= 35 || Number(run?.stats?.amizade || 0) >= 40 || run?.classId === "diplomata",
      execute: (combat) => {
        const e = hydrateFighter(combat.enemy);
        combat.pendingEnemyArrow = Math.max(-3, (Number(combat.pendingEnemyArrow) || 0) - 1);
        pushPendingEffect(combat, "enemy", { name: "Pressão Psicológica", effectType: "debuff", source: "Ação Bônus", context: "-1▼ postura e -8% PG nesta rodada" });
        if (e.pg) e.pg = Math.max(15, Math.round(e.pg * 0.92));
        return `🎭 [Pressão Psicológica] ${e.name} hesitou sob sua presença (-1▼ postura)!`;
      }
    }
  ];

  function registerBonusAction(def) {
    if (!def?.id || BONUS_ACTIONS.some((a) => a.id === def.id)) return;
    BONUS_ACTIONS.push(def);
  }

  function getAvailableBonusActions(run) {
    const unlocked = BONUS_ACTIONS.filter((a) => !a.isUnlocked || a.isUnlocked(run));
    if (unlocked.length <= 4) return unlocked;
    const s = run?.stats || {};
    const cls = String(run?.classId || "").toLowerCase();
    const score = (a) => {
      if (a.id === "core_second_wind") return 999;
      if (a.id === "core_tactical_read") return (cls === "estrategista" ? 60 : 0) + Number(s.experiencia || 0);
      if (a.id === "core_nexus_surge") return (cls === "arcanista" ? 60 : 0) + Number(s.arcanismo || 0);
      if (a.id === "core_guard_break") return (["berserker", "vanguarda"].includes(cls) ? 60 : 0) + Number(s.atletismo || 0);
      if (a.id === "core_mind_pressure") return (cls === "diplomata" ? 60 : 0) + Math.max(Number(s.vontade || 0), Number(s.amizade || 0));
      return 50;
    };
    return unlocked.slice().sort((a, b) => score(b) - score(a)).slice(0, 4);
  }

  function executeBonusAction(combat, run, actionId) {
    if (!combat || combat.ended) return { ok: false, msg: "Combate já encerrado." };
    hydrateCombatState(combat);

    // Trava estrita anti-acúmulo: máximo 1 Ação Bônus de Mana por rodada!
    if (combat.usedFreeThisTurn || combat.bonusActionUsedTurn === combat.turn) {
      return { ok: false, msg: "Você já usou sua Ação Bônus nesta rodada (máx. 1 por turno)." };
    }

    const def = BONUS_ACTIONS.find((a) => a.id === actionId);
    if (!def) return { ok: false, msg: "Ação Bônus desconhecida." };

    const cd = Number(combat.actionCooldowns?.[actionId] || 0);
    if (cd > 0) return { ok: false, msg: `${def.label} está em recarga (${cd > 20 ? "1x por batalha" : cd + "t"}).`} ;

    const curMana = Number(combat.masterMana ?? combat.player.nexusMax ?? 100);
    if (curMana < def.costMana) {
      return { ok: false, msg: `Mana Diária insuficiente (precisa de ${def.costMana}, tem ${curMana}).` };
    }

    combat.masterMana = curMana - def.costMana;
    combat.usedFreeThisTurn = true;
    combat.bonusActionUsedTurn = combat.turn;
    if (def.cooldown > 0) combat.actionCooldowns[actionId] = def.cooldown;

    const msg = def.execute(combat, run);
    combat.history.push(msg);
    combat.log.push(msg);
    return { ok: true, msg };
  }


  function runEnemyBonusAction(combat, logArr = null) {
    if (!combat || combat.ended || !combat.enemy || !combat.player) return null;
    hydrateCombatState(combat);
    if (combat.enemyBonusUsedTurn === combat.turn) return null;

    const e = hydrateFighter(combat.enemy);
    const p = hydrateFighter(combat.player);
    combat.enemyBonusCooldowns = combat.enemyBonusCooldowns || {};
    Object.keys(combat.enemyBonusCooldowns).forEach((k) => {
      if (combat.enemyBonusCooldowns[k] > 0 && combat.enemyBonusCooldowns[k] < 50) {
        combat.enemyBonusCooldowns[k] -= 1;
      }
    });

    if (combat.enemyBonusMana == null) combat.enemyBonusMana = Number(e.nexusMax || 90);
    const mana = Number(combat.enemyBonusMana || 0);
    const hpRatio = (e.hp || 1) / Math.max(1, e.hpMax || 100);
    let msg = null;

    if (hpRatio <= 0.45 && !(combat.enemyBonusCooldowns.core_second_wind > 0) && mana >= 20) {
      combat.enemyBonusMana = mana - 20;
      combat.enemyBonusCooldowns.core_second_wind = 99;
      const heal = Math.max(10, Math.round((e.hpMax || 100) * 0.14));
      e.hp = Math.min(e.hpMax, (e.hp || 0) + heal);
      msg = `🩸 [Ação Bônus • ${e.name}] Segundo Fôlego recuperou +${heal} HP!`;
    } else if (Math.random() < 0.36 && mana >= 18) {
      const opts = [];
      if (!(combat.enemyBonusCooldowns.core_nexus_surge > 0) && mana >= 20) opts.push("core_nexus_surge");
      if (!(combat.enemyBonusCooldowns.core_guard_break > 0) && mana >= 18) opts.push("core_guard_break");
      if (!(combat.enemyBonusCooldowns.core_mind_pressure > 0) && mana >= 15) opts.push("core_mind_pressure");
      const pickId = opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;

      if (pickId === "core_nexus_surge") {
        combat.enemyBonusMana = mana - 20;
        combat.enemyBonusCooldowns.core_nexus_surge = 2;
        e.nexus = Math.min(e.nexusMax || 100, (e.nexus || 0) + 8);
        combat.pendingEnemyArrow = Math.min(3, (Number(combat.pendingEnemyArrow) || 0) + 1);
        msg = `⚡ [Ação Bônus • ${e.name}] Sobrecarga de Nexus (+8 NX e +1▲ postura)!`;
      } else if (pickId === "core_guard_break") {
        combat.enemyBonusMana = mana - 18;
        combat.enemyBonusCooldowns.core_guard_break = 2;
        p.def = Math.max(0, Math.round((p.def || 8) * 0.85));
        combat.pendingPlayerArrow = Math.max(-3, (Number(combat.pendingPlayerArrow) || 0) - 1);
        msg = `🛡️ [Ação Bônus • ${e.name}] Postura Quebra-Guarda (-15% Def e -1▼ postura)!`;
      } else if (pickId === "core_mind_pressure") {
        combat.enemyBonusMana = mana - 15;
        combat.enemyBonusCooldowns.core_mind_pressure = 2;
        combat.pendingPlayerArrow = Math.max(-3, (Number(combat.pendingPlayerArrow) || 0) - 1);
        msg = `🎭 [Ação Bônus • ${e.name}] Pressão Psicológica (-1▼ postura)!`;
      }
    }

    if (msg) {
      combat.enemyBonusUsedTurn = combat.turn;
      if (Array.isArray(logArr)) logArr.push(msg);
      if (Array.isArray(combat.history)) combat.history.push(msg);
      if (Array.isArray(combat.log)) combat.log.push(msg);
    }
    return msg;
  }

  function renderBonusActionsHtml(combat, run, player) {
    if (!combat) return "";
    hydrateCombatState(combat);
    const list = getAvailableBonusActions(run);
    const curMana = Number(combat.masterMana ?? player?.nexusMax ?? 100);
    const usedTurn = Boolean(combat.usedFreeThisTurn || combat.bonusActionUsedTurn === combat.turn);

    return list.map((a) => {
      const cd = Number(combat.actionCooldowns?.[a.id] || 0);
      const dis = usedTurn || cd > 0 || curMana < a.costMana;
      const statusTxt = cd > 20 ? "Usada" : (cd > 0 ? `CD ${cd}t` : `${a.costMana} Mana`);
      return `<button type="button" class="cb-act-btn" data-core-bonus="${a.id}" ${dis ? "disabled" : ""}>
        <div class="cb-act-top"><strong>${a.icon} ${a.label}</strong><span class="cb-tag cost">${statusTxt}</span></div>
        <div class="cb-act-desc">${a.desc}</div>
      </button>`;
    }).join("");
  }


  // =========================================================================
  // COMBATE 3.0: PIPELINE DE HOOKS, STATUS TÁTICOS E RESOLVEDOR UNIFICADO
  // =========================================================================
  const HOOK_REGISTRY = {
    onCombatStart: [],
    onTurnStart: [],
    onBeforeStrike: [],
    onAfterStrike: [],
    onTurnEnd: [],
    onCombatEnd: []
  };

  function registerHook(eventName, id, fn) {
    if (!HOOK_REGISTRY[eventName] || typeof fn !== "function") return false;
    HOOK_REGISTRY[eventName] = HOOK_REGISTRY[eventName].filter((h) => h.id !== id);
    HOOK_REGISTRY[eventName].push({ id, fn });
    return true;
  }

  function runHooks(eventName, ctx) {
    const list = HOOK_REGISTRY[eventName] || [];
    for (const h of list) {
      try { h.fn(ctx); } catch (err) {
        if (ctx && Array.isArray(ctx.logs)) ctx.logs.push(`⚠️ [Hook ${h.id}] ${err.message}`);
      }
    }
    return ctx;
  }

  function ensureStatuses(fighter) {
    if (!fighter) return [];
    if (!Array.isArray(fighter.statuses)) fighter.statuses = [];
    return fighter.statuses;
  }

  function applyStatus(fighter, { id, name, turns = 2, value = 0, stackable = false }) {
    if (!fighter || !id) return;
    const list = ensureStatuses(fighter);
    const existing = list.find((s) => s.id === id);
    if (existing && !stackable) {
      existing.turns = Math.max(existing.turns || 0, turns);
      existing.value = Math.max(existing.value || 0, value);
    } else {
      list.push({ id, name: name || id, turns, value });
    }
  }

  function hasStatus(fighter, id) {
    return ensureStatuses(fighter).some((s) => s.id === id && (s.turns > 0 || s.value > 0));
  }

  function absorbWithBarrier(defender, rawDmg, logs = null) {
    if (!defender || rawDmg <= 0) return rawDmg;
    const list = ensureStatuses(defender);
    const bar = list.find((s) => s.id === "barrier" && s.value > 0);
    if (!bar) return rawDmg;
    const absorbed = Math.min(bar.value, rawDmg);
    bar.value -= absorbed;
    const remaining = rawDmg - absorbed;
    if (logs) logs.push(`🛡️ [Barreira] ${defender.name} absorveu ${absorbed} de dano${bar.value <= 0 ? " (Barreira rompida!)" : ` (restam ${bar.value})`}.`);
    if (bar.value <= 0) defender.statuses = list.filter((s) => s !== bar);
    return remaining;
  }

  function tickStatuses(fighter, logs = []) {
    if (!fighter || fighter.hp <= 0) return;
    const list = ensureStatuses(fighter);
    const next = [];
    for (const st of list) {
      if (st.id === "bleed" && st.turns > 0) {
        const dmg = Math.max(4, Math.round((fighter.hpMax || 100) * (st.value || 0.05)));
        fighter.hp = Math.max(0, fighter.hp - dmg);
        logs.push(`🩸 [Sangramento] ${fighter.name} perdeu -${dmg} HP!`);
      }
      st.turns = (st.turns || 1) - 1;
      if (st.turns > 0 && (st.id !== "barrier" || st.value > 0)) next.push(st);
    }
    fighter.statuses = next;
  }

  // Hooks Nativos v3.0 (Execução <35% HP, Quebra-Guarda, Zona e Adaptação de Nêmesis)
  registerHook("onBeforeStrike", "v3_execution", (ctx) => {
    const def = ctx?.defender;
    if (!def || !def.hpMax) return;
    const ratio = (def.hp || 0) / Math.max(1, def.hpMax);
    if (ratio > 0 && ratio <= 0.35) {
      ctx.pgMult = (ctx.pgMult || 1) * 1.18;
      ctx.notes?.push("💀 Execução (+18%)");
    }
  });

  registerHook("onBeforeStrike", "v3_statuses", (ctx) => {
    if (hasStatus(ctx?.attacker, "zone")) {
      ctx.pgMult = (ctx.pgMult || 1) * 1.22;
      ctx.extraPen = (ctx.extraPen || 0) + 0.20;
      ctx.notes?.push("⚡ Zona (+22% PG • +20% Pen)");
    }
    if (hasStatus(ctx?.defender, "guard_break")) {
      ctx.defMult = (ctx.defMult || 1) * 0.60;
      ctx.notes?.push("🔨 Quebra-Guarda (-40% Def)");
    }
  });

  registerHook("onBeforeStrike", "v3_nemesis_adapt", (ctx) => {
    const traitId = ctx?.defender?.nemesisTrait?.id || ctx?.defender?.trait?.id || "";
    if (!traitId) return;
    if (traitId === "anti_arc" && (ctx.activeSkill || ctx.attackMode === "magico")) {
      ctx.defMult = (ctx.defMult || 1) * 1.25;
      ctx.notes?.push("🧬 Nêmesis: Pele Anti-Arcana");
    } else if (traitId === "counter_brutal" && ctx.action === "ataque" && !ctx.activeSkill) {
      ctx.defMult = (ctx.defMult || 1) * 1.20;
      ctx.notes?.push("🧬 Nêmesis: Contra-Postura");
    }
  });

  // Adaptador Universal: garante que qualquer NPC/Boss/Horda/Rival rode no motor canônico
  function toCanonicalFighter(raw, fallbackName = "Combatente") {
    const f = hydrateFighter(raw, fallbackName);
    const pg = Number(raw?.pg || f.pg || 45);
    const estAttr = Math.max(8, Math.min(85, Math.round((pg - 12) / 2.2)));
    if (!raw?.attrs) {
      f.attrs = { corpo: estAttr, coordenacao: estAttr, sentidos: estAttr, mente: estAttr, poder: estAttr };
    }
    if (raw?.def != null && !f.items.some((i) => i._npcDefAnchor)) {
      f.items = [...(f.items || []), { _npcDefAnchor: true, name: "Armadura Natural", defBonus: Number(raw.def) || 0 }];
    }
    f.hp = Number(raw?.hp ?? f.hp);
    f.hpMax = Math.max(f.hp, Number(raw?.hpMax ?? f.hpMax));
    f.nexus = Number(raw?.nexus ?? f.nexus ?? 60);
    f.nexusMax = Math.max(f.nexus, Number(raw?.nexusMax ?? f.nexusMax ?? 60));
    return f;
  }

  // Resolvedor Unificado: usa Combat.computeStrike oficial para 1v1, Equipe, Hordas, Bosses e Quests
  function resolveUnifiedStrike({ attacker, defender, action = "ataque", attackMode = "fisico", oppAction = "ataque", activeSkill = null, scenario = "aberto", mult = 1.0, logs = [] }) {
    const atk = toCanonicalFighter(attacker, attacker?.name || "Atacante");
    const def = toCanonicalFighter(defender, defender?.name || "Defensor");
    const Combat = window.MVLife?.Combat;

    let res;
    if (Combat && typeof Combat.computeStrike === "function") {
      res = Combat.computeStrike({
        attacker: atk,
        defender: def,
        action,
        attackMode,
        oppAction,
        activeSkill,
        reactionMode: oppAction === "defesa" ? "recuar" : "frente",
        scenario,
        useWeakpoint: false,
        spMode: "",
        arrowMod: 0,
        pgMult: mult,
        defMult: 1
      });
    } else {
      const dmg = Math.max(8, Math.round(((atk.pg || 45) * 0.58 * mult) - (Number(defender?.def || 0) * 0.6)));
      res = { dmgReal: dmg, dmgPct: Number(((dmg / Math.max(1, def.hpMax)) * 100).toFixed(1)), pg: atk.pg || 45, summary: `⚔️ ${atk.name} atingiu ${def.name} (-${dmg} HP)` };
    }

    const finalDmg = absorbWithBarrier(defender, Math.max(1, Math.round(res.dmgReal || 0)), logs);
    defender.hp = Math.max(0, Number(defender.hp || 0) - finalDmg);
    if (defender.hp <= 0) defender.alive = false;

    // Sincroniza NX gasto no atacante real (quando aplicável)
    if (typeof attacker.nexus === "number") attacker.nexus = atk.nexus;

    // Aplica status de habilidades que carregam bleed / guard_break / zone / barrier
    if (activeSkill?.statusEffect) {
      applyStatus(activeSkill.statusEffect.self ? attacker : defender, activeSkill.statusEffect);
    }

    runHooks("onAfterStrike", { attacker, defender, dmgReal: finalDmg, activeSkill, logs });
    return { ...res, dmgReal: finalDmg };
  }

  return {
    getSkillNxCost, hydrateFighter, hydrateCombatState, tickCooldowns,
    registerBonusAction, getAvailableBonusActions, executeBonusAction, runEnemyBonusAction, renderBonusActionsHtml,
    registerHook, runHooks, applyStatus, hasStatus, absorbWithBarrier, tickStatuses,
    toCanonicalFighter, resolveUnifiedStrike
  };
})();
