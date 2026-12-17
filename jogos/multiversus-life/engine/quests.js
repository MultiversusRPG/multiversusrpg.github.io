window.MVLife = window.MVLife || {};

window.MVLife.Quests = (() => {
  const LS_ENDINGS = "mv_life_endings_v1";
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  const loadJSON = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? fb; } catch { return fb; } };
  const saveJSON = (k, v) => { if (!window.MVLife._SIM_MODE) try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

  function getUnlockedEndings() { return loadJSON(LS_ENDINGS, {}); }
  function unlockEnding(id, title) {
    if (!id || window.MVLife._SIM_MODE) return;
    const map = getUnlockedEndings();
    if (!map[id]) {
      map[id] = { title: title || id, at: new Date().toLocaleDateString("pt-BR") };
      saveJSON(LS_ENDINGS, map);
    }
  }

  function ensureQuestState(state) {
    if (!state.questState) {
      state.questState = {
        activeId: null,
        stage: 0,
        completed: {}, // { questId: { route, label, endingId } }
        globalsDone: [],
        iconicDone: [],
        globalState: null, // { id, step, score, loot }
        epilogue: null     // { step, choicesMade, finalId, finalTitle, summary }
      };
    }
    return state.questState;
  }

  // ======================== 5 QUESTS TEIA (MULTI-ETAPAS COM FINAIS PRÓPRIOS) ========================
  function getNextWebQuestEvent(state) {
    const qs = ensureQuestState(state);
    // Se já há uma quest em andamento, continua a próxima etapa!
    if (qs.activeId) {
      const ev = buildWebQuestStage(state, qs.activeId, qs.stage);
      return window.MVLife?.Nemesis?.enrichWebQuestEvent ? window.MVLife.Nemesis.enrichWebQuestEvent(state, ev, qs.activeId, qs.stage) : ev;
    }
    // Escolhe uma quest nova compatível com o continente ou aleatória entre as não feitas
    const loc = state.locationId || "";
    const prefMap = {
      fissuras: "q1_viego",
      eltoriel: "q1_viego",
      grecia: Math.random() < 0.5 ? "q2_dragon" : "q3_fenrir",
      continente_negro: Math.random() < 0.65 ? "q7_luta_digna" : "q4_maestro",
      cidade_progresso: "q5_infernalis"
    };
    const allIds = ["q1_viego", "q2_dragon", "q3_fenrir", "q4_maestro", "q5_infernalis", "q6_kidnapped", "q7_luta_digna"].filter((id) => !qs.completed[id]);
    if (!allIds.length) return null;
    const chosen = (prefMap[loc] && allIds.includes(prefMap[loc]) && Math.random() < 0.7) ? prefMap[loc] : pick(allIds);
    qs.activeId = chosen;
    qs.stage = 1;
    const ev1 = buildWebQuestStage(state, chosen, 1);
    return window.MVLife?.Nemesis?.enrichWebQuestEvent ? window.MVLife.Nemesis.enrichWebQuestEvent(state, ev1, chosen, 1) : ev1;
  }

  function buildWebQuestStage(state, qId, stage) {
    const deepStages = window.MVLife?._PACK_A?.deepQuests?.[qId]?.stages;
    if (Array.isArray(deepStages) && deepStages.length) {
      const stageNumber = Math.max(1, Math.floor(Number(stage) || 1));
      const deepStage = deepStages[stageNumber - 1];
      return deepStage ? JSON.parse(JSON.stringify(deepStage)) : null;
    }

    const t = state.temperament || {};
    const isDark = (t.obsessao || 0) >= 6 && (t.compaixao || 0) < 4;

    // 1) A REDENÇÃO DE VIEGO (Alenys / Isobel & Milena Seishiro)
    if (qId === "q1_viego") {
      if (stage === 1) return {
        id: "q1_s1", npcName: "Quest Teia • A Redenção de Viego (1/3)",
        renderedText: "[Quest Teia 1/3 — A Redenção de Viego] Explorando ruínas do Lobby em uma Fissura, você acha um dossiê secreto da CPJAUR sobre o 'Segundo Sequestro': quando Isobel (esposa de Viego) morreu, sua alma foi puxada pelo Imperador da Humanidade e recriada como Jogadora sem memórias sob o nome Alenys Seishiro — hoje escondida com sua filha Milena.",
        choices: [
          { label: "Seguir as coordenadas secretas até Shamium/Fissura para encontrá-las", effects: { experiencia: 8 }, temp: { compaixao: 1 }, questAdvance: { qId, nextStage: 2 }, log: "Você guardou o dossiê da CPJAUR e partiu em busca de Alenys e Milena." },
          { label: "Vender o dossiê no mercado negro (+28 Unidades — encerra a Quest)", effects: { unidades: 28 }, temp: { ambicao: 2 }, questAbort: qId, log: "Você vendeu os registros sobre Isobel e seguiu seu próprio caminho (+28 Uni)." }
        ]
      };
      if (stage === 2) return {
        id: "q1_s2", npcName: "Quest Teia • A Redenção de Viego (2/3)",
        renderedText: "[Quest Teia 2/3 — O Ataque em Shamium] Você localiza Alenys e a jovem Milena Seishiro escondidas na borda da Fissura — mas agentes caçadores acabam de cercá-las!",
        choices: [
          { label: "⚔️ Intervir e enfrentar os Caçadores da Fissura (Combate Real!)", questCombat: { enemy: { name: "Caçadores da Fissura (Esquadrão)", icon: "🗡️", hp: 135, pg: 48, def: 8, xp: 80, uni: 22, skills: [{ name: "Cerco de Lâminas", mult: 1.32, aoe: false, log: "Os caçadores avançam em formação cerrada!" }] }, onWin: { questAdvance: { qId: "q1_viego", nextStage: 3 }, effects: { atletismo: 8, vontade: 8 }, temp: { justica: 2, compaixao: 2 }, log: "Você derrotou os atacantes em combate e colocou Alenys e Milena em segurança!" } }, log: "Você sacou sua arma diante de Alenys e Milena!" },
          { label: "Criar uma distração arcana para tirá-las de lá sem lutar", effects: { arcanismo: 8, experiencia: 8, saude: -4 }, temp: { compaixao: 1 }, questAdvance: { qId, nextStage: 3 }, log: "Sua distração abriu rota de fuga limpa para Alenys e Milena." }
        ]
      };

  return {
    id: "q1_s3", npcName: "Quest Teia • A Redenção de Viego (Final)",
        renderedText: isDark
          ? "[Quest Teia 3/3 — Alenys] Alenys percebe a aura fria e obsessiva em seu olhar. Ela puxa Milena para trás em posição de guarda: 'Você não veio nos proteger... veio nos usar!'"
          : "[Quest Teia 3/3 — O Destino de Alenys & Milena] A salvo, Alenys agradece com lágrimas nos olhos. Ela não lembra de Viego, apenas que quer paz para Milena. Qual destino você escolhe?",
        choices: isDark ? [
          { label: "Enfrentar a fúria de Alenys (Rota Ira de Alenys)", effects: { vontade: 10, saude: -18 }, temp: { obsessao: 3 }, questFinish: { qId, route: "ira", label: "Ira de Alenys", endingId: "q1_alenys_wrath" }, log: "Alenys lutou com fúria para proteger Milena e desapareceu nas fissuras (-18 Saúde)." },
          { label: "Abaixar a arma e provar que está mudando (Redenção)", effects: { amizade: 10, vontade: 6 }, temp: { compaixao: 3 }, questFinish: { qId, route: "viego_redeem", label: "Ponte para Viego", endingId: "q1_viego_redeem" }, log: "Você baixou a guarda e jurou reunir a família para acalmar Viego." }
        ] : [
          { label: "💞 Ficar ao lado de Alenys e construir um vínculo de romance (Rota Romance)", effects: { amizade: 16, vontade: 8 }, temp: { compaixao: 3 }, questFinish: { qId, route: "romance", label: "Romance com Alenys", endingId: "q1_romance" }, log: "Alenys prometeu esperar por você — mesmo que o Lobby tente separá-los." },
          { label: "🕊️ Revelar a verdade e preparar o reencontro com Viego (Rota Redenção)", effects: { experiencia: 12, vontade: 12 }, temp: { justica: 2, compaixao: 2 }, questFinish: { qId, route: "viego_redeem", label: "Redenção de Viego", endingId: "q1_viego_redeem" }, log: "Você selou o plano de reapresentar Alenys e Milena a Viego para redimir o Primordial do Fim!" }
        ]
      };
    }

    // 2) O DRAGÃO SELVAGEM (Norte de Delfos)
    if (qId === "q2_dragon") {
      if (stage === 1) return {
        id: "q2_s1", npcName: "Quest Teia • O Dragão Selvagem (1/3)",
        renderedText: "[Quest Teia 1/3 — O Dragão de Delfos] Uma vila ao norte de Delfos foi atacada por um Dragão Verdadeiro (um wyvern ancestral fugido de Roma). Um sobrevivente que perdeu a família implora pela sua ajuda para caçá-lo.",
        choices: [
          { label: "Aceitar o contrato e seguir as pistas das escamas até o norte", effects: { experiencia: 8, atletismo: 6 }, temp: { justica: 1 }, questAdvance: { qId, nextStage: 2 }, log: "Você começou a rastrear o Dragão pelas montanhas ao norte de Delfos." },
          { label: "Ignorar a caçada e seguir sua rotina (encerra a Quest)", effects: { saude: 4 }, questAbort: qId, log: "Você deixou a caçada para as guildas locais." }
        ]
      };
      if (stage === 2) return {
        id: "q2_s2", npcName: "Quest Teia • O Dragão Selvagem (2/3)",
        renderedText: "[Quest Teia 2/3 — O Ninho nas Montanhas] Seguindo as pegadas queimadas, você descobre a caverna do Dragão. Para sua surpresa, ele está enrolado protegendo um único ovo brilhante — e ao sentir sua presença, fala com voz inteligente: 'Outro caçador de Roma? Só preciso alimentar meu filhote...'",
        choices: [
          { label: "Abaixar a arma e escutar a história do Dragão", effects: { experiencia: 8, amizade: 8 }, temp: { compaixao: 2 }, questAdvance: { qId, nextStage: 3 }, log: "O Dragão contou sobre seu cativeiro em Roma e sua fuga milagrosa." },
          { label: "Estudar os pontos fracos da caverna para agir na etapa final", effects: { experiencia: 10, vontade: 6 }, temp: { obsessao: 1 }, questAdvance: { qId, nextStage: 3 }, log: "Você memorizou as rotas de fuga aéreas e a posição do tesouro." }
        ]
      };
      return {
        id: "q2_s3", npcName: "Quest Teia • O Dragão Selvagem (Final)",
        renderedText: "[Quest Teia 3/3 — Escolha no Ninho] O Dragão aguarda sua decisão diante do ovo e da pilha de relíquias acumuladas na caverna.",
        choices: [
          { label: "🐉 Fazer amizade e selar pacto como Montador de Dragão", effects: { amizade: 16, vontade: 10 }, temp: { compaixao: 2 }, questFinish: { qId, route: "rider", label: "Montador de Dragão", endingId: "q2_rider" }, log: "O Dragão reconheceu sua honra — você se tornou um Montador de Dragão!" },
          { label: "⚔️ Lutar contra o Dragão Verdadeiro (Combate Real de Boss! +Tesouro)", questCombat: { enemy: { name: "Dragão Verdadeiro de Delfos", icon: "🐉", hp: 235, pg: 66, def: 13, xp: 140, uni: 45, skills: [{ name: "Sopro Dracônico Ancestral", mult: 1.42, aoe: true, log: "Chamas douradas do wyvern envolvem toda a caverna!" }, { name: "Investida de Asas Fundidas", mult: 1.35, aoe: false, log: "O impacto das escamas ancestrais faz a montanha tremer!" }], dropItem: { id: "it_dragon_scale_q2", name: "Escama do Dragão Verdadeiro", icon: "🐉", rarity: "A+", universe: "Grécia • Delfos", pg: 14, hp: 24, def: 8, desc: "Troféu conquistado ao derrotar o Dragão de Delfos (+14 PG, +24 HP, +8 Def)." } }, onWin: { questFinish: { qId: "q2_dragon", route: "slayer", label: "Caçador de Dragões", endingId: "q2_slayer" }, effects: { atletismo: 14, arcanismo: 10, unidades: 45 }, temp: { obsessao: 2 }, log: "Você venceu o Dragão Verdadeiro em batalha real e reivindicou seu tesouro!" } }, log: "O Dragão Verdadeiro ruge e abre as asas — o combate começou!" },
          { label: "🥚 Roubar o Ovo em furtividade enquanto ele dorme", effects: { experiencia: 14, unidades: 30 }, temp: { ambicao: 3 }, questFinish: { qId, route: "thief", label: "Ladrão do Ovo Ancestral", endingId: "q2_thief" }, log: "Você escapou nas sombras carregando o ovo dracônico!" },
          { label: "🏃 Recuar reconhecendo a fraqueza e jurar vingança após o Lobby", effects: { vontade: 14, experiencia: 8 }, temp: { obsessao: 2 }, questFinish: { qId, route: "vow", label: "Juramento do Caçador", endingId: "q2_slayer" }, log: "Você recuou vivo e jurou retornar mais forte após o Lobby." }
        ]
      };
    }

    // 3) OS FENRIR (Delfos, Oráculo Starly & Tribo Fenrir)
    if (qId === "q3_fenrir") {
      if (stage === 1) return {
        id: "q3_s1", npcName: "Quest Teia • Os Fenrir (1/3)",
        renderedText: "[Quest Teia 1/3 — O Uivo ao Norte de Delfos] A fortaleza de Delfos convoca aventureiros: lobos desapareceram das florestas, gerando fome. A Oráculo Starly sussurra que lobisomens protegidos pelo deus Fenrir fugiram da Terra das Sombras para cá.",
        choices: [
          { label: "Conversar com a Oráculo Starly e investigar a floresta", effects: { experiencia: 8, amizade: 6 }, temp: { justica: 1 }, questAdvance: { qId, nextStage: 2 }, log: "Starly revelou visões de uma guerra civil iminente entre Delfos e os Fenrir." },
          { label: "Recusar o chamado militar (encerra a Quest)", effects: { saude: 4 }, questAbort: qId, log: "Você optou por não se envolver na fronteira grega." }
        ]
      };
      if (stage === 2) return {
        id: "q3_s2", npcName: "Quest Teia • Os Fenrir (2/3)",
        renderedText: "[Quest Teia 2/3 — A Tribo dos Exilados] Nas matas fechadas você encontra o acampamento da Tribo Fenrir. Eles não atacam por maldade — monstros poderosos e a Ruína os expulsaram da Terra das Sombras. As tropas de Delfos já estão marchando para exterminá-los!",
        choices: [
          { label: "Ouvir o Ancião da Matilha antes da batalha", effects: { amizade: 8, vontade: 6 }, temp: { compaixao: 2 }, questAdvance: { qId, nextStage: 3 }, log: "O Ancião revelou o pacto antigo de comida e a proteção do deus Fenrir." },
          { label: "Mapear as defesas da vila para os generais de Delfos", effects: { experiencia: 10 }, temp: { ambicao: 1 }, questAdvance: { qId, nextStage: 3 }, log: "Você anotou todas as brechas da aldeia lupina." }
        ]
      };
      return {
        id: "q3_s3", npcName: "Quest Teia • Os Fenrir (Final)",
        renderedText: "[Quest Teia 3/3 — Guerra Civil no Norte] Os soldados de Delfos erguem as lanças diante da matilha Fenrir. A Oráculo Starly olha para você esperando o veredito.",
        choices: [
          { label: "⚖️ Propor acordo diplomático usando a bênção da Oráculo Starly", effects: { amizade: 16, experiencia: 12 }, temp: { justica: 2, compaixao: 2 }, questFinish: { qId, route: "diplomat", label: "Diplomata de Delfos & Fenrir", endingId: "q3_diplomat" }, log: "O acordo foi selado! Delfos resolveu a fome e os Fenrir receberam passagem segura." },
          { label: "🐺 Defender a Tribo Fenrir contra o cerco (Combate Real!)", questCombat: { enemy: { name: "Vanguarda das Guildas de Delfos", icon: "🛡️", hp: 165, pg: 54, def: 11, xp: 95, uni: 25, skills: [{ name: "Falange de Lanças", mult: 1.35, aoe: false, log: "A linha de escudos de Delfos avança em sincronia!" }] }, onWin: { questFinish: { qId: "q3_fenrir", route: "fenrir", label: "Salvador dos Fenrir", endingId: "q3_fenrir_hero" }, effects: { atletismo: 14, vontade: 10 }, temp: { compaixao: 2 }, log: "Você repeliu o exército de Delfos em combate e salvou a Tribo Fenrir!" } }, log: "Você se colocou entre as lanças de Delfos e os lobos Fenrir!" },
          { label: "🏹 Lutar ao lado de Delfos e expulsar os lobisomens (+40 Unidades)", effects: { atletismo: 12, unidades: 40, saude: -12 }, temp: { ambicao: 2 }, questFinish: { qId, route: "hunter", label: "Caçador de Lobisomens", endingId: "q3_wolf_hunter" }, log: "Delfos aclamou você como Caçador de Lobisomens (+40 Uni, -12 Saúde)." }
        ]
      };
    }

    // 4) A ILUSÃO DO MAESTRO (Guilda Tártaro — Continente Negro)
    if (qId === "q4_maestro") {
      if (stage === 1) return {
        id: "q4_s1", npcName: "Quest Teia • A Ilusão do Maestro (1/3)",
        renderedText: "[Quest Teia 1/3 — Base no Continente Negro] Na borda da selva, você avista uma fortaleza da Guilda Tártaro cercada por Hollows silenciosos (Gash, Babel e Vane). Algo no ar parece hipnótico.",
        choices: [
          { label: "Infiltrar-se na base para descobrir quem comanda os Hollows", effects: { experiencia: 10 }, temp: { justica: 1 }, questAdvance: { qId, nextStage: 2 }, log: "Você entrou na base e percebeu que os membros sofrem fome sob ilusão." },
          { label: "Afastar-se da selva amaldiçoada (encerra a Quest)", effects: { saude: 4 }, questAbort: qId, log: "Você evitou o território dos Hollows." }
        ]
      };
      if (stage === 2) return {
        id: "q4_s2", npcName: "Quest Teia • A Ilusão do Maestro (2/3)",
        renderedText: "[Quest Teia 2/3 — Kyoka Suigetsu] O Vasto Lorde Veritas bloqueia seu caminho, enquanto uma voz calma ecoa na sua mente: o Maestro (Aizen) admite usar a Guilda Tártaro como bucha de canhão atrás do Coração Negro.",
        choices: [
          { label: "Resistir à ilusão com pura Força de Vontade", effects: { vontade: 12, arcanismo: 8, saude: -8 }, temp: { justica: 2 }, questAdvance: { qId, nextStage: 3 }, log: "Você rachou a ilusão do Maestro e manteve sua mente intacta!" },
          { label: "Ouvir a proposta fria do Maestro", effects: { arcanismo: 12, experiencia: 6 }, temp: { ambicao: 2 }, questAdvance: { qId, nextStage: 3 }, log: "O Maestro sorriu diante da sua calma pragmática." }
        ]
      };
      return {
        id: "q4_s3", npcName: "Quest Teia • A Ilusão do Maestro (Final)",
        renderedText: "[Quest Teia 3/3 — O Coração Negro] Você está diante da sala de controle da ilusão. Os membros do Tártaro ainda podem ser acordados.",
        choices: [
          { label: "🔓 Quebrar o foco da ilusão e libertar os membros do Tártaro", effects: { amizade: 14, vontade: 14, saude: -12 }, temp: { justica: 2, compaixao: 2 }, questFinish: { qId, route: "free", label: "Libertador do Tártaro", endingId: "q4_tartaro_free" }, log: "A ilusão caiu! Você fugiu da selva como herói dos sobreviventes." },
          { label: "👁️ Aceitar o pacto do Maestro em troca de poder espiritual proibido", effects: { arcanismo: 20, experiencia: 10 }, temp: { ambicao: 3, obsessao: 1 }, questFinish: { qId, route: "pact", label: "Discípulo do Maestro", endingId: "q4_maestro_pact" }, log: "Aizen concedeu conhecimento do Hueco Mundo à sua mente (+20 Arc, +10 Exp)." }
        ]
      };
    }


    // 6) MEU SEQUESTRADO (NPC percebe a simulação do Lobby -> Ficha extra C..A na Guerra!)
    if (qId === "q6_kidnapped") {
      if (stage === 1) return {
        id: "q6_s1", npcName: "Quest Teia • Meu Sequestrado (1/3)",
        renderedText: "[Quest Teia 1/3 — A Falha na Matrix do Lobby] Em um beco silencioso, um jovem chamado Kael segura seu braço tremendo: 'Os céus se repetem... os registros de tempo pulam! Nós estamos presos numa réplica do Universo Nexus controlada pelo Lobby! Você também percebeu, não percebeu?'",
        choices: [
          { label: "Ouvir Kael em segredo e confirmar a suspeita sobre a simulação", effects: { experiencia: 10, amizade: 6 }, temp: { compaixao: 1, justica: 1 }, questAdvance: { qId, nextStage: 2 }, log: "Você escutou Kael e começou a investigar a brecha da simulação juntos." },
          { label: "Afastar-se achando que é loucura (encerra a Quest)", effects: { vontade: 4 }, questAbort: qId, log: "Você ignorou o aviso e seguiu sua vida." }
        ]
      };
      if (stage === 2) return {
        id: "q6_s2", npcName: "Quest Teia • Meu Sequestrado (2/3)",
        renderedText: "[Quest Teia 2/3 — Caçada da Divisão Zeta] Kael mostra linhas de código invisíveis rasgando o horizonte — mas sensores da CPJAUR detectaram o despertar dele e estão vindo apagá-lo!",
        choices: [
          { label: "Esconder Kael e quebrar o rastreador da CPJAUR (Alto risco)", effects: { arcanismo: 8, vontade: 8, saude: -10 }, temp: { justica: 2, compaixao: 2 }, questAdvance: { qId, nextStage: 3 }, log: "Você destruiu o rastreador e tirou Kael da mira imediata da simulação!" },
          { label: "Fugir com ele pelas rotas ocultas da Fissura", effects: { experiencia: 10, atletismo: 6, saude: -5 }, temp: { compaixao: 1 }, questAdvance: { qId, nextStage: 3 }, log: "Vocês escaparam juntos pelos desvios da Fissura." }
        ]
      };
      return {
        id: "q6_s3", npcName: "Quest Teia • Meu Sequestrado (Final)",
        renderedText: "[Quest Teia 3/3 — Meu Sequestrado] Salvo do apagamento, Kael olha para você com determinação: 'Se o Lobby vai te puxar para a Guerra, eu vou com você — mesmo sem Selos e sem poder me render, posso lutar ao seu lado como sua carta oculta!'",
        choices: [
          { label: "💞 Tirar Kael do ciclo como Amante e Parceiro de Guerra (Recruta 2ª Ficha C..A!)", effects: { amizade: 16, vontade: 8 }, temp: { compaixao: 3 }, recruitKidnapped: { name: "Kael", rel: "amante" }, questFinish: { qId, route: "lover", label: "Meu Sequestrado (Amante)", endingId: "q6_kidnapped_free" }, log: "Kael jurou ficar ao seu lado em romance e entrou na sua equipe como 2ª ficha aliada!" },
          { label: "🤝 Recrutar Kael como Camarada Fiel para a Guerra (Recruta 2ª Ficha C..A!)", effects: { amizade: 12, experiencia: 10 }, temp: { justica: 2 }, recruitKidnapped: { name: "Kael", rel: "camarada" }, questFinish: { qId, route: "ally", label: "Meu Sequestrado (Camarada)", endingId: "q6_kidnapped_free" }, log: "Kael se tornou seu parceiro secreto — ficha aliada C..A pronta para a Guerra!" }
        ]
      };
    }

    // 5) ANOMALIAS DA RUA DE TRÁS (Cidade do Progresso / Grupo Infernalis)
    if (stage === 1) return {
      id: "q5_s1", npcName: "Quest Teia • Anomalias da Rua de Trás (1/3)",
      renderedText: "[Quest Teia 1/3 — Distrito D] Nas Backstreets da Cidade do Progresso, moradores estão 'quebrando por dentro' e virando Anomalias Urbanas. Investigadores do Grupo Infernalis pedem apoio.",
      choices: [
        { label: "Descer aos túneis químicos junto do Grupo Infernalis", effects: { experiencia: 8, arcanismo: 6 }, temp: { justica: 1 }, questAdvance: { qId, nextStage: 2 }, log: "Você entrou no labirinto de neon e vapor do Distrito D." },
        { label: "Ignorar os problemas do subsolo (encerra a Quest)", effects: { saude: 4 }, questAbort: qId, log: "Você ficou na superfície segura." }
      ]
    };
    if (stage === 2) return {
      id: "q5_s2", npcName: "Quest Teia • Anomalias da Rua de Trás (2/3)",
      renderedText: "[Quest Teia 2/3 — Semente da Psique] No fundo dos esgotos, um reator clandestino drena traumas dos moradores pobres para alimentar o topo da cidade, gerando monstros.",
      choices: [
        { label: "⚔️ Lutar contra a Anomalia Urbana Guardiã (Combate Real!)", questCombat: { enemy: { name: "Anomalia Urbana do Distrito D", icon: "☣️", hp: 155, pg: 52, def: 9, xp: 90, uni: 24, skills: [{ name: "Pulso de Resíduo Alquímico", mult: 1.38, aoe: true, log: "Vapor tóxico e energia psíquica corroem o túnel!" }] }, onWin: { questAdvance: { qId: "q5_infernalis", nextStage: 3 }, effects: { atletismo: 10, vontade: 8 }, temp: { justica: 2 }, log: "Você derrotou a Anomalia Urbana e abriu caminho até o reator!" } }, log: "A aberração química ruge nos esgotos do Distrito D!" },
        { label: "Hackear os dutos arcanos sem alertar as criaturas", effects: { experiencia: 12, arcanismo: 8 }, temp: { ambicao: 1 }, questAdvance: { qId, nextStage: 3 }, log: "Você tomou o controle silencioso dos dutos de energia." }
      ]
    };
    return {
      id: "q5_s3", npcName: "Quest Teia • Anomalias da Rua de Trás (Final)",
      renderedText: "[Quest Teia 3/3 — Destino do Distrito D] O reator de Anomalias pulsa à sua frente. O que fazer com essa descoberta?",
      choices: [
        { label: "🛡️ Destruir o reator e proteger os moradores das Backstreets", effects: { amizade: 14, vontade: 12, saude: -8 }, temp: { justica: 3, compaixao: 2 }, questFinish: { qId, route: "guard", label: "Guardião da Rua de Trás", endingId: "q5_backstreets" }, log: "O Distrito D respirou aliviado; o Grupo Infernalis passou a confiar em você!" },
        { label: "💰 Vender o relatório ao Grande Conselho por uma fortuna (+50 Unidades)", effects: { unidades: 50, experiencia: 8 }, temp: { ambicao: 3 }, questFinish: { qId, route: "sell", label: "Sócio de Piltover", endingId: "q5_backstreets" }, log: "O Conselho abafou o caso e pagou generosamente pelo seu silêncio (+50 Uni)." }
      ]
    };
  }

  // ======================== 3 EVENTOS GLOBAIS DE ALTO RISCO (COM CHANCE REAL DE MORTE!) ========================
  function triggerGlobalEvent(state) {
    const qs = ensureQuestState(state);
    const avail = ["g_baki", "g_ruin", "g_shadows"].filter((id) => !qs.globalsDone.includes(id));
    if (!avail.length) return null;
    const gId = pick(avail);
    qs.globalState = { id: gId, step: 1, wins: 0 };
    return buildGlobalStepEvent(state, gId, 1);
  }

  function buildGlobalStepEvent(state, gId, step) {
    const s = state.stats || {};
    // 1) TORNEIO DO BAKI (3 lutas progressivas, pode desistir com fama ou arriscar morrer pelo título)
    if (gId === "g_baki") {
      const opps = [
        { name: "Campeão Subterrâneo (1ª Luta)", req: 32, dmg: 18, gain: 10 },
        { name: "Mestre do Kung-Fu / Kaioh (Semifinal)", req: 52, dmg: 26, gain: 14 },
        { name: "O Ogro da Arena (Final do Continente)", req: 68, dmg: 35, gain: 20 }
      ];
      const o = opps[step - 1] || opps[2];
      const myPow = Math.round(((s.atletismo || 10) + (s.vontade || 10)) / 2);
      const winLikely = myPow >= o.req;
      return {
        id: `gbaki_${step}`, npcName: `🔥 Evento Global • Torneio do Baki (${step}/3)`,
        renderedText: `[EVENTO GLOBAL • TORNEIO DO BAKI — LUTA ${step}/3] A arena subterrânea ferve! Seu oponente é ${o.name}. Cada vitória rende recompensa real, mas perder pode custar sua vida! (Seu vigor marcial: ${myPow} vs Desafio: ${o.req})`,
        choices: [
          {
            label: `⚔️ Entrar na jaula e lutar até o fim (${winLikely ? "Vantagem" : "RISCO LETAL!"})`,
            effects: winLikely ? { atletismo: o.gain, vontade: Math.round(o.gain * 0.6), saude: -Math.round(o.dmg * 0.45) } : { atletismo: 8, saude: -o.dmg },
            temp: { obsessao: 2 },
            globalNext: step < 3 ? { id: gId, nextStep: step + 1 } : { id: gId, winAll: true, endingId: "g_baki_champ" },
            log: winLikely ? `Vitória esmagadora contra ${o.name}! A plateia gritou seu nome!` : `Luta sangrenta contra ${o.name}! Você sofreu ferimentos graves (-${o.dmg} Saúde)!`
          },
          {
            label: step === 1 ? "Recusar o convite e assistir das arquibancadas" : "Desistir agora e sair vivo com a fama conquistada",
            effects: { experiencia: 6, amizade: step > 1 ? 8 : 2 },
            temp: { justica: 1 },
            globalEnd: gId,
            log: step === 1 ? "Você observou as lutas de fora sem arriscar o pescoço." : `Você se retirou do Torneio do Baki com honra após ${step - 1} vitória(s)!`
          }
        ]
      };
    }

    // 2) A RUÍNA DE VIEGO (Mini-survival de 3 testes de atributo até contactar O Aliado!)
    if (gId === "g_ruin") {
      const stages = [
        { title: "A Névoa Negra Avança", stat: "atletismo", statLbl: "Atletismo", req: 35, text: "A Ruína de Viego toma os céus de surpresa, corrompendo mortos e maldições ao redor! Você precisa romper o cerco inicial!" },
        { title: "Sussurros do Fim", stat: "vontade", statLbl: "Vontade", req: 40, text: "A névoa tenta invadir sua mente com luto e desespero. Mantenha a sanidade enquanto busca o sinal de emergência!" },
        { title: "Sinal da D.R.A.G.O.N.", stat: "experiencia", statLbl: "Experiência", req: 42, text: "Você alcança o transmissor arcano! Precisa calibrar a frequência exata para contactar O Aliado antes que a Ruína te engula!" }
      ];
      const stg = stages[step - 1] || stages[2];
      const pass = (s[stg.stat] || 0) >= stg.req;
      return {
        id: `gruin_${step}`, npcName: `🖤 Evento Global • A Ruína (${step}/3)`,
        renderedText: `[EVENTO GLOBAL • SURVIVAL DA RUÍNA — ETAPA ${step}/3] ${stg.text} (Teste de ${stg.statLbl}: ${s[stg.stat] || 0}/${stg.req})`,
        choices: [
          {
            label: `⚡ Enfrentar o teste de ${stg.statLbl} (${pass ? "Sucesso provável" : "Alto risco de dano!"})`,
            effects: pass ? { [stg.stat]: 8, vontade: 5, saude: -4 } : { vontade: 4, saude: -26 },
            temp: { justica: 1 },
            globalNext: step < 3 ? { id: gId, nextStep: step + 1 } : { id: gId, winAll: true, endingId: "g_ruin_ally" },
            log: pass ? `Você superou "${stg.title}" e avançou rumo ao sinal do Aliado!` : `A Névoa Negra rasgou sua defesa em "${stg.title}" (-26 Saúde)!`
          },
          {
            label: "Queimar 20 Unidades em talismãs de proteção para atravessar seguro",
            effects: { unidades: -20, saude: -6 },
            globalNext: step < 3 ? { id: gId, nextStep: step + 1 } : { id: gId, winAll: true, endingId: "g_ruin_ally" },
            log: "Os talismãs seguraram a Névoa Negra enquanto você avançava (-20 Uni, -6 Saúde)."
          }
        ]
      };
    }

    // 3) INVASÃO À TERRA DAS SOMBRAS (Expedição em rodadas — perde saúde a cada rodada, loot pesado ou morte!)
    return {
      id: `gshad_${step}`, npcName: `🌑 Evento Global • Terra das Sombras (Profundidade ${step})`,
      renderedText: `[EVENTO GLOBAL • EXPEDIÇÃO À TERRA DAS SOMBRAS — CAMADA ${step}/3] O solo envenenado drena sua vitalidade a cada passo, mas relíquias antigas da Guerra de Sunna brilham na escuridão.`,
      choices: [
        {
          label: `🌑 Avançar e saquear a Camada ${step} (-${12 + step * 6} Saúde, +Loot/Stats altos!)`,
          effects: { arcanismo: 8 + step * 2, atletismo: 8 + step * 2, unidades: 18 + step * 8, saude: -(12 + step * 6) },
          temp: { ambicao: 2 },
          globalNext: step < 3 ? { id: gId, nextStep: step + 1 } : { id: gId, winAll: true, endingId: "g_shadow_walker" },
          log: `Você saqueou relíquias na Camada ${step} da Terra das Sombras sob veneno intenso!`
        },
        {
          label: "🏃 Extrair imediatamente para a fronteira segura",
          effects: { experiencia: 6, saude: -4 },
          globalEnd: gId,
          log: "Você saiu da Terra das Sombras vivo com o que conseguiu carregar."
        }
      ]
    };
  }

  // ======================== EPÍLOGO JOGÁVEL (3 CENAS CURTAS PÓS-LOBBY -> ÁLBUM DE FINAIS) ========================
  function startPlayableEpilogue(state, deathCause = "") {
    const qs = ensureQuestState(state);
    qs.epilogue = {
      step: 1,
      deathCause: deathCause || "",
      choices: [],
      done: false
    };
    state.phase = "epilogue_playable";
    return state;
  }

  function buildEpilogueStepData(state) {
    const qs = ensureQuestState(state);
    const ep = qs.epilogue || { step: 1, deathCause: "", choices: [] };
    const compList = Object.values(qs.completed || {});
    const primaryQuest = compList[0] || null;
    const isDead = Boolean(ep.deathCause) || (state.fighter && state.fighter.hp <= 0) || (state.stats?.saude || 0) <= 0;

    if (ep.step === 1) {
      return {
        badge: "EPÍLOGO JOGÁVEL • ATO 1/3",
        title: isDead ? "O Eco Depois da Queda" : "O Primeiro Amanhecer Pós-Lobby",
        text: isDead
          ? `Sua jornada terminou abruptamente (${ep.deathCause || "em combate no Lobby"}). Ainda assim, as escolhas que você deixou na Dimensão X começam a ecoar...`
          : `As muralhas do Lobby se desfazem atrás de você. Agora como um verdadeiro sobrevivente da Dimensão X, qual é seu primeiro ato ao pisar em liberdade?`,
        choices: [
          { id: "bond",  label: primaryQuest ? `Cumprir o destino da sua Quest (${primaryQuest.label})` : "Reencontrar os aliados e vínculos que fez nos ciclos", tag: "Coração & Legado" },
          { id: "power", label: "Usar tudo que aprendeu para moldar o futuro do seu continente", tag: "Ambição & Poder" },
          { id: "quiet", label: "Desaparecer dos radares da CPJAUR e viver nos próprios termos", tag: "Liberdade" }
        ]
      };
    }
    if (ep.step === 2) {
      const qTxt = primaryQuest
        ? `As consequências de "${primaryQuest.label}" alcançam seu clímax — pessoas e facções lembram do seu nome.`
        : "A CPJAUR e a D.R.A.G.O.N. observam seu rastro nos relatórios da Dimensão X.";
      return {
        badge: "EPÍLOGO JOGÁVEL • ATO 2/3",
        title: "O Peso das Escolhas",
        text: qTxt + " Quando o mundo pergunta o que você representa, qual resposta fica gravada na história?",
        choices: [
          { id: "hero",   label: "Um escudo para os que foram esquecidos pelas guerras dos deuses", tag: "Justiça / Compaixão" },
          { id: "legend", label: "Uma força imparável que nenhuma facção pode acorrentar", tag: "Obsessão / Orgulho" },
          { id: "shadow", label: "Um fantasma que move as peças nos bastidores", tag: "Estratégia" }
        ]
      };
    }
    return {
      badge: "EPÍLOGO JOGÁVEL • ATO 3/3 (FINAL)",
      title: "A Última Página desta Vida",
      text: "Décadas se passam na Dimensão X. Como sua lenda se encerra nos arquivos do Multiverso?",
      choices: [
        { id: "seal", label: "Selar este destino e gravar meu Final no Álbum de Finais", tag: "✦ Concluir Vida" }
      ]
    };
  }

  function resolveEpilogueChoice(state, choiceId, packAData) {
    const qs = ensureQuestState(state);
    const ep = qs.epilogue;
    ep.choices.push(choiceId);

    if (ep.step < 3) {
      ep.step += 1;
      return { finished: false, state };
    }

    // Determina o Final Nomeado do Álbum de 16 Finais!
    const compVals = Object.values(qs.completed || {});
    let endingId = "std_legend";
    let finalTitle = "👑 Lenda da Dimensão X";
    let finalNarrative = `Após sobreviver aos desafios da Dimensão X, ${state.name} deixou um legado duradouro nos registros do continente.`;

    if (compVals.length && (ep.choices[0] === "bond" || compVals[0].endingId)) {
      endingId = compVals[0].endingId || "std_legend";
    } else if (qs.globalsDone.includes("g_baki_champ")) endingId = "g_baki_champ";
    else if (qs.globalsDone.includes("g_ruin_ally")) endingId = "g_ruin_ally";
    else if (qs.globalsDone.includes("g_shadow_walker")) endingId = "g_shadow_walker";

    const albItem = (packAData?.endingsAlbum || []).find((e) => e.id === endingId);
    if (albItem) finalTitle = albItem.title;

    // Textos especiais por final de Quest
    const specialTexts = {
      q1_romance: ep.deathCause
        ? `Mesmo após sua queda, Alenys e Milena mantiveram uma lanterna acesa em Shamium — esperando pelo dia em que suas almas voltariam a se cruzar.`
        : `Longe da CPJAUR e das guerras do Lobby, ${state.name} viveu ao lado de Alenys e ajudou a criar Milena em paz.`,
      q1_viego_redeem: `Quando Viego finalmente viu Alenys e Milena diante de si, a Névoa Negra recuou pela primeira vez em eras. O Primordial do Fim baixou sua lâmina e escolheu viver pela família.`,
      q1_alenys_wrath: `Sua sombra jamais foi perdoada por Alenys — boatos dizem que ela treinou Milena para jamais confiar nos monstros forjados pelo Lobby.`,
      q2_rider: `Os céus do norte da Grécia passaram a tremer com uma silhueta lendária: ${state.name} voando ao lado do Dragão Verdadeiro e sua nova ninhada.`,
      q2_slayer: `Com escamas dracônicas como troféu (ou juramento cumprido pós-Lobby), ${state.name} ficou eternizado como o maior Caçador de Dragões de Delfos.`,
      q2_thief: `O ovo roubado chocou anos depois em segredo, dando a ${state.name} um poder ancestral cobiçado por Roma inteira.`,
      q3_diplomat: `Graças à mediação entre a Oráculo Starly e a Tribo Fenrir, Delfos prosperou em paz histórica ao lado dos lobos do norte.`,
      q3_fenrir_hero: `A matilha Fenrir ergueu totens em homenagem a ${state.name}, o humano que enfrentou um exército para proteger os exilados.`,
      q3_wolf_hunter: `As guildas da Grécia cantaram o nome de ${state.name} como o caçador que purgou as florestas nortenhas.`,
      q4_tartaro_free: `Livre de Kyoka Suigetsu, a antiga Guilda Tártaro jurou eterna dívida a ${state.name} nas profundezas do Continente Negro.`,
      q4_maestro_pact: `Nos bastidores da Dimensão X, ${state.name} tornou-se um dos poucos mortais a caminhar sob o favor frio do Maestro.`,
      q5_backstreets: `No Distrito D da Cidade do Progresso, o nome de ${state.name} passou a ser pichado nos muros como símbolo da Rua de Trás.`
    };
    if (specialTexts[endingId]) finalNarrative = specialTexts[endingId];

    unlockEnding(endingId, finalTitle);
    if (window.MVLife?.Endgame?.saveLegacyRelicFromRun) window.MVLife.Endgame.saveLegacyRelicFromRun(state);
    ep.done = true;
    ep.finalId = endingId;
    ep.finalTitle = finalTitle;
    ep.finalNarrative = finalNarrative;
    state.phase = "ended";
    state.epilogue = state.epilogue || {};
    state.epilogue.title = finalTitle;
    state.epilogue.endingType = endingId;
    state.epilogue.finalNarrative = finalNarrative;
    return { finished: true, state };
  }

  function buildEndingsAlbumHtml(packAData) {
    const unlocked = getUnlockedEndings();
    const list = packAData?.endingsAlbum || [];
    const count = list.filter((e) => Boolean(unlocked[e.id])).length;
    const cards = list.map((e) => {
      const u = unlocked[e.id];
      return `<div style="padding:10px;border-radius:10px;border:1px solid ${u ? "var(--gold)" : "var(--hairline)"};background:${u ? "rgba(232,185,90,0.12)" : "rgba(4,8,20,0.72)"};opacity:${u ? 1 : 0.72};">
        <div style="font-size:10px;color:var(--tech);text-transform:uppercase;">${e.cat}</div>
        <strong style="font-size:12.5px;color:${u ? "#fef3c7" : "#94a3b8"};display:block;margin:3px 0;">${u ? e.title : "🔒 Final Desconhecido"}</strong>
        <small style="font-size:11px;color:#94a3b8;">${u ? ("Desbloqueado em " + u.at) : ("Dica: " + e.hint)}</small>
      </div>`;
    }).join("");
    return `
      <div style="margin-top:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h4 style="margin:0;color:var(--gold);font-family:Orbitron,sans-serif;font-size:13px;">📖 ÁLBUM DE FINAIS (${count} / ${list.length} DESCOBERTOS)</h4>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:9px;">${cards}</div>
      </div>`;
  }

  function inspectWebQuestStages(qId, sampleState) {
    const _dq = window.MVLife?._PACK_A?.deepQuests?.[qId];
    if (_dq && Array.isArray(_dq.stages)) return JSON.parse(JSON.stringify(_dq.stages));
    return [1, 2, 3].map((st) => buildWebQuestStage(sampleState || { stats: {}, temperament: {} }, qId, st));
  }

  return {
    inspectWebQuestStages, getUnlockedEndings, unlockEnding, ensureQuestState,
    getNextWebQuestEvent, triggerGlobalEvent, buildGlobalStepEvent,
    startPlayableEpilogue, buildEpilogueStepData, resolveEpilogueChoice,
    buildEndingsAlbumHtml
  };
})();


