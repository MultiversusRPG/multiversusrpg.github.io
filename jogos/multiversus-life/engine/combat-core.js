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
      desc: "Recupera +18% HP na hora e estabiliza sua postura (1x por batalha).",
      isUnlocked: () => true,
      execute: (combat) => {
        const p = hydrateFighter(combat.player);
        const heal = Math.max(12, Math.round(p.hpMax * 0.18));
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
      desc: "Requer Exp ≥ 30: revela +25% Info do alvo e garante +1▲ de postura nesta rodada.",
      isUnlocked: (run) => Number(run?.stats?.experiencia || 0) >= 30 || run?.classId === "estrategista",
      execute: (combat) => {
        const p = hydrateFighter(combat.player);
        p.infoKnown = Math.min(100, (p.infoKnown || 30) + 25);
        if (combat.rivalRef) combat.rivalRef.infoKnown = Math.min(100, (combat.rivalRef.infoKnown || 30) + 25);
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 1);
        pushPendingEffect(combat, "player", { name: "Leitura de Combate", effectType: "buff", source: "Ação Bônus", context: "+1▲ postura e +25% Info nesta rodada" });
        return "🔍 [Leitura de Combate] Brechas mapeadas (+25% Info e +1▲ postura nesta rodada)!";
      }
    },
    {
      id: "core_nexus_surge",
      icon: "⚡",
      label: "Sobrecarga de Nexus",
      costMana: 20,
      cooldown: 2,
      desc: "Requer Arc ≥ 35 ou Arcanista: +10 NX imediato e +1▲ nas técnicas desta rodada.",
      isUnlocked: (run) => Number(run?.stats?.arcanismo || 0) >= 35 || run?.classId === "arcanista",
      execute: (combat) => {
        const p = hydrateFighter(combat.player);
        p.nexus = Math.min(p.nexusMax, p.nexus + 10);
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 1);
        pushPendingEffect(combat, "player", { name: "Sobrecarga de Nexus", effectType: "buff", source: "Ação Bônus", context: "+1▲ postura e +10 NX nesta rodada" });
        return "⚡ [Sobrecarga de Nexus] Fluxo acelerado (+10 NX e +1▲ postura nesta rodada)!";
      }
    },
    {
      id: "core_guard_break",
      icon: "🛡️",
      label: "Postura Quebra-Guarda",
      costMana: 18,
      cooldown: 2,
      desc: "Requer Atl ≥ 35 ou Berserker/Vanguarda: reduz -20% Def do inimigo nesta rodada.",
      isUnlocked: (run) => Number(run?.stats?.atletismo || 0) >= 35 || ["berserker", "vanguarda"].includes(run?.classId),
      execute: (combat) => {
        const e = hydrateFighter(combat.enemy);
        e.def = Math.max(0, Math.round((e.def || 8) * 0.8));
        combat.pendingEnemyArrow = Math.max(-3, (Number(combat.pendingEnemyArrow) || 0) - 1);
        pushPendingEffect(combat, "enemy", { name: "Postura Quebra-Guarda", effectType: "debuff", source: "Ação Bônus", context: "-1▼ postura e -20% Def nesta rodada" });
        return `🛡️ [Postura Quebra-Guarda] A defesa de ${e.name} rachou (-20% Def e -1▼ postura)!`;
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

  return {
    getSkillNxCost, hydrateFighter, hydrateCombatState, tickCooldowns,
    registerBonusAction, getAvailableBonusActions, executeBonusAction, renderBonusActionsHtml
  };
})();
