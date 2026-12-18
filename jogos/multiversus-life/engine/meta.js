window.MVLife = window.MVLife || {};

window.MVLife.Meta = (() => {
  const KEY_ACH = "mv_life_achievements_v1";
  const KEY_BONDS = "mv_life_bonds_v1";
  const KEY_HALL = "mv_life_hall_v1";
  const KEY_PROGRESS = "mv_life_progress_v1";
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const WISHES = [
    { id: "poder_absoluto", name: "Poder Absoluto", icon: "⚡", desc: "Quebrar todos os limites do próprio corpo e alcançar o topo do multiverso." },
    { id: "destruir_lobby", name: "Destruir a Máquina do Lobby", icon: "💥", desc: "Encerrar os experimentos da CPJAUR e libertar futuros convocados." },
    { id: "imperio_x", name: "Império na Dimensão X", icon: "👑", desc: "Assumir influência suprema sobre facções, territórios e recursos." },
    { id: "vida_tranquila", name: "Vida Tranquila com Quem Ama", icon: "🏡", desc: "Abandonar guerras para viver em paz ao lado de seus vínculos." },
    { id: "transcender", name: "Transcender a Mortalidade", icon: "🌌", desc: "Deixar a forma comum para se tornar uma entidade além do tempo." },
    { id: "reescrever_passado", name: "Reescrever o Passado", icon: "⏳", desc: "Trazer de volta alguém perdido ou apagar cicatrizes da própria origem." },
    { id: "libertar_faccao", name: "Libertar sua Terra Natal", icon: "🛡️", desc: "Proteger seu continente de origem contra fendas e invasões." }
  ];

  const ACHIEVEMENTS = [
    { id: "first_run", name: "Primeiro Eco", icon: "🌱", desc: "Conclua sua primeira run completa." },
    { id: "win_feast", name: "Soberano do Feast", icon: "👑", desc: "Vença a guerra e realize um Desejo no Feast." },
    { id: "split_wish", name: "Pacto da Metade", icon: "🤝", desc: "Divida o Desejo pela metade com um aliado." },
    { id: "retire_alive", name: "Sobrevivente Frio", icon: "🚪", desc: "Desista do Desejo no Feast e volte vivo à Dimensão X." },
    { id: "romance_end", name: "Laço Eterno", icon: "❤️", desc: "Viva um epílogo de Romance/Casamento com um aliado ou NPC." },
    { id: "all_origins", name: "Quatro Essências", icon: "🧬", desc: "Jogue pelo menos uma vez com todas as 4 Origens (Humano, Mago, Monstro, Divindade)." },
    { id: "all_locations", name: "Cartógrafo da Dimensão X", icon: "🌍", desc: "Nasça em todos os 8 continentes da Dimensão X." },
    { id: "pot_s_plus", name: "Além do Comum", icon: "✨", desc: "Complete uma run com Potencial S, SS ou MV." },
    { id: "end_old_age", name: "Ciclo Completo", icon: "🕊️", desc: "Chegue ao fim da vida por Velhice Serena no epílogo." },
    { id: "end_viego", name: "Ruína de Viego", icon: "🖤", desc: "Enfrente o evento final do Apocalipse de Viego no epílogo." },
    { id: "end_medaka", name: "Olhar da Enfocada", icon: "🌀", desc: "Encontre a Enfocada (Medaka) e torne-se Espírito da Natureza ou Maldição." },
    { id: "all_endings", name: "Cronista do Multiverso", icon: "📖", desc: "Desbloqueie todos os 5 tipos de fim de vida no epílogo." },
    { id: "pve_miniboss",    icon: "⚠️", title: "Caçador de Mini-Boss",       desc: "Derrote um Mini-Boss da Guerra do Lobby e conquiste seu Item Rank A." },
    { id: "pve_boss",        icon: "☠️", title: "Matador de Boss MV",         desc: "Derrote o Boss do Lobby e conquiste sua Relíquia MV + Selo de Comando." },
    { id: "syn_awakened",    icon: "⚡", title: "Sinergia Desperta",          desc: "Ative qualquer uma das 12 Sinergias de Build na sua ficha." },
    { id: "cpjaur_1m",       icon: "🚨", title: "Ameaça de 1 Milhão",         desc: "Atinja 1.000.000+ Unidades no Cartaz de Procurado da CPJAUR." },
    { id: "cpjaur_hounds",   icon: "🐕", title: "Caçador de Cães de Caça",    desc: "Sobreviva e vença uma emboscada dos Cães de Caça da CPJAUR." },
    { id: "dragon_general",  icon: "🦅", title: "General da D.R.A.G.O.N.",    desc: "Alcance a patente máxima de General na D.R.A.G.O.N." },
    { id: "pact_devils",     icon: "🎲", title: "Dados & Diabos",             desc: "Sele um Pacto Faustiano com Rafael na Operação Dados & Diabos." },
    { id: "end_four_jewels_ach", icon: "💎", title: "Portador das 4 Joias",   desc: "Reúna Eternidade, Matéria, Energia e Realidade na mesma Guerra." },
    { id: "corpse_looter",   icon: "💀", title: "Saqueador de Cadáveres",     desc: "Saqueie um item de um cadáver deixado na arena." },
    { id: "tarot_arcano",    icon: "🃏", title: "Despertar do Tarô",          desc: "Desperte uma Carta de Tarô (Arcano de Hellânia) no Epílogo." },
    { id: "legend_card",     icon: "📸", title: "Card da Lenda",              desc: "Gere seu Card da Lenda em PNG pronto para compartilhar no Discord." },
    { id: "sys_destroyer",   icon: "💥", title: "Além do Sistema",            desc: "Derrote o 8º Competidor Extra: O Destruidor de Sistemas." }
  ];

  function loadJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; }
    catch { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function getUnlockedAchievements() { return loadJSON(KEY_ACH, {}); }
  function getBondsArchive() { return loadJSON(KEY_BONDS, []); }
  function getSavedRuns() { return loadJSON(KEY_HALL, []); }
  function getMetaProgress() { return loadJSON(KEY_PROGRESS, { origins: [], locations: [], endings: [] }); }

  function unlockAchievement(id, unlockedList) {
    if (window.MVLife._SIM_MODE) return;
    const map = getUnlockedAchievements();
    if (!map[id]) {
      map[id] = { unlockedAt: new Date().toLocaleDateString("pt-BR") };
      saveJSON(KEY_ACH, map);
      const rawDef = ACHIEVEMENTS.find((a) => a.id === id);
    const def = rawDef ? { ...rawDef, name: rawDef.name || rawDef.title || rawDef.id } : null;
      if (def && unlockedList) unlockedList.push(def);
    }
  }

  function recordBond(bond) {
    if (window.MVLife._SIM_MODE) return;
    const list = getBondsArchive();
    const exists = list.find((b) => b.npcName === bond.npcName && b.playerName === bond.playerName && b.type === bond.type);
    if (!exists) {
      list.unshift({ ...bond, date: new Date().toLocaleDateString("pt-BR") });
      saveJSON(KEY_BONDS, list.slice(0, 60));
    }
  }

  function saveRunMemory(state) {
    if (window.MVLife._SIM_MODE) return null;
    const list = getSavedRuns();
    const ep = state.epilogue || {};
    const entry = {
      id: "run_" + Date.now(),
      savedAt: new Date().toLocaleString("pt-BR"),
      name: state.name,
      avatarUrl: state.avatarUrl || "",
      origin: state.originId,
      cls: state.classId || "Sem Classe",
      potential: state.potential,
      location: state.locationId,
      ageFinal: ep.deathAge || state.age,
      daysWar: Math.min(state.day || 1, state.totalDays || 7),
      totalDays: state.totalDays || 7,
      stats: { ...state.stats },
      wish: ep.wishName || "Nenhum",
      title: ep.title || "Fim da Run",
      endingType: ep.endingType || "padrao",
      legacyTag: ep.legacyTag || "Viajante",
      timeline: ep.timeline || [],
      rivalsFate: ep.rivalsFate || [],
      bondSummary: ep.bondSummary || "",
      combatCount: (state.combatHistory || []).length,
      highlights: (state.chronicle || []).slice(0, 6).map((c) => c.text)
    };
    list.unshift(entry);
    saveJSON(KEY_HALL, list.slice(0, 25));
    return entry;
  }

  // Gera Epílogo Vivo pós-Lobby (vários anos/rodadas até o fim da vida) + registra conquistas e vínculos
  function generateLivingEpilogue(state, outcomeMode, wishId = "") {
    const wishObj = WISHES.find((w) => w.id === wishId) || null;
    const allies = (state.rivals || []).filter((r) => r.alive && (r.affinity || 0) >= 3);
    const worldBonds = (state.worldBonds || []).slice().sort((a, b) => (b.affinity || 0) - (a.affinity || 0));
    const defeated = (state.rivals || []).filter((r) => !r.alive && !r.eliminatedBy);
    const sortedTemp = Object.entries(state.temperament || {}).sort((a, b) => b[1] - a[1]);
    const topTemp = sortedTemp[0]?.[0] || "justica";

    const timeline = [];
    const newlyUnlocked = [];
    let currentAge = Math.max(12, state.age || 18);
    let endingType = "velhice";
    let bondSummary = "";
    let hasRomance = false;

    // 1. Registra vínculos (Camaradas e possível Romance)
    const topAlly = allies.sort((a, b) => (b.affinity || 0) - (a.affinity || 0))[0] || null;
    const topWorld = worldBonds[0] || null;
    let mainPartner = null;
    if (topAlly && (!topWorld || (topAlly.affinity || 0) >= (topWorld.affinity || 0))) {
      mainPartner = { name: topAlly.name, source: "Sobrevivente da Guerra", affinity: topAlly.affinity || 3 };
    } else if (topWorld && (topWorld.affinity || 0) >= 2) {
      mainPartner = { name: topWorld.name, source: "Dimensão X", affinity: topWorld.affinity };
    }

    // Morte na Arena do Lobby (sem vida pós-Lobby)
    if (outcomeMode === "dead") {
      endingType = "combate";
      timeline.push({
        age: currentAge,
        chapter: "Queda no Lobby",
        text: `No Dia ${Math.min(state.day, state.totalDays)}, seu HP chegou a zero na arena. A CPJAUR arquivou seus registros enquanto a guerra prosseguia sem você.`
      });
    } else {
      // Retorno à Dimensão X
      const retTxt = outcomeMode === "split" && topAlly
        ? `Você e ${topAlly.name} saíram do Lobby dividindo o Desejo "${wishObj ? wishObj.name : "da Metade"}". A Dimensão X nunca mais seria a mesma.`
        : (outcomeMode === "retire"
          ? `Você abriu mão do Desejo no Feast e retornou vivo à Dimensão X, carregando técnicas e segredos raros.`
          : `Vencedor absoluto do Feast com "${wishObj ? wishObj.name : "seu Desejo"}", você cruzou o portal de volta à Dimensão X.`);
      timeline.push({ age: currentAge, chapter: "Retorno à Dimensão X", text: retTxt });

      // Capítulo 2: Consequência do Desejo (5 a 12 anos depois)
      currentAge += Math.floor(Math.random() * 7) + 5;
      const wishStories = {
        poder_absoluto: "Seu nome passou a ser sussurrado em todas as facções. Mestres de vários continentes viajaram apenas para testar sua força.",
        destruir_lobby: "As instalações da CPJAUR colapsaram em cadeia. Você passou anos escondido de agentes remanescentes, mas salvou milhares de jovens.",
        imperio_x: "Você ergueu uma rede de influência que conectou mercados, guildas e cidades inteiras sob sua bandeira.",
        vida_tranquila: "Você selou suas armas e comprou uma casa distante das fendas, aproveitando manhãs silenciosas que poucos guerreiros conhecem.",
        transcender: "O tempo passou a correr diferente ao seu redor. Seu corpo parou de envelhecer como os mortais comuns.",
        reescrever_passado: "Uma fissura suave reescreveu a dor da sua origem — pessoas que haviam se perdido voltaram a caminhar ao seu lado.",
        libertar_faccao: "Seu continente natal floresceu sob sua proteção, tornando-se um refúgio seguro contra anomalias."
      };
      timeline.push({
        age: currentAge,
        chapter: wishObj ? `Eco do Desejo: ${wishObj.name}` : "Reconstruindo a Vida",
        text: wishStories[wishObj?.id] || "Longe das batalhas noturnas, você reconstruiu sua rotina na Dimensão X usando tudo o que aprendeu."
      });

      // Capítulo 3: Vínculos (Amizade Eterna ou Romance / Casamento)
      currentAge += Math.floor(Math.random() * 8) + 4;
      if (mainPartner) {
        const romanceChance = (mainPartner.affinity >= 4 || wishObj?.id === "vida_tranquila" || topTemp === "compaixao") ? 0.65 : 0.30;
        if (Math.random() < romanceChance) {
          hasRomance = true;
          bondSummary = `❤️ Romance / Casamento com ${mainPartner.name} (${mainPartner.source})`;
          timeline.push({
            age: currentAge,
            chapter: `Laço de Vida — ${mainPartner.name}`,
            text: `O que começou entre crises e batalhas amadureceu em amor verdadeiro. Você e ${mainPartner.name} construíram uma vida juntos na Dimensão X.`
          });
          recordBond({ npcName: mainPartner.name, playerName: state.name, type: "❤️ Romance / Casamento", source: mainPartner.source });
        } else {
          bondSummary = `🤝 Camaradagem Eterna com ${mainPartner.name} (${mainPartner.source})`;
          timeline.push({
            age: currentAge,
            chapter: `Camaradas — ${mainPartner.name}`,
            text: `Você e ${mainPartner.name} mantiveram uma aliança inquebrável ao longo dos anos, dividindo histórias, treinos e missões.`
          });
          recordBond({ npcName: mainPartner.name, playerName: state.name, type: "🤝 Camarada", source: mainPartner.source });
        }
      }
      // Também arquiva demais aliados de guerra
      allies.slice(0, 3).forEach((al) => {
        if (!mainPartner || al.name !== mainPartner.name) {
          recordBond({ npcName: al.name, playerName: state.name, type: "🤝 Aliado de Guerra", source: "Lobby" });
        }
      });

      // Capítulo 4: Fim da Vida (5 desfechos possíveis influenciados pelo Desejo, Temperamento e sorte multiversal!)
      const yearsJump = Math.floor(Math.random() * 28) + 12;
      currentAge += yearsJump;
      const rollEnd = Math.random();

      if (rollEnd < 0.16) {
        endingType = "viego";
        timeline.push({
          age: currentAge,
          chapter: "🖤 O Fim — A Ruína de Viego",
          text: `Aos ${currentAge} anos, a Névoa Negra engoliu o horizonte: Viego surgiu para destruir a Dimensão X. Você ergueu suas armas uma última vez na linha de frente e caiu segurando a Ruína para que outros pudessem escapar.`
        });
      } else if (rollEnd < 0.32) {
        endingType = "medaka";
        const form = (topTemp === "justica" || topTemp === "compaixao") ? "um Espírito da Natureza" : "uma Maldição errante";
        timeline.push({
          age: currentAge,
          chapter: "🌀 O Fim — O Encontro com a Enfocada (Medaka)",
          text: `Aos ${currentAge} anos, você cruzou o caminho da Enfocada (Medaka). Ao final do encontro impossível, sua forma mortal se desfez e você renasceu no tecido do mundo como ${form}, ecoando pela eternidade.`
        });
      } else if (wishObj?.id === "transcender" || (state.originId === "divindade" && rollEnd < 0.52)) {
        endingType = "ascensao";
        timeline.push({
          age: currentAge,
          chapter: "🌌 O Fim — Ascensão nas Fissuras",
          text: `Aos ${currentAge} anos, seu corpo deixou de pertencer a uma única realidade. Você atravessou uma fenda dourada e desapareceu da Dimensão X, tornando-se lenda viva em outros universos.`
        });
      } else if (wishObj?.id === "poder_absoluto" || topTemp === "obsessao" || rollEnd < 0.62) {
        endingType = "combate";
        timeline.push({
          age: currentAge,
          chapter: "⚔️ O Fim — O Último Duelo",
          text: `Aos ${currentAge} anos, um desafiante à altura finalmente encontrou você. Após um duelo que partiu o céu ao meio, você caiu sorrindo — sem jamais ter recuado um único passo.`
        });
      } else {
        endingType = "velhice";
        timeline.push({
          age: currentAge,
          chapter: "🕊️ O Fim — Velhice Serena",
          text: `Aos ${currentAge} anos, cercado pelas memórias de tudo o que viveu${mainPartner ? ` e pela presença fiel de ${mainPartner.name}` : ""}, você fechou os olhos em paz. Sua história virou referência nos arquivos da Dimensão X.`
        });
      }
    }

    // Destino dos 6 rivais da guerra
    const rivalsFate = (state.rivals || []).map((r) => {
      let fate = "";
      if (!r.alive) {
        fate = r.eliminatedBy ? `Eliminado na guerra por ${r.eliminatedBy}` : "Derrotado por você na arena";
      } else if ((r.affinity || 0) >= 3) {
        fate = mainPartner && mainPartner.name === r.name
          ? (hasRomance ? "❤️ Viveu um romance ao seu lado na Dimensão X" : "🤝 Tornou-se seu camarada para toda a vida")
          : "🤝 Voltou à Dimensão X como seu aliado";
      } else {
        fate = pick([
          "Voltou à Dimensão X e fundou uma facção própria",
          "Desapareceu nas Fissuras buscando mais poder",
          "Passou a trabalhar silenciosamente contra a CPJAUR",
          "Abandonou as lutas e sumiu em outro continente"
        ]);
      }
      return { name: r.name, arch: r.archetype?.name || "—", status: fate };
    });

    // Atualiza progresso e desbloqueia Conquistas!
    const prog = getMetaProgress();
    if (state.originId && !prog.origins.includes(state.originId)) prog.origins.push(state.originId);
    if (state.locationId && !prog.locations.includes(state.locationId)) prog.locations.push(state.locationId);
    if (endingType && !prog.endings.includes(endingType)) prog.endings.push(endingType);
    if (!window.MVLife._SIM_MODE) saveJSON(KEY_PROGRESS, prog);

    unlockAchievement("first_run", newlyUnlocked);
    if (outcomeMode === "claim" || outcomeMode === "split") unlockAchievement("win_feast", newlyUnlocked);
    if (outcomeMode === "split") unlockAchievement("split_wish", newlyUnlocked);
    if (outcomeMode === "retire") unlockAchievement("retire_alive", newlyUnlocked);
    if (hasRomance) unlockAchievement("romance_end", newlyUnlocked);
    if (["S", "SS", "MV"].includes(state.potential)) unlockAchievement("pot_s_plus", newlyUnlocked);
        if (state.preLobbyShopBought && Object.keys(state.preLobbyShopBought).length > 0) unlockAchievement("shop_prelobby", newlyUnlocked);
        if ((state.betrayalCount || 0) > 0) unlockAchievement("lobby_betrayal", newlyUnlocked);
        if (state._legendInjected) unlockAchievement("legend_echo_met", newlyUnlocked);
        if (state.challengeMode) unlockAchievement("challenge_run", newlyUnlocked);
        const q7 = state.questState?.completed?.q7_luta_digna;
        if (q7 && !q7.aborted && q7.route !== "aborted") unlockAchievement("ach_q7_luta_digna", newlyUnlocked);
        const clkObj = state.worldPulse?.clocks || {};
        if (Object.values(clkObj).some((c) => (typeof c === "object" ? Number(c?.value || 0) : Number(c || 0)) >= 6)) {
          unlockAchievement("clock_climax", newlyUnlocked);
        }
    if (prog.origins.length >= 4) unlockAchievement("all_origins", newlyUnlocked);
    if (prog.locations.length >= 8) unlockAchievement("all_locations", newlyUnlocked);
    if (endingType === "velhice") unlockAchievement("end_old_age", newlyUnlocked);
    if (endingType === "viego") unlockAchievement("end_viego", newlyUnlocked);
    if (endingType === "medaka") unlockAchievement("end_medaka", newlyUnlocked);
    if (prog.endings.length >= 5) unlockAchievement("all_endings", newlyUnlocked);

    const endTitles = {
      velhice: "🕊️ FIM DA VIDA — VELHICE SERENA",
      combate: outcomeMode === "dead" ? "💀 QUEDA NA ARENA DO LOBBY" : "⚔️ FIM DA VIDA — O ÚLTIMO DUELO",
      viego: "🖤 FIM DA VIDA — A RUÍNA DE VIEGO",
      medaka: "🌀 FIM DA VIDA — O OLHAR DA ENFOCADA",
      ascensao: "🌌 FIM DA VIDA — ASCENSÃO MULTIVERSAL"
    };

    return {
      title: endTitles[endingType] || "🏁 FIM DA JORNADA",
      legacyTag: wishObj ? wishObj.name : (outcomeMode === "dead" ? "Eco Interrompido" : "Sobrevivente"),
      wishName: wishObj ? `${wishObj.icon} ${wishObj.name}` : "Nenhum",
      endingType,
      deathAge: currentAge,
      topTemp,
      bondSummary,
      timeline,
      rivalsFate,
      newlyUnlocked,
      text: timeline[timeline.length - 1]?.text || "",
      statsLine: `${state.name} • ${state.originId.toUpperCase()} / ${(state.classId || "Sem Classe").toUpperCase()} • Potencial ${state.potential} • Viveu até os ${currentAge} anos • ${defeated.length} abate(s)`
    };
  }

  function exportAllSaveData() {
    const payload = {
      version: "multiversus-life-beta-1",
      exportedAt: new Date().toISOString(),
      activeRun: loadJSON("mv_life_run_save_v1", null),
      playerProfile: loadJSON("mv_life_player_profile_v1", {}),
      achievements: getUnlockedAchievements(),
      bonds: getBondsArchive(),
      hallOfFame: getSavedRuns(),
      progress: getMetaProgress()
    };
    return JSON.stringify(payload, null, 2);
  }

  function importAllSaveData(jsonStr) {
    const data = JSON.parse(jsonStr);
    if (!data || !data.version) throw new Error("Arquivo de save inválido.");
    if (data.activeRun) saveJSON("mv_life_run_save_v1", data.activeRun);
    if (data.playerProfile) saveJSON("mv_life_player_profile_v1", data.playerProfile);
    if (data.achievements) saveJSON(KEY_ACH, data.achievements);
    if (data.bonds) saveJSON(KEY_BONDS, data.bonds);
    if (data.hallOfFame) saveJSON(KEY_HALL, data.hallOfFame);
    if (data.progress) saveJSON(KEY_PROGRESS, data.progress);
    return true;
  }

  return {
    WISHES, ACHIEVEMENTS,
    getUnlockedAchievements, getBondsArchive, getSavedRuns, getMetaProgress,
    saveRunMemory, generateLivingEpilogue, exportAllSaveData, importAllSaveData
  };
})();