// Export direto das recompensas de Deep Quests (6+ etapas)
window.MVLife.Quests.applyQuestRewards = function applyQuestRewards(state, rw) {
  if (!state || !rw) return [];
  const notes = [];
  if (rw.grantSystemPoint) {
    state.systemPoints = (state.systemPoints || 0) + rw.grantSystemPoint;
    if (state.fighter) state.fighter.systemPoints = (state.fighter.systemPoints || 0) + rw.grantSystemPoint;
    notes.push(`⚡ +${rw.grantSystemPoint} Selo de Comando`);
  }
  if (rw.grantItem) {
    state.acquiredItems = state.acquiredItems || [];
    if (!state.acquiredItems.some((i) => i.id === rw.grantItem.id)) {
      state.acquiredItems.push({ ...rw.grantItem });
      notes.push(`🎒 ${rw.grantItem.name}`);
    }
  }
  if (rw.grantActive) {
    state.acquiredActives = state.acquiredActives || [];
    if (!state.acquiredActives.some((a) => a.id === rw.grantActive.id)) {
      state.acquiredActives.push({ ...rw.grantActive });
      notes.push(`⚡ Ativa: ${rw.grantActive.name}`);
    }
  }
  if (rw.grantBond) {
    state.worldBonds = state.worldBonds || [];
    if (!state.worldBonds.some((b) => b.name === rw.grantBond.name)) {
      state.worldBonds.push({ ...rw.grantBond, id: "bond_q_" + Date.now() });
      notes.push(`💞 Vínculo: ${rw.grantBond.name}`);
    }
  }
  if (rw.grantPerk) {
    state.questPerks = state.questPerks || [];
    if (!state.questPerks.some((p) => p.id === rw.grantPerk.id)) {
      state.questPerks.push({ ...rw.grantPerk });
      notes.push(`✦ ${rw.grantPerk.label}`);
    }
  }
  if (window.MVLife?.Endgame) {
    const eg = window.MVLife.Endgame.ensureEndgameState(state);
    if (rw.bountyReset) { eg.bounty = 0; notes.push("🛰️ Cartaz CPJAUR Limpo"); }
    if (rw.bountyAdd) { window.MVLife.Endgame.recordReputation(state, { bountyAdd: rw.bountyAdd }); notes.push(`🛰️ +${Number(rw.bountyAdd).toLocaleString("pt-BR")} Cartaz CPJAUR`); }
    if (rw.dragonAdd) { window.MVLife.Endgame.recordReputation(state, { dragonAdd: rw.dragonAdd }); notes.push(`🦅 +${rw.dragonAdd} Patente D.R.A.G.O.N.`); }
  }
  return notes;
};

