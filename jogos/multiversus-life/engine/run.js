window.MVLife = window.MVLife || {};

window.MVLife.Run = (() => {
  const SAVE_KEY = "mv_life_run_save_v1";
  const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const norm = (s = "") => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function pickLocalNpc(locationName, liveSync, eventsData) {
    const npcs = liveSync?.atlas?.npcs || [];
    const target = norm(locationName);
    const localPool = npcs.filter((n) => norm(n.locationName || "").includes(target) || target.includes(norm(n.locationName || "___")));
    if (localPool.length) return pick(localPool).name;
    return pick(eventsData.proceduralNames);
  }

  function calcAge(cycle, ageRate) {
    if (cycle <= 12) return Math.max(1, Math.round(cycle * (ageRate || 1)));
    const extra = cycle - 12;
    const accel = 12 + Math.pow(extra / 38, 1.45) * 188;
    return Math.round(accel * (ageRate || 1));
  }

  function createNewRun({ name, originId, classId, potential, locationId, rules, eventsData, liveSync }) {
    const ori = rules.origins.find((o) => o.id === originId) || rules.origins[0];
    const loc = rules.locations.find((l) => l.id === locationId) || rules.locations[0];
    const totalCycles = rnd(12, 24); // Ritmo ágil para testes (expansível até 50)
    const totalDays = rnd(7, 14);

    const state = {
      phase: "cycles", // cycles -> lobby_transition -> adventure_day -> adventure_night -> combat -> feast -> ended
      name: name || "Viajante",
      originId: ori.id,
      classId: classId || rules.classes[0].id,
      potential: potential || "A",
      locationId: loc.id,
      cycle: 1,
      totalCycles,
      age: 1,
      stats: {
        arcanismo: rnd(6, 18), atletismo: rnd(6, 18), experiencia: rnd(6, 18),
        vontade: rnd(6, 18), amizade: rnd(6, 18), saude: rnd(55, 78), unidades: rnd(15, 35)
      },
      temperament: { justica: 0, obsessao: 0, compaixao: 0, ambicao: 0 },
      techniques: [{ id: eventsData.techniques[0].id, name: eventsData.techniques[0].name, mastery: 1, xp: 0 }],
      systemPoints: 2,
      preDeaths: 0,
      pendingEvent: null,
      // Aventura
      day: 1,
      totalDays,
      zones: ["Setor Central (Feast)", "Ruínas do Norte", "Distrito Industrial", "Cais Nebuloso", "Torre de Vigia", "Subsolo Nexus"],
      currentZone: "Distrito Industrial",
      rivals: [],
      fighter: null,
      activeCombat: null,
      log: [`🌅 Ano 1 em ${loc.name}: ${name || "Viajante"} (${ori.name}, Potencial ${potential}) inicia sua vida na Dimensão X. A convocação da CPJAUR ocorrerá no Ciclo ${totalCycles}.`]
    };

    saveRun(state);
    return state;
  }

  function saveRun(state) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (_) {}
  }
  function loadRun() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch { return null; }
  }
  function clearRun() { localStorage.removeItem(SAVE_KEY); }

  function stepCycle(state, focus, rules, eventsData, liveSync) {
    if (state.phase !== "cycles") return state;
    const ori = rules.origins.find((o) => o.id === state.originId) || rules.origins[0];
    const loc = rules.locations.find((l) => l.id === state.locationId) || rules.locations[0];

    // Aplica foco do ciclo
    if (focus === "arcanismo") { state.stats.arcanismo += rnd(6, 12); state.log.push(`Ciclo ${state.cycle}: Treino de Arcanismo (+Arcanismo).`); }
    else if (focus === "atletismo") { state.stats.atletismo += rnd(6, 12); state.log.push(`Ciclo ${state.cycle}: Treino físico intenso (+Atletismo).`); }
    else if (focus === "experiencia") { state.stats.experiencia += rnd(6, 12); state.log.push(`Ciclo ${state.cycle}: Investigação e estudo (+Experiência).`); }
    else if (focus === "social") { state.stats.amizade += rnd(6, 11); state.stats.vontade += rnd(4, 8); state.log.push(`Ciclo ${state.cycle}: Vínculos e convivência (+Amizade, +Vontade).`); }
    else if (focus === "tecnica") {
      const t = state.techniques[0];
      t.xp += 1;
      if (t.xp >= 2 && t.mastery < 3) { t.mastery += 1; t.xp = 0; state.log.push(`📘 Técnica "${t.name}" subiu para Maestria ${t.mastery}!`); }
      else state.log.push(`Ciclo ${state.cycle}: Praticou "${t.name}" (${t.xp}/2 para próximo nível).`);
    } else if (focus === "procurar") {
      state.stats.unidades += rnd(8, 18);
      state.stats.experiencia += rnd(3, 7);
      state.log.push(`Ciclo ${state.cycle}: Buscou recursos e equipamentos em ${loc.name} (+Unidades).`);
    } else if (focus === "descansar") {
      state.stats.saude = Math.min(100, state.stats.saude + rnd(10, 18));
      state.log.push(`Ciclo ${state.cycle}: Descansou e recuperou Saúde (${state.stats.saude}).`);
    }

    // 65% de chance de procar um evento aleatório local (com NPC real da região!)
    if (Math.random() < 0.65 && eventsData.cycleEvents?.length) {
      const tpl = pick(eventsData.cycleEvents);
      const npcName = pickLocalNpc(loc.name, liveSync, eventsData);
      state.pendingEvent = {
        ...tpl,
        npcName,
        renderedText: tpl.text.replace(/\{LOCAL\}/g, loc.name).replace(/\{NPC\}/g, npcName)
      };
    } else {
      advanceCycleCounter(state, ori);
    }

    saveRun(state);
    return state;
  }

  function resolveCycleEvent(state, choiceIdx, rules) {
    const ev = state.pendingEvent;
    if (!ev) return state;
    const ch = ev.choices[choiceIdx];
    if (!ch) return state;

    if (ch.costUnidades && state.stats.unidades < ch.costUnidades) {
      state.log.push(`⚠ Unidades insuficientes (${state.stats.unidades}/${ch.costUnidades}).`);
      return state;
    }
    if (ch.costUnidades) state.stats.unidades -= ch.costUnidades;
    Object.entries(ch.effects || {}).forEach(([k, v]) => {
      state.stats[k] = Math.max(0, (state.stats[k] || 0) + v);
      if (k === "saude") state.stats.saude = Math.min(100, state.stats.saude);
    });
    Object.entries(ch.temp || {}).forEach(([k, v]) => {
      state.temperament[k] = (state.temperament[k] || 0) + v;
    });
    state.log.push(`🎲 ${ch.log.replace(/\{NPC\}/g, ev.npcName)}`);
    state.pendingEvent = null;

    const ori = rules.origins.find((o) => o.id === state.originId) || rules.origins[0];
    advanceCycleCounter(state, ori);
    saveRun(state);
    return state;
  }

  function advanceCycleCounter(state, ori) {
    state.cycle += 1;
    state.age = calcAge(state.cycle, ori.ageRate);
    if (state.cycle > state.totalCycles) {
      state.phase = "lobby_transition";
      state.log.push(`🚨 CICLO ${state.totalCycles} ATINGIDO! Agentes da CPJAUR batem à sua porta e te conduzem à máquina de transferência do LOBBY...`);
    }
  }

  function enterAdventure(state, rules, eventsData, liveSync) {
    state.fighter = window.MVLife.Stats.buildFighter({
      name: state.name, originId: state.originId, classId: state.classId,
      potential: state.potential, locationId: state.locationId,
      stats: state.stats, systemPoints: state.systemPoints, infoKnown: 20
    }, rules);

    // Gera 6 Rivais (mistura de canônicos do live-sync.json + procedurais)
    const canonPool = (liveSync?.atlas?.npcs || []).slice();
    const rivals = [];
    for (let i = 0; i < 6; i++) {
      let rName = pick(eventsData.proceduralNames) + " #" + (i + 1);
      let isCanon = false;
      if (i < 3 && canonPool.length) {
        const idx = Math.floor(Math.random() * canonPool.length);
        rName = canonPool.splice(idx, 1)[0].name;
        isCanon = true;
      }
      const rPot = pick(["C", "B", "A", "A", "S"]);
      const rCls = pick(rules.classes).id;
      const rOri = pick(rules.origins).id;
      const f = window.MVLife.Stats.makePresetByPotential(rName, rPot, rCls, rOri, rules);
      f.isCanon = isCanon;
      f.alive = true;
      f.surrendered = false;
      f.zone = pick(state.zones);
      f.wish = pick(eventsData.wishes);
      f.infoKnown = 15;
      rivals.push(f);
    }

    state.rivals = rivals;
    state.day = 1;
    state.phase = "adventure_day";
    state.log.push(`🌐 EXPERIMENTO INICIADO! Duração prevista: ${state.totalDays} dias até o FEAST. 6 outros Seres entraram na arena.`);
    saveRun(state);
    return state;
  }

  function doDayAction(state, action, eventsData) {
    if (state.phase !== "adventure_day") return state;
    const aliveRivals = state.rivals.filter((r) => r.alive && !r.surrendered);
    const localRival = aliveRivals.find((r) => r.zone === state.currentZone) || aliveRivals[0];

    if (action === "investigar" && localRival) {
      localRival.infoKnown = Math.min(100, (localRival.infoKnown || 15) + 25);
      state.log.push(`🔍 [Dia ${state.day}] Investigou ${localRival.name} em ${state.currentZone} (Info: ${localRival.infoKnown}%).`);
    } else if (action === "conversar" && localRival) {
      localRival.affinity = Math.min(5, (localRival.affinity || 0) + 1);
      state.temperament.compaixao += 1;
      state.log.push(`💬 [Dia ${state.day}] Conversou com ${localRival.name} (Afinidade: ${localRival.affinity > 0 ? "+" : ""}${localRival.affinity}).`);
    } else if (action === "preparar") {
      state.fighter.hp = Math.min(state.fighter.hpMax, state.fighter.hp + Math.round(state.fighter.hpMax * 0.22));
      state.fighter.nexus = Math.min(state.fighter.nexusMax, state.fighter.nexus + Math.round(state.fighter.nexusMax * 0.25));
      state.log.push(`⛺ [Dia ${state.day}] Reforçou base em ${state.currentZone} (+22% HP, +25% Nexus).`);
    } else if (action === "explorar") {
      const tpl = pick(eventsData.dayEvents);
      state.pendingEvent = {
        ...tpl,
        rivalRef: localRival?.name || "Desconhecido",
        renderedText: tpl.text.replace(/\{ZONA\}/g, state.currentZone).replace(/\{RIVAL\}/g, localRival?.name || "um Ser")
      };
      saveRun(state);
      return state;
    }

    state.phase = "adventure_night";
    saveRun(state);
    return state;
  }

  function resolveDayEvent(state, choiceIdx) {
    const ev = state.pendingEvent;
    if (!ev) return state;
    const ch = ev.choices[choiceIdx];
    const rival = state.rivals.find((r) => r.name === ev.rivalRef);
    if (ch.infoGain && rival) rival.infoKnown = Math.min(100, (rival.infoKnown || 0) + ch.infoGain);
    if (ch.affinity && rival) rival.affinity = Math.max(-5, Math.min(5, (rival.affinity || 0) + ch.affinity));
    if (ch.unidades) state.stats.unidades += ch.unidades;
    if (ch.healHpPct) state.fighter.hp = Math.min(state.fighter.hpMax, state.fighter.hp + Math.round(state.fighter.hpMax * ch.healHpPct / 100));
    if (ch.healNxPct) state.fighter.nexus = Math.min(state.fighter.nexusMax, state.fighter.nexus + Math.round(state.fighter.nexusMax * ch.healNxPct / 100));
    if (ch.spCheck && state.stats.experiencia >= ch.spCheck) state.fighter.systemPoints += 1;
    if (ch.saude) state.stats.saude = Math.min(100, state.stats.saude + ch.saude);

    state.log.push(`📌 ${ch.log.replace(/\{RIVAL\}/g, ev.rivalRef)}`);
    state.pendingEvent = null;
    state.phase = "adventure_night";
    saveRun(state);
    return state;
  }

  function doNightAction(state, action, targetIdx) {
    if (state.phase !== "adventure_night") return state;
    const alive = state.rivals.filter((r) => r.alive && !r.surrendered);

    if (action === "cacar" && alive.length) {
      const target = alive[targetIdx] || alive[0];
      state.fighter.infoKnown = target.infoKnown || 20;
      state.activeCombat = {
        player: state.fighter,
        enemy: target,
        scenario: "1v1",
        turn: 0,
        ended: false,
        winner: null,
        initiator: "player",
        history: [`🌙 [Noite ${state.day}] Você emboscou ${target.name} em ${state.currentZone}! (+▲ Iniciativa nas 2 primeiras rodadas)`]
      };
      state.phase = "combat";
      saveRun(state);
      return state;
    }

    if (action === "ocultar") {
      if (Math.random() < 0.25 && alive.length) {
        const hunter = pick(alive);
        state.fighter.infoKnown = hunter.infoKnown || 20;
        state.activeCombat = {
          player: state.fighter, enemy: hunter, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: "enemy",
          history: [`⚠️ [Noite ${state.day}] ${hunter.name} encontrou seu esconderijo!`]
        };
        state.phase = "combat";
        saveRun(state);
        return state;
      }
      state.log.push(`🌑 [Noite ${state.day}] Passou a noite oculto em segurança.`);
    }

    endNightAndRest(state);
    saveRun(state);
    return state;
  }

  function finishCombatInRun(state) {
    const c = state.activeCombat;
    if (!c) return state;
    if (c.winner === "player") {
      c.enemy.alive = false;
      state.fighter.systemPoints += 1;
      state.log.push(`🏆 Você derrotou ${c.enemy.name} e reivindicou +1 System Point!`);
    } else if (c.winner === "enemy") {
      state.stats.saude = Math.max(0, state.stats.saude - 35);
      state.fighter.hp = Math.round(state.fighter.hpMax * 0.25);
      c.enemy.affinity = Math.max(-5, (c.enemy.affinity || 0) - 2);
      state.log.push(`🩸 Você perdeu para ${c.enemy.name} (-35 Saúde → ${state.stats.saude}). Rancor registrado!`);
      if (state.stats.saude <= 0) {
        state.phase = "ended";
        state.epilogue = { title: "💀 MORTE DEFINITIVA", text: `Sua Saúde chegou a 0 no Dia ${state.day} contra ${c.enemy.name}. A run terminou.` };
        state.activeCombat = null;
        saveRun(state);
        return state;
      }
    } else if (c.winner === "alianca") {
      state.log.push(`🤝 ${c.enemy.name} agora é seu aliado!`);
    }
    state.activeCombat = null;
    endNightAndRest(state);
    saveRun(state);
    return state;
  }

  function endNightAndRest(state) {
    // Descanso entre dias (fórmulas oficiais)
    const f = state.fighter;
    const fator = state.stats.saude >= 40 ? 1.0 : 0.5;
    const hpRec = Math.round(f.hpMax * Math.min(0.75, 0.25 + f.attrs.corpo * 0.015) * fator);
    const nxRec = Math.round((4 + Math.floor(f.attrs.poder * 1.0)) * fator);
    f.hp = Math.min(f.hpMax, f.hp + hpRec);
    f.nexus = Math.min(f.nexusMax, f.nexus + nxRec);

    // Mundo encolhe
    if (state.zones.length > 1) {
      const closed = state.zones.pop();
      if (state.currentZone === closed) state.currentZone = state.zones[0];
      state.rivals.forEach((r) => { if (r.zone === closed) r.zone = state.zones[0]; });
      state.log.push(`🌪️ O setor "${closed}" colapsou! Zonas restantes: ${state.zones.length}. Descanso: +${hpRec} HP, +${nxRec} Nexus.`);
    }

    state.day += 1;
    const remainingHostiles = state.rivals.filter((r) => r.alive && !r.surrendered && (r.affinity || 0) < 3);
    if (state.day > state.totalDays || remainingHostiles.length === 0) {
      state.phase = "feast";
      state.log.push(`🔥 O FEAST COMEÇOU! Hora de reivindicar os System Points finais e decidir o destino do seu Desejo.`);
    } else {
      state.phase = "adventure_day";
    }
  }

  function resolveFeast(state, mode) {
    const allies = state.rivals.filter((r) => r.alive && (r.affinity || 0) >= 3);
    const topTemp = Object.entries(state.temperament).sort((a, b) => b[1] - a[1])[0] || ["justica", 0];

    let title = "👑 DESEJO REALIZADO NO FEAST";
    let text = "";
    if (mode === "split" && allies.length) {
      title = "🤝 DESEJO DIVIDIDO PELA METADE";
      text = `Você e seu aliado ${allies[0].name} dividiram o Desejo no Feast. Com Temperamento dominante "${topTemp[0].toUpperCase()}", ambos deixaram uma marca permanente na Dimensão X.`;
    } else if (mode === "claim") {
      title = `👑 VITÓRIA NO FEAST (${topTemp[0].toUpperCase()})`;
      text = `Com ${state.fighter.systemPoints} System Points reunidos no Dia ${Math.min(state.day, state.totalDays)}, você impôs sua vontade no Feast e realizou seu Desejo.`;
    } else {
      title = "🚪 DESISTÊNCIA ESTRATÉGICA";
      text = `Você abriu mão do Desejo no Feast para sobreviver e retornar à Dimensão X levando tudo o que aprendeu.`;
    }

    state.phase = "ended";
    state.epilogue = { title, text, topTemp: topTemp[0] };
    saveRun(state);
    return state;
  }

  function buildRunReport(state) {
    return [
      `=== RELATÓRIO DE RUN — MULTIVERSUS LIFE (FASE 2 BETA) ===`,
      `Ser: ${state.name} | Origem: ${state.originId} | Classe: ${state.classId} | Potencial: ${state.potential}`,
      `Ciclos vividos: ${state.cycle - 1}/${state.totalCycles} (Idade final: ${state.age}) | Dias na Aventura: ${state.day}/${state.totalDays}`,
      `Estatísticas Finais: Arc ${state.stats.arcanismo} | Atl ${state.stats.atletismo} | Exp ${state.stats.experiencia} | Von ${state.stats.vontade} | Ami ${state.stats.amizade} | Saúde ${state.stats.saude} | Uni ${state.stats.unidades}`,
      `Temperamento: ${JSON.stringify(state.temperament)}`,
      `System Points: ${state.fighter?.systemPoints ?? state.systemPoints} | Resultado: ${state.epilogue?.title || state.phase}`
    ].join("\n");
  }

  return {
    createNewRun, saveRun, loadRun, clearRun,
    stepCycle, resolveCycleEvent, enterAdventure,
    doDayAction, resolveDayEvent, doNightAction,
    finishCombatInRun, resolveFeast, buildRunReport
  };
})();
