(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_GRE_LOADED) return;
  window.MVLife._PACK_GRE_LOADED = true;

  let PACK = window.MVLife._PACK_GRECIA || null;
  let EP_REG = false;
  const LOC_ID = "grecia";

  const isGRE = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

  function getActiveRun() {
    if (window.MVLife?._ACTIVE_RUN) return window.MVLife._ACTIVE_RUN;
    try {
      if (typeof window.MVLife?.Run?.loadRun === "function") return window.MVLife.Run.loadRun();
    } catch (_) {}
    return null;
  }

  function ensureGreState(state) {
    if (!state) return null;
    state.greState = state.greState || {
      region: "athenas",
      votes: 20,
      olimpoStage: 0,       // 0..3 (Torneio do Grande Olimpo + Revelação Apolo/Ares/Treze)
      olimpoOutcome: null,  // "12_olimpiano" | "derrotou_ares" | "revelou_conselho"
      shadowControl: 25     // 0..100% — Guerra Territorial nas Terras das Sombras
    };
    return state.greState;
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
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🎁 [Relíquia da Grécia] Recebeu ${it.icon} ${it.name} (${it.rarity}) — ${it.effectText}`, chips: ["Grécia", `Rank ${it.rarity}`] });
    return it;
  }

  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    if (!state || !isGRE(state) || !PACK?.focusOverrides) return;
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (PACK.focusOverrides[f.id]) Object.assign(f, base, PACK.focusOverrides[f.id]);
    });
  }

  function travelRegion(state, regionId) {
    if (!isGRE(state) || !PACK?.regions?.[regionId]) return { ok: false, msg: "Região inválida." };
    const gs = ensureGreState(state);
    gs.region = regionId;
    const r = PACK.regions[regionId];
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg: `${r.icon} Viajou para ${r.name} — ${r.perk}.` };
  }

  // 1) Questline do Torneio do Grande Olimpo (3 Etapas + Revelação Apolo / Ares / Treze)
  function buildOlimpoTournamentEvent(state) {
    const gs = ensureGreState(state);
    const e = PACK.enemies;

    if (gs.olimpoStage === 0) {
      return {
        id: `ev_gre_oli_1_${state.cycle || 12}`,
        category: "arc",
        _isGreEvent: true,
        npcName: "⚡ TORNEIO DO GRANDE OLIMPO (1/3) • A VAGA DO 13º DEUS",
        renderedText: "Os Mensageiros proclamam em Athenas o Torneio do Grande Olimpo pela lendária vaga de 13º Deus do Olimpo! Na primeira rodada, você enfrenta o campeão espartano Leônidas Arcano sob o céu estranhamente mais frio.",
        choices: [
          {
            label: `⚔️ Enfrentar ${e.olimpo_campeao_sparta.name} (Combate PvE • +25 Votos • +75 Uni)`,
            questCombat: {
              enemy: { ...e.olimpo_campeao_sparta },
              onWin: { effects: { arcanismo: 6, atletismo: 5 }, greMod: { olimpoStage: 1, votes: 25, pgBonus: 5 }, log: "⚡ Você superou a falange espartana e avançou às semifinais do Olimpo!" }
            },
            log: "Você entrou na arena sagrada do Grande Olimpo!"
          },
          { label: "Adiar a inscrição e acumular mais Votos", effects: { vontade: 2 }, log: "Você observou as chaves do torneio." }
        ]
      };
    }

    if (gs.olimpoStage === 1) {
      return {
        id: `ev_gre_oli_2_${state.cycle || 14}`,
        category: "arc",
        _isGreEvent: true,
        npcName: "⛵ TORNEIO DO GRANDE OLIMPO (2/3) • CÉUS DE TEBAS",
        renderedText: "Na semifinal suspensa sobre as nuvens, o Almirante Primevense da Frota Voadora de Tebas desafia seu direito de subir ao Olimpo — enquanto o Sol de Apolo falha por um segundo inteiro, mergulhando a arena em penumbra.",
        choices: [
          {
            label: `⛵ Enfrentar ${e.olimpo_almirante_tebas.name} (Boss PvE • +35 Votos • Estandarte de Athenas S)`,
            questCombat: {
              enemy: { ...e.olimpo_almirante_tebas },
              onWin: { effects: { arcanismo: 7, experiencia: 6 }, greMod: { olimpoStage: 2, votes: 35, pgBonus: 6, grantItemKey: "estandarte_votos_athenas" }, log: "⛵ Vitória celeste! As portas douradas do Trono do Olimpo se abriram para você!" }
            },
            log: "Feitiços aéreos iluminam as nuvens acima de Athenas!"
          }
        ]
      };
    }

    // Etapa 3/3 — A GRANDE REVELAÇÃO (Morte de Apolo + Sol sem energia infinita + Treze sequestrado por Ares, 1º Arcano da Força!)
    return {
      id: `ev_gre_oli_3_revelacao_${state.cycle || 16}`,
      category: "arc",
      _isGreEvent: true,
      npcName: "☀️ GRANDE OLIMPO (FINAL 3/3) • A VERDADE SOBRE APOLO, ARES & TREZE",
      renderedText: "No salão vazio do Grande Olimpo, a verdade proibida é revelada diante de você: APOLO MORREU E DESAPARECEU NA GRANDE ASCENSÃO — o Sol criado por ele para iluminar a Dimensão X deixou de gerar energia infinita e está enfraquecendo! E o jovem que deveria ser o 13º (Treze) era, na verdade, um Realitas sequestrado por ARES — o Primeiro Arcano Ascendido da Força! A vaga real aberta diante de você é a de 12º DEUS DO OLIMPO!",
      choices: [
        {
          label: "⚡ Assumir o Trono vago como o 12º DEUS DO OLIMPO (Relíquia MV Manto do 12º Olimpiano +12 PG!)",
          effects: { arcanismo: 10, vontade: 10, amizade: 8 },
          greMod: { olimpoStage: 3, olimpoOutcome: "12_olimpiano", votes: 60, pgBonus: 12, hpBonus: 30, grantItemKey: "manto_12_olimpiano", routeFlag: "gre_12_olimpiano" },
          log: "⚡ O relâmpago coroou sua fronte: você ascendeu como o 12º Deus do Grande Olimpo!"
        },
        {
          label: "🔥 Confrontar ARES (1º Arcano da Força) pelo sequestro do Realitas Treze (Boss PvE • Lança de Ares SS!)",
          questCombat: {
            enemy: { ...e.olimpo_ares_forca },
            onWin: {
              effects: { atletismo: 10, vontade: 10, arcanismo: 8 },
              greMod: { olimpoStage: 3, olimpoOutcome: "derrotou_ares", votes: 65, pgBonus: 14, hpBonus: 35, grantItemKey: "lanca_ares_forca", routeFlag: "gre_derrotou_ares" },
              log: "🔥 FEITO MÍTICO! Você derrotou Ares, o 1º Arcano da Força, e expôs o sequestro de Treze!"
            }
          },
          log: "Você encarou Ares no salão do Olimpo pelo que ele fez na Ascensão!"
        },
        {
          label: "⚖️ Descer a Athenas e revelar tudo ao Conselho dos Votos (+10 Exp • +10 Ami • +90 Uni)",
          effects: { experiencia: 10, amizade: 10, unidades: 90 },
          greMod: { olimpoStage: 3, olimpoOutcome: "revelou_conselho", votes: 50, grantItemKey: "estandarte_votos_athenas", routeFlag: "gre_revelou_conselho" },
          log: "⚖️ A revelação sobre o Sol de Apolo e Ares abalou Athenas — o Conselho dos Votos uniu-se sob sua liderança!"
        }
      ]
    };
  }

  // 2) Expedição às Terras das Sombras (Warzinho de Terreno — Grécia vs Roma & Sombras)
  function buildShadowLandsEvent(state) {
    const gs = ensureGreState(state);
    const boss = PACK.enemies.sombras_horda_grecia;
    return {
      id: `ev_gre_sombras_${state.cycle || 13}`,
      category: "regional",
      _isGreEvent: true,
      npcName: `🌑 GUERRA DAS TERRAS DAS SOMBRAS (Domínio Grego: ${gs.shadowControl}%)`,
      renderedText: "A partir de Delfos e Sparta, as forças gregas disputam cada quilômetro das Terras das Sombras contra as legiões imperialistas de Roma e as maldições da guerra de Sunna.",
      choices: [
        {
          label: "⚔️ Purificar o setor e expulsar batedores de Roma (PvE • +25% Domínio • +115 Uni • +24 Votos)",
          questCombat: {
            enemy: { ...boss },
            onWin: {
              effects: { arcanismo: 7, atletismo: 6, unidades: 115 },
              greMod: { shadowControl: 25, votes: 24, routeFlag: "gre_dominou_sombras" },
              log: "🌑 Setor purificado sob a bandeira de Athenas e Delfos (+25% Domínio)!"
            }
          },
          log: "Você marchou para as Terras das Sombras além das muralhas de Delfos!"
        },
        {
          label: "⛵ Bombardeio tático com a Frota Voadora de Tebas (+15% Domínio • +45 Uni • +6 Exp)",
          effects: { unidades: 45, experiencia: 6 },
          greMod: { shadowControl: 15, votes: 14 },
          log: "A Frota Voadora de Tebas varreu o perímetro sem baixar a guarda de Sparta."
        }
      ]
    };
  }

  function applyGreMod(state, mod) {
    if (!state || !mod) return;
    const gs = ensureGreState(state);
    if (mod.votes) gs.votes = Number(gs.votes || 0) + Number(mod.votes);
    if (mod.olimpoStage) gs.olimpoStage = Math.max(gs.olimpoStage, Number(mod.olimpoStage));
    if (mod.olimpoOutcome) gs.olimpoOutcome = mod.olimpoOutcome;
    if (mod.shadowControl) gs.shadowControl = Math.max(0, Math.min(100, Number(gs.shadowControl || 25) + Number(mod.shadowControl)));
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
    if (WP && !WP._greWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._greWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const logs = origApply.apply(this, arguments) || [];
        if (!isGRE(state) || !isPostPrologue(state)) return logs;

        const gs = ensureGreState(state);
        const reg = PACK?.regions?.[gs.region] || { icon: "🏛️", name: "Athenas" };
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};
        let note = `${reg.icon} [${reg.name}] Promessa cumprida sob a Lei dos Votos.`;

        if (f === "treino_magico") {
          const a = gs.region === "athenas" ? 6 : 4;
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + a);
          gs.votes += 10;
          note = `✨ [Magia Antiga] Domínio arcano elevado (+${a} Arc • +10 Votos).`;
        } else if (f === "treino_fisico") {
          const at = gs.region === "sparta" ? 6 : 4;
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + at);
          gs.votes += 8;
          note = `🛡️ [Falange de Sparta] Treino rigoroso (+${at} Atl • +8 Votos).`;
        } else if (f === "trabalho" || f === "trabalhar") {
          const u = gs.region === "tebas" ? 26 : 18;
          state.stats.unidades = (state.stats.unidades || 0) + u;
          note = `⛵ [Frota Voadora de Tebas] Comércio celeste rendeu +${u} Uni.`;
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          gs.votes += 16;
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 4);
          if (String(state.originId || "").toLowerCase() === "divindade" && window.MVLife?.PackDivindade?.addFaith) {
            window.MVLife.PackDivindade.addFaith(state, 6);
          }
          note = `⚖️ [Conselho Grego] Assembleia garantiu +4 Ami e +16 Votos.`;
        } else if (f === "descansar") {
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 12);
          note = `🌿 [Jardins de Athenas] Descanso abençoado (+12 Saúde extra).`;
        }

        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: note, chips: ["Grécia", `Votos ${gs.votes}`] });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._greWrapped) {
      Run._greWrapped = true;
      ["saveRun", "setRunFocus", "createRun"].forEach((fn) => {
        if (typeof Run[fn] === "function") {
          const orig = Run[fn];
          Run[fn] = function (state) {
            const res = orig.apply(this, arguments);
            const target = fn === "createRun" ? res : state;
            if (target && typeof target === "object") {
              window.MVLife._ACTIVE_RUN = target;
              if (isGRE(target)) ensureGreState(target);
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
          if (target && isGRE(target) && picked?.greMod) {
            applyGreMod(target, picked.greMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._greWrapped) {
      PvE._greWrapped = true;
      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.greMod && !cb._greWinApplied) {
          cb._greWinApplied = true;
          applyGreMod(state, cb.questOnWin.greMod);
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

  function renderGreHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existing = document.getElementById("mv-gre-hud");
    if (!run || !isGRE(run) || run.phase !== "cycles") {
      if (existing) existing.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const gs = ensureGreState(run);
    const regBtns = ["athenas", "sparta", "delfos", "tebas"].map((id) => {
      const r = PACK?.regions?.[id];
      if (!r) return "";
      const act = gs.region === id;
      return `<button type="button" data-gre-reg="${id}" style="padding:3px 4px;font-size:10px;border-radius:6px;border:1px solid ${act ? "#38bdf8" : "rgba(148,163,184,0.3)"};background:${act ? "rgba(12,74,110,0.9)" : "rgba(15,23,42,0.75)"};color:${act ? "#e0f2fe" : "#cbd5e1"};cursor:pointer;">${r.icon} ${r.name}</button>`;
    }).join("");

    let hud = existing;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-gre-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(12,32,56,0.95),rgba(24,20,48,0.95));border:1px solid rgba(56,189,248,0.55);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#bae6fd;">⚡ Grécia • Grande Olimpo</strong>
        <span style="font-size:10px;color:#fbbf24;font-weight:700;">${gs.olimpoOutcome ? "⚡ Olimpo Selado" : `Votos ${gs.votes}`}</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:5px;">
        <span>🌑 Sombras: <b style="color:#38bdf8;">${gs.shadowControl}%</b></span>
        <span>☀️ Sol: <b style="color:#f59e0b;">Oscilando</b></span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:6px;">${regBtns}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <button type="button" data-gre-act="olimpo" ${gs.olimpoOutcome ? "disabled" : ""} style="padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(251,191,36,0.6);background:rgba(120,53,15,0.8);color:#fef3c7;cursor:pointer;opacity:${gs.olimpoOutcome ? "0.45" : "1"};">⚡ Torneio Olimpo (${gs.olimpoStage}/3)</button>
        <button type="button" data-gre-act="sombras" style="padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(168,85,247,0.55);background:rgba(59,7,100,0.78);color:#f3e8ff;cursor:pointer;">🌑 Sombras (${gs.shadowControl}%)</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(56,189,248,0.2);color:#e0f2fe;font-size:10.5px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._GRE_DOM_BOUND) return;
    window.MVLife._GRE_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const rBtn = e.target.closest("[data-gre-reg]");
      if (rBtn) {
        const run = getActiveRun();
        if (!run) return;
        renderGreHud(travelRegion(run, rBtn.dataset.greReg).msg);
        return;
      }
      const actBtn = e.target.closest("[data-gre-act]");
      if (!actBtn || actBtn.disabled) return;
      e.preventDefault(); e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = actBtn.dataset.greAct;
      let ev = null;
      if (act === "olimpo") ev = buildOlimpoTournamentEvent(run);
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
        if (!document.getElementById("mv-gre-hud") && document.querySelector(".focus-btn-v2")) renderGreHud();
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_GRECIA = data;
    syncFocusDefs(getActiveRun());
    registerEpilogues();
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack(LOC_ID, { name: data.meta?.name || "Grécia", events: data.events || [] });
    }
    renderGreHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) applyPackData(PACK);
    else if (typeof fetch === "function") {
      fetch("./data/continent-grecia.json?v=3.16.0").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) applyPackData(d); }).catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") { document.addEventListener("DOMContentLoaded", init); setTimeout(init, 510); }

  window.MVLife.ContinentGrecia = {
    init, applyPackData, syncFocusDefs, ensureGreState, travelRegion,
    buildOlimpoTournamentEvent, buildShadowLandsEvent
  };
})();