// ==================== CONQUISTAS DAS 6 DEEP QUESTS + NORMALIZAÇÃO ANTI-UNDEFINED ====================
(() => {
  const list = window.MVLife?.Meta?.ACHIEVEMENTS;
  if (!Array.isArray(list)) return;

  const questAchs = [
    { id: "ach_web_first",     icon: "🕸️", cat: "quests",   title: "Fio da História Real",      desc: "Conclua qualquer uma das 6 Quests Teia de 6 etapas." },
    { id: "ach_q1_redeem",     icon: "🕊️", cat: "quests",   title: "A Esperança que Deteve o Fim", desc: "Alcance o final 'Redenção de Viego' entregando a prova de Alenys e Milena ao Aliado." },
    { id: "ach_q1_romance",    icon: "💞", cat: "quests",   title: "Promessa de Shamium",       desc: "Alcance a rota Romance com Alenys Seishiro na Quest 'A Redenção de Viego'." },
    { id: "ach_q1_dark",       icon: "👑", cat: "quests",   title: "Sombra da Névoa ou Ômega",  desc: "Desperte como Herdeiro da Névoa ou entregue Alenys à Divisão Ômega em 'A Redenção de Viego'." },
    { id: "ach_q2_rider",      icon: "🐉", cat: "quests",   title: "Montador de Delfos",        desc: "Sele o Pacto de Delfos e torne-se Montador do Dragão Verdadeiro." },
    { id: "ach_q2_slayer",     icon: "⚔️", cat: "quests",   title: "Matador de Dragões",        desc: "Derrote o Dragão Verdadeiro de Delfos em combate real e conquiste sua Escama Rank S." },
    { id: "ach_q2_alt",        icon: "🥚", cat: "quests",   title: "Ouro, Ovo ou Tratado",      desc: "Furte o Ovo Dracônico ou sele o Tratado Roma-Delfos em 'O Dragão Verdadeiro'." },
    { id: "ach_q3_diplomat",   icon: "⚖️", cat: "quests",   title: "A Paz da Oráculo Starly",   desc: "Passe no teste diplomático da Schrift e sele a paz entre Delfos e a Tribo Fenrir." },
    { id: "ach_q3_fenrir",     icon: "🐺", cat: "quests",   title: "Irmão de Sangue da Matilha",desc: "Vença a Vanguarda de Delfos em combate real e proteja a Tribo Fenrir até o deus lobo chegar." },
    { id: "ach_q3_alt",        icon: "🏹", cat: "quests",   title: "Lanças no Norte",           desc: "Conclua 'Os Fenrir & Delfos' como Caçador de Lobisomens ou Fantasma do Norte." },
    { id: "ach_q4_free",       icon: "🔓", cat: "quests",   title: "Espelho Quebrado",          desc: "Quebre a Kyoka Suigetsu para libertar a Guilda Tártaro ou derrote a projeção de Aizen." },
    { id: "ach_q4_maestro",    icon: "👁️", cat: "quests",   title: "Ecos de Hueco Mundo",       desc: "Torne-se Discípulo do Maestro ou roube o Fragmento do Coração Negro sob o olhar de Aizen." },
    { id: "ach_q5_guard",      icon: "🛡️", cat: "quests",   title: "Guardião das Backstreets",  desc: "Destrua o Barril Anômalo da Death Corp e proteja o Distrito D junto ao Grupo Infernalis." },
    { id: "ach_q5_death_hall", icon: "🗡️", cat: "quests",   title: "Herdeiro da Morte Branca",  desc: "Derrote o Executor Grau 1 da D Corp e herde a Katana Negra de Kaoru Hanayama." },
    { id: "ach_q5_dark",       icon: "🧪", cat: "quests",   title: "Singularidade ou Ninho",    desc: "Desperte o E.G.O. da Distorção ou torne-se Sócio de Piltover na Quest 'Anomalias da Rua de Trás'." },
    { id: "ach_q6_recruit",    icon: "🫂", cat: "quests",   title: "Meu Sequestrado",           desc: "Recrute Kael como sua 2ª Ficha Aliada (Amante ou Camarada) para lutar na Guerra do Lobby." },
    { id: "ach_q6_zeta",       icon: "🗝️", cat: "quests",   title: "Fenda na Divisão Zeta",     desc: "Liberte Kael roubando a Chave Zeta-0 ou colabore com a triagem da Divisão Gama." },
    { id: "ach_rpg_tragic",    icon: "🎲", cat: "segredos", title: "Marcado pelo Acaso",        desc: "Sofra uma falha crítica em um teste RPG de Quest Teia e alcance um final alternativo ou trágico." }
  ];

  questAchs.forEach((a) => {
    if (!list.some((x) => x.id === a.id)) list.push({ ...a, name: a.title });
  });

  // Normaliza TODAS as conquistas (corrige qualquer 'undefined' de title/name e atribui categoria!)
  const normalizeAll = () => {
    list.forEach((a) => {
      if (!a.title && a.name) a.title = a.name;
      if (!a.name && a.title) a.name = a.title;
      if (!a.title) a.title = a.id;
      if (!a.cat) {
        if (/boss|pve|destroyer|feast|corpse|jewel/i.test(a.id)) a.cat = "guerra";
        else if (/qd|web|tragic/i.test(a.id)) a.cat = "quests";
        else if (/tarot|rafael|bounty|dragon|card|synergy|viego|enforcada/i.test(a.id)) a.cat = "segredos";
        else a.cat = "jornada";
      }
    });
  };
  normalizeAll();
  window.MVLife.Meta.normalizeAchievements = normalizeAll;
})();



