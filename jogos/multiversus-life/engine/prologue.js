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
      backgroundTitle: null,
      tags: [],
      rewards: []
    };
    state.prologue.profile.tags = state.prologue.profile.tags || [];
    return state.prologue.profile;
  }

  function getProfile(state) {
    return ensureProfile(state);
  }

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


  function ensureStarterFreeActionTech(state) {
    if (!state) return null;
    state.techniques = Array.isArray(state.techniques) ? state.techniques : [];
    if (state.techniques.length > 0) return state.techniques[0];

    const defs = window.MVLife?.Run?.MEMORY_TECH_DEFS || [];
    const ori = String(state.originId || "humano").toLowerCase();
    const oriPref = {
      humano: ["investigacao", "contraleitura", "militar", "cirurgia"],
      mago: ["sifao", "alquimia", "egide"],
      monstro: ["lutador", "fluxo_zona", "cirurgia"],
      divindade: ["egide", "sifao", "militar"]
    };
    const prefIds = oriPref[ori] || ["militar", "lutador", "egide", "cirurgia"];
    const pool = defs.filter((d) => prefIds.includes(d.id));
    const chosen = pick(pool.length ? pool : defs);
    if (!chosen) return null;

    const inst = window.MVLife?.Run?.makeTechInstance
      ? window.MVLife.Run.makeTechInstance(chosen, state.cycle || 6)
      : { ...chosen, mastery: 1, prof: 0, profMax: 4, learnedCycle: state.cycle || 6 };
    state.techniques.push(inst);
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Prólogo • Ano ${state.cycle || 6}`,
      text: `📘 [Técnica Desperta] Sua sobrevivência no Prólogo consolidou a Ação Livre ${inst.name} (${inst.battleLabel}) — pronta para evoluir até a Maestria!`,
      chips: ["Ação Livre", inst.name]
    });
    return inst;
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

  // Opções exclusivas por Origem em cada uma das 6 etapas
  function getOriginChoice(step, originId, locName) {
    const ori = String(originId || "humano").toLowerCase();
    const map = {
      humano: {
        1: { label: "🛠️ [Origem: Humano] Improvisar uma âncora com o que tinha à mão para não se perder no Reset (+Exp/Von • Tag: Improvisador)", effects: { experiencia: 8, vontade: 6 }, temp: { ambicao: 1, justica: 1 }, setFlags: ["pro_ori_humano_reset", "bg_improvisador"], prologueAction: { field: "resetStance", value: "humano_improviso", addTags: ["BG_IMPROVISADOR"], rewardKind: "passives", rewardChance: 0.55 }, log: "Sua engenhosidade humana impediu que o Reset apagasse sua identidade." },
        2: { label: "🧭 [Origem: Humano] Adaptar a respiração ao vácuo do Portal Vermelho e roubar seu impulso (+Atl/Exp • Chance de Ação Livre)", effects: { atletismo: 7, experiencia: 7 }, temp: { obsessao: 1 }, setFlags: ["pro_ori_humano_portal", "bg_adaptavel"], prologueAction: { field: "portalStyle", value: "adaptavel", addTags: ["BG_ADAPTAVEL"], rewardKind: "freeActions", rewardChance: 0.55, fallbackKind: "actives" }, log: "Onde outros quebrariam, seu corpo humano se adaptou ao Portal Vermelho." },
        3: { label: "🎭 [Origem: Humano] Usar lábia e leitura social para enganar o oficial da CPJAUR (+Ami/Exp • Tag: Lábia)", effects: { amizade: 8, experiencia: 7 }, temp: { ambicao: 2 }, setFlags: ["pro_ori_humano_cpjaur", "pro_cpjaur_infiltrado", "bg_manipulador"], prologueAction: { field: "cpjaurStance", value: "infiltrado", addTags: ["BG_LABIA_CPJAUR"] }, log: "Você convenceu o oficial da CPJAUR de que era inofensivo enquanto decorava a nave." },
        4: { label: "🔧 [Origem: Humano] Montar uma armadilha improvisada com sucata de cápsula na Colmeia (+Exp/Uni • Garante Item)", effects: { experiencia: 8, unidades: 14 }, temp: { ambicao: 1 }, setFlags: ["pro_ori_humano_colmeia", "bg_engenheiro_colmeia"], prologueAction: { field: "hiveOutcome", value: "saqueador", addTags: ["BG_ARTESAO_COLMEIA"], rewardKind: "items", rewardChance: 0.95 }, log: "Sua sucata improvisada derrubou sentinelas e garantiu equipamento intacto." },
        5: { label: "🌍 [Origem: Humano] Transformar a Dimensão X em terra de oportunidades — sem deuses acima de você (+Von/Uni)", effects: { vontade: 8, unidades: 18 }, temp: { ambicao: 2 }, setFlags: ["pro_ori_humano_dimx", "bg_autodidata"], prologueAction: { field: "dimXArrival", value: "soberania", addTags: ["BG_DESAFIADOR_HUMANO"] }, log: "Você jurou provar que um humano comum pode superar qualquer entidade da Dimensão X." },
        6: { label: `🔥 [Origem: Humano] Criar raízes próprias em ${locName} e construir rede de contatos local (+Ami/Exp/Uni)`, effects: { amizade: 7, experiencia: 7, unidades: 16 }, temp: { compaixao: 1, ambicao: 1 }, setFlags: ["pro_goal_origem_humano", "prologue_v2_done"], prologueAction: { field: "localGoal", value: "pro_goal_origem_humano", addTags: ["BG_REDE_LOCAL"], finishPrologue: true }, log: `Você começou sua nova vida em ${locName} construindo alianças práticas.` }
      },
      monstro: {
        1: { label: "🐾 [Origem: Monstro] Rugir contra a onda de apagamento e preservar seu instinto primal (+Atl/Saúde • Chance de Passiva)", effects: { atletismo: 9, saude: 6 }, temp: { obsessao: 2 }, setFlags: ["pro_ori_monstro_reset", "bg_instinto_primal"], prologueAction: { field: "resetStance", value: "monstro_primal", addTags: ["BG_INSTINTO_PRIMAL"], rewardKind: "passives", rewardChance: 0.6 }, log: "Seu instinto monstruoso rasgou o silêncio do Reset." },
        2: { label: "🩸 [Origem: Monstro] Devorar parte da radiação do Portal Vermelho para mutar seu corpo (+Atl/Arc • Chance de Ativa)", effects: { atletismo: 7, arcanismo: 7, saude: -3 }, temp: { obsessao: 2 }, setFlags: ["pro_ori_monstro_portal", "bg_mutacao_carmesim"], prologueAction: { field: "portalStyle", value: "absorveu", addTags: ["BG_MUTACAO_CARMESIM"], rewardKind: "actives", rewardChance: 0.65 }, log: "O Portal Vermelho não o feriu — ele o fortaleceu." },
        3: { label: "⛓️ [Origem: Monstro] Arrebentar a cela de contenção e espalhar pânico no convés da CPJAUR (+Atl/Von • +Cartaz)", effects: { atletismo: 9, vontade: 6 }, temp: { obsessao: 2 }, endgameHook: { bountyAdd: 25000 }, setFlags: ["pro_ori_monstro_cpjaur", "pro_cpjaur_rebelde", "bg_fera_procurada"], prologueAction: { field: "cpjaurStance", value: "rebelde", addTags: ["BG_FERA_PROCURADA"] }, log: "A CPJAUR classificou você como Ameaça Biológica de Nível Alto!" },
        4: { label: "👑 [Origem: Monstro] Impor dominância territorial sobre os predadores do Planeta Colmeia (+Atl/Von • Chance de Item)", effects: { atletismo: 9, vontade: 7 }, temp: { ambicao: 2 }, setFlags: ["pro_ori_monstro_colmeia", "bg_alfa_colmeia"], prologueAction: { field: "hiveOutcome", value: "cacador", addTags: ["BG_ALFA_COLMEIA"], rewardKind: "items", rewardChance: 0.7 }, log: "O próprio enxame recuou diante da sua presença — você saiu da Colmeia como predador alfa." },
        5: { label: "🌑 [Origem: Monstro] Assumir que a Dimensão X é um novo território de caça (+Atl/Von)", effects: { atletismo: 8, vontade: 7 }, temp: { obsessao: 2 }, setFlags: ["pro_ori_monstro_dimx", "bg_predador_dimx"], prologueAction: { field: "dimXArrival", value: "soberania", addTags: ["BG_PREDADOR_DIMX"] }, log: "Você farejou o poder dos habitantes da Dimensão X e sorriu." },
        6: { label: `🦴 [Origem: Monstro] Marcar território nas bordas de ${locName} e caçar os mais fortes (+Atl/Von)`, effects: { atletismo: 9, vontade: 7 }, temp: { obsessao: 2 }, setFlags: ["pro_goal_origem_monstro", "prologue_v2_done"], prologueAction: { field: "localGoal", value: "pro_goal_origem_monstro", addTags: ["BG_TERRITORIO_FERA"], finishPrologue: true }, log: `Seu nome começou a circular como uma lenda selvagem em ${locName}.` }
      },
      divindade: {
        1: { label: "✨ [Origem: Divindade] Selar uma centelha do seu antigo domínio antes do Reset (+Arc/Von • Chance de Passiva)", effects: { arcanismo: 9, vontade: 7 }, temp: { ambicao: 2 }, setFlags: ["pro_ori_divindade_reset", "bg_centelha_divina"], prologueAction: { field: "resetStance", value: "divino_centelha", addTags: ["BG_CENTELHA_DIVINA"], rewardKind: "passives", rewardChance: 0.65 }, log: "Mesmo despido de seu trono, uma centelha divina atravessou o Reset com você." },
        2: { label: "🌌 [Origem: Divindade] Dobrar as bordas do Portal Vermelho com autoridade (+Arc/Exp • Chance de Ativa)", effects: { arcanismo: 9, experiencia: 6 }, temp: { ambicao: 2 }, setFlags: ["pro_ori_divindade_portal", "bg_soberano_fenda"], prologueAction: { field: "portalStyle", value: "absorveu", addTags: ["BG_SOBERANO_FENDA"], rewardKind: "actives", rewardChance: 0.65 }, log: "O Portal Vermelho curvou-se brevemente à sua presença." },
        3: { label: "👁️ [Origem: Divindade] Julgar a arrogância da CPJAUR em silêncio e gravar seus nomes (+Von/Arc)", effects: { vontade: 8, arcanismo: 7 }, temp: { justica: 2 }, setFlags: ["pro_ori_divindade_cpjaur", "pro_cpjaur_infiltrado", "bg_juiz_cpjaur"], prologueAction: { field: "cpjaurStance", value: "infiltrado", addTags: ["BG_JUIZ_CPJAUR"] }, log: "Você observou a CPJAUR como mortais brincando de deuses — e guardou o veredito para depois." },
        4: { label: "🕊️ [Origem: Divindade] Conceder bênção a um sobrevivente moribundo na Colmeia (+Ami/Arc • Chance de Item)", effects: { amizade: 8, arcanismo: 7 }, temp: { compaixao: 2, justica: 1 }, setFlags: ["pro_ori_divindade_colmeia", "bg_bencao_colmeia"], prologueAction: { field: "hiveOutcome", value: "salvador", addTags: ["BG_BENCAO_COLMEIA"], rewardKind: "items", rewardChance: 0.65 }, log: "Sua aura salvou uma alma perdida no Planeta Colmeia — seu primeiro devoto." },
        5: { label: "🏛️ [Origem: Divindade] Reivindicar um novo panteão oculto na Dimensão X (+Arc/Von)", effects: { arcanismo: 8, vontade: 8 }, temp: { ambicao: 2 }, setFlags: ["pro_ori_divindade_dimx", "bg_novo_panteao"], prologueAction: { field: "dimXArrival", value: "soberania", addTags: ["BG_NOVO_PANTEAO"] }, log: "A Dimensão X ainda não sabe, mas um antigo poder acabou de descer." },
        6: { label: `🌟 [Origem: Divindade] Observar ${locName} como patrono oculto e buscar seguidores (+Arc/Ami)`, effects: { arcanismo: 8, amizade: 8 }, temp: { compaixao: 1, ambicao: 1 }, setFlags: ["pro_goal_origem_divindade", "prologue_v2_done"], prologueAction: { field: "localGoal", value: "pro_goal_origem_divindade", addTags: ["BG_PATRONO_OCULTO"], finishPrologue: true }, log: `Você caminhou por ${locName} decidindo quem merecia sua graça.` }
      }
    };

    if (map[ori]?.[step]) return map[ori][step];

    // Fallback elegante para qualquer outra origem cadastrada (ex.: construto, elfo, demonio, alien, etc.)
    const oriLabel = ori.charAt(0).toUpperCase() + ori.slice(1);
    const genericByStep = {
      1: { label: `🧬 [Origem: ${oriLabel}] Canalizar a essência da sua linhagem para resistir ao Reset (+Arc/Von • Chance de Passiva)`, effects: { arcanismo: 7, vontade: 7 }, temp: { obsessao: 1, justica: 1 }, setFlags: [`pro_ori_${ori}_reset`, "bg_linhagem_desperta"], prologueAction: { field: "resetStance", value: `ori_${ori}`, addTags: [`BG_ORIGEM_${ori.toUpperCase()}`], rewardKind: "passives", rewardChance: 0.55 }, log: `Sua natureza de ${oriLabel} resistiu intacta ao Reset.` },
      2: { label: `🌀 [Origem: ${oriLabel}] Harmonizar sua energia com o Portal Vermelho (+Arc/Exp • Chance de Ativa)`, effects: { arcanismo: 7, experiencia: 7 }, temp: { ambicao: 1 }, setFlags: [`pro_ori_${ori}_portal`], prologueAction: { field: "portalStyle", value: "absorveu", addTags: ["BG_RESSONANCIA_PORTAL"], rewardKind: "actives", rewardChance: 0.6 }, log: `O Portal Vermelho ressoou com sua essência de ${oriLabel}.` },
      3: { label: `⚡ [Origem: ${oriLabel}] Usar sua natureza incomum para confundir os sensores da CPJAUR (+Exp/Arc)`, effects: { experiencia: 8, arcanismo: 6 }, temp: { ambicao: 1 }, setFlags: [`pro_ori_${ori}_cpjaur`, "pro_cpjaur_infiltrado"], prologueAction: { field: "cpjaurStance", value: "infiltrado", addTags: ["BG_ANOMALIA_SENSORES"] }, log: `Os sensores da CPJAUR falharam ao classificar um ${oriLabel}.` },
      4: { label: `💎 [Origem: ${oriLabel}] Rastrear ressonâncias ocultas nos túneis do Planeta Colmeia (+Exp/Von • Chance de Item)`, effects: { experiencia: 7, vontade: 7 }, temp: { obsessao: 1 }, setFlags: [`pro_ori_${ori}_colmeia`], prologueAction: { field: "hiveOutcome", value: "saqueador", addTags: ["BG_RASTREADOR_COLMEIA"], rewardKind: "items", rewardChance: 0.75 }, log: `Você encontrou um artefato oculto graças aos sentidos de ${oriLabel}.` },
      5: { label: `🌠 [Origem: ${oriLabel}] Buscar vestígios de semelhantes seus na Dimensão X (+Exp/Ami)`, effects: { experiencia: 7, amizade: 7 }, temp: { compaixao: 1, justica: 1 }, setFlags: [`pro_ori_${ori}_dimx`], prologueAction: { field: "dimXArrival", value: "verdade", addTags: ["BG_BUSCA_LINHAGEM"] }, log: `Você pisou na Dimensão X determinado a descobrir se outros como você sobreviveram.` },
      6: { label: `🧭 [Origem: ${oriLabel}] Adaptar os costumes de ${locName} ao seu próprio caminho (+Arc/Exp)`, effects: { arcanismo: 7, experiencia: 7 }, temp: { ambicao: 1 }, setFlags: [`pro_goal_origem_${ori}`, "prologue_v2_done"], prologueAction: { field: "localGoal", value: `pro_goal_origem_${ori}`, addTags: [`BG_CAMINHO_${ori.toUpperCase()}`], finishPrologue: true }, log: `Você iniciou sua trajetória em ${locName} fiel à sua natureza de ${oriLabel}.` }
    };
    return genericByStep[step] || null;
  }

  const SPAWN_SCENES = {
    fissuras: {
      title: "As Fissuras — Fronteira Instável",
      intro: "Você desperta entre fendas de energia crua nas <b>Fissuras</b>, onde o ar estala com ecos de outros mundos e patrulhas da CPJAUR evitam entrar sozinhas.",
      goals: [
        { label: "🧭 Mapear as Fissuras e caçar anomalias antigas (+Arcanismo/Experiência)", flag: "pro_goal_fissuras_anomalias", tag: "BG_CACADOR_ANOMALIAS", effects: { arcanismo: 8, experiencia: 6 }, temp: { obsessao: 2 }, log: "Seu objetivo nas Fissuras: dominar os segredos das fendas dimensionais." },
        { label: "🤝 Aproximar-se dos sobreviventes e contrabandistas da fronteira (+Amizade/Unidades)", flag: "pro_goal_fissuras_sobreviventes", tag: "BG_CONTRABANDISTA", effects: { amizade: 8, unidades: 18 }, temp: { compaixao: 2 }, log: "Seu objetivo nas Fissuras: construir aliados onde ninguém confia em ninguém." },
        { label: "⚔️ Usar o caos das Fissuras para treinar até se tornar intocável (+Atletismo/Vontade)", flag: "pro_goal_fissuras_forca", tag: "BG_GUERREIRO_FISSURA", effects: { atletismo: 8, vontade: 6 }, temp: { ambicao: 2 }, log: "Seu objetivo nas Fissuras: transformar o perigo constante em força bruta." }
      ]
    },
    cidade_progresso: {
      title: "Cidade do Progresso — Neon & Vigilância",
      intro: "As torres de vidro da <b>Cidade do Progresso</b> brilham acima de você. Drones de vigilância cruzam o céu enquanto o submundo movimenta tecnologia proibida.",
      goals: [
        { label: "🕶️ Infiltrar-se nas redes de informação e descobrir quem manda aqui (+Experiência/Arcanismo)", flag: "pro_goal_progresso_intel", tag: "BG_ESPIAO_NEON", effects: { experiencia: 9, arcanismo: 5 }, temp: { ambicao: 2 }, log: "Seu objetivo na Cidade do Progresso: ler o tabuleiro oculto da metrópole." },
        { label: "💰 Subir rápido no mercado paralelo e acumular recursos (+Unidades/Amizade)", flag: "pro_goal_progresso_fortuna", tag: "BG_MAGNATA_SOMBRA", effects: { unidades: 24, amizade: 5 }, temp: { ambicao: 2 }, log: "Seu objetivo na Cidade do Progresso: comprar liberdade e influência." },
        { label: "🛡️ Proteger os distritos baixos da opressão corporativa (+Vontade/Atletismo)", flag: "pro_goal_progresso_justica", tag: "BG_VIGILANTE_URBANO", effects: { vontade: 8, atletismo: 6 }, temp: { justica: 2 }, log: "Seu objetivo na Cidade do Progresso: ser o escudo de quem a cidade descartou." }
      ]
    },
    continente_negro: {
      title: "Continente Negro — Território Selvagem",
      intro: "A selva densa e o chão marcado por garras do <b>Continente Negro</b> recebem você sem piedade. Aqui, só quem impõe respeito sobrevive ao primeiro ano.",
      goals: [
        { label: "🩸 Provar seu valor nos desafios selvagens e clãs locais (+Atletismo/Vontade)", flag: "pro_goal_negro_luta", tag: "BG_DESAFIANTE_SELVA", effects: { atletismo: 9, vontade: 6 }, temp: { obsessao: 2 }, log: "Seu objetivo no Continente Negro: conquistar respeito na base da luta franca." },
        { label: "🌿 Aprender a ler a fauna e os segredos ancestrais da terra (+Experiência/Arcanismo)", flag: "pro_goal_negro_sobrevivencia", tag: "BG_RASTREADOR_ANCESTRAL", effects: { experiencia: 8, arcanismo: 6 }, temp: { justica: 1, compaixao: 1 }, log: "Seu objetivo no Continente Negro: dominar a selva pela inteligência." }
      ]
    },
    grecia: {
      title: "Grécia — Ecos de Heróis & Conflito",
      intro: "Entre ruínas antigas e ventos marítimos da <b>Grécia</b>, murmúrios da resistência D.R.A.G.O.N. se misturam a lendas de guerreiros esquecidos.",
      goals: [
        { label: "🦅 Buscar sinais da resistência e descobrir a verdade sobre a CPJAUR (+Vontade/Experiência)", flag: "pro_goal_grecia_resistencia", tag: "BG_CHAMADO_DRAGON", effects: { vontade: 8, experiencia: 6 }, temp: { justica: 2 }, log: "Seu objetivo na Grécia: encontrar quem ainda ousa enfrentar a CPJAUR." },
        { label: "🏛️ Explorar os templos antigos em busca de técnicas perdidas (+Arcanismo/Atletismo)", flag: "pro_goal_grecia_legado", tag: "BG_HERDEIRO_RUINAS", effects: { arcanismo: 8, atletismo: 6 }, temp: { obsessao: 2 }, log: "Seu objetivo na Grécia: despertar o poder adormecido nas ruínas." }
      ]
    },
    eltoriel: {
      title: "Eltoriel — Brumas Arcanas",
      intro: "As brumas de <b>Eltoriel</b> envolvem seus passos. A energia espiritual aqui é densa o bastante para despertar memórias de outras eras.",
      goals: [
        { label: "✨ Aprofundar seu domínio arcano junto aos círculos de Eltoriel (+Arcanismo/Vontade)", flag: "pro_goal_eltoriel_arcano", tag: "BG_ARCANISTA_BRUMA", effects: { arcanismo: 9, vontade: 6 }, temp: { obsessao: 2 }, log: "Seu objetivo em Eltoriel: dominar as correntes arcanas do território." },
        { label: "🤝 Criar laços com os guardiões locais e defender as fronteiras (+Amizade/Experiência)", flag: "pro_goal_eltoriel_guardiao", tag: "BG_GUARDIAO_ELTORIEL", effects: { amizade: 8, experiencia: 6 }, temp: { compaixao: 2 }, log: "Seu objetivo em Eltoriel: tornar-se um nome respeitado entre os guardiões." }
      ]
    },
    italia: {
      title: "Itália — Famílias & Sombras",
      intro: "Nas vielas históricas da <b>Itália</b>, acordos são selados à meia-luz e cada favor tem preço. Um recém-chegado chama atenção rápido.",
      goals: [
        { label: "🎭 Navegar pelas famílias influentes e construir rede própria (+Amizade/Unidades)", flag: "pro_goal_italia_rede", tag: "BG_DIPLOMATA_SOMBRAS", effects: { amizade: 8, unidades: 20 }, temp: { ambicao: 2 }, log: "Seu objetivo na Itália: conquistar espaço entre os nomes que movem as sombras." },
        { label: "⚔️ Manter-se independente e impor respeito sem dever favores (+Vontade/Atletismo)", flag: "pro_goal_italia_independente", tag: "BG_LOBO_SOLITARIO", effects: { vontade: 8, atletismo: 6 }, temp: { justica: 2 }, log: "Seu objetivo na Itália: sobreviver sob suas próprias regras." }
      ]
    },
    kurushimu: {
      title: "Kurushimu — Disciplina & Lâmina",
      intro: "Sob o céu cinzento de <b>Kurushimu</b>, o silêncio pesa como aço. Dojôs ocultos e facções antigas testam qualquer forasteiro.",
      goals: [
        { label: "🥋 Buscar disciplina extrema e aperfeiçoar sua técnica (+Atletismo/Experiência)", flag: "pro_goal_kurushimu_disciplina", tag: "BG_DISCIPULO_ACO", effects: { atletismo: 8, experiencia: 7 }, temp: { obsessao: 2 }, log: "Seu objetivo em Kurushimu: forjar corpo e mente como uma lâmina." },
        { label: "🔥 Desafiar a ordem rígida e abrir caminho próprio (+Vontade/Arcanismo)", flag: "pro_goal_kurushimu_rebelde", tag: "BG_RONIN_LIVRE", effects: { vontade: 8, arcanismo: 6 }, temp: { ambicao: 2 }, log: "Seu objetivo em Kurushimu: não se curvar a nenhuma tradição imposta." }
      ]
    },
    inglaterra: {
      title: "Inglaterra — Névoa & Mistério",
      intro: "A névoa fria da <b>Inglaterra</b> esconde sociedades antigas, caçadores discretos e rastros silenciosos de operações da CPJAUR.",
      goals: [
        { label: "🔎 Investigar os segredos ocultos sob a névoa (+Experiência/Arcanismo)", flag: "pro_goal_inglaterra_misterio", tag: "BG_DETETIVE_NEVOA", effects: { experiencia: 9, arcanismo: 6 }, temp: { justica: 2 }, log: "Seu objetivo na Inglaterra: desvendar o que se esconde atrás da névoa." },
        { label: "🤝 Conquistar abrigo e aliados confiáveis na região (+Amizade/Vontade)", flag: "pro_goal_inglaterra_aliados", tag: "BG_ABRIGO_NEVOA", effects: { amizade: 8, vontade: 6 }, temp: { compaixao: 2 }, log: "Seu objetivo na Inglaterra: construir uma base segura antes da tempestade." }
      ]
    }
  };

  function synthesizeBackgroundTitle(prof) {
    const cp = prof.cpjaurStance === "rebelde" ? "Rebelde Anti-CPJAUR" : prof.cpjaurStance === "infiltrado" ? "Infiltrado Frio" : prof.cpjaurStance === "cooperou" ? "Sob Vigilância CPJAUR" : "Viajante do Nexus";
    const hv = prof.hiveOutcome === "saqueador" ? "Saqueador da Colmeia" : prof.hiveOutcome === "cacador" ? "Caçador da Colmeia" : prof.hiveOutcome === "salvador" ? "Salvador da Colmeia" : "Sobrevivente";
    return `${cp} • ${hv}`;
  }

  function buildEvent(state, rules, expansionData) {
    const c = Number(state.cycle || 1);
    const prof = ensureProfile(state);
    const locObj = (rules?.locations || []).find((l) => l.id === state.locationId) || { id: state.locationId || "dimensao_x", name: "Dimensão X" };
    const locName = locObj.name;
    const oriChoice = getOriginChoice(c, state.originId, locName);

    // 1/6 — O RESET
    if (c === 1) {
      const choices = [
        {
          label: "🔥 Recusar o fim e lutar contra o colapso até o último segundo (+Atletismo/Vontade • Chance de Passiva)",
          effects: { atletismo: 7, vontade: 7 }, temp: { obsessao: 2 },
          setFlags: ["pro_reset_desafiador", "bg_desafiador"],
          prologueAction: { field: "resetStance", value: "desafiador", addTags: ["BG_DESAFIADOR"], rewardKind: "passives", rewardChance: 0.55, tags: ["combate", "fisico", "vontade"] },
          log: "Mesmo diante do Reset, você não abaixou a cabeça."
        },
        {
          label: "🧠 Observar as rachaduras do espaço e memorizar o padrão do colapso (+Experiência/Arcanismo • Chance de Passiva)",
          effects: { experiencia: 7, arcanismo: 7 }, temp: { ambicao: 1, justica: 1 },
          setFlags: ["pro_reset_estrategista", "bg_analitico"],
          prologueAction: { field: "resetStance", value: "estrategista", addTags: ["BG_ANALITICO"], rewardKind: "passives", rewardChance: 0.55, tags: ["arcano", "tatica", "controle"] },
          log: "Você transformou o pânico do Reset em leitura fria da realidade."
        },
        {
          label: "🤝 Tentar salvar alguém próximo antes da onda de apagamento (+Amizade/Vontade • Chance de Passiva)",
          effects: { amizade: 8, vontade: 6 }, temp: { compaixao: 2, justica: 1 },
          setFlags: ["pro_reset_protetor", "bg_protetor"],
          prologueAction: { field: "resetStance", value: "protetor", addTags: ["BG_PROTETOR"], rewardKind: "passives", rewardChance: 0.55, tags: ["suporte", "defesa", "aura"] },
          log: "Seu último gesto antes do Reset foi estender a mão — essa marca ficou em você."
        }
      ];
      if (oriChoice) choices.push(oriChoice);
      return {
        id: "pro_1_reset", isPrologue: true, skipBond: true, prologueStep: 1, prologueTotal: 6, prologueTheme: "reset",
        prologueBanner: "PRÓLOGO • 1/6 — O RESET NO MULTIVERSO",
        npcName: "Ecos do Colapso",
        renderedText: "Tudo o que você conhecia se desfez em luz branca e estilhaços de realidade. No instante exato do <b>Reset</b>, enquanto seu antigo mundo desaparece atrás de você, qual instinto definiu quem você realmente era?",
        choices
      };
    }

    // 2/6 — O PORTAL VERMELHO (reage ao Reset)
    if (c === 2) {
      const resetEcho = prof.resetStance === "protetor"
        ? "Ainda com o eco da mão que você tentou segurar no Reset, "
        : prof.resetStance === "estrategista"
          ? "Usando os padrões espaciais que você memorizou durante o Reset, "
          : "Com a adrenalina do Reset ainda pulsando no sangue, ";
      const choices = [
        {
          label: "⚡ Mergulhar de cabeça absorvendo o pulso carmesim (+Arcanismo/Vontade • Chance de Ativa)",
          effects: { arcanismo: 7, vontade: 5, saude: -4 }, temp: { obsessao: 2 },
          setFlags: ["pro_portal_absorveu", "bg_tocado_portal"],
          prologueAction: { field: "portalStyle", value: "absorveu", addTags: ["BG_TOCADO_PORTAL"], rewardKind: "actives", rewardChance: 0.60, tags: ["arcano", "explosao", "energia"] },
          log: "A energia vermelha queimou seus canais, mas despertou uma centelha rara."
        },
        {
          label: "💨 Cruzar no limite da velocidade desviando dos estilhaços (+Atletismo/Experiência • Chance de Ação Livre/Ativa)",
          effects: { atletismo: 7, experiencia: 6 }, temp: { ambicao: 1 },
          setFlags: ["pro_portal_velocidade", "bg_evasivo"],
          prologueAction: { field: "portalStyle", value: "velocidade", addTags: ["BG_EVASIVO"], rewardKind: "freeActions", rewardChance: 0.50, fallbackKind: "actives", tags: ["agilidade", "combate"] },
          log: "Você cortou o Portal Vermelho por um triz antes que ele se fechasse."
        },
        {
          label: "🛡️ Proteger sua mente e atravessar sem perder suas memórias (+Vontade/Experiência)",
          effects: { vontade: 8, experiencia: 6 }, temp: { justica: 1, compaixao: 1 },
          setFlags: ["pro_portal_lucido", "bg_mente_blinda"],
          prologueAction: { field: "portalStyle", value: "lucido", addTags: ["BG_MENTE_BLINDADA"], rewardKind: "passives", rewardChance: 0.40 },
          log: "Você emergiu do outro lado com a mente intacta e os sentidos afiados."
        }
      ];
      if (oriChoice) choices.push(oriChoice);
      return {
        id: "pro_2_portal", isPrologue: true, skipBond: true, prologueStep: 2, prologueTotal: 6, prologueTheme: "portal",
        prologueBanner: "PRÓLOGO • 2/6 — O PORTAL VERMELHO",
        npcName: "Fenda do Universo Nexus",
        renderedText: `${resetEcho}você é arrastado pelo <b>Universo Nexus</b> enquanto algo colosal fecha o horizonte. A única saída é um <b>Portal Vermelho</b> pulsante e instável rasgando o vazio. Como você atravessa?`,
        choices
      };
    }

    // 3/6 — A NAVE DA CPJAUR (reage ao Portal)
    if (c === 3) {
      const portalEcho = prof.portalStyle === "absorveu"
        ? "Os sensores da nave disparam em vermelho por causa da radiação carmesim que você absorveu no portal."
        : prof.portalStyle === "velocidade"
          ? "Você quase escapou dos feixes de captura pela velocidade, mas acabou cercado no convés."
          : "Você desperta lúcido enquanto feixes de contenção travam seus pulsos.";
      const choices = [
        {
          label: "⚔️ Reagir contra a contenção e declarar guerra à CPJAUR (+Atletismo/Vontade • +Cartaz • Tag: Rebelde)",
          effects: { atletismo: 7, vontade: 7, saude: -5 }, temp: { obsessao: 2, justica: 1 },
          endgameHook: { bountyAdd: 15000 },
          setFlags: ["pro_cpjaur_rebelde", "bg_rebelde_cpjaur"],
          prologueAction: { field: "cpjaurStance", value: "rebelde", addTags: ["BG_REBELDE_CPJAUR"] },
          log: "Você quebrou o protocolo de contenção — a CPJAUR registrou seu rosto como inimigo."
        },
        {
          label: "🕵️ Fingir submissão enquanto memoriza códigos e rotas da nave (+Experiência/Arcanismo • Tag: Infiltrado)",
          effects: { experiencia: 8, arcanismo: 5 }, temp: { ambicao: 2 },
          setFlags: ["pro_cpjaur_infiltrado", "bg_infiltrado_cpjaur"],
          prologueAction: { field: "cpjaurStance", value: "infiltrado", addTags: ["BG_INFILTRADO_CPJAUR"] },
          log: "Você baixou a cabeça por fora, mas guardou segredos internos da nave da CPJAUR."
        },
        {
          label: "🤝 Negociar calma e cooperar com a triagem para ganhar tempo (+Amizade/Unidades • Tag: Cooperou)",
          effects: { amizade: 7, unidades: 14 }, temp: { compaixao: 1, ambicao: 1 },
          setFlags: ["pro_cpjaur_cooperou", "cpjaur_simpatizante", "bg_cooperou_cpjaur"],
          prologueAction: { field: "cpjaurStance", value: "cooperou", addTags: ["BG_COOPEROU_CPJAUR"] },
          log: "Os oficiais aliviaram suas algemas — sua postura fria chamou atenção na CPJAUR."
        }
      ];
      if (oriChoice) choices.push(oriChoice);
      return {
        id: "pro_3_nave_cpjaur", isPrologue: true, skipBond: true, prologueStep: 3, prologueTotal: 6, prologueTheme: "cpjaur",
        prologueBanner: "PRÓLOGO • 3/6 — INTERCEPTAÇÃO DA CPJAUR",
        npcName: "Nave de Contenção da CPJAUR",
        renderedText: `Do outro lado do Portal Vermelho, uma <b>nave da CPJAUR</b> interceptou sua assinatura dimensional. ${portalEcho} Soldados mascarados avaliam se você é um recurso útil ou uma ameaça.`,
        choices
      };
    }

    // 4/6 — O PLANETA COLMEIA (triangula com a postura na Nave da CPJAUR)
    if (c === 4) {
      const cpjaurEcho = prof.cpjaurStance === "rebelde"
        ? "Por ter reagido na nave, a CPJAUR despeja você sem suprimentos na zona mais profunda e hostil do <b>Planeta Colmeia</b>."
        : prof.cpjaurStance === "infiltrado"
          ? "Os códigos que você decorou na nave revelam a localização de cápsulas de emergência abandonadas no <b>Planeta Colmeia</b>."
          : "Por ter cooperado na triagem, você é solto na borda externa do <b>Planeta Colmeia</b> com monitoramento à distância.";
      const choices = [
        {
          label: "🎒 Saquear uma cápsula perdida no meio do enxame (+Experiência • Garante Item da Pool)",
          effects: { experiencia: 6, saude: -5 }, temp: { ambicao: 2 },
          setFlags: ["pro_hive_saqueador", "bg_saqueador_colmeia"],
          prologueAction: { field: "hiveOutcome", value: "saqueador", addTags: ["BG_SAQUEADOR_COLMEIA"], rewardKind: "items", rewardChance: 0.92 },
          log: "Você arrancou um equipamento valioso dos destroços antes que o enxame fechasse o túnel!"
        },
        {
          label: "🩸 Abrir caminho na força bruta contra as sentinelas da Colmeia (+Atletismo/Vontade • Chance de Item)",
          effects: { atletismo: 8, vontade: 6, saude: -5 }, temp: { obsessao: 2 },
          setFlags: ["pro_hive_cacador", "bg_cacador_colmeia"],
          prologueAction: { field: "hiveOutcome", value: "cacador", addTags: ["BG_CACADOR_COLMEIA"], rewardKind: "items", rewardChance: 0.60 },
          log: "Você sobreviveu à Colmeia deixando um rastro de carapaças partidas."
        },
        {
          label: "🤝 Guiar outro prisioneiro perdido até a saída da Colmeia (+Amizade/Vontade • Tag: Salvador)",
          effects: { amizade: 8, vontade: 6 }, temp: { compaixao: 2, justica: 1 },
          setFlags: ["pro_hive_salvador", "bg_salvador_colmeia"],
          prologueAction: { field: "hiveOutcome", value: "salvador", addTags: ["BG_SALVADOR_COLMEIA"], rewardKind: "items", rewardChance: 0.45 },
          log: "Você não deixou ninguém para trás no Planeta Colmeia — essa dívida ainda pode voltar."
        }
      ];
      if (oriChoice) choices.push(oriChoice);
      return {
        id: "pro_4_colmeia", isPrologue: true, skipBond: true, prologueStep: 4, prologueTotal: 6, prologueTheme: "colmeia",
        prologueBanner: "PRÓLOGO • 4/6 — O PLANETA COLMEIA",
        npcName: "Planeta Colmeia",
        renderedText: `${cpjaurEcho} O zumbido do enxame ecoa pelos túneis orgânicos enquanto você busca uma saída.`,
        choices
      };
    }

    // 5/6 — CHEGADA NA DIMENSÃO X (triangula com Colmeia + CPJAUR)
    if (c === 5) {
      const hiveEcho = prof.hiveOutcome === "salvador"
        ? "O prisioneiro que você salvou na Colmeia sussurra um contato secreto antes de seguir caminho."
        : prof.hiveOutcome === "saqueador"
          ? "Com o equipamento saqueado na Colmeia ainda quente nas mãos, você cruza a atmosfera."
          : "Com cicatrizes frescas da Colmeia, você toca o solo firme pela primeira vez.";
      const choices = [
        {
          label: "👑 Nunca mais ser peão de ninguém — subir até o topo da Dimensão X (+Vontade/Arcanismo)",
          effects: { vontade: 8, arcanismo: 6 }, temp: { ambicao: 3 },
          setFlags: ["pro_dimx_soberania", "bg_ambicioso"],
          prologueAction: { field: "dimXArrival", value: "soberania", addTags: ["BG_SOBERANIA"] },
          log: "Você pisou na Dimensão X com um único plano: dominar seu próprio destino."
        },
        {
          label: "⚖️ Descobrir a verdade por trás do Reset, da CPJAUR e do Lobby (+Experiência/Vontade)",
          effects: { experiencia: 8, vontade: 6 }, temp: { justica: 3 },
          setFlags: ["pro_dimx_verdade", "bg_buscador_verdade"],
          prologueAction: { field: "dimXArrival", value: "verdade", addTags: ["BG_BUSCADOR_VERDADE"] },
          log: "Você decidiu que não descansará até entender quem puxa os fios da Dimensão X."
        },
        {
          label: "🌿 Construir uma vida real, vínculos e abrigo longe da guerra (+Amizade/Saúde)",
          effects: { amizade: 8, saude: 10 }, temp: { compaixao: 3 },
          setFlags: ["pro_dimx_vida", "bg_busca_paz"],
          prologueAction: { field: "dimXArrival", value: "vida", addTags: ["BG_BUSCA_PAZ"] },
          log: "Depois de tanto caos, você escolheu valorizar cada dia de paz conquistado."
        }
      ];
      if (oriChoice) choices.push(oriChoice);
      return {
        id: "pro_5_dimensao_x", isPrologue: true, skipBond: true, prologueStep: 5, prologueTotal: 6, prologueTheme: "dimx",
        prologueBanner: "PRÓLOGO • 5/6 — CHEGADA NA DIMENSÃO X",
        npcName: "Horizonte da Dimensão X",
        renderedText: `Finalmente você deixa o Planeta Colmeia para trás e chega à <b>Dimensão X</b>. ${hiveEcho} Antes de seguir para <b>${locName}</b>, qual juramento silencioso você faz?`,
        choices
      };
    }

    // 6/6 — CHEGADA NO PONTO DE SPAWN & OBJETIVO LOCAL
    const spawn = SPAWN_SCENES[state.locationId] || {
      title: `${locName} — Novo Começo`,
      intro: `Você chega finalmente a <b>${locName}</b>. A sobrevivência do prólogo terminou — agora sua história na Dimensão X começa de verdade.`,
      goals: [
        { label: "⚔️ Focar em ficar mais forte para o que vier (+Atletismo/Vontade)", flag: "pro_goal_generic_forca", tag: "BG_FOCO_FORCA", effects: { atletismo: 8, vontade: 6 }, temp: { obsessao: 2 }, log: "Você firmou seu foco em evoluir acima dos limites locais." },
        { label: "🧠 Estudar o território e construir contatos (+Experiência/Amizade)", flag: "pro_goal_generic_mente", tag: "BG_FOCO_MENTE", effects: { experiencia: 8, amizade: 6 }, temp: { compaixao: 1, justica: 1 }, log: "Você escolheu conhecer o terreno e as pessoas antes de agir." }
      ]
    };

    const choices = spawn.goals.map((g) => ({
      label: g.label,
      effects: g.effects,
      temp: g.temp,
      setFlags: [g.flag, "prologue_v2_done"],
      prologueAction: { field: "localGoal", value: g.flag, addTags: g.tag ? [g.tag] : [], finishPrologue: true },
      log: g.log
    }));
    if (oriChoice) choices.push(oriChoice);

    const previewBg = synthesizeBackgroundTitle(prof);
    return {
      id: `pro_6_spawn_${state.locationId || "default"}`,
      isPrologue: true, skipBond: true, prologueStep: 6, prologueTotal: 6, prologueTheme: "spawn",
      prologueBanner: `PRÓLOGO • 6/6 — ${spawn.title.toUpperCase()}`,
      npcName: spawn.title,
      renderedText: `${spawn.intro}<br/><br/><small style="color:#94a3b8;">📋 Perfil moldado até aqui: <b style="color:#fde68a;">${previewBg}</b></small><br/><br/>Qual será seu <b>objetivo inicial</b> em <b>${locName}</b>?`,
      choices
    };
  }

  function applyChoiceHook(state, choice) {
    if (!choice?.prologueAction) return null;
    const act = choice.prologueAction;
    const prof = ensureProfile(state);
    if (act.field) prof[act.field] = act.value;
    if (Array.isArray(act.addTags)) {
      state._flags = state._flags || {};
      state.eventDirector = state.eventDirector || { flags: {} };
      state.eventDirector.flags = state.eventDirector.flags || {};
      act.addTags.forEach((t) => {
        if (!prof.tags.includes(t)) prof.tags.push(t);
        const fl = t.toLowerCase();
        state._flags[fl] = true;
        state.eventDirector.flags[fl] = true;
      });
    }
    if (act.finishPrologue) {
      ensureStarterFreeActionTech(state);
      state.prologue.done = true;
      prof.spawnId = state.locationId || prof.spawnId;
      prof.backgroundTitle = synthesizeBackgroundTitle(prof);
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

  return { ensureStarterFreeActionTech,  ensureProfile, getProfile, buildEvent, applyChoiceHook, grantRandomReward };
})();
