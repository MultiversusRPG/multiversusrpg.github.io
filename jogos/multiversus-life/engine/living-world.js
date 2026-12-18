function safeSentence(str, maxLen = 145) {
    const clean = String(str || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\(\s*[+\-]?\d+[^)]*\)/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (!clean) return "";
    if (clean.length <= maxLen) return /[.!?…]$/.test(clean) ? clean : clean + ".";
    const cut = clean.slice(0, maxLen);
    const sp = cut.lastIndexOf(" ");
    return (sp > 50 ? cut.slice(0, sp) : cut).trim() + "…";
  }
window.MVLife = window.MVLife || {};

window.MVLife.LivingWorld = (() => {
  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

  function cleanProse(text) {
    return safeSentence(text, 150);
  }

  const FOCUS_NARRATIVES = {
    equilibrado: {
      yearProse: "dividindo os meses entre treino constante, estudo e conversas com os moradores locais",
      npcHint: "nota que você manteve a cabeça fria e o ritmo equilibrado durante todo o ano.",
      moodNudge: "estavel"
    },
    treino_magico: {
      yearProse: "imerso em estudos arcanos até o ar ao seu redor responder ao menor gesto",
      npcHint: "comenta que a pressão arcana em volta de você ficou difícil de ignorar neste último ano.",
      moodNudge: "arcano"
    },
    treino_fisico: {
      yearProse: "levando o corpo ao limite em rotinas exaustivas sob sol e chuva",
      npcHint: "repara nas marcas de treino nas suas mãos e na postura mais firme.",
      moodNudge: "tenso"
    },
    procurar_mestre: {
      yearProse: "seguindo pistas de veteranos e escolas ocultas em busca de técnicas mais refinadas",
      npcHint: "pergunta se a busca por um mestre rendeu o que você procurava este ano.",
      moodNudge: null
    },
    procurar_itens: {
      yearProse: "vasculhando mercados paralelos, ruínas e leilões discretos atrás de relíquias",
      npcHint: "sorri de canto ao ver que você passou o ano garimpando equipamentos raros.",
      moodNudge: null
    },
    amizade: {
      yearProse: "estreitando laços, ouvindo histórias e conquistando confiança nas ruas",
      npcHint: "diz que seu nome passou a ser falado com bem mais respeito por quem convive com você.",
      moodNudge: "estavel"
    },
    socializar: {
      yearProse: "circulando por tavernas, encontros e redes locais para conhecer quem move a região",
      npcHint: "comenta que você virou um rosto conhecido em quase todo canto da região.",
      moodNudge: "estavel"
    },
    trabalhar: {
      yearProse: "cumprindo contratos, turnos pesados e negócios para garantir independência",
      npcHint: "reconhece o esforço silencioso de quem construiu recursos sem depender de ninguém.",
      moodNudge: "estavel"
    },
    descansar: {
      yearProse: "recuperando o fôlego, fechando feridas antigas e observando o mundo de longe",
      npcHint: "observa com alívio que você finalmente tirou um tempo para se recuperar.",
      moodNudge: "estavel"
    },
    explorar: {
      yearProse: "cruzando fronteiras pouco mapeadas e anotando caminhos que poucos ousam trilhar",
      npcHint: "pergunta que tipo de coisa você encontrou nas bordas do continente neste ano.",
      moodNudge: "tenso"
    }
  };

  function getFocusMeta(focusId) {
    const k = String(focusId || "equilibrado").toLowerCase();
    if (FOCUS_NARRATIVES[k]) return FOCUS_NARRATIVES[k];
    if (k.includes("mag") || k.includes("arc")) return FOCUS_NARRATIVES.treino_magico;
    if (k.includes("fis") || k.includes("atl") || k.includes("lut")) return FOCUS_NARRATIVES.treino_fisico;
    if (k.includes("mestr") || k.includes("tec")) return FOCUS_NARRATIVES.procurar_mestre;
    if (k.includes("iten") || k.includes("item") || k.includes("equip")) return FOCUS_NARRATIVES.procurar_itens;
    if (k.includes("trab") || k.includes("din") || k.includes("uni")) return FOCUS_NARRATIVES.trabalhar;
    if (k.includes("desc") || k.includes("sau")) return FOCUS_NARRATIVES.descansar;
    if (k.includes("ami") || k.includes("soc") || k.includes("vinc")) return FOCUS_NARRATIVES.amizade;
    return FOCUS_NARRATIVES.equilibrado;
  }

  const CONTINENT_PROFILES = {
    fissuras: {
      name: "As Fissuras",
      states: { estavel: "fronteira silenciosa", tenso: "fendas em ebulição", vigilancia: "patrulhas da CPJAUR na borda", arcano: "ressonância dimensional alta" }
    },
    cidade_progresso: {
      name: "Cidade do Progresso",
      states: { estavel: "ritmo corporativo tenso", tenso: "toque de recolher nos distritos", vigilancia: "varredura constante de drones", arcano: "surtos na rede subterrânea" }
    },
    continente_negro: {
      name: "Continente Negro",
      states: { estavel: "território selvagem", tenso: "conflito entre clãs locais", vigilancia: "expedições armadas da CPJAUR", arcano: "despertar das ruínas profundas" }
    },
    grecia: {
      name: "Grécia",
      states: { estavel: "calmaria mediterrânea", tenso: "fervor da resistência", vigilancia: "bloqueio naval da CPJAUR", arcano: "presságios antigos" }
    },
    eltoriel: {
      name: "Eltoriel",
      states: { estavel: "brumas serenas", tenso: "fronteira em alerta", vigilancia: "inquisidores da CPJAUR", arcano: "maré arcana intensa" }
    },
    italia: {
      name: "Itália",
      states: { estavel: "trégua entre famílias", tenso: "vendeta nas sombras", vigilancia: "cerco silencioso da CPJAUR", arcano: "relíquias em disputa" }
    },
    kurushimu: {
      name: "Kurushimu",
      states: { estavel: "disciplina silenciosa", tenso: "duelos clandestinos", vigilancia: "fiscalização rigorosa", arcano: "espíritos inquietos" }
    },
    inglaterra: {
      name: "Inglaterra",
      states: { estavel: "névoa silenciosa", tenso: "caçada discreta nas ruas", vigilancia: "agentes infiltrados da CPJAUR", arcano: "anomalias sob a névoa" }
    }
  };

  function getContinentDef(locId) {
    return CONTINENT_PROFILES[locId] || {
      name: "Dimensão X",
      states: { estavel: "equilíbrio frágil", tenso: "clima em ebulição", vigilancia: "vigilância constante", arcano: "pulso do Nexus" }
    };
  }

  function toFirstPersonProse(str) {
    return safeSentence(str, 175)
      .replace(/^Você e /i, "Eu e ")
      .replace(/^Você /i, "Eu ")
      .replace(/\bvocê\b/gi, "eu")
      .replace(/\bsua própria\b/gi, "minha própria")
      .replace(/\bseu próprio\b/gi, "meu próprio")
      .replace(/\bsuas costas\b/gi, "minhas costas");
  }

  function ensureState(state) {
    if (!state) return null;
    state.livingWorld = state.livingWorld || {
      habit: null,
      lastRecapCycle: 0,
      continents: {},
      rumors: [],
      biography: []
    };
    const locId = state.locationId || "dimensao_x";
    if (!state.livingWorld.continents[locId]) {
      state.livingWorld.continents[locId] = { mood: "estavel", heat: 0, events: 0 };
    }
    return state.livingWorld;
  }

  function getContinentMoodLabel(state) {
    const lw = ensureState(state);
    const locId = state?.locationId || "dimensao_x";
    const def = getContinentDef(locId);
    const cur = lw?.continents?.[locId] || { mood: "estavel" };
    return { locName: def.name, moodKey: cur.mood, moodLabel: def.states[cur.mood] || def.states.estavel };
  }

  // Passagem de ano literária conectada ao Foco do Ciclo + Continente Vivo (sem meta-jogo)
  function buildYearRecapLine(state, ev, meta) {
    if (!state || ev?.isPrologue) return "";
    const lw = ensureState(state);
    const cycle = Number(state.cycle || 1);
    const cm = getContinentMoodLabel(state);
    const activeRumor = lw.rumors.find((r) => !r.handled);

    // Chegada especial para Etapa 1 de Quests Teia (Consequência de Chegada)
    if (meta.isWebQuest && /_s1\b/.test(String(ev?.id || ""))) {
      const flags = { ...(state._flags || {}), ...(state.eventDirector?.flags || {}) };
      const bounty = Number(state?.endgame?.bounty || 0);
      if (flags.bg_rebelde_cpjaur || bounty >= 250000) {
        return `<b>Clima em ${cm.locName} (${cm.moodLabel}):</b> Sua fama contra a CPJAUR atraiu atenção — alguém procurou você deliberadamente para este assunto.`;
      }
      if (activeRumor) {
        return `<b>Clima em ${cm.locName} (${cm.moodLabel}):</b> Enquanto corria o boato de que "${activeRumor.text}", um novo fio cruzou seu caminho.`;
      }
      return `<b>Clima em ${cm.locName} (${cm.moodLabel}):</b> Um encontro inesperado muda o rumo deste capítulo.`;
    }

    if (lw.lastRecapCycle === cycle) return "";
    lw.lastRecapCycle = cycle;

    if (activeRumor && Math.random() < 0.35) {
      return `<b>Rumor em ${cm.locName}:</b> Corre o boato de que "${activeRumor.text}".`;
    }
    if (cm.moodKey !== "estavel" && Math.random() < 0.40) {
      return `<b>Cenário em ${cm.locName}:</b> A região vive sob ${cm.moodLabel}.`;
    }
    return "";
  }

  function maybeInjectRumorChoice(state, ev, meta) {
    if (!state || !ev || meta.isWebQuest) return;
    if (window.MVLife?.ReactiveMiddleware?.isStructuredOrLobbyEvent?.(state, ev)) return;
    if ((Number(state.cycle || 0) - Number(state._lastInjectedChoiceCycle || -99)) < 3) return;
    if (!Array.isArray(ev.choices) || ev.choices.length >= 5) return;
    if (ev.choices.some((c) => c?._isRumorChoice)) return;

    const lw = ensureState(state);
    const rum = lw.rumors.find((r) => !r.handled);
    if (!rum || Math.random() > 0.42) return;

    const amb = Number(state?.temperament?.ambicao || 0) + Number(state?.temperament?.obsessao || 0);
    const emp = Number(state?.temperament?.compaixao || 0) + Number(state?.temperament?.justica || 0);
    if (amb >= emp) {
      ev.choices.push({
        label: `🗣️ Alimentar o boato ("${rum.short}") e usar sua fama para impor respeito`,
        effects: { vontade: 7, unidades: 14 },
        temp: { ambicao: 1 },
        endgameHook: { bountyAdd: 35000 },
        _isRumorChoice: true,
        _rumorAction: { id: rum.id, mode: "feed" },
        log: `Você sorriu sem negar o boato — sua reputação cresceu em ${getContinentMoodLabel(state).locName}.`
      });
    } else {
      ev.choices.push({
        label: `⚖️ Desmentir o boato ("${rum.short}") e deixar a verdade falar por si`,
        effects: { amizade: 8, experiencia: 6 },
        temp: { justica: 1 },
        _isRumorChoice: true,
        _rumorAction: { id: rum.id, mode: "deny" },
        log: `Você cortou o boato pela raiz, conquistando respeito sincero de quem ouviu.`
      });
    }
  }

  function recordBeatAndWorld(state, ch, intentTags = [], evMeta = {}) {
    if (!state || evMeta.isPrologue) return;
    const lw = ensureState(state);
    const locId = state.locationId || "dimensao_x";
    const cont = lw.continents[locId] || (lw.continents[locId] = { mood: "estavel", heat: 0, events: 0 });
    cont.events += 1;

    if (ch?._rumorAction) {
      const rum = lw.rumors.find((r) => r.id === ch._rumorAction.id);
      if (rum) rum.handled = ch._rumorAction.mode;
    }

    // Clima do Continente influenciado pela escolha + foco anual
    const fMeta = getFocusMeta(state.currentFocus);
    if (intentTags.includes("politico") || (ch?.endgameHook?.bountyAdd || 0) > 0) {
      cont.mood = "vigilancia";
      cont.heat = Math.min(10, cont.heat + 2);
    } else if (intentTags.includes("implacavel") || intentTags.includes("corajoso")) {
      cont.mood = "tenso";
      cont.heat = Math.min(10, cont.heat + 1);
    } else if ((evMeta.themes || []).includes("arcano") || fMeta.moodNudge === "arcano") {
      cont.mood = "arcano";
    } else if (intentTags.includes("altruista") && cont.heat > 0) {
      cont.heat = Math.max(0, cont.heat - 1);
      if (cont.heat === 0) cont.mood = "estavel";
    }

    // Rumores distorcidos (máx 2 em aberto)
    const openRumors = lw.rumors.filter((r) => !r.handled);
    if (openRumors.length < 2 && Math.random() < 0.28) {
      const rumorPool = {
        evasivo:   { short: "fantasma intocável", text: "você escapou de uma emboscada sem deixar sequer pegadas" },
        egoista:   { short: "mercenario frio",    text: "você negociaria até a própria sombra pelo preço certo" },
        corajoso:  { short: "imparável em duelo", text: "você derrubou oponentes muito acima do seu nível" },
        altruista: { short: "protetor oculto",    text: "você aparece do nada para salvar quem a CPJAUR abandonou" },
        politico:  { short: "agente subversivo",  text: "você está articulando um golpe contra a ordem local" }
      };
      const pickedIntent = intentTags.find((t) => rumorPool[t]);
      if (pickedIntent) {
        const rp = rumorPool[pickedIntent];
        if (!lw.rumors.some((r) => r.short === rp.short)) {
          lw.rumors.unshift({
            id: "rum_" + Date.now() + "_" + Math.floor(Math.random() * 999),
            short: rp.short,
            text: rp.text,
            scope: locId,
            handled: null,
            cycle: Number(state.cycle || 0)
          });
          if (lw.rumors.length > 6) lw.rumors.length = 6;
        }
      }
    }

    // Gravar capítulo literário limpo na Biografia Viva
    const beatMap = {
      altruista: "estender a mão a quem precisava",
      egoista: "colocar sua própria vantagem acima do resto",
      implacavel: "responder com mão pesada a um conflito",
      evasivo: "driblar um confronto perigoso",
      corajoso: "encarar uma ameaça de frente",
      politico: "mexer nas forças entre a CPJAUR e a resistência",
      vinculo: "aprofundar laços com alguém importante",
      cotidiano: "viver um momento raro de rotina na Dimensão X"
    };
    const mainTag = intentTags[0] || (evMeta.themes || [])[0] || "cotidiano";
    const cm = getContinentMoodLabel(state);
    const shortBeat = beatMap[mainTag] || "atravessar um episódio marcante";
    const rawLog = String(ch?.log || "").trim();
    const rawLabel = String(ch?.label || "").replace(/^[^a-zA-ZÀ-ÿ0-9]+/, "").replace(/\[[^\]]*\]/g, "").replace(/\([^)]*\)/g, "").trim();
    const isFragment = /^(você escapou por pouco|você observou as lutas|você e [a-z]+ [a-z]+$)/i.test(rawLog);
    const cleanLog = isFragment ? "" : toFirstPersonProse(rawLog);
    const npcHint = evMeta?.npcName ? String(evMeta.npcName).replace(/\([^)]*\)/g, "").trim() : "";
    let prose = "";
    if (cleanLog && cleanLog.length >= 16) {
      prose = cleanLog;
    } else if (rawLabel && rawLabel.length >= 12) {
      prose = toFirstPersonProse(`Diante de ${npcHint || "um impasse em " + cm.locName}, optei por ${rawLabel.charAt(0).toLowerCase() + rawLabel.slice(1)}.`);
    } else {
      prose = toFirstPersonProse(`Em ${cm.locName}, decidi ${shortBeat}.`);
    }

    // Evita gravar dois capítulos seguidos com o mesmo texto
    if (lw.biography[0]?.text !== prose) {
      lw.biography.unshift({
        cycle: Number(state.cycle || 0),
        age: Number(state.age || state.cycle || 1),
        loc: cm.locName,
        focusProse: fMeta.yearProse,
        shortBeat,
        text: prose
      });
    }
    if (lw.biography.length > 18) lw.biography.length = 18;
  }

  // Síntese literária do Prólogo (zero meta-jogo)
  function buildPrologueProse(state) {
    const p = state?.prologue?.profile;
    if (!p) return "Sua história na Dimensão X começou em meio aos estilhaços do Reset e à travessia pelo Portal Vermelho.";
    const parts = [];
    if (p.resetStance === "protetor") parts.push("Quando o Reset apagou seu antigo mundo, seu último impulso foi tentar salvar alguém próximo.");
    else if (p.resetStance === "estrategista") parts.push("Diante do Reset, você manteve o olhar frio e memorizou as rachaduras do colapso.");
    else parts.push("Quando tudo ruiu no Reset, você se recusou a abaixar a cabeça diante do fim.");

    if (p.cpjaurStance === "rebelde") parts.push("Interceptado por uma nave da CPJAUR após o Portal Vermelho, você reagiu à contenção e gravou seu rosto como inimigo.");
    else if (p.cpjaurStance === "infiltrado") parts.push("A bordo da nave da CPJAUR, fingiu submissão enquanto decorava rotas e códigos.");
    else if (p.cpjaurStance === "cooperou") parts.push("Na triagem da nave da CPJAUR, negociou calma para ganhar tempo e espaço.");

    if (p.hiveOutcome === "salvador") parts.push("Despejado no Planeta Colmeia, recusou-se a deixar outro prisioneiro para trás na fuga.");
    else if (p.hiveOutcome === "saqueador") parts.push("Nos túneis do Planeta Colmeia, arrancou suprimentos de cápsulas perdidas antes do enxame fechar o caminho.");
    else if (p.hiveOutcome === "cacador") parts.push("Abriu saída do Planeta Colmeia enfrentando as sentinelas de frente.");

    return parts.join(" ");
  }

  // Modal do Diário — Full Interpretativo (leitura corrida de livro, sem números nem tags)
  function repairOldDiaryLine(b) {
    const raw = String(b?.text || "").trim();
    const looksBroken = /impre\s+ão|encontra\)|Coman\)|\(-\d+\s+Saú\)|procura$|aproximaram$|ain$/i.test(raw) || raw.length < 14;
    if (looksBroken) {
      const loc = b?.loc || "Dimensão X";
      const beat = b?.shortBeat || "atravessar um episódio marcante";
      return toFirstPersonProse(`Em ${loc}, decidi ${beat}.`);
    }
    return toFirstPersonProse(raw);
  }

  function buildDiaryInnerHtml(state) {
    if (!state) return "";
    const lw = ensureState(state);
    const cm = getContinentMoodLabel(state);
    const bioChron = lw.biography.slice().reverse();
    const cast = (Array.isArray(state.npcCast) ? state.npcCast : []).filter((m) => m && m.stage > 0);
    const nems = (Array.isArray(state.nemeses) ? state.nemeses : []);
    const eps = state?.worldPulse?.epithets || [];

    const chaptersHtml = bioChron.length
      ? bioChron.map((b, i) => `
          <div style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid rgba(148,163,184,0.12);">
            <div style="font-size:11.5px;letter-spacing:.05em;color:#93c5fd;margin-bottom:4px;">CAPÍTULO ${i + 1} • AOS ${b.age} ANOS EM ${String(b.loc || "DIMENSÃO X").toUpperCase()}</div>
            <p style="margin:0;font-size:14px;line-height:1.7;color:#e2e8f0;font-family:Georgia,serif;">Naquele ano, passei os meses ${b.focusProse}. ${repairOldDiaryLine(b)}</p>
          </div>`).join("")
      : '<p style="font-size:14px;line-height:1.7;color:#94a3b8;font-family:Georgia,serif;font-style:italic;">As primeiras páginas ainda estão frescas. Os próximos anos na Dimensão X logo preencherão este caderno.</p>';

    const peopleLines = [];
    cast.forEach((m) => {
      const relMap = { romance: "tornou-se alguém por quem vale a pena atravessar qualquer guerra", amigo: "provou ser um laço raro e leal em um mundo hostil", rival: "acendeu uma rivalidade que me empurra para mais longe", inimigo: "virou uma ferida aberta que dificilmente vai cicatrizar" };
      peopleLines.push(`<p style="margin:0 0 8px;font-size:13.5px;line-height:1.65;color:#e2e8f0;font-family:Georgia,serif;"><b>${m.name}</b> — ${relMap[m.relation] || "cruzou meu caminho e deixou uma marca silenciosa"}.</p>`);
    });
    nems.forEach((n) => {
      const st = n.truced ? "acabou selando uma trégua improvável comigo" : (!n.alive ? "ficou para trás quando encerrei nossa dívida de sangue" : "ainda me caça pelas sombras com rancor");
      peopleLines.push(`<p style="margin:0 0 8px;font-size:13.5px;line-height:1.65;color:#fecaca;font-family:Georgia,serif;"><b>${n.name}</b> — ${st}.</p>`);
    });

    const epText = eps.length ? `Por onde passo, já começam a me chamar de <i>${eps.map((e) => e.title).join(", ")}</i>.` : "";
    const rumText = lw.rumors.length ? `Pelas ruas de ${cm.locName}, ainda sussurram que "${lw.rumors[0].text}".` : "";

    return `
      <div style="margin-bottom:18px;">
        <div style="font-size:11.5px;letter-spacing:.08em;color:#a5b4fc;font-weight:700;margin-bottom:6px;">PRÓLOGO — A TRAVESSIA</div>
        <p style="margin:0;font-size:14px;line-height:1.75;color:#cbd5e1;font-family:Georgia,serif;">${buildPrologueProse(state)}</p>
      </div>
      <div style="margin-bottom:18px;">
        <div style="font-size:11.5px;letter-spacing:.08em;color:#a5b4fc;font-weight:700;margin-bottom:8px;">CRÔNICA DOS ANOS</div>
        ${chaptersHtml}
      </div>
      ${peopleLines.length ? `<div style="margin-bottom:16px;"><div style="font-size:11.5px;letter-spacing:.08em;color:#67e8f9;font-weight:700;margin-bottom:6px;">ROSTOS NO CAMINHO</div>${peopleLines.join("")}</div>` : ""}
      ${(epText || rumText) ? `<div style="padding-top:10px;border-top:1px solid rgba(148,163,184,0.16);font-size:13.5px;line-height:1.65;color:#fde68a;font-family:Georgia,serif;">${epText} ${rumText}</div>` : ""}
    `;
  }

  function openDiaryModal(state) {
    if (!state) return;
    const old = document.getElementById("mv-diary-modal");
    if (old) old.remove();

    const lw = ensureState(state);
    const cm = getContinentMoodLabel(state);
    const bioChron = lw.biography.slice().reverse();
    const cast = (Array.isArray(state.npcCast) ? state.npcCast : []).filter((m) => m && m.stage > 0);
    const nems = (Array.isArray(state.nemeses) ? state.nemeses : []);
    const eps = state?.worldPulse?.epithets || [];

    const chaptersHtml = bioChron.length
      ? bioChron.map((b, i) => `
          <div style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid rgba(148,163,184,0.12);">
            <div style="font-size:11.5px;letter-spacing:.05em;color:#93c5fd;margin-bottom:4px;">CAPÍTULO ${i + 1} • AOS ${b.age} ANOS EM ${String(b.loc || "DIMENSÃO X").toUpperCase()}</div>
            <p style="margin:0;font-size:14px;line-height:1.7;color:#e2e8f0;font-family:Georgia,serif;">
              Naquele ano, passei os meses ${b.focusProse}. ${b.text}
            </p>
          </div>`).join("")
      : '<p style="font-size:14px;line-height:1.7;color:#94a3b8;font-family:Georgia,serif;font-style:italic;">As primeiras páginas ainda estão frescas. Os próximos anos na Dimensão X logo preencherão este caderno.</p>';

    const peopleLines = [];
    cast.forEach((m) => {
      const relMap = {
        romance: "tornou-se alguém por quem vale a pena atravessar qualquer guerra",
        amigo: "provou ser um laço raro e leal em um mundo hostil",
        rival: "acendeu uma rivalidade que me empurra para mais longe",
        inimigo: "virou uma ferida aberta que dificilmente vai cicatrizar"
      };
      peopleLines.push(`<p style="margin:0 0 8px;font-size:13.5px;line-height:1.65;color:#e2e8f0;font-family:Georgia,serif;"><b>${m.name}</b> — ${relMap[m.relation] || "cruzou meu caminho e deixou uma marca silenciosa"}.</p>`);
    });
    nems.forEach((n) => {
      const st = n.truced ? "acabou selando uma trégua improvável comigo" : (!n.alive ? "ficou para trás quando encerrei nossa dívida de sangue" : "ainda me caça pelas sombras com rancor");
      peopleLines.push(`<p style="margin:0 0 8px;font-size:13.5px;line-height:1.65;color:#fecaca;font-family:Georgia,serif;"><b>${n.name}</b> — ${st}.</p>`);
    });

    const epText = eps.length
      ? `Por onde passo, já começam a me chamar de <i>${eps.map((e) => e.title).join(", ")}</i>.`
      : "";
    const rumText = lw.rumors.length
      ? `Pelas ruas de ${cm.locName}, ainda sussurram que "${lw.rumors[0].text}".`
      : "";

    const modal = document.createElement("div");
    modal.id = "mv-diary-modal";
    modal.style.cssText = "position:fixed;inset:0;z-index:10070;background:rgba(6,8,15,0.9);display:flex;align-items:center;justify-content:center;padding:18px;";
    modal.innerHTML = `
      <div style="max-width:680px;width:100%;max-height:88vh;overflow:auto;background:linear-gradient(180deg,#121726,#0c101b);border:1px solid rgba(148,163,184,0.3);border-radius:14px;padding:24px 26px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;border-bottom:1px solid rgba(148,163,184,0.18);padding-bottom:12px;">
          <div>
            <div style="font-size:11px;letter-spacing:.12em;color:#fde68a;font-weight:700;">DIÁRIO PESSOAL • DIMENSÃO X</div>
            <h2 style="margin:4px 0 0;font-family:Georgia,serif;font-size:21px;font-weight:700;color:#f8fafc;">As Memórias de ${state.name || "Viajante"}</h2>
          </div>
          <button type="button" id="btn-close-diary" class="btn" style="padding:6px 12px;">Fechar ✕</button>
        </div>

        <div style="margin-bottom:18px;">
          <div style="font-size:11.5px;letter-spacing:.08em;color:#a5b4fc;font-weight:700;margin-bottom:6px;">PRÓLOGO — A TRAVESSIA</div>
          <p style="margin:0;font-size:14px;line-height:1.75;color:#cbd5e1;font-family:Georgia,serif;">${buildPrologueProse(state)}</p>
        </div>

        <div style="margin-bottom:18px;">
          <div style="font-size:11.5px;letter-spacing:.08em;color:#a5b4fc;font-weight:700;margin-bottom:8px;">CRÔNICA DOS ANOS</div>
          ${chaptersHtml}
        </div>

        ${peopleLines.length ? `
          <div style="margin-bottom:16px;">
            <div style="font-size:11.5px;letter-spacing:.08em;color:#67e8f9;font-weight:700;margin-bottom:6px;">ROSTOS NO CAMINHO</div>
            ${peopleLines.join("")}
          </div>` : ""}

        ${(epText || rumText) ? `
          <div style="padding-top:10px;border-top:1px solid rgba(148,163,184,0.16);font-size:13.5px;line-height:1.65;color:#fde68a;font-family:Georgia,serif;">
            ${epText} ${rumText}
          </div>` : ""}
      </div>`;

    document.body.appendChild(modal);
    modal.querySelector("#btn-close-diary")?.addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (ev) => { if (ev.target === modal) modal.remove(); });
  }

  // Botão flutuante discreto e limpo "📖 Diário" durante a run ativa
  function syncDiaryButton(state) {
    const existing = document.getElementById("mv-diary-fab");
    const inMenu = Boolean(document.body?.classList?.contains("in-title-menu"));
    const runPane = document.getElementById("pane-run") || document.getElementById("pane-play");
    const outsideRun = inMenu || (runPane && !runPane.classList.contains("active"));
    if (!state || !state.name || outsideRun) {
      if (existing) existing.remove();
      return;
    }
    let btn = existing;
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "mv-diary-fab";
      btn.type = "button";
      btn.style.cssText = "position:fixed;bottom:16px;left:16px;z-index:9900;padding:8px 14px;border-radius:999px;border:1px solid rgba(250,204,21,0.45);background:rgba(15,23,42,0.92);color:#fef08a;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.45);backdrop-filter:blur(6px);";
      document.body.appendChild(btn);
    }
    const pendLvl = Number(state?.pendingLevelUps || 0);
    btn.textContent = pendLvl > 0 ? `🌟 Ficha & Diário (+${pendLvl} Nv!)` : `📜 Ficha & Diário (Nv.${state?.lobbyLevel || 1})`;
    btn.style.borderColor = pendLvl > 0 ? "#4ade80" : "rgba(250,204,21,0.45)";
    btn.onclick = () => window.MVLife?.CharacterSheet?.openSheetModal ? window.MVLife.CharacterSheet.openSheetModal(state, "sheet") : openDiaryModal(state);
  }

  function buildBiographyEpilogueHtml(state) {
    const lw = ensureState(state);
    if (!lw || (!lw.biography.length && !lw.rumors.length)) return "";
    const bioItems = lw.biography.slice(0, 5).reverse().map((b) =>
      `<div style="font-size:12.5px;color:#e2e8f0;padding:5px 0;border-bottom:1px solid rgba(148,163,184,0.12);font-family:Georgia,serif;line-height:1.55;">
        <b style="color:#93c5fd;">Aos ${b.age} anos (${b.loc}):</b> ${repairOldDiaryLine(b)}
      </div>`
    ).join("");

    const rumItems = lw.rumors.slice(0, 3).map((r) => {
      const status = r.handled === "feed" ? "alimentado por você" : r.handled === "deny" ? "desmentido" : "ainda circula";
      return `<div style="font-size:12px;color:#cbd5e1;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">
        🗣️ <i>"${r.text}"</i> <span style="color:#94a3b8;">(${status})</span>
      </div>`;
    }).join("");

    const cm = getContinentMoodLabel(state);
    return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin:12px 0;">
      <div class="ca-box" style="border-color:rgba(147,197,253,0.35);">
        <div class="ca-title" style="color:#93c5fd;">📖 DIÁRIO DA VIDA • CAPÍTULOS FINAIS</div>
        ${bioItems || '<div style="font-size:12px;color:#94a3b8;">Sua trajetória foi breve, mas deixou marcas.</div>'}
      </div>
      <div class="ca-box" style="border-color:rgba(192,132,252,0.35);">
        <div class="ca-title" style="color:#d8b4fe;">🌍 MUNDO VIVO &amp; RUMORES (${cm.locName})</div>
        <div style="font-size:12px;color:#e2e8f0;margin-bottom:6px;">Clima da região: <b style="color:#fde68a;">${cm.moodLabel}</b></div>
        ${rumItems || '<div style="font-size:12px;color:#94a3b8;">Você atravessou o continente sem gerar boatos distorcidos.</div>'}
      </div>
    </div>`;
  }

  return {
    ensureState, getFocusMeta, getContinentMoodLabel, buildYearRecapLine,
    maybeInjectRumorChoice, recordBeatAndWorld, buildDiaryInnerHtml, openDiaryModal, syncDiaryButton,
    buildBiographyEpilogueHtml
  };
})();
