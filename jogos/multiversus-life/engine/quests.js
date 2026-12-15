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
      return buildWebQuestStage(state, qs.activeId, qs.stage);
    }
    // Escolhe uma quest nova compatível com o continente ou aleatória entre as não feitas
    const loc = state.locationId || "";
    const prefMap = {
      fissuras: "q1_viego",
      eltoriel: "q1_viego",
      grecia: Math.random() < 0.5 ? "q2_dragon" : "q3_fenrir",
      continente_negro: "q4_maestro",
      cidade_progresso: "q5_infernalis"
    };
    const allIds = ["q1_viego", "q2_dragon", "q3_fenrir", "q4_maestro", "q5_infernalis", "q6_kidnapped"].filter((id) => !qs.completed[id]);
    if (!allIds.length) return null;
    const chosen = (prefMap[loc] && allIds.includes(prefMap[loc]) && Math.random() < 0.7) ? prefMap[loc] : pick(allIds);
    qs.activeId = chosen;
    qs.stage = 1;
    return buildWebQuestStage(state, chosen, 1);
  }

  function buildWebQuestStage(state, qId, stage) {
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
    notes.push(`⚡ +${rw.grantSystemPoint} System Point`);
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