window.MVLife.Quests.applyQuestPerksToWarFighter = function applyQuestPerksToWarFighter(state) {
  if (!state?.fighter || !Array.isArray(state.questPerks)) return;
  const f = state.fighter;
  state.questPerks.forEach((pk) => {
    if (pk.id === "bencao_esperanca") { f.pg = (f.pg || 55) + 12; f.hpMax += 28; f.hp += 28; f.nexusMax += 20; f.nexus += 20; }
    if (pk.id === "voto_shamium")     { f.hpMax += 35; f.hp += 35; f.defense = (f.defense || 8) + 10; }
    if (pk.id === "selo_omega")       { f.pg = (f.pg || 55) + 12; f.defense = (f.defense || 8) + 10; }
    if (pk.id === "pacto_draconico")  { f.pg = (f.pg || 55) + 10; f.hpMax += 25; f.hp += 25; f.nexusMax += 18; f.nexus += 18; }
    if (pk.id === "bencao_oraculo")   { f.pg = (f.pg || 55) + 10; f.hpMax += 25; f.hp += 25; f.nexusMax += 22; f.nexus += 22; }
    if (pk.id === "mente_inquebravel"){ f.pg = (f.pg || 55) + 14; f.hpMax += 30; f.hp += 30; f.defense = (f.defense || 8) + 10; }
    if (pk.id === "desafio_maestro")  { f.pg = (f.pg || 55) + 16; f.nexusMax += 22; f.nexus += 22; }
    if (pk.id === "marcado_uivo")     { f.defense = Math.max(0, (f.defense || 8) - 4); }
  });
};

