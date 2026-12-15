window.MVLife = window.MVLife || {};

window.MVLife.WarV2 = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  const ZONE_THEMES = {
    "Dragon Ball":    { icon: "🟠", color: "#f59e0b", cls: "zt-dbz" },
    "Naruto":         { icon: "🌀", color: "#38bdf8", cls: "zt-naruto" },
    "Bleach":         { icon: "⚔️", color: "#a855f7", cls: "zt-bleach" },
    "One Piece":      { icon: "🏴‍☠️", color: "#fb7185", cls: "zt-op" },
    "Lobby Original": { icon: "🏛️", color: "#22c55e", cls: "zt-lobby" }
  };

  function getZoneTheme(universe) {
    return ZONE_THEMES[universe] || ZONE_THEMES["Lobby Original"];
  }

  function getCompetitorLabel(rival) {
    if (!rival) return "Competidor Desconhecido";
    const num = rival.compNum || "?";
    const knowsName = Math.max(rival.info || 0, rival.infoKnown || 0) >= 25 || rival.metPlayer;
    return knowsName ? `Competidor #${num}: ${rival.name}` : `Competidor #${num}`;
  }

  // Inicializa metadados da Guerra v2 ao entrar na Aventura (7 spawns separados, #1-#7, explorações finitas, 2 áreas finais sem Shamium)
  function initWarV2State(state) {
    const map = state.adventureMap || state.mapAreas || [];
    // Garante que os 7 competidores (Jogador + 6 Rivais) nasçam em áreas SEPARADAS
    const areaNames = map.map((z) => z.name);
    const shuffled = areaNames.slice().sort(() => Math.random() - 0.5);
    state.currentZone = shuffled[0] || state.currentZone;
    (state.rivals || []).forEach((r, idx) => {
      r.zone = shuffled[idx + 1] || r.zone;
    });

    // Numera os 7 competidores aleatoriamente (#1 a #7)
    const nums = [1, 2, 3, 4, 5, 6, 7].sort(() => Math.random() - 0.5);
    state.playerCompNum = nums[0];
    (state.rivals || []).forEach((r, idx) => {
      r.compNum = nums[idx + 1];
      r.hideoutFound = false;
      r.metPlayer = false;
    });

    // Sorteia explorações finitas (1 a 3) por área
    state.zoneExplorations = {};
    map.forEach((z) => { state.zoneExplorations[z.name] = rnd(1, 3); });

    // Define as 2 Áreas Finais do Feast (nunca Shamium)
    const validFeast = map.filter((z) => !/shamium/i.test(z.name));
    const fPick = validFeast.slice().sort(() => Math.random() - 0.5).slice(0, 2).map((z) => z.name);
    state.feastZones = fPick;
    state.feastAnnounced = false;
    state.feastDominated = false;

    // Estado de Base, Viagem e 4 Períodos (Dia 0 = Tutorial)
    state.playerBase = null; // { zone, level }
    state.traveledToday = false;
    state.travelTarget = null;
    state.warPeriod = "dia0"; // dia0 | manha | tarde | noite | madrugada
    state.day = 1;
    state.warTutorialDone = false;
    return state;
  }

  function buildDay0TutorialHtml(state) {
    return `
      <div class="side-card" style="border-color:var(--gold);background:linear-gradient(160deg, rgba(14,24,48,0.96), rgba(5,9,20,0.98));">
        <span class="beta-badge">DIA 0 • BRIEFING DA CPJAUR • GUERRA DO LOBBY</span>
        <h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:10px 0 8px;">Bem-vindo à Arena do Lobby (Competidor #${state.playerCompNum || 1})</h3>
        <p style="font-size:13px;color:#cbd5e1;line-height:1.55;margin-bottom:12px;">
          Durante <b>14 dias</b>, sete convocados disputam o Lobby em <b>7 áreas separadas</b> do mapa linear de 9 zonas. Você não sabe quem são os outros competidores até investigá-los — nos boletins eles aparecem apenas como <b>Competidor #1 a #7</b>.
        </p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:14px;">
          <div style="padding:10px;border-radius:10px;background:rgba(4,8,20,0.8);border:1px solid var(--hairline);">
            <b style="color:var(--gold);font-size:12px;">🌅 4 Períodos por Dia</b>
            <p style="font-size:11.5px;color:#94a3b8;margin:4px 0 0;"><b>Manhã:</b> sua ação principal.<br/><b>Tarde:</b> eventos da CPJAUR, Falhas do Lobby e boletins.<br/><b>Noite:</b> caçada, defesa ou emboscada + consequências.<br/><b>Madrugada:</b> recuperação de HP e Mana.</p>
          </div>
          <div style="padding:10px;border-radius:10px;background:rgba(4,8,20,0.8);border:1px solid var(--hairline);">
            <b style="color:var(--tech);font-size:12px;">🏕️ Base vs. 🚶 Viagem (1 Dia)</b>
            <p style="font-size:11.5px;color:#94a3b8;margin:4px 0 0;"><b>Base:</b> forte defesa e cura no local (só vai pro Feast se fechar ali).<br/><b>Viajar:</b> leva o dia todo, reduz cura na madrugada e pode cruzar com rivais em <b>2 rodadas sem recuo</b>.</p>
          </div>
          <div style="padding:10px;border-radius:10px;background:rgba(4,8,20,0.8);border:1px solid var(--hairline);">
            <b style="color:#4ade80;font-size:12px;">🔥 O Feast (2 Áreas Finais)</b>
            <p style="font-size:11.5px;color:#94a3b8;margin:4px 0 0;">4 dias antes do fim, as <b>2 áreas finais</b> são anunciadas. Dominar uma delas garante <b>+2 passos de vantagem</b> na defesa final pelo Desejo.</p>
          </div>
        </div>
        <button type="button" id="btn-start-day1" class="title-birth-btn" style="margin:0;">✦ Iniciar Dia 1 da Guerra ✦</button>
      </div>`;
  }

  // Gera evento da Tarde (Falha do Lobby, Boletim CPJAUR ou Interação por Arquétipo)
  function buildAfternoonEvent(state) {
    const alive = (state.rivals || []).filter((r) => r.alive);
    const roll = Math.random();

    // 30%: Falha do Lobby
    if (roll < 0.30) {
      const glitches = [
        {
          text: "⚡ [Falha do Lobby] Uma distorção na malha da CPJAUR rasga o céu sobre " + state.currentZone + "! Energia Nexus instável vaza pelas paredes.",
          choices: [
            { label: "Absorver o pulso instável (Risco de dano, ganha Nexus/Poder)", effects: { arcanismo: 4, saude: -6 }, temp: { ambicao: 1 }, log: "Você absorveu a Falha do Lobby — poder drenado ao custo de dor física." },
            { label: "Estabilizar o perímetro com cautela", effects: { experiencia: 4 }, temp: { justica: 1 }, log: "Você evitou o choque da anomalia e mapeou o padrão da falha." }
          ]
        },
        {
          text: "🌀 [Falha do Lobby] As câmeras da CPJAUR travam por 40 segundos. Um pacote de suprimentos cai fora de rota.",
          choices: [
            { label: "Capturar o pacote antes que desapareça", effects: { unidades: 18, saude: 6 }, temp: { ambicao: 1 }, log: "Você garantiu suprimentos médicos e cristais da queda." },
            { label: "Deixar como isca e observar quem se aproxima", effects: { experiencia: 6 }, temp: { obsessao: 1 }, log: "Você usou a falha para ler movimentos de rivais próximos." }
          ]
        }
      ];
      const g = pick(glitches);
      return { id: "war_glitch_" + state.day, npcName: "Falha do Lobby", renderedText: g.text, choices: g.choices };
    }

    // 40%: Interação com NPC/Competidor baseada em Arquétipo
    if (roll < 0.70 && alive.length) {
      const rv = pick(alive);
      const lbl = getCompetitorLabel(rv);
      const arch = rv.archetype?.name || "Estrategista";
      return {
        id: "war_npc_" + state.day,
        npcName: "Encontro da Tarde • " + lbl,
        renderedText: `📡 [Tarde — Dia ${state.day}] Um sinal encriptado chega até você vindo de ${lbl} (perfil: ${arch}). A mensagem propõe uma troca de informações sobre a arena.`,
        choices: [
          { label: "Responder com sinceridade e abrir canal de trégua", effects: { amizade: 4 }, temp: { compaixao: 1 }, log: `Você manteve contato cordial com ${lbl} durante a tarde.` },
          { label: "Rastrear a origem do sinal sem responder", effects: { experiencia: 5 }, temp: { obsessao: 1 }, log: `Você triangulou fragmentos do sinal de ${lbl}.` },
          { label: "Ignorar e reforçar a guarda", effects: { vontade: 4 }, temp: { justica: 1 }, log: "Você cortou o canal para não expor sua posição." }
        ]
      };
    }

    // 30%: Boletim da CPJAUR (sem spoilers: usa Competidor #X)
    const rv = alive.length ? pick(alive) : null;
    const lbl = rv ? getCompetitorLabel(rv) : "um competidor desconhecido";
    return {
      id: "war_cpjaur_" + state.day,
      npcName: "Boletim CPJAUR",
      renderedText: `📢 [Boletim da Tarde — CPJAUR] Sensores registraram movimentação intensa: ${lbl} acionou recursos de combate em outro setor. Como você reage à pressão da arena?`,
      choices: [
        { label: "Ajustar postura tática e economizar energia", effects: { vontade: 4, saude: 4 }, temp: { justica: 1 }, log: "Você manteve a calma diante do boletim da CPJAUR." },
        { label: "Acelerar o ritmo e preparar emboscada para a noite", effects: { atletismo: 4 }, temp: { obsessao: 1 }, log: "Você transformou a tensão da tarde em foco agressivo." }
      ]
    };
  }

  // Evento de Consequência Pós-Batalha (controla temperamento e atmosfera)
  function buildPostCombatEvent(state, enemyName, outcome) {
    return {
      id: "war_postcb_" + state.day + "_" + Date.now(),
      npcName: "Consequência do Combate",
      renderedText: `🔥 [Pós-Combate] A poeira baixa em ${state.currentZone} após o choque contra ${enemyName} (${outcome}). Os destroços atraíram olhares da arena.`,
      choices: [
        { label: "Sair em silêncio sem deixar rastros", effects: { experiencia: 4 }, temp: { justica: 1 }, log: "Você apagou suas pegadas antes que outros chegassem." },
        { label: "Marcar o terreno para intimidar quem passar", effects: { vontade: 5 }, temp: { obsessao: 2 }, log: "Sua aura pesada ficou gravada nas ruínas do combate." },
        { label: "Recolher o que sobrou e cuidar dos ferimentos", effects: { saude: 6, unidades: 10 }, temp: { compaixao: 1 }, log: "Você aproveitou a calma para se recompor." }
      ]
    };
  }

  // Formata Nível de Alinhamento (sem mostrar números crus)
  function buildAlignmentHtml(temperament) {
    const t = temperament || {};
    const defs = [
      { k: "justica",   name: "Justiça",   icon: "⚖️", color: "#38bdf8" },
      { k: "compaixao", name: "Compaixão", icon: "💚", color: "#4ade80" },
      { k: "ambicao",   name: "Ambição",   icon: "👑", color: "#e8b95a" },
      { k: "obsessao",  name: "Obsessão",  icon: "🔥", color: "#fb7185" }
    ];
    const sorted = defs.map((d) => ({ ...d, val: Number(t[d.k] || 0) })).sort((a, b) => b.val - a.val);
    const top = sorted[0];
    const pct = Math.min(100, Math.round((top.val / 16) * 100));
    const tier = top.val >= 14 ? "Fanático de Grau" : (top.val >= 9 ? "Devoto" : (top.val >= 4 ? "Inclinado" : "Neutro"));
    return `
      <div class="align-box">
        <div class="align-head">
          <span>${top.icon} Alinhamento: <b style="color:${top.color};">${tier} em ${top.name}</b></span>
          <small style="color:var(--text-soft);">${tier}</small>
        </div>
        <div class="align-track"><div class="align-fill" style="width:${Math.max(8, pct)}%;background:${top.color};"></div></div>
      </div>`;
  }

  // Gera preview com setinhas (▲ / ▲▲ / ▲▲▲ / ▼) sem números exatos para as escolhas do popup!
  function buildChoiceHintHtml(ch) {
    const tags = [];
    const statNames = { arcanismo: "Arc", atletismo: "Atl", experiencia: "Exp", vontade: "Von", amizade: "Ami", saude: "Saúde", unidades: "Uni" };
    Object.entries(ch.effects || {}).forEach(([k, v]) => {
      if (!v) return;
      const lbl = statNames[k] || k;
      const abs = Math.abs(Number(v));
      const arrows = abs >= 14 ? (v > 0 ? "▲▲▲" : "▼▼▼") : (abs >= 7 ? (v > 0 ? "▲▲" : "▼▼") : (v > 0 ? "▲" : "▼"));
      tags.push(`<span class="ch-hint ${v > 0 ? "up" : "down"}">${lbl} ${arrows}</span>`);
    });
    const tNames = { justica: "⚖️ Justiça", compaixao: "💚 Compaixão", ambicao: "👑 Ambição", obsessao: "🔥 Obsessão" };
    Object.entries(ch.temp || {}).forEach(([k, v]) => {
      if (v > 0 && tNames[k]) tags.push(`<span class="ch-hint temp">${tNames[k]} ▲</span>`);
    });
    if (ch.grantPrologueTech || ch.grantPrologueItem || ch.grantProloguePassive || ch.grantPrologueActive || ch.claimSearch) {
      tags.push(`<span class="ch-hint spec">✦ Recompensa Especial</span>`);
    }
    return tags.length ? `<div class="ch-hint-row">${tags.join("")}</div>` : "";
  }

  return {
    getZoneTheme, getCompetitorLabel, initWarV2State,
    buildDay0TutorialHtml, buildAfternoonEvent, buildPostCombatEvent,
    buildAlignmentHtml, buildChoiceHintHtml
  };
})();
