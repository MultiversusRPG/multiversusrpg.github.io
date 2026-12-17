window.MVLife = window.MVLife || {};
  const MAX_CPJAUR_BOUNTY = 1000000000;

window.MVLife.Endgame = (() => {
  const LS_LEGACY_RELICS = "mv_life_legacy_relics_v1";
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  const loadJSON = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? fb; } catch { return fb; } };
  const saveJSON = (k, v) => { if (!window.MVLife._SIM_MODE) try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

  // Limite de slots de Itens por Potencial (qualquer Potencial pode equipar raridades S/SS/MV!)
  const ITEM_CAPS = { C: 2, B: 3, A: 4, S: 5, SS: 6, MV: 7 };
  function getItemCap(potential) {
    return ITEM_CAPS[String(potential || "B").toUpperCase()] || 3;
  }

  // Patentes D.R.A.G.O.N.
  const DRAGON_RANKS = [
    { min: 0,  name: "Civil",       icon: "⚪", color: "#94a3b8" },
    { min: 15, name: "Cadete",      icon: "🔷", color: "#38bdf8" },
    { min: 40, name: "Agente",      icon: "💠", color: "#22d3ee" },
    { min: 70, name: "Comandante",  icon: "🦅", color: "#a855f7" },
    { min: 100,name: "General",     icon: "👑", color: "#e8b95a" }
  ];

  function getDragonRankObj(pts) {
    const v = Number(pts || 0);
    let best = DRAGON_RANKS[0];
    DRAGON_RANKS.forEach((r) => { if (v >= r.min) best = r; });
    return best;
  }

  function formatBounty(val) {
    const n = Number(val || 0);
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M U";
    if (n >= 1000) return Math.round(n / 1000) + "K U";
    return n + " U";
  }

  // 12 Sinergias de Build (detectadas automaticamente pela ficha!)
  const SYNERGY_DEFS = [
    { id: "syn_saiyan", title: "Despertar Saiyajin", name: "Despertar Saiyajin", icon: "🟠", transform: "Super Despertar de Ki",
      reqDesc: "Eco/Skill Dragon Ball + Atl ≥ 52 + Obsessão ≥ 3",
      bonus: { pgPct: 0.20, pierce: 0.10 },
      check: (st, txt) => /dragon ball|kamehameha|genki|saiyajin|ki\b/i.test(txt) && (st.stats?.atletismo || 0) >= 52 && (st.temperament?.obsessao || 0) >= 3
    },
    { id: "syn_vasto", title: "Estado Vasto (Liberação)", name: "Estado Vasto (Liberação)", icon: "⚔️", transform: "Liberação Espiritual Completa",
      reqDesc: "Skill/Téc Bleach + Vontade ≥ 52",
      bonus: { pgPct: 0.18, nx: 18 },
      check: (st, txt) => /bleach|bankai|getsuga|reiatsu|hollow|veritas|adjuchas/i.test(txt) && (st.stats?.vontade || 0) >= 52
    },
    { id: "syn_sage", title: "Modo Sábio Perfeito", name: "Modo Sábio Perfeito", icon: "🌀", transform: "Sintonia Natural",
      reqDesc: "Skill/Téc Naruto + Experiência ≥ 52",
      bonus: { pgPct: 0.14, def: 12 },
      check: (st, txt) => /naruto|rasengan|susanoo|chakra|sábio|shinobi/i.test(txt) && (st.stats?.experiencia || 0) >= 52
    },
    { id: "syn_conqueror", title: "Rei dos Conquistadores", name: "Rei dos Conquistadores", icon: "🏴‍☠️", transform: "Aura do Conquistador",
      reqDesc: "Skill/Téc One Piece + Vontade ≥ 58",
      bonus: { pgPct: 0.18, pierce: 0.12 },
      check: (st, txt) => /one piece|haki|gear|corte do rei/i.test(txt) && (st.stats?.vontade || 0) >= 58
    },
    { id: "syn_blackflash", title: "Zona do Raio Negro", name: "Zona do Raio Negro", icon: "⚡", transform: "Feiticeiro de Grau Especial",
      reqDesc: "Jujutsu/Kurushimu + Arc ≥ 50 + Von ≥ 50",
      bonus: { pgPct: 0.16, nx: 20 },
      check: (st, txt) => /kokusen|reversa|domínio simples|amaldiçoado|aki|kurushimu/i.test(txt) && (st.stats?.arcanismo || 0) >= 50 && (st.stats?.vontade || 0) >= 50
    },
    { id: "syn_shamium", title: "Cria Suprema de Shamium", name: "Cria Suprema de Shamium", icon: "🏔️", transform: "Postura dos Três Pilares",
      reqDesc: "Técnica/Skill de Shamium + Atl ≥ 48 + Exp ≥ 48",
      bonus: { pgPct: 0.14, def: 10, pierce: 0.08 },
      check: (st, txt) => /shamium|shaolin|cowboy|penumbra/i.test(txt) && (st.stats?.atletismo || 0) >= 48 && (st.stats?.experiencia || 0) >= 48
    },
    { id: "syn_zoldrack", title: "Arquimago de Zoldrack", name: "Arquimago de Zoldrack", icon: "💠", transform: "Saturação Perfurante",
      reqDesc: "Zoldrack + Arcanismo ≥ 56",
      bonus: { pgPct: 0.15, pierce: 0.20 },
      check: (st, txt) => /zoldrack/i.test(txt) && (st.stats?.arcanismo || 0) >= 56
    },
    { id: "syn_olympus", title: "Escudo do Olimpo", name: "Escudo do Olimpo", icon: "🏛️", transform: "Égide Divina",
      reqDesc: "Grécia/Olimpo/Votos + Justiça ≥ 3",
      bonus: { def: 16, hp: 26 },
      check: (st, txt) => /olimpo|atena|sparta|voto|grecia|falange/i.test(txt) && (st.temperament?.justica || 0) >= 3
    },
    { id: "syn_cyber", title: "Cibernética do Nexus", name: "Cibernética do Nexus", icon: "🦾", transform: "Overclock Neural",
      reqDesc: "Eltoriel/Hex-Tech/Neural + Exp ≥ 52",
      bonus: { pgPct: 0.12, nx: 28 },
      check: (st, txt) => /eltoriel|hex-tech|neural|próteses|implante/i.test(txt) && (st.stats?.experiencia || 0) >= 52
    },
    { id: "syn_abyss", title: "Sangue Abissal", name: "Sangue Abissal", icon: "🩸", transform: "Fúria das Fissuras",
      reqDesc: "Monstro ou Pacto de Enxofre/Maldição + Atl ≥ 48",
      bonus: { hp: 28, lifesteal: 0.08 },
      check: (st, txt) => (st.originId === "monstro" || /enxofre|abissal|uzuru|maldição/i.test(txt)) && (st.stats?.atletismo || 0) >= 48
    },
    { id: "syn_diplomat", title: "Coração do Multiverso", name: "Coração do Multiverso", icon: "💞", transform: "Determinação dos Vínculos",
      reqDesc: "Amizade ≥ 60 + Vínculo Camarada ou Amante",
      bonus: { def: 12, hp: 24 },
      check: (st) => (st.stats?.amizade || 0) >= 60 && (st.worldBonds || []).some((b) => b.relationType === "amante" || b.relationType === "camarada")
    },
    { id: "syn_karsus_2", title: "Coroa de Karsus · 2 Joias", name: "Coroa de Karsus · 2 Joias", icon: "👑", transform: "Soberania Nascente",
      reqDesc: "Reunir 2 Joias Multiversais na Guerra",
      bonus: { pgPct: 0.15, def: 12, hp: 25 },
      check: (st) => (st.endgame?.jewelsOwned?.length || 0) === 2
    },
    { id: "syn_karsus_3", title: "Coroa de Karsus · 3 Joias", name: "Coroa de Karsus · 3 Joias", icon: "👑", transform: "Trono da Fenda",
      reqDesc: "Reunir 3 Joias Multiversais na Guerra",
      bonus: { pgPct: 0.32, def: 22, hp: 45 },
      check: (st) => (st.endgame?.jewelsOwned?.length || 0) === 3
    },
    { id: "syn_4jewels", title: "Coroa de Karsus (4 Joias)", name: "Coroa de Karsus (4 Joias)", icon: "👑", transform: "Conquistador de Sistemas",
      reqDesc: "Reunir as 4 Joias Multiversais na Guerra (Supremacia 1v1)",
      bonus: { pgPct: 0.65, def: 38, hp: 85 },
      check: (st) => (st.endgame?.jewelsOwned?.length || 0) >= 4
    }
  ];

  // As 4 Joias Multiversais (distribuídas em 4 das 9 áreas da Guerra; podem ser perdidas se colapsar!)
  const JEWEL_DEFS = [
    { id: "jewel_eternity", title: "Joia da Eternidade (Tempo)", name: "Joia da Eternidade (Tempo)",
      icon: "⏳",
      color: "#38bdf8",
      stat: "experiencia",
      statLbl: "Experiência",
      steps: [
        "Você encontra um relógio estático flutuando sobre o solo — o tempo ao redor pula 3 segundos para trás.",
        "Um eco da 1ª Era surge diante de você testando sua leitura temporal antes que o portal feche.",
        "O núcleo da Eternidade exige sintonia perfeita para ser estabilizado sem te apagar da linha do tempo!"
      ],
      item: { id: "it_jewel_eternity", title: "Joia da Eternidade (Tempo)", name: "Joia da Eternidade (Tempo)", icon: "⏳", rarity: "MV",
        universe: "Coroa de Karsus • Joia", pg: 22, nx: 36, def: 12,
        desc: "1/4 Joias Multiversais: controla o fluxo temporal (+22 PG, +36 NX, +12 Def).",
        rpText: "Fragmento primordial do Tempo, capaz de dobrar o fluxo de um dia inteiro no Lobby.",
        effectText: "⏳ Ação Livre (Dia/Noite, 1x/dia): +1 Turno Extra sem avançar o período. 💚 Passiva: +33% de regeneração de HP e Nexus ao descansar."
      }
    },
    { id: "jewel_matter", title: "Joia da Matéria (Destino)", name: "Joia da Matéria (Destino)",
      icon: "🪨",
      color: "#4ade80",
      stat: "atletismo",
      statLbl: "Atletismo",
      steps: [
        "Estruturas impossíveis do Universo Nexus estão se cristalizando no centro da área.",
        "A gravidade da Joia da Matéria dobra sobre seus ombros — apenas força física e firmeza mantêm você de pé.",
        "Você alcança o núcleo sólido forjado pelo Aliado: suporte o impacto final para moldá-lo!"
      ],
      item: { id: "it_jewel_matter", title: "Joia da Matéria (Destino)", name: "Joia da Matéria (Destino)", icon: "🪨", rarity: "MV",
        universe: "Coroa de Karsus • Joia", pg: 20, hp: 48, def: 16,
        desc: "1/4 Joias Multiversais: molda a matéria física (+20 PG, +48 HP, +16 Def).",
        rpText: "Fragmento primordial do Destino e da Matéria, forjando defesas e poder do nada.",
        effectText: "🏰 Ação Livre (Lobby): ergue Fortaleza Instantânea (Nível 4). 🪨 Ação Bônus (Combate): Forjar Poder (buff de PG/▲ todo turno)."
      }
    },
    { id: "jewel_energy", title: "Joia da Energia (Hōgyoku / A Raiz)", name: "Joia da Energia (Hōgyoku / A Raiz)",
      icon: "🟣",
      color: "#c084fc",
      stat: "arcanismo",
      statLbl: "Arcanismo",
      steps: [
        "Faíscas puras da dimensão 'A Raiz' vazam pelas paredes, sobrecarregando qualquer circuito próximo.",
        "A Joia reage ao seu desejo de evoluir — canalize sua energia arcana sem deixar seu corpo queimar.",
        "O Hōgyoku ressoa com sua alma: domine a sobrecarga para reivindicar a Joia da Energia!"
      ],
      item: { id: "it_jewel_energy", title: "Joia da Energia (Hōgyoku)", name: "Joia da Energia (Hōgyoku)", icon: "🟣", rarity: "MV",
        universe: "Coroa de Karsus • Joia", pg: 26, nx: 48, pierce: 0.18,
        desc: "1/4 Joias Multiversais: essência de energia infinita (+26 PG, +48 NX, +18% Perfuração).",
        rpText: "Fragmento primordial da Energia (Hōgyoku), uma das 4 chaves da Coroa de Karsus.",
        effectText: "⚡ Passiva: -50% de custo de Energia Nexus em habilidades ativas. 🌀 Lobby: libera Teleporte Livre para qualquer área aberta do mapa."
      }
    },
    { id: "jewel_reality", title: "Joia da Realidade (Desejo)", name: "Joia da Realidade (Desejo)",
      icon: "🌟",
      color: "#e8b95a",
      stat: "vontade",
      statLbl: "Vontade",
      steps: [
        "Miragens de universos apagados cercam o setor — uma réplica da Joia usada no Trono Dourado pulsa ali.",
        "O caos tenta reescrever suas memórias; apenas Força de Vontade inabalável impede você de se perder.",
        "A Joia da Realidade pergunta qual verdade deve permanecer de pé — imponha sua Vontade!"
      ],
      item: { id: "it_jewel_reality", title: "Joia da Realidade (Desejo)", name: "Joia da Realidade (Desejo)", icon: "🌟", rarity: "MV",
        universe: "Coroa de Karsus • Joia", pg: 24, hp: 30, nx: 30, pierce: 0.15,
        desc: "1/4 Joias Multiversais: altera o tecido da realidade (+24 PG, +30 HP, +30 NX, +15% Perfuração).",
        rpText: "Fragmento primordial do Desejo, capaz de reescrever o terreno e quebrar posturas.",
        effectText: "🌍 Ação Livre (Dia): Trocar Área (substitui permanentemente a zona atual por outra). 🌟 Ação Bônus (Combate): Mudança de Realidade (debuff ▼ no rival)."
      }
    }
  ];

  // Cartas de Tarô (Arcanos de Hellânia) despertáveis no Epílogo
  const TAROT_CARDS = [
    { id: "tarot_fool", title: "0 • O Louco", name: "0 • O Louco",      align: "obsessao",  desc: "Desafiou todos os limites da Dimensão X com liberdade absoluta." },
    { id: "tarot_emperor", title: "IV • O Imperador", name: "IV • O Imperador", align: "ambicao",   desc: "Impôs sua soberania sobre a arena e o destino." },
    { id: "tarot_hermit", title: "IX • O Eremita", name: "IX • O Eremita",   align: "justica",   desc: "Buscou a verdade oculta por trás do Guia e da CPJAUR." },
    { id: "tarot_lovers", title: "VI • O Namorado", name: "VI • O Namorado",  align: "compaixao", desc: "Tornou seus vínculos mais fortes do que a morte no Lobby." },
    { id: "tarot_tower", title: "XVI • A Torre", name: "XVI • A Torre",    align: "chaos",     desc: "Quebrou as estruturas do Sistema e sobreviveu aos escombros." }
  ];

  function ensureEndgameState(state) {
    if (!state) return null;
    if (!state.endgame) {
      state.endgame = {
        bounty: 0,
        dragonPts: 0,
        factionSide: null, // "CPJAUR" | "D.R.A.G.O.N." | "DIABO" | null
        pactTaken: null,   // { who, effect, price }
        devilsTriggered: false,
        houndsFought: 0,
        jewelsMap: null,   // [{ id, zone, progress, claimed, lost }]
        jewelsOwned: [],
        corpses: [],       // [{ id, name, zone, items: [...], looted }]
        pendingSwapItem: null,
        tarotCard: null,
        legacyTrait: null
      };
    }
    if (!Array.isArray(state.endgame.corpses)) state.endgame.corpses = [];
    if (!Array.isArray(state.endgame.jewelsOwned)) state.endgame.jewelsOwned = [];
    if (!Number.isFinite(Number(state.endgame.bounty))) state.endgame.bounty = 0;
    if (!Number.isFinite(Number(state.endgame.houndsFought))) state.endgame.houndsFought = 0;
    if (!Number.isFinite(Number(state.endgame.dragonPts))) state.endgame.dragonPts = 0;
    return state.endgame;
  }

  function detectSynergies(state) {
    if (!state) return [];
    const parts = [
      state.locationId || "",
      state.originId || "",
      state.prologue?.universe || "",
      ...(state.acquiredActives || []).map((a) => `${a.name} ${a.universe || ""} ${a.desc || ""}`),
      ...(state.acquiredPassives || []).map((p) => `${p.name} ${p.universe || ""} ${p.desc || ""}`),
      ...(state.acquiredItems || []).map((i) => `${i.name} ${i.universe || ""} ${i.desc || ""}`),
      ...(state.techniques || []).map((t) => `${t.name} ${t.universe || ""} ${t.battleLabel || ""}`)
    ];
    const blob = parts.join(" | ");
    const active = SYNERGY_DEFS.filter((s) => s.check(state, blob));
    if (active.length) window.MVLife?.Meta?.unlockAchievement?.("syn_awakened", state.achievementsUnlocked);
    return active;
  }

  // Atualiza Recompensa CPJAUR e Patente D.R.A.G.O.N. conforme ações do jogador
  function recordReputation(state, { bountyAdd = 0, dragonAdd = 0, reason = "" } = {}) {
    const eg = ensureEndgameState(state);
    if (!eg) return;
    if (bountyAdd) {
      eg.bounty = Math.max(0, (eg.bounty || 0) + bountyAdd);
      if (eg.bounty >= 1000000) window.MVLife?.Meta?.unlockAchievement?.("cpjaur_1m", state.achievementsUnlocked);
    }
    if (dragonAdd) {
      const prevRank = getDragonRankObj(eg.dragonPts).name;
      eg.dragonPts = Math.max(0, (eg.dragonPts || 0) + dragonAdd);
      const nextRank = getDragonRankObj(eg.dragonPts).name;
      if (nextRank !== prevRank) {
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: state.phase === "cycles" ? `${state.age}a • C${state.cycle}` : `Dia ${state.day || 1}`,
          text: `🦅 [PROMOÇÃO D.R.A.G.O.N.] Você foi promovido para a patente de ${nextRank}!`,
          chips: [`D.R.A.G.O.N.: ${nextRank}`]
        });
        if (nextRank === "General") window.MVLife?.Meta?.unlockAchievement?.("dragon_general", state.achievementsUnlocked);
      }
    }
  }

  // Evento de Emboscada dos Cães de Caça da CPJAUR (dispara quando Recompensa >= 250K)
  function buildCpjaurHoundsEvent(state) {
    const eg = ensureEndgameState(state);
    const bounty = Number(eg.bounty || 0);
    const tierOrder = [
      { id: "ev_cpjaur_hunt_6_imperador", min: 8000000 },
      { id: "ev_cpjaur_hunt_5_primarca", min: 3000000 },
      { id: "ev_cpjaur_hunt_4_capitulo", min: 1200000 },
      { id: "ev_cpjaur_hunt_3_caes", min: 450000 },
      { id: "ev_cpjaur_hunt_2_delta4", min: 150000 },
      { id: "ev_cpjaur_hunt_1_delta100", min: 30000 }
    ];

    const catalog = window.MVLife?.EventDirector?.getCatalog?.() || [];
    const pool = catalog.filter((e) => e && /^ev_cpjaur_hunt_/.test(e.id || ""));
    const used = new Set(state?.usedEventIds || []);
    const flags = { ...(state?._flags || {}), ...(state?.eventDirector?.flags || {}) };

    let picked = null;
    for (const t of tierOrder) {
      if (bounty < t.min) continue;
      const found = pool.find((e) => e.id === t.id && !used.has(e.id) && !(e.when?.notFlags || []).some((f) => flags[f]));
      if (found) { picked = found; break; }
    }
    // Estrito por faixa de cartaz: nunca puxa tier acima do cartaz atual do jogador
    if (!picked) return null;

    eg.houndsFought = (eg.houndsFought || 0) + 1;
    state.usedEventIds = Array.isArray(state.usedEventIds) ? state.usedEventIds : [];
    if (!state.usedEventIds.includes(picked.id)) state.usedEventIds.push(picked.id);
    const locLabel = state?.locationName || state?.currentZone || state?.locationId || "sua região";
    const bountyLabel = formatBounty(bounty);

    const baseText = String(picked.renderedText || picked.text || picked.title || "");
    const bodyText = baseText
      .replace(/{LOCAL}/gi, locLabel)
      .replace(/{bounty}|{cartaz}/gi, bountyLabel);
    const choices = (picked.choices || []).map((ch) => {
      const mapped = { ...ch };
      const winBounty = ch?.questCombat?.onWin?.questRewards?.bountyAdd || ch?.questRewards?.bountyAdd || 0;
      if (winBounty && !mapped.endgameHook) {
        mapped.endgameHook = { bountyAdd: winBounty, ach: "cpjaur_hounds" };
      }
      return mapped;
    });
    return {
      ...picked,
      id: picked.id,
      npcName: `${picked.npcName || "Caçada CPJAUR"} (Cartaz: ${bountyLabel})`,
      renderedText: picked.title ? `<b>${picked.title}</b><br/><br/>${bodyText}` : bodyText,
      choices
    };
  }
  function buildDataAndDevilsEvent(state) {
    const eg = ensureEndgameState(state);
    eg.devilsTriggered = true;
    return {
      id: `ev_data_devils_${state.cycle || state.day}`,
      npcName: "🎲 Operação Dados & Diabos",
      renderedText: `🎲 [OPERAÇÃO DADOS & DIABOS] No seu momento mais crítico, o tempo congela em chamas douradas e carmesins. Duas presenças colossais surgem diante de você: Rafael (O Novo Diabo) sorri estendendo um contrato de sangue, enquanto O Maioral (o Viltrumita desertor da CPJAUR) cruza os braços oferecendo outra saída — e um transmissor da CPJAUR pisca com uma oferta de anistia.`,
      choices: [
        {
          label: "🔥 Aceitar o Pacto Faustiano de Rafael (+28 PG, Cura Total | Preço: -22% HP Máx & Alinhamento Sombrio)",
          effects: { arcanismo: 14, atletismo: 14, saude: 45 },
          temp: { obsessao: 6, ambicao: 4 },
          endgameHook: { pact: "rafael", factionSide: "DIABO", bountyAdd: 600000, ach: "pact_devils" },
          log: "🔥 PACTO SELADO COM RAFAEL! Poder demoníaco incendiou suas veias, mas sua alma agora carrega o preço do Diabo!"
        },
        {
          label: "🦅 Aliar-se ao Maioral & D.R.A.G.O.N. (+20 Saúde, +30 Patente | Custo: -20 Uni & +300K Cartaz CPJAUR)",
          effects: { vontade: 10, amizade: 8, saude: 20, unidades: -20 },
          temp: { justica: 3 },
          endgameHook: { factionSide: "D.R.A.G.O.N.", dragonAdd: 30, bountyAdd: 300000 },
          log: "O Maioral deu um tapa firme no seu ombro: 'Boa escolha. A D.R.A.G.O.N. vai te tirar dessa inteiro.'"
        },
        {
          label: "🛰️ Aceitar o Contrato da CPJAUR (Zera Recompensa, +45 Unidades & Dados de Elite)",
          effects: { experiencia: 14, unidades: 45, saude: 18 },
          temp: { ambicao: 3 },
          endgameHook: { factionSide: "CPJAUR", bountyReset: true },
          log: "Você assinou como ativo cooperativo da CPJAUR — sua ficha criminal foi limpa por enquanto (+45 Uni)."
        },
        {
          label: "⚔️ Recusar todos eles e confiar apenas na própria força (+14 Vontade)",
          effects: { vontade: 14, saude: 12 },
          temp: { justica: 2 },
          log: "Você virou as costas para Diabos, CPJAUR e Generais — seu destino pertence só a você!"
        }
      ]
    };
  }

  // Distribui as 4 Joias Multiversais em 4 das 9 zonas ao entrar na Guerra
  function initWarJewels(state) {
    const eg = ensureEndgameState(state);
    if (eg.jewelsMap) return state;
    const map = state.adventureMap || state.mapAreas || [];
    const zoneNames = map.map((z) => z.name);
    const shuffled = zoneNames.slice().sort(() => Math.random() - 0.5);
    eg.jewelsMap = JEWEL_DEFS.map((j, idx) => ({
      id: j.id,
      name: j.name,
      icon: j.icon,
      color: j.color,
      zone: shuffled[idx] || zoneNames[idx % Math.max(1, zoneNames.length)],
      progress: 0, // 0, 1, 2 -> 3 = Coletada!
      discovered: false, info: 0,
      claimed: false,
      lost: false
    }));
    return state;
  }

  // Marca Joias como PERDIDAS se a zona onde estavam colapsou!
  function syncLostJewels(state) {
    const eg = ensureEndgameState(state);
    if (!eg?.jewelsMap) return;
    const collapsedNames = new Set((state.adventureMap || state.mapAreas || []).filter((z) => z.collapsed).map((z) => z.name));
    eg.jewelsMap.forEach((jm) => {
      if (!jm.claimed && !jm.lost && collapsedNames.has(jm.zone)) {
        jm.lost = true;
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Dia ${state.day || 1}`,
          text: `💔 [JOIA PERDIDA NO COLAPSO!] ${jm.icon} ${jm.name} foi engolida quando ${jm.zone} colapsou!`,
          chips: ["Joia Perdida"]
        });
      }
    });
  }

  // Mini-gameplay / Micro-Quest de 3 passos para conquistar uma Joia na zona atual!
  function startJewelMicroStep(state, jewelId) {
    const eg = ensureEndgameState(state);
    const jm = (eg.jewelsMap || []).find((x) => x.id === jewelId && !x.claimed && !x.lost);
    const def = JEWEL_DEFS.find((d) => d.id === jewelId);
    if (!jm || !def) return { ok: false, msg: "Joia indisponível." };
    if (jm.zone !== state.currentZone) return { ok: false, msg: `Você precisa estar em ${jm.zone} para prosseguir com ${jm.name}.` };

    const stepNum = (jm.progress || 0) + 1;
    const myStat = state.stats?.[def.stat] || 20;
    const req = 28 + stepNum * 14;
    const good = myStat >= req;

    state.pendingEvent = {
      id: `ev_jewel_${jewelId}_${stepNum}`,
      npcName: `${def.icon} Micro-Quest: ${def.name} (${stepNum}/3)`,
      renderedText: `[JOIA MULTIVERSAL ${stepNum}/3 • ${def.name}] ${def.steps[stepNum - 1]} (Teste de ${def.statLbl}: ${myStat}/${req})`,
      choices: [
        {
          label: `✦ Canalizar ${def.statLbl} para avançar (${good ? "Alta chance" : "Risco de choque -16% HP"})`,
          effects: good ? { [def.stat]: 6, vontade: 4 } : { [def.stat]: 4, saude: -14 },
          jewelAdvance: { jewelId, success: true },
          log: stepNum >= 3
            ? `👑 VOCÊ CONQUISTOU A ${def.name.toUpperCase()}! Seu poder multiversal disparou!`
            : `Você avançou na sintonia com a ${def.name} (${stepNum}/3)!`
        },
        {
          label: "💎 Estabilizar o fluxo gastando 20 Unidades (Avanço seguro)",
          effects: { unidades: -20 },
          jewelAdvance: { jewelId, success: true },
          log: stepNum >= 3
            ? `👑 Usando catalisadores, você selou e conquistou a ${def.name.toUpperCase()}!`
            : `Catalisadores estabilizaram a anomalia (${stepNum}/3)!`
        }
      ]
    };
    return { ok: true };
  }

  // NPCs também podem encontrar/coletar Joias ou uma Joia pode despawnar de volta ao Nexus!
  function tickNpcJewelsAndDespawn(state) {
    const eg = ensureEndgameState(state);
    if (!eg?.jewelsMap) return;
    const aliveRivals = (state.rivals || []).filter((r) => r.alive && !r.surrendered);

    eg.jewelsMap.forEach((jm) => {
      if (jm.claimed || jm.lost || jm.despawned || jm.claimedBy) return;
      // 1) Chance de um NPC na mesma zona (ou explorando) reivindicar a Joia!
      const npcHere = aliveRivals.find((r) => r.zone === jm.zone);
      if (npcHere && (state.day || 1) >= 3 && Math.random() < 0.06) {
        jm.claimedBy = npcHere.name;
        jm.claimedById = npcHere.id;
        const def = JEWEL_DEFS.find((d) => d.id === jm.id);
        npcHere.items = npcHere.items || [];
        if (def?.item) {
          npcHere.items.push({ ...def.item });
          if (npcHere.fighter) npcHere.fighter.pg = (npcHere.fighter.pg || 50) + (def.item.pg || 18);
        }
        const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(npcHere) : npcHere.name;
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Dia ${state.day || 1}`,
          text: `💎 [JOIA REIVINDICADA POR RIVAL!] ${lbl} encontrou e absorveu ${jm.icon} ${jm.name} em ${jm.zone}! (Derrote-o para saquear a Joia!)`,
          chips: ["Joia com Rival", jm.name]
        });
        return;
      }
      // 2) Pequena chance (6% por dia após o Dia 3) da Joia despawnar para o Nexus!
      if ((state.day || 1) >= 6 && Math.random() < 0.025) {
        jm.despawned = true;
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Dia ${state.day || 1}`,
          text: `🌀 [JOIA DESPAWNADA!] ${jm.icon} ${jm.name} rasgou o ar em ${jm.zone} e desapareceu de volta para o Universo Nexus!`,
          chips: ["Joia Despawnada"]
        });
      }
    });
  }

  // Registra cadáver loteável no local exato da morte (pode vir com itens reais do rival ou SEM ITEM!)
  function registerCorpse(state, rival, killedByPlayer = false) {
    if (!state || !rival) return null;
    const eg = ensureEndgameState(state);
    if ((eg.corpses = Array.isArray(eg.corpses) ? eg.corpses : []).some((c) => c.id === rival.id)) return eg.corpses.find((c) => c.id === rival.id);

    const items = [];
    // Se o rival tinha itens próprios (incluindo Joias que ele pegou!), eles vão para o cadáver!
    if (Array.isArray(rival.items) && rival.items.length) {
      rival.items.forEach((it) => items.push({ ...it }));
    } else if (Math.random() < 0.72) {
      // 72% de chance de ter 1 item equipável; 28% de estar sem item!
      const pool = (window.MVLife._PACK_D?.items || []).slice();
      if (pool.length) items.push({ ...pick(pool) });
    }

    const entry = {
      id: rival.id,
      name: rival.name,
      zone: rival.zone || state.currentZone,
      potential: rival.potential || "B",
      items,
      looted: false
    };
    eg.corpses.push(entry);
    if (killedByPlayer) {
      eg.pendingKillLoot = { corpseId: entry.id, enemyName: entry.name };
    }
    return entry;
  }

  // Roubo de Cadáver: EXIGE ESTAR NO MESMO LOCAL! Permite escolher item ou ver que está sem item.
  function lootCorpse(state, corpseId, itemIdx = 0) {
    const eg = ensureEndgameState(state);
    const c = (eg.corpses || []).find((x) => x.id === corpseId);
    if (!c) return { ok: false, msg: "Cadáver não encontrado." };
    if (c.zone !== state.currentZone) {
      return { ok: false, msg: `Você precisa estar em ${c.zone} para vasculhar o cadáver de ${c.name} (você está em ${state.currentZone}).` };
    }
    if (c.looted || !Array.isArray(c.items) || !c.items.length) {
      c.looted = true;
      return { ok: false, emptyCorpse: true, msg: `Você vasculhou o corpo de ${c.name}, mas ele não carregava nenhum item útil (cadáver vazio).` };
    }
    const chosenItem = c.items[itemIdx] || c.items[0];
    const cap = getItemCap(state.potential);
    const inv = state.acquiredItems || [];
    if (inv.length >= cap) {
      eg.pendingSwapItem = { corpseId, itemIdx, item: chosenItem, sourceLabel: `Cadáver de ${c.name}` };
      return { ok: false, needSwapModal: true };
    }
    return equipLootedItem(state, corpseId, -1, itemIdx);
  }

  function equipLootedItem(state, corpseId, replaceIdx = -1, itemIdx = 0) {
    const eg = ensureEndgameState(state);
    const c = (eg.corpses || []).find((x) => x.id === corpseId);
    const it = (c?.items?.[itemIdx]) || eg.pendingSwapItem?.item;
    if (!it) return { ok: false, msg: "Item indisponível." };

    state.acquiredItems = state.acquiredItems || [];
    let swapTxt = "";
    if (replaceIdx >= 0 && state.acquiredItems[replaceIdx]) {
      const old = state.acquiredItems[replaceIdx];
      swapTxt = ` (substituiu ${old.name})`;
      state.acquiredItems[replaceIdx] = it;
    } else {
      state.acquiredItems.push(it);
    }

    // Se o item saqueado for uma das 4 Joias Multiversais, transfere a posse para o jogador!
    const jewelMatch = JEWEL_DEFS.find((j) => j.item?.id === it.id);
    if (jewelMatch && eg.jewelsMap) {
      const jm = eg.jewelsMap.find((x) => x.id === jewelMatch.id);
      if (jm) { jm.claimed = true; jm.claimedBy = null; }
      if (!eg.jewelsOwned.includes(jewelMatch.id)) eg.jewelsOwned.push(jewelMatch.id);
    }

    if (c) {
      c.items.splice(itemIdx, 1);
      if (!c.items.length) c.looted = true;
    }
    eg.pendingSwapItem = null;
    eg.pendingKillLoot = null;

    if (state.fighter) {
      if (it.pg) state.fighter.pg = (state.fighter.pg || 40) + it.pg;
      if (it.def) state.fighter.defense = (state.fighter.defense || 0) + it.def;
      if (it.hp) { state.fighter.hpMax += it.hp; state.fighter.hp = Math.max(5, state.fighter.hp + Math.max(0, it.hp)); }
      if (it.nx) { state.fighter.nexusMax += it.nx; state.fighter.nexus = Math.min(state.fighter.nexusMax, state.fighter.nexus + it.nx); }
    }
    window.MVLife?.Meta?.unlockAchievement?.("corpse_looter", state.achievementsUnlocked);
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Dia ${state.day || 1}`,
      text: `💀 [Cadáver Saqueado em ${state.currentZone}] Você pegou ${it.icon || "🎒"} ${it.name} (Rank ${it.rarity || "A"})${swapTxt}!`,
      chips: [`Loot: ${it.name}`]
    });
    return { ok: true };
  }

  // Destruidores de Sistemas Comunitários (Local + data/community-destroyers.json — Zero Supabase!)
  const LS_CUSTOM_DEST = "mv_life_custom_destroyers_v1";
  function getAllCommunityDestroyers() {
    const siteList = Array.isArray(window.MVLife._COMM_DESTROYERS) ? window.MVLife._COMM_DESTROYERS : [];
    const localList = loadJSON(LS_CUSTOM_DEST, []).map((x) => ({ ...x, _local: true }));
    return [...localList, ...siteList];
  }

  function exportRunAsDestroyer(state) {
    if (!state) return null;
    const entry = {
      id: "dest_" + Date.now(),
      name: state.name || "Anomalia",
      owner: (loadJSON("mv_life_player_profile_v1", {})?.name) || state.name || "Jogador",
      originId: state.originId || "humano",
      classId: state.classId || "vanguarda",
      potential: ["S", "SS", "MV"].includes(state.potential) ? state.potential : "S",
      avatarUrl: (state.avatarUrl && /^https?:\/\//i.test(state.avatarUrl)) ? state.avatarUrl : "",
      personalityId: "orgulhoso",
      stats: { ...(state.stats || {}) },
      title: state.epilogue?.title || "Destruidor da Comunidade"
    };
    const list = loadJSON(LS_CUSTOM_DEST, []);
    list.unshift(entry);
    if (list.length > 12) list.length = 12;
    saveJSON(LS_CUSTOM_DEST, list);
    return entry;
  }

  function importCommunityDestroyerJson(rawStr) {
    try {
      const obj = JSON.parse(rawStr);
      const arr = Array.isArray(obj) ? obj : (Array.isArray(obj.destroyers) ? obj.destroyers : [obj]);
      const valid = arr.filter((x) => x && x.name && x.originId);
      if (!valid.length) return { ok: false, msg: "Formato de Destruidor inválido." };
      const list = loadJSON(LS_CUSTOM_DEST, []);
      valid.forEach((v) => {
        if (!list.some((x) => x.id === v.id)) list.unshift(v);
      });
      saveJSON(LS_CUSTOM_DEST, list);
      return { ok: true, entry: valid[0] };
    } catch (err) {
      return { ok: false, msg: err.message };
    }
  }

  // Blocos extras do Epílogo: Destino das 4 Joias + Destino dos Competidores (como cada um morreu ou se rendeu!)
  function buildJewelsAndCasualtiesEpilogueHtml(state) {
    const eg = ensureEndgameState(state);
    const jMap = eg?.jewelsMap || [];
    const ownedCount = (eg?.jewelsOwned || []).length;
    const ownedIds = (eg?.jewelsOwned || []).map((x) => (typeof x === "string" ? x : x?.id)).filter(Boolean);
    const tObj = state?.temperament || {};
    const domTemp = Object.entries(tObj).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0]?.[0] || "justica";
    let crownVerdict = "🌌 A Coroa de Karsus permaneceu fragmentada — parte das Joias se perdeu no colapso ou retornou ao Universo Nexus.";
    if (ownedCount >= 4) {
      const fullByTemp = {
        ambicao: "👑 [Coroa Completa • Soberania] Você fundiu as 4 Joias e impôs uma nova ordem absoluta sobre a Dimensão X.",
        justica: "⚖️ [Coroa Completa • Equilíbrio] Com as 4 Joias reunidas, você quebrou as correntes do Lobby e reescreveu as leis do Nexus.",
        compaixao: "🕊️ [Coroa Completa • Redenção] Você usou a Coroa de Karsus para curar as cicatrizes da guerra e abrir portais de volta para casa.",
        obsessao: "🔥 [Coroa Completa • Ascensão] A Coroa despertou além dos limites mortais — seu nome ecoa como uma anomalia divina no Multiverso."
      };
      crownVerdict = fullByTemp[domTemp] || fullByTemp.justica;
    } else if (ownedCount === 3) {
      crownVerdict = "⚡ [3/4 Joias • Quase Divindade] A Coroa quase se completou em suas mãos — a Joia faltante tornou-se a maior lenda caçada da próxima era.";
    } else if (ownedCount === 2) {
      crownVerdict = "💎 [2/4 Joias • Eixo de Poder] Duas Joias ressoaram em sincronia sob seu controle, criando um território intocável pela CPJAUR.";
    } else if (ownedCount === 1) {
      const singleMap = {
        jewel_eternity: "⏳ [Joia da Eternidade] Guardião do tempo fragmentado — você viveu décadas extras observando o destino da Dimensão X.",
        jewel_matter: "🪨 [Joia da Matéria] Arquiteto indomável — sua forja e fortalezas redefiniram o equilíbrio militar do continente.",
        jewel_energy: "⚡ [Joia da Energia] Portador da Raiz — nenhum muro ou bloqueio da CPJAUR jamais conseguiu conter seus passos.",
        jewel_reality: "🌟 [Joia da Realidade] Tecelão do Desejo — você remodelou paisagens inteiras e deixou marcas permanentes na realidade."
      };
      crownVerdict = singleMap[ownedIds[0]] || "💎 [1/4 Joia] Uma única Joia Multiversal bastou para transformar seu nome em mito.";
    } else if (jMap.some((j) => j.claimedBy)) {
      crownVerdict = "⚠️ A Coroa nunca se reuniu — fragmentos terminaram divididos entre sobreviventes da guerra.";
    }

    const jewelRows = jMap.length ? jMap.map((j) => {
      const st = j.claimed ? "✔ Com você" : (j.claimedBy ? `⚠️ Levada por ${j.claimedBy}` : (j.despawned ? "🌀 Despawnou para o Nexus" : (j.lost ? `💔 Perdida no colapso de ${j.zone}` : `📍 Abandonada em ${j.zone}`)));
      return `<div style="font-size:12px;color:#e2e8f0;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">${j.icon} <b>${j.name}</b> — <span style="color:var(--gold);">${st}</span></div>`;
    }).join("") : "";

    const questEpHtml = window.MVLife?.Quests?.buildQuestEpiloguesHtml ? window.MVLife.Quests.buildQuestEpiloguesHtml(state) : "";

    // Bloco acumulado: Quests Teia + Finais Especiais + Condensador (D.R.A.G.O.N. × CPJAUR)
    const cond = window.MVLife?.EventDirector?.evaluateCondenser?.(state)?.cpjaur_vs_dragon || null;
    const condLabels = {
      estrela_esperanca: "🌟 Estrela da Esperança — A D.R.A.G.O.N. e os Arcanos viraram a guerra contra a CPJAUR.",
      cpjaur_recua_nexus: "🦅 Recuo da CPJAUR — A resistência forçou a CPJAUR a ceder setores no Nexus.",
      dragon_cai: "🚨 Queda da D.R.A.G.O.N. — A CPJAUR esmagou a resistência e consolidou o controle.",
      traicao_dragon: "🗡️ Traição na Resistência — Suas ações racharam a D.R.A.G.O.N. por dentro.",
      equilibrio: "⚖️ Guerra Fria — D.R.A.G.O.N. e CPJAUR seguem em impasse tenso pela Dimensão X."
    };
    const qDoneEntries = Object.entries(state?.questState?.completed || {});
    const qActiveId = state?.questState?.activeId || null;
    const unlockedEnds = Array.isArray(state?.epilogueV3?.unlockedEndings) ? state.epilogueV3.unlockedEndings : [];
    const isDeadRun = Boolean(state?.epilogueV3?.posthumous || state?.dead || state?.deathCause || (state?.stats?.saude <= 0));

    let arcsRows = qDoneEntries.map(([qid, info]) =>
      `<div style="font-size:12px;color:#e2e8f0;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">🕸️ <b>${info?.label || qid}</b> <span style="color:#94a3b8;">(rota: ${info?.route || "concluída"})</span></div>`
    ).join("");
    if (qActiveId && !state?.questState?.completed?.[qActiveId]) {
      arcsRows += `<div style="font-size:12px;color:#cbd5e1;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">⏳ <b>Arco em andamento (${String(qActiveId).replace(/^q\d+_/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())})</b> — <span style="color:#fbbf24;">${isDeadRun ? "interrompido pela morte" : "ecoa além do fim da run"}</span></div>`;
    }
    unlockedEnds.forEach((ue) => {
      arcsRows += `<div style="font-size:12px;color:#fde68a;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">🏅 <b>${ue.title}</b>${ue.desc ? ` — <span style="color:#cbd5e1;">${ue.desc}</span>` : ""}</div>`;
    });

    const condenserHtml = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin:14px 0;">
        <div class="ca-box">
          <div class="ca-title">⚖️ DESTINO POLÍTICO • D.R.A.G.O.N. × CPJAUR</div>
          <p style="font-size:12.5px;color:#e2e8f0;margin:4px 0 8px;">${condLabels[cond?.outcome || "equilibrio"] || condLabels.equilibrio}</p>
          <div style="font-size:11.5px;color:#94a3b8;">Cartaz CPJAUR: <b style="color:#fda4af;">${formatBounty(eg?.bounty || 0)}</b> • Força D.R.A.G.O.N.: <b style="color:#7dd3fc;">${cond?.dragonScore ?? 0}</b> • Força CPJAUR: <b style="color:#fca5a5;">${cond?.cpjaurScore ?? 0}</b></div>
        </div>
        <div class="ca-box">
          <div class="ca-title">${isDeadRun ? "💀 LEGADO PÓSTUMO & ARCOS TOCADOS" : "📜 ARCOS & FINAIS ACUMULADOS DA RUN"}</div>
          ${arcsRows || '<div style="font-size:12px;color:#94a3b8;">Nenhum arco secundário concluído nesta run.</div>'}
        </div>
      </div>`;

    const rivals = state.rivals || [];
    const casRows = rivals.length ? rivals.map((r) => {
      const st = r.surrendered
        ? `🏳️ Rendeu-se (${r.deathCause || "sobreviveu fora do Feast"})`
        : (!r.alive
          ? `💀 Morto — ${r.deathCause || "eliminado durante a Guerra do Lobby"}`
          : `⚔️ Sobreviveu até o fim (${r.zone})`);
      return `<div style="font-size:12px;color:#cbd5e1;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);"><b>#${r.compNum || "?"} ${r.name}</b> (${String(r.classId || "").toUpperCase()} • Pot ${typeof r.potential === "object" ? (r.potential?.code || "?") : (r.potential || "?")}) — ${st}</div>`;
    }).join("") : "";

    if (!questEpHtml && !jewelRows && !casRows) return "";
    const castEpHtml = window.MVLife?.NpcCast?.buildCastEpilogueHtml ? window.MVLife.NpcCast.buildCastEpilogueHtml(state) : "";
    const nemEpHtml = window.MVLife?.Nemesis?.buildNemesisEpilogueHtml ? window.MVLife.Nemesis.buildNemesisEpilogueHtml(state) : "";
    const wpEpHtml = window.MVLife?.WorldPulse?.buildEpilogueHtml ? window.MVLife.WorldPulse.buildEpilogueHtml(state) : "";
    const bioEpHtml = window.MVLife?.LivingWorld?.buildBiographyEpilogueHtml ? window.MVLife.LivingWorld.buildBiographyEpilogueHtml(state) : "";
    return `
      ${castEpHtml}
      ${nemEpHtml}
      ${wpEpHtml}
      ${bioEpHtml}
      ${condenserHtml}
      ${questEpHtml}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin:14px 0;">
        ${jewelRows ? `<div class="ca-box"><div class="ca-title">💎 DESTINO DAS 4 JOIAS MULTIVERSAIS</div><p style="color:#fde68a;margin-bottom:6px;">${crownVerdict}</p>${jewelRows}</div>` : ""}
        ${casRows ? `<div class="ca-box"><div class="ca-title">📜 DESTINO DOS COMPETIDORES DA GUERRA</div>${casRows}</div>` : ""}
      </div>`;
  }

  // Heranças Persistentes de Vidas Passadas (Relíquias Nomeadas + Traços de Legado por Álbum)
  function saveLegacyRelicFromRun(state) {
    if (!state || window.MVLife._SIM_MODE) return;
    const list = loadJSON(LS_LEGACY_RELICS, []);
    const bestItem = (state.acquiredItems || [])[0];
    const relic = {
      id: "leg_" + Date.now(),
      ownerName: state.name,
      name: `Herança de ${state.name}: ${bestItem ? bestItem.name : "Eco da Dimensão X"}`,
      icon: "🏛️",
      rarity: state.potential || "A",
      universe: "Vida Passada",
      pg: Math.min(18, Math.max(9, (bestItem?.pg || 10) + 2)),
      def: Math.min(10, Math.max(4, (bestItem?.def || 4) + 1)),
      nx: 14,
      desc: `Relíquia nomeada deixada por ${state.name} (${String(state.classId || "herói").toUpperCase()} • Pot ${state.potential}) em uma vida anterior.`
    };
    list.unshift(relic);
    if (list.length > 10) list.length = 10;
    saveJSON(LS_LEGACY_RELICS, list);
  }

  function getUnlockedLegacyTraits() {
    const unlockedCount = Object.keys(window.MVLife?.Quests?.getUnlockedEndings?.() || {}).length;
    const traits = [];
    if (unlockedCount >= 1) traits.push({ id: "lt_echo", title: "Eco de Memória (1+ Final)", name: "Eco de Memória (1+ Final)",     desc: "+6 Experiência e +10 Unidades iniciais." });
    if (unlockedCount >= 3) traits.push({ id: "lt_veteran", title: "Sangue Veterano (3+ Finais)", name: "Sangue Veterano (3+ Finais)",   desc: "+6 Atletismo e +6 Arcanismo iniciais." });
    if (unlockedCount >= 6) traits.push({ id: "lt_favored", title: "Olhar do Guia (6+ Finais)", name: "Olhar do Guia (6+ Finais)",     desc: "+8 Vontade e +10 Amizade iniciais." });
    if (unlockedCount >= 10)traits.push({ id: "lt_karsus", title: "Centelha de Karsus (10+ Finais)", name: "Centelha de Karsus (10+ Finais)", desc: "+6 em todos os atributos iniciais!" });
    return traits;
  }

  function awakenTarotIfEligible(state) {
    const eg = ensureEndgameState(state);
    if (eg.tarotCard) return eg.tarotCard;
    const t = state.temperament || {};
    const sorted = Object.entries(t).sort((a, b) => (b[1] || 0) - (a[1] || 0));
    const topKey = sorted[0]?.[0];
    const topVal = sorted[0]?.[1] || 0;
    if (topVal >= 8 || eg.jewelsOwned.length >= 2 || state.defeatedSystemDestroyer) {
      const card = TAROT_CARDS.find((c) => c.align === topKey) || TAROT_CARDS[4];
      eg.tarotCard = card;
      window.MVLife?.Meta?.unlockAchievement?.("tarot_arcano", state.achievementsUnlocked);
      return card;
    }
    return null;
  }

  // ======================== GERADOR DE "CARD DA LENDA" (PNG 1080x620 VIA <CANVAS> NATIVO PARA DISCORD) ========================
  async function generateLegendCardDataUrl(state) {
    const cv = document.createElement("canvas");
    cv.width = 1080;
    cv.height = 620;
    const ctx = cv.getContext("2d");

    const eg = ensureEndgameState(state);
    const syns = detectSynergies(state);
    const dr = getDragonRankObj(eg.dragonPts);
    const tarot = eg.tarotCard || awakenTarotIfEligible(state);
    const topBond = (state.worldBonds || []).find((b) => b.relationType === "amante") || (state.worldBonds || [])[0];
    const endingTitle = state.epilogueV3?.finalEnding?.title || state.epilogue?.title || state.questState?.epilogue?.finalTitle || "Lenda da Dimensão X";

    // Fundo Cyberpunk-Ouro
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 620);
    bgGrad.addColorStop(0, "#050a18");
    bgGrad.addColorStop(0.55, "#0b1730");
    bgGrad.addColorStop(1, "#040712");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 620);

    // Grade sutil
    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x < 1080; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 620); ctx.stroke(); }
    for (let y = 0; y < 620; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1080, y); ctx.stroke(); }

    // Moldura dourada
    ctx.strokeStyle = "#e8b95a";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 1044, 584);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(26, 26, 1028, 568);

    // Header
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("MULTIVERSUS LIFE  •  CARD DA LENDA", 48, 62);
    ctx.fillStyle = "#e8b95a";
    ctx.textAlign = "right";
    ctx.fillText(`POTENCIAL ${state.potential || "B"}  •  NÍVEL ${state.lobbyLevel || 1}`, 1032, 62);
    ctx.textAlign = "left";

    // Avatar ou Brasão (com proteção contra CORS taint!)
    const drawCrest = () => {
      ctx.fillStyle = "#0e1d3b";
      ctx.fillRect(48, 86, 148, 148);
      ctx.strokeStyle = "#e8b95a";
      ctx.lineWidth = 3;
      ctx.strokeRect(48, 86, 148, 148);
      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 68px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((state.name || "M").trim().charAt(0).toUpperCase(), 122, 182);
      ctx.textAlign = "left";
    };
    if (state.avatarUrl && /^https?:\/\//i.test(state.avatarUrl)) {
      try {
        const img = await new Promise((res, rej) => {
          const im = new Image();
          im.crossOrigin = "anonymous";
          im.onload = () => res(im);
          im.onerror = rej;
          im.src = state.avatarUrl;
        });
        ctx.drawImage(img, 48, 86, 148, 148);
        ctx.strokeStyle = "#e8b95a";
        ctx.lineWidth = 3;
        ctx.strokeRect(48, 86, 148, 148);
        // Testa se o canvas não sofreu taint
        cv.toDataURL("image/png");
      } catch {
        drawCrest();
      }
    } else {
      drawCrest();
    }

    // Identidade
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 38px sans-serif";
    ctx.fillText(String(state.name || "Viajante").slice(0, 26), 218, 130);

    ctx.fillStyle = "#93c5fd";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(`${String(state.originId || "Humano").toUpperCase()}  •  ${String(state.classId || "Aventureiro").toUpperCase()}  •  ${state.age || 18} ANOS`, 218, 162);

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(`Cartaz CPJAUR: ${formatBounty(eg.bounty)}   |   D.R.A.G.O.N.: ${dr.name}`, 218, 194);

    if (tarot) {
      ctx.fillStyle = "#d8b4fe";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(`🃏 Arcano do Tarô: ${tarot.name}`, 218, 224);
    }

    // Caixa do Final Desbloqueado
    ctx.fillStyle = "rgba(232, 185, 90, 0.14)";
    ctx.fillRect(48, 256, 984, 72);
    ctx.strokeStyle = "rgba(232, 185, 90, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(48, 256, 984, 72);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText("FINAL DESBLOQUEADO", 68, 280);
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(String(endingTitle).slice(0, 56), 68, 312);

    // Coluna Esquerda: Build & Sinergias
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("SINERGIAS & BUILD", 48, 362);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "15px sans-serif";
    const synTxt = syns.length ? syns.map((s) => `${s.icon} ${s.name}`).slice(0, 3).join(" • ") : "Build Clássica";
    ctx.fillText("Sinergias: " + synTxt.slice(0, 60), 48, 390);
    const actTxt = (state.acquiredActives || []).slice(0, 3).map((a) => `${a.name} (${a.rank || "B"})`).join(", ") || "Nenhuma";
    ctx.fillText("Ativas: " + actTxt.slice(0, 62), 48, 420);
    const itTxt = (state.acquiredItems || []).slice(0, 3).map((i) => `${i.name} (${i.rarity || "B"})`).join(", ") || "Nenhum";
    ctx.fillText("Itens: " + itTxt.slice(0, 64), 48, 450);

    // Coluna Direita: Vínculo & Feitos
    ctx.fillStyle = "#f472b6";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("VÍNCULOS & FEITOS LENDÁRIOS", 580, 362);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "15px sans-serif";
    ctx.fillText("Vínculo Principal: " + (topBond ? `${topBond.name} (${topBond.relationType})` : "Lobo Solitário"), 580, 390);
    const feats = [];
    if (state.defeatedSystemDestroyer) feats.push("💥 Derrotou o Destruidor de Sistemas");
    if (eg.jewelsOwned.length) feats.push(`💎 ${eg.jewelsOwned.length}/4 Joias Multiversais`);
    if (state.pveWorld?.bossKilled) feats.push("☠️ Abateu o Boss do Lobby");
    if (eg.pactTaken) feats.push("🎲 Pactuário de Dados & Diabos");
    if (!feats.length) feats.push("✦ Sobrevivente da Dimensão X");
    feats.slice(0, 3).forEach((ft, idx) => ctx.fillText(ft, 580, 420 + idx * 28));

    // Barra de Stats no Rodapé
    const s = state.stats || {};
    ctx.fillStyle = "rgba(4, 8, 20, 0.85)";
    ctx.fillRect(48, 505, 984, 62);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.strokeRect(48, 505, 984, 62);
    const statPairs = [
      ["ARC", s.arcanismo || 0], ["ATL", s.atletismo || 0], ["EXP", s.experiencia || 0],
      ["VON", s.vontade || 0], ["AMI", s.amizade || 0], ["UNI", s.unidades || 0]
    ];
    statPairs.forEach(([k, v], i) => {
      const sx = 78 + i * 160;
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(k, sx, 528);
      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(String(v), sx, 554);
    });

    window.MVLife?.Meta?.unlockAchievement?.("legend_card", state.achievementsUnlocked);
    return cv.toDataURL("image/png");
  }

  // Painel Lateral Compacto: Cartaz CPJAUR + Patente D.R.A.G.O.N. + Sinergias Ativas
  function buildSidebarReputationHtml(state) {
    const eg = ensureEndgameState(state);
    if (!eg) return "";
    const dr = getDragonRankObj(eg.dragonPts);
    const syns = detectSynergies(state);
    const cap = getItemCap(state.potential);
    const curItems = (state.acquiredItems || []).length;

    return `
      <div class="side-card" style="border-color:rgba(232,185,90,0.34);">
        <h4>🛰️ STATUS MULTIVERSAL &amp; SINERGIAS</h4>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
          <div class="eg-mini-box">
            <small>CARTAZ CPJAUR</small>
            <strong style="color:${eg.bounty >= 250000 ? "#fb7185" : "#fef3c7"};">${formatBounty(eg.bounty)}</strong>
          </div>
          <div class="eg-mini-box">
            <small>D.R.A.G.O.N.</small>
            <strong style="color:${dr.color};">${dr.icon} ${dr.name}</strong>
          </div>
        </div>
        <div style="font-size:10.5px;color:#94a3b8;margin-bottom:6px;">
          Inventário: <b style="color:#f8fafc;">${curItems}/${cap} slots</b> (Potencial ${state.potential || "B"})
          ${eg.factionSide ? ` • Lado: <b style="color:var(--gold);">${eg.factionSide}</b>` : ""}
        </div>
        ${syns.length
          ? `<div class="ar-pills">${syns.map((s) => `<span class="ar-pill spec" title="${s.transform}: ${s.reqDesc}">${s.icon} ${s.name}</span>`).join("")}</div>`
          : `<div style="font-size:10.5px;color:#64748b;">Nenhuma sinergia desperta ainda (combine Eco, Treino e Alinhamento!).</div>`}
      </div>`;
  }

  // Painel na Guerra: 4 Joias Multiversais + Saque de Cadáveres + Operação Dados & Diabos
  function buildWarEndgameDashboardHtml(state) {
    if (!state || state.phase === "cycles" || (state.warPeriod === "dia0" && !state.warTutorialDone)) return "";
    initWarJewels(state);
    syncLostJewels(state);
    const eg = ensureEndgameState(state);

    const visibleJewels = (eg.jewelsMap || []).filter((jm) => jm.claimed || jm.lost || jm.despawned || jm.discovered || jm.zone === state.currentZone);
    // Se o jogador entrou na zona de uma Joia, ele sente a distorção e a descobre!
    visibleJewels.forEach((jm) => { if (jm.zone === state.currentZone && !jm.discovered) { jm.discovered = true; jm.info = Math.max(jm.info || 0, 50); } });
    const jewelCards = visibleJewels.length ? visibleJewels.map((jm) => {
      const isHere = jm.zone === state.currentZone && !jm.claimed && !jm.lost && !jm.despawned && !jm.claimedBy;
      const stTxt = jm.claimed ? "✔ CONQUISTADA" : (jm.claimedBy ? `⚠️ COM ${jm.claimedBy}` : (jm.despawned ? "🌀 DESPAWNADA" : (jm.lost ? "💔 PERDIDA NO COLAPSO" : `📍 ${jm.zone} (${jm.progress}/3)`)));
      return `<div class="eg-jewel-card ${jm.claimed ? "owned" : (jm.lost ? "lost" : "")}" style="border-left-color:${jm.color};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="font-size:11.5px;color:#f8fafc;">${jm.icon} ${jm.name}</strong>
          <small style="color:${jm.claimed ? "#86efac" : (jm.lost ? "#fb7185" : "#fde68a")};">${stTxt}</small>
        </div>
        ${isHere ? `<button type="button" class="bond-mini-btn" style="margin-top:5px;border-color:${jm.color};color:#fff;" data-jewel-step="${jm.id}">✦ Investigar / Sintonizar Joia (${jm.progress}/3)</button>` : ""}
      </div>`;
    }).join("") : '<div style="font-size:11.5px;color:#94a3b8;padding:8px;">🔍 Nenhuma Joia Multiversal rastreada ainda. Use <b>Investigar Pistas</b> durante a Manhã ou explore os setores do Lobby para detectar anomalias!</div>';

    const allCorpses = eg.corpses || [];
    const corpsesHtml = allCorpses.length
      ? allCorpses.map((c) => {
          const sameZone = c.zone === state.currentZone;
          const cnt = Array.isArray(c.items) ? c.items.length : 0;
          const statusLine = c.looted ? "Já vasculhado (sem itens)" : (sameZone ? (cnt ? `📍 Aqui (${cnt} item(s) — clique p/ abrir)` : "📍 Aqui (clique p/ vasculhar)") : `📍 Em ${c.zone} (vá até lá p/ saquear)`);
          return `
          <div class="intel-r-row">
            <div>
              <strong style="font-size:11.5px;color:#fda4af;">💀 Cadáver de ${c.name}</strong>
              <div style="font-size:10px;color:#94a3b8;">${statusLine}</div>
            </div>
            <button type="button" class="bond-mini-btn" data-open-corpse="${c.id}" ${sameZone && !c.looted ? "" : "disabled"}>${c.looted ? "Vazio" : (sameZone ? "🎒 Abrir" : "Longe")}</button>
          </div>`;
        }).join("")
      : `<div style="font-size:11px;color:#64748b;">Nenhum cadáver registrado no mapa ainda.</div>`;

    const daysLeft = Math.max(0, (state.totalDays || 9) - (state.day || 1));
    const canOfferDevils = !eg.devilsTriggered && (daysLeft <= 3 || (state.fighter && state.fighter.hp / Math.max(1, state.fighter.hpMax) < 0.35));

    return `
      <div class="ca-panel" style="border-color:rgba(192,132,252,0.45);">
        <div class="ca-head">
          <strong style="color:#d8b4fe;">💎 AS 4 JOIAS MULTIVERSAIS &amp; SAQUE DE CADÁVERES</strong>
          <small style="color:var(--gold);">Joias Reunidas: <b>${eg.jewelsOwned.length}/4</b></small>
        </div>
        <div class="intel-grid" style="margin-bottom:10px;">${jewelCards}</div>
        <div style="font-size:11px;color:#fda4af;font-weight:700;margin-bottom:5px;">💀 Cadáveres no Mapa (Slots: ${(state.acquiredItems || []).length}/${getItemCap(state.potential)}):</div>
        <div class="intel-grid">${corpsesHtml}</div>
        ${canOfferDevils ? `<button type="button" id="btn-trigger-devils" class="btn btn-rose" style="margin-top:10px;width:100%;">🎲 Sinal Anômalo Detectado: Abrir Operação Dados &amp; Diabos</button>` : ""}
      </div>`;
  }


  function investigateJewelClue(state) {
    initWarJewels(state);
    const eg = ensureEndgameState(state);
    const hidden = (eg.jewelsMap || []).filter((j) => !j.claimed && !j.lost && !j.despawned && !j.claimedBy && (!j.discovered || (j.info || 0) < 100));
    if (!hidden.length) return null;
    const jm = hidden.find((j) => j.zone === state.currentZone) || pick(hidden);
    jm.info = Math.min(100, (jm.info || 0) + rnd(35, 50));
    if (jm.info >= 35) jm.discovered = true;
    const locMsg = jm.info >= 65 ? `Localização confirmada em ${jm.zone}!` : `Rumor detectado — continue investigando para cravar o setor!`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Dia ${state.day || 1}`,
      text: `💎 [Pista de Joia Multiversal] Seus sensores captaram ecos da ${jm.icon} ${jm.name} (${jm.info}% Info). ${locMsg}`,
      chips: ["Joia Rastreada", `${jm.info}%`]
    });
    return jm;
  }

  return {
    investigateJewelClue, getItemCap, getDragonRankObj, formatBounty, SYNERGY_DEFS, JEWEL_DEFS, TAROT_CARDS,
    ensureEndgameState, detectSynergies, recordReputation, buildCpjaurHoundsEvent,
    buildDataAndDevilsEvent, initWarJewels, syncLostJewels, startJewelMicroStep,
    tickNpcJewelsAndDespawn, registerCorpse, lootCorpse, equipLootedItem, getAllCommunityDestroyers, exportRunAsDestroyer, importCommunityDestroyerJson, buildJewelsAndCasualtiesEpilogueHtml, saveLegacyRelicFromRun,
    getUnlockedLegacyTraits, awakenTarotIfEligible, generateLegendCardDataUrl,
    buildSidebarReputationHtml, buildWarEndgameDashboardHtml
  };
})();

// === PATCH v2.10.3: Poderes Exclusivos das 4 Joias & Stack Coroa de Karsus ===
(() => {
  const api = window.MVLife.Endgame;
  if (!api) return;

  const JEWEL_ITEM_MAP = {
    jewel_energy: "it_jewel_energy",
    jewel_eternity: "it_jewel_eternity",
    jewel_matter: "it_jewel_matter",
    jewel_reality: "it_jewel_reality"
  };

  function getOwnedJewelIds(stateOrFighter) {
    const owned = new Set();
    const egList = stateOrFighter?.endgame?.jewelsOwned;
    if (Array.isArray(egList)) egList.forEach((id) => owned.add(id));
    const items = [
      ...(Array.isArray(stateOrFighter?.acquiredItems) ? stateOrFighter.acquiredItems : []),
      ...(Array.isArray(stateOrFighter?.items) ? stateOrFighter.items : []),
      ...(Array.isArray(stateOrFighter?.fighter?.items) ? stateOrFighter.fighter.items : [])
    ];
    items.forEach((it) => {
      const id = it?.id || "";
      for (const [jId, itId] of Object.entries(JEWEL_ITEM_MAP)) {
        if (id === itId || id === jId) owned.add(jId);
      }
    });
    return [...owned];
  }

  function hasJewel(stateOrFighter, jewelId) {
    return getOwnedJewelIds(stateOrFighter).includes(jewelId);
  }

  function getKarsusCrownTier(stateOrFighter) {
    const count = getOwnedJewelIds(stateOrFighter).length;
    if (count >= 4) return { count, tier: 4, title: "Coroa de Karsus (Completa)", pgMult: 1.65, defFlat: 38, arrowBonus: 2 };
    if (count === 3) return { count, tier: 3, title: "Trono da Fenda (3/4)", pgMult: 1.32, defFlat: 22, arrowBonus: 1 };
    if (count === 2) return { count, tier: 2, title: "Soberania Nascente (2/4)", pgMult: 1.15, defFlat: 12, arrowBonus: 0 };
    return { count, tier: count, title: count === 1 ? "Fragmento de Karsus (1/4)" : "Sem Joias", pgMult: 1, defFlat: 0, arrowBonus: 0 };
  }

  function getKarsusCombatMods(fighter) {
    return getKarsusCrownTier(fighter);
  }

  // 1) Joia da Energia: -50% custo de Nexus e teleporte livre para qualquer área aberta
  function getNexusCostMult(stateOrFighter) {
    return hasJewel(stateOrFighter, "jewel_energy") ? 0.5 : 1.0;
  }
  function canFreeTeleportWithEnergyJewel(state) {
    return hasJewel(state, "jewel_energy");
  }

  // 2) Joia da Eternidade: +1 turno extra/dia e +33% regen na passagem de tempo
  function getEternityRegenMult(state) {
    return hasJewel(state, "jewel_eternity") ? 1.33 : 1.0;
  }
  
  /* jewelDailyLockApplied */
  function _jewelDayStamp(state) {
    const d = Number(state?.day || 1);
    const cyc = Number(state?.cycle || 0);
    return (state?.phase || "life") + ":" + d + ":c" + cyc;
  }
  function _checkAndMarkDaily(state, key) {
    if (!state) return { ok: false, msg: "Estado indisponível." };
    state._jewelDailyUsed = state._jewelDailyUsed || {};
    const stamp = _jewelDayStamp(state);
    if (state._jewelDailyUsed[key] === stamp) {
      return { ok: false, msg: "Esta ação livre da Joia já foi usada hoje (" + stamp + "). Aguarde o próximo dia!" };
    }
    state._jewelDailyUsed[key] = stamp;
    return { ok: true };
  }

  function useEternityExtraTurn(state) {
    if (!state || !hasJewel(state, "jewel_eternity")) return { ok: false, msg: "Você não possui a Joia da Eternidade." };
    const lk = _checkAndMarkDaily(state, "eternity_turn");
    if (!lk.ok) return lk;
    state.endgame = state.endgame || {};
    state.endgame.eternityUsedDay = state.day;
    state.extraTurnsAvailable = (Number(state.extraTurnsAvailable) || 0) + 1;
    return { ok: true, msg: "⏳ [Joia da Eternidade] O tempo se dobrou ao seu redor: +1 turno extra liberado neste dia!" };
  }

  // 3) Joia da Matéria: Base instantânea completa + Ação livre de buff de poder em combate
  function useMatterInstantBase(state) {
    const lk = _checkAndMarkDaily(state, "matter_base");
    if (!lk.ok) return lk;
    if (!state || !hasJewel(state, "jewel_matter")) return { ok: false, msg: "Você não possui a Joia da Matéria." };
    const zone = state.currentZone || "Lobby";
    state.playerBase = {
      zone,
      areaId: state.currentAreaId || state.areaId || zone,
      fort: 4,
      level: 4,
      instantMatterBase: true,
      builtDay: state.day || 1
    };
    return { ok: true, msg: `🪨 [Joia da Matéria] Você moldou uma Fortaleza Completa (Nível Máx.) instantaneamente em ${zone}!` };
  }
  function useMatterCombatForge(combat) {
    if (!combat) return { ok: false, msg: "Combate indisponível para Forja da Matéria." };
    const tKey = String(combat.turn ?? 0);
    combat._matterForgeTurn = combat._matterForgeTurn || {};
    if (combat._matterForgeTurn[tKey] || combat.usedMatterForgeTurn === combat.turn) {
      return { ok: false, msg: "Forja da Matéria já usada nesta rodada." };
    }
    combat._matterForgeTurn[tKey] = true;
    combat.usedMatterForgeTurn = combat.turn;
    combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 1);
    combat.pendingPlayerEffects = Array.isArray(combat.pendingPlayerEffects) ? combat.pendingPlayerEffects : [];
    combat.pendingPlayerEffects.push({
      name: "Forja da Matéria",
      effectType: "buff",
      source: "Joia da Matéria (Destino)",
      context: "+25% dano, +1▲ postura e +20% Def nesta rodada",
      turns: 1
    });
    combat.pendingPlayerDmgMult = 1.25;

    const p = combat.player || combat.fighter;
    let healVal = 0;
    if (p && typeof p === "object") {
      p.buffArrow = (Number(p.buffArrow) || 0) + 1;
      if (p.pg != null) p.pg = Math.round(Number(p.pg) * 1.15) + 4;
      if (p.def != null) p.def = Math.round(Number(p.def) * 1.2) + 5;
      if (p.defense != null) p.defense = Math.round(Number(p.defense) * 1.2) + 5;
      if (p.hpMax) {
        healVal = Math.max(8, Math.round(p.hpMax * 0.10));
        p.hp = Math.min(p.hpMax, (Number(p.hp) || 0) + healVal);
      }
      if (p.nexusMax) {
        p.nexus = Math.min(p.nexusMax, (Number(p.nexus) || 0) + 8);
      }
      p.matterForgedTurn = combat.turn;
    }

    const msg = `🪨 [Forja da Matéria] Armamento e armadura remodelados (+25% dano, +1▲ postura, +20% Def${healVal ? `, +${healVal} HP, +8 NX` : ""})!`;
    combat.log = combat.log || [];
    combat.log.push(msg);
    combat.history = combat.history || [];
    combat.history.push(msg);
    return { ok: true, msg };
  }

  // 4) Joia da Realidade (Desejo): Mudança de Realidade (debuff em área) + Trocar Área permanente
  function useRealityShift(combat) {
    if (!combat) return { ok: false, msg: "Combate indisponível para Mudança de Realidade." };
    const tKey = String(combat.turn ?? 0);
    combat._realityShiftTurn = combat._realityShiftTurn || {};
    if (combat._realityShiftTurn[tKey] || combat.usedRealityShiftTurn === combat.turn) {
      return { ok: false, msg: "Mudança de Realidade já usada nesta rodada." };
    }
    combat._realityShiftTurn[tKey] = true;
    combat.usedRealityShiftTurn = combat.turn;
    combat.pendingEnemyArrow = -1;
    combat.pendingEnemyDefMult = 0.75;
    combat.pendingEnemyDmgMult = 0.85;

    const foes = [];
    if (combat.enemy && typeof combat.enemy === "object") foes.push(combat.enemy);
    if (combat.target && typeof combat.target === "object" && !foes.includes(combat.target)) foes.push(combat.target);
    if (combat.foe && typeof combat.foe === "object" && !foes.includes(combat.foe)) foes.push(combat.foe);
    if (Array.isArray(combat.enemies)) {
      combat.enemies.forEach((f) => { if (f && f.hp > 0 && !foes.includes(f)) foes.push(f); });
    }

    let affectedName = "inimigo";
    foes.forEach((foe) => {
      affectedName = foe.name || affectedName;
      foe.debuffArrow = (Number(foe.debuffArrow) || 0) - 1;
      if (foe.def != null) foe.def = Math.max(0, Math.round(Number(foe.def) * 0.75));
      if (foe.defense != null) foe.defense = Math.max(0, Math.round(Number(foe.defense) * 0.75));
      if (foe.pg != null) foe.pg = Math.max(5, Math.round(Number(foe.pg) * 0.88));
      foe.realityDebuffedTurn = combat.turn;
    });

    combat.log = combat.log || [];
    const msg = `🌟 [Mudança de Realidade] A realidade dobrou ao redor de ${affectedName}: -25% Def, -12% PG e -1▼ de postura!`;
    combat.log.push(msg);
    return { ok: true, msg };
  }
  function useEnergyFreeTeleport(state, allAreasCatalog = []) {
    const lk = _checkAndMarkDaily(state, "energy_tp");
    if (!lk.ok) return lk;
    if (!state || !hasJewel(state, "jewel_energy")) return { ok: false, msg: "Você não possui a Joia da Energia." };
    const map = state.mapAreas || state.adventureMap || [];
    const open = map.filter((a) => a && !a.collapsed && (a.id !== state.currentAreaId));
    const pool = open.length ? open : (allAreasCatalog || []).filter((a) => a && a.id);
    if (!pool.length) return { ok: false, msg: "Nenhuma área aberta está disponível para teleporte." };
    const next = pool[Math.floor(Math.random() * pool.length)];
    state.currentAreaId = next.id;
    state.currentZone = next.name || next.label || next.id;
    state.areaId = state.currentAreaId;
    return { ok: true, msg: `⚡ [Joia da Energia] Teleporte livre realizado para ${state.currentZone} (-50% custo de Nexus ativo).` };
  }
  function useRealitySwapArea(state, allAreasCatalog = []) {
    const lk = _checkAndMarkDaily(state, "reality_swap");
    if (!lk.ok) return lk;
    if (!state || !hasJewel(state, "jewel_reality")) return { ok: false, msg: "Você não possui a Joia da Realidade (Desejo)." };
    const map = state.mapAreas || state.adventureMap || [];
    const curIdx = map.findIndex((a) => a.id === state.currentAreaId || a.name === state.currentZone);
    if (curIdx === -1) return { ok: false, msg: "Área atual não localizada no mapa." };
    const existingIds = new Set(map.map((a) => a.id));
    const pool = (allAreasCatalog || []).filter((a) => a && a.id && !existingIds.has(a.id));
    if (!pool.length) return { ok: false, msg: "Não há áreas reservas disponíveis para troca." };
    const oldArea = map[curIdx];
    const nextTpl = pool[Math.floor(Math.random() * pool.length)];
    map[curIdx] = {
      ...oldArea,
      ...nextTpl,
      collapsed: Boolean(oldArea.collapsed),
      explored: false,
      searched: false,
      looted: false,
      eventsDone: []
    };
    if (Array.isArray(state.exploredZones)) {
      state.exploredZones = state.exploredZones.filter((z) => z !== oldArea.name && z !== map[curIdx].name);
    }
    state.currentAreaId = map[curIdx].id;
    state.areaId = map[curIdx].id;
    state.currentZone = map[curIdx].name;
    state.zoneExplorations = state.zoneExplorations || {};
    state.zoneExplorations[map[curIdx].name] = 2;
    if (state.zoneEventsSeen && typeof state.zoneEventsSeen === "object") {
      delete state.zoneEventsSeen[map[curIdx].name];
    }
    return {
      ok: true,
      oldName: oldArea.name,
      newName: map[curIdx].name,
      msg: `🌟 [Trocar Área] A Joia do Desejo reescreveu o setor permanentemente: ${oldArea.name} agora é ${map[curIdx].name}!`
    };
  }

  api.getOwnedJewelIds = getOwnedJewelIds;
  api.hasJewel = hasJewel;
  api.getKarsusCrownTier = getKarsusCrownTier;
  api.getKarsusCombatMods = getKarsusCombatMods;
  api.getNexusCostMult = getNexusCostMult;
  api.canFreeTeleportWithEnergyJewel = canFreeTeleportWithEnergyJewel;
  api.getEternityRegenMult = getEternityRegenMult;

  function _notifyJewelFreeAction(state, res, tag) {
    if (!res) return res;
    if (res.ok && state && Array.isArray(state.chronicle)) {
      state.chronicle.unshift({ text: "💎 " + res.msg, chips: [tag || "Ação Livre • Joia"] });
    }
    try { window.MVLife?.Epilogue?.showToast?.(res.msg, Boolean(res.ok)); } catch (_) {}
    try { if (res.ok) window.MVLife?._renderRun?.(); } catch (_) {}
    return res;
  }

  api.useEternityExtraTurn = (st) => _notifyJewelFreeAction(st, useEternityExtraTurn(st), '⏳ Joia da Eternidade');
  api.useMatterInstantBase = (st) => _notifyJewelFreeAction(st, useMatterInstantBase(st), '🪨 Joia da Matéria');
  api.useMatterCombatForge = useMatterCombatForge;
  api.useRealityShift = useRealityShift;
  api.useEnergyFreeTeleport = (st, cat) => _notifyJewelFreeAction(st, useEnergyFreeTeleport(st, cat), "⚡ Joia da Energia");
  api.useRealitySwapArea = (st, cat) => _notifyJewelFreeAction(st, useRealitySwapArea(st, cat), '🌟 Joia da Realidade');
})();