window.MVLife.Quests.buildWebQuestEvent = function buildWebQuestEventExport(qId, stage = 1, state = null) {
  const dq = window.MVLife?._PACK_A?.deepQuests?.[qId];
  if (dq && Array.isArray(dq.stages)) {
    const stg = dq.stages[(Number(stage) || 1) - 1];
    if (stg) return JSON.parse(JSON.stringify(stg));
  }
  const all = window.MVLife?.Quests?.inspectWebQuestStages ? window.MVLife.Quests.inspectWebQuestStages(qId, state || { stats: {}, temperament: {} }) : [];
  return all[(Number(stage) || 1) - 1] ? JSON.parse(JSON.stringify(all[(Number(stage) || 1) - 1])) : null;
};


// ==================== SISTEMA RPG DE TESTES DE ATRIBUTO (statCheck) & EPÍLOGOS EXTRAS ====================
window.MVLife.Quests.STAT_CHECK_LABELS = {
  arcanismo: "Arcanismo",
  atletismo: "Atletismo",
  experiencia: "Experiência",
  vontade: "Vontade",
  amizade: "Amizade"
};

window.MVLife.Quests.calcStatCheckChance = function calcStatCheckChance(state, sc) {
  if (!sc) return 100;
  const myVal = Number(state?.stats?.[sc.stat] || 20);
  const target = Number(sc.target || 55);
  return Math.max(12, Math.min(95, Math.round(52 + (myVal - target) * 2.4)));
};

