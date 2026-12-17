window.MVLife = window.MVLife || {};

window.MVLife.LivingWorld = (() => {
  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

  const CONTINENT_PROFILES = {
    fissuras: {
      name: "As Fissuras",
      vibe: "fendas de energia crua e abrigos improvisados",
      habits: [
        "mapeando fendas instáveis antes do amanhecer",
        "trocando peças raras com contrabandistas da fronteira",
        "testando seus limites sob tempestades de estática dimensional"
      ],
      states: {
        estavel: "Fronteira Silenciosa",
        tenso: "Fendas em Ebulição",
        vigilancia: "Patrulhas da CPJAUR na Borda",
        arcano: "Ressonância Dimensional Alta"
      }
    },
    cidade_progresso: {
      name: "Cidade do Progresso",
      vibe: "torres de neon, drones e becos das Backstreets",
      habits: [
        "decifrando transmissões nos telhados úmidos da metrópole",
        "negociando favores discretos no mercado paralelo",
        "evitando os refletores dos drones de vigilância noturna"
      ],
      states: {
        estavel: "Ritmo Corporativo",
        tenso: "Toque de Recolher nos Distritos",
        vigilancia: "Varredura Total de Drones",
        arcano: "Surtos na Rede Subterrânea"
      }
    },
    continente_negro: {
      name: "Continente Negro",
      vibe: "selvas indomáveis e territórios de caça",
      habits: [
        "rastreando predadores nas trilhas fechadas da mata",
        "afiando seus reflexos ao ar livre longe de qualquer muralha",
        "ouvindo histórias antigas ao redor das fogueiras dos clãs"
      ],
      states: {
        estavel: "Território Selvagem",
        tenso: "Guerra entre Clãs Locais",
        vigilancia: "Expedições Armadas da CPJAUR",
        arcano: "Despertar das Ruínas Profundas"
      }
    },
    grecia: {
      name: "Grécia",
      vibe: "ruínas antigas, portos e ecos da resistência",
      habits: [
        "treinando entre colunas antigas sob o vento do mar",
        "escutando sussurros da D.R.A.G.O.N. nas tavernas portuárias",
        "estudando inscrições de guerreiros esquecidos"
      ],
      states: {
        estavel: "Calmaria Mediterrânea",
        tenso: "Fervor da Resistência",
        vigilancia: "Bloqueio Naval da CPJAUR",
        arcano: "Presságios do Oráculo"
      }
    },
    eltoriel: {
      name: "Eltoriel",
      vibe: "brumas arcanas e círculos de guardiões",
      habits: [
        "meditando sob a névoa densa de Eltoriel",
        "trocando estudos com arcanistas reservados",
        "patrulhando os limites silenciosos das florestas"
      ],
      states: {
        estavel: "Brumas Serenas",
        tenso: "Fronteira em Alerta",
        vigilancia: "Inquisidores da CPJAUR",
        arcano: "Maré Arcana Intensa"
      }
    },
    italia: {
      name: "Itália",
      vibe: "vielas históricas, acordos à meia-luz e famílias rivais",
      habits: [
        "observando jogos de influência nos cafés antigos",
        "mantendo contatos discretos entre as famílias locais",
        "caminhando pelas vielas sempre atento às sombras"
      ],
      states: {
        estavel: "Trégua entre Famílias",
        tenso: "Vendeta nas Sombras",
        vigilancia: "Cerco Silencioso da CPJAUR",
        arcano: "Relíquias em Disputa"
      }
    },
    kurushimu: {
      name: "Kurushimu",
      vibe: "dojôs ocultos, aço e disciplina implacável",
      habits: [
        "repetindo movimentos até o corpo agir por puro instinto",
        "buscando adversários discretos nos pátios de treino",
        "guardando silêncio enquanto estuda a postura dos locais"
      ],
      states: {
        estavel: "Disciplina Rígida",
        tenso: "Duelos Clandestinos",
        vigilancia: "Fiscalização de Facções",
        arcano: "Espíritos Inquietos"
      }
    },
    inglaterra: {
      name: "Inglaterra",
      vibe: "névoa fria, sociedades discretas e mistérios",
      habits: [
        "cruzando informações em bibliotecas e becos enevoados",
        "acompanhando rastros sutis deixados por agentes ocultos",
        "mantendo perfil baixo enquanto lê o clima político"
      ],
      states: {
        estavel: "Névoa Silenciosa",
        tenso: "Caçada Discreta nas Ruas",
        vigilancia: "Agentes da CPJAUR Infiltrados",
        arcano: "Anomalias sob a Névoa"
      }
    }
  };

  function getContinentDef(locId) {
    return CONTINENT_PROFILES[locId] || {
      name: "Dimensão X",
      vibe: "fronteiras mutáveis do continente",
      habits: ["adaptando sua rotina ao ritmo imprevisível da Dimensão X"],
      states: { estavel: "Equilíbrio Frágil", tenso: "Clima em Ebulição", vigilancia: "Vigilância CPJAUR", arcano: "Pulso do Nexus" }
    };
  }

  function ensureState(state) {
    if (!state) return null;
    state.livingWorld = state.livingWorld || {
      habit: null,
      lastRecapCycle: 0,
      continents: {}, // { locId: { mood: "estavel"|"tenso"|"vigilancia"|"arcano", heat: 0, events: 0 } }
      rumors: [],     // [{ id, text, truth, scope, handled, cycle }]
      biography: []   // [{ cycle, age, loc, text }]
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

  function pickCurrentHabit(state) {
    const lw = ensureState(state);
    const def = getContinentDef(state?.locationId);
    const s = state?.stats || {};
    const top = [
      ["arcanismo", Number(s.arcanismo || 0), "estudando correntes arcanas e anomalias no tempo livre"],
      ["atletismo", Number(s.atletismo || 0), "mantendo uma rotina dura de treino físico todo dia"],
      ["experiencia", Number(s.experiencia || 0), "anotando padrões, rotas e segredos da região"],
      ["amizade", Number(s.amizade || 0), "cultivando contatos e ouvindo as histórias dos moradores"],
      ["vontade", Number(s.vontade || 0), "forjando disciplina mental para não quebrar sob pressão"]
    ].sort((a, b) => b[1] - a[1])[0];

    if (!lw.habit || Math.random() < 0.35) {
      lw.habit = (Math.random() < 0.55 && def.habits.length) ? pick(def.habits) : top[2];
    }
    return lw.habit;
  }

  // Gera 1 frase editorial limpa de passagem de ano + clima do continente (sem poluir)
  function buildYearRecapLine(state, ev, meta) {
    if (!state || ev?.isPrologue) return "";
    const lw = ensureState(state);
    const cycle = Number(state.cycle || 1);
    const cm = getContinentMoodLabel(state);
    const habit = pickCurrentHabit(state);
    const lastBio = lw.biography[0];
    const activeRumor = lw.rumors.find((r) => !r.handled);

    // Chegada especial para Etapa 1 de Quests Teia (Consequência de Chegada)
    if (meta.isWebQuest && /_s1/.test(String(ev?.id || ""))) {
      const flags = { ...(state._flags || {}), ...(state.eventDirector?.flags || {}) };
      const bounty = Number(state?.endgame?.bounty || 0);
      if (flags.bg_rebelde_cpjaur || bounty >= 250000) {
        return `<b>Ano ${cycle} • ${cm.locName} (${cm.moodLabel}):</b> Sua fama contra a CPJAUR atraiu olhares — alguém procurou você deliberadamente para este assunto.`;
      }
      if (activeRumor) {
        return `<b>Ano ${cycle} • ${cm.locName} (${cm.moodLabel}):</b> Enquanto corria o boato de que <i>"${activeRumor.text}"</i>, um novo fio do destino cruzou seu caminho.`;
      }
      return `<b>Ano ${cycle} • ${cm.locName} (${cm.moodLabel}):</b> Entre meses ${habit}, um encontro incomum muda o rumo deste ano.`;
    }

    // Para eventos normais: alterna entre recapitulação de hábito/ano, rumor ou último capítulo da biografia
    if (lw.lastRecapCycle === cycle) return "";
    lw.lastRecapCycle = cycle;

    if (activeRumor && Math.random() < 0.35) {
      return `<b>Ano ${cycle} • ${cm.locName} (${cm.moodLabel}):</b> Pelas ruas corre o boato de que <i>"${activeRumor.text}"</i>.`;
    }
    if (lastBio && Math.random() < 0.40) {
      return `<b>Ano ${cycle} • ${cm.locName}:</b> Depois de ${lastBio.shortBeat}, você passou os últimos meses ${habit}.`;
    }
    return `<b>Ano ${cycle} • ${cm.locName} (${cm.moodLabel}):</b> Você passou este ano ${habit}, até que algo quebrou a rotina.`;
  }

  // Injeta 1 escolha de Rumor (Alimentar Boato vs Desmentir) quando há boato ativo
  function maybeInjectRumorChoice(state, ev, meta) {
    if (!state || !ev || ev.isPrologue || ev.isNemesisEvent || meta.isWebQuest) return;
    if (!Array.isArray(ev.choices) || ev.choices.length >= 5) return;
    if (ev.choices.some((c) => c?._isRumorChoice)) return;

    const lw = ensureState(state);
    const rum = lw.rumors.find((r) => !r.handled);
    if (!rum || Math.random() > 0.45) return;

    // Decide oferecer a reação mais aderente ao temperamento (sem lotar de botões)
    const amb = Number(state?.temperament?.ambicao || 0) + Number(state?.temperament?.obsessao || 0);
    const emp = Number(state?.temperament?.compaixao || 0) + Number(state?.temperament?.justica || 0);
    if (amb >= emp) {
      ev.choices.push({
        label: `🗣️ [Rumor] Alimentar o boato ("${rum.short}") para impor respeito (+Von/+Uni • +Cartaz)`,
        effects: { vontade: 7, unidades: 14 },
        temp: { ambicao: 1 },
        endgameHook: { bountyAdd: 35000 },
        _isRumorChoice: true,
        _rumorAction: { id: rum.id, mode: "feed" },
        log: `Você sorriu sem negar o boato — sua reputação distorcida cresceu em ${getContinentMoodLabel(state).locName}!`
      });
    } else {
      ev.choices.push({
        label: `⚖️ [Rumor] Desmentir o boato ("${rum.short}") e esclarecer a verdade (+Ami/+Exp)`,
        effects: { amizade: 8, experiencia: 6 },
        temp: { justica: 1 },
        _isRumorChoice: true,
        _rumorAction: { id: rum.id, mode: "deny" },
        log: `Você cortou o boato pela raiz, conquistando respeito genuíno de quem ouviu.`
      });
    }
  }

  // Registra capítulo na Biografia Viva, evolui o Continente e cria/resolve Rumores
  function recordBeatAndWorld(state, ch, intentTags = [], evMeta = {}) {
    if (!state || evMeta.isPrologue) return;
    const lw = ensureState(state);
    const locId = state.locationId || "dimensao_x";
    const cont = lw.continents[locId] || (lw.continents[locId] = { mood: "estavel", heat: 0, events: 0 });
    cont.events += 1;

    // 1) Resolver ação de rumor se foi escolhida
    if (ch?._rumorAction) {
      const rum = lw.rumors.find((r) => r.id === ch._rumorAction.id);
      if (rum) {
        rum.handled = ch._rumorAction.mode;
      }
    }

    // 2) Evoluir Clima do Continente Vivo
    if (intentTags.includes("politico") || (ch?.endgameHook?.bountyAdd || 0) > 0) {
      cont.mood = "vigilancia";
      cont.heat = Math.min(10, cont.heat + 2);
    } else if (intentTags.includes("implacavel") || intentTags.includes("corajoso")) {
      cont.mood = "tenso";
      cont.heat = Math.min(10, cont.heat + 1);
    } else if ((evMeta.themes || []).includes("arcano")) {
      cont.mood = "arcano";
    } else if (intentTags.includes("altruista") && cont.heat > 0) {
      cont.heat = Math.max(0, cont.heat - 1);
      if (cont.heat === 0) cont.mood = "estavel";
    }

    // 3) Gerar Rumor Distorcido (no máximo 2 ativos não tratados para manter foco)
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

    // 4) Gravar capítulo curto na Biografia Viva
    const beatMap = {
      altruista: "defender quem precisava de ajuda",
      egoista: "priorizar lucro e vantagem própria",
      implacavel: "responder com mão pesada a um conflito",
      evasivo: "driblar um confronto arriscado",
      corajoso: "encarar uma ameaça de frente",
      politico: "mexer nas forças entre CPJAUR e D.R.A.G.O.N."
    };
    const mainTag = intentTags[0];
    if (mainTag && beatMap[mainTag]) {
      const cm = getContinentMoodLabel(state);
      const shortBeat = beatMap[mainTag];
      const logLine = ch?.log ? String(ch.log).replace(/<[^>]+>/g, "").slice(0, 110) : shortBeat;
      lw.biography.unshift({
        cycle: Number(state.cycle || 0),
        age: Number(state.age || 0),
        loc: cm.locName,
        shortBeat,
        text: logLine
      });
      if (lw.biography.length > 12) lw.biography.length = 12;
    }
  }

  function buildBiographyEpilogueHtml(state) {
    const lw = ensureState(state);
    if (!lw || (!lw.biography.length && !lw.rumors.length)) return "";
    const bioItems = lw.biography.slice(0, 5).reverse().map((b) =>
      `<div style="font-size:12px;color:#e2e8f0;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">
        <b style="color:#93c5fd;">Ano ${b.cycle} (${b.loc}):</b> ${b.text}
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
        <div class="ca-title" style="color:#93c5fd;">📖 BIOGRAFIA VIVA • MARCOS DA JORNADA</div>
        ${bioItems || '<div style="font-size:12px;color:#94a3b8;">Sua trajetória foi breve, mas deixou marcas.</div>'}
      </div>
      <div class="ca-box" style="border-color:rgba(192,132,252,0.35);">
        <div class="ca-title" style="color:#d8b4fe;">🌍 MUNDO VIVO &amp; RUMORES (${cm.locName})</div>
        <div style="font-size:12px;color:#e2e8f0;margin-bottom:6px;">Estado atual da região: <b style="color:#fde68a;">${cm.moodLabel}</b></div>
        ${rumItems || '<div style="font-size:12px;color:#94a3b8;">Você atravessou o continente sem gerar boatos distorcidos.</div>'}
      </div>
    </div>`;
  }

  return {
    ensureState, getContinentMoodLabel, buildYearRecapLine,
    maybeInjectRumorChoice, recordBeatAndWorld, buildBiographyEpilogueHtml
  };
})();
