window.MVLife = window.MVLife || {};

window.MVLife.Bonds = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  const PERSONALITIES = [
    { id: "estoico",    name: "Estóico",    icon: "🪨", likes: "justica",   barks: { start: ["O que vier será enfrentado com calma.", "A dor passa; a postura fica."], hit: ["Apenas mais um peso sobre os ombros.", "Continuo de pé."], low: ["Mesmo no limite, a mente não treme.", "Cada passo ainda importa."], ally: ["Uma aliança sóbria e firme. Aceito."] } },
    { id: "ambicioso",  name: "Ambicioso",  icon: "👑", likes: "ambicao",   barks: { start: ["Este palco é pequeno demais para quem não mira o topo.", "Mostre o que você vale antes de cair."], hit: ["Você tem garra... mas o topo será meu.", "Boa tentativa."], low: ["Não vim até aqui para ser degrau de ninguém!", "A coroa não se entrega fácil."], ally: ["Se o acordo nos levar mais alto, fechamos agora."] } },
    { id: "leal",       name: "Leal",       icon: "🔰", likes: "compaixao", barks: { start: ["Quem luta ao meu lado nunca fica para trás.", "Vamos resolver isso com firmeza."], hit: ["Já passei por coisas piores defendendo os meus.", "Não vai me derrubar assim."], low: ["Enquanto eu tiver fôlego, não recuo.", "Honrarei quem confiou em mim."], ally: ["Com lealdade mútua, pode contar comigo."] } },
    { id: "ironico",    name: "Irônico",    icon: "😏", likes: "ambicao",   barks: { start: ["Olha só quem resolveu aparecer...", "Promete não piscar rápido demais?"], hit: ["Opa, essa teve graça!", "Até que você acerta bem."], low: ["Calma, o show ainda não acabou.", "Que plot twist..."], ally: ["Até que faz sentido. Vamos ver no que dá."] } },
    { id: "visionario", name: "Visionário", icon: "🌌", likes: "obsessao",  barks: { start: ["Eu já vi dezenas de desfechos para este encontro.", "O rumo da arena muda agora."], hit: ["Mais um dado para o quadro completo.", "Interessante desvio."], low: ["Mesmo no fim do ciclo, o plano continua.", "Ainda há uma carta na manga."], ally: ["Unir forças agora abre caminhos que ninguém previu."] } },
    {
      id: "orgulhoso", name: "Orgulhoso", icon: "🦁", likes: "obsessao",
      barks: {
        start: ["Espero que aguente pelo menos três trocas sem recuar.", "Mostre-me se você merece estar nesta arena!"],
        hit:   ["Tsc... bom golpe. Agora vou levar a sério!", "Nada mal. Isso só torna minha vitória melhor."],
        low:   ["Eu não vou cair aqui... ainda tenho muito a provar!", "Recuar? Jamais!"],
        ally:  ["Uma aliança temporária? Aceito — desde que não atrapalhe meu caminho."]
      }
    },
    {
      id: "protetor", name: "Protetor", icon: "🛡️", likes: "compaixao",
      barks: {
        start: ["Não quero te matar, mas não vou deixar ninguém derrubar quem depende de mim.", "Fique atrás da linha se não quiser se ferir."],
        hit:   ["Aguento mais do que parece.", "Você bate forte... mas eu não vou ceder."],
        low:   ["Ainda consigo ficar de pé... preciso voltar vivo.", "Não acabou enquanto eu respirar!"],
        ally:  ["Se cuidarmos das costas um do outro, talvez ambos saiamos deste inferno."]
      }
    },
    {
      id: "sarcastico", name: "Sarcástico", icon: "🎭", likes: "ambicao",
      barks: {
        start: ["Ah, ótimo. Mais alguém achando que é o protagonista do Lobby.", "Podemos resolver isso rápido? Tenho coisas melhores pra fazer."],
        hit:   ["Ei! Isso ia estragar meu estilo!", "Ok, confesso que essa doeu um pouquinho."],
        low:   ["Tá bom, tá bom, você ganhou minha atenção total!", "Hora do plano B... ou C."],
        ally:  ["Trégua? Fechado. Só não me esfaqueie antes da sobremesa."]
      }
    },
    {
      id: "frio", name: "Frio", icon: "❄️", likes: "justica",
      barks: {
        start: ["Sem discursos. Vamos encerrar isso com eficiência.", "Suas chances de vitória já foram calculadas."],
        hit:   ["Erro de cálculo mínimo. Corrigindo.", "Dano aceitável."],
        low:   ["Margem crítica atingida. Elevando saída de poder.", "Interessante... você superou a estimativa."],
        ally:  ["Racionalmente, nossa sobrevivência aumenta 42% juntos. Aceito o pacto."]
      }
    },
    {
      id: "caotico", name: "Caótico", icon: "⚡", likes: "obsessao",
      barks: {
        start: ["HAHA! Finalmente alguém divertido nessa arena cinzenta!", "Vamos quebrar metade desse setor hoje!"],
        hit:   ["ISSO! Mais forte! Faz meu sangue ferver!", "Belo acerto, agora é minha vez!"],
        low:   ["Quanto mais perto da morte, melhor fica a vista!", "Tudo ou nada agora!"],
        ally:  ["Aliança? Bora causar o dobro de estrago juntos!"]
      }
    },
    {
      id: "honrado", name: "Honrado", icon: "⚔️", likes: "justica",
      barks: {
        start: ["Que seja um duelo limpo, sem truques baratos.", "Mostre sua lâmina e sua convicção."],
        hit:   ["Golpe digno de respeito!", "Sua técnica é afiada."],
        low:   ["Se este for meu fim, que seja lutando de frente.", "Honrarei cada segundo restante!"],
        ally:  ["Dou minha palavra: minha lâmina não se voltará contra você enquanto o pacto durar."]
      }
    },
    {
      id: "calculista", name: "Calculista", icon: "♟️", likes: "ambicao",
      barks: {
        start: ["Você caiu exatamente no terreno que eu escolhi.", "Cada movimento seu já me deu informação demais."],
        hit:   ["Previsível... embora incômodo.", "Você está gastando energia rápido demais."],
        low:   ["Hora de usar o trunfo que guardei.", "Não subestime um tabuleiro quase perdido."],
        ally:  ["Um acordo mutuamente lucrativo. Assino — por enquanto."]
      }
    },
    {
      id: "apaixonado", name: "Apaixonado", icon: "🌹", likes: "compaixao",
      barks: {
        start: ["O destino adora nos colocar frente a frente, não é?", "Prometa que não vai se segurar comigo."],
        hit:   ["Você sempre sabe onde acertar...", "Meu coração está disparado!"],
        low:   ["Mesmo se eu cair, não vou esquecer seu olhar.", "Fique vivo... por nós dois."],
        ally:  ["Com você ao meu lado, eu enfrento o Lobby inteiro."]
      }
    }
  ];

  const RELATION_META = {
    conhecido: { label: "Conhecido", icon: "👤", color: "#94a3b8" },
    camarada:  { label: "Camarada",  icon: "🤝", color: "#4ade80" },
    amante:    { label: "Amante",    icon: "💞", color: "#f472b6" },
    rival:     { label: "Rival",     icon: "⚔️", color: "#f59e0b" },
    inimigo:   { label: "Inimigo",   icon: "💀", color: "#fb7185" }
  };

  function getPersonality(id) {
    return PERSONALITIES.find((p) => p.id === id) || pick(PERSONALITIES);
  }

  function ensureBonds(state) {
    if (!Array.isArray(state.worldBonds)) state.worldBonds = [];
    // Migra vínculos antigos para o novo formato com personalidade, tipo e memórias
    state.worldBonds.forEach((b) => {
      if (!b.personalityId) b.personalityId = pick(PERSONALITIES).id;
      if (!b.relationType) b.relationType = (b.affinity || 0) >= 3 ? "camarada" : "conhecido";
      if (!b.encounters) b.encounters = 1;
      if (!Array.isArray(b.memories)) b.memories = [];
    });
    return state.worldBonds;
  }

  function registerInteraction(state, npc, { delta = 1, forceType = null, memory = "" } = {}) {
    if (!npc || !npc.name || /^(Treinamento|Prólogo|Quest|Evento|Boletim|Falha|Mestre|Tesouro|Encontro)/i.test(npc.name)) return null;
    const list = ensureBonds(state);
    let b = list.find((x) => x.name === npc.name);
    if (!b) {
      b = {
        name: npc.name,
        img: npc.img || "",
        personalityId: npc.personalityId || pick(PERSONALITIES).id,
        relationType: "conhecido",
        affinity: 0,
        encounters: 0,
        memories: []
      };
      list.unshift(b);
    }
    b.encounters += 1;
    b.affinity = Math.max(-5, Math.min(10, (b.affinity || 0) + delta));
    if (memory) {
      b.memories.unshift(`Ano ${state.age || 1}: ${memory}`);
      if (b.memories.length > 5) b.memories.length = 5;
    }

    // Evolução automática da relação se não forçada
    if (forceType && RELATION_META[forceType]) {
      b.relationType = forceType;
    } else if (b.relationType !== "amante") {
      if (b.affinity <= -3) b.relationType = "inimigo";
      else if (b.affinity <= -1 && b.encounters >= 2) b.relationType = "rival";
      else if (b.affinity >= 4) b.relationType = "camarada";
    }
    return b;
  }

  // Traz NPCs já conhecidos de volta com 48% de chance para acumular história!
  function pickRecurringOrNewNpc(state, fallbackNpc) {
    const list = ensureBonds(state);
    if (list.length && Math.random() < 0.48) {
      const chosen = pick(list.slice(0, 6));
      return { name: chosen.name, img: chosen.img || "", personalityId: chosen.personalityId, isRecurring: true, bond: chosen };
    }
    if (fallbackNpc && fallbackNpc.name) {
      return { ...fallbackNpc, personalityId: pick(PERSONALITIES).id, isRecurring: false };
    }
    return { name: "Viajante", img: "", personalityId: pick(PERSONALITIES).id, isRecurring: false };
  }

  // Gera o 8º Membro Extra: DESTRUIDOR DE SISTEMAS (Potencial S a MV)
  function createSystemDestroyer(state, rules) {
    const commList = window.MVLife?.Endgame?.getAllCommunityDestroyers ? window.MVLife.Endgame.getAllCommunityDestroyers() : [];
    if (commList.length && Math.random() < 0.55) {
      const cd = pick(commList);
      const pot = ["S", "SS", "MV"].includes(cd.potential) ? cd.potential : "S";
      const map = state.adventureMap || [];
      const spawnZone = map.length ? pick(map).name : state.currentZone;
      const fighter = window.MVLife.Stats.buildFighter({
        name: cd.name + " (Destruidor #8)",
        originId: cd.originId || "monstro", classId: cd.classId || "berserker", potential: pot,
        stats: cd.stats || { arcanismo: 100, atletismo: 110, experiencia: 95, vontade: 105, amizade: 30, saude: 100, unidades: 99 },
        passives: (rules.passives || []).slice(0, 3),
        actives: (rules.actives || []).slice(0, 2),
        rules
      });
      return {
        id: "boss_sys_destroyer",
        name: cd.name + " (Destruidor)",
        avatarUrl: cd.avatarUrl || "",
        originId: cd.originId || "monstro", classId: cd.classId || "berserker", potential: pot,
        archetype: { id: "predator", name: "Destruidor Comunitário • " + (cd.owner || "Mesa") },
        personalityId: cd.personalityId || "orgulhoso",
        relationType: "inimigo",
        isSystemDestroyer: true,
        compNum: 8, zone: spawnZone, info: 45, affinity: -5, alive: true, metPlayer: true, hideoutFound: true, allied: false, betrayed: false, kills: 0, fighter
      };
    }
    const pot = pick(["S", "SS", "MV"]);
    const ori = pick(rules.origins);
    const cls = pick(rules.classes);
    const map = state.adventureMap || [];
    const spawnZone = map.length ? pick(map).name : state.currentZone;
    const stats = {
      arcanismo: pot === "MV" ? 135 : (pot === "SS" ? 115 : 95),
      atletismo: pot === "MV" ? 135 : (pot === "SS" ? 115 : 95),
      experiencia: pot === "MV" ? 130 : 105,
      vontade: pot === "MV" ? 135 : 105,
      amizade: 20, saude: 100, unidades: 99
    };
    const fighter = window.MVLife.Stats.buildFighter({
      name: "Destruidor de Sistemas",
      originId: ori.id, classId: cls.id, potential: pot, stats,
      passives: (rules.passives || []).slice(0, 3),
      actives: (rules.actives || []).slice(0, 2),
      rules
    });
    return {
      id: "boss_sys_destroyer",
      name: "Destruidor de Sistemas",
      originId: ori.id, classId: cls.id, potential: pot,
      archetype: { id: "predator", name: "Anomalia de Sistema" },
      personalityId: "caotico",
      relationType: "inimigo",
      isSystemDestroyer: true,
      compNum: 8,
      zone: spawnZone,
      info: 40,
      affinity: -5,
      alive: true,
      metPlayer: true,
      hideoutFound: true,
      allied: false,
      betrayed: false,
      kills: 0,
      fighter
    };
  }

  // Injeta NPCs dos Ciclos + Vidas Passadas + Chance do 8º Membro (Destruidor de Sistemas) na Guerra do Lobby!
  function injectWarCastEnhancements(state, rules, expansionData) {
    const rivals = state.rivals || [];
    // Garante personalidade em todos os rivais da guerra
    rivals.forEach((r) => {
      if (!r.personalityId) r.personalityId = pick(PERSONALITIES).id;
      if (!r.relationType) r.relationType = "conhecido";
      if (r.allied === undefined) r.allied = false;
      if (r.betrayed === undefined) r.betrayed = false;
    });

    // 1) Chance de NPCs com vínculo nos ciclos entrarem na Guerra (substituindo 1 ou 2 rivais genéricos)
    const bonded = ensureBonds(state).filter((b) => b.relationType !== "conhecido" || b.encounters >= 2);
    let slotIdx = rivals.length - 1;
    bonded.slice(0, 2).forEach((b) => {
      if (slotIdx >= 0 && Math.random() < 0.42) {
        const target = rivals[slotIdx--];
        target.name = b.name;
        if (target.fighter) target.fighter.name = b.name;
        target.avatarUrl = b.img || "";
        target.personalityId = b.personalityId;
        target.relationType = b.relationType;
        target.affinity = b.affinity;
        target.fromCycles = true;
        target.metPlayer = true;
        target.info = Math.max(target.info || 0, 35);
      }
    });

    // 2) Ecos de Vidas Passadas (salvas no Hall de Memórias)
    try {
      const hall = JSON.parse(localStorage.getItem("mv_life_hall_v1") || "[]");
      if (Array.isArray(hall) && hall.length && slotIdx >= 0 && Math.random() < 0.35) {
        const past = pick(hall);
        if (past && past.name && past.name !== state.name) {
          const target = rivals[slotIdx--];
          target.name = past.name + " (Eco)";
          if (target.fighter) target.fighter.name = target.name;
          target.avatarUrl = past.avatarUrl || "";
          target.personalityId = "honrado";
          target.relationType = "rival";
          target.isPastLife = true;
          target.metPlayer = true;
          target.info = Math.max(target.info || 0, 40);
        }
      }
    } catch (_) {}

    // 3) Chance (30%) de invadir um 8º Competidor Extra: DESTRUIDOR DE SISTEMAS (Potencial S..MV)!
    if (Math.random() < 0.30) {
      const boss = createSystemDestroyer(state, rules);
      rivals.push(boss);
      state.hasSystemDestroyer = true;
    }
    return state;
  }

  // Falas em Combate (Estilo + Personalidade + Vínculo + Destruidor de Sistemas)
  function getCombatBark(rival, moment = "start") {
    if (!rival) return "";
    if (rival.isSystemDestroyer) {
      const lines = {
        start: "⚠️ [Destruidor de Sistemas]: \"ERRO 0xFF... Este Lobby é uma gaiola defeituosa. Vou apagar todos os 7 competidores.\"",
        hit:   "⚠️ [Destruidor de Sistemas]: \"Seu código resistiu ao corte? Interessante... vou elevar a sobrecarga.\"",
        low:   "⚠️ [Destruidor de Sistemas]: \"ALERTA CRÍTICO! Um mortal não deveria rasgar minha malha!\""
      };
      return lines[moment] || lines.start;
    }
    if (moment === "start") {
      if (rival.relationType === "amante")   return `💞 [${rival.name}]: "Não acredito que o Lobby nos forçou a lutar... por favor, não morra!"`;
      if (rival.relationType === "camarada") return `🤝 [${rival.name}]: "Que droga de destino nos jogou na mesma arena... vamos sair vivos!"`;
      if (rival.relationType === "rival")    return `⚔️ [${rival.name}]: "Finalmente! Esperei a vida inteira por esse tira-teima!"`;
      if (rival.relationType === "inimigo")  return `💀 [${rival.name}]: "Hoje eu acerto todas as contas que temos pendentes!"`;
    }
    const p = getPersonality(rival.personalityId);
    const pool = p.barks[moment] || p.barks.start;
    const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rival) : rival.name;
    return `${p.icon} [${lbl} • ${p.name}]: "${pick(pool)}"`;
  }

  // Cenas de Exploração Finita por Universo (Lobby)
  const UNIVERSE_EXPLORATIONS = {
    "Dragon Ball": [
      { title: "Cápsula de Treino Quebrada", text: "Você encontra peças de uma máquina de gravidade e uma Semente dos Deuses pela metade.", hpPct: 0.22, nxPct: 0.18, log: "Recuperou vigor e energia com a cápsula Saiyajin!" },
      { title: "Rastreador Abandonado", text: "Um Scouter intacto capta sinais de energia distantes na arena!", revealRandom: true, log: "O rastreador revelou a posição e dados de um competidor!" },
      { title: "Cratera de Ki Instável", text: "Uma descarga residual de Ki explode ao tocar o núcleo, mas desperta sua aura.", hpPct: -0.10, nxPct: 0.30, log: "Sofreu queimadura leve, mas carregou Energia Nexus!" }
    ],
    "Naruto": [
      { title: "Pergaminho de Reconhecimento", text: "Você acha um pergaminho selado com rotas dos setores vizinhos.", revealRandom: true, log: "O pergaminho revelou o esconderijo de um rival!" },
      { title: "Armadilha de Papéis Explosivos", text: "Um fio quase invisível detona papéis explosivos na sua passagem!", hpPct: -0.14, nxPct: 0.05, log: "Você escapou por pouco de uma armadilha ninja (-14% HP)!" },
      { title: "Santuário de Chakra", text: "Um altar antigo restaura seu fluxo interno em silêncio.", hpPct: 0.12, nxPct: 0.28, log: "Seu fluxo de Energia Nexus se estabilizou no santuário!" }
    ],
    "Bleach": [
      { title: "Espírito de Lâmina Perdida", text: "A pressão espiritual do local afia seus reflexos e recarrega sua Mana Diária.", hpPct: 0.08, nxPct: 0.26, log: "Sua pressão espiritual aumentou no setor de Bleach!" },
      { title: "Eco de Reiatsu", text: "Rastros espirituais no ar denunciam onde outro competidor se esconde.", revealRandom: true, log: "Você leu a Reiatsu residual e localizou um rival!" },
      { title: "Fenda de Menos Grande", text: "Uma garra Hollow rasga o ar e fere seu ombro antes de fechar!", hpPct: -0.16, nxPct: 0.12, log: "Um Hollow feriu você antes de desaparecer (-16% HP)!" }
    ],
    "One Piece": [
      { title: "Baú de Suprimentos Pirata", text: "Carne, bandagens e rum medicinal escondidos atrás dos barris!", hpPct: 0.25, nxPct: 0.12, log: "Banquete rápido! Você recuperou bastante HP!" },
      { title: "Den Den Mushi Interceptado", text: "Um caracol comunicador capta coordenadas de outro setor.", revealRandom: true, log: "Você interceptou informações de um rival pelo Den Den Mushi!" },
      { title: "Maré de Haki Residual", text: "Uma onda de pressão faz o chão rachar e exige vigor para suportar.", hpPct: -0.08, nxPct: 0.24, log: "Resistiu à onda de Haki e fortaleceu seu Nexus!" }
    ],
    "Lobby Original": [
      { title: "Terminal Escondido da CPJAUR", text: "Você invade um painel da CPJAUR e baixa dados sigilosos da arena.", revealRandom: true, log: "Terminal hackeado! Esconderijo de um competidor revelado!" },
      { title: "Estação Médica de Emergência", text: "Um módulo de cura intacto injeta nano-soro restaurador.", hpPct: 0.24, nxPct: 0.20, log: "Estação da CPJAUR restaurou HP e Energia Nexus!" },
      { title: "Drone Sentinela Defeituoso", text: "Um drone dispara um feixe de contenção antes de pifar!", hpPct: -0.12, nxPct: 0.10, log: "Você destruiu o drone defeituoso após levar um disparo (-12% HP)!" }
    ]
  };

  function executeUniverseExploration(state) {
    state.zoneExplorations = state.zoneExplorations || {};
    const zName = state.currentZone;
    const rem = state.zoneExplorations[zName] ?? 0;
    if (rem <= 0) return { ok: false, msg: "Não restam explorações neste setor." };

    state.zoneExplorations[zName] = rem - 1;
    const zObj = (state.adventureMap || []).find((z) => z.name === zName);
    const uni = zObj?.universe || "Lobby Original";
    const pool = UNIVERSE_EXPLORATIONS[uni] || UNIVERSE_EXPLORATIONS["Lobby Original"];
    const scene = pick(pool);
    const f = state.fighter;

    if (f) {
      if (scene.hpPct) f.hp = Math.max(10, Math.min(f.hpMax, f.hp + Math.round(f.hpMax * scene.hpPct)));
      if (scene.nxPct) f.nexus = Math.max(0, Math.min(f.nexusMax, f.nexus + Math.round(f.nexusMax * scene.nxPct)));
    }
    let extraNote = "";
    if (scene.revealRandom) {
      const hidden = (state.rivals || []).filter((r) => r.alive && (!r.hideoutFound || (r.info || 0) < 50));
      if (hidden.length) {
        const rv = pick(hidden);
        rv.hideoutFound = true;
        rv.info = Math.min(100, (rv.info || 0) + 25);
        extraNote = ` (${window.MVLife.WarV2.getCompetitorLabel(rv)} localizado em ${rv.zone}!)`;
      }
    }
    return { ok: true, scene, uni, remAfter: state.zoneExplorations[zName], extraNote };
  }

  // Painel visual da Lista de Vínculos (para ficar na parte de baixo da coluna direita!)
  function buildBondsPanelHtml(state) {
    const list = ensureBonds(state);
    if (!list.length) {
      return `
        <div class="side-card">
          <h4>💞 VÍNCULOS &amp; RELAÇÕES (0)</h4>
          <p style="font-size:11.5px;color:var(--text-soft);margin:0;">Ainda sem laços profundos. Use o foco <b>🤝 Vínculos &amp; Social</b> ou interaja com NPCs nos eventos para criar Camaradas, Amantes, Rivais e Inimigos.</p>
        </div>`;
    }
    const itemsHtml = list.slice(0, 8).map((b, idx) => {
      const rm = RELATION_META[b.relationType] || RELATION_META.conhecido;
      const p = getPersonality(b.personalityId);
      const pctBar = Math.max(5, Math.min(100, ((b.affinity + 5) / 15) * 100));
      const lastMem = b.memories[0] ? `<div style="font-size:10px;color:#94a3b8;margin-top:3px;">“${b.memories[0]}”</div>` : "";
      const actionBtns = state.phase === "cycles" && b.encounters >= 2
        ? `<div style="display:flex;gap:4px;margin-top:5px;">
            ${b.relationType !== "amante" && b.affinity >= 3 ? `<button type="button" class="bond-mini-btn" data-bond-set="${idx}:amante">💞 Romance</button>` : ""}
            ${b.relationType !== "rival" ? `<button type="button" class="bond-mini-btn" data-bond-set="${idx}:rival">⚔️ Rival</button>` : ""}
          </div>`
        : "";
      return `
        <div class="bond-row">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:12px;color:#f8fafc;">${rm.icon} ${b.name}</strong>
            <span class="bond-badge" style="color:${rm.color};border-color:${rm.color}55;">${rm.label}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--text-soft);margin:2px 0 4px;">
            <span>${p.icon} ${p.name}</span>
            <span>${b.encounters}x encontros</span>
          </div>
          <div class="align-track" style="height:4px;"><div class="align-fill" style="width:${pctBar}%;background:${rm.color};"></div></div>
          ${lastMem}
          ${actionBtns}
        </div>`;
    }).join("");

    return `
      <div class="side-card">
        <h4>💞 VÍNCULOS &amp; RELAÇÕES (${list.length})</h4>
        <div style="display:flex;flex-direction:column;gap:8px;">${itemsHtml}</div>
      </div>`;
  }

  return {
    PERSONALITIES, RELATION_META, getPersonality, ensureBonds,
    registerInteraction, pickRecurringOrNewNpc, injectWarCastEnhancements,
    getCombatBark, executeUniverseExploration, buildBondsPanelHtml
  };
})();
