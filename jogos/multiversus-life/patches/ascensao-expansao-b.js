(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._ASCENSAO_EXP_B_LOADED) return;
  window.MVLife._ASCENSAO_EXP_B_LOADED = true;

  let DATA = window.MVLife._ASCENSAO_EXP_B_DATA || null;
  let EP_REG = false;

  const isFIS = (st) => String(st?.locationId || "").toLowerCase() === "fissuras";

  function getActiveRun() {
    if (window.MVLife?._ACTIVE_RUN) return window.MVLife._ACTIVE_RUN;
    try {
      if (typeof window.MVLife?.Run?.loadRun === "function") return window.MVLife.Run.loadRun();
    } catch (_) {}
    return null;
  }

  function applyFlags(state, flags) {
    if (!state || !Array.isArray(flags)) return;
    state._flags = state._flags || {};
    state.eventDirector = state.eventDirector || { flags: {} };
    state.eventDirector.flags = state.eventDirector.flags || {};
    flags.forEach((f) => {
      if (!f) return;
      const k = String(f).toLowerCase();
      state._flags[k] = true;
      state.eventDirector.flags[k] = true;
    });
  }

  function awardXp(state, amt, label = "Ascensão • Expansão B") {
    if (!state || !amt) return;
    try {
      if (typeof window.MVLife?.CharacterSheet?.awardRunXp === "function") {
        window.MVLife.CharacterSheet.awardRunXp(state, amt, label);
      } else {
        state.runXp = Number(state.runXp || 0) + Number(amt);
      }
    } catch (_) {}
  }

  function ensureExtState(state) {
    if (!state) return null;
    const asc = window.MVLife?.AscensaoFissura?.ensureAscState?.(state) || (state.ascState = state.ascState || {});
    if (!asc.extB) {
      // Chance rara de 1 em 666 do Treze (Crow) ser sorteado com um Arcano!
      const trezeHasSecretCard = Math.random() < (1 / 666);
      asc.extB = {
        // Treze (Crow)
        trezeStage: 0,              // 0..3
        trezeOutcome: null,         // "olimpiano" | "players_town" | "morto" | "roubou_666" | "perdido"
        trezeSecretCard: trezeHasSecretCard,
        // Novos Locais
        dragonEggClaimed: false,
        winterfellDone: false,
        bastardosAlive: { myamoto: true, billy: true, stone: true },
        bastardosRevengePending: false,
        masmorraExplored: false,
        // Alianças de PG para a Grande Guerra
        patonildoSide: null,        // "players_town" | "aether" | null
        elenaWarRole: null,         // "players_town" | "aether_sequestro" | null
        delta100Side: "aether",     // padrão Aether (MidNight), pode ser sabotada
        grandBattleDone: false
      };
    }
    return asc.extB;
  }

  function grantItem(state, itemKey) {
    const raw = DATA?.rewardItems?.[itemKey];
    if (!state || !raw) return null;
    state.acquiredItems = state.acquiredItems || [];
    if (state.acquiredItems.some((x) => x && x.id === raw.id)) return raw;
    const it = JSON.parse(JSON.stringify(raw));
    it.rpText = it.rpText || it.rpDesc || it.desc || "";
    it.effectText = it.effectText || it.desc || "";
    state.acquiredItems.push(it);
    if (state.fighter) {
      if (it.pg) state.fighter.pg = Number(state.fighter.pg || 55) + Number(it.pg);
      if (it.hp) { state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(it.hp); state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(it.hp)); }
      if (it.def) state.fighter.defense = Number(state.fighter.defense || 8) + Number(it.def);
      if (it.nx) { state.fighter.nexusMax = Number(state.fighter.nexusMax || 90) + Number(it.nx); state.fighter.nexus = Math.min(state.fighter.nexusMax, Number(state.fighter.nexus || 90) + Number(it.nx)); }
    }
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🎁 [Ascensão] Recebeu ${it.icon} ${it.name} (${it.rarity}) — ${it.effectText}`, chips: ["Ascensão", `Rank ${it.rarity}`] });
    return it;
  }

  function grantPassive(state, passKey) {
    const raw = DATA?.passives?.[passKey];
    if (!state || !raw) return null;
    state.acquiredPassives = state.acquiredPassives || [];
    if (state.acquiredPassives.some((x) => x && x.id === raw.id)) return raw;
    const p = JSON.parse(JSON.stringify(raw));
    state.acquiredPassives.push(p);
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🐉 [Nova Passiva] ${p.name} — ${p.effectText}`, chips: ["Companheiro Dragão", `Rank ${p.rarity}`] });
    return p;
  }

  // ==================== 1) CÁLCULO DE PG DAS FACÇÕES (PLAYER'S TOWN × AETHER) ====================
  function computeWarPower(state) {
    const ext = ensureExtState(state);
    const asc = state?.ascState || {};
    const w = DATA?.allyPgWeights || { bastardo_each: 35, treze_aether: 95, treze_pt: 85, patonildo_pt: 120, patonildo_aether: 120, elena_pt: 140, elena_aether: 130, delta100_aether: 70, delta100_neutral: 60 };

    let ptPg = 260 + 130; // Dumbledore (260) + Guarnição de Jogadores de PT (130) = 390
    let aePg = 125 + 120 + 95 + 110; // Gilgamesh + Enkidu + MidNight + Apolo = 450
    const ptAllies = ["Dumbledore (260)", "Jogadores de PT (130)"];
    const aeAllies = ["Gilgamesh (125)", "Enkidu (120)", "MidNight (95)", "Apolo (110)"];

    const aliveBastards = Object.entries(ext.bastardosAlive || {}).filter(([, v]) => v).map(([k]) => k);
    if (aliveBastards.length) {
      aePg += aliveBastards.length * w.bastardo_each;
      aeAllies.push(`Bastardos ×${aliveBastards.length} (+${aliveBastards.length * w.bastardo_each})`);
    }
    if (ext.trezeOutcome === "olimpiano") { aePg += w.treze_aether; aeAllies.push(`Treze 13º Olimpiano (+${w.treze_aether})`); }
    if (ext.trezeOutcome === "players_town") { ptPg += w.treze_pt; ptAllies.push(`Treze/Crow (+${w.treze_pt})`); }
    if (ext.patonildoSide === "players_town") { ptPg += w.patonildo_pt; ptAllies.push(`Patonildo (+${w.patonildo_pt})`); }
    if (ext.patonildoSide === "aether") { aePg += w.patonildo_aether; aeAllies.push(`Patonildo (+${w.patonildo_aether})`); }
    if (ext.elenaWarRole === "players_town" || asc.elenaOutcome === "ascendeu") { ptPg += w.elena_pt; ptAllies.push(`Elena/Estrela (+${w.elena_pt})`); }
    if (ext.elenaWarRole === "aether_sequestro" || asc.elenaOutcome === "entregou_apolo") { aePg += w.elena_aether; aeAllies.push(`Elena Capturada (+${w.elena_aether})`); }
    if (ext.delta100Side === "aether") { aePg += w.delta100_aether; aeAllies.push(`Delta 100 (+${w.delta100_aether})`); }
    else { ptPg += w.delta100_neutral; ptAllies.push(`Delta 100 Sabotada (+${w.delta100_neutral})`); }

    return { ptPg, aePg, ptAllies, aeAllies, aliveBastards };
  }

  // ==================== 2) QUEST TEIA DO TREZE (CROW) — COM CHANCE 1/666 ====================
  function buildTrezeEvent(state) {
    const ext = ensureExtState(state);
    const asc = state?.ascState || {};

    // Se o jogador se dedicou pesado à Elena/Canvas e já passou do ciclo 5 sem começar Treze, pode perder a janela!
    if (ext.trezeStage === 0 && Number(asc.cycleCount || 0) >= 6 && asc.mtHollyDone) {
      ext.trezeOutcome = "perdido";
      return {
        id: `ev_asc_treze_missed_${state.cycle}`,
        category: "arc",
        _isAscExpB: true,
        npcName: "🪶 TREZE (CROW) • TARDE DEMAIS",
        renderedText: "Enquanto você dedicou seus ciclos a Mt. Holly e Elena, os enviados de Aether já levaram Treze de New Tokyo sem guarda-costas. A janela da quest do Crow se fechou nesta run.",
        choices: [{ label: "Seguir adiante (+40 XP)", effects: { experiencia: 3 }, extBMod: { trezeOutcome: "perdido", xp: 40 }, log: "Não dá para salvar todo mundo na mesma Ascensão." }]
      };
    }

    // ROTA SECRETA 1/666: Treze nasceu com um Arcano!
    if (ext.trezeSecretCard && !ext.trezeOutcome) {
      const b = DATA.enemies.treze_arcano_secreto;
      return {
        id: `ev_asc_treze_666_${state.cycle}`,
        category: "arc",
        _isAscExpB: true,
        npcName: "🃏 [SECRETO 1/666] TREZE (CROW), PORTADOR ANÔMALO DE ARCANO!",
        renderedText: "IMPOSSÍVEL (1 em 666)! Em New Tokyo, o jovem Realitas Treze — que carrega o Corvo Preto e a Fênix Prateada de Hellania nos braços — foi sorteado com um Arcano Maior! As duas entidades estão fora de controle querendo voltar para Hellania.",
        choices: [
          {
            label: "⚔️ [SECRETO] Enfrentar Treze (Corvo Preto & Fênix Prateada) para ROUBAR o Arcano dele! (PvE Lendário)",
            questCombat: {
              enemy: { ...b },
              onWin: {
                effects: { vontade: 10, atletismo: 8 },
                extBMod: { trezeOutcome: "roubou_666", grantItemKey: "penas_hellania_crow", stealSecretCard: true, xp: 450, uni: 180, routeFlag: "asc_treze_roubou_666" },
                log: "🪶 FEITO RARO 1/666! Você derrotou o Corvo Preto e a Fênix Prateada e tomou o Arcano de Treze!"
              }
            },
            log: "As penas negras e prateadas incendiaram o beco de New Tokyo!"
          },
          {
            label: "🛡️ Proteger Treze mesmo com o Arcano e escoltá-lo até Player's Town (+200 XP • Penas de Hellania)",
            effects: { amizade: 10, vontade: 8 },
            extBMod: { trezeStage: 3, trezeOutcome: "players_town", grantItemKey: "penas_hellania_crow", xp: 200, routeFlag: "asc_treze_dragon" },
            log: "Você recusou roubar a carta do garoto e conquistou a lealdade eterna de Crow!"
          }
        ]
      };
    }

    if (ext.trezeStage === 0) {
      return {
        id: `ev_asc_treze_1_${state.cycle}`,
        category: "arc",
        _isAscExpB: true,
        npcName: "🪶 QUEST DO TREZE (1/3) • O CONTRATO DE NEW TOKYO",
        renderedText: "Em New Tokyo, enviados dos Deuses oferecem um contrato pesado: ser guarda-costas de Treze (Crow), um Realitas de 18 anos que enfrentou uma Hydra ao lado de Ares e carrega nos braços o Corvo Preto e a Fênix Prateada (entidades presas de Hellania). Os deuses querem levá-lo a Aether para torná-lo o 13º Olimpiano.",
        choices: [
          { label: "🛡️ Aceitar ser guarda-costas de Treze (Exige dedicação de ciclos • +80 Uni • +100 XP)", effects: { unidades: 80, amizade: 5 }, extBMod: { trezeStage: 1, xp: 100, routeFlag: "asc_treze_contratado" }, log: "Treze apertou sua mão — os braços dele vibram com o Corvo Preto e a Fênix Prateada." },
          { label: "Recusar o contrato dos deuses", effects: { vontade: 2 }, log: "Você deixou Treze em New Tokyo por enquanto." }
        ]
      };
    }

    if (ext.trezeStage === 1) {
      return {
        id: `ev_asc_treze_2_${state.cycle}`,
        category: "arc",
        _isAscExpB: true,
        npcName: "🪶 QUEST DO TREZE (2/3) • AS DUAS ENTIDADES DE HELLANIA",
        renderedText: "No caminho para a fronteira de Aether, o Corvo Preto e a Fênix Prateada despertam nos braços de Crow exigindo retornar para Hellania enquanto caçadores cercam vocês. Treze pergunta em quem deve confiar: nos deuses de Aether ou na liberdade de Player's Town?",
        choices: [
          { label: "☀️ Convencer Treze a seguir com Aether e aceitar o trono de 13º Olimpiano (+120 XP • +70 Uni)", effects: { unidades: 70, vontade: 6 }, extBMod: { trezeStage: 2, xp: 120, routeFlag: "asc_treze_rumo_aether" }, log: "Treze respirou fundo e decidiu encarar o destino olímpico em Aether." },
          { label: "🏰 Tirar Treze da rota dos deuses e planejar fuga para Player's Town (+120 XP • +7 Ami)", effects: { amizade: 7, experiencia: 6 }, extBMod: { trezeStage: 2, xp: 120, routeFlag: "asc_treze_rumo_pt" }, log: "Você rasgou o contrato dos deuses para dar liberdade ao garoto!" }
        ]
      };
    }

    const lowPower = Number(state.stats?.vontade || 30) + Number(state.stats?.atletismo || 30) < 62;
    return {
      id: `ev_asc_treze_3_${state.cycle}`,
      category: "arc",
      _isAscExpB: true,
      npcName: "🪶 QUEST DO TREZE (3/3) • O DESTINO DE CROW",
      renderedText: "No olho do furacão entre Aether e Player's Town, as entidades de Hellania chegam ao limite e Apolo cobra a entrega de Treze. Sua decisão final sela o destino de Crow na Guerra e no Epílogo!",
      choices: [
        {
          label: "🏛️ Consagrar Treze como o 13º Olimpiano em Aether (+95 PG p/ Aether • Penas de Hellania!)",
          effects: { unidades: 110, vontade: 8 },
          extBMod: { trezeStage: 3, trezeOutcome: "olimpiano", grantItemKey: "penas_hellania_crow", xp: 220, routeFlag: "asc_treze_olimpiano" },
          log: "🏛️ Treze ascendeu em Aether como o 13º Olimpiano, domando o Corvo Preto e a Fênix Prateada!"
        },
        {
          label: "🐉 Escoltar Treze até Player's Town (Tira da mão dos Deuses • +85 PG p/ PT • Futuro D.R.A.G.O.N.!)",
          effects: { amizade: 10, experiencia: 7 },
          extBMod: { trezeStage: 3, trezeOutcome: "players_town", grantItemKey: "penas_hellania_crow", xp: 220, routeFlag: "asc_treze_dragon" },
          log: "🐉 Crow chegou salvo em Player's Town e jurou lutar ao seu lado — e no futuro, pela D.R.A.G.O.N.!"
        },
        {
          label: lowPower
            ? "💀 [Risco Alto] Tentar extrair o Corvo Preto e a Fênix à força (Treze pode morrer!)"
            : "💀 Abandonar Treze na emboscada para salvar a própria pele (Morte de Crow)",
          effects: { unidades: 90, saude: -10 },
          extBMod: { trezeStage: 3, trezeOutcome: "morto", xp: 100, routeFlag: "asc_treze_morto" },
          log: "💀 Sem apoio, Treze caiu quando as entidades de Hellania rasgaram seus braços..."
        }
      ]
    };
  }

  // ==================== 3) NINHO DO DRAGÃO, WINTERFELL & BASTIÃO (OS BASTARDOS) ====================
  function buildDragonNestEvent(state) {
    const b = DATA.enemies.dragao_ninho;
    return {
      id: `ev_asc_ninho_dragao_${state.cycle}`,
      category: "arc",
      _isAscExpB: true,
      npcName: "🐉 NINHO DO DRAGÃO • O OVO DO MONTE GÉLIDO",
      renderedText: "No pico do Monte Gélido, um Dragão Ancestral guarda um ovo pulsante de calor. Derrotá-lo permite roubar o ovo e despertar a passiva permanente de Companheiro Dragão!",
      choices: [
        {
          label: "⚔️ Enfrentar o Dragão Guardião para roubar o Ovo (Boss PvE • Passiva Companheiro Dragão!)",
          questCombat: {
            enemy: { ...b },
            onWin: {
              effects: { atletismo: 8, vontade: 6 },
              extBMod: { dragonEggClaimed: true, grantPassiveKey: "companheiro_dragao", xp: 260, uni: 110, routeFlag: "asc_roubou_ovo_dragao" },
              log: "🐉 O ovo eclodiu em suas mãos! Você ganhou a passiva permanente Companheiro Dragão!"
            }
          },
          log: "Você subiu a crista do Ninho encarando o Dragão Ancestral!"
        },
        { label: "Recuar do Monte Gélido", effects: { vontade: 2 }, log: "Você deixou o Ninho para depois." }
      ]
    };
  }

  function buildWinterfellEvent(state) {
    const b = DATA.enemies.rei_gelado;
    const isStark = Boolean(state?._flags?.mag_casa_stark || state?.eltState?.house === "stark");
    const choices = [
      {
        label: "⚔️ Enfrentar o Rei Gelado de Winterfell pela Coroa da Loucura (Boss PvE • Drop Coroa SS!)",
        questCombat: {
          enemy: { ...b },
          onWin: {
            effects: { arcanismo: 8, vontade: 7 },
            extBMod: { winterfellDone: true, grantItemKey: "coroa_rei_gelado", xp: 250, uni: 105, routeFlag: "asc_derrotou_rei_gelado" },
            log: "❄️ Você derrotou o mago Stark corrompido e tomou a Coroa da Loucura do Rei Gelado!"
          }
        },
        log: "O gelo de Winterfell rachou quando você desafiou o Rei Gelado!"
      }
    ];
    if (isStark) {
      choices.unshift({
        label: "❄️ [Casa Stark] Evocar o juramento antigo da sua Casa e acalmar a Coroa da Loucura sem combate!",
        effects: { arcanismo: 10, vontade: 8 },
        extBMod: { winterfellDone: true, grantItemKey: "coroa_rei_gelado", xp: 240, routeFlag: "asc_stark_salvou_rei_gelado" },
        log: "❄️ O antigo irmão da Casa Stark recobrou a lucidez por um segundo e confiou a Coroa a você!"
      });
    }
    choices.push({ label: "Recuar das muralhas geladas", effects: { vontade: 2 }, log: "Você saiu de Winterfell." });

    return {
      id: `ev_asc_winterfell_${state.cycle}`,
      category: "arc",
      _isAscExpB: true,
      npcName: "❄️ WINTERFELL • O REI GELADO & A COROA DA LOUCURA",
      renderedText: "No salão congelado de Winterfell senta-se o Rei Gelado — outrora um mago da Casa Stark que partiu em busca de relíquias e enlouqueceu ao vestir a Coroa da Loucura.",
      choices
    };
  }

  function buildBastiaoEvent(state) {
    const ext = ensureExtState(state);
    const bMap = DATA.enemies.bastardos;
    const alive = Object.entries(ext.bastardosAlive || {}).filter(([, v]) => v).map(([k]) => k);
    const choices = [];

    // Caçar 1 a 1
    alive.forEach((id) => {
      const b = bMap[id];
      choices.push({
        label: `${b.icon} Caçar ${b.name} isolado (-35 PG p/ Aether • Pode gerar Vingança!)`,
        questCombat: {
          enemy: { ...b },
          onWin: {
            effects: { atletismo: 6, experiencia: 5 },
            extBMod: { killBastardo: id, triggerRevengeIfSurvivors: true, xp: 190, uni: 95 },
            log: `💀 ${b.name} caiu! Aether perdeu +35 PG na Guerra — cuidado com a vingança dos outros Bastardos!`
          }
        },
        log: `Você emboscou ${b.name} nos corredores do Bastião!`
      });
    });

    // Atacar o Esconderijo (1 vs 3 simultâneo!)
    if (alive.length >= 2) {
      const squad = alive.map((id) => bMap[id]);
      choices.push({
        label: `🔥 ATACAR O ESCONDERIJO NO TOPO DO BASTIÃO (1 vs ${squad.length} Simultâneo • Drop Espólio dos Bastardos SS!)`,
        questCombat: {
          enemy: { ...squad[0], name: `OS BASTARDOS DO BASTIÃO (${squad.map((x) => x.id.toUpperCase()).join(" + ")})` },
          enemies: squad.map((e, i) => ({ uid: `bast_${i + 1}`, ...e, hpMax: e.hp, alive: true })),
          customTitle: "🔥 ASSALTO AO BASTIÃO • OS BASTARDOS DE RAFAEL",
          onWin: {
            effects: { atletismo: 10, vontade: 8 },
            extBMod: { killAllBastardos: true, grantItemKey: "guitarra_katana_myamoto", xp: 380, uni: 170, routeFlag: "asc_aniquilou_bastardos" },
            log: "🔥 VOCÊ ANIQUILOU OS BASTARDOS NO BASTIÃO! Gilgamesh perdeu toda sua tropa de choque!"
          }
        },
        log: "Você chutou as portas do Bastião enfrentando todos os Bastardos ao mesmo tempo!"
      });
    }

    // Masmorra do Medo e da Fome (subsolo -> Hellania)
    if (!ext.masmorraExplored) {
      choices.push({
        label: "🕯️ Descer ao subsolo: Masmorra do Medo e da Fome (Maldições & Eco de Hellania • +180 XP • -12 Saúde)",
        effects: { arcanismo: 8, vontade: 8, saude: -12 },
        extBMod: { masmorraExplored: true, xp: 180, uni: 85, routeFlag: "asc_masmorra_medo_fome" },
        log: "Sob o Bastião, você encarou a passagem para Hellania e voltou carregando segredos proibidos!"
      });
    }

    choices.push({ label: "Recuar do Bastião", effects: { vontade: 2 }, log: "Você observou o Bastião à distância." });

    return {
      id: `ev_asc_bastiao_${state.cycle}`,
      category: "arc",
      _isAscExpB: true,
      npcName: `💀 O BASTIÃO • OS BASTARDOS DE RAFAEL (${alive.length}/3 Vivos)`,
      renderedText: "Acima da Masmorra do Medo e da Fome ergue-se o Bastião, lar do exército infernal de Rafael e dos 3 Bastardos servos de Gilgamesh: Myamoto (rock & katana), Billy (pistolas duplas) e Stone (o bebê gigante). Enquanto vivos, eles reforçam Aether na Guerra!",
      choices: choices.slice(0, 5)
    };
  }

  // ==================== 4) GRANDE BATALHA FINAL DA GUERRA (PG + SIMULAÇÃO + REFORÇOS 2x1!) ====================
  function buildGrandWarPrepEvent(state) {
    const ext = ensureExtState(state);
    const asc = state?.ascState || {};
    const wp = computeWarPower(state);
    const side = asc.warSide || "players_town";
    const mySideName = side === "players_town" ? "PLAYER'S TOWN (Dumbledore)" : "AETHER (Gilgamesh & Apolo)";

    const choices = [];
    // Opções de recrutamento tático pré-batalha
    if (!ext.patonildoSide) {
      choices.push({
        label: `👁️ Convocar Patonildo Original (+120 PG para ${mySideName} • Custa 40 Uni)`,
        effects: { unidades: -40, experiencia: 5 },
        extBMod: { patonildoSide: side, xp: 100 },
        log: `Patonildo aceitou intervir na Grande Batalha pelo lado de ${mySideName}!`
      });
    }
    if (!ext.elenaWarRole && (asc.mtHollyDone || Object.values(asc.canvasCollected || {}).filter(Boolean).length >= 3)) {
      choices.push({
        label: side === "players_town"
          ? "⭐ Pedir ajuda a Elena (A Estrela) na Batalha Final (+140 PG p/ Player's Town!)"
          : "⛓️ Sequestrar Elena para o lado de Aether (+130 PG p/ Aether!)",
        effects: { vontade: 6 },
        extBMod: { elenaWarRole: side === "players_town" ? "players_town" : "aether_sequestro", xp: 120 },
        log: side === "players_town" ? "Elena atendeu seu chamado com a luz d'A Estrela!" : "Aether tomou a centelha d'A Estrela para o combate final!"
      });
    }
    if (ext.delta100Side === "aether" && side === "players_town") {
      choices.push({
        label: "🪖 Sabotar a comunicação da Base Delta 100 (-70 PG Aether / +60 PG Player's Town • +100 XP)",
        effects: { experiencia: 7, saude: -8 },
        extBMod: { delta100Side: "neutral", xp: 100 },
        log: "A Base Delta 100 ficou fora de sincronia e deixou o flanco de Aether exposto!"
      });
    }

    // Botão de INICIAR A GRANDE BATALHA FINAL
    const playerWinsPg = side === "players_town" ? (wp.ptPg >= wp.aePg) : (wp.aePg >= wp.ptPg);
    const boss = side === "players_town" ? DATA.enemies.boss_gilgamesh_guerra : DATA.enemies.boss_dumbledore_guerra;
    const simLog = playerWinsPg
      ? `✅ SIMULAÇÃO DE PG: Seu lado venceu a batalha de NPCs (${wp.ptPg} vs ${wp.aePg})! Seus aliados seguram os inimigos e te dão cobertura no duelo contra ${boss.name}!`
      : `⚠️ SIMULAÇÃO DE PG: Seu lado PERDEU a batalha de NPCs (${wp.ptPg} vs ${wp.aePg})! Sobraram inimigos machucados que vão invadir sua luta contra ${boss.name} a cada turno (2x1)!`;

    choices.push({
      label: `🔥 INICIAR GRANDE BATALHA FINAL contra ${boss.name} (${playerWinsPg ? "Vantagem de PG!" : "DESVANTAGEM • RISCO 2x1!"})`,
      questCombat: {
        enemy: { ...boss },
        customTitle: `⚔️ GRANDE GUERRA • ${mySideName}`,
        _grandWarMeta: {
          side,
          playerWinsPg,
          reinfQueue: playerWinsPg ? [] : JSON.parse(JSON.stringify(side === "players_town" ? DATA.enemies.reinforcements.for_aether : DATA.enemies.reinforcements.for_players_town))
        },
        onWin: {
          effects: { atletismo: 10, arcanismo: 10, vontade: 10 },
          extBMod: {
            grandBattleDone: true,
            xp: 450,
            uni: 220,
            routeFlag: side === "players_town" ? "asc_queda_aether" : "asc_queda_players_town"
          },
          log: `🏆 VITÓRIA NA GRANDE GUERRA DA ASCENSÃO! ${boss.name} caiu diante de você!`
        }
      },
      log: simLog
    });

    return {
      id: `ev_asc_grand_war_${state.cycle}`,
      category: "arc",
      _isAscExpB: true,
      npcName: `⚔️ GRANDE BATALHA DA GUERRA • PT ${wp.ptPg} PG × AETHER ${wp.aePg} PG`,
      renderedText: `PLACAR ATUAL DA GUERRA:\n• 🏰 Player's Town (${wp.ptPg} PG): ${wp.ptAllies.join(", ")}\n• ☀️ Aether (${wp.aePg} PG): ${wp.aeAllies.join(", ")}\n\n${simLog}`,
      choices: choices.slice(0, 5)
    };
  }

  function applyExtBMod(state, mod) {
    if (!state || !mod) return;
    const ext = ensureExtState(state);
    if (mod.xp) awardXp(state, mod.xp);
    if (mod.uni) { state.stats = state.stats || {}; state.stats.unidades = Number(state.stats.unidades || 0) + Number(mod.uni); }
    if (mod.trezeStage) ext.trezeStage = Math.max(ext.trezeStage, Number(mod.trezeStage));
    if (mod.trezeOutcome) ext.trezeOutcome = mod.trezeOutcome;
    if (mod.dragonEggClaimed) ext.dragonEggClaimed = true;
    if (mod.winterfellDone) ext.winterfellDone = true;
    if (mod.masmorraExplored) ext.masmorraExplored = true;
    if (mod.patonildoSide) ext.patonildoSide = mod.patonildoSide;
    if (mod.elenaWarRole) ext.elenaWarRole = mod.elenaWarRole;
    if (mod.delta100Side) ext.delta100Side = mod.delta100Side;
    if (mod.grandBattleDone) {
      ext.grandBattleDone = true;
      if (state.ascState) {
        state.ascState.warDone = true;
        if (state.ascState.canvasCollected) state.ascState.canvasCollected.guerra = true;
      }
    }
    if (mod.killBastardo && ext.bastardosAlive) {
      ext.bastardosAlive[mod.killBastardo] = false;
      const survivors = Object.values(ext.bastardosAlive).filter(Boolean).length;
      if (mod.triggerRevengeIfSurvivors && survivors > 0) ext.bastardosRevengePending = true;
    }
    if (mod.killAllBastardos) {
      ext.bastardosAlive = { myamoto: false, billy: false, stone: false };
      ext.bastardosRevengePending = false;
    }
    if (mod.stealSecretCard && state.ascState) {
      state.ascState.playerArcana = { arcId: "arc_crow_666", arcName: "O Corvo de Hellania (1/666)", arcIcon: "🪶", arcNum: 13 };
      applyFlags(state, ["asc_porta_arcano", "asc_card_crow_666"]);
    }
    if (mod.grantItemKey) grantItem(state, mod.grantItemKey);
    if (mod.grantPassiveKey) grantPassive(state, mod.grantPassiveKey);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
  }

  function registerEpilogues() {
    const EP = window.MVLife?.Epilogue;
    if (!EP_REG && EP && typeof EP.registerExternalEvents === "function" && Array.isArray(DATA?.epilogueEvents)) {
      EP_REG = true;
      EP.registerExternalEvents(DATA.epilogueEvents);
    }
  }

  // ==================== 5) WRAPPERS (2x1 REFORÇOS NO PvE + VINGANÇA DOS BASTARDOS + HUD ADITIVA) ====================
  function installWrappers() {
    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._ascExpBWrapped) {
      PvE._ascExpBWrapped = true;

      if (typeof PvE.startQuestCombat === "function") {
        const origStart = PvE.startQuestCombat;
        PvE.startQuestCombat = function (state, cfg) {
          const res = origStart.apply(this, arguments);
          if (state?.activePve && cfg?._grandWarMeta) {
            state.activePve._grandWarMeta = JSON.parse(JSON.stringify(cfg._grandWarMeta));
            state.activePve._grandWarTurn = 0;
          }
          return res;
        };
      }

      if (typeof PvE.stepPveTurn === "function") {
        const origStep = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state) {
          const res = origStep.apply(this, arguments);
          const cb = state?.activePve;
          if (!cb) return res;

          // Mecânica de Reforço Machucado (vira 2x1 a cada turno se seu lado perdeu no PG!)
          if (!cb.finished && cb._grandWarMeta) {
            cb._grandWarTurn = Number(cb._grandWarTurn || 0) + 1;
            const meta = cb._grandWarMeta;
            if (!meta.playerWinsPg && Array.isArray(meta.reinfQueue) && meta.reinfQueue.length && cb.enemies.filter((e) => e.alive).length < 3) {
              const newcomer = meta.reinfQueue.shift();
              cb.enemies.push(newcomer);
              cb.logs = cb.logs || [];
              cb.logs.unshift(`⚠️ [GUERRA PERDIDA NO PG • REFORÇO 2x1!] ${newcomer.name} sobreviveu à luta de NPCs e invadiu o seu duelo!`);
            } else if (meta.playerWinsPg && cb._grandWarTurn === 1 && state.fighter) {
              const heal = Math.round((state.fighter.hpMax || 200) * 0.12);
              state.fighter.hp = Math.min(state.fighter.hpMax || 200, Number(state.fighter.hp || 100) + heal);
              cb.logs = cb.logs || [];
              cb.logs.unshift(`✨ [VANTAGEM DE PG!] Seus aliados venceram o front de NPCs e te deram cobertura (+${heal} HP)!`);
            }
          }

          if (cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.extBMod && !cb._extBApplied) {
            cb._extBApplied = true;
            applyExtBMod(state, cb.questOnWin.extBMod);
            try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
          }
          return res;
        };
      }
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._ascExpBWrapped) {
      Run._ascExpBWrapped = true;
      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          registerEpilogues();
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && picked?.extBMod) {
            applyExtBMod(target, picked.extBMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }
  }

  // ==================== 6) BARRA ADITIVA DENTRO DA HUD DA ASCENSÃO (SEM DUPLICAR A HUD!) ====================
  function injectExpBIntoAscHud(feedbackMsg = "") {
    return; // Integrado nas 3 abas de mv-asc-hud (v3.15.1)
    return; // Integrado nas 3 abas de mv-asc-hud (v3.15.1)
    if (typeof document === "undefined") return;
    const ascHud = document.getElementById("mv-asc-hud");
    const run = getActiveRun();
    if (!ascHud || !run || !isFIS(run) || !run.ascState?.active) return;

    const ext = ensureExtState(run);
    const wp = computeWarPower(run);
    const aliveB = wp.aliveBastards.length;

    let box = document.getElementById("mv-asc-expb-box");
    if (!box) {
      box = document.createElement("div");
      box.id = "mv-asc-expb-box";
      box.style.cssText = "margin-top:6px;padding-top:6px;border-top:1px dashed rgba(251,191,36,0.35);";
      ascHud.appendChild(box);
    }

    box.innerHTML = `
      <div style="font-size:10.5px;color:#fcd34d;display:flex;justify-content:space-between;margin-bottom:4px;">
        <span>⚔️ PG Guerra: <b>PT ${wp.ptPg}</b> × <b>AE ${wp.aePg}</b></span>
        <span>${ext.trezeSecretCard ? "🃏 1/666!" : `🪶 Crow ${ext.trezeStage}/3`}</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <button type="button" data-asc-b="treze" ${ext.trezeOutcome ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(251,191,36,0.5);background:rgba(113,63,18,0.75);color:#fef9c3;cursor:pointer;opacity:${ext.trezeOutcome ? "0.45" : "1"};">🪶 Treze/Crow (${ext.trezeStage}/3)</button>
        <button type="button" data-asc-b="bastiao" ${aliveB === 0 && ext.masmorraExplored ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(239,68,68,0.55);background:rgba(127,29,29,0.75);color:#fee2e2;cursor:pointer;opacity:${aliveB === 0 && ext.masmorraExplored ? "0.45" : "1"};">💀 Bastião (${aliveB}/3)</button>
        <button type="button" data-asc-b="ninho" ${ext.dragonEggClaimed ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(16,185,129,0.5);background:rgba(6,78,59,0.75);color:#d1fae5;cursor:pointer;opacity:${ext.dragonEggClaimed ? "0.45" : "1"};">🐉 Ninho Dragão</button>
        <button type="button" data-asc-b="winterfell" ${ext.winterfellDone ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(56,189,248,0.5);background:rgba(12,74,110,0.75);color:#e0f2fe;cursor:pointer;opacity:${ext.winterfellDone ? "0.45" : "1"};">❄️ Winterfell</button>
        <button type="button" data-asc-b="grand_war" ${ext.grandBattleDone ? "disabled" : ""} style="grid-column:span 2;padding:5px 6px;font-size:10.5px;font-weight:700;border-radius:6px;border:1px solid rgba(244,63,94,0.7);background:linear-gradient(90deg,rgba(136,19,55,0.88),rgba(88,28,135,0.88));color:#ffe4e6;cursor:pointer;opacity:${ext.grandBattleDone ? "0.45" : "1"};">🔥 Grande Batalha da Guerra (PG ${wp.ptPg}×${wp.aePg} • Boss + 2×1)</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:5px;padding:3px 6px;border-radius:5px;background:rgba(251,191,36,0.2);color:#fef3c7;font-size:10.5px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._ASC_EXPB_DOM) return;
    window.MVLife._ASC_EXPB_DOM = true;

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-asc-b]");
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = btn.dataset.ascB;
      let ev = null;
      if (act === "treze") ev = buildTrezeEvent(run);
      else if (act === "bastiao") ev = buildBastiaoEvent(run);
      else if (act === "ninho") ev = buildDragonNestEvent(run);
      else if (act === "winterfell") ev = buildWinterfellEvent(run);
      else if (act === "grand_war") ev = buildGrandWarPrepEvent(run);
      if (ev) {
        if (run.ascState) {
          run.ascState.cycleCount = Math.min(run.ascState.maxCycles || 7, Number(run.ascState.cycleCount || 0) + 1);
        }
        run.cycle = Number(run.cycle || 11) + 1;
        run.cycle = Math.min(18, 11 + Number(run.ascState?.cycleCount || 1));
        run.pendingEvent = ev;
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        try { window.MVLife?.UI?.renderRunStage?.(); } catch (_) {}
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (document.getElementById("mv-asc-hud") && !document.getElementById("mv-asc-expb-box")) {
          injectExpBIntoAscHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._ASCENSAO_EXP_B_DATA = data;
    registerEpilogues();
    injectExpBIntoAscHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (DATA) {
      applyData(DATA);
    } else if (typeof fetch === "function") {
      fetch("./data/ascensao-expansao-b.json?v=3.13.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 520);
  }

  window.MVLife.AscensaoExpansaoB = {
    init,
    applyData,
    ensureExtState,
    computeWarPower,
    buildTrezeEvent,
    buildDragonNestEvent,
    buildWinterfellEvent,
    buildBastiaoEvent,
    buildGrandWarPrepEvent
  };
})();