// ==================== CÓDICE DE COLEÇÃO + 3 CONQUISTAS GLOBAIS + RENDERIZADOR v2.7 ====================
(() => {
  const list = window.MVLife?.Meta?.ACHIEVEMENTS;
  if (Array.isArray(list)) {
    [
      { id: "ach_gbaki_champ",     icon: "🥊", cat: "guerra",   title: "Rei da Jaula Subterrânea", desc: "Derrote O Ogro da Arena em combate real e vença o Evento Global 'Torneio do Baki'." },
      { id: "ach_gruin_ally",      icon: "🖤", cat: "segredos", title: "Sobrevivente da Ruína",    desc: "Sobreviva ao Evento Global 'A Ruína de Viego' e transmita o alerta da D.R.A.G.O.N." },
      { id: "ach_gshadows_walker", icon: "🌑", cat: "segredos", title: "Caminhante do Abismo",     desc: "Vença a Camada 3 do Evento Global 'Terra das Sombras' e conquiste a Brasa de Sunna." }
    ].forEach((a) => {
      if (!list.some((x) => x.id === a.id)) list.push({ ...a, name: a.title });
    });
    window.MVLife.Meta.normalizeAchievements?.();
  }
})();

const COLL_KEY = "mv_life_codex_collection_v1";

window.MVLife.Meta.loadCollection = function loadCollection() {
  try {
    const raw = JSON.parse(localStorage.getItem(COLL_KEY) || "null");
    if (raw && typeof raw === "object") {
      return {
        items: Array.isArray(raw.items) ? raw.items : [],
        actives: Array.isArray(raw.actives) ? raw.actives : [],
        passives: Array.isArray(raw.passives) ? raw.passives : [],
        quests: Array.isArray(raw.quests) ? raw.quests : [],
        endings: Array.isArray(raw.endings) ? raw.endings : []
      };
    }
  } catch (_) {}
  return { items: [], actives: [], passives: [], quests: [], endings: [] };
};

