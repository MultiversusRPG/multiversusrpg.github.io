window.MVLife = window.MVLife || {};

window.MVLife.Nemesis = (() => {
  const RANKS = ["Rancoroso", "Vingador", "Arqui-Inimigo", "Nêmesis Lendário"];
  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

  function getFlags(state) {
    return { ...(state?._flags || {}), ...(state?.eventDirector?.flags || {}) };
  }

  function ensureList(state) {
    if (!state) return [];
    state.nemeses = Array.isArray(state.nemeses) ? state.nemeses : [];
    return state.nemeses;
  }

  function getActiveList(state) {
    return ensureList(state).filter((n) => n && n.alive !== false);
  }

  function calcAdaptiveTrait(state) {
    const s = state?.stats || {};
    const pairs = [
      ["arcanismo", { id: "anti_arc", name: "Pele Anti-Arcana", desc: "Adaptou-se às suas técnicas de Arcanismo." }],
      ["atletismo", { id: "counter_brutal", name: "Contra-Ataque Brutal", desc: "Estudou seu ritmo físico para punir investidas." }],
      ["experiencia", { id: "ambusher", name: "Emboscador Frio", desc: "Antecipa rotas de fuga e armadilhas." }],
      ["vontade", { id: "mind_breaker", name: "Quebra-Vontade", desc: "Pressiona sua postura psicológica." }]
    ];
    pairs.sort((a, b) => (Number(s[b[0]]) || 0) - (Number(s[a[0]]) || 0));
    return pairs[0][1];
  }

  function registerNemesis(state, { id, name, icon, source, reason, basePg = 54, baseHp = 155, baseDef = 10 }) {
    const list = ensureList(state);
    const key = id || ("nem_" + String(name || "rival").toLowerCase().replace(/[^a-z0-9]+/g, "_"));
    let existing = list.find((n) => n.id === key || n.name === name);
    if (existing) {
      if (existing.alive === false) return existing; // Nêmesis derrotado ou em trégua não ressuscita
      existing.rankIdx = Math.min(RANKS.length - 1, (existing.rankIdx || 0) + 1);
      existing.pg = Math.round((existing.pg || basePg) * 1.15) + 4;
      existing.hp = Math.round((existing.hp || baseHp) * 1.15) + 15;
      existing.reason = reason || existing.reason;
      existing.trait = calcAdaptiveTrait(state);
      return existing;
    }
    if (getActiveList(state).length >= 3) return null;

    const nem = {
      id: key,
      name: name || "Caçador Desconhecido",
      icon: icon || "💀",
      source: source || "quest_bypass",
      reason: reason || "Sobreviveu ao seu caminho e jurou vingança.",
      rankIdx: 0,
      pg: basePg,
      hp: baseHp,
      def: baseDef,
      trait: calcAdaptiveTrait(state),
      encounters: 0,
      alive: true,
      joinedLobby: false,
      lastCycle: Number(state.cycle || 0)
    };
    list.push(nem);
    state.chronicle = state.chronicle || [];
    state.chronicle.push({
      cycle: state.cycle || 0,
      text: `💀 [Nêmesis Desperto] ${nem.icon} ${nem.name} (${RANKS[nem.rankIdx]}) marcou você como alvo: "${nem.reason}"`,
      chips: ["Nemesis System", nem.trait.name]
    });
    return nem;
  }

  // Semeia Nêmesis inicial se o jogador se rebelou na Nave da CPJAUR no Prólogo
  function maybeSeedFromPrologue(state) {
    const flags = getFlags(state);
    if (state._nemesisPrologueSeeded) return;
    if (flags.pro_cpjaur_rebelde || flags.bg_rebelde_cpjaur) {
      state._nemesisPrologueSeeded = true;
      // 45% de chance real (não 100% fixo em toda run rebelde)
      if (Math.random() > 0.45) return;
      registerNemesis(state, {
        id: "nem_cpjaur_warden",
        name: "Comandante Kaelor (Nave CPJAUR)",
        icon: "🚨",
        source: "prologue",
        reason: "Você quebrou a contenção da nave dele no Prólogo e deixou sua marca no convés.",
        basePg: 56, baseHp: 165, baseDef: 11
      });
    }
  }

  // =========================================================================
  // MIDDLEWARE DE REATIVIDADE DAS QUESTS TEIA (Prólogo + Combates Burlados)
  // =========================================================================
  function enrichWebQuestEvent(state, ev, qId, stage) {
    if (!state || !ev || !Array.isArray(ev.choices)) return ev;
    const flags = getFlags(state);
    const qs = state.questState || {};
    qs.bypassedCombats = Array.isArray(qs.bypassedCombats) ? qs.bypassedCombats : [];

    // 1) Se houve combate burlado em etapa anterior desta mesma Quest Teia, injeta consequência narrativa!
    const prevBypass = qs.bypassedCombats.find((b) => b.qId === qId && b.stage < stage);
    if (prevBypass && !String(ev.renderedText || "").includes("Eco de Combate Evitado")) {
      ev.renderedText = `<div style="margin-bottom:10px;padding:8px 10px;border-radius:8px;border:1px solid rgba(248,113,113,0.45);background:rgba(127,29,29,0.22);font-size:12.5px;color:#fecaca;">⚠️ <b>[Eco de Combate Evitado]</b> Como você evitou enfrentar <b>${prevBypass.enemyName}</b> na etapa anterior, o inimigo reagrupou forças e aumentou a pressão sobre esta cena!</div>` + (ev.renderedText || "");
    }

    // 2) Rastreamento automático de combates burláveis: marca opções SEM combate quando a etapa oferece questCombat
    const combatChoice = ev.choices.find((c) => c && c.questCombat && c.questCombat.enemy);
    if (combatChoice) {
      const foe = combatChoice.questCombat.enemy;
      ev.choices.forEach((c) => {
        if (!c || c.questCombat || c.questAbort) return;
        c._wqBypassMeta = {
          qId,
          stage,
          enemyName: foe.name || "Inimigo da Quest",
          enemyIcon: foe.icon || "⚔️",
          enemyPg: Number(foe.pg || 52),
          enemyHp: Number(foe.hp || 150),
          enemyDef: Number(foe.def || 9)
        };
      });
    }

    // 3) Opções Bônus ligadas às Tags do Prólogo (bg_* / pro_*)
    const hasBonus = ev.choices.some((c) => c && c._isPrologueBridge);
    if (!hasBonus) {
      let bonusChoice = null;
      if (qId === "q1_viego" && stage === 2 && (flags.bg_infiltrado_cpjaur || flags.bg_labia_cpjaur)) {
        bonusChoice = {
          label: "🕵️ [Prólogo: Infiltrado CPJAUR] Usar frequências da Nave para desviar os Caçadores sem expor Alenys (+Exp/Ami)",
          effects: { experiencia: 10, amizade: 8 }, temp: { justica: 1, compaixao: 1 },
          questAdvance: { qId, nextStage: 3 }, _isPrologueBridge: true,
          log: "Os códigos roubados da Nave da CPJAUR despistaram o esquadrão com perfeição cirúrgica!"
        };
      } else if (qId === "q2_dragon" && stage === 3 && (flags.bg_alfa_colmeia || flags.bg_cacador_colmeia)) {
        bonusChoice = {
          label: "👑 [Prólogo: Predador da Colmeia] Impor sua aura de sobrevivente e conquistar o respeito imediato do Dragão (+Von/Ami)",
          effects: { vontade: 14, amizade: 14 }, temp: { obsessao: 1, compaixao: 1 },
          questFinish: { qId, route: "rider", label: "Montador de Dragão", endingId: "q2_rider" }, _isPrologueBridge: true,
          log: "O Dragão reconheceu o cheiro de batalha do Planeta Colmeia e inclinou a cabeça diante de você!"
        };
      } else if (qId === "q3_fenrir" && stage === 3 && flags.bg_salvador_colmeia) {
        bonusChoice = {
          label: "🕊️ [Prólogo: Salvador da Colmeia] Invocar seu histórico de proteção para unir Delfos e a Tribo Fenrir (+Ami/Von)",
          effects: { amizade: 16, vontade: 12 }, temp: { compaixao: 2, justica: 2 },
          questFinish: { qId, route: "diplomat", label: "Paz de Delfos & Fenrir", endingId: "q3_diplomat" }, _isPrologueBridge: true,
          log: "Sua reputação como alguém que não abandona inocentes selou a paz histórica sem derramamento de sangue!"
        };
      } else if (qId === "q5_infernalis" && stage === 2 && (flags.bg_espiao_neon || flags.bg_infiltrado_cpjaur || flags.bg_improvisador)) {
        bonusChoice = {
          label: "🔧 [Prólogo: Tática/Infiltração] Hackear o reator das Backstreets à distância e evitar a emboscada (+Exp/Arc)",
          effects: { experiencia: 11, arcanismo: 8 }, temp: { ambicao: 1, justica: 1 },
          questAdvance: { qId, nextStage: 3 }, _isPrologueBridge: true,
          log: "Você neutralizou a rede do Distrito D antes que a Anomalia percebesse sua presença!"
        };
      } else if (qId === "q6_kidnapped" && stage === 2 && flags.bg_salvador_colmeia) {
        bonusChoice = {
          label: "🤝 [Prólogo: Salvador da Colmeia] Quebrar o bloqueio mental de Kael com a promessa de quem já tirou aliados do inferno (+Ami/Von)",
          effects: { amizade: 12, vontade: 10 }, temp: { compaixao: 2 },
          questAdvance: { qId, nextStage: 3 }, _isPrologueBridge: true,
          log: "Kael confiou em você na hora ao sentir firmeza genuína na sua voz."
        };
      }
      if (bonusChoice) ev.choices.unshift(bonusChoice);
    }

    return ev;
  }

  // Chamado em engine/run.js quando o jogador resolve uma escolha
  function handleChoiceOutcome(state, ch) {
    if (!state || !ch) return;

    // 1) Combate burlado em Quest Teia -> registra e desperta Nêmesis!
    if (ch._wqBypassMeta) {
      const m = ch._wqBypassMeta;
      state.questState = state.questState || {};
      state.questState.bypassedCombats = Array.isArray(state.questState.bypassedCombats) ? state.questState.bypassedCombats : [];
      state.questState.bypassedCombats.push({ ...m, cycle: state.cycle || 0 });
      registerNemesis(state, {
        id: "nem_wq_" + m.qId + "_" + m.stage,
        name: m.enemyName,
        icon: m.enemyIcon,
        source: "quest_bypass",
        reason: `Você burlou o confronto direto na Quest Teia (${m.qId}) e deixou este inimigo vivo e furioso.`,
        basePg: Math.max(50, m.enemyPg),
        baseHp: Math.max(145, m.enemyHp),
        baseDef: Math.max(9, m.enemyDef)
      });
    }

    // 2) Resultado de emboscada de Nêmesis
    if (ch._nemesisAction) {
      const act = ch._nemesisAction;
      const nem = ensureList(state).find((n) => n.id === act.nemesisId);
      if (!nem) return;
      nem.lastCycle = Number(state.cycle || 0);
      nem.encounters = (nem.encounters || 0) + 1;
      if (act.type === "defeat") {
        nem.alive = false;
        nem.defeatedCycle = state.cycle || 0;
      } else if (act.type === "evade") {
        nem.rankIdx = Math.min(RANKS.length - 1, (nem.rankIdx || 0) + 1);
        nem.pg = Math.round((nem.pg || 55) * 1.18) + 4;
        nem.hp = Math.round((nem.hp || 160) * 1.16) + 15;
        nem.trait = calcAdaptiveTrait(state);
      } else if (act.type === "truce") {
        nem.alive = false;
        nem.truced = true;
      }
    }
  }

  // Emboscada de Nêmesis durante os Ciclos (8+)
  
  function scaleNemesisToPlayer(state, nem) {
    if (!state || !nem) return nem;
    const f = state.fighter || {};
    const s = state.stats || {};
    const avgStat = Math.round(((s.arcanismo || 40) + (s.atletismo || 40) + (s.experiencia || 40) + (s.vontade || 40)) / 4);
    const estPlayerPg = Math.max(Number(f.pg || 0), Math.round(avgStat * 0.85) + 18);
    const estPlayerHp = Math.max(Number(f.hpMax || 0), 175 + (Number(state.cycle || 1) * 8));

    nem.pg = Math.max(Number(nem.pg || 56), Math.round(estPlayerPg * 1.14));
    nem.hp = Math.max(Number(nem.hp || 165), Math.round(estPlayerHp * 1.16));
    nem.def = Math.max(Number(nem.def || 10), Math.round((Number(f.defense || 10)) * 1.10));
    nem.trait = calcAdaptiveTrait(state);
    return nem;
  }

  function pickAmbushEvent(state, loc) {
    maybeSeedFromPrologue(state);
    const active = getActiveList(state).filter((n) => (Number(state.cycle || 0) - (n.lastCycle || 0)) >= 2);
    if (!active.length) return null;

    const nem = scaleNemesisToPlayer(state, pick(active));
    const rankName = RANKS[nem.rankIdx || 0] || "Rancoroso";
    const locName = loc?.name || state.locationName || "Dimensão X";
    const flags = getFlags(state);

    const choices = [
      {
        label: `⚔️ Encarar ${nem.name} de vez e encerrar a caçada (Combate Real • +Recompensa)`,
        questCombat: {
          enemy: {
            name: `${nem.name} [${rankName}]`,
            icon: nem.icon || "💀",
            hp: nem.hp || 165,
            pg: nem.pg || 56,
            def: nem.def || 10,
            xp: 110 + (nem.rankIdx || 0) * 35,
            uni: 30 + (nem.rankIdx || 0) * 15,
            skills: [{ name: nem.trait?.name || "Golpe Vingativo", mult: 1.35 + (nem.rankIdx || 0) * 0.06, aoe: false, log: `${nem.name} usa ${nem.trait?.name || "sua adaptação"} contra você!` }]
          },
          onWin: {
            _nemesisAction: { nemesisId: nem.id, type: "defeat" },
            effects: { vontade: 10, atletismo: 8, unidades: 30 },
            temp: { obsessao: 1, justica: 1 },
            log: `Você derrotou definitivamente seu Nêmesis ${nem.name}!`
          }
        },
        log: `Você virou-se para enfrentar ${nem.name} em ${locName}!`
      },
      {
        label: `🏃 Despistar a emboscada e recuar (-6 Saúde • ${nem.name} sobe de Patente!)`,
        effects: { saude: -6, experiencia: 5 },
        _nemesisAction: { nemesisId: nem.id, type: "evade" },
        log: `Você escapou por pouco — mas ${nem.name} ficou ainda mais obcecado e forte!`
      }
    ];

    if (flags.bg_labia_cpjaur || flags.bg_diplomata_sombras || (state.stats?.amizade || 0) >= 85) {
      choices.push({
        label: `🎭 [Lábia/Diplomacia] Propor trégua fria e redirecionar o ódio de ${nem.name} contra a CPJAUR`,
        effects: { amizade: 6, experiencia: 8 },
        _nemesisAction: { nemesisId: nem.id, type: "truce" },
        log: `Contra todas as expectativas, você convenceu ${nem.name} a encerrar a caçada pessoal.`
      });
    }

    return {
      id: `ev_nemesis_ambush_${nem.id}_${state.cycle}`,
      npcName: `💀 NÊMESIS • ${nem.name} (${rankName})`,
      isNemesisEvent: true,
      renderedText: `<b>[Emboscada de Nêmesis — ${rankName}]</b><br/><br/>Em <b>${locName}</b>, <b>${nem.icon} ${nem.name}</b> bloqueia sua passagem! <br/><small style="color:#fda4af;">Motivo: ${nem.reason} • Adaptação: <b>${nem.trait?.name || "Vingança"}</b> (${nem.trait?.desc || ""})</small><br/><br/>Você decide resolver essa dívida de sangue agora ou tenta escapar?`,
      choices
    };
  }

  // Invasão do Lobby: se houver Nêmesis vivo, ele entra no Lobby como rival hostil com Info 100%!
  function maybeInvadeLobby(state) {
    getActiveList(state).forEach((n) => scaleNemesisToPlayer(state, n));
    if (!state || !Array.isArray(state.rivals) || !state.rivals.length || state._nemesisLobbyInjected) return;
    const active = getActiveList(state).sort((a, b) => (b.rankIdx || 0) - (a.rankIdx || 0));
    const nem = active[0];
    if (!nem) return;
    state._nemesisLobbyInjected = true;

    // Pega um slot que não seja aliado do Elenco
    const slot = state.rivals.find((r) => r && !r.fromNpcCast) || state.rivals[0];
    if (!slot) return;
    slot.name = `${nem.name} (Nêmesis)`;
    slot.affinity = -5;
    slot.infoKnown = 100;
    slot.isNemesis = true;
    slot.nemesisId = nem.id;
    slot.pg = Math.max(Number(slot.pg || 55), Number(nem.pg || 60));
    nem.joinedLobby = true;

    state.chronicle = state.chronicle || [];
    state.chronicle.push({
      cycle: state.cycle || 0,
      text: `💀 [Invasão de Nêmesis] ${nem.icon} ${nem.name} (${RANKS[nem.rankIdx || 0]}) rastreou você até a Guerra do Lobby e entrou na arena buscando vingança!`,
      chips: ["Nemesis no Lobby", nem.trait?.name || "Rancor"]
    });
  }

  function buildNemesisEpilogueHtml(state) {
    const list = ensureList(state);
    if (!list.length) return "";
    const rows = list.map((n) => {
      const rk = RANKS[n.rankIdx || 0] || "Rancoroso";
      const st = n.truced
        ? "🤝 Encerrou a rixa após acordo diplomático."
        : (!n.alive
          ? `⚔️ Derrotado por você definitivamente (Ciclo ${n.defeatedCycle || "?"}).`
          : (n.joinedLobby
            ? "💀 Perseguiu você até a Guerra do Lobby como Arqui-Inimigo."
            : "👁️ Sobreviveu à sua jornada e segue jurando vingança pela Dimensão X."));
      return `<div style="font-size:12px;color:#e2e8f0;padding:5px 0;border-bottom:1px solid rgba(148,163,184,0.12);">
        ${n.icon || "💀"} <b>${n.name}</b> <span style="color:#fda4af;">(${rk} • ${n.trait?.name || "Adaptado"})</span> — <span style="color:#cbd5e1;">${st}</span>
      </div>`;
    }).join("");
    return `<div class="ca-box" style="margin:12px 0;border-color:rgba(248,113,113,0.4);">
      <div class="ca-title" style="color:#fda4af;">💀 NEMESIS SYSTEM • ARQUI-INIMIGOS DA RUN</div>
      ${rows}
    </div>`;
  }

  return {
    RANKS, ensureList, getActiveList, registerNemesis,
    enrichWebQuestEvent, handleChoiceOutcome, pickAmbushEvent,
    maybeInvadeLobby, buildNemesisEpilogueHtml
  };
})();