window.MVLife.Quests.rollStatCheck = function rollStatCheck(state, sc) {
  const chance = window.MVLife.Quests.calcStatCheckChance(state, sc);
  const myVal = Number(state?.stats?.[sc.stat] || 20);
  const lbl = window.MVLife.Quests.STAT_CHECK_LABELS[sc.stat] || sc.stat;
  const roll = Math.floor(Math.random() * 100) + 1;
  const passed = roll <= chance;
  return {
    passed, chance, roll, myVal, target: sc.target, statLbl: lbl,
    chip: passed
      ? `🎲 Sucesso em ${lbl} (${chance}% • d100=${roll})`
      : `🎲 Falha em ${lbl} (${chance}% • d100=${roll})`
  };
};

window.MVLife.Quests.QUEST_EXTRA_EPILOGUES = {
  // q1_viego
  q1_viego_redeem: {
    quest: "A Redenção de Viego", icon: "🕊️", tone: "gold",
    title: "A Centelha que Deteve o Fim",
    text: "Meses após sua passagem pelo Lobby, o Aliado retornou de Hellânia carregando a prova viva que você protegeu. Quando Viego enfim soube que a alma de Isobel respirava em Alenys — e que Milena carregava a herança da Esperança — a cicatriz verde no céu da Dimensão X parou de se expandir."
  },
  q1_romance: {
    quest: "A Redenção de Viego", icon: "💞", tone: "cyan",
    title: "O Lar Além das Montanhas de Shamium",
    text: "Longe das divisões da CPJAUR e dos jogos dos Primordiais, Alenys e Milena mantiveram acesa a promessa feita antes da sua convocação. Nos arquivos secretos da D.R.A.G.O.N., seu nome ficou registrado como o único que colocou uma família acima da guerra."
  },
  q1_mist_heir: {
    quest: "A Redenção de Viego", icon: "👑", tone: "rose",
    title: "O Herdeiro da Névoa Negra",
    text: "Sua lâmina carregava o mesmo frio sepulcral da Ruína. Caçadores da Divisão Ômega passaram a evitar seu rastro à noite, e rumores nos becos da Dimensão X diziam que um segundo Rei Destruído havia nascido dentro do Lobby."
  },
  q1_cpjaur: {
    quest: "A Redenção de Viego", icon: "🛰️", tone: "purple",
    title: "Dossiê Ômega #00-ISOBEL",
    text: "Sua ficha criminal foi apagada com uma única assinatura da CPJAUR. Em troca, Alenys e Milena desapareceram dos registros públicos — e em cada madrugada fria, o som distante de uma névoa verde parecia sussurrar o seu nome."
  },
  q1_partial: {
    quest: "A Redenção de Viego", icon: "🌫️", tone: "muted",
    title: "Eco de uma Esperança Incompleta",
    text: "Os fragmentos que você salvou atrasaram o avanço da Ruína, mas não bastaram para alcançar Viego a tempo. A busca por Alenys continuou como um dos maiores mistérios em aberto da D.R.A.G.O.N."
  },
  q1_parted: {
    quest: "A Redenção de Viego", icon: "🍃", tone: "cyan",
    title: "Dois Caminhos Sob a Neblina",
    text: "Alenys seguiu para um refúgio anônimo com Milena levando a gratidão silenciosa pelo dia em que você as salvou em Shamium — uma história de amor que o multiverso não permitiu florescer, mas tampouco conseguiu apagar."
  },
  q1_mist_scar: {
    quest: "A Redenção de Viego", icon: "🩸", tone: "rose",
    title: "Cicatriz da Névoa",
    text: "A energia primordial rejeitou seu corpo, deixando marcas pálidas nos seus braços e atraindo os olhares da CPJAUR. Você sobreviveu à experiência, mas jamais voltou a sentir calor completo nas mãos."
  },

  // q2_dragon
  q2_rider: {
    quest: "O Dragão Verdadeiro de Delfos", icon: "🐉", tone: "gold",
    title: "Asas Livres Sobre Delfos",
    text: "A linhagem dracônica sobreviveu no pico norte da Grécia. O ovo chocou sob céus livres e, quando os ventos sopravam de Delfos até Roma, as legiões ainda olhavam para o horizonte temendo o retorno do Montador de Dragão."
  },
  q2_slayer: {
    quest: "O Dragão Verdadeiro de Delfos", icon: "⚔️", tone: "rose",
    title: "A Lenda do Matador de Dragões",
    text: "Sua vitória no pico de Delfos entrou para os cânticos das guildas gregas. Com o wyvern abatido, o norte caiu num silêncio sombrio — e os uivos da Tribo Fenrir logo ocuparam as montanhas vazias."
  },
  q2_thief: {
    quest: "O Dragão Verdadeiro de Delfos", icon: "🥚", tone: "purple",
    title: "O Roubo que Incendiou o Norte",
    text: "O Ovo Dracônico Pulsante tornou-se um dos artefatos mais cobiçados do mercado clandestino. Pelos céus da Grécia, um dragão furioso passou meses queimando postos avançados em busca do filhote roubado."
  },
  q2_treaty: {
    quest: "O Dragão Verdadeiro de Delfos", icon: "🏛️", tone: "cyan",
    title: "O Pacto de Pedra e Escamas",
    text: "Sob os termos do seu tratado, Delfos ganhou fôlego comercial e as legiões do Imperador Kaiser recuaram da serra grega. Pela primeira vez desde a queda de Sunna, humanos e um dragão dividiram uma fronteira sem fogo."
  },
  q2_truce: {
    quest: "O Dragão Verdadeiro de Delfos", icon: "🌤️", tone: "muted",
    title: "A Despedida do Sobrevivente",
    text: "Sem correntes e sem mestre, o Dragão Verdadeiro desapareceu além das nuvens levando seu único ovo. Nunca mais foi visto por Roma — e nunca esqueceu quem abaixou a arma diante dele."
  },
  q2_broken: {
    quest: "O Dragão Verdadeiro de Delfos", icon: "⚖️", tone: "muted",
    title: "Fronteira Sem Acordo",
    text: "Sem pacto firmado, Delfos e Roma voltaram a disputar o norte em escaramuças secretas, enquanto o Dragão recuava para picos cada vez mais inacessíveis."
  },

  // q3_fenrir
  q3_diplomat: {
    quest: "Os Fenrir & Delfos", icon: "⚖️", tone: "gold",
    title: "A Paz da Oráculo Starly",
    text: "Graças à Schrift confiada a Starly, Delfos venceu a fome e estabilizou suas muralhas. A Tribo Fenrir manteve a paz na floresta nortenha — e quando viajantes perdidos cruzavam a mata, lobos silenciosos os guiavam de volta à estrada."
  },
  q3_fenrir_hero: {
    quest: "Os Fenrir & Delfos", icon: "🐺", tone: "cyan",
    title: "O Irmão de Sangue da Matilha",
    text: "Nos confins da Terra das Sombras, a Tribo Fenrir gravou seu nome nos totens de pedra. Sempre que o uivo do deus lobo ecoa no norte da Grécia, as forças da Ruína recuam — e sua linhagem é tratada como aliada sagrada."
  },
  q3_wolf_hunter: {
    quest: "Os Fenrir & Delfos", icon: "🏹", tone: "purple",
    title: "Campeão da Muralha de Delfos",
    text: "Os generais Hector e Tadeu ergueram seu estandarte nos portões de Delfos. As rotas de caça voltaram ao controle humano, mas os sentinelas juram ainda ver olhos incandescentes espreitando na linha das árvores."
  },
  q3_shadow_looter: {
    quest: "Os Fenrir & Delfos", icon: "🌑", tone: "rose",
    title: "O Fantasma que Lucrou com a Guerra",
    text: "Enquanto Delfos e os Fenrir sangravam pela floresta, você desapareceu com um selo primordial do norte. Seu rosto ganhou prioridade nos relatórios de fronteira da CPJAUR."
  },
  q3_howl_scar: {
    quest: "Os Fenrir & Delfos", icon: "🩸", tone: "rose",
    title: "Marcado pelo Uivo do Norte",
    text: "O acordo fracassou e o massacre na clareira enfraqueceu a barreira de Delfos contra a Terra das Sombras. Até hoje, nenhum lobo ou criatura nórdica confia na sua palavra."
  },
  q3_bloody_hunt: {
    quest: "Os Fenrir & Delfos", icon: "⚔️", tone: "muted",
    title: "Vitória Amarga sob a Neve",
    text: "A caçada terminou em perdas pesadas para ambos os lados. Delfos sobreviveu ao inverno, mas o preço pago em sangue marcou toda uma geração de soldados."
  },

  // q4_maestro
  q4_tartaro_free: {
    quest: "A Ilusão do Maestro", icon: "🔓", tone: "gold",
    title: "O Despertar da Guilda Tártaro",
    text: "Com a Kyoka Suigetsu estilhaçada na borda do Continente Negro, Miwa, Bella Trix, Omellum e Sebastião recuperaram o controle do próprio destino. A Guilda Tártaro jurou jamais esquecer quem quebrou a gaiola invisível de Aizen."
  },
  q4_maestro_pact: {
    quest: "A Ilusão do Maestro", icon: "👁️", tone: "purple",
    title: "Assento no Trono de Hueco Mundo",
    text: "Poucos seres em toda a Dimensão X despertaram o interesse genuíno de Sousuke Aizen. Carregando um eco da Kyoka Suigetsu, seu nome passou a circular como o estrategista mais perigoso da geração."
  },
  q4_black_heart: {
    quest: "A Ilusão do Maestro", icon: "🖤", tone: "rose",
    title: "O Ladrão que Enganou o Maestro",
    text: "Roubar uma lasca do Coração Negro sob o olhar de Veritas e Aizen tornou-se lenda no submundo. Tanto os Hollows do Hueco Mundo quanto a CPJAUR ainda rastreiam a assinatura pulsante que você levou."
  },
  q4_defy_aizen: {
    quest: "A Ilusão do Maestro", icon: "⚔️", tone: "cyan",
    title: "O Espelho Quebrado",
    text: "Ao derrubar a projeção espiritual do Maestro diante da câmara do Continente Negro, você provou que nem a hipnose absoluta dobra uma vontade indomável. Aizen marcou seu nome para um reencontro futuro."
  },
  q4_trapped: {
    quest: "A Ilusão do Maestro", icon: "🪞", tone: "rose",
    title: "Ecos da Kyoka Suigetsu",
    text: "Você saiu da selva convencido de que havia libertado o Tártaro — mas, de tempos em tempos, os espelhos devolvem um sorriso sereno que não é o seu. A ilusão nunca se desfez por completo."
  },
  q4_discarded: {
    quest: "A Ilusão do Maestro", icon: "🦴", tone: "muted",
    title: "Peça Descartada na Selva",
    text: "Aizen virou as costas sem sequer sacar a lâmina. Você sobreviveu à selva amaldiçoada por puro instinto, levando consigo o amargo lembrete da distância até o topo do multiverso."
  },
  q4_jungle_scar: {
    quest: "A Ilusão do Maestro", icon: "🌿", tone: "muted",
    title: "Sobrevivente da Floresta dos Rostos Brancos",
    text: "O Continente Negro cobrou caro pela sua ousadia. Sem o Coração Negro nas mãos, você escapou vivo apenas com a lição de que a Amazônia amaldiçoada devora quem hesita."
  }
};

