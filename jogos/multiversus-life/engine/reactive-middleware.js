window.MVLife = window.MVLife || {};

window.MVLife.ReactiveMiddleware = (() => {
  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

  function getFlags(state) {
    return { ...(state?._flags || {}), ...(state?.eventDirector?.flags || {}) };
  }

  function ensureMemory(state) {
    if (!state) return [];
    state.narrativeMemory = Array.isArray(state.narrativeMemory) ? state.narrativeMemory : [];
    return state.narrativeMemory;
  }

  function pushMemory(state, entry) {
    const mem = ensureMemory(state);
    mem.unshift({ cycle: Number(state.cycle || 0), ...entry });
    if (mem.length > 8) mem.length = 8;
  }

  // Auto-Classificador de qualquer evento da base (sem precisar editar JSONs antigos)
  function isStructuredOrLobbyEvent(state, ev) {
    if (!state || !ev) return true;
    if (state.phase !== "cycles") return true;
    if (ev.isPrologue || ev.isNpcCastEvent || ev.isNemesisEvent || ev.isJewelEvent) return true;
    const raw = `${ev.id || ""} ${ev.npcName || ""} ${ev.renderedText || ""}`.toLowerCase();
    if (/joia multiversal|jewel_|coroa de karsus|quest teia|^q\d+_|teste de |cpjaur_hound/.test(raw)) return true;
    if ((ev.choices || []).some((c) => c && (c.questAdvance || c.questFinish || c.questCombat || c.jewelStep || c.statCheck))) return true;
    return false;
  }

  function classifyEvent(ev) {
    const raw = `${ev?.id || ""} ${ev?.title || ""} ${ev?.npcName || ""} ${ev?.text || ""} ${ev?.renderedText || ""} ${(ev?.choices || []).map((c) => c?.label || "").join(" ")}`.toLowerCase();
    const themes = [];
    if (/cpjaur|cartaz|patrulha|contencao|contenção|imperador|d.r.a.g.o.n|dragon|tratado|guerra|comandante|barreira|sabotagem|conselho|guilda|governo|ordem/.test(raw)) themes.push("politica");
    if (/fissura|fenda|arcano|portal|anomalia|mana|energia|espiritual|ilus[aã]o|nexus|cicatriz|marca|joia|estrela|ritual|magia|or[aá]culo|profecia/.test(raw)) themes.push("arcano");
    if (/combate|lutar|duelo|atacar|emboscada|esquadr[aã]o|ca[cç]ador|boss|monstro|drag[aã]o|arena|batalha|matilha|l[aâ]mina|espada|veterano|guerreiro|desafio/.test(raw) || (ev?.choices || []).some((c) => c?.questCombat)) themes.push("combate");
    if (/unidade|dinheiro|mercado|suborno|vender|tesouro|roubar|ouro|fortuna|negociar/.test(raw)) themes.push("lucro");
    if (/salvar|inocente|ajudar|proteger|crian[cç]a|vila|sobrevivente|ferido|prisioneiro/.test(raw)) themes.push("inocentes");
    if (/pacto|v[ií]nculo|promessa|reencontro|amigo|companheiro|amor|fam[ií]lia|lar|bar|taverna|mem[oó]ria|descansa/.test(raw)) themes.push("vinculo");
    if (/trabalho|turno|barista|turismo|carreira|fama|show|estrada|viagem|madrugada|noite silenciosa/.test(raw)) themes.push("cotidiano");
    if (!themes.length) themes.push("cotidiano");

    const isWebQuest = /^q\d+_/.test(String(ev?.id || "")) || /quest teia/i.test(String(ev?.npcName || ""));
    const tone = ev?.isNemesisEvent ? "nemesis"
      : isWebQuest ? "webquest"
      : (ev?.isNpcCastEvent || themes.includes("vinculo")) ? "bond"
      : themes.includes("politica") ? "politica"
      : themes.includes("arcano") ? "arcano"
      : "padrao";

    return { themes, isWebQuest, tone };
  }

  // Classifica a intenção moral/tática da escolha feita pelo jogador
  function classifyChoice(ch) {
    const tags = [];
    const t = ch?.temp || {};
    const fx = ch?.effects || {};
    const lbl = String(ch?.label || "").toLowerCase();

    if ((t.compaixao || 0) > 0 || (t.justica || 0) > 0 || /salvar|proteger|ajudar|defender|paz|redenção|redencao/.test(lbl)) tags.push("altruista");
    if ((t.ambicao || 0) >= 2 || ch?.questAbort || /vender|roubar|suborno|mercado negro|trair|lucro/.test(lbl) || (Number(fx.unidades || 0) >= 25 && !(t.compaixao > 0))) tags.push("egoista");
    if ((t.obsessao || 0) >= 2 || /fúria|furia|destruir|matar|romper|hostilidade|força bruta|forca bruta/.test(lbl)) tags.push("implacavel");
    if (ch?._wqBypassMeta || /fugir|recuar|despistar|evitar|sem lutar|ignorar/.test(lbl)) tags.push("evasivo");
    if (ch?.questCombat || /combate real|enfrentar|duelo/.test(lbl)) tags.push("corajoso");
    if (ch?.endgameHook?.bountyAdd > 0 || /cpjaur|resistência|resistencia|dragon/.test(lbl)) tags.push("politico");
    return tags;
  }

  // Matriz de Ideais das 8 Personalidades do Elenco (Colisão BG3)
  const IDEALS = {
    protetor:  { likes: ["altruista", "corajoso"], hates: ["egoista", "implacavel"], label: "Protetor" },
    leal:      { likes: ["altruista", "corajoso"], hates: ["egoista", "evasivo"],    label: "Leal" },
    estoico:   { likes: ["corajoso", "altruista"], hates: ["evasivo"],               label: "Estóico" },
    orgulhoso: { likes: ["corajoso", "implacavel"], hates: ["evasivo"],              label: "Orgulhoso" },
    ambicioso: { likes: ["egoista", "politico"],   hates: ["evasivo"],               label: "Ambicioso" },
    caotico:   { likes: ["politico", "implacavel", "egoista"], hates: [],            label: "Caótico" },
    ironico:   { likes: ["egoista", "politico"],   hates: ["implacavel"],            label: "Irônico" },
    visionario:{ likes: ["politico", "altruista"], hates: ["implacavel"],            label: "Visionário" }
  };

  function buildInnerVoice(state, meta) {
    const s = state?.stats || {};
    const t = state?.temperament || {};
    const topTemp = Object.entries(t).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0];
    const topStat = [
      ["arcanismo", Number(s.arcanismo || 0)],
      ["atletismo", Number(s.atletismo || 0)],
      ["experiencia", Number(s.experiencia || 0)],
      ["vontade", Number(s.vontade || 0)],
      ["amizade", Number(s.amizade || 0)]
    ].sort((a, b) => b[1] - a[1])[0];

    // Se Experiência ou Vontade estiverem muito altos, chance de desmascarar intenções ocultas (estilo Disco Elysium)
    if (Number(s.experiencia || 0) >= 65 && (meta.themes.includes("politica") || meta.themes.includes("lucro")) && Math.random() < 0.45) {
      return {
        speaker: "👁️ Olhar Veterano",
        text: "Repare no que não foi dito — há um interesse escondido por trás dessa proposta. Ninguém oferece algo assim de graça.",
        color: "#93c5fd"
      };
    }

    if (topTemp && (topTemp[1] || 0) >= 3) {
      const k = topTemp[0];
      const lines = {
        obsessao: meta.themes.includes("combate")
          ? "Não recue. Cada confronto evitado hoje cobra juros em sangue amanhã."
          : meta.themes.includes("vinculo")
            ? "Laços aquecem o peito, mas também viram pontos fracos quando a guerra começar."
            : "Há poder escondido nesta cena — tome-o antes que outra mão alcance.",
        ambicao: meta.themes.includes("lucro") || meta.themes.includes("politica")
          ? "Tudo tem preço na Dimensão X. Descubra quem perde mais se você virar o tabuleiro agora."
          : meta.themes.includes("cotidiano")
            ? "Mesmo nos dias comuns existem contatos esperando para ser usados no futuro."
            : "Use este momento como degrau. A história esquece quem jogou seguro.",
        justica: meta.themes.includes("politica") || meta.themes.includes("inocentes")
          ? "Olhe bem quem está pagando a conta aqui. O silêncio sempre favorece quem manda."
          : meta.themes.includes("vinculo")
            ? "Uma promessa feita de verdade vale mais do que qualquer tratado oficial."
            : "Mantenha a linha reta — seus princípios são a única bússola que ainda resta.",
        compaixao: meta.themes.includes("inocentes") || meta.themes.includes("vinculo")
          ? "Você conhece o peso de ser deixado para trás. Não deixe isso acontecer diante dos seus olhos."
          : "Por trás de cada rosto armado existe alguém tentando apenas sobreviver a mais um ano."
      };
      const names = { obsessao: "🔥 Obsessão", ambicao: "👑 Ambição", justica: "⚖️ Justiça", compaixao: "🕊️ Compaixão" };
      if (lines[k]) return { speaker: names[k], text: lines[k], color: "#c4b5fd" };
    }

    if (topStat && topStat[1] >= 35) {
      const statMap = {
        arcanismo:  { label: "✨ Instinto Arcano",  text: "As correntes ao redor vibram de forma irregular — esta cena carrega ecos maiores do que aparenta." },
        atletismo:  { label: "⚔️ Memória Muscular", text: "Seu corpo já mediu distâncias, saídas e ângulos de ataque antes mesmo da conversa terminar." },
        experiencia:{ label: "👁️ Olhar Veterano",   text: "Você já viu padrões parecidos antes. Leia o tom de voz antes de assinar qualquer acordo." },
        vontade:    { label: "🛡️ Vontade Firme",    text: "Sua postura não treme. Quem piscar primeiro aqui entrega o controle da situação." },
        amizade:    { label: "💬 Leitura Humana",   text: "Observe o olhar de quem fala — uma palavra certa abre portas que nenhuma lâmina força." }
      };
      const chosen = statMap[topStat[0]];
      if (chosen) return { speaker: chosen.label, text: chosen.text, color: "#93c5fd" };
    }
    return null;
  }

  function buildCastWhisper(state, meta) {
    const inLobby = state?.phase !== "cycles";
    const cast = (Array.isArray(state?.npcCast) ? state.npcCast : []).filter((m) => {
      if (!m || m.stage < 1 || m.relation === "inimigo") return false;
      if (inLobby) {
        return Boolean(m.joinedLobby) && (state.rivals || []).some((r) => r && r.alive && !r.surrendered && r.name === m.name);
      }
      return true;
    });
    if (!cast.length) return null;
    const member = cast.sort((a, b) => (b.affinity || 0) - (a.affinity || 0))[0];
    if (!member) return null;

    const pid = member.personality?.id || "leal";
    const fMeta = window.MVLife?.LivingWorld?.getFocusMeta?.(state.currentFocus);
    let line = null;

    // 35% de chance de o NPC comentar diretamente o Foco Anual do personagem!
    if (fMeta?.npcHint && Math.random() < 0.35) {
      return {
        speaker: `${member.personality?.icon || "💬"} ${member.name}`,
        text: `${member.name} ${fMeta.npcHint}`,
        color: "#67e8f9"
      };
    }

    if (meta.themes.includes("politica")) {
      line = pid === "protetor" || pid === "leal"
        ? "Cuidado com acordos da CPJAUR. Se as coisas azedarem aqui, eu cubro sua saída."
        : "Política da Dimensão X... se souber jogar, sai dessa mais forte.";
    } else if (meta.themes.includes("combate")) {
      line = pid === "orgulhoso" || pid === "estoico"
        ? "Encare de frente. Recuar agora só vai pesar na sua consciência depois."
        : "Não se arrisque à toa — ainda precisamos estar inteiros quando a guerra chegar.";
    } else if (meta.themes.includes("inocentes") || meta.themes.includes("vinculo")) {
      line = pid === "protetor" || pid === "leal"
        ? "Faça a coisa certa aqui. Eu sei que você não é como eles."
        : "Vínculos custam caro por aqui, mas às vezes são a única coisa que impede alguém de enlouquecer.";
    } else if (meta.themes.includes("lucro") || meta.themes.includes("cotidiano")) {
      line = pid === "ambicioso" || pid === "ironico"
        ? "Se há vantagem na mesa, não deixe cair no colo de quem não merece."
        : "Até nos dias comuns vale prestar atenção em quem está ouvindo a conversa.";
    }
    if (!line) return null;
    return {
      speaker: `${member.personality?.icon || "💬"} ${member.name}`,
      text: `"${line}"`,
      color: "#67e8f9"
    };
  }

  function buildDynamicFraming(state, ev, meta) {
    if (ev?.isPrologue) return "";
    const mem = ensureMemory(state);
    const flags = getFlags(state);
    const activeNems = window.MVLife?.Nemesis?.getActiveList?.(state) || [];

    // Chegada reativa em Quests Teia (lê memória recente + Prólogo)
    if (meta.isWebQuest) {
      if (flags.bg_rebelde_cpjaur && meta.themes.includes("politica")) {
        return "📡 <i>[Eco do seu passado]</i> Sua fama de ter peitado a Nave da CPJAUR já chegou antes de você nesta região.";
      }
      if (activeNems.length && meta.themes.includes("combate")) {
        return `👁️ <i>[Pressão de Nêmesis]</i> Enquanto você avança, a sombra de <b>${activeNems[0].name}</b> ainda paira sobre seus rastros.`;
      }
      if (mem[0]?.summary) {
        return `📜 <i>[Continuidade]</i> Ainda carregando os ecos de quando você <b>${mem[0].summary}</b>, um novo capítulo se abre diante de você.`;
      }
    }

    // Eventos gerais: 45% de chance de framing leve conectando com memória recente ou background
    if (!meta.isWebQuest && !ev?.isNpcCastEvent && !ev?.isNemesisEvent && mem[0]?.summary && Math.random() < 0.45) {
      return `🧭 <i>[Eco da Jornada]</i> Os rumores de quando você <b>${mem[0].summary}</b> mudaram o clima ao seu redor.`;
    }
    return "";
  }

  function maybeInjectReactiveChoice(state, ev, meta) {
    if (isStructuredOrLobbyEvent(state, ev) || meta.isWebQuest) return;
    if ((Number(state.cycle || 0) - Number(state._lastInjectedChoiceCycle || -99)) < 3) return;
    if (!Array.isArray(ev.choices) || ev.choices.length >= 5) return;
    if (ev.choices.some((c) => c?._isReactiveInjected)) return;

    const flags = getFlags(state);
    let injected = null;

    if (meta.themes.includes("politica") && (flags.bg_infiltrado_cpjaur || flags.bg_labia_cpjaur)) {
      injected = {
        label: "🕵️ [Tag: Infiltrado na Nave] Usar jargão interno da CPJAUR para virar a situação a seu favor (+Exp/+Uni)",
        effects: { experiencia: 7, unidades: 14 }, temp: { ambicao: 1 },
        _isReactiveInjected: true,
        log: "Seus conhecimentos dos bastidores da CPJAUR abriram uma brecha que ninguém esperava."
      };
    } else if (meta.themes.includes("combate") && (flags.bg_alfa_colmeia || flags.bg_cacador_colmeia)) {
      injected = {
        label: "🩸 [Tag: Caçador da Colmeia] Impor sua presença de sobrevivente e intimidar o oponente (+Von/+Atl)",
        effects: { vontade: 7, atletismo: 6 }, temp: { obsessao: 1 },
        _isReactiveInjected: true,
        log: "Sua aura forjada no Planeta Colmeia fez o outro lado recuar antes do primeiro golpe."
      };
    } else if (meta.themes.includes("inocentes") && flags.bg_salvador_colmeia) {
      injected = {
        label: "🕊️ [Tag: Salvador da Colmeia] Estender a mão sem cobrar nada em troca (+Ami/+Von)",
        effects: { amizade: 8, vontade: 6 }, temp: { compaixao: 2 },
        _isReactiveInjected: true,
        log: "Mais uma vez você escolheu proteger quem precisava — seu nome ganha respeito genuíno."
      };
    } else if (meta.themes.includes("arcano") && (flags.bg_tocado_portal || flags.bg_centelha_divina)) {
      injected = {
        label: "⚡ [Tag: Tocado pelo Portal] Canalizar a ressonância do Portal Vermelho nesta anomalia (+Arc/+Exp)",
        effects: { arcanismo: 8, experiencia: 6 }, temp: { obsessao: 1 },
        _isReactiveInjected: true,
        log: "A marca carmesim do Portal Vermelho respondeu imediatamente à energia local."
      };
    }

    if (injected) { ev.choices.push(injected); state._lastInjectedChoiceCycle = Number(state.cycle || 0); }
  }

  // =========================================================================
  // GANCHO 1: beforeRenderEvent — Enriquece qualquer evento antes do modal
  // =========================================================================
  function enrichEvent(state, ev) {
    if (!state || !ev || ev._mwEnriched) return ev;
    ev._mwEnriched = true;

    const meta = classifyEvent(ev);
    ev._mwTone = meta.tone;

    // Injeta opção reativa de background em eventos gerais compatíveis
    maybeInjectReactiveChoice(state, ev, meta);
    if (window.MVLife?.WorldPulse?.maybeInjectEpithetChoice) {
      window.MVLife.WorldPulse.maybeInjectEpithetChoice(state, ev, meta);
    }
    if (window.MVLife?.LivingWorld?.maybeInjectRumorChoice) {
      window.MVLife.LivingWorld.maybeInjectRumorChoice(state, ev, meta);
    }

    // Anexa metadados leves em cada escolha para o gancho pós-escolha funcionar sem depender de estado externo
    (ev.choices || []).forEach((c) => {
      if (c && typeof c === "object") {
        c._mwEventMeta = {
          id: ev.id || "",
          title: ev.npcName || "Evento",
          themes: meta.themes,
          isPrologue: Boolean(ev.isPrologue),
          isWebQuest: meta.isWebQuest
        };
      }
    });

    // Framing contextual (abertura narrativa)
    const pulseStrip = (!ev.isPrologue && window.MVLife?.WorldPulse?.buildHudStripHtml) ? window.MVLife.WorldPulse.buildHudStripHtml(state) : "";
    const yearRecap = (!ev.isPrologue && window.MVLife?.LivingWorld?.buildYearRecapLine) ? window.MVLife.LivingWorld.buildYearRecapLine(state, ev, meta) : "";
    const framing = yearRecap || buildDynamicFraming(state, ev, meta);
    ev._mwFramingHtml = pulseStrip + (framing
      ? `<div style="margin:6px 0 10px;padding:7px 10px;border-left:3px solid #38bdf8;background:rgba(15,23,42,0.55);border-radius:0 8px 8px 0;font-size:12.5px;color:#cbd5e1;">${framing}</div>`
      : "");

    // Voz Interna + Sussurro do Elenco (não polui o Prólogo)
    if (!ev.isPrologue) {
      const boxes = [];
      const whisper = (!ev.isNpcCastEvent) ? buildCastWhisper(state, meta) : null;
      const voice = buildInnerVoice(state, meta);
      // Regra editorial anti-poluição: no máximo 1 sussurro por cena (alternando Elenco e Voz Interna)
      if (whisper && (meta.themes.includes("inocentes") || meta.themes.includes("politica") || Math.random() < 0.45)) {
        boxes.push(`<div style="padding:7px 10px;border-radius:8px;background:rgba(8,51,68,0.24);border:1px solid rgba(34,211,238,0.28);font-size:12px;color:#e2e8f0;"><b style="color:${whisper.color};">${whisper.speaker}:</b> ${whisper.text}</div>`);
      } else if (voice) {
        boxes.push(`<div style="padding:7px 10px;border-radius:8px;background:rgba(88,28,135,0.20);border:1px solid rgba(167,139,250,0.28);font-size:12px;color:#e2e8f0;"><b style="color:${voice.color};">${voice.speaker}:</b> <i>${voice.text}</i></div>`);
      }
      ev._mwWhispersHtml = boxes.length
        ? `<div style="display:flex;flex-direction:column;gap:6px;margin:0 0 12px;">${boxes.join("")}</div>`
        : "";
    } else {
      ev._mwWhispersHtml = "";
    }

    return ev;
  }

  // =========================================================================
  // GANCHO 2: afterResolveChoice — Matriz de Colisão (Elenco × Nêmesis × Memória)
  // =========================================================================
  function afterResolveChoice(state, ch) {
    if (!state || !ch) return;
    const evMeta = ch._mwEventMeta || {};
    if (evMeta.isPrologue) return;

    const intentTags = classifyChoice(ch);
    if (!intentTags.length) return;
    if (window.MVLife?.WorldPulse?.onChoiceResolved) {
      window.MVLife.WorldPulse.onChoiceResolved(state, ch, intentTags, evMeta);
    }
    if (window.MVLife?.LivingWorld?.recordBeatAndWorld) {
      window.MVLife.LivingWorld.recordBeatAndWorld(state, ch, intentTags, evMeta);
    }

    // 1) Gravar na Memória Narrativa de curto prazo
    const summaryMap = {
      altruista: "protegeu aliados mesmo sob risco",
      egoista: "colocou lucro e vantagem acima de tudo",
      implacavel: "agiu sem piedade diante de um conflito",
      evasivo: "escapou de um confronto direto",
      corajoso: "encarou o perigo de peito aberto",
      politico: "mexeu no tabuleiro entre CPJAUR e D.R.A.G.O.N."
    };
    const primaryIntent = intentTags[0];
    if (summaryMap[primaryIntent]) {
      pushMemory(state, { intent: primaryIntent, summary: summaryMap[primaryIntent], eventId: evMeta.id });
    }

    // 2) Matriz de Colisão com o Elenco (Aprovação / Desaprovação estilo BG3)
    const cast = Array.isArray(state.npcCast) ? state.npcCast.filter((m) => m && m.stage >= 1) : [];
    const notices = [];
    cast.forEach((member) => {
      const ideal = IDEALS[member.personality?.id || "leal"];
      if (!ideal) return;
      const liked = intentTags.some((tg) => ideal.likes.includes(tg));
      const hated = intentTags.some((tg) => ideal.hates.includes(tg));
      if (!liked && !hated) return;

      // 45% de chance por evento para não virar spam todo ciclo
      if (Math.random() > 0.45) return;

      const delta = hated ? -1 : 1;
      member.affinity = Math.max(-5, Math.min(10, Number(member.affinity || 0) + delta));

      // Sincroniza em worldBonds
      if (Array.isArray(state.worldBonds)) {
        const wb = state.worldBonds.find((b) => b && b.name === member.name);
        if (wb) wb.affinity = member.affinity;
      }

      if (delta > 0) {
        notices.push(`${member.personality?.icon || "✨"} ${member.name} aprovou sua escolha (+1 Afin.)`);
      } else {
        notices.push(`💢 ${member.name} (${ideal.label}) desaprovou sua escolha (-1 Afin.)`);
      }

      // Colisão extrema: se afinidade cair para <= -3, ex-aliado rompe e vira NÊMESIS!
      if (member.affinity <= -3 && member.relation !== "inimigo") {
        member.relation = "inimigo";
        if (window.MVLife?.Nemesis?.registerNemesis) {
          window.MVLife.Nemesis.registerNemesis(state, {
            id: "nem_cast_" + member.id,
            name: member.name,
            icon: member.personality?.icon || "💢",
            source: "cast_betrayal",
            reason: `Suas escolhas colidiram frontalmente com os ideais de ${member.name} (${ideal.label}), transformando o vínculo em ódio.`,
            basePg: 58, baseHp: 170, baseDef: 11
          });
        }
        notices.push(`💀 RUPTURA! ${member.name} rompeu laços e agora é seu NÊMESIS!`);
      }
    });

    // 3) Reação do Nêmesis a atos evasivos (fugir de lutas aumenta a ousadia dele)
    if (intentTags.includes("evasivo") && window.MVLife?.Nemesis?.getActiveList) {
      const activeNems = window.MVLife.Nemesis.getActiveList(state);
      if (activeNems.length && Math.random() < 0.35) {
        const n = pick(activeNems);
        n.lastCycle = Math.max(0, Number(n.lastCycle || 0) - 1); // acelera próxima emboscada
        notices.push(`👁️ ${n.name} farejou sua fuga e se aproximou do seu rastro...`);
      }
    }

    if (notices.length) {
      state.chronicle = state.chronicle || [];
      state.chronicle.push({
        cycle: state.cycle || 0,
        text: `🎭 [Reação do Mundo] ${notices.join(" • ")}`,
        chips: ["Reatividade"]
      });
      window.MVLife?.Epilogue?.showToast?.(notices[0], !notices[0].includes("💢") && !notices[0].includes("💀"));
    }
  }

  return { enrichEvent, afterResolveChoice, classifyEvent, classifyChoice, ensureMemory, isStructuredOrLobbyEvent };
})();
