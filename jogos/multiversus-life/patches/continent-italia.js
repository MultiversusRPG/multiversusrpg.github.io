(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_ITA_LOADED) return;
  window.MVLife._PACK_ITA_LOADED = true;

  let PACK = window.MVLife._PACK_ITALIA || null;
  let EP_REG = false;
  const LOC_ID = "italia";

  const isITA = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

  function getActiveRun() {
    if (window.MVLife?._ACTIVE_RUN) return window.MVLife._ACTIVE_RUN;
    try {
      if (typeof window.MVLife?.Run?.loadRun === "function") return window.MVLife.Run.loadRun();
    } catch (_) {}
    return null;
  }

  function ensureItaState(state) {
    if (!state) return null;
    state.itaState = state.itaState || {
      region: "roma",
      fame: 15,
      coliseuStage: 0,       // 0..3 (3 = Campeão do Coliseu)
      coliseuChamp: false,
      trialsWon: 0,
      greeceTension: 35,
      shadowControl: 25,     // 0..100% — Guerra Territorial nas Terras das Sombras
      machineProtoClaimed: false
    };
    return state.itaState;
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

  function grantItem(state, itemKey) {
    const raw = PACK?.rewardItems?.[itemKey];
    if (!state || !raw) return null;
    state.acquiredItems = state.acquiredItems || [];
    if (state.acquiredItems.some((x) => x && x.id === raw.id)) return raw;
    const it = JSON.parse(JSON.stringify(raw));
    it.rpText = it.rpText || it.rpDesc || it.desc || "";
    it.effectText = it.effectText || it.desc || "";
    state.acquiredItems.push(it);
    if (state.fighter) {
      if (it.pg) state.fighter.pg = Number(state.fighter.pg || 55) + Number(it.pg);
      if (it.hp) { state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(it.hp); state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(it.hp)); }
      if (it.def) state.fighter.defense = Number(state.fighter.defense || 8) + Number(it.def);
      if (it.nx) { state.fighter.nexusMax = Number(state.fighter.nexusMax || 90) + Number(it.nx); state.fighter.nexus = Math.min(state.fighter.nexusMax, Number(state.fighter.nexus || 90) + Number(it.nx)); }
    }
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🎁 [Relíquia de Roma] Recebeu ${it.icon} ${it.name} (${it.rarity}) — ${it.effectText}`, chips: ["Itália", `Rank ${it.rarity}`] });
    return it;
  }

  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    if (!state || !isITA(state) || !PACK?.focusOverrides) return;
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (PACK.focusOverrides[f.id]) Object.assign(f, base, PACK.focusOverrides[f.id]);
    });
  }

  function travelRegion(state, regionId) {
    if (!isITA(state) || !PACK?.regions?.[regionId]) return { ok: false, msg: "Região inválida." };
    const is = ensureItaState(state);
    is.region = regionId;
    const r = PACK.regions[regionId];
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg: `${r.icon} Viajou para ${r.name} — ${r.perk}.` };
  }

  // 1) Questline do Coliseu de Roma (3 Etapas -> Campeão do Coliseu)
  function buildColiseuEvent(state) {
    const is = ensureItaState(state);
    const e = PACK.enemies;
    if (is.coliseuStage === 0) {
      return {
        id: `ev_ita_col_1_${state.cycle || 12}`,
        category: "arc",
        _isItaEvent: true,
        npcName: "🏛️ COLISEU DE ROMA (1/3) • PROVA DE FORÇA",
        renderedText: "Sob o sol de Roma e o olhar da corte de Kaiser, a lei noxiana é clara: quem cai não tem razão. Na primeira eliminatória, um Gladiador Fuyense de Reggio Calabria ergue a lança contra você.",
        choices: [
          {
            label: `⚔️ Enfrentar ${e.coliseu_gladiador.name} (Combate PvE • +25 Fama • +65 Uni)`,
            questCombat: {
              enemy: { ...e.coliseu_gladiador },
              onWin: { effects: { atletismo: 6, vontade: 5 }, itaMod: { coliseuStage: 1, fame: 25, pgBonus: 4 }, log: "🏛️ Vitória na 1ª Eliminatória do Coliseu! Roma grita o seu nome!" }
            },
            log: "Você pisou na areia do Coliseu de Roma!"
          },
          { label: "Recuar e treinar mais no Dojo Ippo Boxing", effects: { vontade: 2 }, log: "Você guardou forças para a arena." }
        ]
      };
    }
    if (is.coliseuStage === 1) {
      return {
        id: `ev_ita_col_2_${state.cycle || 14}`,
        category: "arc",
        _isItaEvent: true,
        npcName: "🐉 COLISEU DE ROMA (2/3) • O GUERREIRO DRAGÃO",
        renderedText: "As comportas se abrem e o Centurião Draconis ativa sua transformação completa em dragão — uma cena comum entre a elite militar de Roma. Vencê-lo abre a final contra o protótipo da Deusa Máquina!",
        choices: [
          {
            label: `🐉 Enfrentar ${e.coliseu_guerreiro_dragao.name} (Boss PvE • +35 Fama • +105 Uni)`,
            questCombat: {
              enemy: { ...e.coliseu_guerreiro_dragao },
              onWin: { effects: { atletismo: 7, vontade: 6 }, itaMod: { coliseuStage: 2, fame: 35, pgBonus: 6, grantItemKey: "sangue_guerreiro_dragao" }, log: "🐉 Você derrubou o Guerreiro Dragão no centro do Coliseu!" }
            },
            log: "O rugido dracônico estremeceu as arquibancadas de Roma!"
          }
        ]
      };
    }
    return {
      id: `ev_ita_col_3_${state.cycle || 16}`,
      category: "arc",
      _isItaEvent: true,
      npcName: "👑 COLISEU DE ROMA (FINAL 3/3) • SENTINELA ÔMEGA DA DEUSA MÁQUINA",
      renderedText: "Final absoluta diante do Imperador Amarelo Kaiser e da vice-presidente Deusa Máquina! Para testar se você merece o título de Campeão do Coliseu, a Máquina libera um Sentinela sigiloso de Nanorrobôs Líquidos!",
      choices: [
        {
          label: `🤖 Enfrentar ${e.coliseu_sentinela_alfa.name} (Boss Final • Campeão do Coliseu + Louros SS!)`,
          questCombat: {
            enemy: { ...e.coliseu_sentinela_alfa },
            onWin: {
              effects: { atletismo: 9, vontade: 9, amizade: 6 },
              itaMod: { coliseuStage: 3, coliseuChamp: true, fame: 55, pgBonus: 10, hpBonus: 25, grantItemKey: "coroa_coliseu_roma", routeFlag: "ita_campeao_coliseu" },
              log: "👑 CAMPEÃO DO COLISEU DE ROMA! Kaiser e a Deusa Máquina curvaram-se diante da sua força!"
            }
          },
          log: "Metal líquido e força pura colidem na final do Coliseu!"
        }
      ]
    };
  }

  // 2) Julgamento por Combate (Intimação justa, opção de Campeão, desafiante obrigado a aceitar o Local!)
  function buildTrialByCombatEvent(state) {
    const is = ensureItaState(state);
    const venues = [
      { name: "Arena do Coliseu", mod: "Público exige agressividade (+10 Fama extra)" },
      { name: "Ringue do Dojo Ippo Boxing", mod: "Combate curto e físico (+6 Atl extra)" },
      { name: "Muralha das Terras das Sombras", mod: "Terreno hostil (+10% Domínio Sombras)" },
      { name: "Subsolo da Deusa Máquina", mod: "Piso metálico energizado (+6 Arc extra)" }
    ];
    const venue = venues[is.trialsWon % venues.length];
    const rival = PACK.enemies.julgamento_rival;

    return {
      id: `ev_ita_trial_${state.cycle || 12}_${is.trialsWon}`,
      category: "regional",
      _isItaEvent: true,
      npcName: "⚖️ JULGAMENTO POR COMBATE • LEI DE ROMA",
      renderedText: `Pela jurisdição romana-noxiana, você intimou um rival poderoso por uma troca justa (95 Unidades + Prestígio). Os termos foram aceitos por ambos os lados — e como você desafiou, é OBRIGADO a aceitar o Local escolhido pelo desafiado: ${venue.name} (${venue.mod}). Você luta pessoalmente ou indica um Campeão?`,
      choices: [
        {
          label: `⚔️ Lutar pessoalmente em ${venue.name} (Combate PvE • +95 Uni • +24 Fama)`,
          questCombat: {
            enemy: { ...rival, name: `${rival.name} [${venue.name}]` },
            onWin: {
              effects: { unidades: 95, atletismo: 5, vontade: 5 },
              itaMod: { trialWon: true, fame: 24, shadowControl: venue.name.includes("Sombras") ? 10 : 0 },
              log: `⚖️ JULGAMENTO VENCIDO em ${venue.name}! A lei de Roma validou sua vitória!`
            }
          },
          log: `Você aceitou o local (${venue.name}) e iniciou o Julgamento por Combate!`
        },
        {
          label: "🤖 Indicar um Campeão (Guerreiro Dragão / Sentinela • Custa 30 Uni → Vitória tática +65 Uni • +15 Fama)",
          effects: { unidades: 35, experiencia: 6 },
          itaMod: { trialWon: true, fame: 15, grantItemKey: is.trialsWon >= 1 ? "nucleo_sentinela_liquido" : null },
          log: `Seu Campeão venceu o Julgamento em ${venue.name} conforme os termos da corte romana!`
        },
        { label: "Retirar a intimação antes de selar os termos", effects: { vontade: 1 }, log: "Você adiou o Julgamento por Combate." }
      ]
    };
  }

  // 3) Expedição às Terras das Sombras (Warzinho de Terreno compartilhado com a Grécia)
  function buildShadowLandsEvent(state) {
    const is = ensureItaState(state);
    const boss = PACK.enemies.sombras_besta_sunna;
    return {
      id: `ev_ita_sombras_${state.cycle || 13}`,
      category: "regional",
      _isItaEvent: true,
      npcName: `🌑 GUERRA DAS TERRAS DAS SOMBRAS (Domínio Romano: ${is.shadowControl}%)`,
      renderedText: "Além da Grande Muralha do Norte estendem-se as Terras das Sombras — disputadas entre as legiões de Roma, os gregos de Delfos e os dragões remanescentes de Sunna. Dominar este território rende poder e recursos imensos, mas custa sangue!",
      choices: [
        {
          label: "⚔️ Liderar a Legião contra o Dragão das Sombras (PvE • +25% Domínio • +115 Uni • Núcleo Sentinela!)",
          questCombat: {
            enemy: { ...boss },
            onWin: {
              effects: { atletismo: 7, vontade: 6, unidades: 115 },
              itaMod: { shadowControl: 25, fame: 24, grantItemKey: "nucleo_sentinela_liquido", routeFlag: "ita_dominou_sombras" },
              log: "🌑 Estandarte romano fincado nas Terras das Sombras (+25% Domínio)!"
            }
          },
          log: "Você cruzou a Grande Muralha rumo às Terras das Sombras!"
        },
        {
          label: "🛡️ Fortificar o posto avançado contra batedores gregos (+14% Domínio • +45 Uni • +6 Exp)",
          effects: { unidades: 45, experiencia: 6, saude: -5 },
          itaMod: { shadowControl: 14, greeceTension: 12, fame: 12 },
          log: "Você empurrou a linha grega de volta para Delfos e consolidou terreno."
        }
      ]
    };
  }

  function applyItaMod(state, mod) {
    if (!state || !mod) return;
    const is = ensureItaState(state);
    if (mod.fame) is.fame = Number(is.fame || 0) + Number(mod.fame);
    if (mod.coliseuStage) is.coliseuStage = Math.max(is.coliseuStage, Number(mod.coliseuStage));
    if (mod.coliseuChamp) is.coliseuChamp = true;
    if (mod.trialWon) is.trialsWon = Number(is.trialsWon || 0) + 1;
    if (mod.greeceTension) is.greeceTension = Math.max(0, Math.min(100, Number(is.greeceTension || 35) + Number(mod.greeceTension)));
    if (mod.shadowControl) is.shadowControl = Math.max(0, Math.min(100, Number(is.shadowControl || 25) + Number(mod.shadowControl)));
    if (mod.grantItemKey) grantItem(state, mod.grantItemKey);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) { state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus); state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus)); }
    }
  }

  function registerEpilogues() {
    const EP = window.MVLife?.Epilogue;
    if (!EP_REG && EP && typeof EP.registerExternalEvents === "function" && Array.isArray(PACK?.epilogueEvents)) {
      EP_REG = true;
      EP.registerExternalEvents(PACK.epilogueEvents);
    }
  }

  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._itaWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._itaWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const logs = origApply.apply(this, arguments) || [];
        if (!isITA(state) || !isPostPrologue(state)) return logs;

        const is = ensureItaState(state);
        const reg = PACK?.regions?.[is.region] || { icon: "🏛️", name: "Roma" };
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};
        let note = `${reg.icon} [${reg.name}] Rotina imperial romana concluída.`;

        if (f === "treino_fisico") {
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + 6);
          state.stats.vontade = Math.min(140, (state.stats.vontade || 0) + 3);
          is.fame += 10;
          note = `🥊 [Dojo Ippo Boxing] Treino de ringue rendeu +6 Atl, +3 Von e +10 Fama!`;
        } else if (f === "trabalho" || f === "trabalhar") {
          const u = is.region === "norte" ? 26 : 18;
          state.stats.unidades = (state.stats.unidades || 0) + u;
          note = `⚓ [Porto de Veneza] Contratos imperiais renderam +${u} Uni.`;
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          is.fame += 14;
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 4);
          note = `👑 [Corte de Kaiser] Prestígio elevado (+4 Ami • +14 Fama).`;
        } else if (f === "treino_magico") {
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + 4);
          is.fame += 8;
          note = `🤖 [Deusa Máquina] Calibração tecnomágica (+4 Arc • +8 Fama).`;
        } else if (f === "descansar") {
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 12);
          note = `♨️ [Termas de Roma] Recuperação completa (+12 Saúde extra).`;
        }

        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: note, chips: ["Itália", `Sombras ${is.shadowControl}%`] });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._itaWrapped) {
      Run._itaWrapped = true;
      ["saveRun", "setRunFocus", "createRun"].forEach((fn) => {
        if (typeof Run[fn] === "function") {
          const orig = Run[fn];
          Run[fn] = function (state) {
            const res = orig.apply(this, arguments);
            const target = fn === "createRun" ? res : state;
            if (target && typeof target === "object") {
              window.MVLife._ACTIVE_RUN = target;
              if (isITA(target)) ensureItaState(target);
              syncFocusDefs(target);
            }
            return res;
          };
        }
      });
      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          registerEpilogues();
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && isITA(target) && picked?.itaMod) {
            applyItaMod(target, picked.itaMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._itaWrapped) {
      PvE._itaWrapped = true;
      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.itaMod && !cb._itaWinApplied) {
          cb._itaWinApplied = true;
          applyItaMod(state, cb.questOnWin.itaMod);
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

  function renderItaHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existing = document.getElementById("mv-ita-hud");
    if (!run || !isITA(run) || run.phase !== "cycles") {
      if (existing) existing.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const is = ensureItaState(run);
    const regBtns = ["roma", "norte", "reggio"].map((id) => {
      const r = PACK?.regions?.[id];
      if (!r) return "";
      const act = is.region === id;
      return `<button type="button" data-ita-reg="${id}" style="flex:1;padding:3px 4px;font-size:10px;border-radius:6px;border:1px solid ${act ? "#ef4444" : "rgba(148,163,184,0.3)"};background:${act ? "rgba(127,29,29,0.88)" : "rgba(15,23,42,0.75)"};color:${act ? "#fee2e2" : "#cbd5e1"};cursor:pointer;">${r.icon} ${r.name.split(" ")[0]}</button>`;
    }).join("");

    let hud = existing;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-ita-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(48,14,18,0.95),rgba(20,16,32,0.95));border:1px solid rgba(239,68,68,0.52);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#fecaca;">🏛️ Itália • Império de Roma</strong>
        <span style="font-size:10px;color:#fbbf24;font-weight:700;">${is.coliseuChamp ? "👑 Campeão Coliseu" : `Fama ${is.fame}`}</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:5px;">
        <span>🌑 Sombras: <b style="color:#f87171;">${is.shadowControl}%</b></span>
        <span>⚖️ Julgamentos: <b style="color:#fbbf24;">${is.trialsWon}</b></span>
      </div>
      <div style="display:flex;gap:4px;margin-bottom:6px;">${regBtns}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <button type="button" data-ita-act="coliseu" ${is.coliseuChamp ? "disabled" : ""} style="padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(251,191,36,0.55);background:rgba(120,53,15,0.78);color:#fef3c7;cursor:pointer;opacity:${is.coliseuChamp ? "0.45" : "1"};">🏛️ Coliseu (${is.coliseuStage}/3)</button>
        <button type="button" data-ita-act="trial" style="padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(239,68,68,0.55);background:rgba(127,29,29,0.78);color:#fee2e2;cursor:pointer;">⚖️ Julgamento</button>
        <button type="button" data-ita-act="sombras" style="grid-column:span 2;padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(168,85,247,0.55);background:rgba(59,7,100,0.78);color:#f3e8ff;cursor:pointer;">🌑 Expedição: Terras das Sombras (${is.shadowControl}%)</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(239,68,68,0.2);color:#fee2e2;font-size:10.5px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._ITA_DOM_BOUND) return;
    window.MVLife._ITA_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const rBtn = e.target.closest("[data-ita-reg]");
      if (rBtn) {
        const run = getActiveRun();
        if (!run) return;
        renderItaHud(travelRegion(run, rBtn.dataset.itaReg).msg);
        return;
      }
      const actBtn = e.target.closest("[data-ita-act]");
      if (!actBtn || actBtn.disabled) return;
      e.preventDefault(); e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = actBtn.dataset.itaAct;
      let ev = null;
      if (act === "coliseu") ev = buildColiseuEvent(run);
      else if (act === "trial") ev = buildTrialByCombatEvent(run);
      else if (act === "sombras") ev = buildShadowLandsEvent(run);
      if (ev) {
        try { window.MVLife?.UI?.stopTimeline?.(); } catch (_) {}
        run.pendingEvent = ev;
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        try { window.MVLife?.UI?.renderRunStage?.(); } catch (_) {}
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-ita-hud") && document.querySelector(".focus-btn-v2")) renderItaHud();
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_ITALIA = data;
    syncFocusDefs(getActiveRun());
    registerEpilogues();
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack(LOC_ID, { name: data.meta?.name || "Itália", events: data.events || [] });
    }
    renderItaHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) applyPackData(PACK);
    else if (typeof fetch === "function") {
      fetch("./data/continent-italia.json?v=3.16.0").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) applyPackData(d); }).catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") { document.addEventListener("DOMContentLoaded", init); setTimeout(init, 500); }

  window.MVLife.ContinentItalia = {
    init, applyPackData, syncFocusDefs, ensureItaState, travelRegion,
    buildColiseuEvent, buildTrialByCombatEvent, buildShadowLandsEvent
  };
})();
