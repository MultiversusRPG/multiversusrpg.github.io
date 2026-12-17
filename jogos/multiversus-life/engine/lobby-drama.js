window.MVLife = window.MVLife || {};

window.MVLife.LobbyDrama = (() => {
  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

  const BIAS_TRAITS = [
    { id: "paranoico",    name: "Paranoico",    icon: "👁️", desc: "Desconfia de pactos fáceis e exige provas." },
    { id: "calculista",   name: "Calculista",   icon: "♟️", desc: "Mede ganhos e perdas antes de se comprometer." },
    { id: "honrado",      name: "Honrado",      icon: "⚖️", desc: "Cumpre o que promete, mas detesta golpes baixos." },
    { id: "vingativo",    name: "Vingativo",    icon: "🔥", desc: "Guarda rancor por derrotas ou traições." },
    { id: "oportunista",  name: "Oportunista",  icon: "🦊", desc: "Muda de lado quando a maré vira." },
    { id: "desafiador",   name: "Desafiador",   icon: "⚡", desc: "Respeita força bruta e duelos diretos." }
  ];

  const HIDDEN_DESIRES = [
    { id: "coroa",        label: "Reunir as Joias e ditar as regras da Dimensão X" },
    { id: "anti_cpjaur",  label: "Quebrar o domínio da CPJAUR sobre os competidores" },
    { id: "sobreviver",   label: "Sair vivo do Lobby e construir um refúgio longe da guerra" },
    { id: "supremacia",   label: "Provar ser o combatente mais forte da arena" }
  ];

  function ensureCompositePersonality(rival) {
    if (!rival || typeof rival !== "object") return null;
    if (rival.compositeTrait && rival.hiddenDesire) return rival;
    const baseName = rival.personality || rival.personalityId || "Estrategista";
    const bias = pick(BIAS_TRAITS);
    const desire = pick(HIDDEN_DESIRES);
    rival.compositeTrait = { id: bias.id, name: bias.name, icon: bias.icon, desc: bias.desc };
    rival.hiddenDesire = desire;
    rival.compositeLabel = `${baseName} • ${bias.icon} ${bias.name}`;
    return rival;
  }

  function hydrateLobbyCast(state) {
    if (!state || !Array.isArray(state.rivals)) return;
    state.rivals.forEach((r) => ensureCompositePersonality(r));
  }

  // Dispara cena interativa do Middleware ao falar, investigar ou procurar esconderijo de dia no Lobby
  function buildDayInteractionEvent(state, action, rival) {
    if (!state || !rival) return null;
    ensureCompositePersonality(rival);
    const flags = { ...(state._flags || {}), ...(state.eventDirector?.flags || {}) };
    const knownName = (rival.infoKnown || 0) >= 25 ? rival.name : "um Competidor";
    const traitBadge = `${rival.compositeLabel || rival.name}`;

    const introByAction = {
      conversar: `Você puxa conversa com <b>${knownName}</b> <small style="color:#94a3b8;">(${traitBadge})</small> no setor. ${rival.compositeTrait?.desc || ""}`,
      investigar: `Você acompanha os passos de <b>${knownName}</b> <small style="color:#94a3b8;">(${traitBadge})</small> e nota seu movimento oculto: <i>"${rival.hiddenDesire?.label || "sobreviver na arena"}"</i>.`,
      procurar_base: `Rastreando sinais de <b>${knownName}</b> <small style="color:#94a3b8;">(${traitBadge})</small>, você intercepta o competidor antes que ele se tranque em seu esconderijo.`
    };

    const choices = [
      {
        label: `🤝 Propor pacto tático com ${knownName} (+Afinidade • +Info)`,
        effects: { amizade: 4, experiencia: 3 },
        temp: { compaixao: 1 },
        _lobbyRivalAction: { rivalId: rival.id, affDelta: 2, infoDelta: 15, allyTry: true },
        log: `Você tentou costurar um pacto com ${knownName} antes da noite cair.`
      },
      {
        label: `🎯 Pressionar ${knownName} e arrancar informação valiosa (+Info • +Vontade)`,
        effects: { vontade: 5, experiencia: 4 },
        temp: { ambicao: 1 },
        _lobbyRivalAction: { rivalId: rival.id, affDelta: -1, infoDelta: 25, revealHideout: true },
        log: `Você pressionou ${knownName} e expôs brechas sobre seus planos no Lobby.`
      },
      {
        label: `🗡️ Plantar desinformação para enfraquecer ${knownName} no próximo duelo (+Exposição no rival)`,
        effects: { experiencia: 5 },
        temp: { obsessao: 1 },
        _lobbyRivalAction: { rivalId: rival.id, affDelta: -2, infoDelta: 15, weakenRival: true },
        log: `Você semeou confusão em torno de ${knownName} antes do embate.`
      }
    ];

    if (flags.bg_rebelde_cpjaur && rival.hiddenDesire?.id === "anti_cpjaur") {
      choices.unshift({
        label: `🦅 [Eco: Rebelde CPJAUR] Selar cumplicidade anti-CPJAUR com ${knownName} (++Afinidade • +Info)`,
        effects: { amizade: 6, vontade: 5 },
        temp: { justica: 2 },
        _lobbyRivalAction: { rivalId: rival.id, affDelta: 3, infoDelta: 25, allyTry: true },
        log: `Seu histórico contra a CPJAUR abriu portas imediatas com ${knownName}!`
      });
    }

    return {
      id: `ev_lobby_social_${rival.id}_d${state.day || 1}_${action}`,
      npcName: `${knownName} (${traitBadge})`,
      npcImg: rival.img || "",
      renderedText: `<b>[Lobby • Dia ${state.day || 1}]</b><br/><br/>${introByAction[action] || introByAction.conversar}`,
      choices
    };
  }

  function applyLobbyRivalChoice(state, ch) {
    if (!state || !ch?._lobbyRivalAction) return;
    const act = ch._lobbyRivalAction;
    const rv = (state.rivals || []).find((r) => r.id === act.rivalId);
    if (!rv) return;

    rv.affinity = Math.max(-5, Math.min(5, Number(rv.affinity || 0) + Number(act.affDelta || 0)));
    rv.infoKnown = Math.min(100, Number(rv.infoKnown || 15) + Number(act.infoDelta || 15));
    rv.info = rv.infoKnown;
    if (act.revealHideout) rv.hideoutFound = true;
    if (act.weakenRival) rv.sabotaged = true;
    if (act.allyTry && rv.affinity >= 3 && Math.random() < 0.65) {
      rv.allied = true;
    }

    // Se romper de vez no Lobby (afinidade <= -4) e não for Nêmesis ainda, promove!
    if (rv.affinity <= -4 && !rv.isNemesis && window.MVLife?.Nemesis?.registerNemesis) {
      rv.isNemesis = true;
      window.MVLife.Nemesis.registerNemesis(state, {
        id: "nem_lobby_" + rv.id,
        name: rv.name,
        icon: "⚔️",
        source: "lobby_betrayal",
        reason: `A hostilidade no Lobby transformou ${rv.name} em um inimigo pessoal implacável.`,
        basePg: 62, baseHp: 175, baseDef: 11
      });
    }
  }

  return { ensureCompositePersonality, hydrateLobbyCast, buildDayInteractionEvent, applyLobbyRivalChoice };
})();