window.MVLife.Meta.recordCollectionFromRun = function recordCollectionFromRun(run) {
  if (!run || run._isSim || window.MVLife?._SIM_MODE) return;
  const col = window.MVLife.Meta.loadCollection();
  const add = (arr, v) => { if (v && !arr.includes(v)) arr.push(v); };
  (run.acquiredItems || []).forEach((i) => add(col.items, i.id || i.name));
  (run.fighter?.items || []).forEach((i) => add(col.items, i.id || i.name));
  (run.acquiredActives || []).forEach((a) => add(col.actives, a.id || a.name));
  (run.fighter?.actives || []).forEach((a) => add(col.actives, a.id || a.name));
  (run.acquiredPassives || []).forEach((p) => add(col.passives, p.id || p.name));
  (run.fighter?.passives || []).forEach((p) => add(col.passives, p.id || p.name));
  Object.entries(run.quests?.completed || {}).forEach(([qId, info]) => {
    add(col.quests, qId);
    if (info?.endingId) add(col.endings, info.endingId);
  });
  Object.entries(run.quests?.globalCompleted || {}).forEach(([, info]) => {
    if (info?.endingId) add(col.endings, info.endingId);
  });
  try { localStorage.setItem(COLL_KEY, JSON.stringify(col)); } catch (_) {}
};