window.MVLife.Quests.buildQuestEpiloguesHtml = function buildQuestEpiloguesHtml(state) {
  const comp = state?.quests?.completed || {};
  const entries = Object.entries(comp);
  if (!entries.length) return "";
  const cards = entries.map(([qId, info]) => {
    const endId = info?.endingId || "";
    const def = window.MVLife.Quests.QUEST_EXTRA_EPILOGUES[endId];
    const title = def?.title || info?.label || qId;
    const questLbl = def?.quest || qId;
    const icon = def?.icon || "🕸️";
    const tone = def?.tone || "cyan";
    const text = def?.text || `Sua trajetória na Quest Teia (${info?.label || info?.route || "Concluída"}) deixou marcas duradouras na Dimensão X.`;
    return `
      <div class="q-epilogue-card tone-${tone}">
        <div class="qe-head">
          <span class="qe-tag">${icon} ${questLbl}</span>
          <span class="qe-route">${info?.label || ""}</span>
        </div>
        <strong class="qe-title">${title}</strong>
        <p class="qe-text">${text}</p>
      </div>`;
  }).join("");

  return `
    <div class="q-epilogues-wrap">
      <div class="qe-sec-title">📜 EPÍLOGOS DAS QUESTS TEIA (ECOS DA HISTÓRIA REAL)</div>
      <div class="q-epilogues-grid">${cards}</div>
    </div>`;
};

