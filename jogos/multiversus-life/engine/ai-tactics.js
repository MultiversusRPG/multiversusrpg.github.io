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
    const rNum = Math.max(1, Number(round) || 1);
    const hpRatio = (f.hp || 0) / Math.max(1, f.hpMax || 100);
    const oppRatio = (opp.hp || 100) / Math.max(1, opp.hpMax || 100);
    const nx = Number(f.nexus || 0);
    const nxMax = Math.max(1, Number(f.nexusMax || 60));
    const oppNx = Number(opp.nexus || 0);
    const actives = Array.isArray(f.actives) ? f.actives : [];
    const usable = actives.filter((a) => (Number(a.cost) || 10) <= nx);

    rival._tacticsMem = rival._tacticsMem || { lastType: "", lastSkillId: "", seloUsed: 0, lastRound: 0 };
    const mem = rival._tacticsMem;

    const finish = (type, extra = {}) => {
      mem.lastType = type;
      mem.lastRound = rNum;
      if (extra.active?.id) mem.lastSkillId = extra.active.id;
      return { type, style: st, ...extra };
    };

    const healAct = usable.find((a) => a.healPct);
    if (healAct && hpRatio < (st.id === "sustain" ? 0.58 : 0.44)) {
      return finish("active", {
        active: healAct,
        note: `${st.icon} ${rival.name} (${st.name}) canalizou ${healAct.name} para sustentar o combate!`
      });
    }

    const lowOnResources = (f.systemPoints || 0) === 0 && nx < 8;
    const outmatched = oppRatio - hpRatio > 0.20;
    if (rNum >= 2 && hpRatio <= st.retreatHp && outmatched && lowOnResources) {
      const retreatChance = (st.id === "assassin" || st.id === "sustain" || st.id === "control") ? 0.62 : 0.25;
      if (Math.random() < retreatChance) {
        return finish("defend", {
          note: `${st.icon} ${rival.name} (${st.name}) recuou para a guarda tática avaliando o risco.`
        });
      }
    }

    const canSpendSelo = (f.systemPoints || 0) > 0
      && !rival.isSystemDestroyer
      && oppRatio > 0.16
      && hpRatio < 0.72
      && (mem.lastRound !== rNum - 1 || mem.lastType !== "selo_recover");
    if (canSpendSelo && hpRatio <= st.seloHp) {
      const seloChance = st.id === "berserk" ? 0.58 : (st.id === "sustain" ? 0.88 : 0.75);
      if (Math.random() < seloChance) {
        f.systemPoints -= 1;
        mem.seloUsed += 1;
        const heal = Math.round((f.hpMax || 100) * (st.id === "sustain" ? 0.34 : 0.28));
        const nxGain = Math.round(nxMax * 0.25);
        f.hp = Math.min(f.hpMax || 100, (f.hp || 0) + heal);
        f.nexus = Math.min(nxMax, nx + nxGain);
        return finish("selo_recover", {
          note: `⚡ [SELO DE COMANDO DE EMERGÊNCIA] ${rival.name} gastou 1 Selo para se recuperar (+${heal} HP, +${nxGain} NX) e virar o jogo!`
        });
      }
    }

    const shouldDefend = (hpRatio <= st.defendHp && oppRatio > hpRatio + 0.10)
      || (nx < 8 && hpRatio < 0.68 && mem.lastType !== "defend")
      || (st.id === "counter" && rNum % 2 === 0 && hpRatio < 0.75 && mem.lastType !== "defend");
    if (shouldDefend && Math.random() < (st.id === "berserk" ? 0.24 : 0.72)) {
      const shieldAct = usable.find((a) => a.shieldPct && a.id !== mem.lastSkillId);
      if (shieldAct) {
        return finish("active", {
          active: shieldAct,
          note: `${st.icon} ${rival.name} (${st.name}) ergueu ${shieldAct.name}!`
        });
      }
      return finish("defend", {
        note: `${st.icon} ${rival.name} (${st.name}) fechou a guarda para recuperar Nexus e preparar contragolpe.`
      });
    }

    let effectiveBias = st.activeBias;
    if (rNum === 1 && (st.id === "burst" || st.id === "berserk")) effectiveBias += 0.12;
    if (st.id === "counter" && rNum === 1) effectiveBias -= 0.16;
    if (st.id === "assassin" && oppNx < 10) effectiveBias += 0.10;
    if (oppRatio < 0.35) effectiveBias += 0.12;
    effectiveBias = Math.max(0.15, Math.min(0.92, effectiveBias));

    if (usable.length && Math.random() < effectiveBias) {
      const ranked = usable
        .slice()
        .sort((a, b) => {
          const penA = a.id === mem.lastSkillId ? -10 : 0;
          const penB = b.id === mem.lastSkillId ? -10 : 0;
          const scoreA = (Number(b.bonusPg) || 15) + (b.aoe && oppRatio < 0.55 ? 7 : 0) + penB;
          const scoreB = (Number(a.bonusPg) || 15) + (a.aoe && oppRatio < 0.55 ? 7 : 0) + penA;
          return scoreA - scoreB;
        });
      const pickedSkill = ranked.length > 1 && Math.random() < 0.30 ? ranked[1] : ranked[0];
      return finish("active", {
        active: pickedSkill,
        note: `${st.icon} ${rival.name} (${st.name}) disparou ${pickedSkill.name}!`
      });
    }

    const attackVerb = st.id === "assassin"
      ? "espreitou uma brecha e golpeou com precisão cirúrgica"
      : (st.id === "berserk" ? "avançou sem medir impacto" : "atacou buscando brechas");
    return finish("basic", {
      note: `${st.icon} ${rival.name} ${attackVerb}.`
    });
  }

  function runStrategicWarTurn(state) {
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
        let moveProb = (st.id === "assassin" || st.id === "burst" || st.id === "berserk") ? 0.52 : 0.30;
        if (st.id === "counter" || st.id === "sustain") moveProb *= 0.75;
        if (Math.random() < moveProb) {
          const candidates = (st.id === "assassin" || st.id === "burst")
            ? openZones.filter((z) => !z.dangerHigh)
            : openZones;
          const pool = candidates.length ? candidates : openZones;
          r.zone = pick(pool).name;
        }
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
      const hunters = stillAlive.filter((r) => ["burst", "assassin", "berserk"].includes(resolveFightStyle(r).id));
      const hunter = hunters.length ? pick(hunters) : pick(stillAlive);
      const candidates = stillAlive.filter((x) => x.id !== hunter.id && !(x.allied && hunter.allied));
      candidates.sort((x, y) => {
        const rx = (getF(x).hp || 80) / Math.max(1, getF(x).hpMax || 100);
        const ry = (getF(y).hp || 80) / Math.max(1, getF(y).hpMax || 100);
        return rx - ry;
      });
      const prey = candidates[0];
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
      fw.pg = getPg(fw) + 4;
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

  return { FIGHT_STYLES, computeEffectivePg, resolveFightStyle, clampCombatPower, decideCombatAction, runStrategicWarTurn };
})();
// === PATCH v2.9.9: Perfil de Confronto, Leitura Tática & Telemetria de Guerra ===
(() => {
  const api = window.MVLife.AITactics;
  if (!api) return;

  const pickFighter = (r) => (r && typeof r === "object" && r.fighter) ? r.fighter : (r || {});
  const pickStyle = (r) => {
    if (typeof api.resolveFightStyle === "function") return api.resolveFightStyle(r);
    const styles = api.FIGHT_STYLES || {};
    return styles[r?.fightStyleId] || styles.control || { id: "control", name: "Tático / Controlador", retreatHp: 0.26 };
  };
  const pickPg = (f) => {
    if (typeof api.computeEffectivePg === "function") return api.computeEffectivePg(f);
    return Number(f?.pg) || 55;
  };

  function evaluateMatchupProfile(rival, opponentFighter, state = null, round = 1) {
    const f = pickFighter(rival);
    const opp = pickFighter(opponentFighter);
    const st = pickStyle(rival);
    const hpRatio = Math.max(0, Math.min(1, (Number(f.hp) || 0) / Math.max(1, Number(f.hpMax) || 100)));
    const oppRatio = Math.max(0, Math.min(1, (Number(opp.hp) || 100) / Math.max(1, Number(opp.hpMax) || 100)));
    const nxRatio = Math.max(0, Math.min(1, (Number(f.nexus) || 0) / Math.max(1, Number(f.nexusMax) || 60)));
    const myPg = pickPg(f);
    const oppPg = pickPg(opp);
    const powerRatio = myPg / Math.max(1, oppPg);
    const totalDays = Math.max(1, Number(state?.totalDays || 14));
    const curDay = Math.max(1, Number(state?.day || 1));
    const feastUrgency = Math.max(0, Math.min(1, curDay / totalDays));

    const rawThreat = (oppRatio - hpRatio) * 0.55 + (1 - powerRatio) * 0.45 + (1 - nxRatio) * 0.15;
    const threatIndex = Math.max(0, Math.min(1, Number((rawThreat + 0.35).toFixed(3))));
    const momentum = Number(((hpRatio - oppRatio) * 0.6 + (powerRatio - 1) * 0.4 + (Number(round || 1) === 1 && st.id === "burst" ? 0.12 : 0)).toFixed(3));

    return {
      styleId: st.id,
      styleName: st.name,
      hpRatio: Number(hpRatio.toFixed(3)),
      oppRatio: Number(oppRatio.toFixed(3)),
      nxRatio: Number(nxRatio.toFixed(3)),
      powerRatio: Number(powerRatio.toFixed(3)),
      threatIndex,
      momentum,
      feastUrgency: Number(feastUrgency.toFixed(3)),
      isDesperate: hpRatio <= (Number(st.retreatHp) || 0.26) && threatIndex >= 0.65,
      isClosingIn: oppRatio <= 0.32 && momentum >= -0.05
    };
  }

  function buildTacticalReadout(rival, opponentFighter, state = null, round = 1) {
    const p = evaluateMatchupProfile(rival, opponentFighter, state, round);
    const stance = p.isDesperate
      ? "Sobrevivência crítica"
      : (p.isClosingIn ? "Pressão de finalização" : (p.momentum >= 0.12 ? "Vantagem tática" : "Leitura e contenção"));
    return {
      ...p,
      stance,
      summary: `${rival?.name || "Rival"} [${p.styleName}] • ${stance} (ameaça ${Math.round(p.threatIndex * 100)}%, ímpeto ${p.momentum >= 0 ? "+" : ""}${Math.round(p.momentum * 100)}%)`
    };
  }

  function getStrategicWarSummary(state = {}) {
    const rivals = Array.isArray(state?.rivals) ? state.rivals : [];
    const alive = rivals.filter((r) => r && r.alive && !r.surrendered);
    const fallen = rivals.filter((r) => r && (!r.alive || r.surrendered));
    const byStyle = {};
    alive.forEach((r) => {
      const sid = pickStyle(r).id;
      byStyle[sid] = (byStyle[sid] || 0) + 1;
    });
    return {
      day: Number(state?.day || 1),
      totalDays: Number(state?.totalDays || 14),
      aliveCount: alive.length,
      fallenCount: fallen.length,
      byStyle
    };
  }

  api.evaluateMatchupProfile = evaluateMatchupProfile;
  api.buildTacticalReadout = buildTacticalReadout;
  api.getStrategicWarSummary = getStrategicWarSummary;
})();