window.MVLife.Meta.renderAchievementsHtml = function renderAchievementsHtml(metaArg) {
  window.MVLife.Meta.normalizeAchievements?.();
  const meta = metaArg || window.MVLife.Meta._lastMeta || { achievements: {} };
  window.MVLife.Meta._lastMeta = meta;
  const unlockedMap = meta.achievements || meta || {};

  // Sincroniza coleção com a run ativa (se houver)
  try {
    const curRun = JSON.parse(localStorage.getItem("mv_life_run_save_v1") || "null");
    if (curRun) window.MVLife.Meta.recordCollectionFromRun(curRun);
  } catch (_) {}

  const col = window.MVLife.Meta.loadCollection();
  const rules = window.MVLife?._RULES || {};
  const exp = window.MVLife?._EXPANSION || {};
  const packA = window.MVLife?._PACK_A || {};
  const totalItems = Math.max(22, (exp.items || []).length);
  const totalActives = Math.max(27, (rules.actives || []).length);
  const totalPassives = Math.max(23, (rules.passives || []).length);
  const totalEndings = Math.max(25, (packA.endings || []).length);
  const pct = (a, b) => Math.min(100, Math.round((a / Math.max(1, b)) * 100));

  const codexStrip =
    '<div class="codex-strip">' +
      '<div class="codex-head"><strong>📚 CÓDICE DE DESCOBERTAS DO MULTIVERSO</strong><small>Tudo que você já desbloqueou jogando suas runs</small></div>' +
      '<div class="codex-grid">' +
        [
          ["🕸️", "Quests Teia", col.quests.length, 6],
          ["📜", "Finais & Rotas", col.endings.length, totalEndings],
          ["🎒", "Itens Encontrados", col.items.length, totalItems],
          ["⚡", "Ativas Dominadas", col.actives.length, totalActives],
          ["🛡️", "Passivas Despertas", col.passives.length, totalPassives]
        ].map(([ico, lbl, cur, tot]) =>
          '<div class="codex-card">' +
            '<div class="cx-top"><span>' + ico + ' ' + lbl + '</span><strong>' + cur + '/' + tot + '</strong></div>' +
            '<div class="cx-bar"><div class="cx-fill" style="width:' + pct(cur, tot) + '%;"></div></div>' +
          '</div>'
        ).join("") +
      '</div>' +
    '</div>';

  const antiSpoiler = window._mvAchAntiSpoiler !== false; // ATIVO por padrão
  const revealedSet = window._mvAchRevealed || (window._mvAchRevealed = new Set());
  const curCat = window._mvAchCat || "all";
  const allAchs = window.MVLife.Meta.ACHIEVEMENTS || [];
  const filtered = curCat === "all" ? allAchs : allAchs.filter((a) => (a.cat || "jornada") === curCat);
  const doneCount = allAchs.filter((a) => Boolean(unlockedMap[a.id])).length;

  const cats = [
    ["all", "🏆 Todas (" + doneCount + "/" + allAchs.length + ")"],
    ["jornada", "🌱 Jornada"],
    ["guerra", "⚔️ Guerra & Bosses"],
    ["quests", "🕸️ Quests Teia"],
    ["segredos", "🔮 Segredos & Endgame"]
  ];

  const toolbar =
    '<div class="ach-toolbar">' +
      '<div class="ach-cat-pills">' +
        cats.map(([cid, clbl]) =>
          '<button type="button" class="gm-tab-pill ' + (curCat === cid ? "active" : "") + '" data-ach-cat="' + cid + '">' + clbl + "</button>"
        ).join("") +
      "</div>" +
      '<button type="button" id="btn-ach-antisp" class="btn ' + (antiSpoiler ? "btn-purple" : "btn-cyan") + '" style="padding:6px 11px;font-size:11.5px;">' +
        (antiSpoiler ? "🙈 Anti-Spoiler: ATIVO (Revelar Tudo)" : "👁️ Spoilers Visíveis (Ocultar)") +
      "</button>" +
    "</div>";

  const cards = filtered.map((a) => {
    const done = unlockedMap[a.id];
    const ttl = a.title || a.name || a.id;
    const isHidden = !done && antiSpoiler && !revealedSet.has(a.id);
    const catBadge = a.cat === "quests" ? "🕸️ Quest Teia"
      : (a.cat === "guerra" ? "⚔️ Guerra" : (a.cat === "segredos" ? "🔮 Segredo" : "🌱 Jornada"));
    const dateStr = (done && typeof done === "object" && done.date) ? done.date : (typeof done === "string" ? done : "");
    const statusTxt = done ? (dateStr ? ("✔ Conquistada em " + dateStr) : "✔ Conquistada") : "🔒 Bloqueada";

    return '<div class="ach-card-v2 ' + (done ? "unlocked" : "locked") + '">' +
      '<div class="ach-medal">' + (a.icon || "🏅") + '</div>' +
      '<div class="ach-body-v2">' +
        '<div class="ach-meta-row"><span class="ach-cat-tag">' + catBadge + '</span><span class="ach-status-pill ' + (done ? "ok" : "no") + '">' + statusTxt + '</span></div>' +
        '<div class="ach-title-v2">' + ttl + '</div>' +
        (isHidden
          ? '<div class="ach-spoiler-box"><span>🔒 Requisito oculto</span><button type="button" class="ach-reveal-btn" data-ach-reveal="' + a.id + '">👁️ Revelar</button></div>'
          : '<p class="ach-desc-v2">' + (a.desc || "") + '</p>') +
      '</div>' +
    '</div>';
  }).join("");

  return '<div id="mv-ach-dynamic-root" style="grid-column:1/-1;width:100%;">' + codexStrip + toolbar + '<div class="ach-grid-wrap">' + cards + "</div></div>";
};

