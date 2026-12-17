window.MVLife = window.MVLife || {};

window.MVLife.Intel = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  const WISH_LIST = [
    { id: "wish_revive",   label: "Trazer de volta alguém perdido",       theme: "compaixao", clash: "ambicao",   desc: "Quer dobrar as leis do Nexus para devolver a vida a quem ama." },
    { id: "wish_destroy",  label: "Destruir a CPJAUR e o Lobby",          theme: "justica",   clash: "ambicao",   desc: "Deseja quebrar a gaiola do Sistema para libertar todos os Jogadores." },
    { id: "wish_power",    label: "Poder absoluto acima dos deuses",      theme: "ambicao",   clash: "compaixao", desc: "Busca ascender ao topo do Multiverso sem se curvar a ninguém." },
    { id: "wish_home",     label: "Retornar ao universo de origem",       theme: "compaixao", clash: "obsessao",  desc: "Só quer apagar o pesadelo da Dimensão X e voltar para casa." },
    { id: "wish_truth",    label: "Descobrir a verdade sobre o Guia",     theme: "justica",   clash: "obsessao",  desc: "Quer arrancar o véu da Coroa de Karsus e das camadas da realidade." },
    { id: "wish_peace",    label: "Paz definitiva para seu continente",   theme: "compaixao", clash: "ambicao",   desc: "Quer encerrar as guerras, a Ruína e proteger sua terra natal." },
    { id: "wish_vanish",   label: "Sumir dos radares e viver livre",      theme: "justica",   clash: "obsessao",  desc: "Deseja uma vida anônima longe da CPJAUR, da D.R.A.G.O.N. e dos Primordiais." },
    { id: "wish_conquer",  label: "Subjugar a Dimensão X inteira",        theme: "obsessao",  clash: "justica",   desc: "Acredita que apenas força absoluta pode impor ordem ao caos." }
  ];

  const HISTORY_SNIPPETS = [
    "Sobreviveu ao Reset treinando isolado nas fronteiras antes da convocação.",
    "Carrega cicatrizes de uma missão fracassada ligada a agentes da CPJAUR.",
    "Era respeitado em seu continente natal, mas desapareceu após entrar numa Fissura.",
    "Fugiu de perseguições políticas e jurou nunca mais ficar sem poder de resposta.",
    "Participou de combates clandestinos para pagar dívidas antes do chamado do Lobby.",
    "Acredita que o Lobby esconde memórias apagadas de sua vida anterior."
  ];

  function getSurrenderThreshold(personalityId, isSystemDestroyer) {
    if (isSystemDestroyer) return 0; // Nunca se rende
    if (["caotico", "obsessao", "orgulhoso", "honrado"].includes(personalityId)) {
      return Math.random() < 0.55 ? 0 : 0.02; // Nunca ou só em 2%
    }
    if (["sarcastico", "calculista", "frio", "ironico", "ambicioso"].includes(personalityId)) {
      return 0.15; // Rende-se em 15% se não morrer antes
    }
    return Math.random() < 0.5 ? 0.15 : 0.02;
  }

  function ensureIntelState(state, rules) {
    if (!state) return state;
    if (!state.playerWish) {
      const t = state.temperament || {};
      const top = Object.entries(t).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0]?.[0] || "justica";
      const pref = WISH_LIST.filter((w) => w.theme === top);
      state.playerWish = pick(pref.length ? pref : WISH_LIST);
    }
    if (!state.baseRes) {
      state.baseRes = { fort: 1, stealth: 1, supplies: 2 };
    }
    if (!state.intelMeta) {
      state.intelMeta = { lastMercDay: 0, lastHideDay: 0, lastSpontDay: 0, lastBaseActionKey: null, surrenderedRivals: [] };
    }
    const map = state.adventureMap || [];
    (state.rivals || []).forEach((r, idx) => {
      if (r.exposureOnPlayer === undefined) r.exposureOnPlayer = rnd(4, 12);
      if (!r.wish) r.wish = pick(WISH_LIST);
      if (!r.historyBg) r.historyBg = HISTORY_SNIPPETS[idx % HISTORY_SNIPPETS.length];
      if (r.surrenderAt === undefined) r.surrenderAt = getSurrenderThreshold(r.personalityId, r.isSystemDestroyer);
      if (!r.seenSkills) r.seenSkills = {}; // { skillName: count }
      if (!r.base) {
        r.base = {
          zone: r.zone || (map[idx % Math.max(1, map.length)]?.name || state.currentZone),
          fort: rnd(1, 3),
          hp: 100,
          discovered: Boolean(r.hideoutFound || r.isSystemDestroyer)
        };
      }
      if (r.surrendered === undefined) r.surrendered = false;
    });
    return state;
  }

  function getBaseActionTurnKey(state) {
    return `${Number(state.day) || 1}:${state.phase}:${state.warPeriod || "period"}`;
  }

  function getBaseAttackHpCost(state) {
    const hp = Number(state?.fighter?.hp);
    const hpMax = Number(state?.fighter?.hpMax);
    if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hpMax <= 0) return null;
    return { hp, amount: Math.round(hpMax * 0.09) };
  }

  function getRivalBaseActionAvailability(state, rivalId, mode) {
    const unavailable = (reason) => ({ ok: false, reason });
    if (!state) return unavailable("Run indisponível.");
    if (!["adventure_day", "adventure_night"].includes(state.phase)) {
      return unavailable("Disponível somente durante as ações do Lobby.");
    }
    if (state.pendingEvent || state.pendingEventQueue?.length) {
      return unavailable("Aguarde ou resolva o evento pendente antes de agir.");
    }
    if (state.warPeriod === "dia0" && !state.warTutorialDone) {
      return unavailable("Conclua o briefing da CPJAUR antes de agir.");
    }

    ensureIntelState(state);
    const rv = (state.rivals || []).find((r) => r.id === rivalId && r.alive && !r.surrendered);
    if (!rv) return unavailable("Este competidor não está mais disponível.");
    const info = Math.max(Number(rv.info) || 0, Number(rv.infoKnown) || 0);
    if (!rv.base?.discovered && !rv.hideoutFound && info < 50) {
      return unavailable("Localize a base ou alcance 50% de Info para agir.");
    }
    if (Number(rv.base?.hp ?? 100) <= 0) return unavailable("Esta base já foi destruída.");
    if (!["spy", "attack", "hire"].includes(mode)) return unavailable("Ação de base desconhecida.");
    if (state.intelMeta.lastBaseActionKey === getBaseActionTurnKey(state)) {
      return unavailable("Você já gastou sua ação deste período.");
    }

    if (mode === "hire") {
      if ((Number(state.intelMeta.lastMercDay) || 0) === (Number(state.day) || 1)) {
        return unavailable("Mercenários só podem ser contratados uma vez por dia.");
      }
      if ((Number(state.stats?.unidades) || 0) < 25) return unavailable("Você precisa de 25 Unidades.");
      return { ok: true, reason: "Custa 25 Unidades, uma vez por dia, e consome o período." };
    }
    if (mode === "attack") {
      const hpCost = getBaseAttackHpCost(state);
      if (!hpCost) return unavailable("HP de combate indisponível para pagar o custo do ataque.");
      if (hpCost.hp - hpCost.amount < 10) {
        return unavailable("HP insuficiente: o ataque custa 9% do HP máximo e exige manter pelo menos 10 HP.");
      }
      return { ok: true, reason: "Consome o período, causa dano à base e custa 9% do seu HP." };
    }
    return { ok: true, reason: "Consome o período; aumenta sua Info e sua exposição." };
  }

  // Investigar qualquer rival (perto = mais info + chance de contato; longe = menos info, sem confronto)
  function investigateTarget(state, rivalId) {
    ensureIntelState(state);
    const rv = (state.rivals || []).find((r) => r.id === rivalId && r.alive && !r.surrendered);
    if (!rv) return { ok: false, msg: "Alvo inválido ou já fora da guerra." };

    const map = state.adventureMap || [];
    const myIdx = map.findIndex((z) => z.name === state.currentZone);
    const rvIdx = map.findIndex((z) => z.name === rv.zone);
    const dist = (myIdx >= 0 && rvIdx >= 0) ? Math.abs(myIdx - rvIdx) : 2;
    const isNear = dist <= 1;

    // Mais demorado para descobrir: perto +11~15%, longe +6~10%
    const expBonus = Math.floor((state.stats?.experiencia || 20) / 35);
    const gain = isNear ? (rnd(11, 15) + expBonus) : (rnd(6, 9) + Math.floor(expBonus * 0.6));
    rv.info = Math.min(100, Math.max(rv.info || 0, rv.infoKnown || 0) + gain); rv.infoKnown = rv.info;
    if (rv.info >= 25) rv.metPlayer = true;
    if (rv.info >= 50) {
      rv.hideoutFound = true;
      if (rv.base) rv.base.discovered = true;
    }

    // Investigar perto aumenta um pouco a exposição do jogador
    if (isNear) rv.exposureOnPlayer = Math.min(100, (rv.exposureOnPlayer || 0) + rnd(6, 11));
    else rv.exposureOnPlayer = Math.min(100, (rv.exposureOnPlayer || 0) + rnd(1, 4));

    const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
    const modeTxt = isNear ? "Rastreamento Próximo" : "Análise à Distância (Sem risco de confronto)";
    const unlockedTxt = rv.info >= 95 ? "Ficha Completa liberada!" : (rv.info >= 75 ? "Desejo e Atributos revelados!" : (rv.info >= 50 ? "Origem, Classe e Base descobertos!" : (rv.info >= 25 ? "Identidade e Personalidade descobertas!" : "Pistas iniciais coletadas.")));

    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Dia ${state.day || 1}`,
      text: `🔍 [${modeTxt}] Você estudou rastros de ${lbl} (+${gain}% Info → ${rv.info}%). ${unlockedTxt}`,
      chips: [`Dossiê ${rv.info}%`, isNear ? "Perto" : "Longe (Seguro)"]
    });

    // Se perto (mesma zona), pode abrir cena de contato espontâneo!
    let contactEvent = null;
    if (dist === 0 && Math.random() < 0.48) {
      contactEvent = buildSpontaneousContactEvent(state, rv);
    }
    return { ok: true, gain, isNear, contactEvent };
  }

  // Ação de Se Ocultar (não ganha info, mas derruba exposição e protege base)
  function hideAndReduceExposure(state) {
    ensureIntelState(state);
    const red = rnd(18, 26);
    (state.rivals || []).filter((r) => r.alive).forEach((r) => {
      r.exposureOnPlayer = Math.max(0, (r.exposureOnPlayer || 0) - red);
    });
    if (state.baseRes) state.baseRes.stealth = Math.min(5, (state.baseRes.stealth || 1) + 1);
    state.intelMeta.lastHideDay = state.day || 1;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Dia ${state.day || 1}`,
      text: `🕵️ [Ocultação & Contrainformação] Você apagou pegadas, camuflou sua aura e desviou sensores. Exposição reduzida em -${red}% frente a todos os grupos!`,
      chips: [`Exposição -${red}%`, "Sigilo ▲"]
    });
    return { ok: true, red };
  }

  // IA Informacional dos NPCs (roda todo dia e avisa o jogador)
  function runNpcIntelTurn(state) {
    ensureIntelState(state);
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    if (!alive.length) return;
    const stealthMit = (state.baseRes?.stealth || 1) * 2;
    const alerts = [];

    alive.forEach((r) => {
      // NPCs com perfil calculista/frio/estrategista investigam mais
      const intelDrive = ["calculista", "frio", "visionario", "sarcastico"].includes(r.personalityId) ? 0.65 : 0.42;
      if (Math.random() < intelDrive) {
        const sameZone = r.zone === state.currentZone;
        const inc = Math.max(2, rnd(sameZone ? 9 : 4, sameZone ? 16 : 9) - stealthMit);
        r.exposureOnPlayer = Math.min(100, (r.exposureOnPlayer || 0) + inc);
        if (r.exposureOnPlayer >= 60 && Math.random() < 0.45) {
          const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(r) : r.name;
          alerts.push(`${lbl} elevou vigilância sobre você (Exposição: ${r.exposureOnPlayer}%).`);
        }
      }
    });

    if (alerts.length) {
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Dia ${state.day || 1}`,
        text: `📡 [Alerta de Exposição] ${alerts[0]}`,
        chips: ["Contrainformação"]
      });
    }
  }

  // Gerenciamento da própria Base (Fortificar / Camuflar / Suprimentos)
  function managePlayerBase(state, mode) {
    ensureIntelState(state);
    if (!state.playerBase?.zone) return { ok: false, msg: "Construa uma Base primeiro no mapa." };
    const cost = 15;
    if ((state.stats?.unidades || 0) < cost) return { ok: false, msg: `Precisa de ${cost} Unidades para aprimorar a Base.` };
    state.stats.unidades -= cost;
    if (mode === "fort") {
      state.baseRes.fort = Math.min(4, (state.baseRes.fort || 1) + 1);
      state.playerBase.level = state.baseRes.fort;
      state.chronicle.unshift({ meta: `Dia ${state.day || 1}`, text: `🧱 [Base Fortificada] Barricadas e runas defensivas elevadas para Nível ${state.baseRes.fort} (-${cost} Uni).`, chips: [`Fortificação Nv.${state.baseRes.fort}`] });
    } else if (mode === "stealth") {
      state.baseRes.stealth = Math.min(5, (state.baseRes.stealth || 1) + 1);
      (state.rivals || []).forEach((r) => { r.exposureOnPlayer = Math.max(0, (r.exposureOnPlayer || 0) - 12); });
      state.chronicle.unshift({ meta: `Dia ${state.day || 1}`, text: `🌫️ [Base Camuflada] Barreiras de sigilo elevadas para Nv.${state.baseRes.stealth} (-${cost} Uni, Exposição -12%).`, chips: [`Camuflagem Nv.${state.baseRes.stealth}`] });
    } else {
      state.baseRes.supplies = (state.baseRes.supplies || 0) + 2;
      if (state.fighter) {
        state.fighter.hp = Math.min(state.fighter.hpMax, state.fighter.hp + Math.round(state.fighter.hpMax * 0.22));
        state.fighter.nexus = Math.min(state.fighter.nexusMax, state.fighter.nexus + Math.round(state.fighter.nexusMax * 0.25));
      }
      state.chronicle.unshift({ meta: `Dia ${state.day || 1}`, text: `📦 [Suprimentos da Base] Estoque médico e energético reabastecido (-${cost} Uni, +HP/+NX).`, chips: ["Suprimentos +2", "+HP/+NX"] });
    }
    return { ok: true };
  }

  function fortifyPlayerBaseAtNight(state) {
    if (!state) return { ok: false, msg: "Run indisponível." };
    if (state.phase !== "adventure_night" || state.pendingEvent || state.activeCombat || state.activePve) {
      return { ok: false, msg: "A Base só pode ser fortificada antes de uma ação noturna disponível." };
    }
    ensureIntelState(state);
    if (!state.playerBase?.zone) return { ok: false, msg: "Construa uma Base antes de fortificá-la." };
    if (state.playerBase.zone !== state.currentZone) return { ok: false, msg: "Você precisa estar na sua Base para fortificá-la." };

    const currentFort = Math.min(4, Math.max(1, Math.floor(Number(state.baseRes.fort) || 1)));
    if (currentFort >= 4) return { ok: false, msg: "A fortificação da Base já atingiu o limite." };
    const nextFort = currentFort + 1;
    state.baseRes.fort = nextFort;
    state.playerBase.level = nextFort;
    state.nightFortifiedDay = Number(state.day) || 1;

    const fighter = state.fighter;
    const hpMax = Math.max(0, Number(fighter?.hpMax) || 0);
    const nexusMax = Math.max(0, Number(fighter?.nexusMax) || 0);
    const hpBefore = Math.max(0, Number(fighter?.hp) || 0);
    const nexusBefore = Math.max(0, Number(fighter?.nexus) || 0);
    if (fighter) {
      fighter.hp = Math.min(hpMax, hpBefore + Math.round(hpMax * 0.04));
      fighter.nexus = Math.min(nexusMax, nexusBefore + Math.round(nexusMax * 0.04));
    }

    return {
      ok: true,
      fortificationLevel: nextFort,
      hpRecovered: fighter ? fighter.hp - hpBefore : 0,
      nexusRecovered: fighter ? fighter.nexus - nexusBefore : 0
    };
  }

  function createNightFalseTrail(state) {
    if (!state) return { ok: false, msg: "Run indisponível." };
    if (state.phase !== "adventure_night" || state.pendingEvent || state.activeCombat || state.activePve) {
      return { ok: false, msg: "O Falso Rastro só pode ser preparado antes de uma ação noturna disponível." };
    }
    ensureIntelState(state);
    let rivalsAffected = 0;
    let exposureReduced = 0;
    (state.rivals || []).filter((r) => r.alive && !r.surrendered).forEach((r) => {
      const currentExposure = Math.max(0, Math.min(100, Number(r.exposureOnPlayer) || 0));
      if (!currentExposure) return;
      const nextExposure = Math.max(0, currentExposure - 12);
      exposureReduced += currentExposure - nextExposure;
      rivalsAffected += 1;
      r.exposureOnPlayer = nextExposure;
    });
    state.nightFalseTrailDay = Number(state.day) || 1;
    return { ok: true, rivalsAffected, exposureReduced };
  }

  // Interações com a Base descoberta de um Rival (Espionar / Atacar Direto / Contratar Mercenários com Unidades)
  function interactRivalBase(state, rivalId, mode) {
    ensureIntelState(state);
    const availability = getRivalBaseActionAvailability(state, rivalId, mode);
    if (!availability.ok) return { ok: false, msg: availability.reason };
    const rv = (state.rivals || []).find((r) => r.id === rivalId && r.alive && !r.surrendered);
    const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
    const turnKey = getBaseActionTurnKey(state);

    if (mode === "spy") {
      const gain = rnd(16, 22);
      rv.info = Math.min(100, Math.max(rv.info || 0, rv.infoKnown || 0) + gain); rv.infoKnown = rv.info;
      rv.exposureOnPlayer = Math.min(100, (rv.exposureOnPlayer || 0) + 8);
      state.chronicle.unshift({
        meta: `Dia ${state.day || 1}`,
        text: `👁️ [Infiltração de Base] Você espionou o esconderijo de ${lbl} em ${rv.base.zone} (+${gain}% Dossiê → ${rv.info}%). Desejo suspeito: "${(typeof rv.wish === 'string' ? rv.wish : (rv.wish?.label || 'Oculto')) || "Oculto"}".`,
        chips: [`Dossiê ${rv.info}%`, "Espionagem"]
      });
      state.intelMeta.lastBaseActionKey = turnKey;
      return { ok: true };
    }

    if (mode === "hire") {
      const mercCost = 25;
      state.stats.unidades -= mercCost;
      state.intelMeta.lastMercDay = state.day || 1;
      rv.base.fort = Math.max(0, (rv.base.fort || 1) - 1);
      rv.base.hp = Math.max(0, (rv.base.hp || 100) - 45);
      let dmg = 0;
      if (rv.fighter || rv.hpMax) {
        dmg = Math.max(12, Math.round((rv.fighter || rv).hpMax * 0.20));
        (rv.fighter || rv).hp = Math.max(5, (rv.fighter || rv).hp - dmg);
      }
      state.chronicle.unshift({
        meta: `Dia ${state.day || 1}`,
        text: `💰 [Ataque Mercenário Contratado!] Você pagou ${mercCost} Unidades para mercenários invadirem a base de ${lbl} em ${rv.base.zone}! Fortificação abalada e ocupante ferido (-${dmg} HP) sem expor sua posição!`,
        chips: [`-${mercCost} Uni`, `Base -45%`, `Alvo -${dmg} HP`]
      });
      state.intelMeta.lastBaseActionKey = turnKey;
      return { ok: true };
    }

    // Ataque direto à base do rival
    rv.base.fort = Math.max(0, (rv.base.fort || 1) - 2);
    rv.base.hp = Math.max(0, (rv.base.hp || 100) - 65);
    rv.exposureOnPlayer = Math.min(100, (rv.exposureOnPlayer || 0) + 18);
    let dmg = 0;
    if (rv.fighter || rv.hpMax) {
      dmg = Math.max(16, Math.round((rv.fighter || rv).hpMax * 0.26));
      (rv.fighter || rv).hp = Math.max(5, (rv.fighter || rv).hp - dmg);
    }
    const hpCost = getBaseAttackHpCost(state);
    state.fighter.hp = Math.max(10, hpCost.hp - hpCost.amount);
    state.chronicle.unshift({
      meta: `Dia ${state.day || 1}`,
      text: `💥 [Cerco Direto à Base!] Você atacou o abrigo de ${lbl} em ${rv.base.zone}: defesas destruídas e rival ferido (-${dmg} HP, você levou -9% HP nas armadilhas).`,
      chips: ["Base Destruída", `Alvo -${dmg} HP`]
    });
    state.intelMeta.lastBaseActionKey = turnKey;
    return { ok: true };
  }

  // Cena de Contato Espontâneo no Lobby (mesmo local, conversa sobre Desejos, troca de informação, cooperação)
  function buildSpontaneousContactEvent(state, rival) {
    ensureIntelState(state);
    const rv = rival || (state.rivals || []).find((r) => r.alive && !r.surrendered && r.zone === state.currentZone);
    if (!rv) return null;
    rv.metPlayer = true;
    const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
    const p = window.MVLife?.Bonds?.getPersonality ? window.MVLife.Bonds.getPersonality(rv.personalityId) : { name: "Misterioso", icon: "🎭" };
    const wishMatch = state.playerWish?.theme === rv.wish?.theme;

    return {
      id: `war_contact_${state.day}_${rv.id}`,
      npcName: `Encontro em ${state.currentZone} • ${lbl}`,
      contactRivalId: rv.id,
      renderedText: `🤝 [Contato na Mesma Zona] Sem aviso prévio, você e ${lbl} (${p.icon} ${p.name}) cruzam olhares em ${state.currentZone}. Em vez de sacar armas imediatamente, o silêncio abre espaço para diálogo sobre o motivo de estarem lutando pelo Desejo.`,
      choices: [
        {
          label: `💬 Falar sobre Desejos ("${state.playerWish?.label}") e sondar o dele`,
          effects: { amizade: wishMatch ? 6 : 2, experiencia: 4 },
          temp: { compaixao: 1 },
          intelBoost: { rivalId: rv.id, info: 16, aff: wishMatch ? 2 : 0, revealWish: true },
          log: wishMatch
            ? `Os desejos de vocês ressoaram! ${lbl} revelou buscar "${(typeof rv.wish === 'string' ? rv.wish : (rv.wish?.label || 'Oculto'))}" (+16% Dossiê, +Afinidade).`
            : `${lbl} ouviu com cautela e deixou escapar seu foco: "${(typeof rv.wish === 'string' ? rv.wish : (rv.wish?.label || 'Oculto'))}" (+16% Dossiê).`
        },
        {
          label: "📂 Propor troca mútua de informações sobre outros competidores",
          effects: { experiencia: 6 },
          temp: { ambicao: 1 },
          intelBoost: { rivalId: rv.id, info: 10, aff: 1, tradeAll: true },
          log: `Vocês trocaram coordenadas de terceiros (+12% Info em outros rivais, mas sua Exposição subiu leve).`
        },
        {
          label: "🧊 Manter distância fria e encerrar o contato sem dar pistas",
          effects: { vontade: 4 },
          temp: { justica: 1 },
          intelBoost: { rivalId: rv.id, info: 5, expDelta: -10 },
          log: `Você manteve postura fechada e impediu ${lbl} de ler sua build (Exposição -10%).`
        }
      ]
    };
  }

  // Registro delicado de habilidades observadas em combate (repetição 2x+ grava definitivamente no Dossiê!)
  function recordObservedSkill(rival, skillName) {
    if (!rival || !skillName) return null;
    rival.seenSkills = rival.seenSkills || {};
    rival.seenSkills[skillName] = (rival.seenSkills[skillName] || 0) + 1;
    if (rival.seenSkills[skillName] === 2) {
      return `📘 [Dossiê Atualizado] Técnica "${skillName}" usada repetidamente por ${rival.name} foi catalogada no Dossiê real!`;
    }
    return null;
  }

  // Checa se um NPC se rende no combate (limiar 2%, 15% ou 0% nunca — e se o hit zerou direto, morre antes de se render!)
  function checkNpcSurrender(rival, prevHp, newHp) {
    if (!rival || rival.isSystemDestroyer || !(rival.fighter || rival)) return { surrendered: false };
    const thr = rival.surrenderAt ?? 0;
    if (thr <= 0) return { surrendered: false };
    // Se o dano levou direto para <= 0, morreu antes de conseguir se render!
    if (newHp <= 0) return { surrendered: false, diedBeforeSurrender: true };
    const ratio = newHp / Math.max(1, (rival.fighter || rival).hpMax || 100);
    if (ratio <= thr) {
      rival.surrendered = true;
      rival.alive = false; // Sai da disputa pelo Feast, mas sobrevive!
      return { surrendered: true, thresholdPct: Math.round(thr * 100) };
    }
    return { surrendered: false };
  }

  // Cria a 2ª Ficha Real: MEU SEQUESTRADO (Potencial C..A, sem Selos de Comando, não pode se render!)
  function createKidnappedAlly(state, rules, name, relationType = "camarada") {
    const pot = pick(["C", "B", "A"]);
    rules = rules || window.MVLife?._RULES || { origins: [{ id: 'humano' }], classes: [{ id: 'vanguarda' }] };
    const ori = pick(rules.origins || [{ id: "humano" }]);
    const cls = pick(rules.classes || [{ id: "vanguarda" }]);
    const baseStat = pot === "A" ? 62 : (pot === "B" ? 48 : 34);
    const stats = {
      arcanismo: baseStat + rnd(-6, 8),
      atletismo: baseStat + rnd(-6, 8),
      experiencia: baseStat + rnd(-4, 8),
      vontade: baseStat + rnd(-4, 8),
      amizade: 70, saude: 100, unidades: 0
    };
    const fighter = window.MVLife.Stats.buildFighter({
      name: name || "Sequestrado",
      originId: ori.id, classId: cls.id, potential: pot, stats,
      passives: (rules.passives || []).slice(0, 1),
      actives: (rules.actives || []).slice(0, 1)}, rules);
    fighter.systemPoints = 0; // Sem Selos de Comando!
    return {
      name: name || "Kael (Sequestrado)",
      originId: ori.id,
      classId: cls.id,
      potential: pot,
      relationType,
      alive: true,
      wins: 0,
      canSurrender: false,
      systemPoints: 0,
      fighter
    };
  }

  // Envia Meu Sequestrado para lutar por você contra um rival na Guerra!
  function sendKidnappedToFight(state, rivalId) {
    ensureIntelState(state);
    const ally = state.kidnappedAlly;
    if (!ally || !ally.alive || !ally.fighter) return { ok: false, msg: "Você não possui um Sequestrado vivo para enviar." };
    const rv = (state.rivals || []).find((r) => r.id === rivalId && r.alive && !r.surrendered);
    if (!rv) return { ok: false, msg: "Selecione um competidor vivo." };

    const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
    const af = ally.fighter;
    const rf = rv.fighter || rv;
    const aPow = (af.pg || 40) + rnd(-10, 14);
    const rPow = (rf.pg || 45) + rnd(-10, 14);

    if (aPow >= rPow) {
      ally.wins += 1;
      const selfDmg = Math.round(af.hpMax * rnd(20, 42) / 100);
      af.hp = Math.max(8, af.hp - selfDmg);
      const rDmg = Math.round(rf.hpMax * rnd(45, 75) / 100);
      rf.hp = Math.max(0, rf.hp - rDmg);
      const sur = checkNpcSurrender(rv, rf.hp + rDmg, rf.hp);
      if (rf.hp <= 0) {
        rv.alive = false;
        state.chronicle.unshift({ meta: `Dia ${state.day || 1}`, text: `⚔️ [Seu Sequestrado Venceu!] ${ally.name} (Pot ${ally.potential}) enfrentou ${lbl} sem recuar e ELIMINOU o alvo! (${ally.name} ficou com ${Math.round((af.hp / af.hpMax) * 100)}% HP).`, chips: [`${ally.name} Venceu`, "Alvo Eliminado"] });
      } else if (sur.surrendered) {
        state.chronicle.unshift({ meta: `Dia ${state.day || 1}`, text: `🏳️ [Seu Sequestrado Venceu!] ${ally.name} forçou ${lbl} a se RENDER em ${sur.thresholdPct}% HP!`, chips: [`${ally.name} Venceu`, "Rival Rendeu-se"] });
      } else {
        state.chronicle.unshift({ meta: `Dia ${state.day || 1}`, text: `⚔️ [Ataque do Sequestrado] ${ally.name} feriu gravemente ${lbl} (-${rDmg} HP) e voltou vivo para o seu lado!`, chips: [`Alvo -${rDmg} HP`] });
      }
    } else {
      // Sequestrado não pode se render — morre lutando pelo usuário!
      const rDmg = Math.round(rf.hpMax * rnd(25, 45) / 100);
      rf.hp = Math.max(5, rf.hp - rDmg);
      af.hp = 0;
      ally.alive = false;
      state.chronicle.unshift({ meta: `Dia ${state.day || 1}`, text: `💀 [Sacrifício do Sequestrado] Sem Selos de Comando e recusando-se a se render, ${ally.name} lutou até o fim contra ${lbl}, deixando-o ferido (-${rDmg} HP), mas caiu em combate...`, chips: [`${ally.name} Caiu`, `Alvo -${rDmg} HP`] });
    }
    return { ok: true };
  }

  // Modal do Dossiê Real e Completo do NPC (ficha real revelada por faixas de % + skills repetidas em combate)
  function buildFullDossierHtml(state, rv) {
    ensureIntelState(state);
    const info = Math.max(rv.info || 0, rv.infoKnown || 0);
    const p = window.MVLife?.Bonds?.getPersonality ? window.MVLife.Bonds.getPersonality(rv.personalityId) : { name: "Desconhecida", icon: "🎭" };
    const f = rv.fighter || rv;
    const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
    const seenEntries = Object.entries(rv.seenSkills || {});
    const confirmedSkills = seenEntries.filter(([, c]) => c >= 2).map(([n, c]) => `<span class="ar-pill spec">✔ ${n} (${c}x vista)</span>`);
    const hintedSkills = seenEntries.filter(([, c]) => c === 1).map(([n]) => `<span class="ar-pill">❓ Pista: ${n.slice(0, 6)}... (1x)</span>`);
    const surrenderLbl = rv.surrenderAt === 0 ? "Nunca se rende" : `Tenta render-se em ${Math.round(rv.surrenderAt * 100)}% HP`;
    const hasBaseIntel = info >= 50 || rv.base?.discovered || rv.hideoutFound;
    const baseActionButton = (mode, icon, label, detail, buttonClass = "") => {
      const availability = getRivalBaseActionAvailability(state, rv.id, mode);
      return `<button type="button" class="btn dossier-action-btn ${buttonClass}" data-base-act="${rv.id}:${mode}" ${availability.ok ? "" : "disabled"} title="${availability.reason}" aria-disabled="${!availability.ok}">
        <span class="dossier-action-icon">${icon}</span>
        <span class="dossier-action-copy"><strong>${label}</strong><small>${availability.ok ? detail : availability.reason}</small></span>
      </button>`;
    };

    const depthLabel = info >= 90 ? "Dossiê Completo" : (info >= 65 ? "Leitura Profunda" : (info >= 35 ? "Perfil Mapeado" : "Impressão Inicial"));
    const portrait = rv.img || rv.avatarImg || rv.avatarUrl || "";
    const compTrait = rv.compositeLabel || `${p.icon} ${p.name}`;
    const relTag = rv.isNemesis ? "💀 Arqui-Inimigo" : (rv.allied ? "🤝 Aliado" : (rv.betrayed ? "🗡️ Traído" : ((rv.affinity || 0) >= 3 ? "✨ Próximo" : ((rv.affinity || 0) <= -2 ? "💢 Hostil" : "🧭 Neutro"))));
    const rf = rv.fighter || {};
    const hpC = Math.round(rf.hp ?? rf.hpMax ?? 0);
    const hpM = Math.max(1, Math.round(rf.hpMax ?? 100));
    const nxC = Math.round(rf.nexus ?? rf.nexusMax ?? 0);
    const nxM = Math.max(1, Math.round(rf.nexusMax ?? 50));
    const rvActives = Array.isArray(rf.actives) ? rf.actives : [];
    const rvPassives = Array.isArray(rf.passives) ? rf.passives : [];
    const desireText = rv.hiddenDesire?.label || rv.desire || "Sobreviver ao Lobby e impor sua vontade.";
    const histText = rv.backstory || rv.originNote || "Sua história antes do Lobby ainda permanece envolta em segredo.";

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <span class="beta-badge" style="letter-spacing:.06em;">📂 ARQUIVO CONFIDENCIAL • ${depthLabel.toUpperCase()}</span>
        <span style="font-size:11.5px;padding:3px 9px;border-radius:999px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;">${relTag}</span>
      </div>

      <div style="display:flex;align-items:center;gap:14px;padding:12px;border-radius:12px;background:linear-gradient(135deg,rgba(30,41,59,0.75),rgba(15,23,42,0.92));border:1px solid rgba(250,204,21,0.3);margin-bottom:12px;">
        ${info >= 20 && portrait ? `<img src="${portrait}" style="width:74px;height:88px;border-radius:10px;object-fit:cover;object-position:top center;border:2px solid rgba(250,204,21,0.65);flex-shrink:0;" onerror="this.remove()" />` : `<div style="width:74px;height:88px;border-radius:10px;background:#0f172a;border:1px dashed rgba(148,163,184,0.35);display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">👤</div>`}
        <div style="flex:1;">
          <h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:0 0 4px;font-size:17px;">${lbl} ${rv.surrendered ? "<small style='color:#94a3b8;'>(🏳️ Rendido)</small>" : (!rv.alive ? "<small style='color:#f87171;'>(💀 Eliminado)</small>" : "")}</h3>
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:6px;">${info >= 25 ? compTrait : "Perfil comportamental ainda obscuro"}</div>
          <div style="font-size:11.5px;color:#94a3b8;">Seu rastro diante deste competidor: <b style="color:${(rv.exposureOnPlayer || 0) >= 60 ? "#fb7185" : "#86efac"};">${(rv.exposureOnPlayer || 0) >= 60 ? "Alto risco de emboscada" : ((rv.exposureOnPlayer || 0) >= 30 ? "Sob observação" : "Discreto")}</b></div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;font-size:12px;">
        <div class="ca-box"><small style="color:#94a3b8;">Origem &amp; Estilo</small><strong>${info >= 45 ? `${String(rv.origin?.name || rv.originId || '?').toUpperCase()} • ${String(rv.cls?.name || rv.classId || '?').toUpperCase()}` : "Ainda não identificado"}</strong></div>
        <div class="ca-box"><small style="color:#94a3b8;">Refúgio Conhecido</small><strong>${info >= 45 || rv.base?.discovered ? `🏕️ ${rv.base?.zone || rv.zone} (Fortificação Nv.${rv.base?.fort ?? 1})` : "Localização desconhecida"}</strong></div>
        <div class="ca-box"><small style="color:#94a3b8;">Potencial &amp; Postura</small><strong>${info >= 70 ? `Potencial ${typeof rv.potential === 'object' ? rv.potential.code : (rv.potential || '?')} • ${surrenderLbl}` : "Avaliação incompleta"}</strong></div>
        <div class="ca-box"><small style="color:#94a3b8;">Temperamento em Luta</small><strong>${info >= 35 ? (rv.compositeTrait?.desc || p.name) : "Sem registro em combate"}</strong></div>
      </div>

      <div class="ca-box" style="margin-bottom:10px;font-size:12.5px;line-height:1.55;">
        <div style="color:#fde68a;font-weight:700;margin-bottom:4px;">📜 Perfil &amp; Motivação</div>
        <div style="color:#cbd5e1;margin-bottom:6px;">${info >= 45 ? histText : "Colete mais pistas ou converse durante o dia para revelar o passado deste competidor."}</div>
        <div style="color:#7dd3fc;"><b>Motivação na Guerra:</b> ${info >= 70 ? `"${desireText}"` : "Objetivo oculto"}</div>
      </div>

      <div class="ca-box" style="margin-bottom:12px;">
        <div style="color:#86efac;font-weight:700;font-size:12.5px;margin-bottom:8px;">⚔️ Leitura de Combate</div>
        ${info >= 85 || rv.observedInCombat ? `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
            <div>
              <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;"><span style="color:#86efac;">HP</span><b>${hpC}/${hpM}</b></div>
              <div style="height:6px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;"><div style="width:${Math.min(100, Math.round((hpC/hpM)*100))}%;height:100%;background:#22c55e;"></div></div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;"><span style="color:#7dd3fc;">NX</span><b>${nxC}/${nxM}</b></div>
              <div style="height:6px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;"><div style="width:${Math.min(100, Math.round((nxC/nxM)*100))}%;height:100%;background:#38bdf8;"></div></div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;font-size:11.5px;">
            <span style="padding:2px 8px;border-radius:6px;background:rgba(250,204,21,0.16);color:#fde68a;">PG ${Math.round(rf.pg || rv.pg || 50)}</span>
            <span style="padding:2px 8px;border-radius:6px;background:rgba(56,189,248,0.16);color:#7dd3fc;">Def ${Math.round(rf.def || 0)}</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${rvActives.map((a) => `<span style="font-size:11px;padding:3px 8px;border-radius:6px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.35);color:#bae6fd;">⚡ ${a.name}</span>`).join("")}
            ${rvPassives.map((ps) => `<span style="font-size:11px;padding:3px 8px;border-radius:6px;background:rgba(192,132,252,0.14);border:1px solid rgba(192,132,252,0.35);color:#e9d5ff;">✨ ${ps.name}</span>`).join("")}
          </div>
        ` : '<div style="font-size:12px;color:#94a3b8;">Observe o alvo em luta ou aprofunde sua investigação para revelar técnicas e vigor real.</div>'}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
        ${baseActionButton("spy", "👁️", "Espionar Base", "Mapeia defesas e eleva leitura", "")}
        ${baseActionButton("raid", "💥", "Atacar Base", "Invade o refúgio para enfraquecer", "btn-danger")}
        ${baseActionButton("mercs", "🪙", "Mercenários", "Contrata pressão indireta sobre a base", "")}
      </div>

      <button type="button" class="btn" id="btn-close-dossier" style="width:100%;">Fechar Dossiê</button>
    `;
  }

  // Painel de Inteligência, Barra de Exposição, Gerenciamento de Base e Meu Sequestrado (exibido na Guerra)
  function buildIntelDashboardHtml(state) {
    if (!state || state.phase === "cycles" || (state.warPeriod === "dia0" && !state.warTutorialDone)) return "";
    ensureIntelState(state);
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    const maxExp = alive.reduce((m, r) => Math.max(m, r.exposureOnPlayer || 0), 0);
    const expColor = maxExp >= 70 ? "#fb7185" : (maxExp >= 40 ? "#f59e0b" : "#4ade80");

    const rivalRows = (state.rivals || []).map((r) => {
      const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(r) : r.name;
      const st = r.surrendered ? "🏳️ Rendido" : (!r.alive ? "💀 Fora" : (r.zone === state.currentZone ? "📍 Mesma Zona" : "🌐 Outro Setor"));
      return `<div class="intel-r-row">
        <div style="min-width:0;flex:1;">
          <strong style="font-size:11.5px;color:#f8fafc;">${lbl}</strong>
          <div style="font-size:10px;color:#94a3b8;">${st} • Dossiê: <b style="color:var(--tech);">${r.info || 0}%</b> • Sabe de você: <b style="color:${(r.exposureOnPlayer || 0) >= 60 ? "#fb7185" : "#cbd5e1"};">${r.exposureOnPlayer || 0}%</b></div>
        </div>
        <button type="button" class="bond-mini-btn" data-open-dossier="${r.id}">📁 Dossiê</button>
      </div>`;
    }).join("");

    const ally = state.kidnappedAlly;
    const allyCard = ally ? `
      <div class="ca-box" style="margin-top:10px;border-color:${ally.alive ? "#4ade80" : "#f43f5e"};">
        <div class="ca-title">🫂 Meu Sequestrado: ${ally.name} (Potencial ${ally.potential} • ${ally.alive ? "ATIVO" : "CAÍDO"})</div>
        <p>${ally.alive
          ? `Ficha Aliada (${String(ally.originId).toUpperCase()}/${String(ally.classId).toUpperCase()}) • HP ${ally.fighter?.hp}/${ally.fighter?.hpMax} • PG ${ally.fighter?.pg} • 0 Selos • Não pode se render. Abra o Dossiê de um rival para enviá-lo à luta!`
          : `${ally.name} tombou lutando por você nesta guerra.`}</p>
      </div>` : "";

    const baseMgmt = state.playerBase?.zone ? `
      <div class="ca-box" style="margin-top:10px;">
        <div class="ca-title">🏕️ Gerenciamento da Base (${state.playerBase.zone}) — Fort Nv.${state.baseRes.fort} • Camuflagem Nv.${state.baseRes.stealth} • Suprimentos: ${state.baseRes.supplies}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
          <button type="button" class="bond-mini-btn" data-mybase="fort">🧱 Fortificar (15 Uni)</button>
          <button type="button" class="bond-mini-btn" data-mybase="stealth">🌫️ Camuflar (15 Uni)</button>
          <button type="button" class="bond-mini-btn" data-mybase="supplies">📦 Suprimentos +HP/NX (15 Uni)</button>
        </div>
      </div>` : "";

    return `
      <div class="ca-panel" style="border-color:rgba(232,185,90,0.38);">
        <div class="ca-head">
          <strong style="color:var(--gold);">🕵️ CENTRAL DE INTELIGÊNCIA, EXPOSIÇÃO &amp; DOSSIÊS</strong>
          <small style="color:#cbd5e1;">Seu Desejo: <b style="color:#fef3c7;">${state.playerWish?.label}</b></small>
        </div>
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;">
            <span>👁️ Barra de Exposição Máxima (quanto os rivais sabem sobre você)</span>
            <b style="color:${expColor};">${maxExp}%</b>
          </div>
          <div class="align-track" style="height:7px;"><div class="align-fill" style="width:${Math.max(4, maxExp)}%;background:${expColor};"></div></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          
          
        </div>
        <div class="intel-grid">${rivalRows}</div>
        ${baseMgmt}
        ${allyCard}
      </div>`;
  }

  // Cena Final Dramática do Desejo (ao vencer a Guerra / Feast)
  function buildDramaticWishSceneHtml(state) {
    ensureIntelState(state);
    const surrenderedCount = (state.rivals || []).filter((r) => r.surrendered).length;
    const wish = state.playerWish || WISH_LIST[0];
    return `
      <div class="side-card" style="border-color:var(--gold);background:linear-gradient(160deg, rgba(24,18,46,0.98), rgba(4,7,18,0.98));">
        <span class="beta-badge">CLÍMAX DO FEAST • A CÂMARA DO DESEJO</span>
        <h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:10px 0 8px;">✦ O Trono do Lobby se Abre Diante de Você</h3>
        <p style="font-size:13.5px;color:#e2e8f0;line-height:1.65;margin-bottom:12px;">
          O silêncio cai sobre as 2 áreas finais. A voz fria da CPJAUR e o eco do Guia ressoam enquanto o Núcleo do Desejo desce até suas mãos.
          ${surrenderedCount > 0 ? `Ao longe, ${surrenderedCount} competidor(es) que escolheram se render assistem ao seu veredito.` : "Nenhum outro competidor restou de pé na arena."}
          <br/><br/>Seu desejo carregado durante toda a guerra foi: <b style="color:var(--gold);">“${wish.label}”</b>. Qual palavra final você pronuncia?
        </p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="choice-btn" data-wish-final="fulfill">
            <span class="choice-num">✦</span>
            <div style="flex:1;"><div>Concretizar meu Desejo: "${wish.label}"</div><small style="color:var(--gold);">${wish.desc}</small></div>
          </button>
          <button type="button" class="choice-btn" data-wish-final="shatter">
            <span class="choice-num">⚡</span>
            <div style="flex:1;"><div>Estilhaçar o Núcleo do Desejo para desafiar o Sistema</div><small style="color:#fda4af;">Recusa o prêmio da CPJAUR e abre uma cicatriz na malha do Lobby</small></div>
          </button>
          ${surrenderedCount > 0 ? `
          <button type="button" class="choice-btn" data-wish-final="mercy">
            <span class="choice-num">🕊️</span>
            <div style="flex:1;"><div>Usar o Desejo para libertar todos os sobreviventes que se renderam</div><small style="color:#86efac;">Compaixão absoluta — transforma antigos rivais em aliados fora do Lobby</small></div>
          </button>` : ""}
        </div>
      </div>`;
  }


  function investigateArenaNaturally(state) {
    ensureIntelState(state);
    // 28% de chance de captar pista de uma das 4 Joias Multiversais ocultas!
    if (window.MVLife?.Endgame?.investigateJewelClue && Math.random() < 0.28) {
      const jFound = window.MVLife.Endgame.investigateJewelClue(state);
      if (jFound) return { ok: true, jewel: jFound };
    }
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    if (!alive.length) return { ok: false, msg: "Nenhum competidor vivo para investigar." };
    // Prioriza rivais na mesma zona ou adjacentes, mas sem deixar o jogador escolher alvo exato!
    const map = state.adventureMap || state.mapAreas || [];
    const myIdx = map.findIndex((z) => z.name === state.currentZone);
    const near = alive.filter((r) => {
      const ri = map.findIndex((z) => z.name === r.zone);
      return myIdx >= 0 && ri >= 0 && Math.abs(myIdx - ri) <= 1;
    });
    const target = (near.length && Math.random() < 0.65) ? pick(near) : pick(alive);
    return investigateTarget(state, target.id);
  }

  return {
    investigateArenaNaturally, WISH_LIST, ensureIntelState, investigateTarget, hideAndReduceExposure,
    runNpcIntelTurn, managePlayerBase, fortifyPlayerBaseAtNight, createNightFalseTrail, interactRivalBase, getRivalBaseActionAvailability, buildSpontaneousContactEvent,
    recordObservedSkill, checkNpcSurrender, createKidnappedAlly, sendKidnappedToFight,
    buildFullDossierHtml, buildIntelDashboardHtml, buildDramaticWishSceneHtml
  };
})();