// ==================== REWORK v2.7 DOS 3 EVENTOS GLOBAIS (COMBATE REAL + TESTES RPG) ====================
window.MVLife.Quests.buildPolishedGlobalStepEvent = function buildPolishedGlobalStepEvent(state, globalId, step = 1) {
  const s = Number(step) || 1;
  const st = state?.stats || { atletismo: 50, arcanismo: 50, experiencia: 50, vontade: 50, amizade: 50 };

  if (globalId === "g_baki") {
    if (s === 1) {
      return {
        id: "gbaki_1",
        npcName: "🔥 Evento Global • Torneio do Baki (Luta 1/3)",
        renderedText: "[EVENTO GLOBAL • TORNEIO CLANDESTINO DO BAKI — LUTA 1/3] A arena subterrânea sob a cidade ferve com gritos e apostas! Um lutador peso-pesado entra na jaula apontando para você. Vencer rende fama e poder real, mas perder pode custar caro.",
        choices: [
          {
            label: "⚔️ Entrar na jaula contra o Campeão Subterrâneo (Combate Real!)",
            questCombat: {
              enemy: {
                name: "Campeão Subterrâneo (1ª Luta)", icon: "🥊",
                hp: 155, pg: 50, def: 9, xp: 90, uni: 26,
                skills: [
                  { name: "Gancho Demolidor", mult: 1.34, aoe: false, log: "Um soco seco faz o piso da jaula tremer!" }
                ]
              },
              onWin: {
                globalNext: { id: "g_baki", nextStep: 2 },
                effects: { atletismo: 10, vontade: 6, unidades: 24 },
                temp: { obsessao: 2 },
                log: "Vitória esmagadora na 1ª luta! A plateia urrou seu nome e abriu caminho para a semifinal!"
              }
            },
            log: "Você atravessou o portão de ferro da jaula subterrânea!"
          },
          {
            label: "🎲 Apostar na luta e estudar os estilos marciais das arquibancadas (Teste Experiência)",
            statCheck: {
              stat: "experiencia", target: 54,
              onFail: {
                effects: { unidades: -12, experiencia: 5 },
                globalEnd: "g_baki",
                log: "Sua aposta furou quando o favorito caiu no 1º round (-12 Uni), mas você saiu inteiro."
              }
            },
            effects: { unidades: 28, experiencia: 10 },
            temp: { ambicao: 1 },
            globalEnd: "g_baki",
            log: "Você leu os movimentos da jaula com precisão e dobrou sua aposta sem arriscar um osso (+28 Uni, +10 Exp)!"
          }
        ]
      };
    }
    if (s === 2) {
      return {
        id: "gbaki_2",
        npcName: "🔥 Evento Global • Torneio do Baki (Semifinal 2/3)",
        renderedText: "[EVENTO GLOBAL • TORNEIO DO BAKI — SEMIFINAL 2/3] Os holofotes iluminam a jaula! Seu adversário na semifinal é um Mestre Kaioh de artes marciais ancestrais, capaz de redirecionar força bruta com um toque.",
        choices: [
          {
            label: "⚔️ Enfrentar o Mestre Kaioh em duelo direto (Combate Real!)",
            questCombat: {
              enemy: {
                name: "Mestre Kaioh da Arena (Semifinal)", icon: "🥋",
                hp: 195, pg: 58, def: 12, xp: 120, uni: 34,
                skills: [
                  { name: "Shaori (Absorção & Contra-Golpe)", mult: 1.38, aoe: false, log: "O Mestre Kaioh relaxa o corpo e devolve todo o impacto!" },
                  { name: "Palma dos Cem Anos", mult: 1.34, aoe: false, log: "Um golpe de chi atravessa sua guarda!" }
                ]
              },
              onWin: {
                globalNext: { id: "g_baki", nextStep: 3 },
                effects: { atletismo: 12, vontade: 8, unidades: 34 },
                temp: { obsessao: 2 },
                log: "Você superou o Mestre Kaioh na semifinal! Apenas o monstro da jaula separa você do título!"
              }
            },
            log: "O Mestre Kaioh faz uma reverência fria — a semifinal começou!"
          },
          {
            label: "🧠 Quebrar o ritmo do Kaioh com finta técnica (Teste Atletismo — falha força Combate!)",
            statCheck: {
              stat: "atletismo", target: 66,
              onFail: {
                questCombat: {
                  enemy: {
                    name: "Mestre Kaioh da Arena (Semifinal)", icon: "🥋",
                    hp: 195, pg: 58, def: 12, xp: 120, uni: 34,
                    skills: [{ name: "Shaori (Contra-Golpe)", mult: 1.38, aoe: false, log: "O Kaioh leu sua finta e contra-atacou!" }]
                  },
                  onWin: {
                    globalNext: { id: "g_baki", nextStep: 3 },
                    effects: { atletismo: 10, vontade: 6 },
                    log: "Sua finta falhou, mas você venceu o Mestre Kaioh na raça e chegou à final!"
                  }
                },
                log: "O Mestre Kaioh antecipou sua finta — agora a luta vai até o fim!"
              }
            },
            effects: { atletismo: 12, experiencia: 10, saude: -6 },
            globalNext: { id: "g_baki", nextStep: 3 },
            log: "Você quebrou a postura do Shaori num golpe limpo e garantiu vaga na Grande Final!"
          },
          {
            label: "🏳️ Retirar-se agora com a fama e o prêmio conquistado (+22 Uni, +Ami)",
            effects: { unidades: 22, amizade: 8, experiencia: 6 },
            temp: { justica: 1 },
            globalEnd: "g_baki",
            log: "Você deixou a jaula vivo e aplaudido após vencer a 1ª rodada (+22 Uni)."
          }
        ]
      };
    }
    return {
      id: "gbaki_3",
      npcName: "🔥 Evento Global • Torneio do Baki (Final 3/3)",
      renderedText: "[EVENTO GLOBAL • TORNEIO DO BAKI — GRANDE FINAL 3/3] O silêncio toma a arena subterrânea. A pressão muscular no centro da jaula parece dobrar a gravidade: O Ogro da Arena sorri aguardando o último desafiante.",
      choices: [
        {
          label: "⚔️ Desafiar O Ogro da Arena pelo cinturão (Combate Real de Chefe! +Faixa Rank A+ & +1 Selo)",
          questCombat: {
            enemy: {
              name: "O Ogro da Arena (Final do Continente)", icon: "👹",
              hp: 250, pg: 67, def: 14, xp: 165, uni: 60,
              skills: [
                { name: "Costas do Demônio", mult: 1.45, aoe: false, log: "Os músculos das costas do Ogro formam um rosto demoníaco — impacto brutal!" },
                { name: "Chicote de Aço", mult: 1.38, aoe: true, log: "Um golpe ultrassônico estoura o ar da jaula inteira!" }
              ],
              dropItem: {
                id: "it_gbaki_belt",
                name: "Faixa do Campeão Subterrâneo",
                icon: "🥋",
                rarity: "A+",
                universe: "Global • Torneio Baki",
                pg: 16, hp: 28, def: 9,
                desc: "Troféu máximo conquistado ao derrotar o Ogro na jaula (+16 PG, +28 HP, +9 Def)."
              }
            },
            onWin: {
              globalNext: { id: "g_baki", winAll: true, endingId: "g_baki_champ" },
              questRewards: { grantSystemPoint: 1 },
              effects: { atletismo: 18, vontade: 14, unidades: 60 },
              temp: { obsessao: 3 },
              log: "HISTÓRICO! Você derrubou O Ogro da Arena em combate real e sagrou-se Campeão do Torneio do Baki (+1 Selo + Faixa A+)!"
            }
          },
          log: "O Ogro estala os dedos e o portão da jaula se tranca — a Grande Final começou!"
        },
        {
          label: "🏳️ Encerrar sua participação como Finalista Honrado (+35 Uni, +10 Ami)",
          effects: { unidades: 35, amizade: 10, experiencia: 8 },
          temp: { justica: 1 },
          globalEnd: "g_baki",
          log: "Você saiu inteiro como finalista respeitado do Torneio Subterrâneo (+35 Uni)."
        }
      ]
    };
  }

  if (globalId === "g_ruin") {
    if (s === 1) {
      return {
        id: "gruin_1",
        npcName: "🖤 Evento Global • A Ruína de Viego (1/3)",
        renderedText: "[EVENTO GLOBAL • SURVIVAL DA RUÍNA — ETAPA 1/3] A cicatriz verde no céu da Dimensão X se rasga! A Névoa Negra de Viego desce sobre as ruas corrompendo mortos e maldições em segundos. O sinal de evacuação da D.R.A.G.O.N. pisca do outro lado da praça!",
        choices: [
          {
            label: "⚔️ Abrir caminho à força contra os Espectros da Névoa (Combate Real!)",
            questCombat: {
              enemy: {
                name: "Horda de Espectros da Névoa", icon: "👻",
                hp: 165, pg: 52, def: 9, xp: 95, uni: 24,
                skills: [{ name: "Garras da Ruína", mult: 1.35, aoe: true, log: "Mãos espectrais emergem da névoa verde drenando calor!" }]
              },
              onWin: {
                globalNext: { id: "g_ruin", nextStep: 2 },
                effects: { atletismo: 12, vontade: 10, experiencia: 6, unidades: 32 },
                temp: { justica: 2 },
                log: "Você dispersou os Espectros da Névoa e recuperou suprimentos da contenção (+32 Uni)!"
              }
            },
            log: "Os Espectros avançam pela névoa verde — combate real iniciado!"
          },
          {
            label: "🏃 Romper o cerco em velocidade máxima (Teste Atletismo)",
            statCheck: {
              stat: "atletismo", target: 56,
              onFail: {
                effects: { atletismo: 6, saude: -12 },
                globalNext: { id: "g_ruin", nextStep: 2 },
                log: "A Névoa alcançou seus calcanhares queimando sua vitalidade (-12 Saúde), mas você atravessou o primeiro cerco!"
              }
            },
            effects: { atletismo: 12, vontade: 8, unidades: 24, saude: -4 },
            temp: { justica: 1 },
            globalNext: { id: "g_ruin", nextStep: 2 },
            log: "Você cruzou a praça antes que a Névoa fechasse as saídas e recolheu provisões (+24 Uni)!"
          },
          {
            label: "🧿 Queimar 18 Unidades em talismãs de contenção para atravessar seguro",
            effects: { unidades: -18, saude: -4 },
            globalNext: { id: "g_ruin", nextStep: 2 },
            log: "Os talismãs repeliram a Névoa Negra enquanto você avançava (-18 Uni)."
          }
        ]
      };
    }
    if (s === 2) {
      return {
        id: "gruin_2",
        npcName: "🖤 Evento Global • A Ruína de Viego (2/3)",
        renderedText: "[EVENTO GLOBAL • SURVIVAL DA RUÍNA — ETAPA 2/3] A Névoa Negra invade sua mente com ecos do luto infinito de Viego por Isobel. Sobreviventes ao redor começam a cair de joelhos paralisados pelo desespero.",
        choices: [
          {
            label: "🧠 Sustentar a sanidade e guiar os sobreviventes (Teste Vontade)",
            statCheck: {
              stat: "vontade", target: 60,
              onFail: {
                effects: { vontade: 6, saude: -12 },
                globalNext: { id: "g_ruin", nextStep: 3 },
                log: "O luto primordial esmagou seu fôlego (-12 Saúde), mas você recusou ceder e alcançou a torre do transmissor!"
              }
            },
            effects: { vontade: 14, amizade: 10, experiencia: 6, unidades: 30, saude: -4 },
            temp: { justica: 2, compaixao: 2 },
            globalNext: { id: "g_ruin", nextStep: 3 },
            log: "Sua determinação afastou os sussurros do Fim; civis resgatados entregaram recursos da D.R.A.G.O.N. (+30 Uni)!"
          },
          {
            label: "✨ Erguer uma barreira arcana contra a corrupção (Teste Arcanismo)",
            statCheck: {
              stat: "arcanismo", target: 60,
              onFail: {
                effects: { arcanismo: 6, saude: -11 },
                globalNext: { id: "g_ruin", nextStep: 3 },
                log: "A barreira rachou sob o peso da Ruína (-11 Saúde), mas segurou tempo suficiente para avançar!"
              }
            },
            effects: { arcanismo: 14, experiencia: 10, vontade: 6, unidades: 28 },
            temp: { justica: 1 },
            globalNext: { id: "g_ruin", nextStep: 3 },
            log: "Seu selo arcano purificou um corredor inteiro e recuperou módulos intactos (+28 Uni)!"
          },
          {
            label: "🧿 Queimar 18 Unidades em selos de proteção da D.R.A.G.O.N.",
            effects: { unidades: -18, saude: -4 },
            globalNext: { id: "g_ruin", nextStep: 3 },
            log: "Os selos mantiveram sua mente blindada até a torre do transmissor (-18 Uni)."
          }
        ]
      };
    }
    return {
      id: "gruin_3",
      npcName: "🖤 Evento Global • A Ruína de Viego (Final 3/3)",
      renderedText: "[EVENTO GLOBAL • SURVIVAL DA RUÍNA — ETAPA 3/3] Você alcança o transmissor da D.R.A.G.O.N. no topo da torre — mas um Cavaleiro Arruinado de Viego emerge da névoa verde para destruir a antena antes que o sinal chegue ao Aliado!",
      choices: [
        {
          label: "⚔️ Enfrentar o Cavaleiro Arruinado de Viego (Combate Real de Chefe! +Relíquia A+, +35 D.R.A.G.O.N. & +1 Selo)",
          questCombat: {
            enemy: {
              name: "Cavaleiro Arruinado da Névoa", icon: "🖤",
              hp: 230, pg: 63, def: 13, xp: 150, uni: 42,
              skills: [
                { name: "Espada da Ruína Espectral", mult: 1.42, aoe: false, log: "Uma lâmina verde-esmeralda rasga a torre!" },
                { name: "Mortalha do Rei", mult: 1.35, aoe: true, log: "A Névoa sufoca toda a plataforma do transmissor!" }
              ],
              dropItem: {
                id: "it_gruin_beacon",
                name: "Selo de Contenção da D.R.A.G.O.N.",
                icon: "🦅",
                rarity: "A+",
                universe: "Global • Ruína",
                pg: 14, hp: 24, nx: 20, def: 8,
                desc: "Concedido pela D.R.A.G.O.N. aos heróis que defenderam o transmissor (+14 PG, +24 HP, +20 NX, +8 Def)."
              }
            },
            onWin: {
              globalNext: { id: "g_ruin", winAll: true, endingId: "g_ruin_ally" },
              questRewards: { grantSystemPoint: 1, dragonAdd: 35 },
              effects: { vontade: 14, experiencia: 12, unidades: 40 },
              temp: { justica: 3 },
              log: "O Cavaleiro Arruinado foi banido e o sinal chegou ao Aliado! A D.R.A.G.O.N. condecorou você (+1 Selo, +35 Patente + Selo A+)!"
            }
          },
          log: "O Cavaleiro Arruinado ergue sua montante verde — a batalha pela torre começou!"
        },
        {
          label: "📡 Calibrar o transmissor sob ataque e evacuar (Teste Experiência 64)",
          statCheck: {
            stat: "experiencia", target: 64,
            onFail: {
              effects: { experiencia: 8, saude: -16 },
              globalNext: { id: "g_ruin", winAll: true, endingId: "g_ruin_ally" },
              log: "O sinal saiu distorcido enquanto você escapava ferido da torre (-16 Saúde), mas a D.R.A.G.O.N. recebeu o alerta!"
            }
          },
          effects: { experiencia: 14, vontade: 10, unidades: 24 },
          questRewards: { dragonAdd: 20 },
          temp: { justica: 2 },
          globalNext: { id: "g_ruin", winAll: true, endingId: "g_ruin_ally" },
          log: "Frequência travada no último segundo! O sinal de emergência chegou limpo ao Aliado (+20 D.R.A.G.O.N.)!"
        }
      ]
    };
  }

  // g_shadows — Expedição à Terra das Sombras (3 Camadas com Combate Real + Extração!)
  if (s === 1) {
    return {
      id: "gshad_1",
      npcName: "🌑 Evento Global • Terra das Sombras (Camada 1/3)",
      renderedText: "[EVENTO GLOBAL • EXPEDIÇÃO À TERRA DAS SOMBRAS — CAMADA 1/3] Além das muralhas de Roma e Delfos, o solo envenenado da antiga guerra de Sunna brilha com relíquias intocadas — mas predadores corrompidos patrulham a fronteira.",
      choices: [
        {
          label: "⚔️ Caçar os Predadores das Sombras e tomar a 1ª relíquia (Combate Real!)",
          questCombat: {
            enemy: {
              name: "Matilha Corrompida das Sombras", icon: "🌑",
              hp: 165, pg: 53, def: 9, xp: 95, uni: 30,
              skills: [{ name: "Mordida Venenosa de Sunna", mult: 1.35, aoe: false, log: "Feras sombrias atacam em enxame no solo tóxico!" }]
            },
            onWin: {
              globalNext: { id: "g_shadows", nextStep: 2 },
              effects: { arcanismo: 10, atletismo: 10, unidades: 28 },
              temp: { ambicao: 2 },
              log: "Você limpou a Camada 1 em combate real e recolheu relíquias da era de Sunna (+28 Uni)!"
            }
          },
          log: "Olhos rubros se abrem na fumaça negra — combate na Camada 1!"
        },
        {
          label: "🕵️ Infiltrar a Camada 1 evitando confrontos (Teste Experiência, -10 Saúde do veneno)",
          statCheck: {
            stat: "experiencia", target: 58,
            onFail: {
              effects: { arcanismo: 6, unidades: 16, saude: -18 },
              globalNext: { id: "g_shadows", nextStep: 2 },
              log: "O veneno do solo atingiu seus pulmões (-18 Saúde), mas você avançou com parte do saque."
            }
          },
          effects: { arcanismo: 10, experiencia: 10, unidades: 24, saude: -10 },
          globalNext: { id: "g_shadows", nextStep: 2 },
          log: "Você deslizou pelas ruínas silenciosas e saqueou a Camada 1 (+24 Uni, -10 Saúde)."
        },
        {
          label: "🏃 Recuar imediatamente para a fronteira segura",
          effects: { experiencia: 6 },
          globalEnd: "g_shadows",
          log: "Você decidiu não arriscar a vida nas Terras das Sombras."
        }
      ]
    };
  }
  if (s === 2) {
    return {
      id: "gshad_2",
      npcName: "🌑 Evento Global • Terra das Sombras (Camada 2/3)",
      renderedText: "[EVENTO GLOBAL • EXPEDIÇÃO À TERRA DAS SOMBRAS — CAMADA 2/3] Os restos de dragões que marcharam sob o estandarte de Sunna cobrem o vale. Um Wyvern Menor Corrompido pousa sobre um baú de relíquias!",
      choices: [
        {
          label: "⚔️ Abater o Wyvern Corrompido de Sunna (Combate Real!)",
          questCombat: {
            enemy: {
              name: "Wyvern Corrompido de Sunna", icon: "🐉",
              hp: 205, pg: 60, def: 12, xp: 130, uni: 38,
              skills: [
                { name: "Chama Negra Residual", mult: 1.40, aoe: true, log: "Fogo amaldiçoado queima até o ar do vale!" }
              ]
            },
            onWin: {
              globalNext: { id: "g_shadows", nextStep: 3 },
              effects: { arcanismo: 12, atletismo: 12, unidades: 36 },
              temp: { ambicao: 2 },
              log: "O Wyvern caiu! Você abriu o baú imperial e avistou o Abismo da Camada 3 (+36 Uni)!"
            }
          },
          log: "O Wyvern Corrompido abre as asas despedaçadas — combate na Camada 2!"
        },
        {
          label: "🏃 Extrair agora com o lucro da Camada 1 (+12 Uni, seguro)",
          effects: { unidades: 12, experiencia: 6 },
          globalEnd: "g_shadows",
          log: "Você saiu das Terras das Sombras vivo e com os bolsos cheios (+12 Uni)."
        }
      ]
    };
  }
  return {
    id: "gshad_3",
    npcName: "🌑 Evento Global • Terra das Sombras (Camada 3/3)",
    renderedText: "[EVENTO GLOBAL • EXPEDIÇÃO À TERRA DAS SOMBRAS — CAMADA 3/3] No coração envenenado das Terras Negras pulsa um fragmento da coroa de guerra da Imperatriz Sunna, guardado por um Colosso Abissal!",
    choices: [
      {
        label: "⚔️ Desafiar o Guardião Abissal de Sunna (Combate Real de Chefe! +Relíquia de Sunna Rank S + 55 Uni)",
        questCombat: {
          enemy: {
            name: "Guardião Abissal de Sunna", icon: "👑",
            hp: 245, pg: 66, def: 14, xp: 165, uni: 55,
            skills: [
              { name: "Decreto da Imperatriz", mult: 1.44, aoe: true, log: "Gravidade esmagadora comprime todo o abismo!" },
              { name: "Lança de Cinzas", mult: 1.38, aoe: false, log: "Uma estaca incandescente atravessa o veneno!" }
            ],
            dropItem: {
              id: "it_gshadows_sunna",
              name: "Brasa Imperial de Sunna",
              icon: "🔥",
              rarity: "S",
              universe: "Global • Terra das Sombras",
              pg: 18, hp: 26, nx: 22, def: 8,
              desc: "Relíquia arrancada da Camada 3 das Terras das Sombras (+18 PG, +26 HP, +22 NX, +8 Def)."
            }
          },
          onWin: {
            globalNext: { id: "g_shadows", winAll: true, endingId: "g_shadow_walker" },
            effects: { arcanismo: 16, atletismo: 14, unidades: 55 },
            temp: { ambicao: 3, obsessao: 2 },
            log: "LENDÁRIO! Você derrotou o Guardião Abissal na Camada 3 e saiu das Terras das Sombras com a Brasa Imperial de Sunna (Rank S)!"
          }
        },
        log: "O Guardião Abissal se ergue das cinzas — batalha final nas Terras das Sombras!"
      },
      {
        label: "🔮 Furtar o núcleo sob manto arcano (Teste Arcanismo 68 — falha força Combate!)",
        statCheck: {
          stat: "arcanismo", target: 68,
          onFail: {
            questCombat: {
              enemy: {
                name: "Guardião Abissal de Sunna", icon: "👑",
                hp: 245, pg: 66, def: 14, xp: 165, uni: 55,
                skills: [{ name: "Decreto da Imperatriz", mult: 1.44, aoe: true, log: "O Guardião percebeu sua magia e atacou!" }]
              },
              onWin: {
                globalNext: { id: "g_shadows", winAll: true, endingId: "g_shadow_walker" },
                effects: { arcanismo: 12, unidades: 40 },
                log: "O furto falhou, mas você venceu o Guardião e sobreviveu à Camada 3!"
              }
            },
            log: "O selo de Sunna disparou — o Guardião Abissal partiu para cima de você!"
          }
        },
        effects: { arcanismo: 14, experiencia: 12, unidades: 48, saude: -12 },
        globalNext: { id: "g_shadows", winAll: true, endingId: "g_shadow_walker" },
        log: "Você extraiu o núcleo arcano das sombras sem acordar o Guardião (+48 Uni, -12 Saúde)!"
      },
      {
        label: "🏃 Extrair agora mantendo todo o tesouro das Camadas 1 e 2 (+16 Uni)",
        effects: { unidades: 16, experiencia: 8 },
        globalEnd: "g_shadows",
        log: "Você recuou antes do abismo final carregando um saque respeitável (+16 Uni)."
      }
    ]
  };
};

