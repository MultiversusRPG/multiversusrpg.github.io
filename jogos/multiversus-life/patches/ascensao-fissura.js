(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._ASCENSAO_FISSURA_LOADED) return;
  window.MVLife._ASCENSAO_FISSURA_LOADED = true;

  let DATA = window.MVLife._ASCENSAO_DATA || null;

  const isFIS = (st) => String(st?.locationId || "").toLowerCase() === "fissuras";
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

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

  function grantAscItem(state, itemKey) {
    const raw = DATA?.rewardItems?.[itemKey];
    if (!state || !raw) return null;
    state.acquiredItems = state.acquiredItems || [];
    if (state.acquiredItems.some((x) => x && x.id === raw.id)) return raw;
    const item = JSON.parse(JSON.stringify(raw));
    item.rpText = item.rpText || item.rpDesc || item.desc || "";
    item.effectText = item.effectText || item.desc || "";
    state.acquiredItems.push(item);

    if (state.fighter) {
      if (item.pg) state.fighter.pg = Number(state.fighter.pg || 55) + Number(item.pg);
      if (item.hp) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(item.hp);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(item.hp));
      }
      if (item.def) state.fighter.defense = Number(state.fighter.defense || 8) + Number(item.def);
      if (item.nx) {
        state.fighter.nexusMax = Number(state.fighter.nexusMax || 90) + Number(item.nx);
        state.fighter.nexus = Math.min(state.fighter.nexusMax, Number(state.fighter.nexus || 90) + Number(item.nx));
      }
    }
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Ano ${state.cycle || 1}`,
      text: `🎁 [Relíquia da Ascensão] Recebeu ${item.icon} ${item.name} (${item.rarity}) — ${item.effectText}`,
      chips: ["A Grande Ascensão", `Rank ${item.rarity}`]
    });
    return item;
  }

  // 1) Inicializa os 22 Portadores de Arcanos (Patonildo = O Mago, Elena = A Estrela, Apolo = O Sol + 19 do pick local)
  function draft22Holders(state) {
    const defs = DATA?.arcanaDefs || [];
    const localNames = [
      ...(Array.isArray(state?.npcCast) ? state.npcCast.map((n) => n?.name).filter(Boolean) : []),
      ...(Array.isArray(window.MVLife?._NAMES?.firstNames) ? window.MVLife._NAMES.firstNames : []),
      ...(DATA?.fallbackNpcPool || [])
    ];
    const used = new Set(["Patonildo Original", "Elena", "Apolo"]);
    let cursor = 0;

    const pickName = () => {
      while (cursor < localNames.length) {
        const nm = String(localNames[cursor++] || "").trim();
        if (nm && !used.has(nm)) { used.add(nm); return nm; }
      }
      return `Viajante #${cursor++}`;
    };

    const ranks = [
      { rank: "C", pg: 52, hp: 165 },
      { rank: "B", pg: 62, hp: 205 },
      { rank: "A", pg: 74, hp: 255 },
      { rank: "S", pg: 88, hp: 315 }
    ];

    return defs.map((arc, idx) => {
      if (arc.fixedNpc) {
        return {
          arcId: arc.id,
          arcNum: arc.num,
          arcName: arc.name,
          arcIcon: arc.icon,
          holderName: arc.fixedNpc.name,
          holderIcon: arc.fixedNpc.icon,
          loc: arc.fixedNpc.loc,
          rank: arc.fixedNpc.rank,
          pg: arc.fixedNpc.pg,
          hp: arc.fixedNpc.hp,
          alive: true,
          relation: 0,
          fixed: true
        };
      }
      const tier = ranks[idx % ranks.length];
      return {
        arcId: arc.id,
        arcNum: arc.num,
        arcName: arc.name,
        arcIcon: arc.icon,
        holderName: pickName(),
        holderIcon: arc.icon,
        loc: "Fissura Principal",
        rank: tier.rank,
        pg: tier.pg,
        hp: tier.hp,
        alive: true,
        relation: 0,
        fixed: false
      };
    });
  }

  function ensureAscState(state) {
    if (!state) return null;
    if (!state.ascState) {
      state.ascState = {
        active: false,
        started: false,
        done: false,
        cycleCount: 0,          // 1..7 ciclos da Ascensão
        maxCycles: 7,
        playerArcana: null,     // { arcId, arcName, arcIcon } ou null
        reputation: 0,          // Reputação geral na guerra da Ascensão
        holders: [],
        lastReactiveCycle: 0,
        // Progresso das 5 rotas especiais
        simonDefeated: false,
        duelistStage: 0,        // 0 = não lutou, 1 = material vencido, 2 = imaterial vencido
        roseiraDone: false,
        canvasStage: 0,         // 0..2 (Mt. Holly + Elena + Apolo)
        elenaProtected: false,
        playersTownStage: 0,    // 0..2 (Dumbledore vs Gilgamesh & Enkidu + MidNight + Apolo)
        apolloRomance: false,
        inSafeCanvas: false,
        ascendedEnding: null
      };
    }
    if (!state.ascState.holders.length && DATA) {
      state.ascState.holders = draft22Holders(state);
    }
    return state.ascState;
  }

  function adjustHolderRelation(state, holderName, delta) {
    const asc = ensureAscState(state);
    if (!asc || !holderName) return;
    const h = asc.holders.find((x) => x.holderName === holderName);
    if (h) h.relation = Math.max(-100, Math.min(100, Number(h.relation || 0) + Number(delta || 0)));
  }

  function claimArcanaCard(state, holder) {
    const asc = ensureAscState(state);
    if (!asc || !holder) return;
    asc.playerArcana = { arcId: holder.arcId, arcName: holder.arcName, arcIcon: holder.arcIcon, arcNum: holder.arcNum };
    holder.holderName = state.name || "Você";
    holder.isPlayer = true;
    applyFlags(state, ["asc_porta_arcano", `asc_card_${holder.arcId}`]);
  }

  // 2) Abertura da Grande Ascensão (Ciclo 11 — Começar Com Carta ou Sem Carta)
  function buildAscensionStartEvent(state) {
    const asc = ensureAscState(state);
    const freePool = asc.holders.filter((h) => !h.fixed && h.arcId !== "arc_louco");
    const starter = freePool[Math.floor(Math.random() * freePool.length)] || asc.holders[2];

    return {
      id: "ev_asc_inicio_7ciclos",
      category: "arc",
      _isAscStart: true,
      npcName: "🃏 A GRANDE ASCENSÃO (INÍCIO • 7 CICLOS NA FISSURA)",
      renderedText: `O céu sobre a Fissura Principal distorce-se em 22 colunas de luz: começou A Grande Ascensão! Nenhuma regra do Lobby existe aqui — 22 portadores disputam os Arcanos Maiores durante 7 ciclos (Patonildo Original já carrega O Mago na Torre de Merlin, Elena esconde A Estrela em Mt. Holly e Apolo brilha como O Sol).\n\nUma carta solta (${starter.arcIcon} ${starter.arcName}) flutua diante de você antes de se dispersar. Você a segura agora (e passa a ser caçado) ou começa sem carta nas sombras?`,
      choices: [
        {
          label: `🃏 Tomar ${starter.arcIcon} ${starter.arcName} agora (Começa COM CARTA — Poder alto, mas será caçado!)`,
          effects: { vontade: 6, arcanismo: 5 },
          ascMod: { startActive: true, grantCardId: starter.arcId, rep: 10 },
          log: `Você agarrou ${starter.arcIcon} ${starter.arcName}! A Ascensão começou e seu rastro agora brilha para os caçadores!`
        },
        {
          label: "🕶️ Deixar a carta voar e começar SEM CARTA (Não é caçado — caça, investiga e escolhe sua hora)",
          effects: { experiencia: 6, vontade: 4 },
          ascMod: { startActive: true, rep: 5 },
          log: "Você começou a Ascensão fora do radar — livre para investigar, formar laços e escolher seu alvo."
        }
      ]
    };
  }

  // 3) Turno Reativo por Ciclo (Com Carta = caçadores / Sem Carta = pistas e caça)
  function buildCycleReactiveEvent(state) {
    const asc = ensureAscState(state);
    const hasCard = Boolean(asc.playerArcana);
    const rivals = asc.holders.filter((h) => h.alive && !h.isPlayer && h.arcId !== "arc_louco");
    const target = rivals[Math.floor(Math.random() * rivals.length)] || asc.holders[2];

    if (hasCard) {
      if (asc.inSafeCanvas) {
        return {
          id: `ev_asc_react_safe_${state.cycle}`,
          category: "arc",
          _isAscReactive: true,
          npcName: `🎨 ASCENSÃO (${asc.cycleCount}/${asc.maxCycles}) • REFÚGIO DO CANVAS`,
          renderedText: `Enquanto ${target.holderName} (${target.arcIcon} ${target.arcName}, Rank ${target.rank}) varre a Fissura Principal atrás da sua carta (${asc.playerArcana.arcIcon} ${asc.playerArcana.arcName}), o refúgio de Mt. Holly oculta seu rastro.`,
          choices: [
            { label: "🛡️ Permanecer seguro no Canvas e recuperar fôlego (+8 Saúde • +4 Von)", effects: { saude: 8, vontade: 4 }, ascMod: { rep: 4 }, log: "Você evitou uma emboscada mortal mantendo sua carta intacta." },
            { label: "⚔️ Sair do esconderijo e emboscar o caçador (Combate PvE!)", questCombat: buildHolderCombat(target, false), log: `Você saiu das sombras para enfrentar ${target.holderName}!` }
          ]
        };
      }

      return {
        id: `ev_asc_react_hunted_${state.cycle}`,
        category: "arc",
        _isAscReactive: true,
        npcName: `⚠️ ASCENSÃO (${asc.cycleCount}/${asc.maxCycles}) • CAÇADO POR ${target.holderName.toUpperCase()}`,
        renderedText: `Portar ${asc.playerArcana.arcIcon} ${asc.playerArcana.arcName} atraiu sangue! ${target.holderName} (${target.arcIcon} ${target.arcName} • Rank ${target.rank}) cercou sua posição na Fissura Principal exigindo sua carta.`,
        choices: [
          {
            label: `⚔️ Defender sua carta em combate contra ${target.holderName} (Rank ${target.rank} • PvE!)`,
            questCombat: buildHolderCombat(target, false),
            log: `Você sacou sua arma para defender ${asc.playerArcana.arcName} contra ${target.holderName}!`
          },
          {
            label: `🤝 Propor pacto de não-agressão a ${target.holderName} (+Vínculo • +Amizade)`,
            effects: { amizade: 5, experiencia: 4 },
            ascMod: { rep: 8, relTarget: target.holderName, relDelta: 20 },
            log: `${target.holderName} aceitou a trégua — vocês trocaram informações sobre outros Arcanos.`
          },
          {
            label: "🏃 Escapar pelas fendas de New Tokyo (-8 Saúde • mantém a carta)",
            effects: { saude: -8, experiencia: 4 },
            ascMod: { rep: -3 },
            log: "Você despistou o caçador por pouco sem perder seu Arcano."
          }
        ]
      };
    }

    // Sem carta: não é caçado, mas caça e investiga
    return {
      id: `ev_asc_react_hunt_${state.cycle}`,
      category: "arc",
      _isAscReactive: true,
      npcName: `🔍 ASCENSÃO (${asc.cycleCount}/${asc.maxCycles}) • PISTA DE ARCANO`,
      renderedText: `Sem portar carta, ninguém caça você — mas o relógio da Ascensão corre. Você detectou a assinatura de ${target.holderName} (${target.arcIcon} ${target.arcName} • Rank ${target.rank}) em ${target.loc}.`,
      choices: [
        {
          label: `⚔️ Desafiar ${target.holderName} para tomar ${target.arcIcon} ${target.arcName} (Combate PvE!)`,
          questCombat: buildHolderCombat(target, true),
          log: `Você partiu para tomar o Arcano de ${target.holderName}!`
        },
        {
          label: `🤝 Aproximar-se como aliado de ${target.holderName} (+Vínculo • +Reputação • +Exp)`,
          effects: { amizade: 5, experiencia: 5 },
          ascMod: { rep: 10, relTarget: target.holderName, relDelta: 22 },
          log: `Você ganhou confiança junto a ${target.holderName} na guerra da Ascensão.`
        }
      ]
    };
  }

  function buildHolderCombat(holder, stealCard) {
    return {
      enemy: {
        name: `${holder.holderName} (${holder.arcName} • Rank ${holder.rank})`,
        icon: holder.holderIcon || "🃏",
        hp: holder.hp,
        pg: holder.pg,
        def: holder.rank === "SS" ? 17 : holder.rank === "S" ? 14 : holder.rank === "A" ? 12 : 9,
        xp: holder.rank === "SS" ? 280 : holder.rank === "S" ? 200 : 135,
        uni: holder.rank === "SS" ? 95 : 55,
        skills: [{ name: `Poder do Arcano: ${holder.arcName}`, mult: 1.42, aoe: false, log: `${holder.holderName} invoca o peso de ${holder.arcName}!` }]
      },
      onWin: {
        effects: { vontade: 6, experiencia: 6 },
        ascMod: {
          rep: 18,
          defeatedHolderId: holder.arcId,
          grantCardId: stealCard ? holder.arcId : null,
          relTarget: holder.holderName,
          relDelta: -25
        },
        log: stealCard
          ? `🏆 Você derrotou ${holder.holderName} e tomou ${holder.arcIcon} ${holder.arcName} para si!`
          : `🏆 Você derrotou ${holder.holderName} e protegeu seu Arcano na guerra!`
      }
    };
  }

  // 4) AS 5 EXPEDIÇÕES ESPECIAIS DA ASCENSÃO (Abdica do ciclo ao clicar na HUD)
  function buildExpeditionEvent(state, expId) {
    const asc = ensureAscState(state);

    // 4.1 Caminho de Estrelas -> Simon (Drop: Simoso)
    if (expId === "simon") {
      const b = DATA.bosses.simon;
      return {
        id: `ev_asc_simon_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "🌟 CAMINHO DE ESTRELAS • SIMON",
        renderedText: "Trilhando o Caminho de Estrelas sobre o Vale de Prata, você encontra Simon empunhando a lâmina luminosa Simoso. Ele ergue a espada em saudação silenciosa: apenas quem sobreviver à sua lâmina merece herdá-la.",
        choices: [
          {
            label: "⚔️ Enfrentar Simon em Combate Lendário (Drop: Simoso — Lâmina com Regen em HP Baixo!)",
            questCombat: {
              enemy: { ...b },
              onWin: {
                effects: { atletismo: 8, vontade: 8 },
                ascMod: { simonDefeated: true, grantItemKey: "simoso", rep: 24, routeFlag: "asc_venceu_simon" },
                log: "🏆 Simon baixou a guarda em respeito e entregou a você a lâmina Simoso!"
              }
            },
            log: "Você aceitou o duelo no Caminho de Estrelas contra Simon!"
          },
          { label: "Recuar do Caminho de Estrelas", effects: { vontade: 2 }, log: "Você guardou forças para outro ciclo." }
        ]
      };
    }

    // 4.2 O Duelista (Fase 1 Material -> Espada de Chamas | Fase 2 Imaterial -> Dualiso)
    if (expId === "duelista") {
      if (asc.duelistStage === 0) {
        const b = DATA.bosses.duelista_material;
        return {
          id: `ev_asc_duelista_1_${state.cycle}`,
          category: "arc",
          _isAscExpedition: true,
          npcName: "🔥 O DUELISTA (1/2) • MUNDO MATERIAL",
          renderedText: "Entre as chamas da Serra do Granizo, O Duelista aguarda com sua Espada de Chamas acesa. Vencê-lo no plano material abre o portal para sua forma verdadeira no Mundo Imaterial.",
          choices: [
            {
              label: "⚔️ Enfrentar O Duelista no Mundo Material (Drop: Espada de Chamas com DPT!)",
              questCombat: {
                enemy: { ...b },
                onWin: {
                  effects: { atletismo: 6, experiencia: 6 },
                  ascMod: { duelistStage: 1, grantItemKey: "espada_chamas", rep: 18, routeFlag: "asc_duelista_material" },
                  log: "🔥 Você venceu O Duelista no Mundo Material e conquistou a Espada de Chamas!"
                }
              },
              log: "O aço encontrou as chamas no Mundo Material!"
            },
            { label: "Recuar do duelo", effects: { vontade: 2 }, log: "Você adiou o combate." }
          ]
        };
      }
      const b2 = DATA.bosses.duelista_imaterial;
      return {
        id: `ev_asc_duelista_2_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "👻 O DUELISTA (2/2) • MUNDO IMATERIAL",
        renderedText: "O ar se parte em névoa espectral. O Duelista retorna muito mais forte no Mundo Imaterial empunhando Dualiso — uma lâmina fantasma capaz de perfurar qualquer defesa.",
        choices: [
          {
            label: "⚔️ Enfrentar O Duelista Imaterial (Boss Difícil • Drop: Dualiso — Dano Fantasma!)",
            questCombat: {
              enemy: { ...b2 },
              onWin: {
                effects: { atletismo: 8, arcanismo: 8 },
                ascMod: { duelistStage: 2, grantItemKey: "dualiso", rep: 28, routeFlag: "asc_duelista_imaterial" },
                log: "👻 Você superou o plano imaterial e conquistou a lâmina fantasma Dualiso!"
              }
            },
            log: "Você cruzou o véu para enfrentar a forma verdadeira do Duelista!"
          },
          { label: "Recuar do plano imaterial", effects: { vontade: 2 }, log: "Você retornou ao plano físico antes que o véu fechasse." }
        ]
      };
    }

    // 4.3 Evento Secreto da Roseira -> Mãe Amorfa (Survival com Testes de Atributo & Sorte + Final Secreto Ruim!)
    if (expId === "roseira") {
      const von = Number(state.stats?.vontade || 30);
      const atl = Number(state.stats?.atletismo || 30);
      const exp = Number(state.stats?.experiencia || 30);
      const luck = Math.random();
      const canEscapeWill = (von + exp) >= 75 || luck > 0.45;
      const canEscapeForce = atl >= 45 || luck > 0.55;

      return {
        id: `ev_asc_roseira_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "🌹 EVENTO SECRETO DA ROSEIRA • CATIVEIRO DA MÃE AMORFA",
        renderedText: "Ao atravessar o Portal da Roseira, espinhos vivos se fecham atrás de você! A Mãe Amorfa emerge das pétalas rubras envolvendo sua mente num abraço sufocante: ela quer moldar você como seu novo Filho. Testes de sobrevivência definem seu destino agora!",
        choices: [
          {
            label: `🧠 Teste de Vontade/Experiência (Von ${von} + Exp ${exp}): Resistir à ilusão materna e achar a fenda de saída`,
            effects: canEscapeWill ? { vontade: 9, experiencia: 7, saude: -12 } : { saude: -100 },
            ascMod: canEscapeWill
              ? { roseiraDone: true, rep: 20, routeFlag: "asc_escapou_roseira" }
              : { roseiraDone: true, killReason: "Você não resistiu ao abraço da Mãe Amorfa no Portal da Roseira e morreu tentando escapar." },
            log: canEscapeWill
              ? "Com a mente em chamas, você rasgou a ilusão da Roseira e escapou viva(o) do cativeiro da Mãe Amorfa!"
              : "Os espinhos da Roseira fecharam-se sobre você antes da saída..."
          },
          {
            label: `💪 Teste de Atletismo (Atl ${atl}): Rasgar os espinhos na força bruta e correr sem olhar para trás`,
            effects: canEscapeForce ? { atletismo: 9, saude: -15 } : { saude: -100 },
            ascMod: canEscapeForce
              ? { roseiraDone: true, rep: 18, routeFlag: "asc_escapou_roseira" }
              : { roseiraDone: true, killReason: "Os espinhos da Mãe Amorfa drenaram suas forças antes que você alcançasse o portal." },
            log: canEscapeForce
              ? "Sangrando, você arrebentou as raízes rubras e caiu de volta na Fissura Principal!"
              : "A força bruta não bastou contra a colmeia viva da Roseira..."
          },
          {
            label: "🌹 [FINAL SECRETO RUIM] Ceder à voz acolhedora da Mãe Amorfa e aceitar virar seu Filho",
            effects: { saude: -100 },
            ascMod: {
              roseiraDone: true,
              secretChildEnding: true,
              killReason: "FINAL SECRETO RUIM — O FILHO DA MÃE AMORFA: Você cedeu à Roseira Sangrenta, perdeu sua identidade e foi absorvido para sempre como filho da Mãe Amorfa."
            },
            log: "As pétalas fecharam-se com ternura aterradora. O viajante deixou de existir — restou apenas o novo Filho da Mãe Amorfa."
          }
        ]
      };
    }

    // 4.4 Questline do Canvas & Elena (Mt. Holly + Apolo)
    if (expId === "canvas") {
      if (asc.canvasStage === 0) {
        return {
          id: `ev_asc_canvas_1_${state.cycle}`,
          category: "arc",
          _isAscExpedition: true,
          npcName: "🎨 QUEST DO CANVAS (1/2) • CAMINHO PARA MT. HOLLY",
          renderedText: "Seguindo os quadros da Cabana do Pintor e as trilhas ocultas do Labirinto das Macieiras, você descobre a passagem secreta para a casa isolada em Mt. Holly — um refúgio fora do radar da Ascensão.",
          choices: [
            {
              label: "🏠 Entrar na casa de Mt. Holly e mapear o refúgio seguro (Ativa proteção do Canvas!)",
              effects: { experiencia: 7, vontade: 5 },
              ascMod: { canvasStage: 1, inSafeCanvas: true, rep: 12, routeFlag: "asc_achou_mt_holly" },
              log: "Você encontrou Mt. Holly! Enquanto usar este refúgio, caçadores comuns não encontram sua carta."
            }
          ]
        };
      }
      return {
        id: `ev_asc_canvas_2_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "⭐ QUEST DO CANVAS (2/2) • ELENA (A ESTRELA) & APOLO",
        renderedText: "Dentro de Mt. Holly, você encontra Elena — a portadora de A Estrela — escondida com medo dos caçadores. No instante seguinte, uma luz solar cegante rasga a janela: Apolo (O Sol) pousa no jardim e ordena que você entregue Elena agora.",
        choices: [
          {
            label: "🛡️ Proteger Elena (A Estrela) e fechar os selos de Mt. Holly contra Apolo (+Vínculo Elena • +Fama)",
            effects: { amizade: 9, vontade: 8 },
            ascMod: { canvasStage: 2, elenaProtected: true, rep: 22, relTarget: "Elena", relDelta: 45, relTarget2: "Apolo", relDelta2: -25, routeFlag: "asc_protegeu_elena" },
            log: "Você manteve Elena a salvo dentro do Canvas! Ela jamais esquecerá quem ficou ao seu lado."
          },
          {
            label: "☀️ Negociar com Apolo: revelar o esconderijo em troca de proteção solar e poder (+45 Uni • +Vínculo Apolo)",
            effects: { unidades: 45, arcanismo: 7 },
            ascMod: { canvasStage: 2, elenaProtected: false, rep: 15, relTarget: "Apolo", relDelta: 35, relTarget2: "Elena", relDelta2: -60, routeFlag: "asc_entregou_elena_apolo" },
            log: "Apolo sorriu com brilho implacável — você ganhou o favor do Sol ao preço da confiança de Elena."
          }
        ]
      };
    }

    // 4.5 Guerra de Player's Town (Dumbledore vs Gilgamesh & Enkidu + MidNight + Apolo)
    if (expId === "players_town") {
      if (asc.playersTownStage === 0) {
        return {
          id: `ev_asc_pt_1_${state.cycle}`,
          category: "arc",
          _isAscExpedition: true,
          npcName: "🏰 GUERRA DE PLAYER'S TOWN (1/2) • DUMBLEDORE, MIDNIGHT & APOLO",
          renderedText: "Player's Town está sob cerco! O Doutor Dumbledore organiza as defesas dos jogadores enquanto Gilgamesh e Enkidu marcham com apoio tático da agente MidNight (CPJAUR). No meio do caos, Apolo (O Sol) observa os telhados divertindo-se com a guerra.",
          choices: [
            {
              label: "🧙 Unir-se a Dumbledore na defesa de Player's Town (Prepara batalha contra Gilgamesh & Enkidu)",
              effects: { vontade: 6, amizade: 6 },
              ascMod: { playersTownStage: 1, rep: 18, routeFlag: "asc_lado_players_town" },
              log: "Dumbledore agradeceu seu apoio — a linha de frente contra Gilgamesh e Enkidu aguarda!"
            },
            {
              label: "☀️ Aproximar-se de Apolo (O Sol) nos telhados: flertar/negociar em meio ao fogo (+Vínculo/Romance Apolo!)",
              effects: { amizade: 8, arcanismo: 5 },
              ascMod: { playersTownStage: 1, apolloRomance: true, rep: 16, relTarget: "Apolo", relDelta: 45, routeFlag: "asc_romance_apolo" },
              log: "Apolo gargalhou encantado com sua audácia em meio à guerra — o Sol passou a acompanhar cada passo seu."
            }
          ]
        };
      }
      const enc = DATA.bosses.gilgamesh_enkidu;
      return {
        id: `ev_asc_pt_2_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "⚡ GUERRA DE PLAYER'S TOWN (2/2) • ENUMA ELISH!",
        renderedText: "Os portões de Player's Town explodem! Gilgamesh ergue Ea pronto para disparar Enuma Elish enquanto Enkidu amarra a praça com Correntes Divinas sob o olhar frio de MidNight!",
        choices: [
          {
            label: "⚔️ Enfrentar Gilgamesh & Enkidu ao lado de Dumbledore (Boss Fight 1v2 • Drop Fragmento Enuma Elish!)",
            questCombat: {
              enemy: { ...enc.enemies[0], name: enc.title },
              enemies: enc.enemies.map((e, i) => ({ uid: `asc_pt_${i + 1}`, ...e, hpMax: e.hp, alive: true })),
              customTitle: `⚡ ${enc.title}`,
              onWin: {
                effects: { atletismo: 8, arcanismo: 8, amizade: 8 },
                ascMod: { playersTownStage: 2, grantItemKey: "selo_enuma_elish", rep: 32, routeFlag: "asc_salvou_players_town" },
                log: "⚡ VITÓRIA HISTÓRICA! Você resistiu a Enuma Elish e salvou Player's Town ao lado de Dumbledore!"
              }
            },
            log: "Você saltou diante do Portão da Babilônia para defender Player's Town!"
          },
          {
            label: "☀️ [Com Apolo] Virar o tabuleiro com a luz solar de Apolo e forçar retirada geral (+Exp • +Uni)",
            effects: { experiencia: 8, unidades: 45, vontade: 6 },
            ascMod: { playersTownStage: 2, rep: 22, routeFlag: "asc_tregua_players_town" },
            log: "A explosão solar de Apolo cegou o campo de batalha e forçou tanto Gilgamesh quanto MidNight a recuarem!"
          }
        ]
      };
    }

    return null;
  }

  // 5) CLÍMAX DO 7º CICLO: TORRE DE HELLANIA — ENTREVISTA COM O LOUCO (FINAL DE ARCANO)
  function buildFoolInterviewEvent(state) {
    const asc = ensureAscState(state);
    const card = asc.playerArcana;
    const choices = [];

    if (card) {
      if (asc.elenaProtected) {
        choices.push({
          label: `⭐ [Final de Arcano • ${card.arcName}] Pedir ao Louco que leve uma última mensagem a Elena em Mt. Holly`,
          effects: { vontade: 10 },
          ascMod: { finishArcanaEnding: true, msgTag: "elena", endingTitle: `Arcano ${card.arcName} (Promessa à Estrela)` },
          log: "O Louco anotou sua despedida para Elena e abriu as portas douradas da Torre de Hellania."
        });
      }
      if (asc.apolloRomance) {
        choices.push({
          label: `☀️ [Final de Arcano • ${card.arcName}] Deixar uma última mensagem provocante para Apolo (O Sol)`,
          effects: { amizade: 10 },
          ascMod: { finishArcanaEnding: true, msgTag: "apolo", endingTitle: `Arcano ${card.arcName} (Eco do Sol)` },
          log: "O Louco sorriu divertido: 'Apolo vai incendiar metade da Fissura quando ler isso.' Você ascendeu em Hellania!"
        });
      }
      choices.push({
        label: `🃏 [Final de Arcano • ${card.arcName}] Deixar sua última mensagem para Player's Town / Fissura e Ascender em Hellania`,
        effects: { experiencia: 10, vontade: 10 },
        ascMod: { finishArcanaEnding: true, msgTag: "fissura", endingTitle: `Arcano ${card.arcName} de Hellania` },
        log: `O Louco guardou sua carta final. Você completou a Grande Ascensão como portador de ${card.arcName}!`
      });
    }

    choices.push({
      label: card
        ? `🌀 Recusar a Torre de Hellania e levar ${card.arcName} para a Campanha Canônica do Lobby (+10 PG • +30 HP)`
        : "🌀 Sobreviveu aos 7 Ciclos sem Arcano — seguir para a Campanha Canônica do Lobby (+6 PG • +20 HP)",
      effects: { experiencia: 8, vontade: 8 },
      ascMod: { continueToLobby: true, pgBonus: card ? 10 : 6, hpBonus: card ? 30 : 20 },
      log: "Os 7 ciclos da Ascensão terminaram! Você sobreviveu à Fissura Principal e avança rumo ao Lobby."
    });

    return {
      id: "ev_asc_climax_louco",
      category: "arc",
      _isAscClimax: true,
      npcName: card ? "🃏 TORRE DE HELLANIA • A ENTREVISTA COM O LOUCO" : "🌀 FIM DOS 7 CICLOS DA ASCENSÃO",
      renderedText: card
        ? `Você realizou o improvável: sobreviveu aos 7 ciclos da Grande Ascensão segurando ${card.arcIcon} ${card.arcName}! As nuvens se abrem sobre a Torre de Hellania e O Louco senta-se diante de você com uma pena na mão: "Parabéns, novo Arcano. Antes de cruzar a porta e deixar este plano para trás, posso levar uma última mensagem para quem ficou — ou você prefere recusar a Torre e encarar o Lobby?"`
        : "Os 7 ciclos da Grande Ascensão chegam ao fim sem que você tenha consolidado um Arcano. As colunas de luz se apagam sobre a Fissura Principal, mas suas marcas, relíquias e laços seguem com você rumo ao Lobby!",
      choices
    };
  }

  function applyAscMod(state, mod) {
    if (!state || !mod) return;
    const asc = ensureAscState(state);
    if (mod.startActive) { asc.started = true; asc.active = true; asc.cycleCount = 1; }
    if (mod.rep) asc.reputation += Number(mod.rep);
    if (mod.grantCardId) {
      const h = asc.holders.find((x) => x.arcId === mod.grantCardId);
      if (h) claimArcanaCard(state, h);
    }
    if (mod.defeatedHolderId) {
      const h = asc.holders.find((x) => x.arcId === mod.defeatedHolderId);
      if (h) h.alive = false;
    }
    if (mod.relTarget) adjustHolderRelation(state, mod.relTarget, mod.relDelta);
    if (mod.relTarget2) adjustHolderRelation(state, mod.relTarget2, mod.relDelta2);
    if (mod.simonDefeated) asc.simonDefeated = true;
    if (mod.duelistStage) asc.duelistStage = Math.max(asc.duelistStage, Number(mod.duelistStage));
    if (mod.roseiraDone) asc.roseiraDone = true;
    if (mod.canvasStage) asc.canvasStage = Math.max(asc.canvasStage, Number(mod.canvasStage));
    if (typeof mod.inSafeCanvas === "boolean") asc.inSafeCanvas = mod.inSafeCanvas;
    if (typeof mod.elenaProtected === "boolean") asc.elenaProtected = mod.elenaProtected;
    if (mod.playersTownStage) asc.playersTownStage = Math.max(asc.playersTownStage, Number(mod.playersTownStage));
    if (mod.apolloRomance) asc.apolloRomance = true;
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (mod.grantItemKey) grantAscItem(state, mod.grantItemKey);

    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }

    // Final Secreto Ruim (Mãe Amorfa) ou Morte na Roseira
    if (mod.killReason) {
      asc.active = false;
      asc.done = true;
      state.dead = true;
      state.isDead = true;
      state.phase = "dead";
      state.deathCause = mod.killReason;
      if (mod.secretChildEnding) {
        applyFlags(state, ["asc_final_secreto_filho_mae_amorfa"]);
        try { window.MVLife?.Quests?.unlockEnding?.("asc_filho_mae_amorfa"); } catch (_) {}
      }
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🌹 ${mod.killReason}`, chips: ["Roseira", "Fim de Personagem"] });
      return;
    }

    if (mod.finishArcanaEnding) {
      asc.active = false;
      asc.done = true;
      asc.ascendedEnding = mod.endingTitle || "Arcano de Hellania";
      applyFlags(state, ["asc_final_arcano", `asc_msg_${mod.msgTag || "fissura"}`]);
      try { window.MVLife?.Quests?.unlockEnding?.("asc_final_arcano_hellania"); } catch (_) {}
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `🏆 [FINAL DE ARCANO • HELLANIA] ${asc.ascendedEnding}! O Louco levou sua última mensagem.`,
        chips: ["Grande Ascensão", "Final de Arcano"]
      });
    }

    if (mod.continueToLobby) {
      asc.active = false;
      asc.done = true;
      applyFlags(state, ["asc_sobreviveu_para_lobby"]);
    }
  }

  // 6) Wrappers (Run + PvE)
  function installWrappers() {
    const Run = window.MVLife?.Run;
    if (Run && !Run._ascWrapped) {
      Run._ascWrapped = true;

      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          window.MVLife._ACTIVE_RUN = state;
          if (state && isFIS(state) && isPostPrologue(state) && !state.pendingEvent) {
            const asc = ensureAscState(state);
            const cyc = Number(state.cycle || 11);

            // 1) Abertura obrigatória no primeiro ciclo pós-prólogo
            if (!asc.started && !asc.done && cyc >= 11) {
              state.pendingEvent = buildAscensionStartEvent(state);
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }

            // 2) Durante os 7 ciclos ativos da Ascensão
            if (asc.active && !asc.done) {
              if (asc.cycleCount >= asc.maxCycles) {
                state.pendingEvent = buildFoolInterviewEvent(state);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (cyc > Number(asc.lastReactiveCycle || 0)) {
                asc.lastReactiveCycle = cyc;
                asc.cycleCount += 1;
                state.pendingEvent = buildCycleReactiveEvent(state);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
            }
          }
          return origStep.apply(this, arguments);
        };
      }

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          window.MVLife._ACTIVE_RUN = state;
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && picked?.ascMod) {
            applyAscMod(target, picked.ascMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._ascWrapped) {
      PvE._ascWrapped = true;
      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && cb.outcome === "victory" && cb.questOnWin?.ascMod && !cb._ascOnWinApplied) {
          cb._ascOnWinApplied = true;
          applyAscMod(state, cb.questOnWin.ascMod);
          try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
        }
      };
      if (typeof PvE.stepPveTurn === "function") {
        const orig = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state) { const r = orig.apply(this, arguments); handleWin(state); return r; };
      }
      if (typeof PvE.finishPveAndReturn === "function") {
        const orig = PvE.finishPveAndReturn;
        PvE.finishPveAndReturn = function (state) { handleWin(state); return orig.apply(this, arguments); };
      }
    }
  }

  // 7) HUD da Grande Ascensão (Abaixo da HUD da Fissura Principal — Botões de Expedições que abdicam do ciclo)
  function renderAscHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existing = document.getElementById("mv-asc-hud");
    if (!run || !isFIS(run) || run.phase !== "cycles" || !run.ascState?.active) {
      if (existing) existing.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const asc = ensureAscState(run);
    const cardTxt = asc.playerArcana
      ? `${asc.playerArcana.arcIcon} <b>${asc.playerArcana.arcName}</b> (Caçado)`
      : `<span style="color:#94a3b8;">Sem Carta (Oculto)</span>`;

    let hud = existing;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-asc-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(45,16,32,0.95),rgba(20,16,42,0.95));border:1px solid rgba(251,191,36,0.55);font-size:12px;";
      const fisHud = document.getElementById("mv-fis-hud");
      if (fisHud && fisHud.nextSibling) focusCard.insertBefore(hud, fisHud.nextSibling);
      else focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#fde68a;">🃏 A Grande Ascensão</strong>
        <span style="font-size:10.5px;color:#fbbf24;font-weight:700;">Ciclo ${asc.cycleCount}/${asc.maxCycles}</span>
      </div>
      <div style="font-size:11px;color:#e2e8f0;display:flex;justify-content:space-between;margin-bottom:6px;">
        <span>Carta: ${cardTxt}</span>
        <span>Rep: <b style="color:#fbbf24;">${asc.reputation}</b></span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <button type="button" data-asc-exp="simon" ${asc.simonDefeated ? "disabled" : ""} style="padding:4px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(251,191,36,0.5);background:rgba(120,53,15,0.72);color:#fef3c7;cursor:pointer;opacity:${asc.simonDefeated ? "0.45" : "1"};">🌟 Simon (Simoso)</button>
        <button type="button" data-asc-exp="duelista" ${asc.duelistStage >= 2 ? "disabled" : ""} style="padding:4px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(249,115,22,0.5);background:rgba(124,45,18,0.72);color:#ffedd5;cursor:pointer;opacity:${asc.duelistStage >= 2 ? "0.45" : "1"};">🔥 Duelista (${asc.duelistStage}/2)</button>
        <button type="button" data-asc-exp="canvas" ${asc.canvasStage >= 2 ? "disabled" : ""} style="padding:4px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(56,189,248,0.5);background:rgba(12,74,110,0.72);color:#e0f2fe;cursor:pointer;opacity:${asc.canvasStage >= 2 ? "0.45" : "1"};">🎨 Canvas/Elena (${asc.canvasStage}/2)</button>
        <button type="button" data-asc-exp="players_town" ${asc.playersTownStage >= 2 ? "disabled" : ""} style="padding:4px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(168,85,247,0.5);background:rgba(88,28,135,0.72);color:#f3e8ff;cursor:pointer;opacity:${asc.playersTownStage >= 2 ? "0.45" : "1"};">🏰 Player's Town (${asc.playersTownStage}/2)</button>
        <button type="button" data-asc-exp="roseira" ${asc.roseiraDone ? "disabled" : ""} style="grid-column:span 2;padding:4px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(244,63,94,0.6);background:rgba(136,19,55,0.78);color:#ffe4e6;cursor:pointer;opacity:${asc.roseiraDone ? "0.45" : "1"};">🌹 Portal da Roseira (Evento Secreto • Risco Mortal)</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(251,191,36,0.18);border:1px solid rgba(251,191,36,0.45);color:#fef3c7;font-size:11px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._ASC_DOM_BOUND) return;
    window.MVLife._ASC_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-asc-exp]");
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const ev = buildExpeditionEvent(run, btn.dataset.ascExp);
      if (ev) {
        run.pendingEvent = ev;
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        renderAscHud("🃏 Expedição da Ascensão agendada! Clique em +1 ou aguarde o evento abrir.");
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-asc-hud") && document.querySelector(".focus-btn-v2")) {
          renderAscHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._ASCENSAO_DATA = data;
    renderAscHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (DATA) {
      applyData(DATA);
    } else if (typeof fetch === "function") {
      fetch("./data/ascensao-fissura.json?v=3.12.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 480);
  }

  window.MVLife.AscensaoFissura = {
    init,
    applyData,
    ensureAscState,
    buildAscensionStartEvent,
    buildCycleReactiveEvent,
    buildExpeditionEvent,
    buildFoolInterviewEvent
  };
})();
