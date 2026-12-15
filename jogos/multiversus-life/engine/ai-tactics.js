window.MVLife = window.MVLife || {};

window.MVLife.AITactics = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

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
    const cls = String(rival.classId || "").toLowerCase();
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

  // Balanceamento Geral (anti-snowball): impede multiplicadores empilhados de quebrarem o combate em 1 turno
  function clampCombatPower(fighter, basePg) {
    if (!fighter) return;
    const capPg = Math.max(125, Math.round((basePg || 65) * 1.75));
    if (fighter.pg > capPg) fighter.pg = capPg;
    if ((fighter.defense || 0) > 48) fighter.defense = 48;
  }

  // Decisão tática inteligente de um NPC em combate (avalia HP, Nexus, Selos, estilo e sobrevivência!)
  function decideCombatAction(rival, opponentFighter, round = 1) {
    const f = rival?.fighter;
    if (!f) return { type: "basic", style: FIGHT_STYLES.control };
    const st = resolveFightStyle(rival);
    const hpRatio = (f.hp || 0) / Math.max(1, f.hpMax || 100);
    const oppRatio = (opponentFighter?.hp || 100) / Math.max(1, opponentFighter?.hpMax || 100);
    const nx = f.nexus || 0;
    const actives = Array.isArray(f.actives) ? f.actives : [];
    const usable = actives.filter((a) => (a.cost || 10) <= nx);

    // 1) Se tem habilidade de cura (Energia Reversa) e HP < 45%, prioriza sobreviver!
    const healAct = usable.find((a) => a.healPct);
    if (healAct && hpRatio < 0.45) {
      return { type: "active", active: healAct, style: st, note: `${st.icon} ${rival.name} canalizou ${healAct.name} para sobreviver!` };
    }

    // 2) Se HP muito baixo e desvantagem clara, usa System Point (Selo) para se salvar/virar ou tenta recuo tático!
    if (hpRatio <= st.seloHp && (f.systemPoints || 0) > 0 && !rival.isSystemDestroyer) {
      f.systemPoints -= 1;
      const heal = Math.round(f.hpMax * 0.28);
      f.hp = Math.min(f.hpMax, f.hp + heal);
      f.nexus = Math.min(f.nexusMax || 60, nx + 14);
      return {
        type: "selo_recover",
        style: st,
        note: `⚡ [SELO DE EMERGÊNCIA] ${rival.name} gastou 1 System Point para se recuperar (+${heal} HP, +14 NX) e continuar vivo!`
      };
    }

    // 3) Postura defensiva inteligente quando ferido ou sem Nexus (recarrega energia e reduz dano)
    if ((hpRatio <= st.defendHp && oppRatio > hpRatio + 0.15) || (nx < 8 && Math.random() < 0.55)) {
      const shieldAct = usable.find((a) => a.shieldPct);
      if (shieldAct) return { type: "active", active: shieldAct, style: st, note: `${st.icon} ${rival.name} ergueu ${shieldAct.name}!` };
      return { type: "defend", style: st, note: `${st.icon} ${rival.name} (${st.name}) fechou a guarda para sobreviver e recuperar Nexus.` };
    }

    // 4) Finalização inteligente: se o oponente está abaixo de 38% HP, solta a ativa mais pesada disponível!
    if (usable.length && (oppRatio < 0.38 || Math.random() < st.activeBias)) {
      const best = usable.slice().sort((a, b) => (b.bonusPg || 15) - (a.bonusPg || 15))[0];
      return { type: "active", active: best, style: st, note: `${st.icon} ${rival.name} (${st.name}) disparou ${best.name}!` };
    }

    return { type: "basic", style: st, note: `${st.icon} ${rival.name} atacou buscando brechas.` };
  }

  // IA Estratégica no Mapa da Guerra (sobrevivência, fuga do colapso, migração para o Feast, farm PvE e duelos reais!)
  function runStrategicWarTurn(state) {
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    if (!alive.length) return;
    const map = state.adventureMap || [];
    const openZones = map.filter((z) => !z.collapsed);
    const openNames = openZones.map((z) => z.name);
    const daysLeft = Math.max(0, (state.totalDays || 9) - (state.day || 1));
    const feastZones = (state.feastZones || []).filter((n) => openNames.includes(n));

    // 1. Cada NPC vivo toma uma decisão estratégica coerente com sobrevivência e vitória
    alive.forEach((r) => {
      const st = resolveFightStyle(r);
      const f = r.fighter;
      const hpRatio = f ? (f.hp / Math.max(1, f.hpMax)) : 1;

      // a) Fuga obrigatória se estiver em zona colapsada!
      const inCollapsed = map.find((z) => z.name === r.zone && z.collapsed);
      if (inCollapsed && openNames.length) {
        r.zone = pick(openNames);
      }

      // b) Se está ferido (<50% HP), prioriza descansar/fortificar base para sobreviver!
      if (f && hpRatio < 0.50) {
        const rec = Math.round(f.hpMax * (st.id === "sustain" ? 0.24 : 0.16));
        f.hp = Math.min(f.hpMax, f.hp + rec);
        f.nexus = Math.min(f.nexusMax || 60, (f.nexus || 0) + 12);
        if (r.base) r.base.fort = Math.min(4, (r.base.fort || 1) + 1);
        return;
      }

      // c) Nos últimos 4 dias, NPCs inteligentes migram gradualmente para as 2 Áreas Finais do Feast!
      if (daysLeft <= 4 && feastZones.length && !feastZones.includes(r.zone) && r.orderLockedDay !== state.day) {
        if (Math.random() < 0.58) {
          r.zone = pick(feastZones);
          return;
        }
      }

      // d) Se estiver fraco comparado à média da arena, caça minions PvE para upar PG/HP antes do Feast!
      if (state.pveWorld?.creaturesByZone?.[r.zone]) {
        const mob = state.pveWorld.creaturesByZone[r.zone].find((m) => m.alive && (f?.pg || 45) >= (m.pg || 25));
        if (mob && Math.random() < 0.30) {
          mob.alive = false; mob.hp = 0;
          if (f) { f.pg += 3; f.hpMax += 6; f.hp = Math.min(f.hpMax, f.hp + 6); }
          return;
        }
      }

      // e) Movimentação tática normal (evitando ficar parado demais se for agressivo/assassino)
      if (r.orderLockedDay !== state.day && openNames.length) {
        const moveProb = (st.id === "assassin" || st.id === "burst" || st.id === "berserk") ? 0.48 : 0.28;
        if (Math.random() < moveProb) r.zone = pick(openNames);
      }
    });

    // 2. Confronto tático entre 2 NPCs (calibrado para chegarem ~2 a 4 competidores vivos no Feast!)
    const stillAlive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    if (stillAlive.length <= 2) return; // Mantém tensão para o Feast!

    // Probabilidade de choque cresce se ainda houver muitos vivos
    const clashProb = stillAlive.length >= 5 ? 0.62 : (stillAlive.length >= 4 ? 0.45 : 0.26);
    if (Math.random() > clashProb) return;

    // Prioriza duelos entre quem está na mesma zona ou perfis agressivos caçando alvos feridos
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
      const prey = stillAlive.filter((x) => x.id !== hunter.id).sort((a, b) => (a.fighter?.hp || 99) - (b.fighter?.hp || 99))[0];
      if (hunter && prey) pair = [hunter, prey];
    }
    if (!pair) return;

    const [a, b] = pair;
    const stA = resolveFightStyle(a);
    const stB = resolveFightStyle(b);
    const scoreA = (a.fighter?.pg || 50) + (a.fighter?.defense || 0) * 0.4 + ((a.fighter?.hp || 80) / Math.max(1, a.fighter?.hpMax || 100)) * 18 + rnd(-10, 12);
    const scoreB = (b.fighter?.pg || 50) + (b.fighter?.defense || 0) * 0.4 + ((b.fighter?.hp || 80) / Math.max(1, b.fighter?.hpMax || 100)) * 18 + rnd(-10, 12);
    const winner = scoreA >= scoreB ? a : b;
    const loser = scoreA >= scoreB ? b : a;
    const stLoser = scoreA >= scoreB ? stB : stA;

    const wLbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(winner) : winner.name;
    const lLbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(loser) : loser.name;

    // Instinto de sobrevivência: 32% de chance do perdedor conseguir RECUAR ferido (ou gastar Selo) em vez de morrer direto!
    const diff = Math.abs(scoreA - scoreB);
    if (diff < 14 && (stLoser.id === "assassin" || stLoser.id === "sustain" || stLoser.id === "counter") && Math.random() < 0.42) {
      if (loser.fighter) loser.fighter.hp = Math.max(12, Math.round(loser.fighter.hp * 0.48));
      if (winner.fighter) winner.fighter.hp = Math.max(20, Math.round(winner.fighter.hp * 0.78));
      if (openNames.length) loser.zone = pick(openNames);
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Dia ${state.day || 1}`,
        text: `🏃 [Escaramuça Tática] ${lLbl} (${stLoser.name}) escapou ferido de um choque contra ${wLbl} e recuou para sobreviver!`,
        chips: ["Recuo IA"]
      });
      return;
    }

    // Se não escapou: checa Rendição vs. Eliminação (com deathCause registrado!)
    const canSurrender = !loser.isSystemDestroyer && (loser.surrenderAt || 0) >= 0.15 && diff < 22;
    if (canSurrender && Math.random() < 0.42) {
      loser.surrendered = true;
      loser.alive = false;
      loser.deathCause = `Rendeu-se diante de ${wLbl} em ${loser.zone} (Dia ${state.day || 1})`;
      if (winner.fighter) winner.fighter.hp = Math.max(20, Math.round(winner.fighter.hp * 0.80));
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Dia ${state.day || 1}`,
        text: `🏳️ [Rendição na Arena] Sem saída, ${lLbl} rendeu-se para ${wLbl} em ${loser.zone} e deixou a disputa vivo.`,
        chips: ["Rendição IA"]
      });
    } else {
      loser.alive = false;
      if (loser.fighter) loser.fighter.hp = 0;
      winner.kills = (winner.kills || 0) + 1;
      if (winner.fighter) {
        winner.fighter.hp = Math.max(18, Math.round(winner.fighter.hp * 0.76));
        winner.fighter.pg = (winner.fighter.pg || 50) + 4; // Quem vence fica mais perigoso!
      }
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

  return { FIGHT_STYLES, resolveFightStyle, clampCombatPower, decideCombatAction, runStrategicWarTurn };
})();
