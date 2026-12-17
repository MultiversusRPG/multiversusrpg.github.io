window.MVLife = window.MVLife || {};

window.MVLife.WorldPulse = (() => {
  const EPITHET_DEFS = [
    { id: "ep_fantasma",        icon: "🌫️", title: "O Fantasma",             desc: "Sobreviveu driblando confrontos diretos e desaparecendo nas sombras." },
    { id: "ep_inimigo_publico", icon: "🚨", title: "Inimigo Público",         desc: "Seu rosto domina os cartazes de procurado da CPJAUR." },
    { id: "ep_cicatriz_ferro",  icon: "🩸", title: "Cicatriz-de-Ferro",       desc: "Encarou a morte de frente e seguiu de pé." },
    { id: "ep_quebrador",       icon: "🗡️", title: "Quebrador de Juramentos", desc: "Colocou ambição e sobrevivência acima de qualquer laço." },
    { id: "ep_escudo_dimx",     icon: "🛡️", title: "Escudo da Dimensão X",    desc: "Tornou-se símbolo de proteção para quem não tinha defesa." },
    { id: "ep_cacador_lendas",  icon: "💀", title: "Caçador de Lendas",       desc: "Derrubou ameaças lendárias e arqui-inimigos sem recuar." },
    { id: "ep_tocado_fenda",    icon: "🌌", title: "Tocado pela Fenda",       desc: "Sua assinatura energética vibra em sintonia com o Nexus." }
  ];

  const CLOCK_DEFS = {
    cpjaur_siege: {
      id: "cpjaur_siege",
      icon: "🚨",
      name: "Cerco da CPJAUR",
      max: 6,
      color: "#f87171",
      climaxFlag: "clock_cpjaur_martial_law",
      climaxTitle: "Lei Marcial da CPJAUR",
      climaxDesc: "O cerco fechou: patrulhas da CPJAUR declararam alerta máximo nos continentes e reforçaram o monitoramento do Lobby."
    },
    dragon_offensive: {
      id: "dragon_offensive",
      icon: "🦅",
      name: "Ofensiva D.R.A.G.O.N.",
      max: 6,
      color: "#38bdf8",
      climaxFlag: "clock_dragon_uprising",
      climaxTitle: "Levante da Resistência",
      climaxDesc: "A D.R.A.G.O.N. coordenou células rebeldes em múltiplos continentes, abrindo brechas estratégicas até a entrada do Lobby."
    },
    rift_instability: {
      id: "rift_instability",
      icon: "🌌",
      name: "Instabilidade das Fissuras",
      max: 6,
      color: "#c084fc",
      climaxFlag: "clock_rift_storm",
      climaxTitle: "Tempestade do Nexus",
      climaxDesc: "As fissuras dimensionais transbordaram energia bruta, alterando anomalias e despertando ecos do Multiverso."
    }
  };

  function ensureState(state) {
    if (!state) return null;
    state.worldPulse = state.worldPulse || {
      epithets: [],       // [{ id, icon, title, desc, cycle }]
      activeEpithet: null,
      counters: { altruista: 0, egoista: 0, implacavel: 0, evasivo: 0, corajoso: 0, politico: 0, arcano: 0 },
      clocks: {
        cpjaur_siege:     { value: 0, triggered: false },
        dragon_offensive: { value: 0, triggered: false },
        rift_instability: { value: 0, triggered: false }
      }
    };
    state.worldPulse.counters = state.worldPulse.counters || {};
    state.worldPulse.clocks = state.worldPulse.clocks || {
      cpjaur_siege:     { value: 0, triggered: false },
      dragon_offensive: { value: 0, triggered: false },
      rift_instability: { value: 0, triggered: false }
    };
    return state.worldPulse;
  }

  function grantEpithet(state, id) {
    const wp = ensureState(state);
    if (!wp) return null;
    if (wp.epithets.some((e) => e.id === id)) return null;
    const def = EPITHET_DEFS.find((d) => d.id === id);
    if (!def) return null;

    const entry = { ...def, cycle: Number(state.cycle || 0) };
    wp.epithets.push(entry);
    wp.activeEpithet = entry;

    state._flags = state._flags || {};
    state.eventDirector = state.eventDirector || { flags: {} };
    state.eventDirector.flags = state.eventDirector.flags || {};
    state._flags[id] = true;
    state.eventDirector.flags[id] = true;

    state.chronicle = state.chronicle || [];
    state.chronicle.push({
      cycle: state.cycle || 0,
      text: `🏅 [Novo Epíteto] Você passou a ser conhecido na Dimensão X como ${entry.icon} "${entry.title}" — ${entry.desc}`,
      chips: ["Epíteto", entry.title]
    });
    window.MVLife?.Epilogue?.showToast?.(`🏅 Novo Epíteto: ${entry.icon} ${entry.title}`, true);
    return entry;
  }

  function advanceClock(state, clockId, delta = 1) {
    const wp = ensureState(state);
    const def = CLOCK_DEFS[clockId];
    if (!wp || !def) return null;
    const slot = wp.clocks[clockId] || (wp.clocks[clockId] = { value: 0, triggered: false });
    if (slot.triggered && delta > 0) return null;

    const prev = Number(slot.value || 0);
    slot.value = Math.max(0, Math.min(def.max, prev + delta));
    if (slot.value === prev) return null;

    state.chronicle = state.chronicle || [];
    if (slot.value >= def.max && !slot.triggered) {
      slot.triggered = true;
      state._flags = state._flags || {};
      state.eventDirector = state.eventDirector || { flags: {} };
      state.eventDirector.flags = state.eventDirector.flags || {};
      state._flags[def.climaxFlag] = true;
      state.eventDirector.flags[def.climaxFlag] = true;

      // Efeito imediato do Clímax Mundial
      if (clockId === "cpjaur_siege") {
        state.endgame = state.endgame || {};
        state.endgame.bounty = Number(state.endgame.bounty || 0) + 150000;
      } else if (clockId === "dragon_offensive") {
        state.endgame = state.endgame || {};
        state.endgame.dragonPts = Number(state.endgame.dragonPts || 0) + 15;
      } else if (clockId === "rift_instability") {
        state.stats = state.stats || {};
        state.stats.arcanismo = (state.stats.arcanismo || 0) + 10;
        state.stats.experiencia = (state.stats.experiencia || 0) + 8;
      }

      state.chronicle.push({
        cycle: state.cycle || 0,
        text: `⏳ [CLÍMAX DO MUNDO • ${def.icon} ${def.climaxTitle}] ${def.climaxDesc}`,
        chips: ["Relógio 6/6", def.name]
      });
      window.MVLife?.Epilogue?.showToast?.(`⏳ Clímax Mundial: ${def.icon} ${def.climaxTitle}!`, clockId !== "cpjaur_siege");
      return { clockId, value: slot.value, climax: true };
    }

    return { clockId, value: slot.value, climax: false };
  }

  function evaluateEpithets(state) {
    const wp = ensureState(state);
    if (!wp) return;
    const c = wp.counters;
    const bounty = Number(state?.endgame?.bounty || 0);
    const bypassed = (state?.questState?.bypassedCombats || []).length;
    const qDoneCount = Object.keys(state?.questState?.completed || {}).length;
    const defeatedNems = (state?.nemeses || []).filter((n) => n && n.alive === false && !n.truced).length;
    const betrayedCast = (state?.nemeses || []).some((n) => n && n.source === "cast_betrayal");
    const flags = { ...(state?._flags || {}), ...(state?.eventDirector?.flags || {}) };

    if (bypassed >= 2 || (c.evasivo || 0) >= 3) grantEpithet(state, "ep_fantasma");
    if (bounty >= 1000000) grantEpithet(state, "ep_inimigo_publico");
    if (Number(state?.stats?.saude ?? 100) <= 25 || (c.corajoso || 0) >= 3) grantEpithet(state, "ep_cicatriz_ferro");
    if (betrayedCast || (c.egoista || 0) >= 3) grantEpithet(state, "ep_quebrador");
    if ((c.altruista || 0) >= 3 && ((state?.temperament?.compaixao || 0) >= 4 || (state?.temperament?.justica || 0) >= 4)) grantEpithet(state, "ep_escudo_dimx");
    if (defeatedNems >= 1 || qDoneCount >= 2) grantEpithet(state, "ep_cacador_lendas");
    if (Number(state?.stats?.arcanismo || 0) >= 85 || (flags.bg_tocado_portal && (c.arcano || 0) >= 2)) grantEpithet(state, "ep_tocado_fenda");
  }

  // Chamado pelo ReactiveMiddleware.afterResolveChoice
  function onChoiceResolved(state, ch, intentTags = [], evMeta = {}) {
    const wp = ensureState(state);
    if (!wp) return;

    intentTags.forEach((tg) => { wp.counters[tg] = (wp.counters[tg] || 0) + 1; });
    if ((evMeta.themes || []).includes("arcano")) wp.counters.arcano = (wp.counters.arcano || 0) + 1;

    // Avanço proporcional dos Relógios do Mundo (sem spam: 1 segmento por gatilho relevante)
    if (intentTags.includes("politico") || (ch?.endgameHook?.bountyAdd || 0) > 0) {
      advanceClock(state, "cpjaur_siege", 1);
    } else if (intentTags.includes("evasivo") && (evMeta.themes || []).includes("politica")) {
      advanceClock(state, "cpjaur_siege", 1);
    }

    if ((intentTags.includes("altruista") && (evMeta.themes || []).includes("politica")) || ch?.questFinish?.endingId === "q1_viego_redeem" || ch?.questFinish?.endingId === "q4_tartaro_free") {
      advanceClock(state, "dragon_offensive", 1);
    } else if (intentTags.includes("corajoso") && Math.random() < 0.35) {
      advanceClock(state, "dragon_offensive", 1);
    }

    if ((evMeta.themes || []).includes("arcano") && Math.random() < 0.55) {
      advanceClock(state, "rift_instability", 1);
    }

    evaluateEpithets(state);
  }

  // Opção bônus desbloqueada pelo Epíteto Ativo em eventos compatíveis
  function maybeInjectEpithetChoice(state, ev, meta) {
    if (!state || !ev || !Array.isArray(ev.choices) || ev.choices.length >= 5) return;
    if (window.MVLife?.ReactiveMiddleware?.isStructuredOrLobbyEvent?.(state, ev)) return;
    if ((Number(state.cycle || 0) - Number(state._lastInjectedChoiceCycle || -99)) < 3) return;
    if (ev.choices.some((c) => c?._isEpithetInjected)) return;
    const wp = ensureState(state);
    const ep = wp?.activeEpithet;
    if (!ep) return;

    let extra = null;
    if (ep.id === "ep_fantasma" && meta.themes.includes("combate")) {
      extra = {
        label: "🌫️ [Epíteto: O Fantasma] Sumir na linha de visão e virar o jogo sem gastar sangue (+Exp/+Von)",
        effects: { experiencia: 9, vontade: 6 }, temp: { ambicao: 1 },
        _isEpithetInjected: true,
        log: "Sua fama como O Fantasma se provou real — quando perceberam, você já tinha sumido."
      };
    } else if (ep.id === "ep_inimigo_publico" && (meta.themes.includes("politica") || meta.themes.includes("lucro"))) {
      extra = {
        label: "🚨 [Epíteto: Inimigo Público] Usar o peso do seu Cartaz CPJAUR para intimidar a mesa (+Uni/+Von)",
        effects: { unidades: 22, vontade: 8 }, temp: { ambicao: 2 },
        _isEpithetInjected: true,
        log: "Bastou pronunciar seu nome — ninguém ali quis testar alguém procurado pela CPJAUR."
      };
    } else if (ep.id === "ep_cicatriz_ferro" && meta.themes.includes("combate")) {
      extra = {
        label: "🩸 [Epíteto: Cicatriz-de-Ferro] Avançar sem recuar um centímetro e quebrar o moral inimigo (+Atl/+Von)",
        effects: { atletismo: 9, vontade: 8 }, temp: { obsessao: 1 },
        _isEpithetInjected: true,
        log: "Suas cicatrizes falaram mais alto que qualquer ameaça."
      };
    } else if (ep.id === "ep_escudo_dimx" && meta.themes.includes("inocentes")) {
      extra = {
        label: "🛡️ [Epíteto: Escudo da Dimensão X] Assumir a frente e inspirar todos ao redor (+Ami/+Von)",
        effects: { amizade: 10, vontade: 8 }, temp: { compaixao: 2, justica: 1 },
        _isEpithetInjected: true,
        log: "O simples fato de você estar ali devolveu coragem a quem já tinha desistido."
      };
    } else if (ep.id === "ep_tocado_fenda" && meta.themes.includes("arcano")) {
      extra = {
        label: "🌌 [Epíteto: Tocado pela Fenda] Dobrar a anomalia com sua ressonância do Nexus (+Arc/+Exp)",
        effects: { arcanismo: 10, experiencia: 7 }, temp: { obsessao: 1 },
        _isEpithetInjected: true,
        log: "A fenda respondeu ao seu toque como se reconhecesse um igual."
      };
    } else if (ep.id === "ep_cacador_lendas" && meta.themes.includes("combate")) {
      extra = {
        label: "💀 [Epíteto: Caçador de Lendas] Impor o peso dos chefes que você já derrubou (+Von/+Exp)",
        effects: { vontade: 9, experiencia: 8 }, temp: { justica: 1, obsessao: 1 },
        _isEpithetInjected: true,
        log: "Os boatos sobre as lendas que caíram diante de você encerraram a discussão na hora."
      };
    }

    if (extra) { ev.choices.push(extra); state._lastInjectedChoiceCycle = Number(state.cycle || 0); }
  }

  // Micro-faixa compacta no modal mostrando Epíteto + Relógios em andamento
  function buildHudStripHtml(state) {
    const wp = ensureState(state);
    if (!wp) return "";
    const parts = [];
    if (wp.activeEpithet) {
      parts.push(`<span style="padding:2px 7px;border-radius:999px;background:rgba(250,204,21,0.16);border:1px solid rgba(250,204,21,0.45);color:#fde68a;font-weight:700;">${wp.activeEpithet.icon} ${wp.activeEpithet.title}</span>`);
    }
    Object.values(CLOCK_DEFS).forEach((def) => {
      const val = Number(wp.clocks?.[def.id]?.value || 0);
      if (val <= 0) return;
      const done = wp.clocks?.[def.id]?.triggered;
      parts.push(`<span style="padding:2px 7px;border-radius:999px;background:rgba(15,23,42,0.75);border:1px solid ${def.color}55;color:${def.color};">${def.icon} ${def.name}: <b>${val}/${def.max}</b>${done ? " ★" : ""}</span>`);
    });
    if (!parts.length) return "";
    return `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px;font-size:11px;">${parts.join("")}</div>`;
  }

  // Bloco de Fim da Run
  function buildEpilogueHtml(state) {
    const wp = ensureState(state);
    if (!wp) return "";
    const hasEpithets = wp.epithets.length > 0;
    const activeClocks = Object.values(CLOCK_DEFS).filter((d) => Number(wp.clocks?.[d.id]?.value || 0) > 0);
    if (!hasEpithets && !activeClocks.length) return "";

    const epRows = hasEpithets
      ? wp.epithets.map((e) => `<div style="font-size:12px;color:#fde68a;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">${e.icon} <b>${e.title}</b> — <span style="color:#cbd5e1;">${e.desc}</span></div>`).join("")
      : '<div style="font-size:12px;color:#94a3b8;">Nenhum epíteto lendário consolidado nesta vida.</div>';

    const clkRows = activeClocks.length
      ? activeClocks.map((d) => {
          const sl = wp.clocks[d.id];
          const bar = "●".repeat(sl.value) + "○".repeat(Math.max(0, d.max - sl.value));
          return `<div style="font-size:12px;color:#e2e8f0;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">${d.icon} <b>${d.name}</b> <span style="color:${d.color};letter-spacing:1px;">${bar}</span> (${sl.value}/${d.max})${sl.triggered ? ` — <b style="color:#fde68a;">${d.climaxTitle}!</b>` : ""}</div>`;
        }).join("")
      : '<div style="font-size:12px;color:#94a3b8;">O equilíbrio mundial permaneceu estável até o Lobby.</div>';

    return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin:12px 0;">
      <div class="ca-box" style="border-color:rgba(250,204,21,0.35);">
        <div class="ca-title" style="color:#fde68a;">🏅 EPÍTETOS &amp; CICATRIZES DA LENDA</div>
        ${epRows}
      </div>
      <div class="ca-box" style="border-color:rgba(56,189,248,0.35);">
        <div class="ca-title" style="color:#7dd3fc;">⏳ RELÓGIOS DO MUNDO</div>
        ${clkRows}
      </div>
    </div>`;
  }

  return {
    EPITHET_DEFS, CLOCK_DEFS, ensureState, grantEpithet, advanceClock,
    onChoiceResolved, maybeInjectEpithetChoice, buildHudStripHtml, buildEpilogueHtml
  };
})();