if (typeof document !== "undefined" && !window._mvAchEventsBound) {
  window._mvAchEventsBound = true;
  document.addEventListener("click", (e) => {
    let changed = false;
    if (e.target.closest("#btn-ach-antisp")) {
      window._mvAchAntiSpoiler = window._mvAchAntiSpoiler === false ? true : false;
      changed = true;
    }
    const rev = e.target.closest("[data-ach-reveal]");
    if (rev) {
      window._mvAchRevealed = window._mvAchRevealed || new Set();
      window._mvAchRevealed.add(rev.dataset.achReveal);
      changed = true;
    }
    const cat = e.target.closest("[data-ach-cat]");
    if (cat) {
      window._mvAchCat = cat.dataset.achCat;
      changed = true;
    }
    if (changed) {
      const root = document.getElementById("mv-ach-dynamic-root");
      if (root) root.outerHTML = window.MVLife.Meta.renderAchievementsHtml();
    }
  });
}


/* MVLIFE_V3_META_EXTENSION */
(() => {
  const M = window.MVLife && window.MVLife.Meta;
  if (!M) return;

  const CHALLENGE_MODES = {};
  function registerChallengeMode(def) {
    if (!def || !def.id) return false;
    CHALLENGE_MODES[def.id] = def;
    return true;
  }

  const ORIGIN_GAMEPLAY = {};
  function registerOriginGameplay(originId, def) {
    if (!originId || !def) return false;
    ORIGIN_GAMEPLAY[originId] = def;
    return true;
  }

  registerOriginGameplay("humano", {
    name: "Versatilidade Adaptativa",
    desc: "+15 Unidades iniciais e ritmo acelerado de evolução (+15% XP).",
    onRunStart: (st) => {
      st.stats.unidades = (st.stats.unidades || 0) + 15;
      st.xpMult = (st.xpMult || 1) * 1.15;
    }
  });
  registerOriginGameplay("mago", {
    name: "Ressonância Arcana",
    desc: "+20 NX Máx inicial e +12% de poder em Habilidades Ativas.",
    onRunStart: (st) => {
      st.stats.arcanismo = Math.min(140, (st.stats.arcanismo || 0) + 4);
      if (st.fighter) {
        st.fighter.nexusMax = (st.fighter.nexusMax || 60) + 20;
        st.fighter.nexus = st.fighter.nexusMax;
      }
    },
    onCombatBeforeStrike: (ctx) => {
      if (ctx.activeSkill) {
        ctx.pgMult = (ctx.pgMult || 1) * 1.12;
        ctx.notes?.push("🔮 Origem Mago (+12% Ativa)");
      }
    }
  });
  registerOriginGameplay("monstro", {
    name: "Predador Nato",
    desc: "+25 HP Máx e +10% de dano físico, mas inicia com +15 Exposição.",
    onRunStart: (st) => {
      st.exposure = Math.min(100, (st.exposure || 0) + 15);
      if (st.fighter) {
        st.fighter.hpMax = (st.fighter.hpMax || 150) + 25;
        st.fighter.hp = st.fighter.hpMax;
      }
    },
    onCombatBeforeStrike: (ctx) => {
      if (!ctx.activeSkill && ctx.action === "ataque") {
        ctx.pgMult = (ctx.pgMult || 1) * 1.10;
        ctx.notes?.push("👹 Origem Monstro (+10% Físico)");
      }
    }
  });
  registerOriginGameplay("divindade", {
    name: "Centelha Primordial",
    desc: "+1 Selo de Comando inicial e +12% PG contra alvos de alto escalão, mas atrai a CPJAUR.",
    onRunStart: (st) => {
      st.systemPoints = (st.systemPoints || 0) + 1;
      if (st.fighter) st.fighter.systemPoints = (st.fighter.systemPoints || 0) + 1;
      st.endgame = st.endgame || {};
      st.endgame.bounty = Math.max(Number(st.endgame.bounty || 0), 25000);
    },
    onCombatBeforeStrike: (ctx) => {
      if ((ctx.defender?.hpMax || 0) >= 240) {
        ctx.pgMult = (ctx.pgMult || 1) * 1.12;
        ctx.notes?.push("✨ Origem Divindade (+12% vs Chefe)");
      }
    }
  });

  registerChallengeMode({
    id: "hunted",
    name: "Modo Caçado (CPJAUR)",
    icon: "🚨",
    unlockReq: "first_run",
    desc: "Inicia com cartaz 120K e Cerco CPJAUR em 3/6. Recompensa: +25% XP e +30 Unidades.",
    apply: (st) => {
      st.endgame = st.endgame || {};
      st.endgame.bounty = Math.max(Number(st.endgame.bounty || 0), 120000);
      st.worldPulse = st.worldPulse || { clocks: {} };
      st.worldPulse.clocks = st.worldPulse.clocks || {};
      st.worldPulse.clocks.cpjaur_siege = { value: 3, triggered: false };
      st.stats.unidades = (st.stats.unidades || 0) + 30;
      st.xpMult = (st.xpMult || 1) * 1.25;
    }
  });
  registerChallengeMode({
    id: "rift_war",
    name: "Guerra das Fissuras",
    icon: "🌀",
    unlockReq: "win_feast",
    desc: "Instabilidade das Fissuras inicia em 4/6 e habilidades ativas ganham +15% de impacto.",
    apply: (st) => {
      st.worldPulse = st.worldPulse || { clocks: {} };
      st.worldPulse.clocks = st.worldPulse.clocks || {};
      st.worldPulse.clocks.rift_instability = { value: 4, triggered: false };
      st.riftWarBonus = true;
    }
  });
  registerChallengeMode({
    id: "legend_echo",
    name: "Eco das Lendas",
    icon: "🏛️",
    unlockReq: "has_saved_legend",
    desc: "Garante a aparição de uma Lenda salva no Lobby e concede +1 Selo de Comando.",
    apply: (st) => {
      st.forceLegendInLobby = true;
      st.systemPoints = (st.systemPoints || 0) + 1;
      if (st.fighter) st.fighter.systemPoints = (st.fighter.systemPoints || 0) + 1;
    }
  });

  function getUnlockedChallenges() {
    const achs = (typeof M.getUnlockedAchievements === "function" ? M.getUnlockedAchievements() : {}) || {};
    const legends = (typeof M.getSavedRuns === "function" ? M.getSavedRuns() : []) || [];
    return Object.values(CHALLENGE_MODES).map((m) => {
      const unlocked = !m.unlockReq
        || (m.unlockReq === "has_saved_legend" ? legends.length > 0 : Boolean(achs[m.unlockReq]));
      return { ...m, unlocked };
    });
  }

  function pickActiveLegend(state) {
    const runs = (typeof M.getSavedRuns === "function" ? M.getSavedRuns() : []) || [];
    if (!Array.isArray(runs) || !runs.length) return null;
    const curName = String(state?.name || "").trim().toLowerCase();
    const candidates = runs.filter((r) => r && r.name && String(r.name).trim().toLowerCase() !== curName);
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function maybeInjectLegendRival(state) {
    if (!state || !Array.isArray(state.rivals) || !state.rivals.length || state._legendInjected) return null;
    const chance = state.forceLegendInLobby ? 1.0 : 0.45;
    if (Math.random() > chance) return null;
    const legend = pickActiveLegend(state);
    if (!legend) return null;

    const targetIdx = state.rivals.findIndex((r) => r && r.alive !== false && !r.isSystemDestroyer && !r.isLegendEcho);
    if (targetIdx < 0) return null;

    const base = state.rivals[targetIdx];
    base.name = `${legend.name} (Eco Lendário)`;
    base.isLegendEcho = true;
    base.legendSource = { name: legend.name, potential: legend.potential || "S", ending: legend.ending || "" };
    if (base.fighter) {
      base.fighter.name = base.name;
      base.fighter.pg = Math.round((base.fighter.pg || 55) * 1.12);
      base.fighter.hpMax = Math.round((base.fighter.hpMax || 220) * 1.10);
      base.fighter.hp = base.fighter.hpMax;
    }
    state._legendInjected = true;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Dia ${state.day || 1} · Galeria de Lendas`,
      text: `🏛️ [Eco de Lenda] ${legend.name} (Potencial ${legend.potential || "S"}) cruzou as linhas temporais e entrou no seu Lobby como Competidor Lendário!`,
      chips: ["Galeria de Lendas", "Rival Lendário"]
    });
    return base;
  }

  function registerOriginCombatHooks(state) {
    const CC = window.MVLife?.CombatCore;
    if (!CC || typeof CC.registerHook !== "function") return;
    const def = ORIGIN_GAMEPLAY[state?.originId];
    CC.registerHook("onBeforeStrike", "v3_origin_gameplay", (ctx) => {
      if (ctx?.attacker?.name === state?.name || ctx?.attacker === state?.fighter) {
        if (def && typeof def.onCombatBeforeStrike === "function") def.onCombatBeforeStrike(ctx);
        if (state?.riftWarBonus && ctx.activeSkill) {
          ctx.pgMult = (ctx.pgMult || 1) * 1.15;
          ctx.notes?.push("🌀 Guerra das Fissuras (+15% Ativa)");
        }
      }
    });
  }

  function applyRunStartModifiers(state) {
    if (!state || state._v3ModifiersApplied) return state;
    state._v3ModifiersApplied = true;
    state.stats = state.stats || {};
    state.chronicle = state.chronicle || [];

    const ori = ORIGIN_GAMEPLAY[state.originId];
    if (ori && typeof ori.onRunStart === "function") {
      ori.onRunStart(state);
      state.chronicle.unshift({
        meta: "Origem",
        text: `🧬 [${ori.name}] ${ori.desc}`,
        chips: ["Origem v3.0"]
      });
    }

    if (state.challengeMode && CHALLENGE_MODES[state.challengeMode]) {
      const ch = CHALLENGE_MODES[state.challengeMode];
      if (typeof ch.apply === "function") ch.apply(state);
      state.chronicle.unshift({
        meta: "Desafio",
        text: `${ch.icon || "🔥"} [Modo Ativo: ${ch.name}] ${ch.desc}`,
        chips: ["Roguelike v3.0"]
      });
    }

    registerOriginCombatHooks(state);
    return state;
  }

  Object.assign(M, {
    CHALLENGE_MODES, ORIGIN_GAMEPLAY,
    registerChallengeMode, registerOriginGameplay,
    getUnlockedChallenges, pickActiveLegend, maybeInjectLegendRival,
    registerOriginCombatHooks, applyRunStartModifiers
  });
})();


/* MVLIFE_OPEN_BETA_ACHIEVEMENTS */
(() => {
  const M = window.MVLife && window.MVLife.Meta;
  if (!M || !Array.isArray(M.ACHIEVEMENTS)) return;

  function registerAchievement(def) {
    if (!def || !def.id) return false;
    const normalized = { ...def, name: def.name || def.title || def.id, title: def.title || def.name || def.id };
    const idx = M.ACHIEVEMENTS.findIndex((a) => a.id === def.id);
    if (idx >= 0) M.ACHIEVEMENTS[idx] = { ...M.ACHIEVEMENTS[idx], ...normalized };
    else M.ACHIEVEMENTS.push(normalized);
    return true;
  }

  [
    { id: "shop_prelobby",     icon: "🛒", title: "Mercado Clandestino",   category: "jornada", desc: "Adquira um equipamento ou recurso no Mercado Clandestino antes da Guerra do Lobby." },
    { id: "challenge_run",     icon: "🔥", title: "Sob Pressão Extrema",   category: "jornada", desc: "Inicie uma jornada com um Modo de Desafio ativo." },
    { id: "lobby_betrayal",    icon: "🗡️", title: "Punhal nas Costas",     category: "guerra",  desc: "Rompa uma aliança no Lobby e enfrente a desconfiança dos demais competidores." },
    { id: "team_horde_win",    icon: "🛡️", title: "Líder de Esquadrão",    category: "guerra",  desc: "Vença um confronto contra múltiplos inimigos ou uma horda lutando em equipe." },
    { id: "ach_q7_luta_digna", icon: "⚔️", title: "Uma Luta Digna",        category: "quest",   desc: "Conclua a Quest Teia 'Uma Luta Digna' e honre o combate até o fim." },
    { id: "clock_climax",      icon: "⏳", title: "Quando o Mundo Quebra", category: "segredo", desc: "Sobreviva a um ciclo ou guerra com um Relógio do Mundo no limite máximo (6/6)." },
    { id: "legend_echo_met",   icon: "🏛️", title: "Eco de Outra Vida",     category: "segredo", desc: "Encontre uma de suas Lendas salvas cruzando as linhas temporais no Lobby." }
  ].forEach(registerAchievement);

  // Gatilhos em tempo real
  const origBuy = window.MVLife?.PendingAffairs?.buyPreLobbyItem;
  if (typeof origBuy === "function") {
    window.MVLife.PendingAffairs.buyPreLobbyItem = function(st, itemId) {
      const res = origBuy.apply(this, arguments);
      if (res && res.ok) M.unlockAchievement?.("shop_prelobby", st?.achievementsUnlocked);
      return res;
    };
  }

  const origLegend = M.maybeInjectLegendRival;
  if (typeof origLegend === "function") {
    M.maybeInjectLegendRival = function(st) {
      const r = origLegend.apply(this, arguments);
      if (r) M.unlockAchievement?.("legend_echo_met", st?.achievementsUnlocked);
      return r;
    };
  }

  const origApplyMod = M.applyRunStartModifiers;
  if (typeof origApplyMod === "function") {
    M.applyRunStartModifiers = function(st) {
      const r = origApplyMod.apply(this, arguments);
      if (st?.challengeMode) M.unlockAchievement?.("challenge_run", st?.achievementsUnlocked);
      return r;
    };
  }

  const origBetray = window.MVLife?.Run?.betrayWarAlliance;
  if (typeof origBetray === "function") {
    window.MVLife.Run.betrayWarAlliance = function(st, rivalId) {
      const r = origBetray.apply(this, arguments);
      if (st && (st.betrayalCount || 0) > 0) M.unlockAchievement?.("lobby_betrayal", st.achievementsUnlocked);
      return r;
    };
  }

  const origStepPve = window.MVLife?.PvE?.stepPveTurn;
  if (typeof origStepPve === "function") {
    window.MVLife.PvE.stepPveTurn = function(st) {
      const hadMulti = Boolean(st?.activePve && (st.activePve.enemies?.length >= 2) && (st.activePve.allies?.length >= 1));
      const r = origStepPve.apply(this, arguments);
      if (hadMulti && st?.activePve?.finished && st.activePve.outcome === "win") {
        M.unlockAchievement?.("team_horde_win", st.achievementsUnlocked);
      }
      return r;
    };
  }

  M.registerAchievement = registerAchievement;
})();
