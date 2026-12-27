window.MVLife = window.MVLife || {};

window.MVLife.PvE = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const RANK_LADDER = ["C", "C+", "B", "B+", "A", "A+", "S", "SS", "MV"];

  function upgradeRank(curRank) {
    const idx = RANK_LADDER.indexOf(String(curRank || "B").toUpperCase());
    if (idx === -1) return "B+";
    return RANK_LADDER[Math.min(RANK_LADDER.length - 1, idx + 1)];
  }

  function xpNeededForLevel(lvl) {
    return 95 + (Math.max(1, lvl) - 1) * 75;
  }

  // Inicializa 18 criaturas distribuídas pelas 9 áreas + 1 Mini-Boss + 1 Boss (separados!)
  function initPveMapState(state, packH) {
    const data = packH || window.MVLife._PACK_H;
    if (!state || !data || state.pveWorld) return state;

    const map = state.adventureMap || state.mapAreas || [];
    const zoneNames = map.map((z) => z.name);
    const creaturesByZone = {};
    zoneNames.forEach((z) => { creaturesByZone[z] = []; });

    // 18 criaturas distribuídas aleatoriamente entre os 9 locais
    for (let i = 0; i < 18; i++) {
      const zObj = map[i % map.length] || pick(map);
      if (!zObj) continue;
      // Mistura distribuição para que algumas zonas tenham 1, outras 2 ou 3 criaturas
      const targetObj = Math.random() < 0.65 ? pick(map) : zObj;
      const pool = data.minionsByUniverse?.[targetObj.universe] || data.minionsByUniverse?.["Lobby Original"] || [];
      if (!pool.length) continue;
      const tpl = pick(pool);
      creaturesByZone[targetObj.name].push({
        uid: `mob_${i}_${Date.now()}`,
        id: tpl.id,
        name: tpl.name,
        icon: tpl.icon || "👾",
        tier: tpl.tier || "medio",
        hp: tpl.hp,
        hpMax: tpl.hp,
        pg: tpl.pg,
        def: tpl.tier === "forte" ? 6 : 2,
        xp: tpl.xp,
        uni: tpl.uni,
        alive: true
      });
    }

    // 1 Mini-Boss e 1 Boss em zonas SEPARADAS (e longe do spawn inicial do jogador se possível)
    const nonStart = zoneNames.filter((n) => n !== state.currentZone);
    const shuffled = (nonStart.length >= 2 ? nonStart : zoneNames).slice().sort(() => Math.random() - 0.5);
    const mbTpl = pick(data.miniBosses || []);
    const bTpl = pick(data.bosses || []);

    const miniBoss = mbTpl ? {
      uid: "pve_miniboss",
      kind: "miniboss",
      ...mbTpl,
      hpMax: mbTpl.hp,
      zone: shuffled[0] || zoneNames[0],
      alive: true,
      defeatedBy: null
    } : null;

    const boss = bTpl ? {
      uid: "pve_boss",
      kind: "boss",
      ...bTpl,
      hpMax: bTpl.hp,
      zone: shuffled[1] || shuffled[0] || zoneNames[0],
      alive: true,
      defeatedBy: null
    } : null;

    state.pveWorld = {
      creaturesByZone,
      miniBoss,
      boss,
      killsTotal: 0,
      miniBossKilled: false,
      bossKilled: false,
      lastCoalitionDay: 0
    };
    state.lobbyLevel = state.lobbyLevel || 1;
    state.lobbyXp = state.lobbyXp || 0;
    state.pendingLevelUps = state.pendingLevelUps || 0;
    return state;
  }

  function ensurePveState(state) {
    if (!state.pveWorld) {
      const fallbackH = window.MVLife._PACK_H && window.MVLife._PACK_H.bosses ? window.MVLife._PACK_H : {
        minionsByUniverse: { "Lobby Original": [{ id: "m_fb", name: "Sentinela da CPJAUR", icon: "🛰️", tier: "medio", hp: 74, pg: 32, xp: 30, uni: 12 }] },
        miniBosses: [{ id: "mb_fb", name: "O Coveiro (Centauro da Ruína)", icon: "🐎", hp: 210, pg: 62, def: 12, xp: 115, uni: 35, skills: [{ name: "Vala Comum", mult: 1.4, aoe: false, log: "Golpe pesado!" }], dropItem: { id: "it_mb_fb", name: "Pá Espectral", icon: "⛏️", rarity: "A", pg: 14, hp: 20, desc: "+14 PG, +20 HP" } }],
        bosses: [{ id: "b_fb", name: "Parabellumdramon", icon: "🐉", hp: 330, pg: 82, def: 15, xp: 240, uni: 75, skills: [{ name: "Arsenal Vivo", mult: 1.42, aoe: true, log: "Barragem total!" }], dropItem: { id: "it_b_fb", name: "Canhão-Escama MV", icon: "🔥", rarity: "MV", pg: 26, hp: 30, desc: "+26 PG, +30 HP" } }]
      };
      initPveMapState(state, fallbackH);
    }
    if (!state.pveWorld && window.MVLife._PACK_H) initPveMapState(state, window.MVLife._PACK_H);
    if (!state.lobbyLevel) state.lobbyLevel = 1;
    if (state.lobbyXp === undefined) state.lobbyXp = 0;
    if (state.pendingLevelUps === undefined) state.pendingLevelUps = 0;
    return state.pveWorld;
  }

  // Radar de distância: Mini-Boss (<= 1 zona) e Boss (<= 2 zonas)
  function getRadarAlerts(state) {
    const pw = ensurePveState(state);
    if (!pw) return { miniDist: 99, bossDist: 99, alerts: [] };
    const map = state.adventureMap || state.mapAreas || [];
    const myIdx = map.findIndex((z) => z.name === state.currentZone);
    const alerts = [];

    let miniDist = 99;
    if (pw.miniBoss?.alive) {
      const mbIdx = map.findIndex((z) => z.name === pw.miniBoss.zone);
      if (myIdx >= 0 && mbIdx >= 0) miniDist = Math.abs(myIdx - mbIdx);
      if (miniDist <= 1) {
        const hpPct = Math.round((pw.miniBoss.hp / Math.max(1, pw.miniBoss.hpMax)) * 100);
        alerts.push({
          kind: "miniboss",
          dist: miniDist,
          text: miniDist === 0
            ? `⚠️ MINI-BOSS AQUI (${pw.miniBoss.zone}): ${pw.miniBoss.icon} ${pw.miniBoss.name} (${hpPct}% HP • Drop Item A)!`
            : `📡 [Radar 1 Zona] Presença de Mini-Boss detectada em ${pw.miniBoss.zone}: ${pw.miniBoss.icon} ${pw.miniBoss.name} (${hpPct}% HP)!`
        });
      }
    }

    let bossDist = 99;
    if (pw.boss?.alive) {
      const bIdx = map.findIndex((z) => z.name === pw.boss.zone);
      if (myIdx >= 0 && bIdx >= 0) bossDist = Math.abs(myIdx - bIdx);
      if (bossDist <= 2) {
        const hpPct = Math.round((pw.boss.hp / Math.max(1, pw.boss.hpMax)) * 100);
        alerts.push({
          kind: "boss",
          dist: bossDist,
          text: bossDist === 0
            ? `☠️ BOSS DO LOBBY AQUI (${pw.boss.zone}): ${pw.boss.icon} ${pw.boss.name} (${hpPct}% HP • Drop Item MV + 1 Selo)!`
            : `🚨 [Aura de Boss — ${bossDist} zona(s)] Pressão esmagadora vinda de ${pw.boss.zone}: ${pw.boss.icon} ${pw.boss.name} (${hpPct}% HP)!`
        });
      }
    }
    return { miniDist, bossDist, alerts };
  }

  // NPCs da Guerra também desgastam criaturas, Mini-Boss e Boss nos bastidores (permite last-hit!)
  function tickNpcPveActivity(state) {
    const pw = ensurePveState(state);
    if (!pw) return;
    const aliveRivals = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    if (!aliveRivals.length) return;

    // Chance de um rival desgastar o Mini-Boss ou Boss se estiver na mesma zona
    [pw.miniBoss, pw.boss].forEach((b) => {
      if (!b || !b.alive) return;
      const fighterHere = aliveRivals.find((r) => r.zone === b.zone);
      if (fighterHere && Math.random() < 0.45) {
        const chipDmg = rnd(22, 52);
        b.hp = Math.max(12, b.hp - chipDmg); // Deixa ferido para o jogador poder caçar!
        const hpPct = Math.round((b.hp / Math.max(1, b.hpMax)) * 100);
        const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(fighterHere) : fighterHere.name;
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: state.phase === "cycles" ? `Ano ${state.cycle || 1}` : `Dia ${state.day || 1}`,
          text: `💥 [Combate PvE na Arena] ${lbl} trocou golpes contra ${b.name} em ${b.zone} e recuou! O chefe ficou com ${hpPct}% HP (sem regeneração)!`,
          chips: [`${b.kind === "boss" ? "Boss" : "Mini-Boss"} ${hpPct}% HP`]
        });
      }
    });
  }

  // Concede XP e detecta Level Up
  function grantXp(state, amount, reason = "") {
    ensurePveState(state);
    if (!amount || amount <= 0) return false;
    state.lobbyXp = (state.lobbyXp || 0) + amount;
    let leveled = false;
    while (state.lobbyXp >= xpNeededForLevel(state.lobbyLevel)) {
      state.lobbyXp -= xpNeededForLevel(state.lobbyLevel);
      state.lobbyLevel += 1;
      state.pendingLevelUps = (state.pendingLevelUps || 0) + 1;
      leveled = true;
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: state.phase === "cycles" ? `Ano ${state.cycle || 1}` : `Dia ${state.day || 1}`,
        text: `🌟 [LEVEL UP! Nível ${state.lobbyLevel}] ${reason ? reason + " — " : ""}Você atingiu o Nível ${state.lobbyLevel} no Lobby! Abra a tela de Level Up para treinar e evoluir 1 Skill!`,
        chips: [`Nível ${state.lobbyLevel}`, "Level Up Disponível!"]
      });
    }
    return leveled;
  }

  function getLevelUpAvailability(state) {
    if (!state) return { ok: false, msg: "Run indisponível para aplicar o Level Up." };
    const pendingLevelUps = Number(state.pendingLevelUps);
    if (!Number.isFinite(pendingLevelUps) || pendingLevelUps <= 0) return { ok: false, msg: "Nenhum Level Up pendente." };
    if (state.pendingEvent || (Array.isArray(state.pendingEventQueue) && state.pendingEventQueue.length)) {
      return { ok: false, msg: "Resolva os eventos pendentes antes de aplicar o Level Up." };
    }
    if (!["cycles", "adventure_day", "adventure_night"].includes(state.phase) || state.activeCombat || state.activePve) {
      return { ok: false, msg: "Conclua o combate e retorne à Guerra antes de aplicar o Level Up." };
    }
    return { ok: true, msg: "" };
  }

  // Aplica a escolha da Tela de Level Up (Treino de Atributo + Melhoria de 1 Skill até teto MV)
  function applyLevelUpChoice(state, attrChoice, skillTarget) {
    const availability = getLevelUpAvailability(state);
    if (!availability.ok) return availability;
    ensurePveState(state);
    state.pendingLevelUps -= 1;

    const s = state.stats || (state.stats = {});
    const add = (k, v) => {
      const current = Number(s[k]);
      s[k] = Math.min(140, (Number.isFinite(current) ? current : 0) + v);
    };
    let attrLog = "";
    if (attrChoice === "arcanismo") { add("arcanismo", 9); add("vontade", 4); attrLog = "+9 Arc, +4 Von"; }
    else if (attrChoice === "atletismo") { add("atletismo", 9); add("vontade", 4); attrLog = "+9 Atl, +4 Von"; }
    else if (attrChoice === "experiencia") { add("experiencia", 9); add("vontade", 4); attrLog = "+9 Exp, +4 Von"; }
    else if (attrChoice === "vontade") { add("vontade", 10); add("arcanismo", 3); attrLog = "+10 Von, +3 Arc"; }
    else { add("arcanismo", 4); add("atletismo", 4); add("experiencia", 4); add("vontade", 4); attrLog = "+4 em todos"; }

    // Reflete ganho imediato na ficha de combate da guerra!
    if (state.fighter) {
      const f = state.fighter;
      const hpMax = Number(f.hpMax);
      const nexusMax = Number(f.nexusMax);
      const hp = Number(f.hp);
      const nexus = Number(f.nexus);
      const pg = Number(f.pg);
      f.hpMax = Math.max(0, Number.isFinite(hpMax) ? hpMax : 100) + 14;
      f.hp = Math.min(f.hpMax, Math.max(0, Number.isFinite(hp) ? hp : 50) + 20);
      f.nexusMax = Math.max(0, Number.isFinite(nexusMax) ? nexusMax : 50) + 8;
      f.nexus = Math.min(f.nexusMax, Math.max(0, Number.isFinite(nexus) ? nexus : 20) + 12);
      f.pg = (Number.isFinite(pg) ? pg : 40) + 6;
    }

    // Melhoria de 1 Skill (Ativa / Passiva sobe Rank até MV; Técnica sobe Maestria!)
    let skillLog = "Nenhuma skill selecionada";
    if (skillTarget) {
      const [kind, idxStr] = skillTarget.split(":");
      const idx = Number(idxStr);
      if (kind === "active" && state.acquiredActives?.[idx]) {
        const a = state.acquiredActives[idx];
        const nextR = upgradeRank(a.rank);
        a.rank = nextR;
        a.bonusPg = (a.bonusPg || 18) + 4;
        skillLog = `⚡ Ativa ${a.name} → Rank ${nextR} (+4 PG)`;
      } else if (kind === "passive" && state.acquiredPassives?.[idx]) {
        const p = state.acquiredPassives[idx];
        const nextR = upgradeRank(p.rank);
        p.rank = nextR;
        p.pg = (p.pg || 5) + 4;
        if (state.fighter) state.fighter.pg += 4;
        skillLog = `✨ Passiva ${p.name} → Rank ${nextR} (+4 PG)`;
      } else if (kind === "tech" && state.techniques?.[idx]) {
        const t = state.techniques[idx];
        t.mastery = Math.min(3, (t.mastery || 1) + 1);
        t.prof = t.profMax || 4;
        if (state.fighter) state.fighter.pg += 4;
        skillLog = `📘 Técnica ${t.name} → Grau ${t.mastery}/3 (+4 PG)`;
      }
    }

    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: state.phase === "cycles" ? `Ano ${state.cycle || 1}` : `Dia ${state.day || 1}`,
      text: `⬆️ [Level Up Concluído • Nv.${state.lobbyLevel}] Treino (${attrLog}) + Melhoria (${skillLog})!`,
      chips: [`Nv.${state.lobbyLevel}`, skillLog]
    });
    return { ok: true };
  }

  // Monta equipe aliada disponível para Combate em Equipe (Pacto ativo + Meu Sequestrado + Coalizão)
  function collectTeamAllies(state, includeCoalition = false) {
    const allies = [];
    if (state.kidnappedAlly?.alive && state.kidnappedAlly.fighter) {
      allies.push({
        id: "ally_kidnapped",
        name: state.kidnappedAlly.name + " (Sequestrado)",
        hp: state.kidnappedAlly.fighter.hp,
        hpMax: state.kidnappedAlly.fighter.hpMax,
        pg: state.kidnappedAlly.fighter.pg || 42,
        ref: state.kidnappedAlly.fighter,
        isKidnapped: true
      });
    }
    const pactAllies = (state.rivals || []).filter((r) => r.alive && !r.surrendered && (r.allied || r.relationType === "amante" || r.relationType === "camarada"));
    pactAllies.slice(0, 2).forEach((r) => {
      if (r.fighter || r.hpMax) {
        allies.push({
          id: r.id,
          name: r.name + (r.allied ? " (Aliado)" : " (Vínculo)"),
          hp: (r.fighter || r).hp,
          hpMax: (r.fighter || r).hpMax,
          pg: (r.fighter || r).pg || 48,
          ref: r.fighter,
          rivalObj: r
        });
      }
    });
    if (includeCoalition) {
      const extra = (state.rivals || []).filter((r) => r.alive && !r.surrendered && !allies.some((a) => a.id === r.id)).slice(0, 2);
      extra.forEach((r) => {
        if (r.fighter || r.hpMax) {
          allies.push({
            id: r.id,
            name: (window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(r) : r.name) + " (Coalizão)",
            hp: (r.fighter || r).hp,
            hpMax: (r.fighter || r).hpMax,
            pg: (r.fighter || r).pg || 50,
            ref: r.fighter,
            rivalObj: r
          });
        }
      });
    }
    return allies;
  }

  // Inicia combate PvE / Multi-Inimigo / Equipe (mode: "minions" | "miniboss" | "boss" | "passage" | "coalition")
  function startPveEncounter(state, mode, options = {}) {
    const pw = ensurePveState(state);
    if (!pw || !state.fighter) return { ok: false, msg: "Combate PvE indisponível." };

    let enemies = [];
    let title = "Combate PvE";
    let kind = mode;
    let sourceRef = null;

    if (mode === "minions") {
      const list = (pw.creaturesByZone?.[state.currentZone] || []).filter((m) => m.alive);
      if (!list.length) return { ok: false, msg: "Nenhuma criatura restante nesta zona." };
      // Engaja de 1 até 3 minions ao mesmo tempo (valoriza ataques em área!)
      enemies = list.slice(0, Math.min(3, list.length));
      title = `Horda de ${state.currentZone} (${enemies.length} inimigo${enemies.length > 1 ? "s" : ""})`;
    } else if (mode === "miniboss") {
      if (!pw.miniBoss?.alive || pw.miniBoss.zone !== state.currentZone) return { ok: false, msg: "O Mini-Boss não está vivo nesta zona." };
      enemies = [pw.miniBoss];
      sourceRef = pw.miniBoss;
      title = `MINI-BOSS: ${pw.miniBoss.icon} ${pw.miniBoss.name}`;
    } else if (mode === "boss") {
      if (!pw.boss?.alive || pw.boss.zone !== state.currentZone) return { ok: false, msg: "O Boss não está vivo nesta zona." };
      enemies = [pw.boss];
      sourceRef = pw.boss;
      title = `BOSS DO LOBBY: ${pw.boss.icon} ${pw.boss.name}`;
    } else if (mode === "passage") {
      const zObj = (state.adventureMap || state.mapAreas || []).find((z) => z.name === state.currentZone);
      const pool = window.MVLife._PACK_H?.minionsByUniverse?.[zObj?.universe] || window.MVLife._PACK_H?.minionsByUniverse?.["Lobby Original"] || [];
      const count = rnd(1, 2);
      for (let i = 0; i < count; i++) {
        const tpl = pick(pool);
        enemies.push({ uid: `pass_${i}_${Date.now()}`, ...tpl, hpMax: tpl.hp, def: 3, alive: true });
      }
      title = `Emboscada de Passagem (${enemies.length} criaturas)`;
    } else if (mode === "coalition" && options.targetRival) {
      const rv = options.targetRival;
      enemies = [{
        uid: rv.id,
        kind: "coalition_boss",
        name: (rv.name || "Ameaça Hedionda") + " (Alvo da Coalizão)",
        icon: "🩸",
        hp: rv.fighter?.hp || 180,
        hpMax: rv.fighter?.hpMax || 180,
        pg: Math.round((rv.fighter?.pg || 65) * 1.15),
        def: rv.fighter?.defense || 10,
        xp: 140,
        uni: 45,
        alive: true,
        rivalRef: rv,
        skills: [{ name: "Contra-Ataque Desesperado", mult: 1.35, aoe: true, log: "O alvo dispara um golpe em área contra toda a coalizão!" }]
      }];
      title = `COALIZÃO COLETIVA vs ${rv.name}`;
    }

    if (!enemies.length) return { ok: false, msg: "Sem inimigos disponíveis." };

    const allies = options.withTeam ? collectTeamAllies(state, Boolean(options.isCoalition)) : [];
    const introLogs = [`⚔️ ${title} iniciado! (Criaturas não regeneram e não recuam.)`];
    if (allies.length) introLogs.push(`🤝 Combate em Equipe! Lutando ao seu lado: ${allies.map((a) => a.name).join(", ")}.`);

    state.activePve = {
      kind,
      title,
      round: 1,
      enemies,
      allies,
      sourceRef,
      targetIdx: 0,
      finished: false,
      outcome: null,
      logs: introLogs
    };
    state.phase = "pve_combat";
    return { ok: true };
  }

  // Executa 1 turno no Combate PvE Multi-Alvo / Equipe
  function stepPveTurn(state, actionType, activeIdx = -1, targetIdx = 0) {
    const cb = state.activePve;
    const f = state.fighter;
    if (!cb || cb.finished || !f) return state;

    const logs = [];
    const aliveEnemies = () => cb.enemies.filter((e) => e.alive && e.hp > 0);

    // 1. Recuar com Consequências Reais (Golpe de Oportunidade + Cura parcial do inimigo + NX + Exposição)
    if (actionType === "retreat") {
      const liveNow = aliveEnemies();
      const chaser = liveNow.slice().sort((a, b) => (b.pg || 30) - (a.pg || 30))[0];
      let oppDmg = 0;
      if (chaser) {
        const raw = Math.max(8, Math.round((chaser.pg || 35) * 0.36) - Math.round((f.defense || 6) * 0.35));
        oppDmg = window.MVLife?.CombatCore?.absorbWithBarrier ? window.MVLife.CombatCore.absorbWithBarrier(f, raw, logs) : raw;
        f.hp = Math.max(1, (f.hp || 1) - oppDmg);
      }
      // Inimigos vivos recuperam 15% do HP Máximo ao perderem pressão
      liveNow.forEach((en) => {
        const heal = Math.max(8, Math.round((en.hpMax || en.hp || 100) * 0.15));
        en.hp = Math.min(en.hpMax || en.hp, en.hp + heal);
      });
      const nxLoss = Math.min(f.nexus || 0, Math.max(6, Math.round((f.nexus || 0) * 0.15)));
      f.nexus = Math.max(0, (f.nexus || 0) - nxLoss);
      if (state.day) state.playerExposure = Math.min(100, (state.playerExposure || 0) + 18);

      cb.finished = true;
      cb.outcome = "retreat";
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: state.day ? `Dia ${state.day}` : `Ano ${state.cycle || 1}`,
        text: `🏃 [Fuga Sob Pressão — ${cb.title}] Você recuou, mas sofreu -${oppDmg} HP de golpe de oportunidade, perdeu -${nxLoss} NX${state.day ? " (+18% Exposição)" : ""} e o inimigo recuperou parte do fôlego (+15% HP).`,
        chips: ["Fuga Custosa", `-${oppDmg} HP`]
      });
      const retP = cb.returnPhase || "adventure_day";
      state.activePve = null;
      state.phase = retP;
      return state;
    }

    // 2. Ação do Jogador (Básico / Ativa Single ou AoE / Defender)
    const live = aliveEnemies();
    const chosenTarget = cb.enemies[targetIdx]?.alive ? cb.enemies[targetIdx] : live[0];
    /* PVE_TACTICAL_V3 */
    let defStance = false;
    let counterStance = false;

    if (actionType === "counter") {
      counterStance = true;
      defStance = true;
      const recNx = Math.min((f.nexusMax || 60) - (f.nexus || 0), 6);
      f.nexus = (f.nexus || 0) + recNx;
      logs.push(`⚡ Você entrou em postura de Contra-Ataque (reduz dano recebido e devolve golpe com Quebra-Guarda, +${recNx} NX).`);
    } else if (actionType === "tech") {
      const techList = Array.isArray(state.techniques) ? state.techniques : [];
      const tech = techList[activeIdx] || techList[0];
      if (!tech || cb.usedTechThisFight) {
        logs.push("⚠️ Nenhuma Técnica disponível neste confronto. Usando ataque básico.");
        actionType = "basic";
      } else {
        cb.usedTechThisFight = true;
        const mLvl = Math.max(1, Math.min(3, Number(tech.mastery || 1)));
        const mName = mLvl === 3 ? "Maestria" : (mLvl === 2 ? "Perícia" : "Iniciação");
        const CC = window.MVLife?.CombatCore;
        const fa = tech.freeAction || "";
        if (fa === "heal_emerg" || /cura|regenera/i.test(tech.name || "")) {
          const pct = mLvl === 3 ? 0.24 : (mLvl === 2 ? 0.18 : 0.12);
          const heal = Math.round((f.hpMax || 150) * pct);
          f.hp = Math.min(f.hpMax || 150, (f.hp || 0) + heal);
          logs.push(`✨ [${tech.name} • ${mName}] Você estabilizou +${heal} HP!`);
        } else if (fa === "naruto_kawarimi") {
          const bar = Math.round((f.hpMax || 150) * (mLvl === 3 ? 0.28 : (mLvl === 2 ? 0.22 : 0.16)));
          if (Array.isArray(f.statuses)) f.statuses = f.statuses.filter((s) => s.id !== "bleed" && s.id !== "guard_break");
          CC?.applyStatus?.(f, { id: "barrier", name: "Kawarimi", turns: 2, value: bar });
          logs.push(`🪵 [${tech.name} • ${mName}] Debuffs limpos e Barreira de ${bar} HP erguida!`);
        } else if (fa === "z_zenkai_pulse") {
          if ((f.hp || 0) < (f.hpMax || 150) * 0.5) {
            const gainNx = Math.round((f.nexusMax || 80) * (mLvl === 3 ? 0.28 : (mLvl === 2 ? 0.20 : 0.14)));
            f.nexus = Math.min(f.nexusMax || 80, (f.nexus || 0) + gainNx);
            CC?.applyStatus?.(f, { id: "zone", name: "Zona Zenkai", turns: 2, value: 1 });
            logs.push(`🟠 [${tech.name} • ${mName}] Poder Zenkai despertado (+${gainNx} NX + Zona)!`);
          } else {
            CC?.applyStatus?.(f, { id: "zone", name: "Zona Zenkai", turns: mLvl === 3 ? 3 : 2, value: 1 });
            logs.push(`🟠 [${tech.name} • ${mName}] Zona Zenkai ativada!`);
          }
        } else if (fa === "z_zanzoken" || fa === "op_kenbunshoku") {
          const bar = Math.round((f.hpMax || 150) * (mLvl === 3 ? 0.18 : (mLvl === 2 ? 0.14 : 0.10)));
          CC?.applyStatus?.(f, { id: "barrier", name: tech.name, turns: 2, value: bar });
          logs.push(`👁️ [${tech.name} • ${mName}] Barreira de antecipação (${bar} HP) ativada!`);
        } else if (fa === "naruto_genjutsu_glint" || fa === "bleed_cut") {
          const pct = mLvl === 3 ? 0.10 : (mLvl === 2 ? 0.08 : 0.06);
          if (chosenTarget) CC?.applyStatus?.(chosenTarget, { id: "bleed", name: fa === "naruto_genjutsu_glint" ? "Sangramento Psíquico" : "Sangramento", turns: mLvl === 3 ? 3 : 2, value: pct });
          logs.push(`🩸 [${tech.name} • ${mName}] Sangramento (${Math.round(pct * 100)}%/t) aplicado em ${chosenTarget?.name || "alvo"}!`);
        } else if (fa === "bleach_shunpo_step" || fa === "op_haoshoku_glare" || fa === "cyber_quickhack_breach") {
          if (chosenTarget) CC?.applyStatus?.(chosenTarget, { id: "guard_break", name: "Quebra-Guarda", turns: mLvl === 3 ? 3 : 2, value: 1 });
          if (fa === "op_haoshoku_glare" && mLvl >= 3) CC?.applyStatus?.(f, { id: "zone", name: "Haki do Rei", turns: 2, value: 1 });
          if (fa === "bleach_shunpo_step" && mLvl >= 3) f.nexus = Math.min(f.nexusMax || 80, (f.nexus || 0) + 10);
          logs.push(`💥 [${tech.name} • ${mName}] Quebra-Guarda aplicada em ${chosenTarget?.name || "alvo"}!`);
        } else if (fa === "bleach_kido_bakudo") {
          const gainNx = mLvl === 3 ? 20 : (mLvl === 2 ? 15 : 10);
          f.nexus = Math.min(f.nexusMax || 80, (f.nexus || 0) + gainNx);
          if (chosenTarget) CC?.applyStatus?.(chosenTarget, { id: "guard_break", name: "Selo Bakudō", turns: 2, value: 1 });
          logs.push(`⛓️ [${tech.name} • ${mName}] Selo Bakudō aplicado (+${gainNx} NX + Quebra-Guarda)!`);
        } else if (fa === "cyber_sandevistan_flash") {
          const selfDmg = mLvl >= 3 ? 0 : Math.round((f.hpMax || 150) * (mLvl === 2 ? 0.03 : 0.05));
          if (selfDmg > 0) f.hp = Math.max(1, (f.hp || 1) - selfDmg);
          CC?.applyStatus?.(f, { id: "zone", name: "Sandevistan", turns: mLvl === 3 ? 3 : 2, value: 1 });
          logs.push(`⚡ [${tech.name} • ${mName}] Overclock Sandevistan ativado (${selfDmg > 0 ? `-${selfDmg} HP` : "sem sobrecarga"})!`);
        } else if (fa === "__bleed_cut_handled__") {
          const pct = mLvl === 3 ? 0.10 : (mLvl === 2 ? 0.08 : 0.06);
          if (chosenTarget) CC?.applyStatus?.(chosenTarget, { id: "bleed", name: "Sangramento", turns: mLvl === 3 ? 3 : 2, value: pct });
          logs.push(`🩸 [${tech.name} • ${mName}] Sangramento (${Math.round(pct * 100)}%/t) aplicado em ${chosenTarget?.name || "alvo"}!`);
        } else if (fa === "aegis_pulse") {
          const val = Math.round((f.hpMax || 150) * (mLvl === 3 ? 0.24 : (mLvl === 2 ? 0.18 : 0.12)));
          CC?.applyStatus?.(f, { id: "barrier", name: "Égide Instantânea", turns: 2, value: val });
          logs.push(`🛡️ [${tech.name} • ${mName}] Barreira de ${val} HP condensada!`);
        } else if (fa === "nexus_siphon") {
          const gainNx = mLvl === 3 ? 22 : (mLvl === 2 ? 16 : 10);
          f.nexus = Math.min(f.nexusMax || 80, (f.nexus || 0) + gainNx);
          logs.push(`⚡ [${tech.name} • ${mName}] Sifão restaurou +${gainNx} NX!`);
        } else if (fa === "debuff_rival" || fa === "counter_read" || /quebra|pressao|selo/i.test(tech.name || "")) {
          if (chosenTarget) CC?.applyStatus?.(chosenTarget, { id: "guard_break", name: "Quebra-Guarda", turns: mLvl === 3 ? 3 : 2, value: 1 });
          logs.push(`💥 [${tech.name} • ${mName}] Quebra-Guarda aplicada em ${chosenTarget?.name || "alvo"}!`);
        } else {
          CC?.applyStatus?.(f, { id: "zone", name: "Zona", turns: mLvl === 3 ? 3 : 2, value: 1 });
          CC?.applyStatus?.(f, { id: "barrier", name: "Postura Técnica", turns: 2, value: Math.round((f.hpMax || 150) * (mLvl === 3 ? 0.18 : 0.12)) });
          logs.push(`🔥 [${tech.name} • ${mName}] Zona (+25% PG, +20% penetração) + Barreira ativados!`);
        }
        window.MVLife?.Run?.advanceTechProficiency?.(state, tech, 1);
      }
    } else if (actionType === "defend") {
      defStance = true;
      const recNx = Math.min(f.nexusMax - f.nexus, 10);
      f.nexus += recNx;
      window.MVLife?.CombatCore?.applyStatus?.(f, { id: "barrier", name: "Guarda Fechada", turns: 1, value: Math.round((f.hpMax || 120) * 0.12) });
      logs.push(`🛡️ Você assumiu guarda fechada (-45% dano + Barreira temporária, +${recNx} NX).`);
    } else if (actionType === "active" && state.acquiredActives?.[activeIdx]) {
      const act = state.acquiredActives[activeIdx];
      const cost = act.cost || 10;
      if ((f.nexus || 0) < cost) {
        logs.push(`⚠️ Nexus insuficiente para ${act.name} (precisa de ${cost} NX)! Usando ataque básico.`);
        actionType = "basic";
      } else {
        f.nexus -= cost;
        // Efeito de cura (Energia Reversa)
        if (act.healPct) {
          const heal = Math.round(f.hpMax * act.healPct);
          f.hp = Math.min(f.hpMax, f.hp + heal);
          logs.push(`💚 ${act.name} restaurou +${heal} HP!`);
        }
        const isFullAoe = act.scale === "anti-exercito" || act.aoe;
        const isSplash = act.scale === "anti-fortaleza";
        const targets = (isFullAoe || isSplash) ? live : [chosenTarget].filter(Boolean);
        const CC = window.MVLife?.CombatCore;
        let totalDealt = 0;

        targets.forEach((en, idx) => {
          const mult = isFullAoe ? 0.92 : (isSplash ? (idx === 0 ? 1.0 : 0.72) : 1.0);
          if (CC?.resolveUnifiedStrike) {
            // Recompensa o NX pois resolveUnifiedStrike também gerencia NX quando chamado por alvo
            const nxBefore = f.nexus;
            const strike = CC.resolveUnifiedStrike({ attacker: f, defender: en, action: "ataque", activeSkill: act, scenario: state.currentZone || "aberto", mult, logs });
            f.nexus = nxBefore;
            totalDealt += strike.dmgReal || 0;
          } else {
            const effDef = Math.round((en.def || 0) * (1 - (act.pierce || 0)));
            const dmg = Math.max(8, Math.round((((f.pg || 45) + (act.bonusPg || 18)) * 0.62 + rnd(4, 14)) * mult) - effDef);
            en.hp = Math.max(0, en.hp - dmg);
            if (en.hp <= 0) en.alive = false;
            totalDealt += dmg;
          }
        });
        if (act.nxRefund) f.nexus = Math.min(f.nexusMax, f.nexus + act.nxRefund);
        const avgDmg = Math.round(totalDealt / Math.max(1, targets.length));
        logs.push(`⚡ ${act.name} ${targets.length > 1 ? `(ATAQUE EM ÁREA em ${targets.length} alvos!)` : `em ${(chosenTarget?.name || targets[0]?.name || "alvo")}`} causou ~${avgDmg} de dano/alvo (Total: ${totalDealt})!`);
      }
    }

    if (actionType === "basic" && chosenTarget) {
      const CC = window.MVLife?.CombatCore;
      if (CC?.resolveUnifiedStrike) {
        const strike = CC.resolveUnifiedStrike({ attacker: f, defender: chosenTarget, action: "ataque", attackMode: "fisico", scenario: state.currentZone || "aberto", logs });
        logs.push(`⚔️ Ataque unificado em ${(chosenTarget?.name || targets[0]?.name || "alvo")} causou ${strike.dmgReal} de dano (PG ${strike.pg})${chosenTarget.hp <= 0 ? " (ABATIDO!)" : ""}!`);
      } else {
        f.nexus = Math.max(0, (f.nexus || 0) - 3);
        const dmg = Math.max(8, Math.round((f.pg || 45) * 0.52 + rnd(2, 10)) - (chosenTarget.def || 0));
        chosenTarget.hp = Math.max(0, chosenTarget.hp - dmg);
        if (chosenTarget.hp <= 0) chosenTarget.alive = false;
        logs.push(`⚔️ Ataque em ${(chosenTarget?.name || targets[0]?.name || "alvo")} causou ${dmg} de dano${chosenTarget.hp <= 0 ? " (ABATIDO!)" : ""}!`);
      }
    }

    // 3. Turno dos Aliados da Equipe (se houver combate coletivo)
    (cb.allies || []).filter((a) => a.hp > 0).forEach((al) => {
      const rem = aliveEnemies();
      if (!rem.length) return;
      const t = rem[0];
      const aDmg = Math.max(6, Math.round((al.pg || 42) * 0.42 + rnd(1, 8)) - (t.def || 0));
      t.hp = Math.max(0, t.hp - aDmg);
      if (t.hp <= 0) t.alive = false;
      logs.push(`🤝 ${al.name} golpeou ${t.name} por ${aDmg} de dano${t.hp <= 0 ? " (ABATIDO!)" : ""}!`);
    });

    // 4. Checa Vitória Total
    const stillAlive = aliveEnemies();
    if (!stillAlive.length) {
      cb.finished = true;
      cb.outcome = "win";
      let totalXp = 0;
      let totalUni = 0;
      const pw = state.pveWorld;

      cb.enemies.forEach((en) => {
        totalXp += en.xp || 25;
        totalUni += en.uni || 10;
        if (pw) pw.killsTotal += 1;
        if (en.rivalRef) { en.rivalRef.alive = false; if (en.rivalRef.fighter) en.rivalRef.fighter.hp = 0; }
      });

      state.stats.unidades = (state.stats.unidades || 0) + totalUni;
      const rewards = [`+${totalXp} XP`, `+${totalUni} Uni`];

      // Recompensas especiais de Mini-Boss (Item A) e Boss (Item MV + 1 Selo de Comando!)
      if (cb.kind === "miniboss" && pw?.miniBoss) {
        pw.miniBossKilled = true;
        pw.miniBoss.defeatedBy = state.name;
        const drop = pw.miniBoss.dropItem;
        if (drop) {
          state.acquiredItems = state.acquiredItems || [];
          state.acquiredItems.push(drop);
          if (drop.pg) f.pg += drop.pg;
          if (drop.hp) { f.hpMax += drop.hp; f.hp += drop.hp; }
          if (drop.def) f.defense = (f.defense || 0) + drop.def;
          if (drop.nx) { f.nexusMax += drop.nx; f.nexus += drop.nx; }
          rewards.push(`🏆 Drop Rank A: ${drop.name}`);
        }
        window.MVLife?.Meta?.unlockAchievement?.("pve_miniboss", state.achievementsUnlocked);
      }

      if (cb.kind === "quest_combat" && cb.questOnWin) {
      if (!cb._questCombatPostHeal) {
        cb._questCombatPostHeal = true;
        if (state.fighter) {
          const hpMax = Math.max(1, Number(state.fighter.hpMax || 100));
          const nxMax = Math.max(1, Number(state.fighter.nexusMax || 50));
          const recHp = Math.round(hpMax * 0.08);
          const recNx = Math.round(nxMax * 0.12);
          state.fighter.hp = Math.min(hpMax, Math.round(state.fighter.hp ?? hpMax) + recHp);
          state.fighter.nexus = Math.min(nxMax, Math.round(state.fighter.nexus ?? nxMax) + recNx);
        }
        if (state.stats) {
          state.stats.saude = Math.min(100, Math.round(state.stats.saude ?? 80) + 3);
        }
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: state.phase === "cycles" ? `Ano ${state.cycle || 1}` : `Dia ${state.day || 1}`,
          text: "🩹 [Recuperação Pós-Luta] Após vencer o confronto, você retomou o fôlego (+8% HP, +12% NX, +3 Saúde).",
          chips: ["Recuperação"]
        });
      }
        const ow = cb.questOnWin;
        const qs = window.MVLife?.Quests?.ensureQuestState ? window.MVLife.Quests.ensureQuestState(state) : null;
        if (ow.questAdvance && qs) { qs.activeId = ow.questAdvance.qId; qs.stage = ow.questAdvance.nextStage; rewards.push(`Quest ${qs.stage}/3`); }
        if (ow.questRewards && window.MVLife?.Quests?.applyQuestRewards) {
          rewards.push(...window.MVLife.Quests.applyQuestRewards(state, ow.questRewards));
        }
        if (ow.questFinish && window.MVLife?.Quests?.unlockQuestEndingAchievement) {
          window.MVLife.Quests.unlockQuestEndingAchievement(ow.questFinish.endingId, state.achievementsUnlocked);
        }
        /* PVE_GLOBAL_NEXT_HOOK */
        if (ow.globalNext && qs) {
          if (ow.globalNext.winAll) {
            qs.globalActive = null;
            qs.globalCompleted = qs.globalCompleted || {};
            qs.globalCompleted[ow.globalNext.id] = { endingId: ow.globalNext.endingId || ow.globalNext.id, won: true };
            if (ow.globalNext.endingId) {
              window.MVLife?.Quests?.unlockQuestEndingAchievement?.(ow.globalNext.endingId, state.achievementsUnlocked);
              window.MVLife?.Quests?.unlockEnding?.(ow.globalNext.endingId);
            }
          } else {
            qs.globalActive = { id: ow.globalNext.id, step: ow.globalNext.nextStep || 2 };
          }
        }
        if (ow.globalEnd && qs) qs.globalActive = null;
        if (ow.questFinish && qs) { qs.activeId = null; qs.stage = 0; qs.completed[ow.questFinish.qId] = ow.questFinish; rewards.push(`✦ ${ow.questFinish.label}`); }
        for (const [k, v] of Object.entries(ow.effects || {})) {
          if (k === "unidades") state.stats.unidades = Math.max(0, (state.stats.unidades || 0) + v);
          else if (state.stats[k] !== undefined) state.stats[k] = Math.min(140, Math.max(0, state.stats[k] + v));
        }
        for (const [tk, tv] of Object.entries(ow.temp || {})) {
          state.temperament[tk] = (state.temperament[tk] || 0) + tv;
        }
        const qDrop = cb.enemies[0]?.dropItem;
        if (qDrop) {
          state.acquiredItems = state.acquiredItems || [];
          state.acquiredItems.push(qDrop);
          rewards.push(`🏆 ${qDrop.name}`);
        }
      }
      if (cb.kind === "boss" && pw?.boss) {
        pw.bossKilled = true;
        pw.boss.defeatedBy = state.name;
        // +1 Selo de Comando garantido!
        if (typeof f.systemPoints === "number") f.systemPoints += 1;
        if (typeof state.systemPoints === "number") state.systemPoints += 1;
        rewards.push("+1 Selo de Comando!");

        const drop = pw.boss.dropItem;
        if (drop) {
          state.acquiredItems = state.acquiredItems || [];
          state.acquiredItems.push(drop);
          if (drop.pg) f.pg += drop.pg;
          if (drop.hp) { f.hpMax += drop.hp; f.hp += drop.hp; }
          if (drop.def) f.defense = (f.defense || 0) + drop.def;
          if (drop.nx) { f.nexusMax += drop.nx; f.nexus += drop.nx; }
          rewards.push(`👑 Drop Rank MV: ${drop.name}`);
        }
        window.MVLife?.Meta?.unlockAchievement?.("pve_boss", state.achievementsUnlocked);
      }

      grantXp(state, totalXp, `Vitória em ${cb.title}`);
      state.chronicle.unshift({
        meta: state.phase === "cycles" ? `Ano ${state.cycle || 1}` : `Dia ${state.day || 1}`,
        text: `🏆 [Vitória PvE • ${cb.title}] Todos os alvos foram derrubados! Recompensas: ${rewards.join(" • ")}.`,
        chips: rewards
      });
      cb.logs.unshift(...logs, `🏆 VITÓRIA! ${rewards.join(" • ")}`);
      return state;
    }

    // 5. Contra-Ataque dos Inimigos vivos (dividindo aggro entre Jogador e Aliados da Equipe!)
    stillAlive.forEach((en) => {
      const useSkill = Array.isArray(en.skills) && en.skills.length && Math.random() < 0.45;
      const sk = useSkill ? pick(en.skills) : null;
      const rawDmg = Math.round(((en.pg || 28) * 0.44 + rnd(2, 8)) * (sk?.mult || 1.0));
      const aliveAllies = (cb.allies || []).filter((a) => a.hp > 0);

      if (sk?.aoe) {
        const pDmg = Math.max(4, Math.round((rawDmg - (f.defense || 0) * 0.4) * (defStance ? 0.55 : 1)));
        f.hp = Math.max(0, f.hp - pDmg);
        aliveAllies.forEach((al) => {
          al.hp = Math.max(0, al.hp - Math.round(rawDmg * 0.7));
          if (al.ref) al.ref.hp = al.hp;
        });
        logs.push(`💥 ${en.name} usou ${sk.name}! ${sk.log} (-${pDmg} HP em você${aliveAllies.length ? " e atingiu a equipe" : ""}).`);
      } else {
        // Se tem aliados vivos, 40% de chance do inimigo bater em um aliado em vez do jogador
        if (aliveAllies.length && Math.random() < 0.40) {
          const al = pick(aliveAllies);
          const aDmg = Math.max(4, Math.round(rawDmg * 0.85));
          al.hp = Math.max(0, al.hp - aDmg);
          if (al.ref) al.ref.hp = al.hp;
          if (al.hp <= 0 && al.isKidnapped && state.kidnappedAlly) state.kidnappedAlly.alive = false;
          logs.push(`⚔️ ${en.name} atacou ${al.name} (-${aDmg} HP)${al.hp <= 0 ? " — aliado caiu!" : ""}.`);
        } else {
          const pDmg = Math.max(4, Math.round((rawDmg - (f.defense || 0) * 0.45) * (defStance ? 0.55 : 1)));
          f.hp = Math.max(0, f.hp - pDmg);
          logs.push(`⚔️ ${en.name}${sk ? ` (${sk.name})` : ""} atingiu você causando -${pDmg} HP!`);
        }
      }
    });

    const _ccEnd = window.MVLife?.CombatCore;
    if (_ccEnd?.tickStatuses) {
      _ccEnd.tickStatuses(f, logs);
      stillAlive.forEach((en) => _ccEnd.tickStatuses(en, logs));
    }
    
    if (counterStance && (f.hp || 0) > 0) {
      const cTarget = (chosenTarget && chosenTarget.alive && chosenTarget.hp > 0) ? chosenTarget : aliveEnemies()[0];
      if (cTarget) {
        const cDmg = Math.max(12, Math.round((f.pg || 45) * 0.52) - Math.round((cTarget.def || 0) * 0.35));
        cTarget.hp = Math.max(0, cTarget.hp - cDmg);
        if (cTarget.hp <= 0) cTarget.alive = false;
        window.MVLife?.CombatCore?.applyStatus?.(cTarget, { id: "guard_break", name: "Quebra-Guarda", turns: 2, value: 1 });
        logs.push(`⚡ [Contra-Ataque] Você puniu a investida de ${cTarget.name} com ${cDmg} de dano e aplicou Quebra-Guarda!`);
      }
    }
    cb.round += 1;
    cb.logs.unshift(...logs);

    // 6. Checa derrota do jogador
    if (f.hp <= 0) {
      cb.finished = true;
      cb.outcome = "loss";
      if (!cb._lossLearningXp) {
        cb._lossLearningXp = true;
        const baseXp = (cb.enemies || []).reduce((acc, e) => acc + Number(e?.xp || 60), 0);
        const learnXp = Math.max(20, Math.round(baseXp * 0.25));
        grantXp(state, learnXp, "Lição de Combate");
        cb.logs = cb.logs || [];
        cb.logs.unshift(`📘 [Lição da Derrota] Apesar da queda, a experiência em batalha rendeu +${learnXp} XP!`);
      }
      state.chronicle.unshift({
        meta: state.phase === "cycles" ? `Ano ${state.cycle || 1}` : `Dia ${state.day || 1}`,
        text: `💀 [Derrota em ${cb.title}] Você tombou diante das ameaças da arena...`,
        chips: ["Queda em Combate"]
      });
      state.dead = true;
      state.isDead = true;
      state.phase = "ended";
      state.activePve = null;
    }
    return state;
  }

  // Tela do Combate PvE Multi-Alvo / Equipe

  function renderStatusBadgesHtml(entity) {
    const list = Array.isArray(entity?.statuses) ? entity.statuses.filter((s) => s && (s.turns || 0) > 0) : [];
    if (!list.length) return "";
    const icons = { barrier: "🛡️", bleed: "🩸", guard_break: "💥", zone: "🔥" };
    return '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">' +
      list.map((s) => `<span style="font-size:10.5px;padding:2px 6px;border-radius:999px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.45);color:#bae6fd;">${icons[s.id] || "✦"} ${s.name || s.id} (${s.turns}t)</span>`).join("") +
      '</div>';
  }

  function buildPveCombatHtml(state) {
    const cb = state.activePve;
    const f = state.fighter;
    if (!cb || !f) return "";
    const playerHp = window.MVLife.Stats.getCombatHpDisplay(f);

    const enemyCards = cb.enemies.map((en, idx) => {
      const pct = Math.max(0, Math.round((en.hp / Math.max(1, en.hpMax)) * 100));
      const sel = idx === (cb.targetIdx || 0) && en.alive;
      return `<div class="pve-enemy-card ${en.alive ? "" : "dead"} ${sel ? "selected" : ""}" data-pve-target="${idx}">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${en.icon || "👾"} ${en.name}</strong>
          <small style="color:${en.alive ? "#fda4af" : "#64748b"};">${en.alive ? `${en.hp}/${en.hpMax} HP` : "ABATIDO"}</small>
        </div>
        <div class="align-track" style="height:6px;margin-top:5px;"><div class="align-fill" style="width:${pct}%;background:#fb7185;"></div></div>
      </div>`;
    }).join("");

    const alliesBar = (cb.allies || []).length
      ? `<div class="pve-allies-bar">🤝 Equipe: ${cb.allies.map((a) => `<span>${a.name} (${a.hp > 0 ? Math.round((a.hp / Math.max(1, a.hpMax)) * 100) + "% HP" : "💀"})</span>`).join(" • ")}</div>`
      : "";

    const actBtns = (state.acquiredActives || []).map((a, idx) => {
      const isAoe = a.scale === "anti-exercito" || a.scale === "anti-fortaleza" || a.aoe;
      return `<button type="button" class="btn btn-purple" data-pve-act="active:${idx}" ${(f.nexus || 0) < (a.cost || 10) ? "disabled" : ""}>
        ${a.icon || "⚡"} ${a.name} (${a.cost || 10} NX)${isAoe ? " • 🌊 AoE" : ""}
      </button>`;
    }).join("");

    return `
      <div class="side-card" style="border-color:#fb7185;background:linear-gradient(155deg, rgba(24,10,24,0.96), rgba(5,9,20,0.98));">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <span class="beta-badge">RODADA ${cb.round} • ${cb.title}</span>
          <small style="color:#86efac;">Você: HP ${playerHp.hp}/${playerHp.hpMax} • NX ${f.nexus}/${f.nexusMax}${renderStatusBadgesHtml(f)}</small>
        </div>
        ${alliesBar}
        <div class="pve-enemy-grid">${enemyCards}</div>
        ${cb.finished ? `
          <button type="button" id="btn-pve-finish" class="title-birth-btn" style="margin-top:12px;">✔ Coletar Recompensas &amp; Voltar ao Mapa</button>
        ` : `
          <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:12px;">
            <button type="button" class="btn btn-cyan" data-pve-act="basic">⚔️ Ataque Básico (Alvo)</button>
            <button type="button" class="btn btn-green" data-pve-act="defend">🛡️ Defender (+10 NX)</button>
        <button type="button" class="btn btn-purple" data-pve-act="counter">⚡ Contra-Ataque (+6 NX)</button>
        ${(!cb.usedTechThisFight && Array.isArray(state.techniques) && state.techniques.length) ? state.techniques.slice(0, 2).map((t, ti) => `<button type="button" class="btn btn-amber" data-pve-act="tech" data-pve-idx="${ti}">🔥 Técnica: ${t.name}</button>`).join("") : ""}
            ${actBtns}
            <button type="button" class="btn" data-pve-act="retreat" title="Sai vivo e mantém o dano já causado salvo nos inimigos!">🏃 Recuar (Parcelar Luta)</button>
          </div>
        `}
        <div class="pve-log-box">${cb.logs.slice(0, 8).map((l) => `<div>• ${l}</div>`).join("")}</div>
      </div>`;
  }

  // Modal de LEVEL UP (Escolhe Treino + 1 Skill para melhorar em 1 nível até MV)
  function buildLevelUpModalHtml(state) {
    const availability = getLevelUpAvailability(state);
    if (!availability.ok) {
      return `<p class="lvlup-feedback" role="status">${availability.msg}</p><button type="button" id="btn-lvlup-cancel" class="btn">Fechar</button>`;
    }
    const skills = [
      ...(state.acquiredActives || []).map((a, i) => ({ val: `active:${i}`, label: `⚡ Ativa: ${a.name} (Rank ${a.rank || "B"} → ${upgradeRank(a.rank)})` })),
      ...(state.acquiredPassives || []).map((p, i) => ({ val: `passive:${i}`, label: `✨ Passiva: ${p.name} (Rank ${p.rank || "B"} → ${upgradeRank(p.rank)})` })),
      ...(state.techniques || []).filter((t) => (t.mastery || 1) < 3).map((t, i) => ({ val: `tech:${i}`, label: `📘 Técnica: ${t.name} (Grau ${t.mastery || 1} → ${(t.mastery || 1) + 1})` }))
    ];

    return `
      <span class="beta-badge">LEVEL UP NO LOBBY • NÍVEL ${state.lobbyLevel}</span>
      <h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:8px 0 6px;">🌟 Evolução de Combate (+14 HP, +8 NX, +6 PG)</h3>
      <p style="font-size:12px;color:var(--text-soft);margin-bottom:10px;">Escolha <b>1 ciclo de treinamento</b> e <b>1 habilidade</b> para subir de grau (teto: <b>MV</b>):</p>
      <label class="fld" style="margin-bottom:10px;">1. Ciclo de Treinamento
        <select id="lvlup-attr">
          <option value="equilibrado">⚖️ Equilibrado (+4 em todos os atributos)</option>
          <option value="arcanismo">🔮 Treino Mágico (+9 Arcanismo, +4 Vontade)</option>
          <option value="atletismo">💪 Treino Físico (+9 Atletismo, +4 Vontade)</option>
          <option value="experiencia">📚 Estudo Tático (+9 Experiência, +4 Vontade)</option>
          <option value="vontade">🔥 Foco de Vontade (+10 Vontade, +3 Arcanismo)</option>
        </select>
      </label>
      <label class="fld" style="margin-bottom:14px;">2. Habilidade para Evoluir (+1 Nível • Teto MV)
        <select id="lvlup-skill">
          ${skills.length ? skills.map((s) => `<option value="${s.val}">${s.label}</option>`).join("") : `<option value="">(Sem skills ainda — aplica bônus direto)</option>`}
        </select>
      </label>
      <p id="lvlup-feedback" class="lvlup-feedback" role="status" aria-live="polite" hidden></p>
      <div style="display:flex;gap:8px;">
        <button type="button" id="btn-lvlup-cancel" class="btn">Depois</button>
        <button type="button" id="btn-lvlup-confirm" class="btn btn-green" style="flex:1;">✦ Confirmar Level Up ✦</button>
      </div>`;
  }

  // Painel PvE acoplado no Mapa da Guerra (Radar, XP/Level, Criaturas da Zona, Mini-Boss, Boss & Coalizão)
  function buildPveDashboardHtml(state) {
    if (!state || state.phase === "cycles" || (state.warPeriod === "dia0" && !state.warTutorialDone)) return "";
    const pw = ensurePveState(state);
    if (!pw) return "";

    const radar = getRadarAlerts(state);
    const zoneMobs = (pw.creaturesByZone?.[state.currentZone] || []).filter((m) => m.alive);
    const mbHere = pw.miniBoss?.alive && pw.miniBoss.zone === state.currentZone;
    const bossHere = pw.boss?.alive && pw.boss.zone === state.currentZone;
    const xpNeed = xpNeededForLevel(state.lobbyLevel || 1);
    const xpPct = Math.min(100, Math.round(((state.lobbyXp || 0) / xpNeed) * 100));
    const teamAvail = collectTeamAllies(state, false);

    // Checa se há algum rival "hediondo" (muitas kills ou Destruidor de Sistemas) para liberar Coalizão Coletiva!
    const heinousTarget = (state.rivals || []).find((r) => r.alive && !r.surrendered && (r.isSystemDestroyer || (r.kills || 0) >= 2 || r.betrayed));

    const totalMobsLeft = Object.values(pw.creaturesByZone || {}).flat().filter((m) => m.alive).length;

    return `
      <div class="ca-panel" style="border-color:rgba(244,63,94,0.42);">
        <div class="ca-head">
          <strong style="color:#fda4af;">👾 CENÁRIO PvE, RADAR DE BOSSES &amp; NÍVEL NO LOBBY</strong>
          <small style="color:#fef3c7;">Nível <b>${state.lobbyLevel || 1}</b> • XP ${state.lobbyXp || 0}/${xpNeed} • Criaturas no Mapa: ${totalMobsLeft}</small>
        </div>
        <div class="align-track" style="height:6px;margin-bottom:8px;"><div class="align-fill" style="width:${Math.max(4, xpPct)}%;background:linear-gradient(90deg,#38bdf8,#e8b95a);"></div></div>

        ${(state.pendingLevelUps || 0) > 0 ? `<button type="button" id="btn-open-lvlup" class="title-birth-btn" style="margin:0 0 10px;padding:9px;">🌟 LEVEL UP DISPONÍVEL (${state.pendingLevelUps}x) — CLIQUE PARA EVOLUIR! 🌟</button>` : ""}

        ${radar.alerts.length ? `<div style="display:flex;flex-direction:column;gap:5px;margin-bottom:9px;">${radar.alerts.map((a) => `<div class="pve-radar-alert ${a.kind}">${a.text}</div>`).join("")}</div>` : `<div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">📡 Radar limpo no raio atual (Mini-Boss: 1 zona • Boss: 2 zonas).</div>`}

        <div style="display:flex;gap:7px;flex-wrap:wrap;">
          <button type="button" class="btn btn-cyan" data-start-pve="minions" ${zoneMobs.length ? "" : "disabled"}>
            👾 Caçar Criaturas em ${state.currentZone} (${zoneMobs.length} vivas)
          </button>
          ${mbHere ? `<button type="button" class="btn btn-purple" data-start-pve="miniboss">⚠️ Enfrentar Mini-Boss (${Math.round((pw.miniBoss.hp / pw.miniBoss.hpMax) * 100)}% HP • Drop A)</button>` : ""}
          ${bossHere ? `<button type="button" class="btn btn-rose" data-start-pve="boss">☠️ Raide no BOSS (${Math.round((pw.boss.hp / pw.boss.hpMax) * 100)}% HP • Drop MV + 1 Selo)</button>` : ""}
          ${(mbHere || bossHere || zoneMobs.length) && teamAvail.length ? `<button type="button" class="btn btn-green" data-start-pve="${bossHere ? "boss_team" : (mbHere ? "miniboss_team" : "minions_team")}">🤝 Lutar em Equipe (+${teamAvail.length} aliado${teamAvail.length > 1 ? "s" : ""})</button>` : ""}
          ${heinousTarget ? `<button type="button" class="btn btn-rose" data-start-coalition="${heinousTarget.id}">🔥 Coalizão Coletiva vs ${heinousTarget.name}</button>` : ""}
        </div>
      </div>`;
  }


  function startQuestCombat(state, questCombatCfg, rules = null) {
    if (!state || !questCombatCfg?.enemy) return false;
    const combatRules = rules || window.MVLife._RULES || { origins: [], classes: [], potentials: [], locations: [], ranks: [] };
    const buildFighter = window.MVLife?.Stats?.buildFighter;
    if (typeof buildFighter !== "function") throw new Error("Stats.buildFighter é necessário para iniciar combate de quest.");
    const buildPlayerFighter = () => buildFighter({
      name: state.name, originId: state.originId, classId: state.classId || "vanguarda",
      potential: state.potential, locationId: state.locationId, stats: state.stats,
      systemPoints: state.systemPoints, infoKnown: 20,
      passives: state.acquiredPassives || [], actives: state.acquiredActives || [],
      items: state.acquiredItems || [], originTrait: state.originTrait || null
    }, combatRules);
    // Garante ficha de combate temporária se o jogador ainda estiver na fase de ciclos!
    if (!state.fighter) {
      state.fighter = buildPlayerFighter();
    }
    let hpMax = state.fighter.hpMax == null ? NaN : Number(state.fighter.hpMax);
    if (!Number.isFinite(hpMax) || hpMax < 0) hpMax = Number(buildPlayerFighter().hpMax);
    if (!Number.isFinite(hpMax) || hpMax < 0) hpMax = 0;
    const hp = state.fighter.hp == null ? NaN : Number(state.fighter.hp);
    state.fighter.hpMax = hpMax;
    state.fighter.hp = Number.isFinite(hp) ? Math.min(hpMax, Math.max(0, hp)) : hpMax;
    const en = questCombatCfg.enemy;
    state.activePve = {
      kind: "quest_combat",
      title: `COMBATE DE QUEST: ${en.icon || "⚔️"} ${en.name}`,
      round: 1,
      enemies: [{ uid: "q_en_1", ...en, hpMax: en.hp, alive: true }],
      allies: [],
      questOnWin: questCombatCfg.onWin || null,
      returnPhase: state.phase || "cycles",
      targetIdx: 0,
      finished: false,
      outcome: null,
      logs: [`⚔️ Confronto de Quest Teia iniciado contra ${en.name} (${en.hp} HP)!`]
    };
    state.phase = "pve_combat";
    return true;
  }

  return {
    startQuestCombat, initPveMapState, ensurePveState, getRadarAlerts, tickNpcPveActivity,
    grantXp, getLevelUpAvailability, applyLevelUpChoice, startPveEncounter, stepPveTurn,
    buildPveCombatHtml, buildLevelUpModalHtml, buildPveDashboardHtml
  };
})();
