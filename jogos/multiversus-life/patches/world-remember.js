(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._WORLD_REMEMBER_LOADED) return;
  window.MVLife._WORLD_REMEMBER_LOADED = true;

  let DATA = window.MVLife._WORLD_REMEMBER_DATA || null;

  const CUSTOM_QUEST_HOOKS = [];
  const CUSTOM_QUEST_ENDINGS = [];
  const MEMORY_QUESTS = {};
  const CONTINENT_PACKS = {};

  function addUniqueById(targetArr, items) {
    if (!Array.isArray(targetArr) || !Array.isArray(items)) return;
    const seen = new Set(targetArr.map((x) => x && x.id).filter(Boolean));
    for (const it of items) {
      if (it && it.id && !seen.has(it.id)) {
        targetArr.push(it);
        seen.add(it.id);
      }
    }
  }

  function pickNonRepeating(pool, state, bucketKey) {
    if (!Array.isArray(pool) || !pool.length) return null;
    if (pool.length === 1) return pool[0];
    if (!state) return pool[Math.floor(Math.random() * pool.length)];
    state._wrSeen = state._wrSeen || {};
    const seen = Array.isArray(state._wrSeen[bucketKey]) ? state._wrSeen[bucketKey] : [];
    const avail = pool.filter((item) => !seen.includes(item));
    const list = avail.length ? avail : pool;
    const chosen = list[Math.floor(Math.random() * list.length)];
    const nextSeen = avail.length ? [...seen, chosen] : [chosen];
    state._wrSeen[bucketKey] = nextSeen.slice(-Math.max(1, pool.length - 1));
    return chosen;
  }

  function collectAllFlags(state) {
    const out = new Set();
    const pushObj = (obj) => {
      if (!obj || typeof obj !== "object") return;
      Object.keys(obj).forEach((k) => { if (obj[k]) out.add(String(k).toLowerCase()); });
    };
    pushObj(state?._flags);
    pushObj(state?.eventDirector?.flags);
    (state?.prologue?.profile?.tags || []).forEach((t) => { if (t) out.add(String(t).toLowerCase()); });
    (state?.prologue?.stdSummary?.flags || []).forEach((t) => { if (t) out.add(String(t).toLowerCase()); });
    (state?.prologue?.stdSummary?.tags || []).forEach((t) => { if (t) out.add(String(t).toLowerCase()); });
    return out;
  }

  // 1) Perfil de Memória Unificado
  function getMemoryProfile(state) {
    const originId = String(state?.originId || "humano").toLowerCase();
    const locationId = String(state?.locationId || state?.prologue?.profile?.spawnId || "dimensao_x").toLowerCase();
    const std = state?.prologue?.stdSummary || state?.prologue?.profile || {};
    const finalTitle = state?.prologue?.profile?.backgroundTitle || null;
    const stdTitle = state?.prologue?.stdBackgroundTitle || std.backgroundTitle || null;
    const flags = collectAllFlags(state);
    const uni = Number(state?.stats?.unidades || 0);
    const bounty = Number(state?.endgame?.bounty || std.bounty || 0);
    const monster = state?.monsterState || null;
    const divine = state?.divineState || null;

    const worldTags = new Set();
    worldTags.add("ori_" + originId);
    worldTags.add("loc_" + locationId);

    if (std.cpjaurStance === "rebelde" || bounty >= 20000 || flags.has("pro_cpjaur_rebelde")) worldTags.add("wr_inimigo_cpjaur");
    if (std.cpjaurStance === "infiltrado" || flags.has("pro_cpjaur_infiltrado")) worldTags.add("wr_infiltrado_cpjaur");
    if (std.hiveOutcome === "salvador") worldTags.add("wr_heroi_colmeia");
    if (std.hiveOutcome === "saqueador") worldTags.add("wr_saqueador_colmeia");
    if (std.hiveOutcome === "cacador") worldTags.add("wr_cacador_colmeia");

    if (originId === "humano") {
      if (uni >= 45 || flags.has("hum_path_empresarial") || flags.has("hum_end_magnata")) worldTags.add("wr_capital_alto");
      if (flags.has("hum_path_rural")) worldTags.add("wr_barao_rural");
      if (flags.has("hum_path_cientista")) worldTags.add("wr_engenheiro_tech");
      if (flags.has("hum_path_aventureiro") || flags.has("hum_end_fantasma") || flags.has("hum_end_banqueiro")) worldTags.add("wr_rede_mercenaria");
    }

    if (originId === "mago") {
      if (flags.has("mag_casa_targerian")) worldTags.add("wr_casa_targerian");
      if (flags.has("mag_casa_stark")) worldTags.add("wr_casa_stark");
      if (flags.has("mag_casa_lennister")) worldTags.add("wr_casa_lennister");
      if (flags.has("mag_casa_baratheon")) worldTags.add("wr_casa_baratheon");
      if (flags.has("mag_era_patonildo")) worldTags.add("wr_era_patonildo");
      if (flags.has("mag_leal_lilly")) worldTags.add("wr_leal_lilly");
      if (flags.has("mag_aliado_patonildo")) worldTags.add("wr_aliado_patonildo");
    }

    if (originId === "monstro") {
      if (monster?.feralFallen || flags.has("mon_fera_sem_coleira")) worldTags.add("wr_fera_sem_coleira");
      else if (flags.has("mon_fera_lucida")) worldTags.add("wr_fera_lucida");
      if (flags.has("mon_path_selvagem")) worldTags.add("wr_monstro_selva");
      if (flags.has("mon_path_normal")) worldTags.add("wr_paria_pacifico");
      if (flags.has("mon_path_vilao")) worldTags.add("wr_monstro_vilao");
      if (flags.has("mon_path_circo")) worldTags.add("wr_circo_sobrevivente");
    }

    if (originId === "divindade") {
      const fe = Number(divine?.fe || 10);
      if (fe >= 40) worldTags.add("wr_fe_alta");
      if (flags.has("div_path_religiao")) worldTags.add("wr_culto_divino");
      if (flags.has("div_path_castas")) worldTags.add("wr_altas_castas");
      if (flags.has("div_path_reino")) worldTags.add("wr_reino_divino");
      if (flags.has("div_path_imortal") || flags.has("div_end_vingador_sunna") || flags.has("div_end_roma_caida")) worldTags.add("wr_eco_roma_sunna");
    }

    const repParts = [];
    if (finalTitle) repParts.push(finalTitle);
    if (worldTags.has("wr_fera_sem_coleira")) repParts.push("Temido como Fera Sem Coleira");
    else if (worldTags.has("wr_fe_alta")) repParts.push(`Reverenciado (Fé ${divine?.fe || 0})`);
    else if (worldTags.has("wr_capital_alto")) repParts.push("Influente pelo Capital");
    else if (worldTags.has("wr_era_patonildo")) repParts.push("Graduado da Ilha dos Magos");
    if (worldTags.has("wr_inimigo_cpjaur")) repParts.push("Visado pela CPJAUR");
    else if (worldTags.has("wr_infiltrado_cpjaur")) repParts.push("Ficha Limpa na CPJAUR");

    return {
      originId,
      locationId,
      stdTitle,
      finalTitle,
      universe: std.universe || state?.prologue?.universe || null,
      worldTags: Array.from(worldTags),
      hasTag: (t) => worldTags.has(String(t).toLowerCase()) || flags.has(String(t).toLowerCase()),
      reputationLine: repParts.join(" • ") || "Viajante da Dimensão X",
      monster,
      divine,
      unidades: uni
    };
  }

  function getQuestCategory(qId, ev = null) {
    if (ev?.category && DATA?.questCategories?.[ev.category]) return ev.category;
    if (MEMORY_QUESTS[qId]?.category) return MEMORY_QUESTS[qId].category;
    if (DATA?.knownQuestMap?.[qId]?.category) return DATA.knownQuestMap[qId].category;
    if (String(qId || "").startsWith("q_ori_")) return "origin";
    if (String(qId || "").startsWith("q_cont_")) return "continent";
    if (String(qId || "").startsWith("q_wr_")) return "consequence";
    return "canon";
  }

  // 2) Agendador de Cadeias de Consequência (scheduleNext)
  function scheduleNext(state, key, delayCycles = 3) {
    if (!state || !key) return;
    state._wrScheduled = Array.isArray(state._wrScheduled) ? state._wrScheduled : [];
    state._wrTriggeredSched = Array.isArray(state._wrTriggeredSched) ? state._wrTriggeredSched : [];
    if (state._wrTriggeredSched.includes(key) || state._wrScheduled.some((x) => x.key === key)) return;
    const dueCycle = Number(state.cycle || 11) + Math.max(2, Number(delayCycles || 3));
    state._wrScheduled.push({ key, dueCycle });
  }

  function popDueScheduledEvent(state) {
    if (!state || !Array.isArray(state._wrScheduled) || !state._wrScheduled.length) return null;
    const cyc = Number(state.cycle || 0);
    const idx = state._wrScheduled.findIndex((s) => s && cyc >= Number(s.dueCycle || 999));
    if (idx < 0) return null;
    const item = state._wrScheduled.splice(idx, 1)[0];
    state._wrTriggeredSched = Array.isArray(state._wrTriggeredSched) ? state._wrTriggeredSched : [];
    state._wrTriggeredSched.push(item.key);
    const tpl = DATA?.scheduledFollowups?.[item.key];
    if (!tpl) return null;
    return JSON.parse(JSON.stringify({ ...tpl, renderedText: tpl.text, _wrFromSchedule: true }));
  }

  // 3) Escolhas por Final / Caminho Específico (Onda 1)
  function buildDefaultOriginChoice(profile, state, ev, isWebQuest) {
    const choices = Array.isArray(ev?.choices) ? ev.choices : [];
    const advRef = choices.find((c) => c && c.questAdvance)?.questAdvance || null;
    const baseAdvance = isWebQuest && advRef ? { questAdvance: { ...advRef } } : {};
    const title = profile.finalTitle || profile.stdTitle || "";

    if (profile.originId === "humano") {
      if (profile.hasTag("wr_engenheiro_tech")) {
        return {
          label: `🔧 [O Mundo Lembra • ${title || "Engenharia"}] Aplicar gambiarra tática e equipamento balístico (+Exp/+Atl)`,
          effects: { experiencia: 6, atletismo: 4 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "humano_retorno",
          log: "Você resolveu o impasse com engenharia de campo e precisão técnica."
        };
      }
      if (profile.hasTag("wr_barao_rural")) {
        return {
          label: `🌾 [O Mundo Lembra • ${title || "Logística Rural"}] Acionar comboios e suprimentos da fronteira (+12 Uni/+Von)`,
          effects: { unidades: 12, vontade: 5 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "humano_retorno",
          log: "Sua rede de comboios e estradas rurais abriu passagem limpa."
        };
      }
      if (profile.unidades >= 18) {
        return {
          label: `💼 [O Mundo Lembra • ${title || "Capital Humano"}] Acionar mercenários/contatos (-18 Uni • solução garantida)`,
          effects: { unidades: -18, experiencia: 6, vontade: 3 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "humano_retorno",
          log: `Você usou sua rede humana (${title || "Capital & Aço"}) para resolver a situação com dinheiro e contatos.`
        };
      }
      return {
        label: `🤝 [O Mundo Lembra • ${title || "Rede Humana"}] Negociar saída pragmática com contatos locais (+Exp/+Ami)`,
        effects: { experiencia: 5, amizade: 4 },
        ...baseAdvance,
        _isWorldRememberChoice: true,
        _wrScheduleKey: "humano_retorno",
        log: "Você usou lábia e leitura de terreno para sair por cima sem gastar capital."
      };
    }

    if (profile.originId === "mago") {
      if (profile.hasTag("wr_casa_stark")) {
        return {
          label: "❄️ [O Mundo Lembra • Casa Stark] Congelar o ritmo do impasse com disciplina glacial (+Arc/+Von)",
          effects: { arcanismo: 6, vontade: 4 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "mago_retorno",
          log: "A contenção fria da Casa Stark neutralizou a tensão sem desperdício."
        };
      }
      if (profile.hasTag("wr_casa_lennister")) {
        return {
          label: "🎭 [O Mundo Lembra • Casa Lennister] Teia de ilusão e disfarce para virar o jogo (+Arc/+Exp)",
          effects: { arcanismo: 5, experiencia: 5 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "mago_retorno",
          log: "Uma ilusão cirúrgica da Casa Lennister conduziu todos exatamente onde você queria."
        };
      }
      if (profile.hasTag("wr_casa_targerian")) {
        return {
          label: "🔥 [O Mundo Lembra • Casa Targerian] Impor pressão incendiária e resolver na força arcana (+7 Arc)",
          effects: { arcanismo: 7, vontade: 3 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "mago_retorno",
          log: "O fogo soberano da Casa Targerian encerrou a discussão na hora."
        };
      }
      if (profile.hasTag("wr_casa_baratheon")) {
        return {
          label: "⚡ [O Mundo Lembra • Casa Baratheon] Descarga de tempestade para quebrar o cerco (+6 Arc/+4 Atl)",
          effects: { arcanismo: 6, atletismo: 4 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "mago_retorno",
          log: "O trovão da Casa Baratheon abriu caminho num lampejo."
        };
      }
      return {
        label: "🌀 [O Mundo Lembra • Ilha dos Magos] Aplicar a filosofia arcana da sua formação (+Arc/+Exp)",
        effects: { arcanismo: 6, experiencia: 4 },
        ...baseAdvance,
        _isWorldRememberChoice: true,
        _wrScheduleKey: "mago_retorno",
        log: "Você aplicou os ensinamentos da Academia da Ilha dos Magos para virar o cenário."
      };
    }

    if (profile.originId === "monstro") {
      if (profile.hasTag("wr_fera_sem_coleira")) {
        return {
          label: "🩸 [O Mundo Lembra • Fera Sem Coleira] Impor pavor primal e esmagar o obstáculo (+8 Atl)",
          effects: { atletismo: 8, vontade: 2 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "monstro_retorno",
          log: "Sua aura de Fera Sem Coleira silenciou toda resistência antes mesmo do confronto."
        };
      }
      if (profile.hasTag("wr_circo_sobrevivente")) {
        return {
          label: `⛓️ [O Mundo Lembra • ${title || "Correntes Partidas"}] Usar resistência de arena para virar a mesa (+6 Atl/+4 Von)`,
          effects: { atletismo: 6, vontade: 4 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "monstro_retorno",
          log: "Quem sobreviveu às jaulas do picadeiro não recua diante de ameaças menores."
        };
      }
      if (profile.hasTag("wr_paria_pacifico")) {
        return {
          label: `🕊️ [O Mundo Lembra • ${title || "Pária Lúcido"}] Mostrar controle absoluto e quebrar o preconceito (+6 Von/+4 Ami)`,
          effects: { vontade: 6, amizade: 4 },
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "monstro_retorno",
          log: "Sua postura contida desarmou o medo alheio sem derramar sangue."
        };
      }
      return {
        label: `🐾 [O Mundo Lembra • ${title || "Instinto Selvagem"}] Usar rastreio e força bruta controlada (+6 Atl/+4 Exp)`,
        effects: { atletismo: 6, experiencia: 4 },
        ...baseAdvance,
        _isWorldRememberChoice: true,
        _wrScheduleKey: "monstro_retorno",
        log: "Seu instinto predatório encontrou o ponto fraco do obstáculo em segundos."
      };
    }

    if (profile.originId === "divindade") {
      const fe = Number(profile.divine?.fe || 10);
      if (profile.hasTag("wr_eco_roma_sunna")) {
        return {
          label: `🏛️ [O Mundo Lembra • Eco de Roma] Evocar sabedoria da encarnação anterior (+5 Arc/+5 Von • +6 Fé)`,
          effects: { arcanismo: 5, vontade: 5 },
          feAdd: 6,
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "divindade_retorno",
          log: "Memórias de antes da Tomada de Roma por Sunna iluminaram a melhor jogada."
        };
      }
      if (profile.hasTag("wr_altas_castas")) {
        return {
          label: `👑 [O Mundo Lembra • Altas Castas] Acionar patronato nobre e autoridade divina (+5 Ami/+12 Uni • +5 Fé)`,
          effects: { amizade: 5, unidades: 12 },
          feAdd: 5,
          ...baseAdvance,
          _isWorldRememberChoice: true,
          _wrScheduleKey: "divindade_retorno",
          log: "Sua influência nas Altas Castas resolveu o impasse com um único decreto."
        };
      }
      return {
        label: `✨ [O Mundo Lembra • Panteão (Fé ${fe})] Invocar sua autoridade divina e devotos (+5 Ami/+5 Von • +6 Fé)`,
        effects: { amizade: 5, vontade: 5 },
        feAdd: 6,
        ...baseAdvance,
        _isWorldRememberChoice: true,
        _wrScheduleKey: "divindade_retorno",
        log: "Sua aura divina e a influência dos seus devotos dobraram o rumo do encontro."
      };
    }

    return null;
  }

  // 4) Atrito e Bloqueios Reais (Onda 1)
  function applyFrictionAndLocks(profile, ev, isWebQuest) {
    if (!ev || !Array.isArray(ev.choices) || ev.choices.length < 2) return null;
    const notes = [];

    // A) Fera Sem Coleira fecha saídas diplomáticas fáceis (mantendo sempre >= 1 escolha base)
    if (profile.hasTag("wr_fera_sem_coleira") && !isWebQuest) {
      const dipIdx = ev.choices.findIndex((c) =>
        c && !c._isWorldRememberChoice && !c.questFinish && !c.questAdvance &&
        /diplomac|negociar em paz|convencer|pedir ajuda|conversar|acalmar/i.test(String(c.label || ""))
      );
      if (dipIdx >= 0 && ev.choices.length >= 2) {
        ev.choices.splice(dipIdx, 1);
        notes.push("Sua fama de Fera Sem Coleira fechou a saída diplomática neste encontro.");
      }
    }

    // B) Fé Alta / Altas Castas / Capital Alto dá desconto de 25% em custos em Unidades
    if (profile.hasTag("wr_fe_alta") || profile.hasTag("wr_altas_castas") || profile.hasTag("wr_capital_alto")) {
      let discounted = false;
      ev.choices.forEach((c) => {
        if (c?.effects && Number(c.effects.unidades) <= -12) {
          c.effects.unidades = Math.round(Number(c.effects.unidades) * 0.75);
          discounted = true;
        }
      });
      if (discounted) notes.push("Sua influência reduziu em 25% os custos em Unidades neste encontro.");
    }

    // C) Inimigo da CPJAUR ganha respeito/bônus extra em escolhas furtivas ou de submundo
    if (profile.hasTag("wr_inimigo_cpjaur")) {
      let boosted = false;
      ev.choices.forEach((c) => {
        if (c && !c._isWorldRememberChoice && /submundo|mercado negro|fugir|esconder|contraband|sombras/i.test(String(c.label || ""))) {
          c.effects = { ...(c.effects || {}), experiencia: (Number(c.effects?.experiencia) || 0) + 3 };
          boosted = true;
        }
      });
      if (boosted) notes.push("Sua ficha vermelha da CPJAUR rendeu respeito extra (+3 Exp) nas rotas do submundo.");
    }

    return notes.length ? notes.join(" ") : null;
  }

  function buildMemoryEndingChoice(profile, state, ev) {
    const choices = Array.isArray(ev?.choices) ? ev.choices : [];
    const finRef = choices.find((c) => c && c.questFinish)?.questFinish;
    if (!finRef || !finRef.qId) return null;

    const jsonEnds = Array.isArray(DATA?.customQuestEndings) ? DATA.customQuestEndings : [];
    for (const je of jsonEnds) {
      if (je.questId && je.questId !== finRef.qId) continue;
      if (je.requireTag && !profile.hasTag(je.requireTag)) continue;
      return {
        label: je.label,
        effects: je.effects || {},
        feAdd: je.feAdd || 0,
        questFinish: { qId: finRef.qId, route: je.route || je.id, label: je.routeLabel || je.label, endingId: je.id },
        _isWorldRememberEnding: true,
        log: je.log || "Final de memória alcançado."
      };
    }

    for (const h of CUSTOM_QUEST_ENDINGS) {
      if (h.questId && h.questId !== finRef.qId) continue;
      if (typeof h.when === "function" && !h.when(profile, state, ev)) continue;
      const built = h.buildEndingChoice?.(profile, state, ev, finRef);
      if (built) return { ...built, _isWorldRememberEnding: true };
    }

    if (profile.originId === "humano" && profile.unidades >= 25) {
      return {
        label: `💼 [Final de Memória • ${profile.finalTitle || "Consórcio"}] Assumir o controle via contrato e capital (-25 Uni)`,
        effects: { unidades: -25, experiencia: 10, amizade: 6 },
        questFinish: { qId: finRef.qId, route: "wr_humano_capital", label: `Acordo de ${profile.finalTitle || "Capital"}`, endingId: `${finRef.qId}_wr_humano` },
        _isWorldRememberEnding: true,
        log: "Você encerrou a Quest Teia nos seus próprios termos, usando capital e influência humana."
      };
    }
    if (profile.originId === "mago" && profile.hasTag("wr_era_patonildo")) {
      return {
        label: "🌀 [Final de Memória • Ilha dos Magos] Selar o desfecho com magia da Academia (+Arc/+Von)",
        effects: { arcanismo: 10, vontade: 6 },
        questFinish: { qId: finRef.qId, route: "wr_mago_academia", label: `Selo de ${profile.finalTitle || "Ilha dos Magos"}`, endingId: `${finRef.qId}_wr_mago` },
        _isWorldRememberEnding: true,
        log: "Um selo arcano da Academia da Ilha dos Magos reescreveu o final desta história."
      };
    }
    if (profile.originId === "monstro" && profile.hasTag("wr_fera_sem_coleira")) {
      return {
        label: "🩸 [Final de Memória • Fera Sem Coleira] Destruir o impasse pela supremacia primal (+Atl)",
        effects: { atletismo: 12, vontade: 4 },
        questFinish: { qId: finRef.qId, route: "wr_monstro_feral", label: "Supremacia da Fera Sem Coleira", endingId: `${finRef.qId}_wr_monstro` },
        _isWorldRememberEnding: true,
        log: "Nenhuma trama sobreviveu à sua presença de Fera Sem Coleira."
      };
    }
    if (profile.originId === "divindade" && Number(profile.divine?.fe || 0) >= 30) {
      return {
        label: `✨ [Final de Memória • Panteão (Fé ${profile.divine.fe})] Consagrar o desfecho sob seu Clero (+Ami/+Von)`,
        effects: { amizade: 8, vontade: 8 },
        feAdd: 12,
        questFinish: { qId: finRef.qId, route: "wr_divindade_fe", label: `Milagre de ${profile.finalTitle || "Divindade"}`, endingId: `${finRef.qId}_wr_divindade` },
        _isWorldRememberEnding: true,
        log: "Seu clero e sua fé selaram um final digno de uma divindade renascida."
      };
    }
    return null;
  }

  // 5) Motor Universal de Reação
  function enrichEvent(state, ev, opts = {}) {
    if (!state || !ev || ev._wrEnriched || ev.isPrologue || ev._isOriginExt || ev._isMonsterEvo) return ev;
    if (Number(state.cycle || 0) < 11 && !opts.forceWebQuest) return ev;
    if (!Array.isArray(ev.choices) || !ev.choices.length) return ev;

    ev._wrEnriched = true;
    const profile = getMemoryProfile(state);
    const isWebQuest = Boolean(
      opts.forceWebQuest ||
      String(ev.npcName || "").includes("Quest Teia") ||
      ev.choices.some((c) => c && (c.questAdvance || c.questFinish || c.questCombat))
    );

    if (isWebQuest) {
      const qId = opts.qId || state.quests?.activeId || ev.choices.find((c) => c?.questAdvance?.qId || c?.questFinish?.qId)?.questAdvance?.qId || ev.choices.find((c) => c?.questFinish?.qId)?.questFinish?.qId || null;
      const cat = getQuestCategory(qId, ev);
      const catMeta = DATA?.questCategories?.[cat];
      ev._questCategory = cat;
      if (catMeta && ev.npcName && !String(ev.npcName).includes(catMeta.icon)) {
        ev.npcName = `${catMeta.icon} ${ev.npcName}`;
      }
    }

    // A) Atritos & Bloqueios Reais
    const frictionNote = applyFrictionAndLocks(profile, ev, isWebQuest);

    // B) Reação narrativa (específica primeiro, depois pool anti-repetição por categoria)
    const txt = String(ev.renderedText || ev.text || "");
    const reactions = Array.isArray(DATA?.contextReactions) ? DATA.contextReactions : [];
    const matchedRx = reactions.find((rx) => {
      if (!rx || !rx.requireTag || !rx.matchText) return false;
      if (!profile.hasTag(rx.requireTag)) return false;
      return new RegExp(rx.matchText, "i").test(txt);
    });

    let rxNote = matchedRx?.note || null;
    if (!rxNote && DATA?.categoryReactions) {
      const evCat = ev.category || (isWebQuest ? "arc" : "general");
      const catPool = DATA.categoryReactions[evCat] || DATA.categoryReactions.general;
      const rawEntry = catPool?.[profile.originId];
      const tpl = Array.isArray(rawEntry)
        ? pickNonRepeating(rawEntry, state, `cat_${evCat}_${profile.originId}`)
        : rawEntry;
      if (tpl) rxNote = tpl.replace(/\{TITLE\}/g, profile.finalTitle || profile.stdTitle || profile.originId);
    }

    const combinedNote = [rxNote, frictionNote].filter(Boolean).join(" ");
    if (combinedNote && !txt.includes("[O Mundo Lembra]")) {
      const line = `\n\n🌍 [O Mundo Lembra] ${combinedNote}`;
      if (ev.renderedText) ev.renderedText += line;
      else if (ev.text) ev.text += line;
    }

    // C) Hooks customizados (inclusive Expansão dos Continentes)
    for (const h of CUSTOM_QUEST_HOOKS) {
      if (ev.choices.length >= 5) break;
      if (h.questId && h.questId !== opts.qId) continue;
      if (typeof h.when === "function" && !h.when(profile, state, ev)) continue;
      const ch = h.buildChoice?.(profile, state, ev);
      if (ch && !ev.choices.some((c) => c && c.label === ch.label)) {
        ev.choices.push({ ...ch, _isWorldRememberChoice: true });
      }
    }

    // D) Final alternativo nas etapas finais de Quest Teia
    const isFinalStage = isWebQuest && ev.choices.some((c) => c && c.questFinish);
    if (isFinalStage && ev.choices.length < 5 && !ev.choices.some((c) => c?._isWorldRememberEnding)) {
      const endChoice = buildMemoryEndingChoice(profile, state, ev);
      if (endChoice) ev.choices.push(endChoice);
      return ev;
    }

    // E) Escolha específica de Final/Caminho
    const lastCyc = Number(state._wrLastChoiceCycle || -99);
    const allowChoice = isWebQuest || (Number(state.cycle || 0) - lastCyc >= 2);
    if (allowChoice && ev.choices.length < 5 && !ev.choices.some((c) => c?._isWorldRememberChoice) && !ev._wrFromSchedule) {
      const originChoice = buildDefaultOriginChoice(profile, state, ev, isWebQuest);
      if (originChoice) {
        ev.choices.push(originChoice);
        if (!isWebQuest) state._wrLastChoiceCycle = Number(state.cycle || 0);
      }
    }

    return ev;
  }

  // 6) Wrappers (WorldPulse anti-spam/variado, Quests, Run, LivingWorld)
  function installWrappers() {
    // 6a) Fix do spam do Mundo Vivo v3.0 (engine/world-pulse.js)
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._wrPulseWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._wrPulseWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        // Durante o prólogo ativo (ciclos 1..10), não polui o Registro da Vida com bônus regional repetido
        if (state?.prologue && !state.prologue.done && Number(state.cycle || 0) <= 10) {
          return [];
        }
        const prevLen = Array.isArray(state?.chronicle) ? state.chronicle.length : 0;
        const logs = origApply.apply(this, arguments) || [];
        const locId = String(state?.locationId || "").toLowerCase();
        const pool = DATA?.continentPulsePools?.[locId];
        if (pool && pool.length && Array.isArray(state?.chronicle) && state.chronicle.length > prevLen) {
          const varied = pickNonRepeating(pool, state, `pulse_${locId}`);
          if (varied) {
            const addedCount = state.chronicle.length - prevLen;
            for (let i = 0; i < addedCount; i++) {
              const entry = state.chronicle[i];
              if (entry && Array.isArray(entry.chips) && ((entry.chips.includes("Mundo Vivo v3.0") || entry.chips.includes("Crônica do Mundo")) || entry.chips.includes("Crônica do Mundo"))) {
                if (typeof entry.text === "string" && entry.text.includes("[")) {
                  entry.text = varied;
                  break;
                }
              }
            }
          }
        }
        return logs;
      };
    }

    // 6b) Quests Teia
    const Quests = window.MVLife?.Quests;
    if (Quests && !Quests._wrWrapped) {
      Quests._wrWrapped = true;
      if (typeof Quests.getNextWebQuestEvent === "function") {
        const origNext = Quests.getNextWebQuestEvent;
        Quests.getNextWebQuestEvent = function (state) {
          const ev = origNext.apply(this, arguments);
          return ev ? enrichEvent(state, ev, { forceWebQuest: true, qId: state?.quests?.activeId }) : ev;
        };
      }
      if (typeof Quests.buildWebQuestEvent === "function") {
        const origBuilt = Quests.buildWebQuestEvent;
        Quests.buildWebQuestEvent = function (state, qId, stage) {
          const ev = origBuilt.apply(this, arguments);
          return ev ? enrichEvent(state, ev, { forceWebQuest: true, qId }) : ev;
        };
      }
    }

    // 6c) Run (stepCycle + resolveCycleEvent para agendar cadeias)
    const Run = window.MVLife?.Run;
    if (Run && !Run._wrWrapped) {
      Run._wrWrapped = true;
      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          if (state && !state.pendingEvent && Number(state.cycle || 0) >= 12) {
            const dueEv = popDueScheduledEvent(state);
            if (dueEv) {
              state.pendingEvent = enrichEvent(state, dueEv);
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }
          }
          const res = origStep.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target?.pendingEvent) enrichEvent(target, target.pendingEvent);
          return res;
        };
      }
      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && picked?._wrScheduleKey) {
            scheduleNext(target, picked._wrScheduleKey, 3);
          }
          return res;
        };
      }
    }

    // 6d) Diário do Mundo Vivo
    const LW = window.MVLife?.LivingWorld;
    if (LW && !LW._wrWrapped && typeof LW.buildDiaryInnerHtml === "function") {
      LW._wrWrapped = true;
      const origDiary = LW.buildDiaryInnerHtml;
      LW.buildDiaryInnerHtml = function (state) {
        const html = origDiary.apply(this, arguments);
        if (!state || !html || html.includes("mv-wr-diary-card")) return html;
        const p = getMemoryProfile(state);
        const tagPills = p.worldTags
          .filter((t) => t.startsWith("wr_"))
          .slice(0, 6)
          .map((t) => `<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:rgba(15,23,42,0.85);border:1px solid rgba(168,85,247,0.45);color:#e9d5ff;">${t.replace(/^wr_/, "").replace(/_/g, " ")}</span>`)
          .join(" ");
        const card = `
          <div class="mv-wr-diary-card" style="margin-bottom:10px;padding:10px 12px;border-radius:10px;background:linear-gradient(135deg,rgba(30,27,75,0.65),rgba(15,23,42,0.85));border:1px solid rgba(168,85,247,0.4);">
            <div style="font-size:12px;font-weight:700;color:#d8b4fe;margin-bottom:4px;">🌍 Reputação Global</div>
            <div style="font-size:12px;color:#f1f5f9;margin-bottom:6px;">${p.reputationLine}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">${tagPills || '<span style="font-size:11px;color:#94a3b8;">Sua lenda ainda está se formando nos ciclos.</span>'}</div>
          </div>`;
        return card + html;
      };
    }
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._WORLD_REMEMBER_DATA = data;
    if (Array.isArray(data.consequenceEvents)) {
      if (Array.isArray(window.MVLife._EVENTOS_FINAL)) {
        addUniqueById(window.MVLife._EVENTOS_FINAL, data.consequenceEvents);
      } else if (window.MVLife._EVENTOS_FINAL && Array.isArray(window.MVLife._EVENTOS_FINAL.events)) {
        addUniqueById(window.MVLife._EVENTOS_FINAL.events, data.consequenceEvents);
      }
      if (typeof window.MVLife?.EventDirector?.registerEvents === "function") {
        window.MVLife.EventDirector.registerEvents(data.consequenceEvents);
      }
    }
  }

  function registerQuestChoiceHook(hookDef) {
    if (hookDef?.id && !CUSTOM_QUEST_HOOKS.some((h) => h.id === hookDef.id)) CUSTOM_QUEST_HOOKS.push(hookDef);
  }
  function registerQuestEnding(endingDef) {
    if (endingDef?.id && !CUSTOM_QUEST_ENDINGS.some((e) => e.id === endingDef.id)) CUSTOM_QUEST_ENDINGS.push(endingDef);
  }
  function registerMemoryQuest(qId, def) {
    if (!qId || !def) return;
    MEMORY_QUESTS[qId] = { category: def.category || "consequence", ...def };
    if (typeof window.MVLife?.Quests?.registerWebQuest === "function" && Array.isArray(def.stages)) {
      try { window.MVLife.Quests.registerWebQuest(qId, def); } catch (_) {}
    }
  }
  function registerContinentPack(continentId, def) {
    if (!continentId || !def) return;
    CONTINENT_PACKS[continentId] = def;
    if (Array.isArray(def.events)) applyData({ consequenceEvents: def.events });
    if (Array.isArray(def.questHooks)) def.questHooks.forEach(registerQuestChoiceHook);
    if (Array.isArray(def.questEndings)) def.questEndings.forEach(registerQuestEnding);
  }

  function init() {
    installWrappers();
    if (DATA) {
      applyData(DATA);
    } else if (typeof fetch === "function") {
      fetch("./data/world-remember.json?v=3.3.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 600);
  }

  window.MVLife.WorldRemember = {
    init,
    applyData,
    getMemoryProfile,
    getQuestCategory,
    enrichEvent,
    scheduleNext,
    registerQuestChoiceHook,
    registerQuestEnding,
    registerMemoryQuest,
    registerContinentPack,
    getRegisteredContinents: () => Object.keys(CONTINENT_PACKS)
  };
})();
