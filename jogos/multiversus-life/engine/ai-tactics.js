window.MVLife = window.MVLife || {};

window.MVLife.AITactics = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const getF = (r) => r?.fighter || r || {};
  function computeEffectivePg(f, classIdHint = "") {
    if (!f) return 55;
    if (f.pg && f._pgBalanced) return f.pg;
    const a = f.attrs || {};
    const cls = String(classIdHint || f.classId || f.cls?.id || "").toLowerCase();
    let triple = 30;
    // Pesos calibrados compensando Saúde=100 em Coordenação/Sentidos
    if (cls === "diplomata")         triple = (a.charme || 10) * 1.06 + (a.comando || 10) * 1.06 + (a.mente || 10) * 0.94;
    else if (cls === "estrategista") triple = (a.mente || 10) * 1.09 + (a.sentidos || 10) * 0.94 + (a.poder || 10) * 0.99;
    else if (cls === "arcanista")    triple = (a.poder || 10) * 1.24 + (a.mente || 10) * 1.12 + (a.comando || 10) * 1.04;
    else if (cls === "cacador")      triple = (a.sentidos || 10) * 0.98 + (a.coordenacao || 10) * 0.98 + (a.corpo || 10) * 0.98;
    else if (cls === "sombra")       triple = (a.coordenacao || 10) * 0.99 + (a.sentidos || 10) * 0.98 + (a.mente || 10) * 0.98;
    else if (cls === "vanguarda")    triple = (a.corpo || 10) * 0.98 + (a.comando || 10) * 0.96 + (a.coordenacao || 10) * 0.92;
    else if (cls === "berserker")    triple = (a.corpo || 10) * 1.02 + (a.coordenacao || 10) * 0.94 + (a.poder || 10) * 0.99;
    else {
      const top3 = [a.corpo, a.coordenacao, a.sentidos, a.mente, a.charme, a.comando, a.poder]
        .map((x) => Number(x) || 10).sort((x, y) => y - x).slice(0, 3);
      triple = top3[0] + top3[1] + top3[2];
    }
    const basePg = Math.round(triple * 2.12) + (f.bonusPg || 0);
    return Math.max(f.pg || 0, basePg);
  }
  const getPg = (f, cls = "") => computeEffectivePg(f, cls);

  const FIGHT_STYLES = {
    burst:    { id: "burst",    name: "Agressivo / Burst",      icon: "🔥", activeBias: 0.72, defendHp: 0.22, retreatHp: 0.14, seloHp: 0.25 },
    counter:  { id: "counter",  name: "Defensivo / Counter",    icon: "🛡️", activeBias: 0.48, defendHp: 0.42, retreatHp: 0.24, seloHp: 0.30 },
    control:  { id: "control",  name: "Tático / Controlador",   icon: "♟️", activeBias: 0.58, defendHp: 0.36, retreatHp: 0.26, seloHp: 0.28 },
    assassin: { id: "assassin", name: "Assassino / Furtivo",    icon: "🗡️", activeBias: 0.65, defendHp: 0.28, retreatHp: 0.30, seloHp: 0.22 },
    sustain:  { id: "sustain",  name: "Sobrevivente / Sustain", icon: "💚", activeBias: 0.52, defendHp: 0.46, retreatHp: 0.32, seloHp: 0.34 },
    berserk:  { id: "berserk",  name: "Caótico / Berserk",      icon: "⚡", activeBias: 0.80, defendHp: 0.12, retreatHp: 0.05, seloHp: 0.20 }
  };

  function resolveFightStyle(rival) {
    if (!rival) return FIGHT_STYLES.control;
    if (rival.fightStyleId && FIGHT_STYLES[rival.fightStyleId]) return FIGHT_STYLES[rival.fightStyleId];
    const cls = String(rival.classId || rival.cls?.id || "").toLowerCase();
    const pers = String(rival.personalityId || "").toLowerCase();
    let styleId = "control";
    if (rival.isSystemDestroyer || cls === "berserker" || pers === "caotico") styleId = "berserk";
    else if (cls === "sombra" || cls === "cacador") styleId = "assassin";
    else if (cls === "vanguarda" || pers === "honrado" || pers === "estoico") styleId = "counter";
    else if (cls === "diplomata" || pers === "protetor" || pers === "leal") styleId = "sustain";
    else if (cls === "arcanista" || pers === "orgulhoso" || pers === "ambicioso") styleId = "burst";
    rival.fightStyleId = styleId;
    return FIGHT_STYLES[styleId];
  }

  function clampCombatPower(fighter, basePg) {
    if (!fighter) return;
    const refPg = Math.max(45, Number(basePg) || Number(fighter.pg) || 65);
    const capPg = Math.max(125, Math.round(refPg * 1.75));
    if (Number(fighter.pg || 0) > capPg) fighter.pg = capPg;
    if (Number(fighter.defense || 0) > 48) fighter.defense = 48;
  }

  function decideCombatAction(rival, opponentFighter, round = 1) {
    const f = getF(rival);
    const opp = getF(opponentFighter);
    if (!f) return { type: "basic", style: FIGHT_STYLES.control };
    const st = resolveFightStyle(rival);
    const hpRatio = (f.hp || 0) / Math.max(1, f.hpMax || 100);
    const oppRatio = (opp.hp || 100) / Math.max(1, opp.hpMax || 100);
    const nx = f.nexus || 0;
    const actives = Array.isArray(f.actives) ? f.actives : [];
    const usable = actives.filter((a) => (a.cost || 10) <= nx);

    const healAct = usable.find((a) => a.healPct);
    if (healAct && hpRatio < 0.45) {
      return { type: "active", active: healAct, style: st, note: `${st.icon} ${rival.name} canalizou ${healAct.name} para sobreviver!` };
    }

    const shouldRetreatEarly = (st.id === "assassin" || st.id === "sustain") && hpRatio <= st.retreatHp && oppRatio > hpRatio + 0.20 && (f.systemPoints || 0) === 0;
    if (shouldRetreatEarly && Number(round || 1) >= 2 && Math.random() < 0.35) {
      return { type: "defend", style: st, note: `${st.icon} ${rival.name} (${st.name}) recuou para a guarda tática temendo o próximo golpe.` };
    }

    if (hpRatio <= st.seloHp && oppRatio > 0.14 && (f.systemPoints || 0) > 0 && !rival.isSystemDestroyer) {
      f.systemPoints -= 1;
      const heal = Math.round((f.hpMax || 100) * 0.28);
      f.hp = Math.min(f.hpMax || 100, (f.hp || 0) + heal);
      f.nexus = Math.min(f.nexusMax || 60, nx + 14);
      return {
        type: "selo_recover",
        style: st,
        note: `⚡ [SELO DE COMANDO DE EMERGÊNCIA] ${rival.name} gastou 1 Selo para se recuperar (+${heal} HP, +14 NX) e continuar vivo!`
      };
    }

    if ((hpRatio <= st.defendHp && oppRatio > hpRatio + 0.15) || (nx < 8 && Math.random() < 0.55)) {
      const shieldAct = usable.find((a) => a.shieldPct);
      if (shieldAct) return { type: "active", active: shieldAct, style: st, note: `${st.icon} ${rival.name} ergueu ${shieldAct.name}!` };
      return { type: "defend", style: st, note: `${st.icon} ${rival.name} (${st.name}) fechou a guarda para sobreviver e recuperar Nexus.` };
    }

    const effectiveBias = Math.min(0.92, st.activeBias + (Number(round || 1) === 1 && st.id === "burst" ? 0.08 : 0));
    if (usable.length && (oppRatio < 0.38 || Math.random() < effectiveBias)) {
      const ranked = usable.slice().sort((a, b) => {
        const scoreA = (Number(b.bonusPg) || 15) + (b.aoe && oppRatio < 0.55 ? 6 : 0);
        const scoreB = (Number(a.bonusPg) || 15) + (a.aoe && oppRatio < 0.55 ? 6 : 0);
        return scoreA - scoreB;
      });
      const pickedSkill = ranked.length > 1 && Math.random() < 0.25 ? ranked[1] : ranked[0];
      return { type: "active", active: pickedSkill, style: st, note: `${st.icon} ${rival.name} (${st.name}) disparou ${pickedSkill.name}!` };
    }

    return { type: "basic", style: st, note: `${st.icon} ${rival.name} atacou buscando brechas.` };
  }

  
  // =========================================================================
  // NPCs 3.0: PARIDADE PRÉ-LOBBY, LEVEL UP DE RIVAIS & PRESSÃO ANTI-LÍDER
  // =========================================================================
  function hydrateRivalsForV3(state, rules = null, expansionData = null) {
    if (!state || !Array.isArray(state.rivals) || state._rivalsHydratedV3) return;
    state._rivalsHydratedV3 = true;

    const rRules = rules || window.MVLife?._RULES || {};
    const rExp = expansionData || window.MVLife?._EXPANSION || {};
    const itemPool = (rExp.items || []).filter((it) => it && (it.pg || it.hp || it.def || it.pgBonus || it.defBonus));
    const actPool = (rRules.actives || []).filter((a) => a && a.name);
    const pasPool = (rRules.passives || []).filter((p) => p && p.name);

    const pFighter = state.fighter || {};
    const pLvl = Math.max(1, Number(state.lobbyLevel || 1));
    const pendLvl = Math.max(0, Number(state.pendingLevelUps || 0));
    const effectiveLvl = Math.max(4, pLvl + pendLvl);
    const unspentDelta = Math.max(0, effectiveLvl - pLvl);
    const pPg = Math.max(64, Number(pFighter.pg || 58) + unspentDelta * 4);
    const pHp = Math.max(255, Number(pFighter.hpMax || 240) + unspentDelta * 18);
    const pNx = Math.max(96, Number(pFighter.nexusMax || 80) + unspentDelta * 8);

    state.rivals.forEach((rv) => {
      if (!rv || rv.alive === false) return;
      const f = rv.fighter || (rv.fighter = { name: rv.name, hp: 200, hpMax: 200, nexus: 70, nexusMax: 70, pg: 54, defense: 8, items: [], actives: [], passives: [] });
      rv.npcLevel = Math.max(4, effectiveLvl + (Math.random() < 0.35 ? 1 : 0) - (Math.random() < 0.2 ? 1 : 0));
      rv.npcXp = rv.npcXp || 0;

      // Escala base acompanha o patamar real Nv.4+ do jogador nos ciclos (98% a 114% do PG/HP)
      const tierMult = rv.isSystemDestroyer ? 1.24 : (rv.isNemesis ? 1.18 : (rv.isLegendEcho ? 1.14 : (0.98 + Math.random() * 0.16)));
      f.pg = Math.max(Number(f.pg || 50), Math.round(pPg * tierMult));
      f.hpMax = Math.max(Number(f.hpMax || 200), Math.round(pHp * tierMult));
      f.hp = f.hpMax;
      f.nexusMax = Math.max(Number(f.nexusMax || 90), Math.round(pNx * 0.98));
      f.nexus = f.nexusMax;
      f.defense = Math.max(Number(f.defense || 8), Math.round((pFighter.defense || 10) * (0.9 + Math.random() * 0.25)));

      // Equipa 1-2 itens reais do estoque para paridade de gear
      f.items = Array.isArray(f.items) ? f.items : [];
      if (itemPool.length && f.items.length < 2) {
        const want = Math.min(2, Math.max(1, (state.acquiredItems || []).length));
        for (let k = f.items.length; k < want; k++) {
          const it = pick(itemPool);
          if (it && !f.items.some((x) => x.id === it.id)) {
            f.items.push(it);
            if (it.pg || it.pgBonus) f.pg += Math.round((it.pg || it.pgBonus) * 0.45);
            if (it.hp) { f.hpMax += Math.round(it.hp * 0.5); f.hp = f.hpMax; }
            if (it.def || it.defBonus) f.defense += Math.round((it.def || it.defBonus) * 0.5);
          }
        }
      }

      // Garante 2 Ativas e 1-2 Passivas reais
      f.actives = Array.isArray(f.actives) ? f.actives : [];
      if (actPool.length && f.actives.length < 2) {
        for (let k = f.actives.length; k < 2; k++) {
          const sk = pick(actPool);
          if (sk && !f.actives.some((x) => x.id === sk.id)) f.actives.push(sk);
        }
      }
      f.passives = Array.isArray(f.passives) ? f.passives : [];
      if (pasPool.length && f.passives.length < 2) {
        const ps = pick(pasPool);
        if (ps && !f.passives.some((x) => x.id === ps.id)) f.passives.push(ps);
      }

      // Se for Nêmesis, garante traço adaptativo ativo no CombatCore
      if (rv.isNemesis && !f.nemesisTrait) {
        f.nemesisTrait = rv.trait || window.MVLife?.Nemesis?.calcAdaptiveTrait?.(state) || { id: "counter_brutal", name: "Contra-Postura" };
      }
    });
  }

  function tickNpcProgressionV3(state) {
    if (!state || !Array.isArray(state.rivals)) return;
    hydrateRivalsForV3(state);
    const pJewels = (state.endgame?.jewelsOwned || []).length;

    state.rivals.forEach((rv) => {
      if (!rv || rv.alive === false || rv.surrendered || !rv.fighter) return;
      const f = rv.fighter;
      // Progressão diária real dos NPCs (treino/caça paralela na arena)
      rv.npcXp = (rv.npcXp || 0) + 28 + Math.floor(Math.random() * 24);
      if (rv.npcXp >= 75) {
        rv.npcXp -= 75;
        rv.npcLevel = (rv.npcLevel || 1) + 1;
        f.pg = Math.round((f.pg || 55) + 4);
        f.hpMax = Math.round((f.hpMax || 200) + 18);
        f.hp = Math.min(f.hpMax, (f.hp || f.hpMax) + 24);
        f.defense = (f.defense || 8) + 1;
      }
      // Pressão anti-líder: se jogador tem 2+ Joias, rivais agressivos convergem para a zona dele
      if (pJewels >= 2 && state.currentZone && Math.random() < 0.35 && ["burst", "assassin", "berserk"].includes(resolveFightStyle(rv).id)) {
        rv.zone = state.currentZone;
      }
    });
  }

  function runStrategicWarTurn(state) {
    tickNpcProgressionV3(state);
    if (!state || typeof state !== "object") return;
    if (!Array.isArray(state.rivals)) state.rivals = [];
    const alive = state.rivals.filter((r) => r && r.alive && !r.surrendered);
    if (!alive.length) return;
    const map = state.adventureMap || state.mapAreas || [];
    const openZones = map.filter((z) => !z.collapsed);
    const openNames = openZones.map((z) => z.name);
    const daysLeft = Math.max(0, (state.totalDays || 9) - (state.day || 1));
    const feastZones = (state.feastZones || []).filter((n) => openNames.includes(n));

    alive.forEach((r) => {
      const st = resolveFightStyle(r);
      const f = getF(r);
      const hpMax = Math.max(1, f.hpMax || 100);
      const hpRatio = (f.hp ?? hpMax) / hpMax;

      if (map.find((z) => z.name === r.zone && z.collapsed) && openNames.length) {
        r.zone = pick(openNames);
      }

      if (hpRatio < 0.50) {
        const rec = Math.round(hpMax * (st.id === "sustain" ? 0.24 : 0.16));
        f.hp = Math.min(hpMax, (f.hp || 0) + rec);
        f.nexus = Math.min(f.nexusMax || 60, (f.nexus || 0) + 12);
        if (r.base) r.base.fort = Math.min(4, (r.base.fort || 1) + 1);
        return;
      }

      if (daysLeft <= 4 && feastZones.length && !feastZones.includes(r.zone) && r.orderLockedDay !== state.day) {
        if (Math.random() < 0.58) {
          r.zone = pick(feastZones);
          return;
        }
      }

      // NPCs fortes podem caçar Mini-Boss na mesma zona e ficar mais perigosos
      if (state.pveWorld?.miniBoss?.alive && state.pveWorld.miniBoss.zone === r.zone && getPg(f) >= 66 && Math.random() < 0.18) {
        const mb = state.pveWorld.miniBoss;
        mb.alive = false; mb.hp = 0; state.pveWorld.miniBossKilled = true;
        f.pg = getPg(f) + 6; f.hpMax = hpMax + 24; f.hp = Math.min(f.hpMax, (f.hp || hpMax) + 24);
        if (mb.dropItem) { f.items = f.items || []; f.items.push(mb.dropItem); }
        clampCombatPower(f, f.pg);
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({ meta: `Dia ${state.day || 1}`, text: `⚠️ [Guerra Viva] ${r.name} abateu o Mini-Boss ${mb.name} em ${r.zone} e absorveu seu espólio!`, chips: ["Mini-Boss IA"] });
        return;
      }

      if (state.pveWorld?.creaturesByZone?.[r.zone]) {
        const mob = state.pveWorld.creaturesByZone[r.zone].find((m) => m.alive && getPg(f) >= (m.pg || 25));
        if (mob && Math.random() < 0.30) {
          mob.alive = false; mob.hp = 0;
          f.pg = getPg(f) + 3;
          f.hpMax = hpMax + 6;
          f.hp = Math.min(f.hpMax, (f.hp || hpMax) + 6);
          clampCombatPower(f, f.pg);
          return;
        }
      }

      if (r.orderLockedDay !== state.day && openNames.length) {
        const moveProb = (st.id === "assassin" || st.id === "burst" || st.id === "berserk") ? 0.48 : 0.28;
        if (Math.random() < moveProb) r.zone = pick(openNames);
      }
    });

    const stillAlive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    if (stillAlive.length <= 2) return;

    const clashProb = stillAlive.length >= 6 ? 0.38 : (stillAlive.length >= 4 ? 0.28 : 0.16);
    if (Math.random() > clashProb) return;

    let pair = null;
    for (let i = 0; i < stillAlive.length && !pair; i++) {
      for (let j = i + 1; j < stillAlive.length; j++) {
        if (stillAlive[i].zone === stillAlive[j].zone && !(stillAlive[i].allied && stillAlive[j].allied)) {
          pair = [stillAlive[i], stillAlive[j]];
          break;
        }
      }
    }
    if (!pair) {
      const hunter = stillAlive.find((r) => ["burst", "assassin", "berserk"].includes(resolveFightStyle(r).id)) || pick(stillAlive);
      const prey = stillAlive.filter((x) => x.id !== hunter.id).sort((a, b) => (getF(a).hp || 99) - (getF(b).hp || 99))[0];
      if (hunter && prey) pair = [hunter, prey];
    }
    if (!pair) return;

    const [a, b] = pair;
    const fa = getF(a);
    const fb = getF(b);
    const stA = resolveFightStyle(a);
    const stB = resolveFightStyle(b);

    const scoreA = getPg(fa) + (a.isSystemDestroyer ? 26 : 0) + (fa.defense || 0) * 0.4 + ((fa.hp || 80) / Math.max(1, fa.hpMax || 100)) * 18 + rnd(-10, 12);
    const scoreB = getPg(fb) + (b.isSystemDestroyer ? 26 : 0) + (fb.defense || 0) * 0.4 + ((fb.hp || 80) / Math.max(1, fb.hpMax || 100)) * 18 + rnd(-10, 12);
    const winner = scoreA >= scoreB ? a : b;
    const loser = scoreA >= scoreB ? b : a;
    const fw = getF(winner);
    const fl = getF(loser);
    const stLoser = scoreA >= scoreB ? stB : stA;

    const wLbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(winner) : winner.name;
    const lLbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(loser) : loser.name;

    const diff = Math.abs(scoreA - scoreB);
    if (diff < 14 && (stLoser.id === "assassin" || stLoser.id === "sustain" || stLoser.id === "counter") && Math.random() < 0.42) {
      fl.hp = Math.max(12, Math.round((fl.hp || 80) * 0.48));
      fw.hp = Math.max(20, Math.round((fw.hp || 80) * 0.78));
      if (openNames.length) loser.zone = pick(openNames);
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Dia ${state.day || 1}`,
        text: `🏃 [Escaramuça Tática] ${lLbl} (${stLoser.name}) escapou ferido de um choque contra ${wLbl} e recuou para sobreviver!`,
        chips: ["Recuo IA"]
      });
      return;
    }

    const canSurrender = !loser.isSystemDestroyer && (loser.surrenderAt || 0) >= 0.15 && diff < 22;
    if (canSurrender && Math.random() < 0.42) {
      loser.surrendered = true;
      loser.alive = false;
      loser.deathCause = `Rendeu-se diante de ${wLbl} em ${loser.zone} (Dia ${state.day || 1})`;
      fw.hp = Math.max(20, Math.round((fw.hp || 80) * 0.80));
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Dia ${state.day || 1}`,
        text: `🏳️ [Rendição na Arena] Sem saída, ${lLbl} rendeu-se para ${wLbl} em ${loser.zone} e deixou a disputa vivo.`,
        chips: ["Rendição IA"]
      });
    } else {
      loser.alive = false;
      fl.hp = 0;
      winner.kills = (winner.kills || 0) + 1;
      fw.hp = Math.max(18, Math.round((fw.hp || 80) * 0.76));
      /* NPC_LOOT_V3 */
      fw.pg = getPg(fw) + 5;
      fw.systemPoints = (fw.systemPoints || 1) + 1;
      if (Array.isArray(fl.items) && fl.items.length > 0) {
        fw.items = Array.isArray(fw.items) ? fw.items : [];
        const looted = fl.items.shift();
        if (looted && fw.items.length < 4 && !fw.items.some((x) => x.id === looted.id)) {
          fw.items.push(looted);
          if (looted.pg || looted.pgBonus) fw.pg += Math.round((looted.pg || looted.pgBonus) * 0.4);
          if (looted.def || looted.defBonus) fw.defense = (fw.defense || 8) + Math.round((looted.def || looted.defBonus) * 0.4);
        }
      }
      clampCombatPower(fw, fw.pg);
      loser.deathCause = `Eliminado por ${wLbl} em ${loser.zone} (Dia ${state.day || 1})`;
      if (window.MVLife?.Endgame?.registerCorpse) window.MVLife.Endgame.registerCorpse(state, loser, false);
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Dia ${state.day || 1}`,
        text: `💀 [Baixa na Guerra] ${lLbl} foi derrotado em combate por ${wLbl} em ${loser.zone}!`,
        chips: ["Baixa IA", `Cadáver em ${loser.zone}`]
      });
    }
  }

  return { FIGHT_STYLES, computeEffectivePg, resolveFightStyle, clampCombatPower, decideCombatAction, runStrategicWarTurn, hydrateRivalsForV3, tickNpcProgressionV3 };
})();