// Substitui buildGlobalStepEvent na API pública
window.MVLife.Quests.buildGlobalStepEvent = window.MVLife.Quests.buildPolishedGlobalStepEvent;
window.MVLife.Quests.ENDING_TO_ACH = window.MVLife.Quests.ENDING_TO_ACH || {};
Object.assign(window.MVLife.Quests.ENDING_TO_ACH, {
  g_baki_champ:    "ach_gbaki_champ",
  g_ruin_ally:     "ach_gruin_ally",
  g_shadow_walker: "ach_gshadows_walker"
});


/* MVLIFE_V3_QUESTS_EXTENSION */
(() => {
  const Q = window.MVLife && window.MVLife.Quests;
  if (!Q) return;

  const _origGetNext = Q.getNextWebQuestEvent;
  const CUSTOM_WEB_QUESTS = {};

  const QUEST_LIMITS = {
    maxWebQuestsPerRun: 2,
    minStartCycle: 7,
    maxNewStartCycle: 16,
    maxActiveFinishCycle: 19,
    minStageCooldown: 2,
    maxStatGainPerStage: 16,
    maxUnitsPerStage: 55
  };

  function validateQuestDef(def) {
    if (!def || typeof def !== "object" || !def.id) {
      return { ok: false, error: "Quest precisa de um id válido." };
    }
    if (!Array.isArray(def.stages) || def.stages.length === 0) {
      return { ok: false, error: `Quest "${def.id}" precisa de ao menos 1 etapa em stages[].` };
    }
    for (let i = 0; i < def.stages.length; i++) {
      const st = def.stages[i];
      if (!st || !Array.isArray(st.choices) || st.choices.length === 0) {
        return { ok: false, error: `Quest "${def.id}" etapa ${i + 1} sem choices[].` };
      }
    }
    return { ok: true };
  }

  function registerWebQuest(def) {
    const check = validateQuestDef(def);
    if (!check.ok) {
      console.warn("[Quests 3.0]", check.error);
      return check;
    }
    CUSTOM_WEB_QUESTS[def.id] = {
      id: def.id,
      title: def.title || def.id,
      preferredLocations: Array.isArray(def.preferredLocations) ? def.preferredLocations : [],
      minCycle: Number(def.minCycle || QUEST_LIMITS.minStartCycle),
      maxCycle: Number(def.maxCycle || QUEST_LIMITS.maxNewStartCycle),
      weight: Math.max(1, Number(def.weight || 10)),
      when: typeof def.when === "function" ? def.when : null,
      stages: def.stages
    };
    return { ok: true, id: def.id };
  }

  function sanitizeQuestEvent(ev, qId, stage) {
    if (!ev || typeof ev !== "object") return ev;
    const clone = JSON.parse(JSON.stringify(ev));
    clone._questId = qId;
    clone._questStage = stage;
    clone._stageKey = `${qId}:s${stage}`;
    if (Array.isArray(clone.choices)) {
      clone.choices.forEach((ch) => {
        if (ch && ch.effects && typeof ch.effects === "object") {
          Object.keys(ch.effects).forEach((k) => {
            const v = Number(ch.effects[k]);
            if (!Number.isFinite(v)) return;
            if (k === "unidades") {
              ch.effects[k] = Math.min(QUEST_LIMITS.maxUnitsPerStage, Math.max(-60, v));
            } else if (k !== "saude") {
              ch.effects[k] = Math.min(QUEST_LIMITS.maxStatGainPerStage, Math.max(-20, v));
            }
          });
        }
      });
    }
    return clone;
  }

  function getWebQuestPool(state) {
    const builtIns = [
      { id: "q1_viego", preferredLocations: ["fissuras", "eltoriel"], weight: 10 },
      { id: "q2_dragon", preferredLocations: ["grecia"], weight: 10 },
      { id: "q3_fenrir", preferredLocations: ["grecia", "inglaterra"], weight: 10 },
      { id: "q4_maestro", preferredLocations: ["continente_negro", "italia"], weight: 10 },
      { id: "q5_infernalis", preferredLocations: ["cidade_progresso"], weight: 10 },
      { id: "q6_kidnapped", preferredLocations: ["kurushimu", "fissuras"], weight: 10 },
      { id: "q7_luta_digna", preferredLocations: ["continente_negro", "kurushimu"], weight: 10 }
    ];
    const packA = Object.keys(window.MVLife?._PACK_A?.deepQuests || {})
      .filter((id) => !builtIns.some((b) => b.id === id))
      .map((id) => ({ id, preferredLocations: [], weight: 10 }));
    const custom = Object.values(CUSTOM_WEB_QUESTS);

    const byId = new Map();
    [...builtIns, ...packA, ...custom].forEach((entry) => byId.set(entry.id, entry));
    return Array.from(byId.values()).filter((entry) => {
      if (entry.when && state) {
        try { if (!entry.when(state)) return false; } catch (_) { return false; }
      }
      return true;
    });
  }

  function canTriggerWebQuest(state) {
    if (!state) return false;
    const qs = Q.ensureQuestState(state);
    const cycle = Number(state.cycle || 0);
    if (cycle < QUEST_LIMITS.minStartCycle) return false;

    // Cooldown anti-spam entre etapas (mínimo 2 ciclos)
    const lastC = Number(qs._lastWebQuestCycle || 0);
    if (lastC > 0 && (cycle - lastC) < QUEST_LIMITS.minStageCooldown) return false;

    if (qs.activeId) {
      // Se passou do ciclo máximo permitido para fechar quest ativa, encerra limpo sem esticar a run
      if (cycle > QUEST_LIMITS.maxActiveFinishCycle) {
        qs.completed = qs.completed || {};
        qs.completed[qs.activeId] = { route: "aborted", aborted: true, label: "Expirada antes do Lobby", endingId: null };
        qs.activeId = null;
        qs.stage = 0;
        return false;
      }
      return true;
    }

    // Nova quest: respeita teto por run (máx 2) e janela de abertura (até ciclo 16)
    const totalAttempted = Object.keys(qs.completed || {}).length;
    if (totalAttempted >= QUEST_LIMITS.maxWebQuestsPerRun) return false;
    if (cycle > QUEST_LIMITS.maxNewStartCycle) return false;
    return true;
  }

  function pickWeightedQuest(state, candidates) {
    const loc = state?.locationId || "";
    const weighted = candidates.map((c) => {
      let w = Number(c.weight || 10);
      if (Array.isArray(c.preferredLocations) && c.preferredLocations.includes(loc)) w *= 2.4;
      return { item: c, w };
    });
    const total = weighted.reduce((acc, x) => acc + x.w, 0);
    let roll = Math.random() * total;
    for (const x of weighted) {
      roll -= x.w;
      if (roll <= 0) return x.item;
    }
    return weighted[weighted.length - 1]?.item || null;
  }

  function buildCustomOrOriginal(state, qId, stage) {
    const customDef = CUSTOM_WEB_QUESTS[qId];
    let rawEv = null;
    if (customDef) {
      const idx = Math.max(0, Math.floor(Number(stage || 1)) - 1);
      rawEv = customDef.stages[idx] ? JSON.parse(JSON.stringify(customDef.stages[idx])) : null;
      if (rawEv && window.MVLife?.Nemesis?.enrichWebQuestEvent) {
        rawEv = window.MVLife.Nemesis.enrichWebQuestEvent(state, rawEv, qId, stage);
      }
    } else if (typeof _origGetNext === "function") {
      rawEv = _origGetNext(state);
    }
    return sanitizeQuestEvent(rawEv, qId, stage);
  }

  function getNextWebQuestEventV3(state) {
    const qs = Q.ensureQuestState(state);
    qs.paidStages = qs.paidStages || {};

    if (!canTriggerWebQuest(state)) return null;

    if (qs.activeId) {
      const stKey = `${qs.activeId}:s${qs.stage || 1}`;
      if (qs.paidStages[stKey]) {
        // Trava anti-farm: etapa já foi paga nesta run, não dispara novamente
        qs.activeId = null;
        qs.stage = 0;
        return null;
      }
      qs.paidStages[stKey] = Number(state.cycle || 1);
      return buildCustomOrOriginal(state, qs.activeId, qs.stage || 1);
    }

    const cycle = Number(state.cycle || 0);
    const pool = getWebQuestPool(state).filter((q) => {
      if (qs.completed && qs.completed[q.id]) return false;
      if (q.minCycle && cycle < q.minCycle) return false;
      if (q.maxCycle && cycle > q.maxCycle) return false;
      return true;
    });
    if (!pool.length) return null;

    const chosen = pickWeightedQuest(state, pool);
    if (!chosen) return null;

    qs.activeId = chosen.id;
    qs.stage = 1;
    qs.paidStages[`${chosen.id}:s1`] = cycle;
    return buildCustomOrOriginal(state, chosen.id, 1);
  }

  Object.assign(Q, {
    QUEST_LIMITS,
    CUSTOM_WEB_QUESTS,
    validateQuestDef,
    registerWebQuest,
    sanitizeQuestEvent,
    getWebQuestPool,
    canTriggerWebQuest,
    getNextWebQuestEvent: getNextWebQuestEventV3
  });
})();
