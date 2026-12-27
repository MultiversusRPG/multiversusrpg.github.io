(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._ASCENSAO_FISSURA_LOADED) return;
  window.MVLife._ASCENSAO_FISSURA_LOADED = true;

  // Fallback mínimo inline (impede crash em E2E headless antes do fetch)
  const FALLBACK_ARCANAS = [
    { num: 0, id: "arc_louco", name: "O Louco", icon: "🃏", fixedNpc: null },
    { num: 1, id: "arc_mago", name: "O Mago", icon: "🧙", fixedNpc: { name: "Patonildo Original", loc: "Torre de Merlin", rank: "SS", pg: 122, hp: 490, icon: "👁️" } },
    { num: 2, id: "arc_sacerdotisa", name: "A Sacerdotisa", icon: "🌙", fixedNpc: null },
    { num: 17, id: "arc_estrela", name: "A Estrela", icon: "⭐", fixedNpc: { name: "Elena", loc: "Mt. Holly", rank: "SS", pg: 125, hp: 680, icon: "🌟" } },
    { num: 19, id: "arc_sol", name: "O Sol", icon: "☀️", fixedNpc: { name: "Apolo", loc: "Aether", rank: "SS", pg: 112, hp: 430, icon: "☀️" } }
  ];

  let DATA = window.MVLife._ASCENSAO_DATA || null;
  let EP_REGISTERED = false;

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

  function awardAscXp(state, amount, label = "A Grande Ascensão") {
    if (!state || !amount) return;
    try {
      if (typeof window.MVLife?.CharacterSheet?.awardRunXp === "function") {
        window.MVLife.CharacterSheet.awardRunXp(state, amount, label);
      } else {
        state.runXp = Number(state.runXp || 0) + Number(amount);
      }
    } catch (_) {}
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

  function draft22Holders(state) {
    const defs = (DATA?.arcanaDefs && DATA.arcanaDefs.length) ? DATA.arcanaDefs : FALLBACK_ARCANAS;
    const localNames = [
      ...(Array.isArray(state?.npcCast) ? state.npcCast.map((n) => n?.name).filter(Boolean) : []),
      ...(Array.isArray(window.MVLife?._NAMES?.firstNames) ? window.MVLife._NAMES.firstNames : []),
      ...(DATA?.fallbackNpcPool || ["Kaelen Vex", "Sora Tachibana", "Vespera Noir", "Dorian Kross", "Lyra Solis"])
    ];
    const used = new Set(["Patonildo Original", "Elena", "Apolo"]);
    let cursor = 0;
    const pickName = () => {
      while (cursor < localNames.length) {
        const nm = String(localNames[cursor++] || "").trim();
        if (nm && !used.has(nm)) { used.add(nm); return nm; }
      }
      return `Portador #${cursor++}`;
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
          arcId: arc.id, arcNum: arc.num, arcName: arc.name, arcIcon: arc.icon,
          holderName: arc.fixedNpc.name, holderIcon: arc.fixedNpc.icon, loc: arc.fixedNpc.loc,
          rank: arc.fixedNpc.rank, pg: arc.fixedNpc.pg, hp: arc.fixedNpc.hp,
          alive: true, relation: 0, fixed: true
        };
      }
      const tier = ranks[idx % ranks.length];
      return {
        arcId: arc.id, arcNum: arc.num, arcName: arc.name, arcIcon: arc.icon,
        holderName: pickName(), holderIcon: arc.icon, loc: "Fissura Principal",
        rank: tier.rank, pg: tier.pg, hp: tier.hp,
        alive: true, relation: 0, fixed: false
      };
    });
  }


  const RARITY_BY_RANK = {
    C:  ["C", "B"],
    B:  ["B", "A", "C"],
    A:  ["A", "S", "B"],
    S:  ["S", "SS", "A"],
    SS: ["SS", "S", "MV", "A"]
  };

  function pickByRank(pool, rank, count, usedIds) {
    if (!Array.isArray(pool) || !pool.length || count <= 0) return [];
    const prefs = RARITY_BY_RANK[String(rank || "B").toUpperCase()] || ["B", "A"];
    const preferred = pool.filter((x) => x && !usedIds.has(x.id) && prefs.includes(String(x.rarity || x.rank || "B").toUpperCase()));
    const fallback = pool.filter((x) => x && !usedIds.has(x.id));
    const src = preferred.length >= count ? preferred : fallback;
    const out = [];
    for (let i = 0; i < count && src.length; i++) {
      const pick = src[Math.floor(Math.random() * src.length)];
      if (pick && !usedIds.has(pick.id)) {
        usedIds.add(pick.id);
        out.push(JSON.parse(JSON.stringify(pick)));
      }
    }
    return out;
  }

  function buildHolderSheet(holder, state) {
    const pools = window.MVLife?.ArsenalGachaPity?.getUnifiedPools?.() || { items: [], actives: [], passives: [] };
    const itemCount = Math.max(1, Math.min(6, (state?.acquiredItems || []).length || 1));
    const actCount  = Math.max(1, Math.min(4, (state?.acquiredActives || []).length || 1));
    const pasCount  = Math.max(1, Math.min(4, (state?.acquiredPassives || []).length || 1));

    const used = new Set();
    const items = pickByRank(pools.items, holder.rank, itemCount, used);
    const actives = pickByRank(pools.actives, holder.rank, actCount, used);
    const passives = pickByRank(pools.passives, holder.rank, pasCount, used);

    let bonusPg = 0, bonusHp = 0, bonusDef = 0;
    items.forEach((it) => { bonusPg += Number(it.pg || 3); bonusHp += Number(it.hp || 8); bonusDef += Number(it.def || 1); });
    passives.forEach((p) => { bonusPg += Number(p.pg || 4); bonusHp += Number(p.hp || 10); });

    const skills = actives.slice(0, 2).map((a) => ({
      name: a.name || "Técnica do Portador",
      mult: 1.32 + (String(a.rank || a.rarity) === "SS" ? 0.2 : String(a.rank || a.rarity) === "S" ? 0.14 : 0.08),
      aoe: false,
      log: `${holder.holderName} ativa ${a.name} (${a.rank || a.rarity || holder.rank})!`
    }));
    skills.push({
      name: `Arcano: ${holder.arcName}`,
      mult: holder.rank === "SS" ? 1.54 : holder.rank === "S" ? 1.46 : 1.4,
      aoe: false,
      log: `${holder.holderName} canaliza o poder de ${holder.arcIcon} ${holder.arcName}!`
    });

    const sheet = {
      potential: holder.rank,
      items,
      actives,
      passives,
      pg: Math.round(Number(holder.pg || 60) + bonusPg * 0.45),
      hp: Math.round(Number(holder.hp || 190) + bonusHp * 0.6),
      def: Math.round((holder.rank === "SS" ? 17 : holder.rank === "S" ? 14 : holder.rank === "A" ? 12 : 9) + bonusDef * 0.4),
      skills
    };
    holder.sheet = sheet;
    return sheet;
  }

  function syncHolderWorldBond(state, holder, mode = "amigo") {
    if (!state || !holder) return;
    state.worldBonds = Array.isArray(state.worldBonds) ? state.worldBonds : [];
    let bond = state.worldBonds.find((b) => b && b.name === holder.holderName);
    if (!bond) {
      bond = {
        id: `bond_asc_${holder.arcId}`,
        name: holder.holderName,
        icon: holder.holderIcon || holder.arcIcon || "🃏",
        role: `Portador de ${holder.arcName} (Ascensão)`,
        affinity: 20,
        relation: "amigo",
        origin: "ascensao"
      };
      state.worldBonds.push(bond);
    }
    if (mode === "romance") {
      bond.affinity = Math.min(100, Math.max(72, Number(bond.affinity || 0) + 30));
      bond.relation = "romance";
      bond.isRomance = true;
      holder.relation = Math.min(100, Number(holder.relation || 0) + 35);
      applyFlags(state, [`asc_romance_${holder.arcId}`, "asc_tem_romance"]);
    } else {
      bond.affinity = Math.min(100, Number(bond.affinity || 0) + 22);
      if (bond.relation !== "romance") bond.relation = "amigo";
      holder.relation = Math.min(100, Number(holder.relation || 0) + 25);
      applyFlags(state, ["asc_tem_aliado"]);
    }
  }

  function ensureAscState(state) {
    if (!state) return null;
    if (!state.ascState) {
      state.ascState = {
        active: false,
        started: false,
        done: false,
        cycleCount: 0,
        maxCycles: 7,
        playerArcana: null,
        reputation: 0,
        holders: [],
        lastReactiveCycle: 0,
        exploreIdx: 0,
        savedBounty: 0,
        // 6 Canvas para platinar o mapa
        canvasCollected: { new_tokyo: false, roseira: false, simon: false, patonildo: false, orks: false, guerra: false },
        mtHollyDone: false,
        elenaOutcome: null,      // "ascendeu" | "roubou_estrela" | "entregou_apolo"
        // Expedições & Guerra
        simonDefeated: false,
        duelistStage: 0,
        roseiraStage: 0,         // 0..3 (3 testes de survival)
        roseiraDone: false,
        warSide: null,           // "players_town" | "aether"
        warStage: 0,             // 0..3 (3 ciclos para concluir)
        warDone: false,
        apolloRomance: false,
        inSafeCanvas: false,
        ascendedEnding: null
      };
    }
    if (!state.ascState.canvasCollected) {
      state.ascState.canvasCollected = { new_tokyo: false, roseira: false, simon: false, patonildo: false, orks: false, guerra: false };
    }
    if (!state.ascState.holders.length || (DATA?.arcanaDefs?.length === 22 && state.ascState.holders.length < 22)) {
      state.ascState.holders = draft22Holders(state);
      state.ascState.holders.forEach((h) => buildHolderSheet(h, state));
    }
    return state.ascState;
  }

  function countCanvas(asc) {
    return Object.values(asc?.canvasCollected || {}).filter(Boolean).length;
  }

  function adjustHolderRelation(state, holderName, delta) {
    const asc = ensureAscState(state);
    const h = asc?.holders?.find((x) => x.holderName === holderName);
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

  function buildBossCombatFromKey(bossKey, ascMod = {}, winLog = "Vitória na Grande Ascensão!") {
    const b = DATA?.bosses?.[bossKey];
    if (!b) return null;
    if (Array.isArray(b.enemies)) {
      return {
        enemy: { ...b.enemies[0], name: b.title },
        enemies: b.enemies.map((e, i) => ({ uid: `asc_b_${i + 1}`, ...e, hpMax: e.hp, alive: true })),
        customTitle: `⚡ ${b.title}`,
        onWin: { effects: { vontade: 8, experiencia: 8 }, ascMod, log: winLog }
      };
    }
    return {
      enemy: { ...b },
      onWin: { effects: { vontade: 6, experiencia: 6 }, ascMod, log: winLog }
    };
  }

  function buildHolderCombat(holder, stealCard, state = null) {
    const sh = buildHolderSheet(holder, state || getActiveRun());
    const lootItem = sh.items?.[0] || null;
    const gearSummary = `${sh.items.length} item(ns), ${sh.actives.length} ativa(s), ${sh.passives.length} passiva(s)`;
    return {
      enemy: {
        name: `${holder.holderName} (${holder.arcName} • Pot. ${holder.rank})`,
        icon: holder.holderIcon || "🃏",
        hp: sh.hp,
        pg: sh.pg,
        def: sh.def,
        xp: holder.rank === "SS" ? 320 : holder.rank === "S" ? 235 : 170,
        uni: holder.rank === "SS" ? 125 : 80,
        skills: sh.skills
      },
      customTitle: `🃏 DUELO DE ARCANO • ${holder.holderName} (${gearSummary})`,
      onWin: {
        effects: { vontade: 6, experiencia: 6 },
        ascMod: {
          rep: 20,
          xpBonus: 130,
          uniBonus: 60,
          defeatedHolderId: holder.arcId,
          grantCardId: stealCard ? holder.arcId : null,
          lootRawItem: lootItem,
          relTarget: holder.holderName,
          relDelta: -25
        },
        log: stealCard
          ? `🏆 Você derrotou ${holder.holderName} (${gearSummary}) e tomou ${holder.arcIcon} ${holder.arcName}${lootItem ? " + " + lootItem.name : ""}!`
          : `🏆 Você derrotou ${holder.holderName} (${gearSummary}) e protegeu seu Arcano!`
      }
    };
  }

  // ==================== 1) ABERTURA DA ASCENSÃO ====================
  function buildAscensionStartEvent(state) {
    const asc = ensureAscState(state);
    const freePool = asc.holders.filter((h) => !h.fixed && h.arcId !== "arc_louco");
    const starter = freePool[Math.floor(Math.random() * freePool.length)] || asc.holders[0] || { arcId: "arc_sacerdotisa", arcName: "A Sacerdotisa", arcIcon: "🌙" };
    // RARO: apenas 14% de chance de surgir uma carta solta no início!
    const luckyStartCard = Math.random() < 0.14;
    asc.luckyStartRolled = luckyStartCard;

    const choices = [];
    if (luckyStartCard) {
      choices.push({
        label: `✨ [RARO!] Segurar ${starter.arcIcon} ${starter.arcName} agora (Começa COM CARTA — Poder alto, mas será caçado!)`,
        effects: { vontade: 6, arcanismo: 5 },
        ascMod: { startActive: true, grantCardId: starter.arcId, rep: 14, xpBonus: 90 },
        log: `✨ SORTE RARA! Você agarrou ${starter.arcIcon} ${starter.arcName} na abertura da Ascensão!`
      });
    }
    choices.push({
      label: luckyStartCard
        ? "🕶️ Deixar a carta escapar e começar SEM CARTA (Fora do radar — caça e escolhe seu alvo)"
        : "🕶️ Iniciar A Grande Ascensão SEM CARTA (Caçar portadores, fazer alianças/romances e buscar um Arcano)",
      effects: { experiencia: 6, vontade: 4 },
      ascMod: { startActive: true, rep: 6, xpBonus: 80 },
      log: "Você iniciou a Grande Ascensão sem carta — os 22 portadores já circulam pela Fissura Principal com suas fichas completas!"
    });

    return {
      id: "ev_asc_inicio_7ciclos",
      category: "arc",
      _isAscStart: true,
      npcName: "🃏 A GRANDE ASCENSÃO • 22 ARCANOS (7 CICLOS)",
      renderedText: `O tempo na Fissura Principal distorce sob 22 colunas de luz! A D.R.A.G.O.N. ainda não existe nesta era e a CPJAUR não emite cartazes. Patonildo Original porta O Mago na Torre de Merlin, Elena esconde A Estrela em Mt. Holly e Apolo brilha como O Sol; os outros 19 portadores foram sorteados com fichas completas.\n\nDurante 7 ciclos você viverá cada ciclo normal (ganhando buffs e eventos) + 1 turno especial da Ascensão.${luckyStartCard ? `\n\n✨ RARIDADE: Uma carta solta (${starter.arcIcon} ${starter.arcName}) caiu diante de você!` : "\n\nNenhuma carta caiu perto de você — será preciso investigar, formar laços ou duelar contra um dos 22 portadores para conquistar seu Arcano!"}`,
      choices
    };
  }

  // ==================== 2) EXPLORAR FISSURA (POOL EXCLUSIVA DA ASCENSÃO) ====================
  function buildExploreAscensionEvent(state) {
    const asc = ensureAscState(state);
    const pool = DATA?.ascExplorePool || [];

    // Alterna entre encontro da Pool da Ascensão (Delta 100 / D4 / MidNight / Mercazuúm / Arena) e encontro reativo de Arcano
    if (pool.length && asc.exploreIdx % 2 === 0) {
      const raw = pool[Math.floor(asc.exploreIdx / 2) % pool.length];
      asc.exploreIdx += 1;
      const ev = JSON.parse(JSON.stringify(raw));
      ev.id = `${raw.id}_${state.cycle}_${asc.exploreIdx}`;
      ev.npcName = raw.title;
      ev.renderedText = raw.text;
      ev._isAscExplore = true;
      ev.choices.forEach((ch) => {
        if (ch.bossKey) {
          ch.questCombat = buildBossCombatFromKey(ch.bossKey, ch.ascMod || {}, `🏆 Vitória na Fissura Principal contra ${DATA.bosses[ch.bossKey]?.name}!`);
        }
      });
      return ev;
    }

    asc.exploreIdx += 1;
    const hasCard = Boolean(asc.playerArcana);
    const rivals = asc.holders.filter((h) => h.alive && !h.isPlayer && !h.fixed && h.arcId !== "arc_louco");
    const target = rivals[Math.floor(Math.random() * rivals.length)] || asc.holders[0];

    if (hasCard && !asc.inSafeCanvas) {
      return {
        id: `ev_asc_react_hunted_${state.cycle}_${asc.exploreIdx}`,
        category: "arc",
        _isAscReactive: true,
        npcName: `⚠️ ASCENSÃO (${asc.cycleCount}/${asc.maxCycles}) • CAÇADO POR ${target.holderName.toUpperCase()}`,
        renderedText: `Portar ${asc.playerArcana.arcIcon} ${asc.playerArcana.arcName} atraiu um caçador! ${target.holderName} (${target.arcIcon} ${target.arcName} • Rank ${target.rank}) cercou você exigindo sua carta.`,
        choices: [
          { label: `⚔️ Defender sua carta contra ${target.holderName} (PvE • +XP e +Uni!)`, questCombat: buildHolderCombat(target, false, state), log: `Duelo iniciado contra ${target.holderName}!` },
          { label: `🤝 Propor pacto de não-agressão (+Vínculo • +Amizade • +70 XP)`, effects: { amizade: 6, experiencia: 4 }, ascMod: { rep: 10, xpBonus: 70, relTarget: target.holderName, relDelta: 20 }, log: `${target.holderName} aceitou trégua.` },
          { label: "🏃 Escapar pelas fendas de New Tokyo (-8 Saúde • mantém carta)", effects: { saude: -8, experiencia: 4 }, ascMod: { xpBonus: 50 }, log: "Você escapou mantendo seu Arcano." }
        ]
      };
    }

    return {
      id: `ev_asc_react_hunt_${state.cycle}_${asc.exploreIdx}`,
      category: "arc",
      _isAscReactive: true,
      npcName: `🔍 ASCENSÃO (${asc.cycleCount}/${asc.maxCycles}) • PISTA DE ARCANO`,
      renderedText: `Você encontrou ${target.holderName} (${target.arcIcon} ${target.arcName} • Potencial ${target.rank} • Ficha: ${(target.sheet?.items?.length || 1)} item(ns), ${(target.sheet?.actives?.length || 1)} ativa(s), ${(target.sheet?.passives?.length || 1)} passiva(s)) em ${target.loc}. Você pode desafiar pela carta ou construir vínculo real para levar após a Ascensão!`,
      choices: [
        { label: `⚔️ Desafiar ${target.holderName} para tomar ${target.arcIcon} ${target.arcName} (PvE!)`, questCombat: buildHolderCombat(target, true, state), log: `Você desafiou ${target.holderName}!` },
        { label: `🤝 Fazer Amizade com ${target.holderName} (+Vínculo permanente p/ Lobby • +55 Uni • +90 XP)`, effects: { amizade: 6, unidades: 55 }, ascMod: { rep: 12, xpBonus: 90, bondHolderId: target.arcId, bondMode: "amigo" }, log: `🤝 Você e ${target.holderName} tornaram-se aliados reais na Fissura Principal!` },
        { label: `💞 Aproximação Romântica com ${target.holderName} (Vínculo de Romance p/ Lobby & Epílogo • +80 XP)`, effects: { amizade: 8, vontade: 4 }, ascMod: { rep: 14, xpBonus: 80, bondHolderId: target.arcId, bondMode: "romance" }, log: `💞 Em meio ao caos da Ascensão, nasceu um romance real entre você e ${target.holderName}!` }
      ]
    };
  }

  // ==================== 3) QUESTLINE DO CANVAS (6/6 MAPA -> MT. HOLLY & ELENA) ====================
  function buildCanvasQuestEvent(state) {
    const asc = ensureAscState(state);
    const c = asc.canvasCollected;

    // Checa pendências dos 6 pontos do mapa em ordem — se faltar um pré-requisito, dispara a etapa correspondente!
    if (!c.new_tokyo) {
      return {
        id: `ev_asc_canvas_nt_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "🎨 CANVAS (1/6) • NEW TOKYO & CABANA DO PINTOR",
        renderedText: "Para encontrar a casa oculta de Mt. Holly onde Elena escondeu A Estrela, você precisa platinar os 6 Fragmentos de Canvas do mapa. O 1º está escondido nos becos de New Tokyo perto da Estação 9 3/4.",
        choices: [
          { label: "🏙️ Investigar os quadros cifrados de New Tokyo e coletar Canvas 1/6 (+90 XP • +45 Uni)", effects: { experiencia: 6, unidades: 45 }, ascMod: { collectCanvas: "new_tokyo", xpBonus: 90, rep: 10 }, log: "🎨 Canvas 1/6 (New Tokyo) coletado!" }
        ]
      };
    }
    if (!c.roseira) {
      return buildRoseiraEvent(state);
    }
    if (!c.simon) {
      return buildSimonEvent(state);
    }
    if (!c.patonildo) {
      return {
        id: `ev_asc_canvas_pato_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "🎨 CANVAS (4/6) • TORRE DE MERLIN (PATONILDO ORIGINAL)",
        renderedText: "O 4º Canvas repousa sob os selos da Torre de Merlin, guardada por Patonildo Original (portador de I — O Mago). Ele observa você da sacada com um sorriso enigmático.",
        choices: [
          { label: "🧠 Negociar conhecimento arcano com Patonildo Original pelo Canvas (Arc/Exp • +120 XP)", effects: { arcanismo: 7, experiencia: 7, unidades: -25 }, ascMod: { collectCanvas: "patonildo", xpBonus: 120, rep: 14, relTarget: "Patonildo Original", relDelta: 20 }, log: "Patonildo riu do seu interesse em Elena e jogou o Canvas 4/6 da Torre de Merlin!" },
          { label: "🕵️ Infiltrar-se nos jardins da Torre e furtar o Canvas 4/6 sob fogos-fátuos (-12 Saúde • +130 XP)", effects: { saude: -12, experiencia: 8 }, ascMod: { collectCanvas: "patonildo", xpBonus: 130, rep: 16, relTarget: "Patonildo Original", relDelta: -20 }, log: "Você escapou por um triz com o Canvas 4/6 da Torre de Merlin!" }
        ]
      };
    }
    if (!c.orks) {
      return {
        id: `ev_asc_canvas_orks_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "🎨 CANVAS (5/6) • SERRA DO GRANIZO (CABANA DOS URUKS)",
        renderedText: "O 5º Canvas foi saqueado por um bando de Orks na Serra do Granizo! Você precisa atravessar o acampamento deles para recuperar a tela intacta.",
        choices: [
          {
            label: "🪓 Invadir a base dos Orks e recuperar o Canvas 5/6 (Combate PvE • +140 XP • +80 Uni!)",
            questCombat: {
              enemy: { name: "Chefe Uruk da Serra do Granizo", icon: "🪓", hp: 255, pg: 70, def: 13, xp: 200, uni: 95, skills: [{ name: "Esmagamento WAAAGH!", mult: 1.4, aoe: false, log: "O Uruk ergue seu machado brutal!" }] },
              onWin: { effects: { atletismo: 7 }, ascMod: { collectCanvas: "orks", xpBonus: 140, uniBonus: 80, rep: 16 }, log: "🪓 Você esmagou os Orks e recuperou o Canvas 5/6!" }
            },
            log: "Você avançou contra a Cabana dos Uruks pelo 5º Canvas!"
          }
        ]
      };
    }
    if (!c.guerra) {
      return buildWarEvent(state);
    }

    // 6/6 CANVAS COMPLETOS -> MT. HOLLY & ELENA (A ESTRELA)
    return {
      id: `ev_asc_mt_holly_final_${state.cycle}`,
      category: "arc",
      _isAscExpedition: true,
      npcName: "⭐ MT. HOLLY (6/6 CANVAS) • ELENA (A ESTRELA) & APOLO",
      renderedText: "Com todos os 6 Canvas reunidos, o caminho oculto para a casa de Mt. Holly se abre! Lá dentro está Elena, a portadora d'A Estrela — segura até o instante em que Apolo (O Sol) desce no jardim exigindo que ela seja entregue. Sua decisão agora define o destino d'A Estrela!",
      choices: [
        {
          label: "⭐ Proteger Elena e guiá-la para Ascender em segurança (Final Oficial: Elena Ascende! +250 XP)",
          effects: { amizade: 12, vontade: 10 },
          ascMod: { mtHollyDone: true, inSafeCanvas: true, elenaOutcome: "ascendeu", xpBonus: 250, rep: 35, relTarget: "Elena", relDelta: 60, routeFlag: "asc_elena_ascendeu" },
          log: "⭐ Você segurou o avanço de Apolo enquanto Elena ascendia como A Estrela em luz pura!"
        },
        {
          label: "🩸 [BOSS EXTREMO] Enfrentar ELENA (680 HP / 125 PG) para ROUBAR A ESTRELA (Drop Relíquia MV!)",
          questCombat: buildBossCombatFromKey(
            "elena_estrela",
            { mtHollyDone: true, elenaOutcome: "roubou_estrela", grantCardId: "arc_estrela", grantItemKey: "estrela_roubada", xpBonus: 400, uniBonus: 180, rep: 45, routeFlag: "asc_roubou_estrela" },
            "🩸 FEITO ABSURDO! Você superou o poder Realitas de Elena e tomou A Estrela para si!"
          ),
          log: "Você ergueu sua arma contra Elena — a casa de Mt. Holly estremece sob luz estelar!"
        },
        {
          label: "☀️ Entregar o refúgio de Mt. Holly a Apolo (O Sol) em troca de fortuna (+150 Uni • +Vínculo Apolo)",
          effects: { unidades: 150, arcanismo: 8 },
          ascMod: { mtHollyDone: true, elenaOutcome: "entregou_apolo", xpBonus: 180, rep: 20, relTarget: "Apolo", relDelta: 45, relTarget2: "Elena", relDelta2: -80, routeFlag: "asc_entregou_elena_apolo" },
          log: "Apolo tomou Mt. Holly e recompensou sua lealdade com ouro e favor solar."
        }
      ]
    };
  }

  // ==================== 4) SIMON, DUELISTA, ROSEIRA (3 TESTES) & GUERRA (3 CICLOS) ====================
  function buildSimonEvent(state) {
    return {
      id: `ev_asc_simon_${state.cycle}`,
      category: "arc",
      _isAscExpedition: true,
      npcName: "🌟 CAMINHO DE ESTRELAS • SIMON (CANVAS 3/6)",
      renderedText: "Sobre o Vale de Prata, Simon guarda tanto a lâmina Simoso quanto o 3º Fragmento de Canvas. Apenas quem derrotá-lo herda a espada e o Canvas.",
      choices: [
        {
          label: "⚔️ Enfrentar Simon em Combate Lendário (Drop: Simoso + Canvas 3/6 + 200 XP!)",
          questCombat: buildBossCombatFromKey(
            "simon",
            { simonDefeated: true, collectCanvas: "simon", grantItemKey: "simoso", xpBonus: 200, uniBonus: 95, rep: 26, routeFlag: "asc_venceu_simon" },
            "🏆 Simon saudou sua vitória entregando a lâmina Simoso e o Canvas 3/6!"
          ),
          log: "Você aceitou o duelo contra Simon no Caminho de Estrelas!"
        },
        { label: "Recuar e se preparar", effects: { vontade: 2 }, log: "Você adiou o duelo contra Simon." }
      ]
    };
  }

  function buildDuelistaEvent(state) {
    const asc = ensureAscState(state);
    if (asc.duelistStage === 0) {
      return {
        id: `ev_asc_duel1_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "🔥 O DUELISTA (1/2) • MUNDO MATERIAL",
        renderedText: "O Duelista aguarda no plano material empunhando a Espada de Chamas (DPT). Vencê-lo abre o portal para sua forma Imaterial.",
        choices: [
          {
            label: "⚔️ Enfrentar O Duelista Material (Drop: Espada de Chamas + 160 XP!)",
            questCombat: buildBossCombatFromKey("duelista_material", { duelistStage: 1, grantItemKey: "espada_chamas", xpBonus: 160, uniBonus: 80, rep: 20, routeFlag: "asc_duelista_material" }, "🔥 Você derrotou o Duelista Material e pegou a Espada de Chamas!"),
            log: "O aço encontrou as chamas!"
          },
          { label: "Recuar", effects: { vontade: 2 }, log: "Você adiou o duelo." }
        ]
      };
    }
    return {
      id: `ev_asc_duel2_${state.cycle}`,
      category: "arc",
      _isAscExpedition: true,
      npcName: "👻 O DUELISTA (2/2) • MUNDO IMATERIAL",
      renderedText: "No plano espectral, O Duelista retorna muito mais forte empunhando Dualiso (dano fantasma perfurante).",
      choices: [
        {
          label: "⚔️ Enfrentar O Duelista Imaterial (Drop: Dualiso + 240 XP!)",
          questCombat: buildBossCombatFromKey("duelista_imaterial", { duelistStage: 2, grantItemKey: "dualiso", xpBonus: 240, uniBonus: 120, rep: 30, routeFlag: "asc_duelista_imaterial" }, "👻 Você superou o plano imaterial e conquistou Dualiso!"),
          log: "Você cruzou o véu contra a forma Imaterial do Duelista!"
        },
        { label: "Recuar do plano imaterial", effects: { vontade: 2 }, log: "Você voltou ao mundo físico." }
      ]
    };
  }

  // Roseira Polida: 3 Etapas Encadeadas de Survival (Vontade -> Experiência -> Atletismo/Sorte)
  function buildRoseiraEvent(state) {
    const asc = ensureAscState(state);
    const stg = Number(asc.roseiraStage || 0);
    const von = Number(state.stats?.vontade || 30);
    const exp = Number(state.stats?.experiencia || 30);
    const atl = Number(state.stats?.atletismo || 30);

    if (stg === 0) {
      const pass = von >= 36 || Math.random() > 0.35;
      return {
        id: `ev_asc_ros_1_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "🌹 ROSEIRA (1/3) • O ABRAÇO DA MÃE AMORFA",
        renderedText: "Espinhos rubros fecham o Portal da Roseira atrás de você! A voz doce da Mãe Amorfa envolve sua mente pedindo que você solte suas armas e vire seu Filho. (Teste 1/3: Vontade)",
        choices: [
          {
            label: `🧠 Teste de Vontade (${von}): Quebrar o canto hipnótico da Mãe Amorfa`,
            effects: pass ? { vontade: 6, saude: -6 } : { saude: -18 },
            ascMod: { roseiraStage: 1, xpBonus: 70, chainRoseira: true },
            log: pass ? "Sua mente resistiu ao abraço — você abriu os olhos no labirinto de raízes!" : "A ilusão drenou seu vigor, mas você ainda respira e tenta achar a saída!"
          },
          {
            label: "🌹 [FINAL SECRETO RUIM] Ceder à Mãe Amorfa e aceitar virar seu Filho (Perde o personagem)",
            effects: { saude: -100 },
            ascMod: { roseiraDone: true, secretChildEnding: true, killReason: "FINAL SECRETO RUIM — O FILHO DA MÃE AMORFA: Você cedeu à Roseira e foi absorvido para sempre como filho da Mãe Amorfa." },
            log: "As pétalas fecharam-se com ternura aterradora..."
          }
        ]
      };
    }

    if (stg === 1) {
      const pass = exp >= 36 || Math.random() > 0.35;
      return {
        id: `ev_asc_ros_2_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "🌹 ROSEIRA (2/3) • LABIRINTO DE ESPINHOS",
        renderedText: "Corredores vivos de carne e rosas se movem ao seu redor. Você enxerga o 2º Canvas preso sob um altar de espinhos! (Teste 2/3: Experiência)",
        choices: [
          {
            label: `🔍 Teste de Experiência (${exp}): Arrancar o Canvas e ler a corrente de ar até a fenda`,
            effects: pass ? { experiencia: 6, saude: -6 } : { saude: -20 },
            ascMod: { roseiraStage: 2, xpBonus: 80, chainRoseira: true },
            log: pass ? "Você pegou o Canvas e identificou a fenda de saída!" : "Os espinhos rasgaram sua pele enquanto você agarrava a tela!"
          },
          {
            label: "🌹 [FINAL SECRETO RUIM] Desistir no labirinto e chamar pela Mãe Amorfa",
            effects: { saude: -100 },
            ascMod: { roseiraDone: true, secretChildEnding: true, killReason: "FINAL SECRETO RUIM — O FILHO DA MÃE AMORFA: Perdido no labirinto rubro, você aceitou tornar-se filho da Roseira." },
            log: "A Mãe Amorfa sorriu ao acolher seu novo filho."
          }
        ]
      };
    }

    const passFinal = (atl + von) >= 72 || Math.random() > 0.3;
    return {
      id: `ev_asc_ros_3_${state.cycle}`,
      category: "arc",
      _isAscExpedition: true,
      npcName: "🌹 ROSEIRA (3/3) • RUPTURA DO CATIVEIRO",
      renderedText: "Os tentáculos rubros da Mãe Amorfa fecham-se sobre a saída! Este é o último salto para escapar com o Canvas da Roseira e o saque. (Teste 3/3: Atletismo + Vontade + Sorte)",
      choices: [
        {
          label: `💪 Salto Final (Atl ${atl} + Von ${von}): Rasgar o portal e escapar com o Canvas 2/6 (+140 XP • +65 Uni!)`,
          effects: passFinal ? { atletismo: 7, unidades: 65, saude: -8 } : { saude: -100 },
          ascMod: passFinal
            ? { roseiraStage: 3, roseiraDone: true, collectCanvas: "roseira", xpBonus: 140, rep: 22, routeFlag: "asc_escapou_roseira" }
            : { roseiraDone: true, killReason: "A Mãe Amorfa fechou o portal a centímetros da saída — você morreu na Roseira." },
          log: passFinal ? "🌹 SOBREVIVEU À ROSEIRA! Você escapou com o Canvas 2/6, +140 XP e +65 Uni!" : "Os espinhos fecharam-se tarde demais..."
        }
      ]
    };
  }

  // Guerra de Player's Town vs Aether (3 Ciclos Dedicados + Dumbledore / Gilgamesh & Enkidu / MidNight / Apolo)
  function buildWarEvent(state) {
    const asc = ensureAscState(state);

    if (asc.warStage === 0) {
      return {
        id: `ev_asc_war_1_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "⚔️ GUERRA DA FISSURA (1/3) • PLAYER'S TOWN × AETHER",
        renderedText: "A guerra total estourou na Fissura Principal! Em Player's Town, o Doutor Dumbledore lidera os jogadores contra o cerco de Aether — que conta com Gilgamesh, Enkidu, Apolo (O Sol) e o Cão de Caça MidNight (CPJAUR). Qual lado você escolhe defender nos próximos ciclos?",
        choices: [
          {
            label: "🏰 Lado PLAYER'S TOWN — Lutar com Dumbledore contra Aether, Gilgamesh & MidNight (+110 XP)",
            effects: { vontade: 6, amizade: 6 },
            ascMod: { warSide: "players_town", warStage: 1, collectCanvas: "guerra", xpBonus: 110, rep: 18, routeFlag: "asc_lado_players_town" },
            log: "Dumbledore apertou sua mão: a defesa de Player's Town depende de você!"
          },
          {
            label: "☀️ Lado AETHER — Aliar-se a Apolo & MidNight para derrubar Player's Town e Dumbledore (+90 Uni • +110 XP)",
            effects: { unidades: 90, arcanismo: 6 },
            ascMod: { warSide: "aether", warStage: 1, collectCanvas: "guerra", xpBonus: 110, rep: 18, relTarget: "Apolo", relDelta: 25, routeFlag: "asc_lado_aether" },
            log: "Apolo sorriu do alto de Aether enquanto MidNight entregava as coordenadas de invasão!"
          }
        ]
      };
    }

    if (asc.warStage === 1) {
      if (asc.warSide === "players_town") {
        return {
          id: `ev_asc_war_2_pt_${state.cycle}`,
          category: "arc",
          _isAscExpedition: true,
          npcName: "🐺 GUERRA DA FISSURA (2/3) • INCURSÃO DE MIDNIGHT & APOLO",
          renderedText: "MidNight (Cão de Caça da CPJAUR) infiltrou-se nos muros de Player's Town a mando de Aether enquanto Apolo observa dos telhados provocando você.",
          choices: [
            {
              label: "⚔️ Interceptar MidNight nos portões (Boss PvE • +180 XP • +110 Uni!)",
              questCombat: buildBossCombatFromKey("cpjaur_midnight", { warStage: 2, xpBonus: 180, uniBonus: 110, rep: 24 }, "🐺 Você forçou MidNight a recuar dos portões de Player's Town!"),
              log: "Você bloqueou o avanço de MidNight!"
            },
            {
              label: "☀️ Encarar Apolo nos telhados: jogar o jogo do Sol (+Romance/Aliança com Apolo! +130 XP)",
              effects: { amizade: 8, experiencia: 6 },
              ascMod: { warStage: 2, apolloRomance: true, xpBonus: 130, rep: 18, relTarget: "Apolo", relDelta: 45, routeFlag: "asc_romance_apolo" },
              log: "Apolo gargalhou fascinado — o Sol decidiu poupar os civis em sua homenagem!"
            }
          ]
        };
      }
      return {
        id: `ev_asc_war_2_ae_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "☀️ GUERRA DA FISSURA (2/3) • CERCO DE AETHER & APOLO",
        renderedText: "Ao lado de MidNight e Apolo, você comanda a vanguarda de Aether sobre as trincheiras externas de Player's Town.",
        choices: [
          { label: "🔥 Romper as barreiras externas junto a MidNight (+100 Uni • +150 XP • +7 Atl)", effects: { unidades: 100, atletismo: 7, saude: -6 }, ascMod: { warStage: 2, xpBonus: 150, rep: 22 }, log: "Os muros externos de Player's Town cederam — resta apenas Dumbledore!" },
          { label: "☀️ Aprofundar vínculo com Apolo sob o fogo da guerra (+Romance Apolo • +140 XP)", effects: { amizade: 9, arcanismo: 6 }, ascMod: { warStage: 2, apolloRomance: true, xpBonus: 140, rep: 20, relTarget: "Apolo", relDelta: 50, routeFlag: "asc_romance_apolo" }, log: "Apolo jurou proteger suas costas no assalto final!" }
        ]
      };
    }

    // Etapa 3/3 — Clímax da Guerra + Canvas 6/6!
    if (asc.warSide === "players_town") {
      return {
        id: `ev_asc_war_3_pt_${state.cycle}`,
        category: "arc",
        _isAscExpedition: true,
        npcName: "⚡ GUERRA DA FISSURA (3/3) • GILGAMESH & ENKIDU (ENUMA ELISH!)",
        renderedText: "Clímax final diante de Player's Town! Gilgamesh ergue Ea para disparar Enuma Elish enquanto Enkidu fecha o céu com Correntes Divinas. Vencer derruba Aether e entrega o Canvas 6/6!",
        choices: [
          {
            label: "⚔️ Enfrentar GILGAMESH & ENKIDU ao lado de Dumbledore (Boss 1v2 • Queda de Aether + Canvas 6/6!)",
            questCombat: buildBossCombatFromKey(
              "gilgamesh_enkidu",
              { warStage: 3, warDone: true, collectCanvas: "guerra", grantItemKey: "selo_enuma_elish", xpBonus: 320, uniBonus: 160, rep: 40, routeFlag: "asc_queda_aether" },
              "🏆 QUEDA DE AETHER! Você resistiu a Enuma Elish, salvou Player's Town e conquistou o Canvas 6/6!"
            ),
            log: "Você enfrentou Gilgamesh & Enkidu diante do Portão da Babilônia!"
          }
        ]
      };
    }

    return {
      id: `ev_asc_war_3_ae_${state.cycle}`,
      category: "arc",
      _isAscExpedition: true,
      npcName: "🧙 GUERRA DA FISSURA (3/3) • ASSALTO FINAL CONTRA DUMBLEDORE",
      renderedText: "Na praça central de Player's Town, apenas um homem permanece de pé contra o exército de Aether e MidNight: o Doutor Dumbledore. Derrotá-lo sela a Queda de Player's Town e entrega o Canvas 6/6!",
      choices: [
        {
          label: "⚔️ Enfrentar DOUTOR DUMBLEDORE (Boss Lendário • Queda de Player's Town + Relíquia + Canvas 6/6!)",
          questCombat: buildBossCombatFromKey(
            "dumbledore_pt",
            { warStage: 3, warDone: true, collectCanvas: "guerra", grantItemKey: "cajado_dumbledore", xpBonus: 340, uniBonus: 180, rep: 42, routeFlag: "asc_queda_players_town" },
            "🏆 QUEDA DE PLAYER'S TOWN! Você derrotou Dumbledore, conquistou o Cajado e o Canvas 6/6!"
          ),
          log: "Você ergueu sua arma contra o próprio Doutor Dumbledore!"
        }
      ]
    };
  }

  // ==================== 5) CLÍMAX DO 7º CICLO: TORRE DE HELLANIA & O LOUCO ====================
  function buildFoolInterviewEvent(state) {
    const asc = ensureAscState(state);
    const card = asc.playerArcana;
    const choices = [];

    if (card) {
      if (asc.elenaOutcome === "ascendeu") {
        choices.push({
          label: `⭐ [Final de Arcano • ${card.arcName}] Pedir ao Louco uma última mensagem para Elena (A Estrela)`,
          effects: { vontade: 10 },
          ascMod: { finishArcanaEnding: true, msgTag: "elena", endingTitle: `Arcano ${card.arcName} (Guardião da Estrela)` },
          log: "O Louco anotou sua despedida para Elena e abriu as portas da Torre de Hellania."
        });
      }
      if (asc.apolloRomance) {
        choices.push({
          label: `☀️ [Final de Arcano • ${card.arcName}] Deixar uma última mensagem para Apolo (O Sol)`,
          effects: { amizade: 10 },
          ascMod: { finishArcanaEnding: true, msgTag: "apolo", endingTitle: `Arcano ${card.arcName} (Chama do Sol)` },
          log: "O Louco sorriu divertido e selou sua ascensão em Hellania!"
        });
      }
      choices.push({
        label: `🃏 [Final de Arcano • ${card.arcName}] Deixar mensagem final à Fissura e Zerar como Arcano em Hellania`,
        effects: { experiencia: 10, vontade: 10 },
        ascMod: { finishArcanaEnding: true, msgTag: "fissura", endingTitle: `Arcano ${card.arcName} de Hellania` },
        log: `Você completou a Grande Ascensão como portador de ${card.arcName}!`
      });
    }

    choices.push({
      label: card
        ? `🌀 Seguir para a Vida Livre nas Fissuras & Campanha do Lobby com ${card.arcName} (+12 PG • +35 HP • +150 Uni)`
        : "🌀 Sobreviveu aos 7 Ciclos — Destravar Vida Livre nas Fissuras & Campanha do Lobby (+8 PG • +25 HP • +100 Uni)",
      effects: { experiencia: 8, vontade: 8, unidades: card ? 150 : 100 },
      ascMod: { continueToLobby: true, pgBonus: card ? 12 : 8, hpBonus: card ? 35 : 25, xpBonus: 200 },
      log: "A Grande Ascensão terminou! O tempo normal foi restaurado na Fissura Principal."
    });

    return {
      id: "ev_asc_climax_louco",
      category: "arc",
      _isAscClimax: true,
      npcName: card ? "🃏 TORRE DE HELLANIA • A ENTREVISTA COM O LOUCO" : "🌀 FIM DOS 7 CICLOS DA ASCENSÃO",
      renderedText: card
        ? `Você sobreviveu aos 7 ciclos segurando ${card.arcIcon} ${card.arcName}! Na Torre de Hellania, O Louco ergue uma pena: "Parabéns, novo Arcano. Posso levar uma última mensagem para quem ficou — ou prefere seguir sua vida nas Fissuras rumo ao Lobby?"`
        : "Os 7 ciclos da Grande Ascensão se encerram! O tempo volta a correr normalmente na Fissura Principal e você segue muito mais forte e rico rumo ao Lobby.",
      choices
    };
  }

  function applyAscMod(state, mod) {
    if (!state || !mod) return;
    const asc = ensureAscState(state);
    if (mod.startActive) {
      asc.started = true;
      asc.active = true;
      asc.cycleCount = 1;
      asc.savedBounty = Number(state?.endgame?.bounty || 0);
    }
    if (mod.rep) asc.reputation += Number(mod.rep);
    if (mod.xpBonus) awardAscXp(state, mod.xpBonus, "A Grande Ascensão");
    if (mod.uniBonus) { state.stats = state.stats || {}; state.stats.unidades = Number(state.stats.unidades || 0) + Number(mod.uniBonus); }
    if (mod.grantCardId) {
      const h = asc.holders.find((x) => x.arcId === mod.grantCardId);
      if (h) claimArcanaCard(state, h);
    }
    if (mod.defeatedHolderId) {
      const h = asc.holders.find((x) => x.arcId === mod.defeatedHolderId);
      if (h) h.alive = false;
    }
    if (mod.collectCanvas) {
      asc.canvasCollected[mod.collectCanvas] = true;
      applyFlags(state, [`asc_canvas_${mod.collectCanvas}`]);
    }
    if (mod.mtHollyDone) asc.mtHollyDone = true;
    if (mod.elenaOutcome) asc.elenaOutcome = mod.elenaOutcome;
    if (mod.relTarget) adjustHolderRelation(state, mod.relTarget, mod.relDelta);
    if (mod.relTarget2) adjustHolderRelation(state, mod.relTarget2, mod.relDelta2);
    if (mod.simonDefeated) asc.simonDefeated = true;
    if (mod.duelistStage) asc.duelistStage = Math.max(asc.duelistStage, Number(mod.duelistStage));
    if (mod.roseiraStage) asc.roseiraStage = Math.max(asc.roseiraStage, Number(mod.roseiraStage));
    if (mod.roseiraDone) asc.roseiraDone = true;
    if (mod.warSide) asc.warSide = mod.warSide;
    if (mod.warStage) asc.warStage = Math.max(asc.warStage, Number(mod.warStage));
    if (mod.warDone) asc.warDone = true;
    if (mod.apolloRomance) asc.apolloRomance = true;
    if (typeof mod.inSafeCanvas === "boolean") asc.inSafeCanvas = mod.inSafeCanvas;
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (mod.grantItemKey) grantAscItem(state, mod.grantItemKey);
    if (mod.lootRawItem) {
      state.acquiredItems = state.acquiredItems || [];
      if (!state.acquiredItems.some((x) => x && x.id === mod.lootRawItem.id)) {
        state.acquiredItems.push(JSON.parse(JSON.stringify(mod.lootRawItem)));
      }
    }
    if (mod.bondHolderId) {
      const h = asc.holders.find((x) => x.arcId === mod.bondHolderId);
      if (h) syncHolderWorldBond(state, h, mod.bondMode || "amigo");
    }

    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }

    // Congela bounty da CPJAUR durante a Ascensão
    if (asc.active && state.endgame) {
      state.endgame.bounty = asc.savedBounty || 0;
    }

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
      // Abre o Epílogo Oficial (engine/epilogue.js exige day>=1 + phase="epilogue")
      registerEpilogues();
      state.day = Math.max(1, Number(state.day || 0));
      state.warOutcome = "ascended_arcana";
      state.endingType = "ascended_arcana";
      state.phase = "epilogue";
      state.pendingEvent = null;
      try { window.MVLife?.UI?.stopTimeline?.(); } catch (_) {}
      try {
        if (typeof window.MVLife?.Epilogue?.startEpilogue === "function") {
          window.MVLife.Epilogue.startEpilogue(state);
        }
      } catch (_) {}
      try { window.MVLife?.UI?.renderRunStage?.(); } catch (_) {}
    }

    if (mod.continueToLobby) {
      asc.active = false;
      asc.done = true;
      applyFlags(state, ["asc_sobreviveu_para_lobby"]);
    }

    // Encadeia as 3 etapas da Roseira na sequência
    if (mod.chainRoseira && !state.dead && !asc.roseiraDone) {
      state.pendingEvent = buildRoseiraEvent(state);
    }
  }

  function registerEpilogues() {
    const EP = window.MVLife?.Epilogue;
    if (!EP_REGISTERED && EP && typeof EP.registerExternalEvents === "function" && Array.isArray(DATA?.epilogueEvents)) {
      EP_REGISTERED = true;
      EP.registerExternalEvents(DATA.epilogueEvents);
    }
  }

  // ==================== 6) WRAPPERS (ISOLAMENTO DE POOL, SEM D.R.A.G.O.N., SEM BOUNTY) ====================
  function installWrappers() {
    const Run = window.MVLife?.Run;
    if (Run && !Run._ascWrapped) {
      Run._ascWrapped = true;

      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          window.MVLife._ACTIVE_RUN = state;
          registerEpilogues();

          if (state && isFIS(state) && isPostPrologue(state) && !state.pendingEvent) {
            const asc = ensureAscState(state);
            const cyc = Number(state.cycle || 11);

            if (!asc.started && !asc.done && cyc >= 11) {
              state.pendingEvent = buildAscensionStartEvent(state);
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }

            if (asc.active && !asc.done) {
              // Mantém bounty congelado (CPJAUR não coloca recompensas na Ascensão)
              if (state.endgame) state.endgame.bounty = asc.savedBounty || 0;

              if (asc.cycleCount >= asc.maxCycles) {
                state.pendingEvent = buildFoolInterviewEvent(state);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }

              // 1) Roda o ciclo NORMAL primeiro para aplicar TODOS os buffs de foco, passivas, WorldPulse e evento normal!
              const prevCycle = Number(state.cycle || 11);
              const normalRes = origStep.apply(this, arguments);
              const target = (normalRes && typeof normalRes === "object") ? normalRes : state;
              if (target.endgame) target.endgame.bounty = asc.savedBounty || 0;
              asc.cycleCount += 1;
              target.cycle = Math.min(18, Math.max(prevCycle + 1, 11 + asc.cycleCount));
              awardAscXp(target, 45, "Ciclo da Ascensão");

              // Bloqueia vazamento de evento D.R.A.G.O.N. durante a Ascensão
              if (target.pendingEvent) {
                const txt = String(target.pendingEvent.title || "") + " " + String(target.pendingEvent.renderedText || "");
                if (/D\.R\.A\.G\.O\.N\.|\bdragon\b/i.test(txt)) {
                  target.pendingEvent = null;
                }
              }

              // 2) Se veio um evento normal de ciclo, deixa o jogador resolver e encadeia o turno da Ascensão logo depois!
              if (target.pendingEvent) {
                asc.pendingReactiveAfterNormal = true;
              } else {
                target.pendingEvent = buildExploreAscensionEvent(target);
              }
              if (typeof Run.saveRun === "function") Run.saveRun(target);
              return target;
            }
          }

          const res = origStep.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          // Segurança extra: se por qualquer motivo um evento da D.R.A.G.O.N. vazar durante a Ascensão, troca na hora
          if (target?.ascState?.active && target?.pendingEvent) {
            const txt = String(target.pendingEvent.title || "") + " " + String(target.pendingEvent.renderedText || "");
            if (/D\.R\.A\.G\.O\.N\.|dragon/i.test(txt)) {
              target.pendingEvent = buildExploreAscensionEvent(target);
            }
          }
          return res;
        };
      }

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          window.MVLife._ACTIVE_RUN = state;
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          // Se acabou de resolver o evento normal de ciclo e tem turno da Ascensão na fila, abre imediatamente (sem gastar ciclo)!
          if (target && target.ascState?.active && target.ascState.pendingReactiveAfterNormal && !target.pendingEvent && !target.dead) {
            target.ascState.pendingReactiveAfterNormal = false;
            target.pendingEvent = buildExploreAscensionEvent(target);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          if (target && picked?.ascMod) {
            applyAscMod(target, picked.ascMod);
            // Ao iniciar a Ascensão, pausa o timeline imediatamente
            if (picked.ascMod.startActive) {
              try { window.MVLife?.UI?.stopTimeline?.(); } catch (_) {}
            }
            // Mantém state.cycle travado dentro da janela da Ascensão (não vaza pro Lobby!)
            if (target.ascState?.active) {
              target.cycle = Math.min(18, 11 + Number(target.ascState.cycleCount || 0));
              // Se completou os 7 ciclos e não há evento encadeado (ex: Roseira), abre O Louco / Fim na hora!
              if (!target.pendingEvent && Number(target.ascState.cycleCount || 0) >= Number(target.ascState.maxCycles || 7) && !target.dead) {
                target.pendingEvent = buildFoolInterviewEvent(target);
              }
            }
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          if (target?.ascState?.active && target.endgame) {
            target.endgame.bounty = target.ascState.savedBounty || 0;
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
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.ascMod && !cb._ascOnWinApplied) {
          cb._ascOnWinApplied = true;
          applyAscMod(state, cb.questOnWin.ascMod);
          if (state.ascState?.active) {
            state.cycle = Math.min(18, 11 + Number(state.ascState.cycleCount || 0));
            if (!state.pendingEvent && Number(state.ascState.cycleCount || 0) >= Number(state.ascState.maxCycles || 7) && !state.dead) {
              state.pendingEvent = buildFoolInterviewEvent(state);
            }
          }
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

  // ==================== 7) TRAVA DO PLAY AUTOMÁTICO + HUD COM BOTÃO EXPLORAR ====================
  let ACTIVE_ASC_TAB = "main"; // "main" | "places" | "guide"


  function syncAutoTimeLock(run) {
    if (typeof document === "undefined") return;
    const locked = Boolean(run && isFIS(run) && run.phase === "cycles" && run.ascState?.active);
    if (locked) {
      try { window.MVLife?.UI?.stopTimeline?.(); } catch (_) {}
    }
    // Oculta controles automáticos (Play / +1 / 1x..8x) enquanto a Ascensão controla os 7 ciclos
    document.querySelectorAll(".hud-ctrl-group").forEach((el) => {
      el.style.display = locked ? "none" : "";
    });
    // Oculta o card da Fissura Principal durante a Ascensão para evitar poluição visual
    const fisHud = document.getElementById("mv-fis-hud");
    if (fisHud) fisHud.style.display = locked ? "none" : "";
  }

  function renderAscHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    syncAutoTimeLock(run);
    const existing = document.getElementById("mv-asc-hud");
    if (!run || !isFIS(run) || run.phase !== "cycles" || !run.ascState?.active) {
      if (existing) existing.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const asc = ensureAscState(run);
    const ext = window.MVLife?.AscensaoExpansaoB?.ensureExtState?.(run) || {};
    const wp = window.MVLife?.AscensaoExpansaoB?.computeWarPower?.(run) || { ptPg: 390, aePg: 450, aliveBastards: [] };
    const pq = run.patoQuest || { stage: 0, favorOwed: false };
    const cCount = countCanvas(asc);
    const aliveB = (wp.aliveBastards || []).length;
    const cardTxt = asc.playerArcana
      ? `${asc.playerArcana.arcIcon} <b>${asc.playerArcana.arcName}</b>`
      : `<span style="color:#94a3b8;">Sem Carta</span>`;

    let hud = existing;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-asc-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(40,14,32,0.96),rgba(16,14,38,0.96));border:1px solid rgba(251,191,36,0.58);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    const tabBtn = (id, label) => {
      const act = ACTIVE_ASC_TAB === id;
      return `<button type="button" data-asc-tab="${id}" style="flex:1;padding:4px 5px;font-size:10px;font-weight:700;border-radius:6px;border:1px solid ${act ? "#fbbf24" : "rgba(148,163,184,0.28)"};background:${act ? "rgba(120,53,15,0.9)" : "rgba(15,23,42,0.75)"};color:${act ? "#fef3c7" : "#cbd5e1"};cursor:pointer;">${label}</button>`;
    };

    let bodyHtml = "";
    if (ACTIVE_ASC_TAB === "main") {
      bodyHtml = `
        <button type="button" data-asc-exp="explore_cycle" style="width:100%;margin-bottom:6px;padding:7px 8px;font-size:11px;font-weight:700;border-radius:6px;border:1px solid rgba(56,189,248,0.75);background:linear-gradient(90deg,rgba(12,74,110,0.92),rgba(88,28,135,0.92));color:#f0f9ff;cursor:pointer;">🧭 Explorar Fissura (1 Ciclo • Caça/Eventos)</button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:5px;">
          <button type="button" data-asc-exp="canvas" ${asc.mtHollyDone ? "disabled" : ""} style="padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(56,189,248,0.55);background:rgba(12,74,110,0.75);color:#e0f2fe;cursor:pointer;opacity:${asc.mtHollyDone ? "0.45" : "1"};">🎨 Canvas/Elena (${cCount}/6)</button>
          <button type="button" data-asc-exp="war" ${asc.warDone ? "disabled" : ""} style="padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(168,85,247,0.55);background:rgba(88,28,135,0.75);color:#f3e8ff;cursor:pointer;opacity:${asc.warDone ? "0.45" : "1"};">⚔️ Guerra PT×AE (${asc.warStage}/3)</button>
        </div>
        <button type="button" data-asc-b="grand_war" ${ext.grandBattleDone ? "disabled" : ""} style="width:100%;padding:6px;font-size:10.5px;font-weight:700;border-radius:6px;border:1px solid rgba(244,63,94,0.7);background:linear-gradient(90deg,rgba(136,19,55,0.88),rgba(88,28,135,0.88));color:#ffe4e6;cursor:pointer;opacity:${ext.grandBattleDone ? "0.45" : "1"};">🔥 Grande Batalha Final (PT ${wp.ptPg} × AE ${wp.aePg})</button>
      `;
    } else if (ACTIVE_ASC_TAB === "places") {
      bodyHtml = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
          <button type="button" data-asc-b="treze" ${ext.trezeOutcome ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(251,191,36,0.5);background:rgba(113,63,18,0.75);color:#fef9c3;cursor:pointer;opacity:${ext.trezeOutcome ? "0.45" : "1"};">🪶 Treze/Crow (${ext.trezeStage || 0}/3)</button>
          <button type="button" data-asc-pato="1" ${pq.stage >= 3 ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(192,132,252,0.6);background:rgba(59,7,100,0.82);color:#f3e8ff;cursor:pointer;opacity:${pq.stage >= 3 ? "0.45" : "1"};">👁️ Patonildo (${pq.stage || 0}/3)</button>
          <button type="button" data-asc-exp="simon" ${asc.simonDefeated ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(251,191,36,0.5);background:rgba(120,53,15,0.72);color:#fef3c7;cursor:pointer;opacity:${asc.simonDefeated ? "0.45" : "1"};">🌟 Simon (Simoso)</button>
          <button type="button" data-asc-exp="duelista" ${asc.duelistStage >= 2 ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(249,115,22,0.5);background:rgba(124,45,18,0.72);color:#ffedd5;cursor:pointer;opacity:${asc.duelistStage >= 2 ? "0.45" : "1"};">🔥 Duelista (${asc.duelistStage}/2)</button>
          <button type="button" data-asc-b="bastiao" ${aliveB === 0 && ext.masmorraExplored ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(239,68,68,0.55);background:rgba(127,29,29,0.75);color:#fee2e2;cursor:pointer;opacity:${aliveB === 0 && ext.masmorraExplored ? "0.45" : "1"};">💀 Bastião (${aliveB}/3)</button>
          <button type="button" data-asc-b="ninho" ${ext.dragonEggClaimed ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(16,185,129,0.5);background:rgba(6,78,59,0.75);color:#d1fae5;cursor:pointer;opacity:${ext.dragonEggClaimed ? "0.45" : "1"};">🐉 Ninho Dragão</button>
          <button type="button" data-asc-b="winterfell" ${ext.winterfellDone ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(56,189,248,0.5);background:rgba(12,74,110,0.75);color:#e0f2fe;cursor:pointer;opacity:${ext.winterfellDone ? "0.45" : "1"};">❄️ Winterfell</button>
          <button type="button" data-asc-exp="roseira" ${asc.roseiraDone ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(244,63,94,0.6);background:rgba(136,19,55,0.78);color:#ffe4e6;cursor:pointer;opacity:${asc.roseiraDone ? "0.45" : "1"};">🌹 Roseira (Mortal)</button>
        </div>
      `;
    } else {
      bodyHtml = `
        <div style="font-size:10.5px;line-height:1.45;color:#cbd5e1;background:rgba(15,23,42,0.7);padding:7px;border-radius:6px;border:1px solid rgba(148,163,184,0.2);">
          <div>• <b>7 Ciclos Manuais:</b> cada clique em <b>Explorar</b> ou em uma missão consome 1 ciclo e abre o evento na hora.</div>
          <div>• <b>Objetivo:</b> terminar o 7º ciclo segurando um <b>Arcano</b> libera o <b>Final em Hellania (O Louco)</b> ou seguir para o Lobby.</div>
          <div>• <b>6 Canvas:</b> reúna os 6 fragmentos pelo mapa para abrir <b>Mt. Holly (Elena)</b> de graça.</div>
          <div>• <b>PG Guerra:</b> aliar Treze, Patonildo ou derrubar os Bastardos vira o placar da <b>Grande Batalha</b> e evita reforços 2×1!</div>
        </div>
      `;
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#fde68a;">🃏 A Grande Ascensão</strong>
        <span style="font-size:10.5px;color:#fbbf24;font-weight:700;">Ciclo ${asc.cycleCount}/${asc.maxCycles}</span>
      </div>
      <div style="font-size:11px;color:#e2e8f0;display:flex;justify-content:space-between;margin-bottom:6px;">
        <span>${cardTxt}</span>
        <span>🎨 ${cCount}/6 • ⚔️ ${wp.ptPg}×${wp.aePg}</span>
      </div>
      <div style="display:flex;gap:4px;margin-bottom:6px;">
        ${tabBtn("main", "🧭 Principal")}
        ${tabBtn("places", "🗺️ Locais & NPCs")}
        ${tabBtn("guide", "❓ Guia")}
      </div>
      ${bodyHtml}
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(251,191,36,0.18);border:1px solid rgba(251,191,36,0.45);color:#fef3c7;font-size:10.5px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function openEventNow(run, ev, consumeCycle = true) {
    if (!run || !ev) return;
    const asc = ensureAscState(run);
    try { window.MVLife?.UI?.stopTimeline?.(); } catch (_) {}
    if (consumeCycle) {
      asc.cycleCount = Math.min(asc.maxCycles, Number(asc.cycleCount || 0) + 1);
      run.cycle = Math.min(18, 11 + asc.cycleCount);
    }
    run.pendingEvent = ev;
    try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
    // Re-renderiza a tela do jogo imediatamente (zero necessidade de clicar em +1!)
    try { window.MVLife?.UI?.renderRunStage?.(); } catch (_) {}
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._ASC_DOM_BOUND) return;
    window.MVLife._ASC_DOM_BOUND = true;

    document.addEventListener("keydown", (e) => {
      if (e.code === "Space") {
        const run = getActiveRun();
        if (run && isFIS(run) && run.phase === "cycles" && run.ascState?.active) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    }, true);

    document.addEventListener("click", (e) => {
      const tabBtn = e.target.closest("[data-asc-tab]");
      if (tabBtn) {
        ACTIVE_ASC_TAB = tabBtn.dataset.ascTab || "main";
        renderAscHud();
        return;
      }

      const patoBtn = e.target.closest("[data-asc-pato]");
      if (patoBtn && !patoBtn.disabled) {
        e.preventDefault(); e.stopPropagation();
        const run = getActiveRun();
        const ev = window.MVLife?.PatonildoEngine?.buildPatonildoQuestEvent?.(run);
        if (ev) openEventNow(run, ev, true);
        return;
      }

      const btn = e.target.closest("[data-asc-exp]");
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const asc = ensureAscState(run);
      const act = btn.dataset.ascExp;

      if (act === "explore_cycle") {
        try { window.MVLife?.UI?.stopTimeline?.(); } catch (_) {}
        window.MVLife?.Run?.stepCycle?.(run);
        try { window.MVLife?.UI?.renderRunStage?.(); } catch (_) {}
        return;
      }

      let ev = null;
      if (act === "canvas") ev = buildCanvasQuestEvent(run);
      else if (act === "war") ev = buildWarEvent(run);
      else if (act === "simon") ev = buildSimonEvent(run);
      else if (act === "duelista") ev = buildDuelistaEvent(run);
      else if (act === "roseira") ev = buildRoseiraEvent(run);

      if (ev) {
        const freeMtHolly = (act === "canvas" && countCanvas(asc) >= 6);
        openEventNow(run, ev, !freeMtHolly);
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        const run = getActiveRun();
        syncAutoTimeLock(run);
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
    registerEpilogues();
    renderAscHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (DATA) {
      applyData(DATA);
    } else if (typeof fetch === "function") {
      fetch("./data/ascensao-fissura.json?v=3.12.1")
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
    buildExploreAscensionEvent,
    buildCanvasQuestEvent,
    buildWarEvent,
    buildSimonEvent,
    buildDuelistaEvent,
    buildRoseiraEvent,
    buildFoolInterviewEvent
  };
})();
