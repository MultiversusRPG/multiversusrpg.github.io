window.MVLife = window.MVLife || {};

window.MVLife.Run = (() => {
  const NARRATIVE_READ_PAUSE_MS = 1200;
  const choiceAmountPattern = /([+−-])\s*(\d+(?:[.,]\d+)?\s*[kK]?)\s*(%(?:\s*(?:HP(?:\s*\/\s*NX)?|Nexus|NX|Info|Sa[uú]de|Exposi[cç][aã]o|Cartaz|Patente|D\.R\.A\.G\.O\.N\.?))?|Unidades?|Uni\b|HP\b|Sa[uú]de\b|Nexus\b|NX\b|Info\b|Exposi[cç][aã]o\b|Afinidade\b|Amizade\b|Selo\s+de\s+Comando\b|Selos?\b|Patente\b|D\.R\.A\.G\.O\.N\.?|PG\b|Def(?:esa)?\b|Arcanismo\b|Experi[eê]ncia\b|Vontade\b|Atletismo\b|Setinhas?\b|Cartaz\b|Rel[ií]quia\b|Unidade\b|Item\b|Faixa\b|Arc\b|Atl\b|Exp\b|Von\b|Ami\b)?/gi;
  const NIGHT_POSTURES = Object.freeze({
    sombra: Object.freeze({
      label: "Sombra",
      description: "Reduz rastros e favorece a evasão quando há risco de interceptação.",
      reconAmbushChance: 0.34,
      hideAmbushChance: 0.06,
      infoBonus: 0,
      recoveryBonus: 0
    }),
    vigilancia: Object.freeze({
      label: "Vigilância",
      description: "Amplia a leitura dos rivais e ajuda a perceber emboscadas.",
      reconAmbushChance: 0.24,
      hideAmbushChance: 0.08,
      infoBonus: 8,
      recoveryBonus: 0
    }),
    canalizacao: Object.freeze({
      label: "Canalização",
      description: "Concentra energia para recuperar ao amanhecer, mas deixa rastro fora da Base.",
      reconAmbushChance: 0.48,
      hideAmbushChance: 0.18,
      infoBonus: 0,
      recoveryBonus: 0.04
    })
  });

  function describeChoiceAmount(sign, unit, source, offset, matchLength) {
    const context = `${unit || ""} ${source.slice(Math.max(0, offset - 36), offset + matchLength + 36)}`;
    const target = unit && unit !== "%" ? unit : context;
    const isGain = sign === "+";
    if (/HP|sa[uú]de|vida/i.test(target)) return isGain ? "recuperação física" : "risco físico";
    if (/unidades?|\buni\b/i.test(target)) return isGain ? "recursos adicionais" : "custo em recursos";
    if (/nexus|\bnx\b|energia/i.test(target)) return isGain ? "recuperação de energia" : "gasto de energia";
    if (/info|dossi[eê]|pista/i.test(target)) return isGain ? "pistas adicionais" : "perda de informação";
    if (/afinidade|amizade|v[ií]nculo|\bami\b/i.test(target)) return isGain ? "aproximação" : "atrito";
    if (/exposi[cç][aã]o/i.test(target)) return isGain ? "maior exposição" : "rastro reduzido";
    if (/selos?|selo\s+de\s+comando/i.test(target)) return "Selo de Comando";
    if (/cartaz|patente|d\.r\.a\.g\.o\.n|recompensa|rel[ií]quia|faixa|item/i.test(target)) return isGain ? "recompensa adicional" : "perda de recompensa";
    if (/arcanismo|experi[eê]ncia|\b(?:arc|atl|exp|von)\b|vontade|atletismo|atributo|\bpg\b|defesa|setinhas/i.test(target)) return isGain ? "avanço de personagem" : "desgaste de personagem";
    return isGain ? "benefício possível" : "risco ou custo";
  }

  function sanitizeChoiceLabel(label) {
    return String(label ?? "")
      .replace(/\b(Teste\s+(?:de\s+)?[\p{L}.-]+)\s+\d+\b/giu, "$1")
      .replace(/\bse\s+(?:Exp|Experi[eê]ncia)\s*(?:≥|>=|>)\s*\d+%?/gi, "se tiver experiência suficiente")
      .replace(/\b(?:Exp|Experi[eê]ncia)\s*(?:≥|>=|>)\s*\d+%?/gi, "experiência elevada")
      .replace(choiceAmountPattern, (match, sign, amount, unit = "", offset, source) =>
        describeChoiceAmount(sign, unit, source, offset, match.length))
      .replace(/\b(?:gastar|pagar|queimar|custa|custo(?:\s+de)?)\s+\d+\s+(?:Unidades?|Uni)\b/gi, (match) =>
        match.replace(/\d+\s+(?:Unidades?|Uni)\b/i, "recursos"))
      .replace(/\b\d+\s+(?:Unidades?|Uni)\b/gi, "recursos")
      .replace(/\bChance\s*:\s*\d+(?:[.,]\d+)?%/gi, "Chance variável")
      .replace(/\(\s*\)/g, "")
      .replace(/\(\s*[,;|•]\s*/g, "(")
      .replace(/\s*[,;|•]\s*\)/g, ")")
      .replace(/\s{2,}/g, " ")
      .replace(/\(\s+/g, "(")
      .replace(/\s+\)/g, ")")
      .trim();
  }

  function pickCycleNpc(locationId, namesData, liveSync, stateRef = null) {
    if (stateRef && window.MVLife?.Bonds?.pickRecurringOrNewNpc) {
      const fb = pickCycleNpc(locationId, namesData, liveSync, null);
      return window.MVLife.Bonds.pickRecurringOrNewNpc(stateRef, fb);
    }
    const locNpcs = (liveSync?.npcs || []).filter((n) => n?.name);
    const poolNames = [
      ...(namesData?.npcNames || []),
      ...(namesData?.names || []),
      ...(namesData?.firstNames || []),
      ...locNpcs.map((n) => n.name),
      "Ren Kojima", "Sora Takahashi", "Kaelen", "Lyra", "Toshiro", "Ayame", "Dante", "Mira"
    ].filter(Boolean);
    const name = poolNames[Math.floor(Math.random() * poolNames.length)] || "Viajante";
    const found = locNpcs.find((n) => n.name === name);
  window.MVLife.Run = { name, img: found?.img || "" };
  }




  const SEARCH_THEMES = ["Dragon Ball", "Naruto", "Bleach", "One Piece", "Kurushimu • Jujutsu", "Shamium", "Grécia", "Dimensão X"];

  function isLobbyAdventurePhase(state) {
    return Boolean(state &&
      (state.phase === "adventure_day" || state.phase === "adventure_night") &&
      !(state.warPeriod === "dia0" && !state.warTutorialDone));
  }

  function ensureNightPosture(state) {
    if (!state) return "sombra";
    if (!Object.prototype.hasOwnProperty.call(NIGHT_POSTURES, state.nightPosture)) {
      state.nightPosture = "sombra";
    }
    return state.nightPosture;
  }

  function setNightPosture(state, posture) {
    if (!state || state.phase !== "adventure_night" || state.pendingEvent ||
      (Array.isArray(state.pendingEventQueue) && state.pendingEventQueue.length) ||
      state.activeCombat || state.activePve) {
      return { ok: false, msg: "A Postura Noturna só pode ser trocada antes da ação da noite." };
    }
    if (!Object.prototype.hasOwnProperty.call(NIGHT_POSTURES, posture)) {
      return { ok: false, msg: "Postura Noturna inválida." };
    }
    state.nightPosture = posture;
    saveRun(state);
    return { ok: true, posture };
  }

  function getNewChronicleEntries(state, previousEntry) {
    if (!Array.isArray(state?.chronicle)) return [];
    if (!previousEntry) return state.chronicle.slice();
    const previousIndex = state.chronicle.indexOf(previousEntry);
    return state.chronicle.slice(0, previousIndex >= 0 ? previousIndex : 1);
  }

  function queueLobbyResult(state, entries) {
    if (!canShowLobbyResult(state)) return false;
    const resultEntries = (Array.isArray(entries) ? entries : [entries])
      .filter((entry) => entry && typeof entry.text === "string" && entry.text.trim());
    if (!resultEntries.length) return false;

    state.pendingLobbyResult = {
      meta: resultEntries[0].meta || "",
      text: resultEntries.map((entry) => entry.text.trim()).join("\n\n"),
      prompt: resultEntries.find((entry) => entry.prompt)?.prompt || "",
      choiceLabel: resultEntries.find((entry) => entry.choiceLabel)?.choiceLabel || "",
      chips: [...new Set(resultEntries.flatMap((entry) => Array.isArray(entry.chips) ? entry.chips : []))]
    };
    saveRun(state);
    return true;
  }

  function canShowLobbyResult(state) {
    return Boolean(isLobbyAdventurePhase(state) &&
      !state.pendingEvent &&
      !(Array.isArray(state.pendingEventQueue) && state.pendingEventQueue.length) &&
      !state.activeCombat &&
      !state.activePve);
  }

  function getPendingLobbyResult(state) {
    return canShowLobbyResult(state) ? state.pendingLobbyResult || null : null;
  }

  function dismissLobbyResult(state) {
    if (!state?.pendingLobbyResult) return false;
    state.pendingLobbyResult = null;
    saveRun(state);
    return true;
  }

  function canLootCorpse(state, isImmediateKill = false) {
    return Boolean(state && (
      isImmediateKill ||
      (isLobbyAdventurePhase(state) && !state.pendingEvent &&
        !(Array.isArray(state.pendingEventQueue) && state.pendingEventQueue.length))
    ));
  }

  function consumeCorpseLootPeriod(state, isImmediateKill = false) {
    if (!canLootCorpse(state, isImmediateKill) || isImmediateKill) return false;
    advanceWarPeriod(state);
    return true;
  }

  function buildPrologueEvent(state, rules, expansionData) {
    if (window.MVLife?.Prologue?.buildEvent) {
      if (state.cycle === 1) {
        const legTraits = window.MVLife?.Endgame?.getUnlockedLegacyTraits ? window.MVLife.Endgame.getUnlockedLegacyTraits() : [];
        if (legTraits.length && !state.endgame?.legacyTrait) {
          const bestLt = legTraits[legTraits.length - 1];
          const eg0 = window.MVLife.Endgame.ensureEndgameState(state);
          eg0.legacyTrait = bestLt.name;
          state.stats.experiencia = (state.stats.experiencia || 0) + 6;
          state.stats.vontade = (state.stats.vontade || 0) + 4;
          pushChron(state, `✨ [Traço de Legado Ativado] ${bestLt.name} (${bestLt.desc})`, ["Legado do Álbum"]);
        }
      }
      return window.MVLife.Prologue.buildEvent(state, rules, expansionData);
    }
    const locObj = rules.locations.find((l) => l.id === state.locationId) || { id: state.locationId, name: "Dimensão X" };
    const locName = locObj.name;
    const c = state.cycle;
    state.prologue = state.prologue || { universe: null, style: null, done: false };

    if (c === 1) {
      const legTraits = window.MVLife?.Endgame?.getUnlockedLegacyTraits ? window.MVLife.Endgame.getUnlockedLegacyTraits() : [];
      if (legTraits.length && !state.endgame?.legacyTrait) {
        const bestLt = legTraits[legTraits.length - 1];
        const eg0 = window.MVLife.Endgame.ensureEndgameState(state);
        eg0.legacyTrait = bestLt.name;
        state.stats.experiencia = (state.stats.experiencia || 0) + 6;
        state.stats.vontade = (state.stats.vontade || 0) + 4;
        pushChron(state, `✨ [Traço de Legado Ativado] ${bestLt.name} (${bestLt.desc})`, ["Legado do Álbum"]);
      }
      return {
        id: "pro_1_universe", npcName: "Prólogo • Eco Dimensional",
        renderedText: `[Prólogo — Ano 1] Ao abrir os olhos em ${locName}, uma ressonância antiga vibra em sua alma. De qual eco do multiverso você herda sua primeira centelha?`,
        choices: [
          { label: "🟠 Eco de Dragon Ball (Ki, treino extremo e superação)", effects: { atletismo: 8, vontade: 6 }, setPrologueUni: "Dragon Ball", log: "Seu sangue respondeu ao fluxo de Ki de Dragon Ball (+8 Atl, +6 Von)." },
          { label: "🌀 Eco de Naruto (Chakra, tática e leitura ninja)", effects: { experiencia: 8, arcanismo: 6 }, setPrologueUni: "Naruto", log: "Seus canais internos despertaram em ritmo de Chakra (+8 Exp, +6 Arc)." },
          { label: "⚔️ Eco de Bleach (Reiatsu, lâmina e pressão espiritual)", effects: { arcanismo: 8, vontade: 6 }, setPrologueUni: "Bleach", log: "Uma pressão espiritual silenciosa condensou ao seu redor (+8 Arc, +6 Von)." },
          { label: "🏴‍☠️ Eco de One Piece (Haki, ambição e laços de tripulação)", effects: { vontade: 8, amizade: 6 }, setPrologueUni: "One Piece", log: "Sua determinação ecoou a Vontade dos mares (+8 Von, +6 Ami)." },
          { label: `🌍 Herança Pura de ${locName} (Foco regional da Dimensão X)`, effects: { experiencia: 6, amizade: 6, unidades: 14 }, setPrologueUni: "Dimensão X", log: `Você abraçou as raízes próprias de ${locName} (+6 Exp, +6 Ami, +14 Uni).` }
        ]
      };
    }
    if (c === 2) {
      return {
        id: "pro_2_arrival", npcName: "Prólogo • Primeiros Passos",
        renderedText: `[Prólogo — Ano 2] Crescendo em ${locName}, o que definiu sua sobrevivência nos primeiros anos na Dimensão X?`,
        choices: [
          { label: "Treino corporal diário nas ruas e arenas locais", effects: { atletismo: 10, saude: 6 }, temp: { obsessao: 1 }, log: "Seu corpo endureceu cedo diante dos perigos locais (+10 Atl, +6 Saúde)." },
          { label: "Estudo clandestino de circuitos, livros e segredos", effects: { arcanismo: 10, experiencia: 6 }, temp: { ambicao: 1 }, log: "Você decifrou fundamentos arcanos muito antes dos outros (+10 Arc, +6 Exp)." },
          { label: "Observação fria, bicos e leitura de pessoas", effects: { experiencia: 10, unidades: 14 }, temp: { ambicao: 1 }, log: "Aprendeu a ler o mundo e garantir recursos próprios (+10 Exp, +14 Uni)." },
          { label: "Apoio de aliados e comunidade local", effects: { amizade: 12, vontade: 6 }, temp: { compaixao: 2 }, log: "Construiu laços firmes desde cedo (+12 Ami, +6 Von)." }
        ]
      };
    }
    if (c === 3) {
      const uni = state.prologue.universe || "Dimensão X";
      return {
        id: "pro_3_technique", npcName: "Prólogo • Primeira Técnica",
        renderedText: `[Prólogo — Ano 3] Um incidente súbito testa seus reflexos em ${locName}. Qual disciplina você desperta como sua primeira Técnica de Memória?`,
        choices: [
          { label: `⚡ Despertar Técnica do meu Eco (${uni})`, effects: { vontade: 6 }, setPrologueStyle: "uni", grantPrologueTech: "uni", log: `Você manifestou a técnica assinatura ligada a ${uni}!` },
          { label: `📍 Aprender a Técnica Tradicional de ${locName}`, effects: { experiencia: 6 }, setPrologueStyle: "reg", grantPrologueTech: "reg", log: `Os costumes de ${locName} moldaram sua técnica de combate!` },
          { label: "🥊 Disciplina Marcial / Foco Tático (Corpo e Vontade)", effects: { atletismo: 6 }, setPrologueStyle: "fisica", grantPrologueTech: "fisica", log: "Você lapidou instintos físicos e disciplina de batalha!" },
          { label: "🧪 Alquimia / Investigação (Suporte e Leitura)", effects: { arcanismo: 6 }, setPrologueStyle: "tatica", grantPrologueTech: "tatica", log: "Você dominou preparo tático e leitura rápida de rivais!" }
        ]
      };
    }
    if (c === 4) {
      const uni = state.prologue.universe || "Dimensão X";
      return {
        id: "pro_4_item", npcName: "Prólogo • Relíquia Inicial",
        renderedText: `[Prólogo — Ano 4] Um encontro marcante em ${locName} coloca um equipamento decisivo em suas mãos. O que você escolhe guardar?`,
        choices: [
          { label: `🎒 Herança Regional de ${locName}`, effects: { amizade: 4 }, grantPrologueItem: "reg", log: `Você recebeu a relíquia tradicional de ${locName}!` },
          { label: `✨ Relíquia do Eco (${uni})`, effects: { experiencia: 4 }, grantPrologueItem: "uni", log: `Você encontrou um artefato ligado ao eco de ${uni}!` },
          { label: "💰 Recusar relíquias e cobrar uma bolsa cheia de Unidades (+32 Uni)", effects: { unidades: 32, experiencia: 4 }, temp: { ambicao: 1 }, log: "Preferiu liquidez e liberdade financeira (+32 Unidades)." }
        ]
      };
    }
    if (c === 5) {
      const uni = state.prologue.universe || "Dimensão X";
      return {
        id: "pro_5_passive", npcName: "Prólogo • Traço de Combate",
        renderedText: `[Prólogo — Ano 5] Suas experiências se cristalizam em um traço permanente. Qual passiva define sua postura?`,
        choices: [
          { label: `🔥 Traço Passivo do Eco (${uni})`, effects: { vontade: 6 }, grantProloguePassive: "uni", temp: { obsessao: 1 }, log: `Sua aura fixou uma passiva exclusiva de ${uni}!` },
          { label: `🛡️ Passiva Hereditária de ${locName}`, effects: { saude: 6 }, grantProloguePassive: "reg", temp: { justica: 1 }, log: `O ambiente de ${locName} forjou sua passiva natural!` },
          { label: "🎯 Passiva Tática da Dimensão X (Base)", effects: { experiencia: 6 }, grantProloguePassive: "base", temp: { ambicao: 1 }, log: "Você desenvolveu uma passiva versátil para qualquer arena!" }
        ]
      };
    }
    // Ciclo 6: Consolidação da Build (1ª Habilidade Ativa + Liberação dos 9 Focos!)
    const uni = state.prologue.universe || "Dimensão X";
    return {
      id: "pro_6_active", npcName: "Prólogo • Despertar Final",
      renderedText: `[Prólogo — Ano 6 • Fim do Draft Inicial] Sua base está pronta! Combinando sua origem, ${locName} e o eco de ${uni}, qual golpe assinatura você desperta antes de iniciar sua vida livre?`,
      choices: [
        { label: `⚡ Despertar Habilidade Ativa de ${uni}`, effects: { arcanismo: 5, atletismo: 5 }, grantPrologueActive: "uni", finishPrologue: true, log: `Draft concluído! Sua habilidade assinatura de ${uni} despertou e os 9 Focos foram liberados!` },
        { label: "⚔️ Despertar Habilidade Ativa Clássica da Dimensão X", effects: { experiencia: 6, vontade: 5 }, grantPrologueActive: "base", finishPrologue: true, log: "Draft concluído! Sua técnica assinatura da Dimensão X despertou e os 9 Focos foram liberados!" }
      ]
    };
  }

  function triggerSearchMilestoneEvent(state, kind, pctReached, rules, expansionData) {
    const sp = state.searchProgress;
    const isMaster = kind === "master";
    if (pctReached === 50) {
      const shuffled = SEARCH_THEMES.slice().sort(() => Math.random() - 0.5);
      const t1 = shuffled[0], t2 = shuffled[1];
      state.pendingEvent = {
        id: `ev_search_50_${kind}_${state.cycle}`,
        npcName: isMaster ? "Pista de Mestre (50%)" : "Pista de Relíquia (50%)",
        renderedText: isMaster
          ? `🥋 [Busca de Mestre — 50%] Suas investigações revelaram duas trilhas promissoras! Qual tema deseja rastrear até 100% para garantir sua escolha?`
          : `🎒 [Busca de Itens — 50%] Informantes apontaram dois mercados ocultos! Qual tema deseja rastrear até 100% para escolher sua relíquia?`,
        choices: [
          { label: `Seguir trilha de ${t1}`, setSearchTheme: { kind, theme: t1 }, log: `Você concentrou a busca no tema ${t1} (rumo a 100%)!` },
          { label: `Seguir trilha de ${t2}`, setSearchTheme: { kind, theme: t2 }, log: `Você concentrou a busca no tema ${t2} (rumo a 100%)!` }
        ]
      };
      saveRun(state);
      return true;
    }

    // 100%: Escolher qualquer habilidade/técnica ou item do tema escolhido (com bônus de raridade!)
    const theme = (isMaster ? sp.masterTheme : sp.itemTheme) || pick(SEARCH_THEMES);
    if (isMaster) {
      const poolA = (rules.actives || []).filter((a) => (theme === "Dimensão X" ? (!a.universe || /Dimensão X|Eltoriel|Fissuras|Cidade|Itália|CPJAUR/i.test(a.universe)) : String(a.universe || "").toLowerCase().includes(theme.split(" ")[0].toLowerCase())) && !(state.acquiredActives || []).some((x) => x.id === a.id));
      const poolP = (rules.passives || []).filter((p) => (theme === "Dimensão X" ? (!p.universe || /Dimensão X|Eltoriel|Fissuras|Cidade|Itália|CPJAUR/i.test(p.universe)) : String(p.universe || "").toLowerCase().includes(theme.split(" ")[0].toLowerCase())) && !(state.acquiredPassives || []).some((x) => x.id === p.id));
      const allTechs = [...MEMORY_TECH_DEFS, makeTechInstance, advanceTechProficiency, ...(expansionData?.animeTechniques || [])].filter((t) => (theme === "Dimensão X" ? !t.universe : t.universe === theme) && !(state.techniques || []).some((x) => x.id === t.id));
      const opts = [
        ...poolA.map((a) => ({ label: `⚡ Ativa: ${a.name} (${a.scale || "combate"})`, claimSearch: { kind: "master", sub: "active", id: a.id }, log: `Mestre de ${theme} ensinou ${a.name} com maestria rara!` })),
        ...poolP.map((p) => ({ label: `✨ Passiva: ${p.name}`, claimSearch: { kind: "master", sub: "passive", id: p.id }, log: `Mestre de ${theme} gravou a passiva ${p.name} em você!` })),
        ...allTechs.map((t) => ({ label: `📘 Técnica: ${t.name} (${t.battleLabel})`, claimSearch: { kind: "master", sub: "tech", id: t.id }, log: `Mestre de ${theme} ensinou a Técnica ${t.name}!` }))
      ].slice(0, 5);
      if (!opts.length) {
        opts.push({ label: "Treino intensivo com o Mestre (+14 Vontade, +10 Exp)", effects: { vontade: 14, experiencia: 10 }, claimSearch: { kind: "master", sub: "none" }, log: "Você já dominava os segredos desse tema e recebeu treino intenso (+14 Von, +10 Exp)." });
      }
      state.pendingEvent = {
        id: `ev_search_100_master_${state.cycle}`,
        npcName: `Mestre de ${theme} (100%)`,
        renderedText: `🥋 [Busca Concluída — 100% • ${theme}] Você encontrou o Mestre que procurava! Escolha a recompensa do tema ${theme} (chance elevada de Rank Raro):`,
        choices: opts
      };
    } else {
      const regItem = expansionData?.regionalStarters?.[state.locationId]?.item;
      const poolI = (expansionData?.items || []).filter((it) => (theme === "Dimensão X" ? (!it.universe || /Dimensão X|Eltoriel|Fissuras|Cidade|Itália|CPJAUR|Inglaterra|Continente/i.test(it.universe)) : String(it.universe || "").toLowerCase().includes(theme.split(" ")[0].toLowerCase())) && !(state.acquiredItems || []).some((x) => x.id === it.id));
      if (theme === "Dimensão X" && regItem && !(state.acquiredItems || []).some((x) => x.id === regItem.id)) poolI.push(regItem);
      const fallbackI = poolI.length ? poolI : (expansionData?.items || []).filter((it) => !(state.acquiredItems || []).some((x) => x.id === it.id)).slice(0, 4);
      const opts = fallbackI.slice(0, 5).map((it) => {
        const normalized = { ...it, rpText: it.rpText || it.rpDesc || it.desc || "", effectText: it.effectText || it.desc || "", hooks: it.hooks && typeof it.hooks === "object" ? it.hooks : {} };
        return {
          label: `🎒 ${normalized.name} (Rank ${normalized.rarity || "B"}) — ${normalized.effectText.slice(0, 55)}`,
          claimSearch: { kind: "item", id: normalized.id },
          log: `Relíquia conquistada em ${theme}: ${normalized.name}!`
        };
      });
      if (!opts.length) {
        opts.push({ label: "Saque de Cristais Raros (+40 Unidades)", effects: { unidades: 40 }, claimSearch: { kind: "item", id: null }, log: "Você já tinha os itens desse tema e vendeu relíquias extras (+40 Unidades)." });
      }
      state.pendingEvent = {
        id: `ev_search_100_item_${state.cycle}`,
        npcName: `Tesouro de ${theme} (100%)`,
        renderedText: `🎒 [Busca Concluída — 100% • ${theme}] Você localizou o cofre secreto! Escolha qual item deseja levar:`,
        choices: opts
      };
    }
    saveRun(state);
    return true;
  }

  const FOCUS_DEFS = [
    { id: "equilibrado",     icon: "⚖️", label: "Equilibrado",          short: "Todos os stats",     desc: "Divide a rotina entre corpo, mente, espírito e laços.", gain: "+Arc, +Atl, +Exp, +Von, +Ami (moderado) e +Saúde leve." },
    { id: "treino_magico",   icon: "🔮", label: "Treino Mágico",        short: "Arc + Téc. Mágicas", desc: "Canaliza circuitos arcanos e aperfeiçoa técnicas mágicas/espirituais.", gain: "++Arcanismo, +Vontade | +1 Prof em Técnicas Mágicas e Evento de Evolução." },
    { id: "treino_fisico",   icon: "💪", label: "Treino Físico",        short: "Atl + Téc. Físicas", desc: "Treino corporal pesado focado em combate e técnicas marciais.", gain: "++Atletismo, +Vontade (-Saúde leve) | +1 Prof em Técnicas Físicas e Evolução." },
    { id: "experiencia",     icon: "📚", label: "Estudar & Investigar", short: "Exp + Téc. Táticas", desc: "Estuda registros da Dimensão X, revela seu Potencial e treina tática.", gain: "++Experiência, +Vontade | Revela Potencial Oculto + Prof em Técnicas Táticas." },
    { id: "social",          icon: "🤝", label: "Vínculos & Social",    short: "Ami + Laços",        desc: "Constrói amizades e conexões duradouras fora do Lobby.", gain: "++Amizade, +Saúde | Fortalece Vínculos do Mundo (Camaradas e Romance)." },
    { id: "trabalho",        icon: "💰", label: "Fazer Trabalhos",      short: "Riqueza (Uni)",      desc: "Cumpre contratos, serviços e bicos para acumular Unidades.", gain: "++Unidades (Riqueza), +Experiência leve (-Saúde leve)." },
    { id: "procurar_mestre", icon: "🥋", label: "Procurar Mestre",      short: "Skills & Técnicas",  desc: "Procura mentores para aprender novas habilidades e técnicas de memória.", gain: "Alta chance de Passiva/Ativa (Rank C..MV) ou nova Técnica + Exp leve." },
    { id: "procurar_itens",  icon: "🎒", label: "Procurar Itens",       short: "Relíquias & Itens",  desc: "Explora mercados clandestinos e ruínas atrás de equipamentos.", gain: "Chance de achar Item Equipável (Base/Big 4) ou Unidades extras." },
    { id: "descansar",       icon: "🩺", label: "Descansar",            short: "+Saúde",             desc: "Recupera o vigor físico e mental acumulado entre os ciclos.", gain: "+Saúde (+9 a +14) e +Vontade leve." }
  ];

  function setRunFocus(state, focus) {
    if (!state || typeof focus !== "string" || !focus.trim()) return false;
    state.currentFocus = focus.trim();
    state.activeFocus = focus.trim();
    return true;
  }

  function getTechCategory(t) {
    const st = t?.stat || "";
    if (st === "arcanismo") return "magica";
    if (st === "atletismo" || st === "vontade") return "fisica";
    return "tatica";
  }

  function trainMatchingTechnique(state, category, labelFocus, rules) {
    const list = (state.techniques || []).filter((t) => getTechCategory(t) === category);
    const target = list.find((t) => t.mastery < 3) || list[0];
    if (!target) return { eventTriggered: false, chip: null };

    target.prof = Math.min(target.profMax || 4, (target.prof || 0) + 1);
    const reqStat = target.mastery === 1 ? (target.reqVal2 || 35) : (target.reqVal3 || 65);
    const cyclesPassed = (state.cycle || 1) - (target.learnedCycle || 1);
    const canEvolve = target.mastery < 3 && (state.stats[target.stat] || 0) >= reqStat && cyclesPassed >= 2 && target.prof >= (target.profMax || 4);

    if (canEvolve) {
      const nextName = target.mastery === 1 ? "Perícia" : "Maestria";
      state.pendingEvent = {
        id: "ev_tech_up_" + target.id,
        npcName: "Treinamento",
        techUpgradeId: target.id,
        renderedText: `📘 [Evento de Treinamento • ${labelFocus}] Todos os requisitos de ${target.name} foram cumpridos (${target.statLabel} ${state.stats[target.stat]}/${reqStat}, Proficiência completa). Deseja consolidar o avanço para ${nextName}?`,
        choices: [
          { label: `Consolidar ${target.name} → ${nextName} (Melhora ${target.battleLabel})`, upgradeTechId: target.id, log: `${target.name} evoluiu para ${nextName}!` },
          { label: "Focar em recuperar fôlego (+8 Saúde)", effects: { saude: 8 }, log: "Você descansou antes de tentar o avanço (+8 Saúde)." }
        ]
      };
      saveRun(state);
      return { eventTriggered: true, chip: null };
    }
    return { eventTriggered: false, chip: `${target.name} (${target.prof}/${target.profMax || 4})` };
  }

  function applyCycleFocusAction(state, rawFocus, rules, eventsData, namesData, liveSync, expansionData) {
    const legacyMap = { arcanismo: "treino_magico", atletismo: "treino_fisico", tecnica: "procurar_mestre", procurar: "procurar_itens" };
    const focus = legacyMap[rawFocus] || rawFocus || "equilibrado";
    state.currentFocus = focus;
    if (window.MVLife?.CharacterSheet?.recoverBetweenCycles) {
      window.MVLife.CharacterSheet.recoverBetweenCycles(state, focus);
    }
    if (window.MVLife?.CharacterSheet?.awardRunXp) {
      const yrXp = focus === "treino_fisico" || focus === "treino_magico" ? 32 : (focus === "procurar_mestre" ? 28 : 22);
      window.MVLife.CharacterSheet.awardRunXp(state, yrXp, "Evolução anual");
    }

    const potObj = rules.potentials.find((p) => p.code === state.potential) || { maxPct: 99, kitSlots: 3, memSlots: 2 };
    const cap = Math.min(140, (potObj.maxPct || 99) + Math.max(0, (Number(state.lobbyLevel || 1) - 1) * 6));
    const addStat = (k, v) => { state.stats[k] = Math.min(cap, Math.max(0, (state.stats[k] || 0) + v)); };
    const applyFocusGain = (k, baseVal) => {
      const fb = window.MVLife?.SystemEffects?.getLifeFocusBonus ? window.MVLife.SystemEffects.getLifeFocusBonus(state, k) : 0;
      const finalVal = fb > 0 ? Math.max(baseVal, Math.round(baseVal * (1 + fb))) : baseVal;
      addStat(k, finalVal);
      return finalVal;
    };
    const addHealth = (v) => { state.stats.saude = Math.min(100, Math.max(5, (state.stats.saude || 50) + v)); };
    const locName = (rules.locations.find((l) => l.id === state.locationId)?.name) || "Dimensão X";

    if (focus === "equilibrado") {
      const a1 = applyFocusGain("arcanismo", rnd(3, 5));
      const a2 = applyFocusGain("atletismo", rnd(3, 5));
      const a3 = applyFocusGain("experiencia", rnd(3, 5));
      const a4 = applyFocusGain("vontade", rnd(2, 4));
      const a5 = applyFocusGain("amizade", rnd(2, 4));
      addHealth(1);
      pushChron(state, `Manteve uma rotina equilibrada em ${locName}, evoluindo corpo, mente e vínculos de forma constante.`, [`Arc +${a1}`, `Atl +${a2}`, `Exp +${a3}`, `Von +${a4}`, `Ami +${a5}`]);
    } else if (focus === "treino_magico") {
      const gA = applyFocusGain("arcanismo", rnd(7, 12));
      const gV = applyFocusGain("vontade", rnd(3, 5));
      addHealth(-2);
      const tr = trainMatchingTechnique(state, "magica", "Treino Mágico", rules);
      if (tr.eventTriggered) return true;
      const chips = [`Arcanismo +${gA}`, `Vontade +${gV}`];
      if (tr.chip) chips.push(tr.chip);
      pushChron(state, `Dedicou o ciclo ao Treino Mágico em ${locName}, refinando circuitos arcanos e técnicas espirituais.`, chips);
    } else if (focus === "treino_fisico") {
      const gAt = applyFocusGain("atletismo", rnd(7, 12));
      const gV = applyFocusGain("vontade", rnd(3, 5));
      addHealth(-3);
      const tr = trainMatchingTechnique(state, "fisica", "Treino Físico", rules);
      if (tr.eventTriggered) return true;
      const chips = [`Atletismo +${gAt}`, `Vontade +${gV}`];
      if (tr.chip) chips.push(tr.chip);
      pushChron(state, `Realizou Treino Físico intenso em ${locName}, fortalecendo o corpo e o domínio marcial.`, chips);
    } else if (focus === "experiencia") {
      const gE = applyFocusGain("experiencia", rnd(7, 12));
      const gV = applyFocusGain("vontade", rnd(2, 4));
      if (!state.potentialRevealed && (state.stats.experiencia >= 30 || Math.random() < 0.35)) {
        state.potentialRevealed = true;
        pushChron(state, `✨ [Descoberta] Após muito estudo e autoconhecimento, você compreendeu seu teto: Potencial ${state.potential}!`, [`Potencial ${state.potential}`]);
      }
      const tr = trainMatchingTechnique(state, "tatica", "Estudo Tático", rules);
      if (tr.eventTriggered) return true;
      const chips = [`Experiência +${gE}`, `Vontade +${gV}`];
      if (tr.chip) chips.push(tr.chip);
      pushChron(state, `Estudou arquivos, táticas e segredos da Dimensão X em ${locName}.`, chips);
    } else if (focus === "social") {
      const gAm = rnd(7, 12);
      addStat("amizade", gAm); addHealth(1);
      const npc = pickCycleNpc(state.locationId, namesData, liveSync, state);
      state.worldBonds = state.worldBonds || [];
      let wb = state.worldBonds.find((x) => x.name === npc.name);
      if (!wb) { wb = { name: npc.name, img: npc.img || "", affinity: 0 }; state.worldBonds.push(wb); }
      wb.affinity = Math.min(10, wb.affinity + 1);
      if (window.MVLife?.Bonds?.registerInteraction) {
        window.MVLife.Bonds.registerInteraction(state, npc, { delta: 1, memory: "Compartilharam tempo juntos em " + locName });
      }
      pushChron(state, `Fortaleceu laços com ${npc.name} em ${locName}, expandindo sua rede de aliados.`, [`Amizade +${gAm}`, `Vínculo: ${npc.name} (${wb.affinity}/5)`]);
    } else if (focus === "trabalho") {
      const gU = rnd(14, 24), gE = rnd(2, 4);
      state.stats.unidades = (state.stats.unidades || 0) + gU;
      addStat("experiencia", gE); addHealth(-3);
      pushChron(state, `Cumpriu contratos e trabalhos remunerados em ${locName}, acumulando recursos.`, [`Unidades +${gU}`, `Exp +${gE}`]);
    } else if (focus === "procurar_mestre") {
      state.searchProgress = state.searchProgress || { master: 0, master50: false, masterTheme: null, item: 0, item50: false, itemTheme: null };
      const gE = rnd(3, 5);
      addStat("experiencia", gE);
      const stepPct = Math.min(34, 14 + Math.floor(((state.stats.experiencia || 0) + (state.stats.vontade || 0)) / 14));
      state.searchProgress.master = Math.min(100, (state.searchProgress.master || 0) + stepPct);
      pushChron(state, `Investigou pistas de mestres reclusos em ${locName} (Progresso: ${state.searchProgress.master}%).`, [`Busca Mestre +${stepPct}% (${state.searchProgress.master}%)`, `Exp +${gE}`]);
      if (state.searchProgress.master >= 100) {
        return triggerSearchMilestoneEvent(state, "master", 100, rules, expansionData);
      }
      if (state.searchProgress.master >= 50 && !state.searchProgress.master50) {
        state.searchProgress.master50 = true;
        return triggerSearchMilestoneEvent(state, "master", 50, rules, expansionData);
      }
    } else if (focus === "procurar_itens") {
      state.searchProgress = state.searchProgress || { master: 0, master50: false, masterTheme: null, item: 0, item50: false, itemTheme: null };
      const gU = rnd(6, 12);
      state.stats.unidades = (state.stats.unidades || 0) + gU;
      const stepPct = Math.min(34, 14 + Math.floor(((state.stats.experiencia || 0) + (state.stats.unidades || 0) * 0.5) / 14));
      state.searchProgress.item = Math.min(100, (state.searchProgress.item || 0) + stepPct);
      pushChron(state, `Explorou mercados clandestinos e ruínas em ${locName} (Progresso: ${state.searchProgress.item}%).`, [`Busca Itens +${stepPct}% (${state.searchProgress.item}%)`, `Uni +${gU}`]);
      if (state.searchProgress.item >= 100) {
        return triggerSearchMilestoneEvent(state, "item", 100, rules, expansionData);
      }
      if (state.searchProgress.item >= 50 && !state.searchProgress.item50) {
        state.searchProgress.item50 = true;
        return triggerSearchMilestoneEvent(state, "item", 50, rules, expansionData);
      }
    } else {
      const gS = rnd(14, 20);
      addHealth(gS); addStat("vontade", 2);
      pushChron(state, `Tirou o ciclo para descansar e recuperar as forças em ${locName}.`, [`Saúde +${gS}`, `Vontade +2`]);
    }
    return false;
  }

  const MEMORY_TECH_DEFS = [
    { id: "alquimia",     name: "Alquimia",     freeAction: "heal_emerg",   battleLabel: "Cura de Emergência", stat: "arcanismo",   statLabel: "Arcanismo",   reqVal2: 35, reqVal3: 65, desc: "Prepara tónicos e selos vitais para curar ferimentos em combate." },
    { id: "investigacao", name: "Investigação", freeAction: "scan",         battleLabel: "Análise Rápida",     stat: "experiencia", statLabel: "Experiência", reqVal2: 35, reqVal3: 65, desc: "Lê padrões do inimigo para revelar dossiê e recomendações táticas." },
    { id: "militar",      name: "Militar",      freeAction: "buff_self",    battleLabel: "Foco Tático",        stat: "vontade",     statLabel: "Vontade",     reqVal2: 35, reqVal3: 65, desc: "Disciplina de batalha que eleva seu poder na rodada (▲ / ▲▲)." },
    { id: "lutador",      name: "Lutador",      freeAction: "debuff_rival", battleLabel: "Quebra de Guarda",   stat: "atletismo",   statLabel: "Atletismo",   reqVal2: 35, reqVal3: 65, desc: "Pressiona a postura do rival para reduzir o poder dele (▼ / ▼▼)." },
    { id: "cirurgia",     name: "Cirurgia Tática",   freeAction: "bleed_cut",    battleLabel: "Sangria Cirúrgica",  stat: "experiencia", statLabel: "Experiência", reqVal2: 35, reqVal3: 65, desc: "Corte preciso que aplica Sangramento contínuo (escala com Maestria)." },
    { id: "egide",        name: "Arte da Égide",     freeAction: "aegis_pulse",  battleLabel: "Égide Instantânea",  stat: "vontade",     statLabel: "Vontade",     reqVal2: 35, reqVal3: 65, desc: "Condensa uma Barreira de Nexus imediata antes do choque." },
    { id: "sifao",        name: "Sifão Arcano",      freeAction: "nexus_siphon", battleLabel: "Sifão de Nexus",     stat: "arcanismo",   statLabel: "Arcanismo",   reqVal2: 35, reqVal3: 65, desc: "Drena Energia Nexus do alvo e transfere para sua própria reserva." },
    { id: "contraleitura",name: "Contra-Leitura",    freeAction: "counter_read", battleLabel: "Leitura de Brecha",  stat: "experiencia", statLabel: "Experiência", reqVal2: 35, reqVal3: 65, desc: "Lê a postura inimiga, elevando sua guarda (+▲) e aplicando Quebra-Guarda." },
    { id: "fluxo_zona",   name: "Fluxo da Zona",     freeAction: "tactical_zone",battleLabel: "Foco da Zona",       stat: "atletismo",   statLabel: "Atletismo",   reqVal2: 35, reqVal3: 65, desc: "Desperta estado de Zona (+25% PG e +20% penetração) por 2–3 turnos." },
    { id: "z_zenkai_pulse",          universe: "Dragon Ball", name: "Pulso Zenkai",            freeAction: "z_zenkai_pulse",          battleLabel: "Pulso Zenkai",        stat: "atletismo",   statLabel: "Atletismo",   reqVal2: 35, reqVal3: 65, desc: "Abaixo de 50% HP: +▲▲ e recupera NX; acima de 50% HP: entra em Zona." },
    { id: "z_zanzoken",              universe: "Dragon Ball", name: "Zanzoken",                freeAction: "z_zanzoken",              battleLabel: "Imagem Residual",     stat: "experiencia", statLabel: "Experiência", reqVal2: 35, reqVal3: 65, desc: "Ilusão de alta velocidade que aplica ▼/▼▼ no rival e ergue Barreira de esquiva." },
    { id: "bleach_shunpo_step",      universe: "Bleach",      name: "Shunpo",                  freeAction: "bleach_shunpo_step",      battleLabel: "Passo Relâmpago",     stat: "atletismo",   statLabel: "Atletismo",   reqVal2: 35, reqVal3: 65, desc: "Reposicionamento instantâneo: aplica Quebra-Guarda no alvo e +▲." },
    { id: "bleach_kido_bakudo",      universe: "Bleach",      name: "Bakudō de Contenção",     freeAction: "bleach_kido_bakudo",      battleLabel: "Selo Bakudō",         stat: "arcanismo",   statLabel: "Arcanismo",   reqVal2: 35, reqVal3: 65, desc: "Arte espiritual que drena Energia Nexus do rival e impõe ▼/▼▼." },
    { id: "op_kenbunshoku",          universe: "One Piece",   name: "Haki da Observação",      freeAction: "op_kenbunshoku",          battleLabel: "Visão do Futuro",     stat: "experiencia", statLabel: "Experiência", reqVal2: 35, reqVal3: 65, desc: "Prevê o golpe: +Info, +▲ e Barreira de antecipação." },
    { id: "op_haoshoku_glare",       universe: "One Piece",   name: "Olhar do Conquistador",   freeAction: "op_haoshoku_glare",       battleLabel: "Pressão Haoshoku",    stat: "vontade",     statLabel: "Vontade",     reqVal2: 35, reqVal3: 65, desc: "Onda de Haki do Rei que quebra a guarda e reduz a postura do alvo (Zona na Maestria)." },
    { id: "naruto_kawarimi",         universe: "Naruto",      name: "Substituição (Kawarimi)", freeAction: "naruto_kawarimi",         battleLabel: "Jutsu Substituição",  stat: "experiencia", statLabel: "Experiência", reqVal2: 35, reqVal3: 65, desc: "Limpa Sangramento e Quebra-Guarda próprios e ergue Barreira alta." },
    { id: "naruto_genjutsu_glint",   universe: "Naruto",      name: "Genjutsu Ocular",         freeAction: "naruto_genjutsu_glint",   battleLabel: "Ilusão Ocular",       stat: "arcanismo",   statLabel: "Arcanismo",   reqVal2: 35, reqVal3: 65, desc: "Perturba os sentidos do rival (-▼/-▼▼) e aplica Sangramento Psíquico." },
    { id: "cyber_sandevistan_flash", universe: "Cyberpunk",   name: "Disparo Sandevistan",     freeAction: "cyber_sandevistan_flash", battleLabel: "Overclock Neural",    stat: "atletismo",   statLabel: "Atletismo",   reqVal2: 35, reqVal3: 65, desc: "Acelera o tempo neural: Zona + ▲ (custa 5% HP em Nv.1; 0% na Maestria)." },
    { id: "cyber_quickhack_breach",  universe: "Cyberpunk",   name: "Quickhack: Brecha",       freeAction: "cyber_quickhack_breach",  battleLabel: "Brecha de Sistema",   stat: "arcanismo",   statLabel: "Arcanismo",   reqVal2: 35, reqVal3: 65, desc: "Invade o alvo: Quebra-Guarda, drena NX e revela +Info." }
  ];

  function rollSkillRank(state, rules) {
    const pot = rules.potentials.find((p) => p.code === state.potential) || { maxPct: 99 };
    const s = state.stats || {};
    const avg = ((s.arcanismo || 10) + (s.atletismo || 10) + (s.experiencia || 10) + (s.vontade || 10)) / 4;
    const potPull = pot.maxPct * 0.45;
    const jitter = rnd(-16, 30);
    const pct = Math.max(0, Math.min(pot.maxPct, Math.round(avg * 0.65 + potPull + jitter)));
    return window.MVLife.Stats.getRankFromPct(pct, rules).code;
  }


  function advanceTechProficiency(state, techOrId, gain = 1) {
    if (!state || !Array.isArray(state.techniques) || !state.techniques.length) return null;
    const t = typeof techOrId === "string"
      ? state.techniques.find((x) => x.id === techOrId || x.freeAction === techOrId)
      : techOrId;
    if (!t) return null;
    t.mastery = Math.max(1, Math.min(3, Number(t.mastery || 1)));
    t.profMax = t.mastery === 1 ? 4 : (t.mastery === 2 ? 6 : 6);
    if (t.mastery >= 3) { t.prof = t.profMax; return { tech: t, leveledUp: false }; }

    t.prof = Number(t.prof || 0) + Math.max(1, Number(gain) || 1);
    let leveledUp = false;
    if (t.prof >= t.profMax) {
      t.mastery = Math.min(3, t.mastery + 1);
      t.prof = t.mastery >= 3 ? 6 : 0;
      t.profMax = t.mastery >= 2 ? 6 : 4;
      leveledUp = true;
      const mLabel = t.mastery === 3 ? "MAESTRIA (Nv. 3)" : "PERÍCIA (Nv. 2)";
      if (Array.isArray(state.chronicle)) {
        state.chronicle.unshift({
          meta: state.day ? `Dia ${state.day}` : `Ano ${state.cycle || 1}`,
          text: `📘 [Evolução Técnica] ${t.name} (${t.battleLabel || "Ação Livre"}) alcançou ${mLabel}!`,
          chips: ["Maestria Técnica", t.name]
        });
      }
    }
    return { tech: t, leveledUp };
  }

  function makeTechInstance(def, cycleLearned) {
    return {
      id: def.id, name: def.name, freeAction: def.freeAction, battleLabel: def.battleLabel,
      stat: def.stat, statLabel: def.statLabel, reqVal2: def.reqVal2, reqVal3: def.reqVal3,
      mastery: 1, prof: 0, profMax: 4, learnedCycle: cycleLearned || 1, desc: def.desc
    };
  }

  const SAVE_KEY = "mv_life_run_save_v1";
  const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const norm = (s = "") => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function generateUniqueRegionalName(locationId, usedNames, namesData) {
    const pool = namesData?.[locationId] || namesData?.cidade_progresso || { first: ["Viajante"], last: ["X"] };
    for (let i = 0; i < 40; i++) {
      const f = pick(pool.first);
      const l = pick(pool.last);
      const full = `${f.charAt(0).toUpperCase() + f.slice(1)} ${l.charAt(0).toUpperCase() + l.slice(1)}`;
      if (!usedNames.includes(full)) {
        usedNames.push(full);
        return full;
      }
    }
    const fallback = `${pick(pool.first)} ${pick(pool.last)} ${rnd(10, 99)}`;
    usedNames.push(fallback);
    return fallback;
  }

  function pickLocalNpc(locationId, locationName, usedNames, liveSync, namesData) {
    const npcs = liveSync?.atlas?.npcs || [];
    const target = norm(locationName);
    const localPool = npcs.filter((n) => norm(n.locationName || "").includes(target) || target.includes(norm(n.locationName || "___")));
    if (localPool.length && Math.random() < 0.65) {
      const picked = pick(localPool);
      return { name: picked.name, img: picked.img || picked.iconImg || "" };
    }
    return { name: generateUniqueRegionalName(locationId, usedNames, namesData), img: "" };
  }

  function calcAge(cycle, ageRate) {
    if (cycle <= 12) return Math.max(1, Math.round(cycle * (ageRate || 1)));
    const extra = cycle - 12;
    const accel = 12 + Math.pow(extra / 38, 1.45) * 188;
    return Math.round(accel * (ageRate || 1));
  }

  
  // =========================================================================
  // FASE 4 v3.0: MIGRAÇÃO SEGURA DE SAVE (schemaVersion: 3)
  // =========================================================================
  const CURRENT_SCHEMA_VERSION = 3;

  function migrateRunState(state) {
    if (!state || typeof state !== "object") return state;
    state.schemaVersion = CURRENT_SCHEMA_VERSION;
    if (!Array.isArray(state.log)) state.log = [];
    if (!Array.isArray(state.chronicle)) state.chronicle = [];
    if (!state.stats || typeof state.stats !== "object") state.stats = { saude: 80, unidades: 0 };
    if (!state.preLobbyShopBought || typeof state.preLobbyShopBought !== "object") state.preLobbyShopBought = {};
    if (typeof state.betrayalCount !== "number") state.betrayalCount = 0;
    if (state.fighter && !Array.isArray(state.fighter.statuses)) state.fighter.statuses = [];
    if (state.questState?.completed && typeof state.questState.completed === "object") {
      Object.values(state.questState.completed).forEach((v) => {
        if (v && v.route === "aborted") v.aborted = true;
      });
    }
    window.MVLife?.Meta?.registerOriginCombatHooks?.(state);
    window.MVLife?.WorldPulse?.syncActiveClocks?.(state);
    return state;
  }

  function createNewRun(opts = {}) {
    const st = _createNewRunBase(opts);
    if (st && typeof st === "object") {
      if (opts && opts.challengeMode) st.challengeMode = opts.challengeMode;
      migrateRunState(st);
      window.MVLife?.Meta?.applyRunStartModifiers?.(st);
    }
    return st;
  }

  function _createNewRunBase({ name, avatarUrl, originId, classId, potential, locationId, rules, eventsData, namesData, liveSync, expansionData }) {
    const ori = rules.origins.find((o) => o.id === originId) || rules.origins[0];
    const loc = rules.locations.find((l) => l.id === locationId) || rules.locations[0];
    const rollC = Math.random();
    const totalCycles = rollC < 0.12 ? rnd(18, 20) : (rollC < 0.80 ? rnd(22, 26) : rnd(28, 34));
    const totalDays = rnd(7, 14);
    const usedNames = [name || "Viajante"];

    const state = {
      phase: "cycles",
      name: name || "Viajante",
      avatarUrl: (avatarUrl || "").trim(),
      originId: ori.id,
      originBasePassive: ori.hooks ? { id: 'ori_base_' + ori.id, name: ori.name, hooks: ori.hooks } : null,
      classId: null,
      acquiredPassives: [],
      acquiredActives: [],
      acquiredItems: [],
      prologue: { universe: null, style: null, done: false },
      searchProgress: { master: 0, master50: false, masterTheme: null, item: 0, item50: false, itemTheme: null },
      potential: potential || "A",
      locationId: loc.id,
      usedNames,
      cycle: 1,
      totalCycles,
      age: 1,
      stats: {
        arcanismo: rnd(6, 18), atletismo: rnd(6, 18), experiencia: rnd(6, 18),
        vontade: rnd(6, 18), amizade: rnd(6, 18), saude: rnd(55, 78), unidades: rnd(15, 35)
      },
      temperament: { justica: 0, obsessao: 0, compaixao: 0, ambicao: 0 },
      techniques: [],
      systemPoints: 2,
      currentFocus: "equilibrado",
      hadEvent: false,
      potentialRevealed: false,
      chronicle: [{
        meta: "Ano 1 • C1",
        text: `Em ${loc.name}, ${name || "Viajante"} (${ori.name}) inicia sua vida na Dimensão X.${expansionData?.regionalStarters?.[loc.id] ? " Herança regional recebida: " + expansionData.regionalStarters[loc.id].item.name + " e " + expansionData.regionalStarters[loc.id].technique.name + "." : ""}`,
        chips: expansionData?.regionalStarters?.[loc.id] ? ["Item: " + expansionData.regionalStarters[loc.id].item.name, "Técnica: " + expansionData.regionalStarters[loc.id].technique.name] : []
      }],
      potentialRevealed: false,
      chronicle: [{ meta: "Ano 1 • C1", text: `Em ${loc.name}, ${name || "Viajante"} (${ori.name}) inicia sua vida na Dimensão X. Seu verdadeiro Potencial ainda é desconhecido.`, chips: [] }],
      pendingEvent: null,
      pendingLobbyResult: null,
      nightPosture: "sombra",
      day: 1,
      totalDays,
      zones: ["Setor Central (Feast)", "Ruínas do Norte", "Distrito Industrial", "Cais Nebuloso", "Torre de Vigia", "Subsolo Nexus"],
      currentZone: "Distrito Industrial",
      rivals: [],
      fighter: null,
      activeCombat: null,
      worldBonds: [],
      combatHistory: [],
      infoHistory: [],
      log: [`🌅 Ano 1 em ${loc.name}: ${name || "Viajante"} (${ori.name}, Potencial ${potential}) inicia sua vida na Dimensão X. Convocação da CPJAUR no Ciclo ${totalCycles}.`]
    };

    saveRun(state);
    return state;
  }

  function saveRun(state) {
    if (state && typeof state === "object") state.schemaVersion = CURRENT_SCHEMA_VERSION;
    return _saveRunBase(state);
  }
  function _saveRunBase(state) {
    if (window.MVLife._SIM_MODE || state?._isSim) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (_) {} }
  function loadRun() {
    const st = _loadRunBase();
    return st ? migrateRunState(st) : st;
  }
  function _loadRunBase() {
    try {
      const state = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (state) ensureNightPosture(state);
      return state;
    } catch { return null; }
  }
  function clearRun() { localStorage.removeItem(SAVE_KEY); }

  function _tickTechTraining(state, focusId) {
    if (!state || !Array.isArray(state.techniques) || !state.techniques.length) return;
    const focusToStat = { treino_magico: "arcanismo", treino_fisico: "atletismo", experiencia: "experiencia", procurar_mestre: "vontade", equilibrado: null };
    if (!(focusId in focusToStat)) return;
    const targetStat = focusToStat[focusId];
    const cand = state.techniques.find((t) => (t.mastery || 1) < 3 && (!targetStat || t.stat === targetStat))
      || state.techniques.find((t) => (t.mastery || 1) < 3);
    if (cand) advanceTechProficiency(state, cand, focusId === "procurar_mestre" ? 2 : 1);
  }

  function stepCycle(state, focus, rules, eventsData, namesData, liveSync, expansionData = null) {
    if (state.phase !== "cycles") return state;
    const ori = rules.origins.find((o) => o.id === state.originId) || rules.origins[0];
    const loc = rules.locations.find((l) => l.id === state.locationId) || rules.locations[0];

    const potObj = rules.potentials.find((p) => p.code === state.potential) || { maxPct: 140 };
    const lvlBonusCap = Math.max(0, (Number(state.lobbyLevel || 1) - 1) * 6);
    const capStat = (k) => { state.stats[k] = Math.min(Math.min(140, (potObj.maxPct || 99) + lvlBonusCap), state.stats[k]); };
    if (state.cycle <= 6 && !state.prologue?.done) {
      state.pendingEvent = buildPrologueEvent(state, rules, expansionData);
      saveRun(state);
      return state;
    }
    const focusEv = applyCycleFocusAction(state, focus, rules, eventsData, namesData, liveSync, expansionData);
    if (focusEv) return state;

    // PRIORIDADE_AGENDADOS_ED: consequências agendadas pelo EventDirector têm prioridade sobre sorteios
    const edTop = window.MVLife?.EventDirector;
    if (state.cycle >= 7 && edTop?.hasScheduledDue?.(state, "life")) {
      const npcObjTop = pickLocalNpc(loc.id, loc.name, state.usedNames || [], liveSync, namesData);
      const dueEv = edTop.pickEvent(state, "life", { locName: loc.name, npcName: npcObjTop.name, npcImg: npcObjTop.img || "" });
      if (dueEv) {
        state.hadEvent = true;
        state.pendingEvent = dueEv;
        saveRun(state);
        return state;
      }
    }

    // Pacote I: Operação Dados & Diabos (Saúde < 25%), Cães de Caça CPJAUR (Cartaz >= 250K) e Relíquia de Vida Passada
    if (window.MVLife?.Endgame && state.cycle >= 7) {
      const eg = window.MVLife.Endgame.ensureEndgameState(state);
      if (!eg.devilsTriggered && (state.stats?.saude || 100) <= 25) {
        state.pendingEvent = window.MVLife.Endgame.buildDataAndDevilsEvent(state);
        saveRun(state);
        return state;
      }
      if ((eg.bounty || 0) >= 50000 && (eg.houndsFought || 0) < 6 && Math.random() < 0.18) {
        const huntEv = window.MVLife.Endgame.buildCpjaurHoundsEvent(state);
        if (huntEv) {
          state.pendingEvent = window.MVLife?.EventDirector?.stampEventFirstTime ? window.MVLife.EventDirector.stampEventFirstTime(huntEv, state) : huntEv;
          saveRun(state);
          return state;
        }
      }
      // Chance de achar uma Relíquia Nomeada de uma Vida Passada!
      try {
        const legRelics = JSON.parse(localStorage.getItem("mv_life_legacy_relics_v1") || "[]");
        if (Array.isArray(legRelics) && legRelics.length && !eg.foundLegacyRelic && Math.random() < 0.14) {
          const rel = pick(legRelics);
          eg.foundLegacyRelic = true;
          const cap = window.MVLife.Endgame.getItemCap(state.potential);
          if ((state.acquiredItems || []).length < cap) {
            state.acquiredItems.push(rel);
            pushChron(state, `🏛️ [Eco de Vida Passada] Você encontrou ${rel.name} deixada por uma vida anterior!`, [`Herança: ${rel.ownerName}`]);
          }
        }
      } catch (_) {}
    }

    // Nemesis System: emboscadas de Arqui-Inimigos (Ciclos 8+)
    if (window.MVLife?.Nemesis && state.cycle >= 8 && state._lastNemesisCycle !== state.cycle - 1 && Math.random() < 0.16) {
      const nemEv = window.MVLife.Nemesis.pickAmbushEvent(state, loc);
      if (nemEv) {
        state._lastNemesisCycle = state.cycle;
        state.hadEvent = true;
        state.pendingEvent = window.MVLife?.EventDirector?.stampEventFirstTime ? window.MVLife.EventDirector.stampEventFirstTime(nemEv, state) : nemEv;
        saveRun(state);
        return state;
      }
    }

    // Expansão Elenco da Run: 3 NPCs recorrentes com foto, personalidade e progressão de vínculo
    if (window.MVLife?.NpcCast && state.cycle >= 7) {
      window.MVLife.NpcCast.ensureCast(state, liveSync, namesData, loc);
      if (state._lastNpcCastCycle !== state.cycle - 1 && Math.random() < 0.28) {
        const castEv = window.MVLife.NpcCast.pickCastEvent(state, liveSync, namesData, loc);
        if (castEv) {
          state._lastNpcCastCycle = state.cycle;
          state.hadEvent = true;
          state.pendingEvent = window.MVLife?.EventDirector?.stampEventFirstTime ? window.MVLife.EventDirector.stampEventFirstTime(castEv, state) : castEv;
          saveRun(state);
          return state;
        }
      }
    }

    // Mega Pacote A: Quests Teia (ciclos 7+), Eventos Globais (ciclos 10+) e Momentos Icônicos Big 4
    if (window.MVLife?.Quests && state.cycle >= 7) {
      const qs = window.MVLife.Quests.ensureQuestState(state);
      // 1) Se tem Quest Teia ativa, 45% de chance de avançar a próxima etapa
      const _canQ = !window.MVLife.Quests.canTriggerWebQuest || window.MVLife.Quests.canTriggerWebQuest(state);
      if (_canQ && qs.activeId && Math.random() < 0.38) {
        const qEv = window.MVLife.Quests.getNextWebQuestEvent(state);
        if (qEv) { qs._lastWebQuestCycle = state.cycle; state.pendingEvent = window.MVLife?.EventDirector?.stampEventFirstTime ? window.MVLife.EventDirector.stampEventFirstTime(qEv, state) : qEv; saveRun(state); return state; }
      }
      // 2) Se ainda não começou Quest Teia, 22% de chance de abrir uma
      if (_canQ && !qs.activeId && Object.keys(qs.completed || {}).length < 2 && Math.random() < 0.22) {
        const qEv = window.MVLife.Quests.getNextWebQuestEvent(state);
        if (qEv) { qs._lastWebQuestCycle = state.cycle; state.pendingEvent = window.MVLife?.EventDirector?.stampEventFirstTime ? window.MVLife.EventDirector.stampEventFirstTime(qEv, state) : qEv; saveRun(state); return state; }
      }
      // 3) Entre ciclos 10 e 18, chance de disparar 1 Evento Global de Alto Risco (Baki / Ruína / Terra das Sombras)
      if (state.cycle >= 10 && qs.globalsDone.length < 1 && Math.random() < 0.22) {
        const gEv = window.MVLife.Quests.triggerGlobalEvent(state);
        if (gEv) { state.pendingEvent = window.MVLife?.EventDirector?.stampEventFirstTime ? window.MVLife.EventDirector.stampEventFirstTime(gEv, state) : gEv; saveRun(state); return state; }
      }
      // 4) Momento Icônico dos Big 4 Animes (1 por run)
      const icoPool = (window.MVLife._PACK_A?.iconicAnimeEvents || []).filter((x) => !qs.iconicDone.includes(x.id));
      if (icoPool.length && qs.iconicDone.length < 1 && Math.random() < 0.16) {
        const ic = pick(icoPool);
        qs.iconicDone.push(ic.id);
        const icoEv = { id: ic.id, universe: ic.universe, npcName: ic.title, renderedText: ic.text, choices: ic.choices };
        state.pendingEvent = window.MVLife?.EventDirector?.stampEventFirstTime ? window.MVLife.EventDirector.stampEventFirstTime(icoEv, state) : icoEv;
        saveRun(state);
        return state;
      }
    }

    // Pool combinado: eventos gerais + exclusivos do local + exclusivos da origem
    const animeEvs = (expansionData && Array.isArray(expansionData.animeCycleEvents)) ? expansionData.animeCycleEvents : [];
    const regExtra = (expansionData && expansionData.extraRegionalEvents && expansionData.extraRegionalEvents[state.locationId]) ? expansionData.extraRegionalEvents[state.locationId] : [];
    const pool = [
      ...(eventsData.cycleEvents || []),
      ...(eventsData.locationEvents?.[state.locationId] || []),
      ...regExtra,
      ...(eventsData.originEvents?.[state.originId] || []),
      ...animeEvs
    ];

    const ed = window.MVLife?.EventDirector;
    const edScheduledDue = Boolean(ed?.hasScheduledDue?.(state, "life"));
    const mustTrigger = state.cycle >= 10 && !state.hadEvent;
    if (edScheduledDue || ((mustTrigger || Math.random() < 0.82) && (pool.length || ed?.getCatalog?.().length))) {
      state.hadEvent = true;
      const npcObj = pickLocalNpc(loc.id, loc.name, state.usedNames || [], liveSync, namesData);
      const tryDirector = ed && (edScheduledDue || Math.random() < 0.78);
      const dirEv = tryDirector ? ed.pickEvent(state, "life", { locName: loc.name, npcName: npcObj.name, npcImg: npcObj.img || "" }) : null;
      if (dirEv) {
        state.pendingEvent = dirEv;
      } else if (pool.length) {
        const tpl = pick(pool);
        const legacyEv = {
          ...tpl,
          npcName: npcObj.name,
          npcImg: npcObj.img || "",
          renderedText: tpl.text.replace(/\{LOCAL\}/g, loc.name).replace(/\{NPC\}/g, npcObj.name)
        };
        state.pendingEvent = ed?.stampEventFirstTime ? ed.stampEventFirstTime(legacyEv, state) : legacyEv;
      } else {
        advanceCycleCounter(state, ori);
      }
    } else {
      advanceCycleCounter(state, ori);
    }

    saveRun(state);
    return state;
  }

  function resolveCycleEvent(state, choiceIdx, rules, expansionData = null) {
    const ev = state.pendingEvent;
    if (!ev) if (_shouldConsumeBtn) consumeEmergencyButton(state, _pickedCh.label || "Evento/Quest CPJAUR");
    return state;
    /* RPG_STAT_CHECK_RESOLVER */
    let ch = ev.choices[choiceIdx] || ev.choices[0];
    let _statCheckChip = null;
    if (ch?.statCheck && window.MVLife?.Quests?.rollStatCheck) {
      const _scRes = window.MVLife.Quests.rollStatCheck(state, ch.statCheck);
      _statCheckChip = _scRes.chip;
      if (!_scRes.passed && ch.statCheck.onFail) {
        ch = { label: ch.label + " [FALHA NO TESTE]", ...ch.statCheck.onFail };
      }
    }
    const chips = _statCheckChip ? [_statCheckChip] : [];
    if (ch.costUnidades && state.stats.unidades < ch.costUnidades) {
      state.log.push(`⚠ Unidades insuficientes (${state.stats.unidades}/${ch.costUnidades}).`);
      return state;
    }
    if (ch.costUnidades) state.stats.unidades -= ch.costUnidades;
    state.prologue = state.prologue || { universe: null, style: null, done: false };
    state.searchProgress = state.searchProgress || { master: 0, master50: false, masterTheme: null, item: 0, item50: false, itemTheme: null };

    if (window.MVLife?.LobbyDrama?.applyLobbyRivalChoice) {
      window.MVLife.LobbyDrama.applyLobbyRivalChoice(state, ch);
    }
    if (window.MVLife?.CharacterSheet?.awardRunXp && !ch?._mwEventMeta?.isPrologue) {
      window.MVLife.CharacterSheet.awardRunXp(state, 18, "Experiência em jornada");
    }
    if (window.MVLife?.ReactiveMiddleware?.afterResolveChoice) {
      window.MVLife.ReactiveMiddleware.afterResolveChoice(state, ch);
    }
    if (window.MVLife?.Nemesis?.handleChoiceOutcome) {
      window.MVLife.Nemesis.handleChoiceOutcome(state, ch);
    }
    if (ch.npcCastAction && window.MVLife?.NpcCast?.applyChoice) {
      window.MVLife.NpcCast.applyChoice(state, ch);
    }
    if (ch.prologueAction && window.MVLife?.Prologue?.applyChoiceHook) {
      const granted = window.MVLife.Prologue.applyChoiceHook(state, ch);
      if (granted?.name) {
        pushChron(state, `✨ [Prólogo • Despertar] Você obteve: ${granted.icon || "🎁"} ${granted.name}!`, ["Prólogo"]);
      }
    }
    if (Array.isArray(ch.setFlags) && ch.setFlags.length) {
      state._flags = state._flags || {};
      state.eventDirector = state.eventDirector || { flags: {} };
      state.eventDirector.flags = state.eventDirector.flags || {};
      ch.setFlags.forEach((fl) => { state._flags[fl] = true; state.eventDirector.flags[fl] = true; });
    }
    if (ch.setPrologueUni) { state.prologue.universe = ch.setPrologueUni; chips.push("Eco: " + ch.setPrologueUni); }
    if (ch.setPrologueStyle) state.prologue.style = ch.setPrologueStyle;
    if (ch.finishPrologue) state.prologue.done = true;

    if (ch.grantPrologueTech) {
      const uni = state.prologue.universe;
      const regTech = (window.MVLife?.Arsenal?.rollRegionalTech ? window.MVLife.Arsenal.rollRegionalTech(state.locationId, expansionData) : null) || expansionData?.regionalStarters?.[state.locationId]?.technique;
      let tDef = null;
      if (ch.grantPrologueTech === "uni" && uni && uni !== "Dimensão X") {
        tDef = (expansionData?.animeTechniques || []).find((t) => t.universe === uni);
      } else if (ch.grantPrologueTech === "reg" && regTech) {
        tDef = regTech;
      } else if (ch.grantPrologueTech === "fisica") {
        tDef = MEMORY_TECH_DEFS.find((t) => t.id === "militar" || t.id === "lutador");
      } else {
        tDef = MEMORY_TECH_DEFS.find((t) => t.id === "investigacao" || t.id === "alquimia");
      }
      tDef = tDef || regTech || MEMORY_TECH_DEFS[0];
      if (tDef && !(state.techniques || []).some((x) => x.id === tDef.id)) {
        state.techniques = state.techniques || [];
        state.techniques.push(makeTechInstance(tDef, state.cycle));
        chips.push("📘 Técnica: " + tDef.name);
      }
    }
    if (ch.grantPrologueItem) {
      const uni = state.prologue.universe;
      const regItem = expansionData?.regionalStarters?.[state.locationId]?.item;
      const uniItems = (expansionData?.items || []).filter((it) => it.universe === uni);
      const gotIt = (ch.grantPrologueItem === "uni" && uniItems.length) ? pick(uniItems) : (regItem || pick(expansionData?.items || []));
      if (gotIt) {
        state.acquiredItems = state.acquiredItems || [];
        const normalized = {
          ...gotIt,
          rpText: gotIt.rpText || gotIt.rpDesc || gotIt.desc || "",
          effectText: gotIt.effectText || gotIt.desc || "",
          hooks: gotIt.hooks && typeof gotIt.hooks === "object" ? gotIt.hooks : {}
        };
        state.acquiredItems.push(normalized);
        chips.push("🎒 Item: " + normalized.name);
      }
    }
    if (ch.grantProloguePassive) {
      const uni = state.prologue.universe;
      const regPas = expansionData?.regionalStarters?.[state.locationId]?.passive;
      const uniPas = (rules.passives || []).filter((p) => p.universe === uni);
      const basePas = (rules.passives || []).filter((p) => !p.universe);
      const gotP = (ch.grantProloguePassive === "uni" && uniPas.length) ? pick(uniPas)
        : (ch.grantProloguePassive === "reg" && regPas ? regPas : pick(basePas));
      if (gotP) {
        state.acquiredPassives = state.acquiredPassives || [];
        state.acquiredPassives.push({ ...gotP, rank: gotP.rank || rollSkillRank(state, rules) });
        chips.push("✨ Passiva: " + gotP.name);
      }
    }
    if (ch.grantPrologueActive) {
      const uni = state.prologue.universe;
      const uniAct = (rules.actives || []).filter((a) => a.universe === uni);
      const baseAct = (rules.actives || []).filter((a) => !a.universe);
      const gotA = (ch.grantPrologueActive === "uni" && uniAct.length) ? pick(uniAct) : pick(baseAct);
      if (gotA) {
        state.acquiredActives = state.acquiredActives || [];
        state.acquiredActives.push({ ...gotA, rank: rollSkillRank(state, rules) });
        chips.push("⚡ Ativa: " + gotA.name);
      }
    }
    if (ch.setSearchTheme) {
      if (ch.setSearchTheme.kind === "master") state.searchProgress.masterTheme = ch.setSearchTheme.theme;
      else state.searchProgress.itemTheme = ch.setSearchTheme.theme;
      chips.push("Tema: " + ch.setSearchTheme.theme);
    }
    if (ch.claimSearch) {
      const cs = ch.claimSearch;
      if (cs.kind === "master") {
        state.searchProgress.master = 0; state.searchProgress.master50 = false; state.searchProgress.masterTheme = null;
        const rareBoostRank = () => {
          const pot = rules.potentials.find((p) => p.code === state.potential) || { maxPct: 99 };
          const pct = Math.min(pot.maxPct, Math.max(45, rnd(55, 95)));
          return window.MVLife.Stats.getRankFromPct(pct, rules).code;
        };
        if (cs.sub === "active") {
          const a = (rules.actives || []).find((x) => x.id === cs.id);
          if (a) { const rk = rareBoostRank(); state.acquiredActives.push({ ...a, rank: rk }); chips.push(`⚡ ${a.name} (${rk})`); }
        } else if (cs.sub === "passive") {
          const p = (rules.passives || []).find((x) => x.id === cs.id);
          if (p) { const rk = rareBoostRank(); state.acquiredPassives.push({ ...p, rank: rk }); chips.push(`✨ ${p.name} (${rk})`); }
        } else if (cs.sub === "tech") {
          const t = [...MEMORY_TECH_DEFS, ...(expansionData?.animeTechniques || [])].find((x) => x.id === cs.id);
          if (t) { state.techniques.push(makeTechInstance(t, state.cycle)); chips.push(`📘 ${t.name}`); }
        }
      } else {
        state.searchProgress.item = 0; state.searchProgress.item50 = false; state.searchProgress.itemTheme = null;
        const regIt = expansionData?.regionalStarters?.[state.locationId]?.item;
        const allI = [...(expansionData?.items || []), ...(regIt ? [regIt] : [])];
        const it = allI.find((x) => x.id === cs.id);
        if (it) {
          const normalized = {
            ...it,
            rpText: it.rpText || it.rpDesc || it.desc || "",
            effectText: it.effectText || it.desc || "",
            hooks: it.hooks && typeof it.hooks === "object" ? it.hooks : {}
          };
          state.acquiredItems.push(normalized);
          chips.push(`🎒 ${normalized.name}`);
        }
      }
    }

    // Processamento de Quests Teia & Eventos Globais (Mega Pacote A)
    if (window.MVLife?.Quests) {
      const qs = window.MVLife.Quests.ensureQuestState(state);
      if (ch.questCombat && window.MVLife?.PvE?.startQuestCombat && !window.MVLife._SIM_MODE && !state._isSim) {
        pushChron(state, ch.log || "Combate iniciado!", ["Combate de Quest"], ev.renderedText || "", sanitizeChoiceLabel(ch.label));
        state.pendingEvent = null;
        window.MVLife.PvE.startQuestCombat(state, ch.questCombat, rules);
        saveRun(state);
        return state;
      } else if (ch.questCombat && ch.questCombat.onWin) {
        const ow = ch.questCombat.onWin;
        if (ow.questAdvance) { qs.activeId = ow.questAdvance.qId; qs.stage = ow.questAdvance.nextStage; }
        if (ow.questFinish) { qs.activeId = null; qs.stage = 0; qs.completed[ow.questFinish.qId] = ow.questFinish; }
      }
      if (ch.questAdvance) {
        qs.activeId = ch.questAdvance.qId;
        qs.stage = ch.questAdvance.nextStage;
        const questStages = window.MVLife?._PACK_A?.deepQuests?.[qs.activeId]?.stages;
        const stageCount = Array.isArray(questStages) ? questStages.length : 3;
        chips.push("Quest Teia " + qs.stage + "/" + stageCount);
      }
      if (ch.questAbort) {
        qs.activeId = null; qs.stage = 0;
        qs.completed[ch.questAbort] = { route: "aborted", aborted: true, label: "Encerrada", endingId: null };
      }
      if (ch.recruitKidnapped && window.MVLife?.Intel?.createKidnappedAlly) {
        state.kidnappedAlly = window.MVLife.Intel.createKidnappedAlly(state, rules, ch.recruitKidnapped.name, ch.recruitKidnapped.rel);
        if (window.MVLife?.Bonds?.registerInteraction) {
          window.MVLife.Bonds.registerInteraction(state, { name: state.kidnappedAlly.name }, { delta: 5, forceType: ch.recruitKidnapped.rel, memory: "Resgatado da simulação do Lobby!" });
        }
        chips.push("🫂 Sequestrado: " + state.kidnappedAlly.name + " (" + state.kidnappedAlly.potential + ")");
      }
      if (ch.intelBoost && window.MVLife?.Intel) {
        const ib = ch.intelBoost;
        const rv = (state.rivals || []).find((r) => r.id === ib.rivalId);
        if (rv) {
          if (ib.info) rv.info = Math.min(100, (rv.info || 0) + ib.info);
          if (ib.aff) rv.affinity = Math.min(10, (rv.affinity || 0) + ib.aff);
          if (ib.revealWish) rv.wishRevealed = true;
          if (ib.expDelta) rv.exposureOnPlayer = Math.max(0, Math.min(100, (rv.exposureOnPlayer || 0) + ib.expDelta));
        }
        if (ib.tradeAll) {
          (state.rivals || []).filter((r) => r.alive && r.id !== ib.rivalId).forEach((o) => { o.info = Math.min(100, (o.info || 0) + 12); });
        }
      }
      if (window.MVLife?.Endgame) {
        const eg = window.MVLife.Endgame.ensureEndgameState(state);
        if ((ch.temp?.obsessao || 0) > 0 || (ch.temp?.ambicao || 0) > 0) {
          window.MVLife.Endgame.recordReputation(state, { bountyAdd: rnd(45000, 120000) });
        }
        if ((ch.temp?.justica || 0) > 0 || (ch.temp?.compaixao || 0) > 0) {
          window.MVLife.Endgame.recordReputation(state, { dragonAdd: rnd(6, 13) });
        }
        if (ch.endgameHook) {
          const eh = ch.endgameHook;
          if (eh.bountyReset) eg.bounty = 0;
          if (eh.bountyAdd) window.MVLife.Endgame.recordReputation(state, { bountyAdd: eh.bountyAdd });
          if (eh.dragonAdd) window.MVLife.Endgame.recordReputation(state, { dragonAdd: eh.dragonAdd });
          if (eh.factionSide) eg.factionSide = eh.factionSide;
          if (eh.ach) window.MVLife?.Meta?.unlockAchievement?.(eh.ach, state.achievementsUnlocked);
          if (eh.pact === "rafael") {
            eg.pactTaken = "rafael";
            if (state.fighter) {
              state.fighter.pg = (state.fighter.pg || 40) + 28;
              state.fighter.hpMax = Math.max(50, Math.round(state.fighter.hpMax * 0.78));
              state.fighter.hp = state.fighter.hpMax;
            }
            chips.push("🔥 Pacto de Rafael (+28 PG / -22% HP Máx)");
          }
        }
        if (ch.jewelAdvance) {
          const ja = ch.jewelAdvance;
          const jm = (eg.jewelsMap || []).find((x) => x.id === ja.jewelId);
          const def = window.MVLife.Endgame.JEWEL_DEFS.find((d) => d.id === ja.jewelId);
          if (jm && def && ja.success) {
            jm.progress = (jm.progress || 0) + 1;
            if (jm.progress >= 3 && !jm.claimed) {
              jm.claimed = true;
              if (!eg.jewelsOwned.includes(jm.id)) eg.jewelsOwned.push(jm.id);
              state.acquiredItems = state.acquiredItems || [];
              state.acquiredItems.push({ ...def.item });
              if (state.fighter) {
                state.fighter.pg += def.item.pg || 0;
                state.fighter.defense = (state.fighter.defense || 0) + (def.item.def || 0);
                if (def.item.hp) { state.fighter.hpMax += def.item.hp; state.fighter.hp += def.item.hp; }
                if (def.item.nx) { state.fighter.nexusMax += def.item.nx; state.fighter.nexus += def.item.nx; }
              }
              chips.push(`${def.icon} Joia Conquistada (${eg.jewelsOwned.length}/4)`);
              if (eg.jewelsOwned.length >= 4) {
                window.MVLife?.Meta?.unlockAchievement?.("end_four_jewels_ach", state.achievementsUnlocked);
              }
            }
          }
        }
      }
      if (ch.questRewards && window.MVLife?.Quests?.applyQuestRewards) {
        const rwNotes = window.MVLife.Quests.applyQuestRewards(state, ch.questRewards);
        if (rwNotes.length) chips.push(...rwNotes.slice(0, 3));
      }
      if (ch.questFinish && window.MVLife?.Quests?.unlockQuestEndingAchievement) {
        window.MVLife.Quests.unlockQuestEndingAchievement(ch.questFinish.endingId, state.achievementsUnlocked);
      }
      if (ch.questFinish) {
        qs.activeId = null; qs.stage = 0;
        qs.completed[ch.questFinish.qId] = ch.questFinish;
        chips.push("✦ Quest Concluída: " + ch.questFinish.label);
      }
      if (ch.globalEnd) {
        qs.globalsDone.push(ch.globalEnd);
        qs.globalState = null;
      }
      if (ch.globalNext?.endingId && window.MVLife?.Quests?.unlockQuestEndingAchievement) {
        window.MVLife.Quests.unlockQuestEndingAchievement(ch.globalNext.endingId, state.achievementsUnlocked);
      }
      if (ch.globalNext) {
        // Verifica morte real ANTES de seguir para a próxima etapa do Evento Global!
        const nextHealth = (state.stats.saude || 50) + (ch.effects?.saude || 0);
        if (nextHealth <= 0) {
          state.stats.saude = 0;
          qs.globalsDone.push(ch.globalNext.id);
          qs.globalState = null;
          pushChron(state, "💀 " + (ch.log || "Você caiu em um Evento Global letal!"), ["Morte em Evento Global"], ev.renderedText || "", sanitizeChoiceLabel(ch.label));
          state.pendingEvent = null;
          state.dead = true;
          state.phase = "ended";
          saveRun(state);
          return state;
        }
        if (ch.globalNext.winAll) {
          qs.globalsDone.push(ch.globalNext.id);
          if (ch.globalNext.endingId) qs.globalsDone.push(ch.globalNext.endingId);
          qs.globalState = null;
          chips.push("🏆 Evento Global Vencido!");
        } else {
          // Dispara a próxima etapa imediatamente na sequência!
          state._chainGlobal = { id: ch.globalNext.id, step: ch.globalNext.nextStep };
        }
      }
    }

    if (ch.upgradeTechId) {
      const t = (state.techniques || []).find((x) => x.id === ch.upgradeTechId);
      if (t && t.mastery < 3) { t.mastery += 1; t.prof = 0; t.learnedCycle = state.cycle; }
    }
    if ((ch.effects?.amizade || 0) > 0 && ev.npcName && ev.npcName !== "Treinamento") {
      state.worldBonds = state.worldBonds || [];
      let wb = state.worldBonds.find((x) => x.name === ev.npcName);
      if (!wb) { wb = { name: ev.npcName, img: ev.npcImg || "", affinity: 0 }; state.worldBonds.push(wb); }
      wb.affinity = Math.min(5, wb.affinity + 1);
    }
    Object.entries(ch.effects || {}).forEach(([k, v]) => {
      state.stats[k] = Math.max(0, (state.stats[k] || 0) + v);
      if (k === "saude") state.stats.saude = Math.min(100, state.stats.saude);
    });
    Object.entries(ch.temp || {}).forEach(([k, v]) => {
      state.temperament[k] = (state.temperament[k] || 0) + v;
    });
    chips.push(...Object.entries(ch.effects || {}).map(([k, v]) => `${k} ${v > 0 ? "+" + v : v}`));
    const potObj = rules.potentials.find((p) => p.code === state.potential) || { kitSlots: 3 };
    const totalKit = (state.acquiredPassives?.length || 0) + (state.acquiredActives?.length || 0);
    if (ch.grantAnime && expansionData && totalKit < potObj.kitSlots && Math.random() < 0.55) {
      const aPool = (expansionData.animeActives || []).filter((x) => x.universe === ch.grantAnime && !(state.acquiredActives || []).some((y) => y.id === x.id));
      const pPool = (expansionData.animePassives || []).filter((x) => x.universe === ch.grantAnime && !(state.acquiredPassives || []).some((y) => y.id === x.id));
      const iPool = (expansionData.items || []).filter((x) => x.universe === ch.grantAnime && !(state.acquiredItems || []).some((y) => y.id === x.id));
      if (aPool.length && Math.random() < 0.45) {
        const g = { ...pick(aPool), rank: rollSkillRank(state, rules) };
        state.acquiredActives = state.acquiredActives || []; state.acquiredActives.push(g);
        chips.push("⚡ " + g.name + " (" + g.rank + ")");
      } else if (iPool.length && Math.random() < 0.5) {
        const g = pick(iPool);
        state.acquiredItems = state.acquiredItems || []; state.acquiredItems.push(g);
        chips.push("🎒 Item: " + g.name);
      } else if (pPool.length) {
        const g = { ...pick(pPool), rank: rollSkillRank(state, rules) };
        state.acquiredPassives = state.acquiredPassives || []; state.acquiredPassives.push(g);
        chips.push("Passiva: " + g.name + " (" + g.rank + ")");
      }
    } else if (totalKit < potObj.kitSlots && Math.random() < 0.30) {
      if (Math.random() < 0.5) {
        const availA = rules.actives.filter((a) => !(state.acquiredActives || []).some((x) => x.id === a.id));
        if (availA.length) {
          const got = { ...pick(availA), rank: rollSkillRank(state, rules) };
          state.acquiredActives = state.acquiredActives || [];
          state.acquiredActives.push(got);
          chips.push("⚡ Ativa: " + got.name);
        }
      } else {
        const availP = rules.passives.filter((p) => !(state.acquiredPassives || []).some((x) => x.id === p.id));
        if (availP.length) {
          const got = { ...pick(availP), rank: rollSkillRank(state, rules) };
          state.acquiredPassives = state.acquiredPassives || [];
          state.acquiredPassives.push(got);
          chips.push("Passiva: " + got.name);
        }
      }
    }
    window.MVLife?.EventDirector?.applyChoiceOutcome?.(state, ch, ev);
    pushChron(state, String(ch.log || "").replace(/\{NPC\}/g, ev.npcName), chips, ev.renderedText || "", sanitizeChoiceLabel(ch.label));
    state.pendingEvent = null;

    const ori = rules.origins.find((o) => o.id === state.originId) || rules.origins[0];
    advanceCycleCounter(state, ori);
    saveRun(state);
    return state;
  }

  function pushChron(state, text, chips = [], prompt = "", choiceLabel = "") {
    if (arguments[0] && typeof arguments[0] === "object") { arguments[0].chronicle = Array.isArray(arguments[0].chronicle) ? arguments[0].chronicle : []; arguments[0].log = Array.isArray(arguments[0].log) ? arguments[0].log : []; }
    if (arguments[0] && typeof arguments[0] === "object") arguments[0].chronicle = Array.isArray(arguments[0].chronicle) ? arguments[0].chronicle : [];
    if (!Array.isArray(state.chronicle)) state.chronicle = [];
    const meta = state.phase === "cycles" ? `${state.age}a • C${state.cycle}` : `Dia ${state.day}`;
    state.chronicle.unshift({ meta, text, chips, prompt, choiceLabel });
    state.log.push(text);
    if (!state.potentialRevealed && (state.stats?.experiencia || 0) >= 30) {
      state.potentialRevealed = true;
      const rev = `✨ [Descoberta] Após muito estudo e autoconhecimento, você compreendeu seu teto: Potencial ${state.potential}!`;
      state.chronicle.unshift({ meta, text: rev, chips: ["Potencial " + state.potential] });
      state.log.push(rev);
    }
  }

  function getEventContext(state) {
    if (!state) return { moment: "Início da jornada", summary: "A jornada está começando." };
    const pendingText = state.pendingEvent?.renderedText;
    const priorEntry = (Array.isArray(state.chronicle) ? state.chronicle : [])
      .find((entry) => entry?.text && entry.text !== pendingText);
    const fallbackLog = Array.isArray(state.log) ? state.log[state.log.length - 1] : "";
    const rawSummary = String(priorEntry?.text || fallbackLog || "A jornada está começando.");
    const compactSummary = rawSummary.replace(/\s+/g, " ").trim();
    const summary = compactSummary.length > 220
      ? `${compactSummary.slice(0, 217).trimEnd()}...`
      : compactSummary;
    const periodLabels = { dia0: "Briefing", manha: "Manhã", tarde: "Tarde", noite: "Noite" };
    let moment;
    if (state.phase === "cycles") {
      moment = `Ano ${state.age || 1} • Ciclo ${state.cycle || 1} • Foco ${(state.currentFocus || "experiencia").toUpperCase()}`;
    } else if (state.phase === "adventure_day" || state.phase === "adventure_night") {
      moment = `Dia ${state.day || 1}/${state.totalDays || "?"} • ${periodLabels[state.warPeriod] || "Aventura"} • ${state.currentZone || "Zona desconhecida"}`;
    } else {
      moment = `${state.phase || "Jornada"} • Dia ${state.day || 1}`;
    }
    return { moment, summary: summary || "A jornada está começando." };
  }

  function getNarrativeRevealMs(message, speed = 1) {
    const multiplier = Math.max(1, Number(speed) || 1);
    const length = String(message ?? "").trim().length;
    const rawMs = Math.min(4600, Math.max(650, length * 15));
    return Math.max(80, Math.round(rawMs / multiplier));
  }

  function getNarrativeReadDelayMs(message, speed = 1) {
    const multiplier = Math.max(1, Number(speed) || 1);
    const pauseMs = Math.max(60, Math.round((Number(NARRATIVE_READ_PAUSE_MS) || 650) / multiplier));
    return getNarrativeRevealMs(message, multiplier) + pauseMs;
  }

  function getCycleDisplayMs(message, speed = 1) {
    const multiplier = Math.max(1, Number(speed) || 1);
    const baseMs = multiplier >= 8 ? 180 : (multiplier >= 4 ? 420 : (multiplier >= 2 ? 900 : 1800));
    if (multiplier >= 8) return 180;
    return Math.max(baseMs, getNarrativeReadDelayMs(message, multiplier));
  }


  function advanceCycleCounter(state, ori) {
    state.cycle += 1;
    window.MVLife?.WorldPulse?.applyCycleMechanics?.(state, (typeof focusId !== 'undefined' ? focusId : (state.currentFocus || state.focus || 'equilibrado')));
    state.age = calcAge(state.cycle, ori.ageRate);
    if (state.cycle > state.totalCycles) {
      state.phase = "lobby_transition";
      pushChron(state, `🚨 A porta se abre: agentes da CPJAUR chegaram para te conduzir à máquina de transferência do LOBBY.`, ["Fase: Aventura"]);
    }
  }


  function determineClassFromStats(stats, rules) {
    const arc = Number(stats.arcanismo) || 20;
    const atl = Number(stats.atletismo) || 20;
    const exp = Number(stats.experiencia) || 20;
    const von = Number(stats.vontade) || 20;
    const ami = Number(stats.amizade) || 20;
    // Todos os scores com soma de pesos = 2.00 + leve desempate natural para distribuir todas as 7 classes
    const scores = [
      { id: "vanguarda",    val: atl * 0.90 + von * 0.80 + ami * 0.30 },
      { id: "berserker",    val: atl * 1.10 + von * 0.60 + arc * 0.30 },
      { id: "arcanista",    val: arc * 1.25 + von * 0.55 + exp * 0.20 },
      { id: "cacador",      val: atl * 0.70 + exp * 0.85 + von * 0.45 },
      { id: "sombra",       val: exp * 0.85 + atl * 0.65 + arc * 0.50 },
      { id: "estrategista", val: exp * 1.15 + arc * 0.55 + ami * 0.30 },
      { id: "diplomata",    val: ami * 1.25 + von * 0.45 + exp * 0.30 }
    ];
    scores.sort((a, b) => b.val - a.val);
    const bestId = scores[0].id;
    return rules.classes.find((c) => c.id === bestId) || rules.classes[0];
  }

  function enterAdventure(...args) {
    const res = _enterAdventureBase(...args);
    const target = (res && typeof res === "object") ? res : args[0];
    window.MVLife?.Meta?.maybeInjectLegendRival?.(target);
    window.MVLife?.AITactics?.hydrateRivalsForV3?.(target);
    return res;
  }
  function _enterAdventureBase(state, rules, eventsData, namesData, liveSync, chosenClassId = null, areasData = null) {
    const expansionData = window.MVLife._EXPANSION;
    const MapMod = window.MVLife?.Map;
    if (areasData && MapMod) {
      state.mapAreas = MapMod.drawNineAreas(areasData);
      const startArea = pick(state.mapAreas);
      state.currentAreaId = startArea.id;
      state.currentZone = startArea.name;
      state.zones = state.mapAreas.map((a) => a.name);
      state.spawnAreaName = startArea.name;
    }
    state.classId = chosenClassId || determineClassFromStats(state.stats, rules).id;
    const clsObj = rules.classes.find((c) => c.id === state.classId) || rules.classes[0];
    // Garante pelo menos 1 habilidade ativa básica ao entrar na aventura se não achou nenhuma
    const finalActives = state.acquiredActives?.length ? state.acquiredActives : [rules.actives[0]];
    state.fighter = window.MVLife.Stats.buildFighter({
      name: state.name, originId: state.originId, originTrait: state.originTrait || null, classId: state.classId,
      potential: state.potential, locationId: state.locationId,
      stats: state.stats, systemPoints: state.systemPoints, infoKnown: 20,
      passives: state.acquiredPassives || [],
      actives: finalActives,
      items: state.acquiredItems || []
    }, rules);
    state.masterManaMax = state.fighter.nexusMax || 100;
    state.masterMana = state.masterManaMax;
    pushChron(state, `🛡️ Classe de Aventura definida no Lobby: ${clsObj.name} (${clsObj.fixedSkill}).`, [`Classe: ${clsObj.name}`]);

    const canonPool = (liveSync?.atlas?.npcs || []).slice();
    const rivals = [];
    for (let i = 0; i < 6; i++) {
      const rLoc = pick(rules.locations);
      let rName = "";
      let isCanon = false;
      let rImg = "";
      if (i < 2 && canonPool.length) {
        const idx = Math.floor(Math.random() * canonPool.length);
        const cNpc = canonPool.splice(idx, 1)[0];
        rName = cNpc.name;
        rImg = cNpc.img || cNpc.iconImg || "";
        isCanon = true;
      } else {
        rName = generateUniqueRegionalName(rLoc.id, state.usedNames || [], namesData);
      }
      const rPot = pick(["C", "B", "A", "A", "S"]);
      const rCls = pick(rules.classes).id;
      const rOri = pick(rules.origins).id;
      const f = window.MVLife.Stats.makePresetByPotential(rName, rPot, rCls, rOri, rules);
      f.isCanon = isCanon;
      f.avatarImg = rImg;
      f.saude = 100;
      f.originLocation = rLoc.name;
      f.alive = true;
      f.surrendered = false;
      const rArea = state.mapAreas?.length ? pick(state.mapAreas) : null;
      f.areaId = rArea ? rArea.id : "";
      f.zone = rArea ? rArea.name : pick(state.zones);
      f.wish = pick(eventsData.wishes);
      f.infoKnown = 15;
      f.hideoutFound = false;
      window.MVLife?.AI?.assignArchetype?.(f);
      rivals.push(f);
    }

    rivals.forEach((rv, i) => {
      rv.id = rv.id || ("rv_" + i);
      rv.classId = rv.classId || rv.cls?.id || "vanguarda";
      rv.originId = rv.originId || rv.origin?.id || "humano";
      rv.info = rv.infoKnown || 0;
      if (Array.isArray(rv.actives) && rv.actives.length > 3) {
        rv.actives = rv.actives.slice().sort(() => Math.random() - 0.5).slice(0, 3);
      }
      if (Array.isArray(rv.passives) && rv.passives.length > 3) {
        rv.passives = rv.passives.slice(0, 3);
      }
      rv.pg = window.MVLife?.AITactics?.computeEffectivePg ? window.MVLife.AITactics.computeEffectivePg(rv, rv.classId) : Math.round(((rv.attrs?.corpo || 10) + (rv.attrs?.poder || 10) + (rv.attrs?.coordenacao || 10)) * 2.1); rv._pgBalanced = true;
    });
    if (state.fighter) { state.fighter.pg = window.MVLife?.AITactics?.computeEffectivePg ? window.MVLife.AITactics.computeEffectivePg(state.fighter, state.classId) : 60; state.fighter._pgBalanced = true; }
    state.adventureMap = state.mapAreas || state.adventureMap || [];
    state.rivals = rivals;
    state.day = 1;
    state.totalDays = 14;
    state.phase = "adventure_day";
    if (window.MVLife?.NpcCast?.maybeBringToLobby) window.MVLife.NpcCast.maybeBringToLobby(state);
    if (window.MVLife?.LobbyDrama?.hydrateLobbyCast) window.MVLife.LobbyDrama.hydrateLobbyCast(state);
    if (window.MVLife?.Nemesis?.maybeInvadeLobby) window.MVLife.Nemesis.maybeInvadeLobby(state);
    state.totalDays = 14;
    if (window.MVLife?.WarV2?.initWarV2State) window.MVLife.WarV2.initWarV2State(state);
    if (state.mapAreas && state.feastZones) state.mapAreas._feastZones = state.feastZones;
    if (window.MVLife?.Bonds?.injectWarCastEnhancements) window.MVLife.Bonds.injectWarCastEnhancements(state, rules, expansionData);
    if (window.MVLife?.Intel?.ensureIntelState) window.MVLife.Intel.ensureIntelState(state, rules);
    if (window.MVLife?.PvE?.initPveMapState) window.MVLife.PvE.initPveMapState(state, window.MVLife._PACK_H);
    if (window.MVLife?.Quests?.applyQuestPerksToWarFighter) window.MVLife.Quests.applyQuestPerksToWarFighter(state);
    if (window.MVLife?.Endgame?.initWarJewels) window.MVLife.Endgame.initWarJewels(state);
    state.log.push(`🌐 EXPERIMENTO INICIADO (${state.totalDays} dias até o FEAST). 6 Seres rivais entraram na arena.`);
    saveRun(state);
    return state;
  }

  function maybeDuskEvent(state) {
    if (Math.random() < 0.35) {
      const alive = state.rivals.filter((r) => r.alive && !r.surrendered);
      const r = alive.length ? pick(alive) : null;
      const duskPool = [
        { text: `🌇 [Crepúsculo] Sinais de batalha ecoam perto de ${state.currentZone}. A tensão aumenta antes da noite cair.`, chips: ["Anoitecer"] },
        { text: `🌇 [Crepúsculo] Você encontrou suprimentos abandonados na troca de turno (+10% Nexus).`, chips: ["Nexus +10%"], nx: true },
        { text: `🌇 [Crepúsculo] Um rastro recente em ${r ? r.zone : state.currentZone} denunciou movimentação inimiga (+10% Info).`, chips: ["Info +10%"], info: r }
      ];
      const ev = pick(duskPool);
      if (ev.nx && state.fighter) state.fighter.nexus = Math.min(state.fighter.nexusMax, state.fighter.nexus + Math.round(state.fighter.nexusMax * 0.10));
      if (ev.info) {
        ev.info.infoKnown = Math.min(100, (ev.info.infoKnown || 15) + 10);
        if (ev.info.infoKnown >= 40) ev.info.hideoutFound = true;
      }
      pushChron(state, ev.text, ev.chips);
    }
  }


  function moveArea(state, targetAreaId) {
    const MapMod = window.MVLife?.Map;
    if (!state.mapAreas?.length || !MapMod) return state;
    if (!MapMod.areAdjacent(state.mapAreas, state.currentAreaId, targetAreaId)) return state;
    const dest = MapMod.getAreaById(state.mapAreas, targetAreaId);
    if (!dest || dest.collapsed) return state;

    const previousChronicleEntry = state.chronicle?.[0] || null;
    const wasDay = state.phase === "adventure_day";
    state.currentAreaId = dest.id;
    state.currentZone = dest.name;
    pushChron(state, `🧭 [${wasDay ? "Dia" : "Noite"} ${state.day}] Você avançou no mapa para ${dest.name} (${dest.universe} — ${dest.tag}).`, [`Área: ${dest.name}`]);

    let resultEntries;
    if (wasDay) {
      maybeDuskEvent(state);
      if (["conversar", "investigar", "procurar_base"].includes(action) && localRival && window.MVLife?.LobbyDrama?.buildDayInteractionEvent && Math.random() < 0.65) {
      const interEv = window.MVLife.LobbyDrama.buildDayInteractionEvent(state, action, localRival);
      if (interEv) {
        state.pendingEvent = window.MVLife?.EventDirector?.stampEventFirstTime ? window.MVLife.EventDirector.stampEventFirstTime(interEv, state) : interEv;
        saveRun(state);
        return state;
      }
    }
    state.phase = "adventure_night";
    } else {
      resultEntries = getNewChronicleEntries(state, previousChronicleEntry);
      endNightAndRest(state);
    }
    queueLobbyResult(state, resultEntries || getNewChronicleEntries(state, previousChronicleEntry));
    saveRun(state);
    return state;
  }

  function doDayAction(state, action, eventsData) {
    if (state.phase !== "adventure_day") return state;
    const previousChronicleEntry = state.chronicle?.[0] || null;
    const alive = state.rivals.filter((r) => r.alive && !r.surrendered);
    const hiddenRival = alive.find((r) => !r.hideoutFound) || alive[0];
    const localRival = alive.find((r) => r.zone === state.currentZone) || alive[0];

    if (action === "procurar_base" && hiddenRival) {
      hiddenRival.infoKnown = Math.min(100, (hiddenRival.infoKnown || 10) + 12); hiddenRival.info = hiddenRival.infoKnown;
      hiddenRival.hideoutFound = true;
      const msg = `Você rastreou sinais diurnos e descobriu o esconderijo de ${hiddenRival.infoKnown >= 25 ? hiddenRival.name : "um Ser"} em ${hiddenRival.zone}!`;
      state.infoHistory.push(`Dia ${state.day}: Esconderijo de ${hiddenRival.name} encontrado (${hiddenRival.zone})`);
      pushChron(state, "🗺️ " + msg, ["Esconderijo Descoberto", "Info +12%"]);
    } else if (action === "investigar" && localRival) {
      localRival.infoKnown = Math.min(100, (localRival.infoKnown || 15) + 25);
      if (localRival.infoKnown >= 40) localRival.hideoutFound = true;
      const msg = `Investigou ${localRival.infoKnown >= 25 ? localRival.name : "um Ser"} → Info ${localRival.infoKnown}%`;
      state.infoHistory.push(`Dia ${state.day}: ${msg}`);
      pushChron(state, "🔍 " + msg, [`Info ${localRival.infoKnown}%`]);
    } else if (action === "conversar" && localRival) {
      localRival.affinity = Math.min(5, (localRival.affinity || 0) + 1);
      state.temperament.compaixao += 1;
      pushChron(state, `💬 Conversou com ${localRival.infoKnown >= 25 ? localRival.name : "um Ser"} durante o dia.`, [`Afinidade ${localRival.affinity > 0 ? "+" : ""}${localRival.affinity}`]);
    } else if (action === "preparar") {
      const inBase = state.playerBase?.zone === state.currentZone;
      const hpP = inBase ? 0.42 : 0.28;
      const nxP = inBase ? 0.48 : 0.32;
      state.fighter.hp = Math.min(state.fighter.hpMax, state.fighter.hp + Math.round(state.fighter.hpMax * hpP));
      state.fighter.nexus = Math.min(state.fighter.nexusMax, state.fighter.nexus + Math.round(state.fighter.nexusMax * nxP));
      pushChron(state, `⛺ Descansou ${inBase ? "na sua Base fortalecida" : "no setor"} em ${state.currentZone}.`, [`HP +${Math.round(hpP * 100)}%`, `NX +${Math.round(nxP * 100)}%`]);
    } else if (action === "explorar") {
      const curArea = window.MVLife?.Map?.getAreaById?.(state.mapAreas, state.currentAreaId);
      const areaPool = curArea?.events?.length ? curArea.events : eventsData.dayEvents;
      const tpl = pick(areaPool);
      const rName = localRival ? ((localRival.infoKnown || 0) >= 25 ? localRival.name : "um Ser próximo") : "um viajante";
      state.pendingEvent = {
        ...tpl,
        areaName: curArea?.name || state.currentZone,
        rivalRef: localRival?.name || "Desconhecido",
        renderedText: tpl.text.replace(/\{ZONA\}/g, state.currentZone).replace(/\{RIVAL\}/g, rName)
      };
      saveRun(state);
      return state;
    }

    maybeDuskEvent(state);
    state.phase = "adventure_night";
    queueLobbyResult(state, getNewChronicleEntries(state, previousChronicleEntry));
    saveRun(state);
    return state;
  }


  function advanceWarPeriod(state) {
    if (!state) return state;
    if (state.phase === "adventure_day") {
      // Encruzilhada da Tarde / EventDirector do Lobby (prioriza ecos agendados da Vida/Lobby!)
      const edLobby = window.MVLife?.EventDirector;
      const lobbyScheduledDue = Boolean(edLobby?.hasScheduledDue?.(state, "lobby"));
      if (!window.MVLife._SIM_MODE && !state._isSim && state.crossroadsDay !== state.day && !state.pendingEvent && (lobbyScheduledDue || (window.MVLife?.WarNarrative?.buildWarCrossroadsEvent && Math.random() < 0.65))) {
        state.crossroadsDay = state.day;
        state.warPeriod = "tarde";
        const dirLobbyEv = (lobbyScheduledDue || Math.random() < 0.40) ? edLobby?.pickEvent?.(state, "lobby", {}) : null;
        const nextEv = dirLobbyEv || window.MVLife?.WarNarrative?.buildWarCrossroadsEvent?.(state);
        if (nextEv) {
          queuePendingEvent(state, nextEv);
          saveRun(state);
          return state;
        }
      }
      maybeDuskEvent(state);
      state.phase = "adventure_night";
      state.warPeriod = "noite";
      if (!window.MVLife._SIM_MODE && !state._isSim) window.MVLife?.WarNarrative?.logPeriodOpening?.(state, "noite");
    } else if (state.phase === "adventure_night") {
      endNightAndRest(state);
    }
    saveRun(state);
    return state;
  }

  function queuePendingEvent(state, event) {
    if (!state || !event) return;
    if (window.MVLife?.EventDirector?.stampEventFirstTime) window.MVLife.EventDirector.stampEventFirstTime(event, state);
    state.pendingLobbyResult = null;
    if (window.MVLife._SIM_MODE || state._isSim) {
      state.pendingEvent = event;
      return;
    }
    if (!Array.isArray(state.pendingEventQueue)) state.pendingEventQueue = [];
    state.pendingEventQueue.push(event);
  }

  function releaseQueuedEvent(state) {
    if (!state || state.pendingEvent || !Array.isArray(state.pendingEventQueue)) return state;
    state.pendingEvent = state.pendingEventQueue.shift() || null;
    if (state.pendingEvent) {
      state.pendingLobbyResult = null;
      saveRun(state);
    }
    return state;
  }

  function executeDossierBaseAction(state, rivalId, mode) {
    const intel = window.MVLife?.Intel;
    if (!state || !intel?.interactRivalBase) {
      return { ok: false, msg: "Ação de base indisponível." };
    }
    const previousChronicleEntry = state.chronicle?.[0] || null;
    const result = intel.interactRivalBase(state, rivalId, mode);
    if (!result?.ok) return result || { ok: false, msg: "Ação de base não concluída." };
    advanceWarPeriod(state);
    queueLobbyResult(state, getNewChronicleEntries(state, previousChronicleEntry));
    return { ...result, consumedAction: true };
  }

  function resolveDayEvent(state, choiceIdx) {
    const ev = state.pendingEvent;
    if (!ev) return state;
    const previousChronicleEntry = state.chronicle?.[0] || null;
    const ch = ev.choices[choiceIdx] || ev.choices[0];
    const rival = state.rivals.find((r) => r.name === ev.rivalRef);
    const chips = ["Evento da Guerra"];

    if (ch.infoGain && rival) {
      rival.infoKnown = Math.min(100, (rival.infoKnown || 0) + ch.infoGain);
      rival.info = rival.infoKnown;
      state.infoHistory.push(`Dia ${state.day}: Evento com ${rival.name} → Info ${rival.infoKnown}%`);
    }
    if (ch.affinity && rival) rival.affinity = Math.max(-5, Math.min(5, (rival.affinity || 0) + ch.affinity));
    if (ch.unidades) state.stats.unidades = Math.max(0, (state.stats.unidades || 0) + ch.unidades);
    if (ch.healHpPct && state.fighter) state.fighter.hp = Math.min(state.fighter.hpMax, state.fighter.hp + Math.round(state.fighter.hpMax * ch.healHpPct / 100));
    if (ch.nxPctDelta && state.fighter) state.fighter.nexus = Math.max(0, Math.min(state.fighter.nexusMax, state.fighter.nexus + Math.round(state.fighter.nexusMax * ch.nxPctDelta / 100)));
    if (ch.exposureAdd) {
      (state.rivals || []).forEach((r) => { if (r.alive) r.exposureOnPlayer = Math.max(0, Math.min(100, (r.exposureOnPlayer || 0) + ch.exposureAdd)); });
    }
    if (ch.healNxPct && state.fighter) state.fighter.nexus = Math.min(state.fighter.nexusMax, state.fighter.nexus + Math.round(state.fighter.nexusMax * ch.healNxPct / 100));
    if (ch.spCheck && state.stats.experiencia >= ch.spCheck && state.fighter) state.fighter.systemPoints += 1;
    if (ch.saude) state.stats.saude = Math.max(0, Math.min(100, (state.stats.saude || 80) + ch.saude));

    // Aplica ch.effects (usado nas Micro-Quests das 4 Joias e Dados & Diabos na Guerra!)
    if (ch.effects) {
      for (const [k, v] of Object.entries(ch.effects)) {
        if (k === "unidades") state.stats.unidades = Math.max(0, (state.stats.unidades || 0) + v);
        else if (k === "saude") {
          state.stats.saude = Math.max(0, Math.min(100, (state.stats.saude || 80) + v));
          if (v < 0 && state.fighter) state.fighter.hp = Math.max(5, state.fighter.hp + Math.round(state.fighter.hpMax * (v / 100)));
          if (v > 0 && state.fighter) state.fighter.hp = Math.min(state.fighter.hpMax, state.fighter.hp + Math.round(state.fighter.hpMax * (v / 100)));
        } else if (state.stats[k] !== undefined) {
          state.stats[k] = Math.min(140, Math.max(0, state.stats[k] + v));
        }
      }
    }
    if (ch.temp && state.temperament) {
      for (const [tk, tv] of Object.entries(ch.temp)) state.temperament[tk] = (state.temperament[tk] || 0) + tv;
    }

    // Avança Micro-Quest das 4 Joias Multiversais (1/3 -> 2/3 -> 3/3 Conquistada!)
    if (ch.jewelAdvance && window.MVLife?.Endgame) {
      const eg = window.MVLife.Endgame.ensureEndgameState(state);
      const ja = ch.jewelAdvance;
      const jm = (eg.jewelsMap || []).find((x) => x.id === ja.jewelId);
      const def = window.MVLife.Endgame.JEWEL_DEFS.find((d) => d.id === ja.jewelId);
      if (jm && def && ja.success) {
        jm.progress = (jm.progress || 0) + 1;
        jm.discovered = true;
        if (jm.progress >= 3 && !jm.claimed) {
          jm.claimed = true;
          if (!eg.jewelsOwned.includes(jm.id)) eg.jewelsOwned.push(jm.id);
          state.acquiredItems = state.acquiredItems || [];
          state.acquiredItems.push({ ...def.item });
          if (state.fighter) {
            state.fighter.pg = (state.fighter.pg || 55) + (def.item.pg || 0);
            state.fighter.defense = (state.fighter.defense || 0) + (def.item.def || 0);
            if (def.item.hp) { state.fighter.hpMax += def.item.hp; state.fighter.hp += def.item.hp; }
            if (def.item.nx) { state.fighter.nexusMax += def.item.nx; state.fighter.nexus += def.item.nx; }
          }
          chips.push(`${def.icon} Joia Conquistada (${eg.jewelsOwned.length}/4)`);
          if (eg.jewelsOwned.length >= 4) window.MVLife?.Meta?.unlockAchievement?.("end_four_jewels_ach", state.achievementsUnlocked);
        } else {
          chips.push(`${def.icon} Joia ${jm.progress}/3`);
        }
      }
    }

    // Processa endgameHook (Pacto Dados & Diabos na Guerra!)
    if (ch.endgameHook && window.MVLife?.Endgame) {
      const eg = window.MVLife.Endgame.ensureEndgameState(state);
      const eh = ch.endgameHook;
      if (eh.bountyReset) eg.bounty = 0;
      if (eh.bountyAdd) window.MVLife.Endgame.recordReputation(state, { bountyAdd: eh.bountyAdd });
      if (eh.dragonAdd) window.MVLife.Endgame.recordReputation(state, { dragonAdd: eh.dragonAdd });
      if (eh.factionSide) eg.factionSide = eh.factionSide;
      if (eh.ach) window.MVLife?.Meta?.unlockAchievement?.(eh.ach, state.achievementsUnlocked);
      if (eh.pact === "rafael") {
        eg.pactTaken = "rafael";
        if (state.fighter) {
          state.fighter.pg = (state.fighter.pg || 50) + 28;
          state.fighter.hpMax = Math.max(50, Math.round(state.fighter.hpMax * 0.78));
          state.fighter.hp = state.fighter.hpMax;
        }
        chips.push("🔥 Pacto de Rafael");
      }
    }

    if (rival && (rival.infoKnown >= 40 || ch.findHideout)) rival.hideoutFound = true;
    window.MVLife?.EventDirector?.applyChoiceOutcome?.(state, ch, ev);
    pushChron(state, (ch.log || "Evento concluído.").replace(/\{RIVAL\}/g, ev.rivalRef || "Rival"), chips, ev.renderedText || "", sanitizeChoiceLabel(ch.label));
    state.pendingEvent = null;
    advanceWarPeriod(state);
    queueLobbyResult(state, getNewChronicleEntries(state, previousChronicleEntry));
    return state;
  }

  function doNightAction(state, action, targetIdx) {
    if (state.phase !== "adventure_night") return state;
    const postureId = ensureNightPosture(state);
    const posture = NIGHT_POSTURES[postureId];
    const previousChronicleEntry = state.chronicle?.[0] || null;
    const MapMod = window.MVLife?.Map;
    const alive = state.rivals.filter((r) => r.alive && !r.surrendered && (r.affinity || 0) < 4);
    const adjAlive = state.mapAreas?.length && MapMod ? alive.filter((r) => MapMod.areAdjacent(state.mapAreas, state.currentAreaId, r.areaId)) : alive;
    const knownTargets = adjAlive.filter((r) => r.hideoutFound);

    if (action === "cacar" && knownTargets.length) {
      const target = knownTargets[targetIdx] || knownTargets[0];
      state.fighter.infoKnown = Math.min(100, (Number(target.infoKnown) || 20) + posture.infoBonus);
      pushChron(state, `⚔️ [Noite ${state.day}] Você invadiu o esconderijo de ${target.infoKnown >= 25 ? target.name : "um Ser"} em ${target.zone}!`, ["Invasão Noturna"]);
      const startBark = window.MVLife?.Bonds?.getCombatBark ? window.MVLife.Bonds.getCombatBark((typeof rival !== "undefined" ? rival : (typeof target !== "undefined" ? target : (typeof foe !== "undefined" ? foe : null))), "start") : "";
      if (state.feastDominated && state.fighter) {
        state.fighter.hp = Math.min(state.fighter.hpMax, state.fighter.hp + Math.round(state.fighter.hpMax * 0.08));
      }
      state.activeCombat = {
        masterMana: state.masterMana ?? state.fighter.nexusMax ?? 100,
        masterManaMax: state.masterManaMax ?? state.fighter.nexusMax ?? 100,
        player: state.fighter, enemy: target, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: "player",
        pendingEnemyActiveReaction: null,
        history: [`🌙 Noite ${state.day}: Invadiu o esconderijo de ${target.infoKnown >= 25 ? target.name : "Ser Desconhecido"} (+▲ Iniciativa 2t).`]
      };
      state.phase = "combat";
      saveRun(state);
      return state;
    }

    if (action === "recon" && alive.length) {
      const reconPool = adjAlive.length ? adjAlive : alive;
      const target = reconPool.find((r) => !r.hideoutFound) || pick(reconPool);
      const previousInfo = Number(target.infoKnown) || 10;
      target.infoKnown = Math.min(100, previousInfo + 18 + posture.infoBonus); target.info = target.infoKnown;
      target.hideoutFound = true;
      state.infoHistory.push(`Noite ${state.day}: Reconhecimento revelou esconderijo de ${target.name} (Info ${target.infoKnown}%)`);
      pushChron(state, `👁️ [Noite ${state.day}] Reconhecimento noturno revelou o esconderijo de ${target.name} em ${target.zone}!`, ["Esconderijo Descoberto", `Info +${target.infoKnown - previousInfo}%`]);

      // Risco real: sair para reconhecer à noite permite que outro participante te ataque!
      if (adjAlive.length && Math.random() < posture.reconAmbushChance) {
        const ambusher = pick(adjAlive);
        state.fighter.infoKnown = ambusher.infoKnown || 20;
        pushChron(state, `⚠️ [Noite ${state.day}] Durante o reconhecimento, ${ambusher.infoKnown >= 25 ? ambusher.name : "um rival"} te interceptou na escuridão!`, ["Emboscado"]);
        state.activeCombat = {
        masterMana: state.masterMana ?? state.fighter.nexusMax ?? 100,
        masterManaMax: state.masterManaMax ?? state.fighter.nexusMax ?? 100,
          player: state.fighter, enemy: ambusher, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: postureId === "canalizacao" ? "enemy" : "player",
          pendingEnemyActiveReaction: null,
          history: [`⚠️ Noite ${state.day}: Você foi interceptado por ${ambusher.infoKnown >= 25 ? ambusher.name : "um Ser"} durante o reconhecimento!`]
        };
        state.phase = "combat";
        saveRun(state);
        return state;
      }
    } else if (action === "patrulhar" && alive.length) {
      if (adjAlive.length && Math.random() < 0.55) {
        const prey = pick(adjAlive);
        const previousInfo = Number(prey.infoKnown) || 15;
        prey.infoKnown = Math.min(100, previousInfo + 15 + posture.infoBonus);
        prey.hideoutFound = true;
        state.fighter.infoKnown = prey.infoKnown;
        state.infoHistory.push(`Noite ${state.day}: Patrulha leu os movimentos de ${prey.name} (Info ${prey.infoKnown}%)`);
        pushChron(state, `🦇 [Noite ${state.day}] Sua patrulha interceptou ${prey.infoKnown >= 25 ? prey.name : "um Ser"} circulando à noite!`, ["Interceptação", `Info +${prey.infoKnown - previousInfo}%`]);
        state.activeCombat = {
        masterMana: state.masterMana ?? state.fighter.nexusMax ?? 100,
        masterManaMax: state.masterManaMax ?? state.fighter.nexusMax ?? 100,
          player: state.fighter, enemy: prey, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: "player",
          pendingEnemyActiveReaction: null,
          history: [`🦇 Noite ${state.day}: Você interceptou ${prey.infoKnown >= 25 ? prey.name : "um Ser"} na patrulha (+▲ Iniciativa 2t).`]
        };
        state.phase = "combat";
        saveRun(state);
        return state;
      }
      pushChron(state, `🦇 [Noite ${state.day}] Patrulhou ${state.currentZone}, mas nenhum rival cruzou seu caminho.`, ["Patrulha"]);
    } else if (action === "ocultar") {
      if (Math.random() < posture.hideAmbushChance && adjAlive.length) {
        const hunter = pick(adjAlive);
        state.fighter.infoKnown = hunter.infoKnown || 20;
        pushChron(state, `⚠️ [Noite ${state.day}] ${hunter.infoKnown >= 25 ? hunter.name : "Um rival"} descobriu e atacou seu esconderijo!`, ["Base Atacada"]);
        state.activeCombat = {
        masterMana: state.masterMana ?? state.fighter.nexusMax ?? 100,
        masterManaMax: state.masterManaMax ?? state.fighter.nexusMax ?? 100,
          player: state.fighter, enemy: hunter, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: postureId === "canalizacao" ? "enemy" : "player",
          pendingEnemyActiveReaction: null,
          history: [`⚠️ Noite ${state.day}: Seu esconderijo foi descoberto por ${hunter.infoKnown >= 25 ? hunter.name : "um Ser"}!`]
        };
        state.phase = "combat";
        saveRun(state);
        return state;
      }
      pushChron(state, `🌑 [Noite ${state.day}] Permaneceu oculto no esconderijo em segurança.`, ["Descanso Seguro"]);
    } else if (action === "fortificar_base") {
      const result = window.MVLife?.Intel?.fortifyPlayerBaseAtNight?.(state) || {
        ok: false,
        msg: "A fortificação noturna está indisponível."
      };
      if (!result.ok) {
        pushChron(state, `⚠️ [Fortificar Base] ${result.msg}`, ["Ação não concluída"]);
        saveRun(state);
        return state;
      }
      pushChron(
        state,
        `🧱 [Fortificar Base] A defesa da Base foi elevada para o nível ${result.fortificationLevel}; você recuperou ${result.hpRecovered} HP e ${result.nexusRecovered} Energia Nexus.`,
        [`Fortificação Nv.${result.fortificationLevel}`, `HP +${result.hpRecovered}`, `NX +${result.nexusRecovered}`, "Contramedida noturna preparada"]
      );
    } else if (action === "falso_rastro") {
      const result = window.MVLife?.Intel?.createNightFalseTrail?.(state) || {
        ok: false,
        msg: "A contrainformação está indisponível."
      };
      if (!result.ok) {
        pushChron(state, `⚠️ [Falso Rastro] ${result.msg}`, ["Ação não concluída"]);
        saveRun(state);
        return state;
      }
      const effectText = result.rivalsAffected
        ? `A contrainformação desviou a atenção de ${result.rivalsAffected} rival(is) ativo(s), removendo ${result.exposureReduced} pontos de Exposição acumulada.`
        : "A contrainformação foi armada; nenhum rival ativo tinha Exposição registrada para apagar.";
      pushChron(state, `🌫️ [Falso Rastro] ${effectText} A leitura inimiga ficará menos confiável nesta noite.`, [
        `Rivais afetados: ${result.rivalsAffected}`,
        `Exposição removida: ${result.exposureReduced} pontos`,
        "Rastreamento dificultado nesta noite"
      ]);
    }

    const resultEntries = getNewChronicleEntries(state, previousChronicleEntry);
    endNightAndRest(state);
    const overnightEntries = getNewChronicleEntries(state, previousChronicleEntry)
      .filter((entry) => ["dawn", "night_echo", "night_warn"].includes(entry.kind));
    queueLobbyResult(state, [...overnightEntries, ...resultEntries]);
    saveRun(state);
    return state;
  }

  function finishCombatInRun(state) {
    const previousChronicleEntry = state.chronicle?.[0] || null;
    const _cbRef = state.activeCombat;
    if (_cbRef?.richLog?.length) {
      state.chronicle = state.chronicle || [];
      _cbRef.richLog.slice().reverse().forEach((cc) => {
        state.chronicle.unshift({
          meta: `Dia ${state.day || 1} · Noite · Rodada ${cc.round}`,
          text: `${cc.pActLbl} ↔ ${cc.eActLbl} — ${cc.clashScene}`,
          chips: [cc.clashBadge, `Nós HP ${cc.us.hpDelta}`, `Eles HP ${cc.them.hpDelta}`],
          kind: "clash",
          clash: cc
        });
      });
      if (state.chronicle.length > 280) state.chronicle.length = 280;
    }
    const c = state.activeCombat;
    if (!c) return state;
    const enemy = c.enemy && typeof c.enemy === "object" ? c.enemy : {};
    c.enemy = enemy;
    if (typeof enemy.name !== "string" || !enemy.name.trim()) enemy.name = "Rival desconhecido";
    const enemyPotential = enemy.potential && typeof enemy.potential === "object"
      ? (enemy.potential.code ?? enemy.potential.label ?? enemy.potential.name)
      : enemy.potential;
    const potentialLabel = (typeof enemyPotential === "string" || typeof enemyPotential === "number") && String(enemyPotential).trim()
      ? String(enemyPotential).trim()
      : "?";
    const winnerLabel = typeof c.winner === "string" && c.winner.trim() ? c.winner.toUpperCase() : "INDEFINIDO";
    state.combatHistory = Array.isArray(state.combatHistory) ? state.combatHistory : [];
    state.combatHistory.push(`Dia ${state.day}: vs ${enemy.name || "Rival"} (Pot ${potentialLabel}) → ${winnerLabel} em ${c.turn}t`);

    const curArea = window.MVLife?.Map?.getAreaById?.(state.mapAreas, state.currentAreaId);
    const inShamium = curArea?.specialRule === "no_death" && !c.isFeastFight;
    if (inShamium && (c.winner === "player" || c.winner === "enemy")) {
      state.fighter.hp = Math.max(Math.round(state.fighter.hpMax * 0.25), state.fighter.hp);
      c.enemy.hp = Math.max(Math.round(c.enemy.hpMax * 0.25), c.enemy.hp);
      if (c.winner === "player") {
      if (state.fighter && !c._postCombatBreath) {
        c._postCombatBreath = true;
        const recHp = Math.round((state.fighter.hpMax || 100) * 0.06);
        const recNx = Math.round((state.fighter.nexusMax || 50) * 0.10);
        state.fighter.hp = Math.min(state.fighter.hpMax, (state.fighter.hp || 0) + recHp);
        state.fighter.nexus = Math.min(state.fighter.nexusMax, (state.fighter.nexus || 0) + recNx);
        pushChron(state, `🩹 [Fôlego Pós-Combate] Você recuperou +${recHp} HP e +${recNx} NX após a vitória.`, ["Recuperação"]);
      }
        state.fighter.systemPoints += 1;
        pushChron(state, `😈 [Shamium — Sem Morte!] Você esmagou ${c.enemy.name} e tomou +1 Selo, mas o Diabo não deixou ninguém morrer!`, ["Shamium", "+1 Selo"]);
      } else {
        state.stats.saude = Math.max(15, state.stats.saude - 12);
        pushChron(state, `😈 [Shamium — Salvo pelo Inferno!] Seu HP zerou contra ${c.enemy.name}, mas em Shamium não se morre! Os demônios gargalharam e te jogaram de volta vivo.`, ["Shamium", "Sobreviveu"]);
      }
    } else if (c.winner === "player") {
      c.enemy.alive = false;
      state.fighter.systemPoints += 1;
      pushChron(state, `🏆 [Combate Encerrado] Você derrotou ${c.enemy.name} em ${c.turn} rodadas e reivindicou +1 Selo!`, ["Vitória", "+1 Selo"]);
    } else if (c.winner === "enemy") {
      state.stats.saude = 0;
      state.phase = "ended";
      state.epilogue = window.MVLife?.Meta?.generateLivingEpilogue
        ? window.MVLife.Meta.generateLivingEpilogue(state, "dead", "")
        : { title: "💀 DERROTA FATAL NA ARENA", text: `Você caiu no Dia ${state.day} contra ${c.enemy.name}.` };
      pushChron(state, `💀 Você caiu em combate contra ${c.enemy.name} no Dia ${state.day}. Fim da Run.`, ["HP 0%", "Fim da Run"]);
      state.activeCombat = null;
      saveRun(state);
      return state;
    } else if (c.winner === "alianca") {
      pushChron(state, `🤝 [Trégua] Você e ${c.enemy.name} encerraram o combate como aliados!`, ["Aliança"]);
    }
    if (c.winner === "fuga") pushChron(state, `💨 [Fuga] Você escapou do confronto contra ${c.enemy.name} na Rodada ${c.turn}.`, ["Fuga"]);
    if (typeof c.masterMana === "number") state.masterMana = c.masterMana;
    if (c.winner === "player" && window.MVLife?.PvE?.grantXp) {
      window.MVLife.PvE.grantXp(state, c.rivalRef?.isSystemDestroyer ? 260 : 65, "Combate PvP vencido");
    }
    if (c.winner === "enemy_retreat" && c.rivalRef) {
      const openZ = (state.adventureMap || state.mapAreas || []).filter((z) => !z.collapsed && z.name !== state.currentZone);
      if (openZ.length) c.rivalRef.zone = pick(openZ).name;
      pushChron(state, `🏃 [Recuo Tático] ${c.rivalRef.name} escapou vivo do combate para outro setor!`, ["Rival Recuou"]);
      const resultEntries = getNewChronicleEntries(state, previousChronicleEntry).filter((entry) => entry.kind !== "clash");
      state.activeCombat = null;
      state.phase = "adventure_day";
      queueLobbyResult(state, resultEntries);
      saveRun(state);
      return state;
    }
    if (c.winner === "player" && c.rivalRef && window.MVLife?.Endgame) {
      c.rivalRef.deathCause = `Eliminado por você (${state.name}) em ${state.currentZone} (Dia ${state.day || 1})`;
      window.MVLife.Endgame.registerCorpse(state, c.rivalRef, true);
      window.MVLife.Endgame.recordReputation(state, { bountyAdd: 220000, dragonAdd: c.rivalRef.isSystemDestroyer ? 30 : 10 });
      if (c.rivalRef.isSystemDestroyer) window.MVLife?.Meta?.unlockAchievement?.("sys_destroyer", state.achievementsUnlocked);
    }
    if (c.winner === "player" && c.rivalRef?.isSystemDestroyer) {
      state.defeatedSystemDestroyer = true;
      pushChron(state, "💥 FEITO LENDÁRIO! Você derrubou o Destruidor de Sistemas (Competidor #8)!", ["Destruidor Derrotado"]);
    }
    const resultEntries = getNewChronicleEntries(state, previousChronicleEntry).filter((entry) => entry.kind !== "clash");
    const wasFeast = Boolean(c.isFeastFight);
    state.activeCombat = null;
    if (wasFeast) state.phase = "feast";
    else endNightAndRest(state);
    queueLobbyResult(state, resultEntries);
    saveRun(state);
    return state;
  }

  function endNightAndRest(state) {
    /* NIGHT_NPC_CLASH_HOOK */
    if (window.MVLife?.AITactics?.runStrategicWarTurn) {
      window.MVLife.AITactics.runStrategicWarTurn(state);
      // Em guerras de 14 dias, 1 turno estratégico por noite mantém ritmo dramático até o Feast!
    }
    if (window.MVLife?.Endgame?.tickNpcJewelsAndDespawn) window.MVLife.Endgame.tickNpcJewelsAndDespawn(state);
    if (window.MVLife?.Endgame?.syncLostJewels) window.MVLife.Endgame.syncLostJewels(state);
    const f = state.fighter;
    const posture = NIGHT_POSTURES[ensureNightPosture(state)];
    const postureRecovery = posture.recoveryBonus;
    const fator = state.stats.saude >= 40 ? 1.0 : 0.5;
    const _hpBeforeRest = f.hp; const _nxBeforeRest = f.nexus;
    const _inBaseRest = state.playerBase?.zone === state.currentZone;
    const _travPen = state.movedOnDay === state.day ? 0.65 : 1.0;
    const channelExposureGain = ensureNightPosture(state) === "canalizacao" && !_inBaseRest ? 3 : 0;
    let channelExposureTargets = 0;
    if (channelExposureGain) {
      (state.rivals || []).forEach((r) => {
        if (!r.alive || r.surrendered) return;
        r.exposureOnPlayer = Math.min(100, (Number(r.exposureOnPlayer) || 0) + channelExposureGain);
        channelExposureTargets += 1;
      });
    }
    f.hp = Math.min(f.hpMax, f.hp + Math.round(f.hpMax * (Math.min(0.10, 0.05 + (f.attrs?.corpo || 10) * 0.002) + (_inBaseRest ? 0.04 : 0) + postureRecovery) * fator * _travPen));
    f.nexus = Math.min(f.nexusMax, f.nexus + Math.round(f.nexusMax * (0.13 + (_inBaseRest ? 0.05 : 0) + postureRecovery) * fator * _travPen));
    window.MVLife?.ClassActions?.onPlayerRestOrDawn?.(state, false);
    if (!window.MVLife._SIM_MODE && !state._isSim) {
      window.MVLife?.WarNarrative?.appendNightEchoesAndDawn?.(state, {
        hpRec: Math.max(0, f.hp - _hpBeforeRest),
        nxRec: Math.max(0, f.nexus - _nxBeforeRest),
        inBase: _inBaseRest,
        channelExposureTargets,
        channelExposureGain
      });
    }
    state.masterManaMax = f.nexusMax || 100;
    state.masterMana = state.masterManaMax;
    state.rivals.forEach((r) => {
      if (!r.alive) return;
      r.hp = Math.min(r.hpMax, r.hp + Math.round(r.hpMax * 0.08));
      r.nexus = Math.min(r.nexusMax, r.nexus + Math.round(r.nexusMax * 0.16));
    });

    const worldEvents = window.MVLife?.AI?.simulateNpcWorldTurn?.(state) || [];
    worldEvents.forEach((we) => pushChron(state, we.text, we.chips));

    const MapMod = window.MVLife?.Map;
    if (state.mapAreas?.length && MapMod) {
      const { collapsedArea, fallbackArea } = MapMod.collapseStep(state.mapAreas, state.day, state.totalDays);
      if (collapsedArea && fallbackArea) {
        let extra = "";
        if (state.currentAreaId === collapsedArea.id) {
          state.currentAreaId = fallbackArea.id;
          state.currentZone = fallbackArea.name;
          extra = ` Você estava lá e foi forçado a recuar para ${fallbackArea.name}!`;
        }
        state.rivals.forEach((r) => {
          if (r.areaId === collapsedArea.id) {
            r.areaId = fallbackArea.id;
            r.zone = fallbackArea.name;
          }
        });
        if (state.pveWorld?.miniBoss?.alive && state.pveWorld.miniBoss.zone === collapsedArea.name) {
          state.pveWorld.miniBoss.zone = fallbackArea.name;
          extra += ` ⚠️ ${state.pveWorld.miniBoss.name} migrou para ${fallbackArea.name}!`;
        }
        if (state.pveWorld?.boss?.alive && state.pveWorld.boss.zone === collapsedArea.name) {
          state.pveWorld.boss.zone = fallbackArea.name;
          extra += ` ☠️ ${state.pveWorld.boss.name} avançou para ${fallbackArea.name}!`;
        }
        pushChron(state, `🌪️ [Mapa Colapsando] "${collapsedArea.name}" desapareceu do Lobby!${extra}`, ["Área Perdida"]);
      }
    }

    state.day += 1;
    const hostiles = state.rivals.filter((r) => r.alive && !r.surrendered && (r.affinity || 0) < 3);
    if (state.day > state.totalDays || hostiles.length === 0) {
      state.phase = "feast";
      state.log.push(`🔥 O FEAST COMEÇOU!`);
    } else {
      state.phase = "adventure_day";
      state.warPeriod = "manha";
      if (!window.MVLife._SIM_MODE && !state._isSim) window.MVLife?.WarNarrative?.logPeriodOpening?.(state, "manha");
    }
  }


  function startFeastFight(state, targetIdx = 0) {
    const hostiles = state.rivals.filter((r) => r.alive && !r.surrendered && (r.affinity || 0) < 4);
    const allies = state.rivals.filter((r) => r.alive && (r.affinity || 0) >= 4);
    const target = hostiles[targetIdx] || hostiles[0];
    if (!target) return state;

    state.fighter.infoKnown = Math.max(state.fighter.infoKnown || 20, target.infoKnown || 20);
    const allyBonus = allies.length ? 1 : 0;
    pushChron(state, `🔥 [FEAST] Você entrou na arena final contra ${target.name}${allyBonus ? " com apoio de " + allies[0].name + " (+▲)" : ""}!`, ["Duelo do Feast"]);
    state.activeCombat = {
        masterMana: state.masterMana ?? state.fighter.nexusMax ?? 100,
        masterManaMax: state.masterManaMax ?? state.fighter.nexusMax ?? 100,
      player: state.fighter,
      enemy: target,
      scenario: "1v1",
      turn: 0,
      ended: false,
      winner: null,
      initiator: "player",
      isFeastFight: true,
      pendingEnemyActiveReaction: null,
      pendingPlayerArrow: allyBonus,
      pendingPlayerEffects: allyBonus ? [{
        name: `Apoio de ${allies[0].name || "Aliado"}`,
        effectType: "buff",
        turns: 1,
        source: "Aliado do Feast",
        context: "Bônus de iniciativa na próxima resolução"
      }] : [],
      history: [`🔥 [ARENA DO FEAST] Confronto decisivo contra ${target.name}!${allyBonus ? " (Aliado " + allies[0].name + " concede +▲ de apoio!)" : ""}`]
    };
    state.phase = "combat";
    saveRun(state);
    return state;
  }

  function resolveFeast(state, mode, wishId = "") {
    const allies = state.rivals.filter((r) => r.alive && (r.affinity || 0) >= 3);
    const topTemp = Object.entries(state.temperament).sort((a, b) => b[1] - a[1])[0] || ["justica", 0];
    let title = "👑 VITÓRIA NO FEAST";
    let text = `Com ${state.fighter.systemPoints} Selos e Temperamento ${topTemp[0].toUpperCase()}, você realizou seu Desejo.`;
    if (mode === "split" && allies.length) {
      title = "🤝 DESEJO DIVIDIDO PELA METADE";
      text = `Você e ${allies[0].name} dividiram o Desejo no Feast (Temperamento: ${topTemp[0].toUpperCase()}).`;
    } else if (mode === "retire") {
      title = "🚪 DESISTÊNCIA ESTRATÉGICA";
      text = `Você desistiu do Desejo no Feast para sobreviver e voltar à Dimensão X.`;
      state.playerSurrenderedWar = true;
      state.warOutcome = "rendicao_tatica";
    }
    if (mode !== "retire") {
      state.wonWar = true;
      state.warOutcome = mode === "split" ? "desejo dividido" : "campeao";
    }
    if (window.MVLife?.Epilogue?.canEnterEpilogue?.(state)) {
      window.MVLife.Epilogue.startEpilogue(state);
    } else {
      state.phase = "ended";
    }
    state.epilogue = window.MVLife?.Meta?.generateLivingEpilogue
      ? window.MVLife.Meta.generateLivingEpilogue(state, mode, wishId)
      : (window.MVLife?.AI?.buildFullEpilogue ? window.MVLife.AI.buildFullEpilogue(state, mode) : { title, text, topTemp: topTemp[0] });
    saveRun(state);
    return state;
  }

  function buildRunReport(state) {
    const rivalsTxt = (state.rivals || []).map((r) =>
      `• ${r.name} (${r.isCanon ? "Canônico" : r.originLocation || "Procedural"} | ${r.origin.name}/${r.cls.name} | Pot ${r.potential.code} | Info ${r.infoKnown}% | Afin ${r.affinity} | ${r.alive ? "Vivo" : "Derrotado"})`
    );
    return [
      `=== RELATÓRIO COMPLETO DA RUN — MULTIVERSUS LIFE ===`,
      `Ser: ${state.name} | Origem: ${state.originId} | Classe: ${state.classId} | Potencial: ${state.potential} | Local: ${state.locationId}`,
      `Ciclos: ${state.cycle - 1}/${state.totalCycles} (Idade ${state.age}a) | Aventura: Dia ${Math.min(state.day, state.totalDays)}/${state.totalDays}`,
      `Stats Finais: Arc ${state.stats.arcanismo} | Atl ${state.stats.atletismo} | Exp ${state.stats.experiencia} | Von ${state.stats.vontade} | Ami ${state.stats.amizade} | Saúde ${state.stats.saude}% | Uni ${state.stats.unidades}`,
      state.fighter ? `Atributos Combate: Corpo ${state.fighter.attrs.corpo} | Coord ${state.fighter.attrs.coordenacao} | Sent ${state.fighter.attrs.sentidos} | Mente ${state.fighter.attrs.mente} | Charme ${state.fighter.attrs.charme} | Cmd ${state.fighter.attrs.comando} | Poder ${state.fighter.attrs.poder} (HP ${state.fighter.hpMax} / NX ${state.fighter.nexusMax})` : "Atributos Combate: (Pré-Aventura)",
      `Temperamento: ${Object.entries(state.temperament).map(([k, v]) => `${k}:${v}`).join(", ")}`,
      `Selos de Comando: ${state.fighter?.systemPoints ?? state.systemPoints} | Resultado: ${state.epilogue?.title || state.phase}`,
      state.mapAreas?.length ? `\n[MAPA DA AVENTURA (9 ÁREAS) — Spawn: ${state.spawnAreaName || state.currentZone} | Atual: ${state.currentZone}]\n` + state.mapAreas.map((a, i) => `${i + 1}. ${a.name} (${a.universe}) [${a.collapsed ? "COLAPSADA" : "ABERTA"}]`).join(" | ") : "",
      `\n[RIVAIS SORTEADOS (6 SERES)]`,
      ...(rivalsTxt.length ? rivalsTxt : ["(Ainda na fase de Ciclos)"]),
      `\n[HISTÓRICO DE COMBATES (${state.combatHistory?.length || 0})]`,
      ...(state.combatHistory?.length ? state.combatHistory.map((x) => "• " + x) : ["• Nenhum combate registrado."]),
      `\n[INFORMAÇÕES ADQUIRIDAS (${state.infoHistory?.length || 0})]`,
      ...(state.infoHistory?.length ? state.infoHistory.map((x) => "• " + x) : ["• Nenhuma investigação registrada."])
    ].join("\n");
  }

  // Simulador automático de Run Completa (sem sobrescrever o save do jogador)
  function simulateFullRun({ rules, eventsData, namesData, liveSync, areasData }) {
    const prevSim = window.MVLife._SIM_MODE;
    window.MVLife._SIM_MODE = true; // fullRun
    try {
    const ori = pick(rules.origins);
    const cls = pick(rules.classes);
    const pot = pick(["C", "B", "A", "A", "S", "SS"]);
    const validLocs = rules.locations.filter((l) => !l.restricted || ori.restrictedUnlock?.includes(l.id));
    const loc = pick(validLocs);
    const tmpUsed = [];
    const autoName = generateUniqueRegionalName(loc.id, tmpUsed, namesData);

    const prevSave = localStorage.getItem(SAVE_KEY);
    let st = createNewRun({ name: autoName, avatarUrl: "", originId: ori.id, classId: cls.id, potential: pot, locationId: loc.id, rules, eventsData, namesData, liveSync });

    const focuses = ["equilibrado", "treino_magico", "treino_fisico", "experiencia", "social", "trabalho", "procurar_mestre", "procurar_itens", "descansar"];
    let guard = 0;
    while (st.phase === "cycles" && guard++ < 80) {
      if (st.pendingEvent) st = resolveCycleEvent(st, Math.floor(Math.random() * st.pendingEvent.choices.length), rules);
      else st = stepCycle(st, pick(focuses), rules, eventsData, namesData, liveSync);
    }

    if (st.phase === "lobby_transition") st = enterAdventure(st, rules, eventsData, namesData, liveSync, null, areasData);

    let dayGuard = 0;
    while (["adventure_day", "adventure_night", "combat"].includes(st.phase) && dayGuard++ < 60) {
      if (st.phase === "adventure_day") {
        if (st.pendingEvent) st = resolveDayEvent(st, Math.floor(Math.random() * st.pendingEvent.choices.length));
        else st = doDayAction(st, pick(["investigar", "conversar", "explorar", "preparar"]), eventsData);
      } else if (st.phase === "adventure_night") {
        st = doNightAction(st, Math.random() < 0.55 ? "cacar" : "ocultar", 0);
      } else if (st.phase === "combat" && st.activeCombat) {
        let tGuard = 0;
        while (!st.activeCombat.ended && tGuard++ < 25) {
          const ch = window.MVLife.Combat.pickAiAction(st.activeCombat.player, st.activeCombat.enemy);
          window.MVLife.Combat.resolveTurn(st.activeCombat, { action: ch.action, activeSkill: ch.activeSkill });
        }
        st = finishCombatInRun(st);
      }
    }

    if (st.phase === "feast") {
      const hostiles = st.rivals.filter((r) => r.alive && (r.affinity || 0) < 3);
      if (hostiles.length) {
        const boss = hostiles.sort((a, b) => b.hpMax - a.hpMax)[0];
        const fc = { player: st.fighter, enemy: boss, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: "player", history: [] };
        let fg = 0;
        while (!fc.ended && fg++ < 25) {
          const ch = window.MVLife.Combat.pickAiAction(fc.player, fc.enemy);
          window.MVLife.Combat.resolveTurn(fc, { action: ch.action, activeSkill: ch.activeSkill });
        }
        const bossPotential = boss.potential && typeof boss.potential === "object"
          ? (boss.potential.code ?? boss.potential.label ?? boss.potential.name)
          : boss.potential;
        const bossPotentialLabel = (typeof bossPotential === "string" || typeof bossPotential === "number") && String(bossPotential).trim()
          ? String(bossPotential).trim()
          : "?";
        const feastWinnerLabel = typeof fc.winner === "string" && fc.winner.trim() ? fc.winner.toUpperCase() : "INDEFINIDO";
        st.combatHistory.push(`FEAST FINAL: vs ${boss.name || "Rival desconhecido"} (Pot ${bossPotentialLabel}) → ${feastWinnerLabel} em ${fc.turn}t`);
        if (fc.winner === "enemy") {
          st.phase = "ended";
          st.dead = true;
          st.warOutcome = "derrota_fatal_feast";
          st.epilogue = { title: "💀 DERROTA NO FEAST", text: `${boss.name} reivindicou os Selos de Comando finais e realizou o próprio Desejo.` };
        } else {
          const hasAlly = st.rivals.some((r) => r.alive && (r.affinity || 0) >= 3);
          st = resolveFeast(st, hasAlly ? "split" : "claim");
        }
      } else {
        const hasAlly = st.rivals.some((r) => r.alive && (r.affinity || 0) >= 3);
        st = resolveFeast(st, hasAlly ? "split" : "claim");
      }
    }

    // Restaura o save real do jogador
    if (prevSave) localStorage.setItem(SAVE_KEY, prevSave);
    else localStorage.removeItem(SAVE_KEY);

    return buildRunReport(st);
    } finally { window.MVLife._SIM_MODE = prevSim; }
  }


  function simulateWar({ rules, eventsData, namesData, liveSync, areasData }) {
    const prevSim = window.MVLife._SIM_MODE;
    window.MVLife._SIM_MODE = true; // warSim
    try {
    const MapMod = window.MVLife?.Map;
    const totalDays = rnd(7, 14);
    const used = [];
    const canonPool = (liveSync?.atlas?.npcs || []).slice();
    const mapAreas = areasData && MapMod ? MapMod.drawNineAreas(areasData) : [];
    const zones = mapAreas.length ? mapAreas.map((a) => a.name) : ["Setor Central", "Ruínas do Norte", "Distrito Industrial"];
    const fighters = [];

    for (let i = 0; i < 7; i++) {
      const loc = pick(rules.locations);
      let name = "", isCanon = false;
      if (i < 3 && canonPool.length) {
        const idx = Math.floor(Math.random() * canonPool.length);
        name = canonPool.splice(idx, 1)[0].name;
        isCanon = true;
      } else {
        name = generateUniqueRegionalName(loc.id, used, namesData);
      }
      const pot = pick(["C", "B", "A", "A", "S", "SS"]);
      const cls = pick(rules.classes).id;
      const ori = pick(rules.origins).id;
      const f = window.MVLife.Stats.makePresetByPotential(name, pot, cls, ori, rules);
      const spArea = mapAreas.length ? pick(mapAreas) : null;
      f.alive = true; f.isCanon = isCanon; f.kills = 0; f.knownHideouts = new Set();
      f.areaId = spArea ? spArea.id : ""; f.zone = spArea ? spArea.name : pick(zones);
      window.MVLife?.AI?.assignArchetype?.(f);
      fighters.push(f);
    }

    const log = [`=== SIMULAÇÃO DE GUERRA (7 SERES • ${totalDays} DIAS ATÉ O FEAST) ===`];
    if (mapAreas.length) {
      log.push("\n[MAPA SORTEADO — LINHA DE 9 ÁREAS]");
      log.push(mapAreas.map((a, i) => `[${i + 1}] ${a.name} (${a.universe})`).join(" — "));
    }
    log.push("\n[PARTICIPANTES & SPAWN]");
    fighters.forEach((f, i) => log.push(`${i + 1}. ${f.name} (${f.origin.name}/${f.cls.name} | Pot ${f.potential.code} | Spawn: ${f.zone})`));
    log.push("\n[CRÔNICA DA GUERRA]");

    for (let day = 1; day <= totalDays; day++) {
      const alive = fighters.filter((f) => f.alive);
      if (alive.length <= 1) break;

      // Dia: NPCs se movem na linha de 9 áreas ou descobrem esconderijos adjacentes
      alive.forEach((f) => {
        if (mapAreas.length && MapMod && Math.random() < 0.50) {
          const adj = MapMod.getAdjacentAreas(mapAreas, f.areaId);
          if (adj.all.length) { const d = pick(adj.all); f.areaId = d.id; f.zone = d.name; }
        }
        const adjOthers = alive.filter((o) => o !== f && (!mapAreas.length || !MapMod || MapMod.areAdjacent(mapAreas, f.areaId, o.areaId)));
        if (adjOthers.length && Math.random() < 0.60) f.knownHideouts.add(pick(adjOthers).name);
      });

      // Noite: confrontos APENAS entre participantes ADJACENTES na linha!
      const pairs = (day <= 4 || alive.length <= 4) ? 1 : Math.min(2, Math.floor(alive.length / 2));
      const busy = new Set();
      for (let k = 0; k < pairs; k++) {
        const pool = fighters.filter((f) => f.alive && !busy.has(f.name));
        if (pool.length < 2) break;
        const att = pick(pool);
        const adjPool = pool.filter((o) => o !== att && (!mapAreas.length || !MapMod || MapMod.areAdjacent(mapAreas, att.areaId, o.areaId)));
        const target = adjPool.find((o) => att.knownHideouts.has(o.name)) || adjPool[0];
        if (!target) break;
        busy.add(att.name); busy.add(target.name);

        const st = { player: att, enemy: target, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: "player", history: [] };
        let g = 0;
        while (!st.ended && g++ < 15) {
          // Foco de todas as IAs: sobreviver para vencer no Feast!
          const cautiousDay = day < totalDays - 1;
          const fleeLim = alive.length <= 3 ? 0.55 : 0.44;
          if (cautiousDay && g >= 2 && (att.hp < att.hpMax * fleeLim || target.hp < target.hpMax * fleeLim) && Math.random() < 0.56) {
            st.ended = true; st.winner = "fuga"; break;
          }
          const cA = window.MVLife.Combat.pickAiAction(att, target);
          const cB = window.MVLife.Combat.pickAiAction(target, att);
          window.MVLife.Combat.resolveTurn(st, cA, cB);
        }
        if (st.winner === "player") {
          target.alive = false; att.kills += 1; att.systemPoints += 1;
          log.push(`• Noite ${day}: ${att.name} (${att.cls.name}/${att.potential.code}) eliminou ${target.name} (${target.cls.name}/${target.potential.code}) em ${st.turn}t.`);
        } else if (st.winner === "enemy") {
          att.alive = false; target.kills += 1; target.systemPoints += 1;
          log.push(`• Noite ${day}: ${target.name} (${target.cls.name}/${target.potential.code}) repeliu e eliminou ${att.name} (${att.potential.code}) em ${st.turn}t.`);
        } else {
          log.push(`• Noite ${day}: ${att.name} vs ${target.name} terminou em recuo/empate (${st.turn}t).`);
        }
      }

      // Colapso proporcional de 1 área no fim da noite
      if (mapAreas.length && MapMod) {
        const { collapsedArea, fallbackArea } = MapMod.collapseStep(mapAreas, day, totalDays);
        if (collapsedArea && fallbackArea) {
          fighters.forEach((f) => { if (f.areaId === collapsedArea.id) { f.areaId = fallbackArea.id; f.zone = fallbackArea.name; } });
          log.push(`🌪️ Fim do Dia ${day}: "${collapsedArea.name}" colapsou! Sobreviventes recuaram para ${fallbackArea.name}.`);
        }
      }
      // Descanso dos sobreviventes
      fighters.filter((f) => f.alive).forEach((f) => {
        f.hp = Math.min(f.hpMax, f.hp + Math.round(f.hpMax * 0.25));
        f.nexus = Math.min(f.nexusMax, f.nexus + Math.round(f.nexusMax * 0.35));
      });
    }

    // Feast final entre sobreviventes
    let survivors = fighters.filter((f) => f.alive);
    while (survivors.length > 1) {
      const a = survivors[0], b = survivors[1];
      const st = { player: a, enemy: b, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: "player", history: [] };
      let g = 0;
      while (!st.ended && g++ < 25) {
        const cA = window.MVLife.Combat.pickAiAction(a, b);
        const cB = window.MVLife.Combat.pickAiAction(b, a);
        window.MVLife.Combat.resolveTurn(st, { action: cA.action, activeSkill: cA.activeSkill }, cB);
      }
      if (st.winner === "enemy") { a.alive = false; b.kills += 1; log.push(`🔥 FEAST: ${b.name} venceu ${a.name} em ${st.turn}t!`); }
      else { b.alive = false; a.kills += 1; log.push(`🔥 FEAST: ${a.name} venceu ${b.name} em ${st.turn}t!`); }
      survivors = fighters.filter((f) => f.alive);
    }

    const champ = survivors[0];
    log.push(`\n👑 CAMPEÃO DA GUERRA: ${champ ? `${champ.name} (${champ.origin.name}/${champ.cls.name} | Pot ${champ.potential.code} | Abates: ${champ.kills} | Selos: ${champ.systemPoints})` : "Nenhum sobrevivente"}`);
    return log.join("\n");
    } finally { window.MVLife._SIM_MODE = prevSim; }
  }


  function simulateEventBatch({ rules, eventsData, namesData, liveSync, areasData, expansionData }, count = 50) {
    const prevSim = window.MVLife._SIM_MODE;
    window.MVLife._SIM_MODE = true; // evBatch
    try {
    const locStats = {};
    const clsCount = {};
    const oriCount = {};
    const endCount = {};
    const rankCount = {};
    const evTypes = { geral: 0, regional: 0, anime: 0, origem: 0 };
    let totalCycles = 0, totalPassives = 0, totalActives = 0, totalItems = 0, totalTechs = 0;

    for (let i = 0; i < count; i++) {
      const ori = pick(rules.origins);
      const validLocs = rules.locations.filter((l) => !l.restricted || ori.restrictedUnlock?.includes(l.id));
      const loc = pick(validLocs);
      const pot = pick(["C", "C", "B", "B", "A", "A", "S", "SS", "MV"]);
      let st = createNewRun({
        name: "Sim#" + (i + 1), avatarUrl: "", originId: ori.id, classId: null,
        potential: pot, locationId: loc.id, rules, eventsData, namesData, liveSync, expansionData
      });

      const focuses = ["arcanismo", "atletismo", "experiencia", "social", "tecnica", "procurar", "descansar"];
      let guard = 0;
      while (st.phase === "cycles" && guard++ < 45) {
        const foc = st.stats.saude < 35 ? "descansar" : pick(focuses);
        st = stepCycle(st, foc, rules, eventsData, namesData, liveSync, expansionData);
        if (st.pendingEvent) {
          const id = st.pendingEvent.id || "";
          if (st.pendingEvent.universe) evTypes.anime += 1;
          else if (id.startsWith("reg_ev") || (eventsData.locationEvents?.[st.locationId] || []).some((x) => x.id === id)) evTypes.regional += 1;
          else if ((eventsData.originEvents?.[st.originId] || []).some((x) => x.id === id)) evTypes.origem += 1;
          else evTypes.geral += 1;

          const chIdx = Math.floor(Math.random() * (st.pendingEvent.choices?.length || 1));
          st = resolveCycleEvent(st, chIdx, rules, expansionData);
        }
      }

      totalCycles += Math.max(1, st.cycle - 1);
      totalPassives += (st.acquiredPassives || []).length;
      totalActives += (st.acquiredActives || []).length;
      totalItems += (st.acquiredItems || []).length;
      totalTechs += (st.techniques || []).length;
      [...(st.acquiredPassives || []), ...(st.acquiredActives || [])].forEach((sk) => {
        const rk = sk.rank || "B";
        rankCount[rk] = (rankCount[rk] || 0) + 1;
      });

      const chosenCls = determineClassFromStats(st.stats, rules).name;
      clsCount[chosenCls] = (clsCount[chosenCls] || 0) + 1;
      oriCount[ori.name] = (oriCount[ori.name] || 0) + 1;

      if (!locStats[loc.name]) locStats[loc.name] = { n: 0, arc: 0, atl: 0, exp: 0, von: 0, ami: 0, sau: 0, uni: 0 };
      const ls = locStats[loc.name];
      ls.n += 1;
      ls.arc += st.stats.arcanismo; ls.atl += st.stats.atletismo; ls.exp += st.stats.experiencia;
      ls.von += st.stats.vontade; ls.ami += st.stats.amizade; ls.sau += st.stats.saude; ls.uni += st.stats.unidades;

      // Simula desfecho rápido para medir distribuição de finais
      const mode = pick(["claim", "claim", "split", "retire", "dead"]);
      const ep = window.MVLife?.Meta?.generateLivingEpilogue ? window.MVLife.Meta.generateLivingEpilogue(st, mode, pick(window.MVLife.Meta.WISHES).id) : { endingType: mode };
      endCount[ep.endingType] = (endCount[ep.endingType] || 0) + 1;
    }

    const lines = [
      `=== SIMULADOR DE EVENTOS & VIDAS (${count} VIDAS ALEATÓRIAS) ===`,
      `Ciclos médios/vida: ${(totalCycles / count).toFixed(1)} | Kit médio: ${(totalPassives/count).toFixed(1)} Passivas • ${(totalActives/count).toFixed(1)} Ativas • ${(totalItems/count).toFixed(1)} Itens • ${(totalTechs/count).toFixed(1)} Técnicas`,
      `Eventos disparados: Gerais ${evTypes.geral} | Regionais ${evTypes.regional} | Big 4 Animes ${evTypes.anime} | Origem ${evTypes.origem}`,
      `\n[1. STATS MÉDIOS POR CONTINENTE DE NASCIMENTO]`
    ];
    Object.entries(locStats).forEach(([name, d]) => {
      lines.push(`• ${name.padEnd(28)} (${String(d.n).padStart(2)}x) | Arc:${Math.round(d.arc/d.n)} Atl:${Math.round(d.atl/d.n)} Exp:${Math.round(d.exp/d.n)} Von:${Math.round(d.von/d.n)} Ami:${Math.round(d.ami/d.n)} Saú:${Math.round(d.sau/d.n)}% Uni:${Math.round(d.uni/d.n)}`);
    });
    lines.push(`\n[2. CLASSES GERADAS AUTOMATICAMENTE PELOS STATUS]`);
    lines.push(Object.entries(clsCount).sort((a,b) => b[1]-a[1]).map(([k,v]) => `${k}: ${v} (${Math.round(v/count*100)}%)`).join(" | "));
    lines.push(`\n[3. RANKS SORTEADOS NAS HABILIDADES ADQUIRIDAS]`);
    lines.push(Object.entries(rankCount).map(([k,v]) => `${k}:${v}`).join(" | ") || "—");
    lines.push(`\n[4. DISTRIBUIÇÃO DE FINAIS NO EPÍLOGO]`);
    lines.push(Object.entries(endCount).map(([k,v]) => `${k}: ${v} (${Math.round(v/count*100)}%)`).join(" | "));
    return lines.join("\n");
    } finally { window.MVLife._SIM_MODE = prevSim; }
  }


  function startDay1FromTutorial(state) {
    window.MVLife?.WarNarrative?.logPeriodOpening?.(state, "manha");
    state.warTutorialDone = true;
    state.warPeriod = "manha";
    pushChron(state, "🌅 Dia 1 — Manhã: As portas do Lobby se abrem. A guerra começou!", ["Manhã • Dia 1"]);
    saveRun(state);
    return state;
  }

  function buildPlayerBase(state) {
    const previousChronicleEntry = state.chronicle?.[0] || null;
    state.playerBase = { zone: state.currentZone, level: (state.playerBase?.zone === state.currentZone ? (state.playerBase.level || 1) + 1 : 1) };
    const f = state.fighter;
    if (f) {
      f.hp = Math.min(f.hpMax, f.hp + Math.round(f.hpMax * 0.08));
      f.nexus = Math.min(f.nexusMax, f.nexus + Math.round(f.nexusMax * 0.10));
    }
    pushChron(state, `🏕️ Você construiu/fortificou sua Base em ${state.currentZone} (Nível ${state.playerBase.level}). Defesa e recuperação reforçadas neste setor!`, [`Base Nv.${state.playerBase.level}`]);
    if (window.MVLife?.Intel?.runNpcIntelTurn) window.MVLife.Intel.runNpcIntelTurn(state);
    if (window.MVLife?.PvE?.tickNpcPveActivity) window.MVLife.PvE.tickNpcPveActivity(state);
    if (window.MVLife?.AITactics?.runStrategicWarTurn) window.MVLife.AITactics.runStrategicWarTurn(state); else simulateNpcWarClashes(state);
    if (window.MVLife?.Endgame?.tickNpcJewelsAndDespawn) window.MVLife.Endgame.tickNpcJewelsAndDespawn(state);
    state.pendingEvent = window.MVLife?.WarV2?.buildAfternoonEvent ? window.MVLife.WarV2.buildAfternoonEvent(state) : null;
    if (!state.pendingEvent) {
      advanceWarPeriod(state);
      queueLobbyResult(state, getNewChronicleEntries(state, previousChronicleEntry));
      return state;
    }
    saveRun(state);
    return state;
  }

  function travelToAdjacentZone(state, targetZoneName, rules) {
    if (state.phase !== "adventure_day" || (state.warPeriod === "dia0" && !state.warTutorialDone)) return state;
    if (state.movedOnDay === state.day) return state;
    const previousChronicleEntry = state.chronicle?.[0] || null;
    state.movedOnDay = state.day;
    const zMatch = (state.mapAreas || state.adventureMap || []).find((a) => a.name === targetZoneName);
    if (zMatch) state.currentAreaId = zMatch.id;
    const prevZone = state.currentZone;
    state.currentZone = targetZoneName;
    state.traveledToday = true;
    pushChron(state, `🚶 Viagem de 1 Dia: você partiu de ${prevZone} rumo a ${targetZoneName} (recuperação da madrugada reduzida).`, [`Destino: ${targetZoneName}`, "Regen Madrugada ▼"]);

    // Checa se algum rival estava na rota contrária -> 2 rodadas obrigatórias sem recuo!
    const crossing = (state.rivals || []).find((r) => r.alive && r.zone === targetZoneName && Math.random() < 0.35);
    if (crossing) {
      crossing.metPlayer = true;
      pushChron(state, `⚔️ [Encontro de Viagem] No caminho para ${targetZoneName}, você cruzou de frente com ${window.MVLife.WarV2.getCompetitorLabel(crossing)}! 2 rodadas obrigatórias sem recuo!`, ["Emboscada de Rota"]);
      state.pendingEvent = {
        id: "war_travel_clash_" + state.day,
        npcName: "Encontro na Estrada",
        renderedText: `⚔️ [Viagem] Você e ${window.MVLife.WarV2.getCompetitorLabel(crossing)} se cruzaram em direções opostas entre ${prevZone} e ${targetZoneName}! Não há como recuar nas 2 primeiras rodadas.`,
        choices: [
          { label: "Seguir firme e enfrentar na rota", effects: { vontade: 4 }, log: `Você encarou o choque de rota contra ${window.MVLife.WarV2.getCompetitorLabel(crossing)}.` },
          { label: "Defender a passagem e avançar para " + targetZoneName, effects: { experiencia: 4, saude: -6 }, log: `Você segurou o impacto e chegou em ${targetZoneName}.` }
        ]
      };
    } else if (window.MVLife?.PvE && Math.random() < 0.30) {
      window.MVLife.PvE.startPveEncounter(state, "passage", { withTeam: false });
      saveRun(state);
      return state;
    } else {
      state.pendingEvent = window.MVLife?.WarV2?.buildAfternoonEvent ? window.MVLife.WarV2.buildAfternoonEvent(state) : null;
    }
    state.warPeriod = "noite";
    state.phase = "adventure_night";
    queueLobbyResult(state, getNewChronicleEntries(state, previousChronicleEntry));
    saveRun(state);
    return state;
  }

  function dominateFeastZone(state) {
    const previousChronicleEntry = state.chronicle?.[0] || null;
    if ((state.feastZones || []).includes(state.currentZone)) {
      state.feastDominated = true;
      pushChron(state, `👑 Você dominou o setor final (${state.currentZone})! Ganhou +2 passos de vantagem para defender o Feast!`, ["+2 Vantagem Feast"]);
    } else {
      pushChron(state, `Você mapeou pontos estratégicos em ${state.currentZone}.`, ["Tática"]);
    }
    state.warPeriod = "tarde";
    state.pendingEvent = window.MVLife?.WarV2?.buildAfternoonEvent ? window.MVLife.WarV2.buildAfternoonEvent(state) : null;
    queueLobbyResult(state, getNewChronicleEntries(state, previousChronicleEntry));
    saveRun(state);
    return state;
  }


  function exploreZoneFinite(state) {
    // _REALITY_EXPLORE_SAFE: garante sincronia entre currentAreaId/currentZone e zoneExplorations
    if (state && Array.isArray(state.mapAreas) && state.mapAreas.length) {
      const matchedArea = state.mapAreas.find((a) => a && (a.id === state.currentAreaId || a.name === state.currentZone));
      if (matchedArea) {
        state.currentAreaId = matchedArea.id;
        state.currentZone = matchedArea.name;
      }
      state.zoneExplorations = state.zoneExplorations || {};
      if (state.zoneExplorations[state.currentZone] == null) {
        state.zoneExplorations[state.currentZone] = 2;
      }
      if (state.zoneExplorations[state.currentZone] <= 0) {
        window.MVLife?.Epilogue?.showToast?.("🧭 Você já explorou todas as cenas desta área (" + state.currentZone + ").", false);
        return state;
      }
    }
    const res = window.MVLife?.Bonds?.executeUniverseExploration ? window.MVLife.Bonds.executeUniverseExploration(state) : { ok: false, msg: "Indisponível" };
    if (!res.ok) {
      pushChron(state, "⚠ " + res.msg, ["Setor Esgotado"]);
      saveRun(state);
      return state;
    }
    const sc = res.scene || { title: "Achado no Setor", log: "Você vasculhou os arredores." };
    const uni = res.uni || "Lobby";
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    const rv = alive.length ? pick(alive) : null;

    state.pendingEvent = {
      id: "ev_explore_" + Date.now(),
      npcName: `🧭 Exploração • ${uni} — ${sc.title}`,
      rivalRef: rv?.name || "Desconhecido",
      renderedText: `[${state.currentZone} • Restantes: ${res.remAfter}] ${sc.log}${res.extraNote || ""} Como você decide aproveitar essa descoberta?`,
      choices: [
        {
          label: "⚡ Aprofundar a busca (Alto ganho: +10% NX, +18 Uni e pista de rival | Risco -8% HP)",
          effects: { unidades: 18, experiencia: 6, saude: -8 },
          healNxPct: 10,
          infoGain: 14,
          log: `[${sc.title}] Você arriscou ir mais fundo em ${state.currentZone} e extraiu recursos raros (+18 Uni, +14% NX, +14% Info)!`
        },
        {
          label: "🛡️ Aproveitar com cautela (+8% HP, +8% NX e coleta segura)",
          healHpPct: 8,
          healNxPct: 8,
          effects: { vontade: 5 },
          log: `[${sc.title}] Você coletou os benefícios do local sem se expor (+16% HP, +12% NX).`
        },
        {
          label: "👁️ Montar vigia silenciosa (+12% Info sobre rival e reduz sua Exposição)",
          infoGain: 12,
          effects: { experiencia: 8 },
          log: `[${sc.title}] Você usou o terreno de ${state.currentZone} para observar movimentações sem deixar rastros (+12% Info).`
        }
      ]
    };
    saveRun(state);
    return state;
  }

  function proposeWarAlliance(state, rivalId) {
    const rv = (state.rivals || []).find((r) => r.id === rivalId && r.alive);
    if (!rv) return state;
    const p = window.MVLife?.Bonds?.getPersonality ? window.MVLife.Bonds.getPersonality(rv.personalityId) : { name: "Estrategista", icon: "🎭", barks: { ally: ["Aceito o pacto."] } };
    const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;

    if (rv.isSystemDestroyer || rv.betrayed || rv.distrustsPlayer || rv.relationType === "inimigo" || (state.betrayalCount || 0) >= 2) {
      pushChron(state, `❌ ${lbl} recusou qualquer pacto com desprezo!`, ["Aliança Recusada"]);
      saveRun(state);
      return state;
    }
    const baseChance = rv.relationType === "amante" ? 0.95 : (rv.relationType === "camarada" ? 0.85 : (rv.relationType === "rival" ? 0.55 : 0.45 + (rv.affinity || 0) * 0.1));
    if (Math.random() <= baseChance) {
      rv.allied = true;
      rv.affinity = Math.min(10, (rv.affinity || 0) + 2);
      const line = p.barks.ally?.[0] || "Temos um trato.";
      pushChron(state, `🤝 [Pacto Selado com ${lbl}] ${p.icon} "${line}" — Vocês não se atacarão à noite até o fim ou traição!`, ["Aliança Ativa"]);
    } else {
      pushChron(state, `⚠ ${lbl} (${p.name}) recusou o pacto por enquanto. Aumente afinidade ou investigue mais.`, ["Recusado"]);
    }
    state.warPeriod = "tarde";
    saveRun(state);
    return state;
  }

  function betrayWarAlliance(state, rivalId) {
    const rv = (state.rivals || []).find((r) => r.id === rivalId && r.alive);
    if (!rv) return state;
    rv.allied = false;
    rv.betrayed = true;
    state.betrayalCount = (state.betrayalCount || 0) + 1;
    let affectedCount = 0;
    (state.rivals || []).forEach((other) => {
      if (!other || other.id === rivalId || other.alive === false) return;
      const persObj = window.MVLife?.Bonds?.getPersonality ? window.MVLife.Bonds.getPersonality(other.personalityId) : null;
      const pTag = String(other.personalityId || persObj?.name || "").toLowerCase();
      const isStrict = /honr|protet|leal|paranoi|cautel|just/.test(pTag);
      const penalty = isStrict ? 4 : 2;
      other.affinity = Math.max(-10, Number(other.affinity || 0) - penalty);
      if (isStrict) other.distrustsPlayer = true;
      affectedCount++;
    });
    if (affectedCount > 0) {
      pushChron(state, `👁️ [Reputação de Traidor] A traição ecoou pelo Lobby: ${affectedCount} competidores vivos perderam confiança em você (Honrados/Paranoicos -4).`, ["Política do Lobby", "Desconfiança"]);
    }
    rv.relationType = "inimigo";
    rv.affinity = -5;
    state.temperament.ambicao = (state.temperament.ambicao || 0) + 3;
    const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
    pushChron(state, `🗡️ [TRAIÇÃO!] Você rompeu o pacto com ${lbl} de surpresa! Ganhou vantagem tática, mas criou um Inimigo mortal.`, ["Traição", "Ambição ▲▲▲"]);
    saveRun(state);
    return state;
  }


  function surrenderPlayerCombat(state) {
    const c = state.activeCombat;
    if (!c) return state;
    if (c.rivalRef?.isSystemDestroyer) {
      pushChron(state, "⚠️ O Destruidor de Sistemas não aceita rendição!", ["Sem Rendição"]);
      saveRun(state);
      return state;
    }
    if (window.MVLife?.ClassActions?.cleanupAfterCombat) window.MVLife.ClassActions.cleanupAfterCombat(state);
    state.playerSurrenderedWar = true;
    state.activeCombat = null;
    pushChron(state, `🏳️ [Rendição] Você abaixou sua guarda diante de ${c.rivalRef?.name || "seu rival"} para sobreviver à Guerra do Lobby.`, ["Rendição"]);
    if (window.MVLife?.Epilogue?.canEnterEpilogue?.(state)) {
      window.MVLife.Epilogue.startEpilogue(state);
    } else {
      state.phase = "ended";
    }
    saveRun(state);
    return state;
  }

  function resolveDramaticWish(state, wishAct) {
    const w = state.playerWish?.label || "Liberdade";
    const msgs = {
      fulfill: `✦ [Desejo Realizado] Você pronunciou "${w}" no Trono do Lobby — a Dimensão X estremeceu atendendo ao seu chamado!`,
      shatter: `⚡ [Núcleo Estilhaçado] Você quebrou o prêmio da CPJAUR diante de todos, recusando-se a ser peça do Sistema!`,
      mercy:   `🕊️ [Desejo de Compaixão] Você usou sua vitória para libertar todos os competidores que se renderam!`
    };
    pushChron(state, msgs[wishAct] || msgs.fulfill, ["Clímax do Desejo"]);
    if (window.MVLife?.Epilogue?.canEnterEpilogue?.(state)) {
      window.MVLife.Epilogue.startEpilogue(state);
    } else {
      state.phase = "ended";
    }
    saveRun(state);
    return state;
  }


  function simulateNpcWarClashes(state) {
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    if (alive.length < 2) return;
    // Move alguns rivais para zonas abertas
    const openZ = (state.adventureMap || []).filter((z) => !z.collapsed).map((z) => z.name);
    alive.forEach((r) => {
      if (r.orderLockedDay === state.day) return;
      if (openZ.length && Math.random() < 0.42) r.zone = pick(openZ);
    });
    // Até 1 confronto entre rivais IA por dia (ou morte por Boss/Colapso)
    if (Math.random() < 0.58) {
      const a = pick(alive);
      const others = alive.filter((x) => x.id !== a.id);
      if (!others.length) return;
      const b = others.find((x) => x.zone === a.zone) || pick(others);
      const pA = (a.fighter?.pg || 50) + rnd(-12, 14);
      const pB = (b.fighter?.pg || 50) + rnd(-12, 14);
      const winner = pA >= pB ? a : b;
      const loser = pA >= pB ? b : a;
      const wLbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(winner) : winner.name;
      const lLbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(loser) : loser.name;

      // Checa rendição do perdedor (respeitando surrenderAt!)
      if (!loser.isSystemDestroyer && (loser.surrenderAt || 0) >= 0.15 && Math.random() < 0.40) {
        loser.surrendered = true;
        loser.alive = false;
        loser.deathCause = `Rendeu-se para ${wLbl} em ${loser.zone} (Dia ${state.day || 1})`;
        pushChron(state, `🏳️ [Boletim da Guerra] ${lLbl} rendeu-se diante de ${wLbl} em ${loser.zone} e deixou a disputa.`, ["Rendição IA"]);
      } else {
        loser.alive = false;
        if (loser.fighter) loser.fighter.hp = 0;
        winner.kills = (winner.kills || 0) + 1;
        loser.deathCause = `Eliminado por ${wLbl} em ${loser.zone} (Dia ${state.day || 1})`;
        if (window.MVLife?.Endgame?.registerCorpse) window.MVLife.Endgame.registerCorpse(state, loser, false);
        pushChron(state, `💀 [Baixa na Arena] ${lLbl} foi eliminado por ${wLbl} em ${loser.zone}!`, ["Baixa na Guerra"]);
      }
    }
  }

  
  function _advanceToLobbyAlias(state, rules, eventsData, namesData, liveSync, areasData, expansionData) {
    if (rules) window.MVLife._RULES = rules;
    if (expansionData) window.MVLife._EXPANSION = expansionData;
  }

  function _isEmergLabel(label) {
    return /bot[aã]o de emerg[eê]ncia/i.test(String(label || ""));
  }
  function _isEmergItem(it) {
    if (!it) return false;
    const ids = ["it_cpjaur_botao_emergencia", "btn_emergencia_cpjaur"];
    return ids.includes(it.id) || /bot[aã]o de emerg[eê]ncia.*cpjaur/i.test(String(it.name || ""));
  }
  function hasEmergencyButton(state) {
    if (!state) return false;
    const bag = Array.isArray(state.acquiredItems) ? state.acquiredItems : [];
    const fBag = Array.isArray(state.fighter?.items) ? state.fighter.items : [];
    return bag.some(_isEmergItem) || fBag.some(_isEmergItem);
  }
  function consumeEmergencyButton(state, reason) {
    const labelReason = reason || "Extração CPJAUR";
    if (!state || !hasEmergencyButton(state)) return false;
    if (Array.isArray(state.acquiredItems)) {
      const idx = state.acquiredItems.findIndex(_isEmergItem);
      if (idx >= 0) state.acquiredItems.splice(idx, 1);
    }
    if (Array.isArray(state.fighter?.items)) {
      const fIdx = state.fighter.items.findIndex(_isEmergItem);
      if (fIdx >= 0) state.fighter.items.splice(fIdx, 1);
    }
    state.playerExposure = Math.max(0, Number(state.playerExposure || 0) - 25);
    pushChron(state, "🚨 [Botão de Emergência Consumido] Extração ativada (" + labelReason + ")! O dispositivo foi gasto e sua Exposição caiu em -25%.", ["Extração CPJAUR"]);
    return true;
  }
  function filterEmergencyChoices(state, ev) {
    if (!ev || !Array.isArray(ev.choices)) return ev;
    const hasBtn = hasEmergencyButton(state);
    ev.choices = ev.choices.filter((ch) => {
      if (!ch) return false;
      const gated = Boolean(ch.requiresEmergencyButton || ch.consumeEmergencyButton || _isEmergLabel(ch.label));
      return !gated || hasBtn;
    });
    return ev;
  }

  const _origResolveCycleEvent = typeof resolveCycleEvent === "function" ? resolveCycleEvent : null;
  function resolveCycleEventWrapped(state, choiceIdx, rules, expansionData) {
    const prevPendingId = state?.pendingEvent?.id || null;
    const prevCycle = Number(state?.cycle || 1);
    const picked = state && state.pendingEvent && Array.isArray(state.pendingEvent.choices)
      ? state.pendingEvent.choices[choiceIdx]
      : null;
    const shouldConsume = Boolean(
      picked && (picked.requiresEmergencyButton || picked.consumeEmergencyButton || _isEmergLabel(picked.label))
    );
    const res = _origResolveCycleEvent ? _origResolveCycleEvent.apply(this, arguments) : state;
    const target = res && typeof res === "object" ? res : state;
    if (shouldConsume && hasEmergencyButton(target)) {
      consumeEmergencyButton(target, picked.label || "Evento/Quest CPJAUR");
    }
    if (target && prevPendingId && target.pendingEvent?.id === prevPendingId && Number(target.cycle || 1) === prevCycle) {
      if (picked && typeof picked.effects === "object") {
        target.stats = target.stats || {};
        for (const [k, v] of Object.entries(picked.effects)) {
          if (typeof v === "number") target.stats[k] = (Number(target.stats[k]) || 0) + v;
        }
      }
      if (picked?.setPrologueUni) target.prologue = { ...(target.prologue || {}), universe: picked.setPrologueUni };
      if (picked?.setPrologueStyle) target.prologue = { ...(target.prologue || {}), style: picked.setPrologueStyle };
      if (picked?.finishPrologue) target.prologue = { ...(target.prologue || {}), done: true };
      target.pendingEvent = null;
      target.cycle = prevCycle + 1;
      if (typeof saveRun === "function") saveRun(target);
    }
    return res;
  }

  /* EXTRA_TURN_CONSUME_V3 */
  function _consumeEternityTurnIfNeeded(state, prevPhase, prevDay) {
    if (!state || typeof state !== "object") return state;
    const extra = Number(state.extraTurnsAvailable || 0);
    if (extra > 0 && prevPhase === "adventure_day" && state.phase === "adventure_night") {
      state.extraTurnsAvailable = extra - 1;
      state.phase = "adventure_day";
      state.day = prevDay;
      pushChron(state, "⏳ [Joia da Eternidade] Turno extra consumido: você permanece em adventure_day (Dia " + prevDay + ").", ["Joia da Eternidade"]);
    }
    return state;
  }

  return {
    hasEmergencyButton,
    consumeEmergencyButton,
    filterEmergencyChoices,
    createNewRun,
    stepCycle,
    resolveCycleEvent: resolveCycleEventWrapped,
    enterAdventure,
    doDayAction: (state,
    act,
    idx) => { const p = state?.phase,
    d = state?.day; const r = doDayAction(state,
    idx); return _consumeEternityTurnIfNeeded(r || state,
    p,
    d); },
    doNightAction,
    finishCombatInRun,
    startFeastFight,
    resolveFeast,
    buildRunReport,
    simulateFullRun,
    MEMORY_TECH_DEFS,
    makeTechInstance,
    advanceTechProficiency,
    proposeWarAlliance,
    betrayWarAlliance,
    CURRENT_SCHEMA_VERSION,
    migrateRunState,
    isLobbyAdventurePhase,
    moveArea,
    resolveDayEvent,
    saveRun,
    loadRun,
    clearRun,
    buildPlayerBase,
    travelToAdjacentZone,
    dominateFeastZone,
    startDay1FromTutorial,
    exploreZoneFinite,
    executeDossierBaseAction,
    getEventContext,
    releaseQueuedEvent,
    ensureNightPosture,
    setNightPosture,
    NIGHT_POSTURES,
    FOCUS_DEFS,
    getTechCategory,
    simulateEventBatch,
    simulateWar,
    determineClassFromStats,
    getNarrativeRevealMs,
    getNarrativeReadDelayMs,
    getCycleDisplayMs,
    sanitizeChoiceLabel
  
  };
})();
