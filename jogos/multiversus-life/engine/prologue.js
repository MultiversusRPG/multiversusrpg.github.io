window.MVLife = window.MVLife || {};

window.MVLife.Prologue = (() => {
  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

  function ensureProfile(state) {
    state.prologue = state.prologue || { universe: null, style: null, done: false };
    state.prologue.profile = state.prologue.profile || {
      resetStance: null,
      portalStyle: null,
      cpjaurStance: null,
      hiveOutcome: null,
      dimXArrival: null,
      spawnId: state.locationId || null,
      localGoal: null,
      rewards: []
    };
    return state.prologue.profile;
  }

  function getProfile(state) {
    return ensureProfile(state);
  }

  // Ponderação silenciosa (NUNCA expõe o potencial antes da descoberta!)
  function getSilentTierWeights(state) {
    const pot = String(state?.potential || "B").toUpperCase();
    if (pot === "S" || pot === "SS") return ["A", "B", "S", "C"];
    if (pot === "A") return ["B", "A", "C"];
    return ["C", "B", "A"];
  }

  function pickFromArsenal(state, kind, preferredTags = []) {
    const af = window.MVLife?._ARSENAL_FINAL || window.MVLife?._PACK_D || {};
    const list = Array.isArray(af[kind]) ? af[kind] : [];
    if (!list.length) return null;

    const ownedIds = new Set([
      ...(state.acquiredItems || []).map((x) => x.id),
      ...(state.acquiredPassives || []).map((x) => x.id),
      ...(state.acquiredActives || []).map((x) => x.id),
      ...(state.abilities || []).map((x) => x.id)
    ]);

    const avail = list.filter((x) => x && x.id && !ownedIds.has(x.id) && String(x.rarity || x.rank || "").toUpperCase() !== "MV");
    if (!avail.length) return null;

    const tiers = getSilentTierWeights(state);
    const tagged = preferredTags.length
      ? avail.filter((x) => (x.tags || []).some((t) => preferredTags.includes(String(t).toLowerCase())))
      : [];
    const basePool = tagged.length ? tagged : avail;

    for (const r of tiers) {
      const byTier = basePool.filter((x) => String(x.rarity || x.rank || "B").toUpperCase() === r);
      if (byTier.length) return { ...pick(byTier) };
    }
    return { ...pick(basePool) };
  }

  function grantRandomReward(state, kind, preferredTags = []) {
    const obj = pickFromArsenal(state, kind, preferredTags);
    if (!obj) return null;
    const prof = ensureProfile(state);
    if (kind === "items") {
      state.acquiredItems = state.acquiredItems || [];
      state.acquiredItems.push(obj);
    } else if (kind === "passives") {
      state.acquiredPassives = state.acquiredPassives || [];
      state.acquiredPassives.push(obj);
    } else if (kind === "actives") {
      state.acquiredActives = state.acquiredActives || [];
      state.acquiredActives.push(obj);
    } else if (kind === "freeActions") {
      state.techniques = state.techniques || [];
      state.techniques.push({ ...obj, mastery: 1 });
    }
    prof.rewards.push({ kind, id: obj.id, name: obj.name });
    return obj;
  }

  const SPAWN_SCENES = {
    fissuras: {
      title: "As Fissuras — Fronteira Instável",
      intro: "Você desperta entre fendas de energia crua nas <b>Fissuras</b>, onde o ar estala com ecos de outros mundos e patrulhas da CPJAUR evitam entrar sozinhas.",
      goals: [
        { label: "🧭 Mapear as Fissuras e caçar anomalias antigas (+Arcanismo/Experiência)", flag: "pro_goal_fissuras_anomalias", effects: { arcanismo: 8, experiencia: 6 }, temp: { obsessao: 2 }, log: "Seu objetivo nas Fissuras: dominar os segredos das fendas dimensionais." },
        { label: "🤝 Aproximar-se dos sobreviventes e contrabandistas da fronteira (+Amizade/Unidades)", flag: "pro_goal_fissuras_sobreviventes", effects: { amizade: 8, unidades: 18 }, temp: { compaixao: 2 }, log: "Seu objetivo nas Fissuras: construir aliados onde ninguém confia em ninguém." },
        { label: "⚔️ Usar o caos das Fissuras para treinar até se tornar intocável (+Atletismo/Vontade)", flag: "pro_goal_fissuras_forca", effects: { atletismo: 8, vontade: 6 }, temp: { ambicao: 2 }, log: "Seu objetivo nas Fissuras: transformar o perigo constante em força bruta." }
      ]
    },
    cidade_progresso: {
      title: "Cidade do Progresso — Neon & Vigilância",
      intro: "As torres de vidro da <b>Cidade do Progresso</b> brilham acima de você. Drones de vigilância cruzam o céu enquanto o submundo movimenta tecnologia proibida.",
      goals: [
        { label: "🕶️ Infiltrar-se nas redes de informação e descobrir quem manda aqui (+Experiência/Arcanismo)", flag: "pro_goal_progresso_intel", effects: { experiencia: 9, arcanismo: 5 }, temp: { ambicao: 2 }, log: "Seu objetivo na Cidade do Progresso: ler o tabuleiro oculto da metrópole." },
        { label: "💰 Subir rápido no mercado paralelo e acumular recursos (+Unidades/Amizade)", flag: "pro_goal_progresso_fortuna", effects: { unidades: 24, amizade: 5 }, temp: { ambicao: 2 }, log: "Seu objetivo na Cidade do Progresso: comprar liberdade e influência." },
        { label: "🛡️ Proteger os distritos baixos da opressão corporativa (+Vontade/Atletismo)", flag: "pro_goal_progresso_justica", effects: { vontade: 8, atletismo: 6 }, temp: { justica: 2 }, log: "Seu objetivo na Cidade do Progresso: ser o escudo de quem a cidade descartou." }
      ]
    },
    continente_negro: {
      title: "Continente Negro — Território Selvagem",
      intro: "A selva densa e o chão marcado por garras do <b>Continente Negro</b> recebem você sem piedade. Aqui, só quem impõe respeito sobrevive ao primeiro ano.",
      goals: [
        { label: "🩸 Provar seu valor nos desafios selvagens e clãs locais (+Atletismo/Vontade)", flag: "pro_goal_negro_luta", effects: { atletismo: 9, vontade: 6 }, temp: { obsessao: 2 }, log: "Seu objetivo no Continente Negro: conquistar respeito na base da luta franca." },
        { label: "🌿 Aprender a ler a fauna e os segredos ancestrais da terra (+Experiência/Arcanismo)", flag: "pro_goal_negro_sobrevivencia", effects: { experiencia: 8, arcanismo: 6 }, temp: { justica: 1, compaixao: 1 }, log: "Seu objetivo no Continente Negro: dominar a selva pela inteligência." }
      ]
    },
    grecia: {
      title: "Grécia — Ecos de Heróis & Conflito",
      intro: "Entre ruínas antigas e ventos marítimos da <b>Grécia</b>, murmúrios da resistência D.R.A.G.O.N. se misturam a lendas de guerreiros esquecidos.",
      goals: [
        { label: "🦅 Buscar sinais da resistência e descobrir a verdade sobre a CPJAUR (+Vontade/Experiência)", flag: "pro_goal_grecia_resistencia", effects: { vontade: 8, experiencia: 6 }, temp: { justica: 2 }, log: "Seu objetivo na Grécia: encontrar quem ainda ousa enfrentar a CPJAUR." },
        { label: "🏛️ Explorar os templos antigos em busca de técnicas perdidas (+Arcanismo/Atletismo)", flag: "pro_goal_grecia_legado", effects: { arcanismo: 8, atletismo: 6 }, temp: { obsessao: 2 }, log: "Seu objetivo na Grécia: despertar o poder adormecido nas ruínas." }
      ]
    },
    eltoriel: {
      title: "Eltoriel — Brumas Arcanas",
      intro: "As brumas de <b>Eltoriel</b> envolvem seus passos. A energia espiritual aqui é densa o bastante para despertar memórias de outras eras.",
      goals: [
        { label: "✨ Aprofundar seu domínio arcano junto aos círculos de Eltoriel (+Arcanismo/Vontade)", flag: "pro_goal_eltoriel_arcano", effects: { arcanismo: 9, vontade: 6 }, temp: { obsessao: 2 }, log: "Seu objetivo em Eltoriel: dominar as correntes arcanas do território." },
        { label: "🤝 Criar laços com os guardiões locais e defender as fronteiras (+Amizade/Experiência)", flag: "pro_goal_eltoriel_guardiao", effects: { amizade: 8, experiencia: 6 }, temp: { compaixao: 2 }, log: "Seu objetivo em Eltoriel: tornar-se um nome respeitado entre os guardiões." }
      ]
    },
    italia: {
      title: "Itália — Famílias & Sombras",
      intro: "Nas vielas históricas da <b>Itália</b>, acordos são selados à meia-luz e cada favor tem preço. Um recém-chegado chama atenção rápido.",
      goals: [
        { label: "🎭 Navegar pelas famílias influentes e construir rede própria (+Amizade/Unidades)", flag: "pro_goal_italia_rede", effects: { amizade: 8, unidades: 20 }, temp: { ambicao: 2 }, log: "Seu objetivo na Itália: conquistar espaço entre os nomes que movem as sombras." },
        { label: "⚔️ Manter-se independente e impor respeito sem dever favores (+Vontade/Atletismo)", flag: "pro_goal_italia_independente", effects: { vontade: 8, atletismo: 6 }, temp: { justica: 2 }, log: "Seu objetivo na Itália: sobreviver sob suas próprias regras." }
      ]
    },
    kurushimu: {
      title: "Kurushimu — Disciplina & Lâmina",
      intro: "Sob o céu cinzento de <b>Kurushimu</b>, o silêncio pesa como aço. Dojôs ocultos e facções antigas testam qualquer forasteiro.",
      goals: [
        { label: "🥋 Buscar disciplina extrema e aperfeiçoar sua técnica (+Atletismo/Experiência)", flag: "pro_goal_kurushimu_disciplina", effects: { atletismo: 8, experiencia: 7 }, temp: { obsessao: 2 }, log: "Seu objetivo em Kurushimu: forjar corpo e mente como uma lâmina." },
        { label: "🔥 Desafiar a ordem rígida e abrir caminho próprio (+Vontade/Arcanismo)", flag: "pro_goal_kurushimu_rebelde", effects: { vontade: 8, arcanismo: 6 }, temp: { ambicao: 2 }, log: "Seu objetivo em Kurushimu: não se curvar a nenhuma tradição imposta." }
      ]
    },
    inglaterra: {
      title: "Inglaterra — Névoa & Mistério",
      intro: "A névoa fria da <b>Inglaterra</b> esconde sociedades antigas, caçadores discretos e rastros silenciosos de operações da CPJAUR.",
      goals: [
        { label: "🔎 Investigar os segredos ocultos sob a névoa (+Experiência/Arcanismo)", flag: "pro_goal_inglaterra_misterio", effects: { experiencia: 9, arcanismo: 6 }, temp: { justica: 2 }, log: "Seu objetivo na Inglaterra: desvendar o que se esconde atrás da névoa." },
        { label: "🤝 Conquistar abrigo e aliados confiáveis na região (+Amizade/Vontade)", flag: "pro_goal_inglaterra_aliados", effects: { amizade: 8, vontade: 6 }, temp: { compaixao: 2 }, log: "Seu objetivo na Inglaterra: construir uma base segura antes da tempestade." }
      ]
    }
  };

  function buildEvent(state, rules, expansionData) {
    const c = Number(state.cycle || 1);
    const prof = ensureProfile(state);
    const locObj = (rules?.locations || []).find((l) => l.id === state.locationId) || { id: state.locationId || "dimensao_x", name: "Dimensão X" };
    const locName = locObj.name;

    // 1/6 — O RESET
    if (c === 1) {
      return {
        id: "pro_1_reset",
        isPrologue: true,
        prologueStep: 1,
        prologueTotal: 6,
        prologueTheme: "reset",
        prologueBanner: "PRÓLOGO • 1/6 — O RESET NO MULTIVERSO",
        npcName: "Ecos do Colapso",
        renderedText: `Tudo o que você conhecia se desfez em luz branca e estilhaços de realidade. No instante exato do <b>Reset</b>, enquanto seu antigo mundo desaparece atrás de você, qual instinto definiu quem você realmente era?`,
        choices: [
          {
            label: "🔥 Recusar o fim e lutar contra o colapso até o último segundo (+Atletismo/Vontade • Chance de Passiva)",
            effects: { atletismo: 7, vontade: 7 },
            temp: { obsessao: 2 },
            setFlags: ["pro_reset_desafiador"],
            prologueAction: { field: "resetStance", value: "desafiador", rewardKind: "passives", rewardChance: 0.55, tags: ["combate", "fisico", "vontade"] },
            log: "Mesmo diante do Reset, você não abaixou a cabeça."
          },
          {
            label: "🧠 Observar as rachaduras do espaço e memorizar o padrão do colapso (+Experiência/Arcanismo • Chance de Passiva)",
            effects: { experiencia: 7, arcanismo: 7 },
            temp: { ambicao: 1, justica: 1 },
            setFlags: ["pro_reset_estrategista"],
            prologueAction: { field: "resetStance", value: "estrategista", rewardKind: "passives", rewardChance: 0.55, tags: ["arcano", "tatica", "controle"] },
            log: "Você transformou o pânico do Reset em leitura fria da realidade."
          },
          {
            label: "🤝 Tentar salvar alguém próximo antes da onda de apagamento (+Amizade/Vontade • Chance de Passiva)",
            effects: { amizade: 8, vontade: 6 },
            temp: { compaixao: 2, justica: 1 },
            setFlags: ["pro_reset_protetor"],
            prologueAction: { field: "resetStance", value: "protetor", rewardKind: "passives", rewardChance: 0.55, tags: ["suporte", "defesa", "aura"] },
            log: "Seu último gesto antes do Reset foi estender a mão — essa marca ficou em você."
          }
        ]
      };
    }

    // 2/6 — O PORTAL VERMELHO
    if (c === 2) {
      return {
        id: "pro_2_portal",
        isPrologue: true,
        prologueStep: 2,
        prologueTotal: 6,
        prologueTheme: "portal",
        prologueBanner: "PRÓLOGO • 2/6 — O PORTAL VERMELHO",
        npcName: "Fenda do Universo Nexus",
        renderedText: `Arrastado à deriva pelo <b>Universo Nexus</b>, você sente algo colosal fechando o horizonte. A única saída é um <b>Portal Vermelho</b> pulsante e instável rasgando o vazio. Como você atravessa?`,
        choices: [
          {
            label: "⚡ Mergulhar de cabeça absorvendo o pulso carmesim (+Arcanismo/Vontade • Chance de Ativa)",
            effects: { arcanismo: 7, vontade: 5, saude: -4 },
            temp: { obsessao: 2 },
            setFlags: ["pro_portal_absorveu"],
            prologueAction: { field: "portalStyle", value: "absorveu", rewardKind: "actives", rewardChance: 0.60, tags: ["arcano", "explosao", "energia"] },
            log: "A energia vermelha queimou seus canais, mas despertou uma centelha rara."
          },
          {
            label: "💨 Cruzar no limite da velocidade desviando dos estilhaços (+Atletismo/Experiência • Chance de Ação Livre/Ativa)",
            effects: { atletismo: 7, experiencia: 6 },
            temp: { ambicao: 1 },
            setFlags: ["pro_portal_velocidade"],
            prologueAction: { field: "portalStyle", value: "velocidade", rewardKind: "freeActions", rewardChance: 0.50, fallbackKind: "actives", tags: ["agilidade", "combate"] },
            log: "Você cortou o Portal Vermelho por um triz antes que ele se fechasse."
          },
          {
            label: "🛡️ Proteger sua mente e atravessar sem perder suas memórias (+Vontade/Experiência)",
            effects: { vontade: 8, experiencia: 6 },
            temp: { justica: 1, compaixao: 1 },
            setFlags: ["pro_portal_lucido"],
            prologueAction: { field: "portalStyle", value: "lucido", rewardKind: "passives", rewardChance: 0.40 },
            log: "Você emergiu do outro lado com a mente intacta e os sentidos afiados."
          }
        ]
      };
    }

    // 3/6 — A NAVE DA CPJAUR
    if (c === 3) {
      return {
        id: "pro_3_nave_cpjaur",
        isPrologue: true,
        prologueStep: 3,
        prologueTotal: 6,
        prologueTheme: "cpjaur",
        prologueBanner: "PRÓLOGO • 3/6 — INTERCEPTAÇÃO DA CPJAUR",
        npcName: "Nave de Contenção da CPJAUR",
        renderedText: `Do outro lado do Portal Vermelho, feixes de contenção travam seu corpo: uma <b>nave da CPJAUR</b> interceptou sua assinatura dimensional. Soldados mascarados avaliam se você é um recurso útil ou uma ameaça.`,
        choices: [
          {
            label: "⚔️ Reagir contra a contenção e marcar a CPJAUR como inimiga (+Atletismo/Vontade • +Cartaz Inicial)",
            effects: { atletismo: 7, vontade: 7, saude: -5 },
            temp: { obsessao: 2, justica: 1 },
            endgameHook: { bountyAdd: 15000 },
            setFlags: ["pro_cpjaur_rebelde"],
            prologueAction: { field: "cpjaurStance", value: "rebelde" },
            log: "Você quebrou o protocolo de contenção — a CPJAUR registrou seu rosto como perigoso."
          },
          {
            label: "🕵️ Fingir submissão enquanto memoriza códigos e rotas da nave (+Experiência/Arcanismo)",
            effects: { experiencia: 8, arcanismo: 5 },
            temp: { ambicao: 2 },
            setFlags: ["pro_cpjaur_infiltrado"],
            prologueAction: { field: "cpjaurStance", value: "infiltrado" },
            log: "Você baixou a cabeça por fora, mas guardou segredos internos da nave da CPJAUR."
          },
          {
            label: "🤝 Negociar calma e cooperar com a triagem para ganhar tempo (+Amizade/Unidades)",
            effects: { amizade: 7, unidades: 14 },
            temp: { compaixao: 1, ambicao: 1 },
            setFlags: ["pro_cpjaur_cooperou", "cpjaur_simpatizante"],
            prologueAction: { field: "cpjaurStance", value: "cooperou" },
            log: "Os oficiais aliviaram suas algemas — sua postura fria chamou atenção na CPJAUR."
          }
        ]
      };
    }

    // 4/6 — O PLANETA COLMEIA
    if (c === 4) {
      return {
        id: "pro_4_colmeia",
        isPrologue: true,
        prologueStep: 4,
        prologueTotal: 6,
        prologueTheme: "colmeia",
        prologueBanner: "PRÓLOGO • 4/6 — O PLANETA COLMEIA",
        npcName: "Setor de Triagem • Colmeia",
        renderedText: `A nave despeja você em um <b>Planeta Colmeia</b> — um labirinto orgânico usado pela CPJAUR para filtrar recém-chegados. O zumbido do enxame ecoa pelos túneis enquanto cápsulas antigas jazem espalhadas no chão.`,
        choices: [
          {
            label: "🎒 Saquear uma cápsula perdida no meio do enxame (+Experiência • Garante Item da Pool)",
            effects: { experiencia: 6, saude: -6 },
            temp: { ambicao: 2 },
            setFlags: ["pro_hive_saqueador"],
            prologueAction: { field: "hiveOutcome", value: "saqueador", rewardKind: "items", rewardChance: 0.90 },
            log: "Você arrancou um equipamento valioso dos destroços antes que o enxame fechasse o túnel!"
          },
          {
            label: "🩸 Abrir caminho na força bruta contra as sentinelas da Colmeia (+Atletismo/Vontade • Chance de Item)",
            effects: { atletismo: 8, vontade: 6, saude: -5 },
            temp: { obsessao: 2 },
            setFlags: ["pro_hive_cacador"],
            prologueAction: { field: "hiveOutcome", value: "cacador", rewardKind: "items", rewardChance: 0.55 },
            log: "Você sobreviveu à Colmeia deixando um rastro de carapaças partidas."
          },
          {
            label: "🤝 Guiar outro prisioneiro perdido até a saída da Colmeia (+Amizade/Vontade)",
            effects: { amizade: 8, vontade: 6 },
            temp: { compaixao: 2, justica: 1 },
            setFlags: ["pro_hive_salvador"],
            prologueAction: { field: "hiveOutcome", value: "salvador", rewardKind: "items", rewardChance: 0.45 },
            log: "Você não deixou ninguém para trás no Planeta Colmeia — essa dívida ainda pode voltar."
          }
        ]
      };
    }

    // 5/6 — CHEGADA NA DIMENSÃO X
    if (c === 5) {
      const cpjaurNote = prof.cpjaurStance === "rebelde"
        ? "Os sensores da CPJAUR ainda rastreiam sua fuga."
        : prof.cpjaurStance === "cooperou"
          ? "Você recebeu salvo-conduto provisório de entrada, mas sob vigilância."
          : "Você escapou pelos pontos cegos da rota de transferência.";
      return {
        id: "pro_5_dimensao_x",
        isPrologue: true,
        prologueStep: 5,
        prologueTotal: 6,
        prologueTheme: "dimx",
        prologueBanner: "PRÓLOGO • 5/6 — CHEGADA NA DIMENSÃO X",
        npcName: "Horizonte da Dimensão X",
        renderedText: `Finalmente você deixa o Planeta Colmeia para trás e toca o solo da <b>Dimensão X</b>. ${cpjaurNote} Antes de seguir para <b>${locName}</b>, qual juramento silencioso você faz?`,
        choices: [
          {
            label: "👑 Nunca mais ser peão de ninguém — subir até o topo da Dimensão X (+Vontade/Arcanismo)",
            effects: { vontade: 8, arcanismo: 6 },
            temp: { ambicao: 3 },
            setFlags: ["pro_dimx_soberania"],
            prologueAction: { field: "dimXArrival", value: "soberania" },
            log: "Você pisou na Dimensão X com um único plano: dominar seu próprio destino."
          },
          {
            label: "⚖️ Descobrir a verdade por trás do Reset, da CPJAUR e do Lobby (+Experiência/Vontade)",
            effects: { experiencia: 8, vontade: 6 },
            temp: { justica: 3 },
            setFlags: ["pro_dimx_verdade"],
            prologueAction: { field: "dimXArrival", value: "verdade" },
            log: "Você decidiu que não descansará até entender quem puxa os fios da Dimensão X."
          },
          {
            label: "🌿 Construir uma vida real, vínculos e abrigo longe da guerra (+Amizade/Saúde)",
            effects: { amizade: 8, saude: 10 },
            temp: { compaixao: 3 },
            setFlags: ["pro_dimx_vida"],
            prologueAction: { field: "dimXArrival", value: "vida" },
            log: "Depois de tanto caos, você escolheu valorizar cada dia de paz conquistado."
          }
        ]
      };
    }

    // 6/6 — CHEGADA NO PONTO DE SPAWN & OBJETIVO LOCAL
    const spawn = SPAWN_SCENES[state.locationId] || {
      title: `${locName} — Novo Começo`,
      intro: `Você chega finalmente a <b>${locName}</b>. A sobrevivência do prólogo terminou — agora sua história na Dimensão X começa de verdade.`,
      goals: [
        { label: "⚔️ Focar em ficar mais forte para o que vier (+Atletismo/Vontade)", flag: "pro_goal_generic_forca", effects: { atletismo: 8, vontade: 6 }, temp: { obsessao: 2 }, log: "Você firmou seu foco em evoluir acima dos limites locais." },
        { label: "🧠 Estudar o território e construir contatos (+Experiência/Amizade)", flag: "pro_goal_generic_mente", effects: { experiencia: 8, amizade: 6 }, temp: { compaixao: 1, justica: 1 }, log: "Você escolheu conhecer o terreno e as pessoas antes de agir." }
      ]
    };

    return {
      id: `pro_6_spawn_${state.locationId || "default"}`,
      isPrologue: true,
      prologueStep: 6,
      prologueTotal: 6,
      prologueTheme: "spawn",
      prologueBanner: `PRÓLOGO • 6/6 — ${spawn.title.toUpperCase()}`,
      npcName: spawn.title,
      renderedText: `${spawn.intro}<br/><br/>Qual será seu <b>objetivo inicial</b> em <b>${locName}</b>?`,
      choices: spawn.goals.map((g) => ({
        label: g.label,
        effects: g.effects,
        temp: g.temp,
        setFlags: [g.flag, "prologue_v2_done"],
        prologueAction: { field: "localGoal", value: g.flag, finishPrologue: true },
        log: g.log
      }))
    };
  }

  function applyChoiceHook(state, choice) {
    if (!choice?.prologueAction) return null;
    const act = choice.prologueAction;
    const prof = ensureProfile(state);
    if (act.field) prof[act.field] = act.value;
    if (act.finishPrologue) {
      state.prologue.done = true;
      prof.spawnId = state.locationId || prof.spawnId;
    }

    let granted = null;
    if (act.rewardKind && Math.random() < (act.rewardChance ?? 0.5)) {
      granted = grantRandomReward(state, act.rewardKind, act.tags || []);
      if (!granted && act.fallbackKind) {
        granted = grantRandomReward(state, act.fallbackKind, act.tags || []);
      }
    }
    return granted;
  }

  return { ensureProfile, getProfile, buildEvent, applyChoiceHook, grantRandomReward };
})();
