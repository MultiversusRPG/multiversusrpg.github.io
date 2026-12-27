(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_ELT_LOADED) return;
  window.MVLife._PACK_ELT_LOADED = true;

  let PACK = window.MVLife._PACK_ELTORIEL || null;
  const LOC_ID = "eltoriel";

  const isEltRegion = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));
  const isEltActive = (st) => isEltRegion(st) && st?.eltState?.side === "eltoriel";

  function ensureEltFortState(state) {
    if (!state) return null;
    state.eltState = state.eltState || { side: "eltoriel", warTension: 10 };
    if (typeof state.eltState.shieldEnergy !== "number") state.eltState.shieldEnergy = 65;
    if (typeof state.eltState.siegePressure !== "number") state.eltState.siegePressure = 25;
    if (typeof state.eltState.nexusCrystals !== "number") state.eltState.nexusCrystals = 1;
    if (typeof state.eltState.siegeWaveTier !== "number") state.eltState.siegeWaveTier = 1;
    if (typeof state.eltState.arsenalBuys !== "number") state.eltState.arsenalBuys = 0;
    if (typeof state.eltState.eltQuestStage !== "number") state.eltState.eltQuestStage = 0;
    if (typeof state.eltState.eltQuestDone !== "boolean") state.eltState.eltQuestDone = false;
    if (!Array.isArray(state.eltState.wavesCleared)) state.eltState.wavesCleared = [];
    return state.eltState;
  }

  function getActiveRun() {
    if (window.MVLife?._ACTIVE_RUN) return window.MVLife._ACTIVE_RUN;
    try {
      if (typeof window.MVLife?.Run?.loadRun === "function") return window.MVLife.Run.loadRun();
    } catch (_) {}
    return null;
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

  // Zero Flicker: aplica os 9 focos de Eltoriel in-place quando side === "eltoriel"
  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) {
      Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    }
    if (!state || !isEltActive(state) || !PACK?.focusOverrides) return;
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (PACK.focusOverrides[f.id]) Object.assign(f, base, PACK.focusOverrides[f.id]);
    });
  }

  function getArsenalCost(state) {
    const ori = String(state?.originId || "humano").toLowerCase();
    if (ori === "humano") return 22;
    if (ori === "mago") return 40;
    return 30;
  }

  // 1) Ações da HUD: Recarregar Escudo, Arsenal de Eltoriel, Expedição à Fissura e Defender Cerco
  function rechargeShield(state) {
    if (!isEltActive(state)) return { ok: false, msg: "Disponível apenas em Eltoriel." };
    const es = ensureEltFortState(state);
    state.stats = state.stats || {};
    const ori = String(state.originId || "humano").toLowerCase();
    const uniCost = ori === "humano" ? 14 : 20;

    if (es.nexusCrystals >= 1) {
      es.nexusCrystals -= 1;
      es.shieldEnergy = Math.min(100, es.shieldEnergy + 35);
      es.siegePressure = Math.max(0, es.siegePressure - 15);
      const msg = `⚡ Cristal Nexus injetado no reator! Escudo ${es.shieldEnergy}% e Cerco -15%.`;
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🏰 [Campo de Força] ${msg}`, chips: ["Eltoriel"] });
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      return { ok: true, msg };
    }

    if (Number(state.stats.unidades || 0) >= uniCost) {
      state.stats.unidades -= uniCost;
      es.shieldEnergy = Math.min(100, es.shieldEnergy + 28);
      es.siegePressure = Math.max(0, es.siegePressure - 10);
      const msg = `⚡ Energia comprada (-${uniCost} Uni)! Escudo ${es.shieldEnergy}% e Cerco -10%.`;
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🏰 [Campo de Força] ${msg}`, chips: ["Eltoriel"] });
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      return { ok: true, msg };
    }

    return { ok: false, msg: `Precisa de 1 Cristal Nexus ou ${uniCost} Unidades.` };
  }

  function buyArsenalUpgrade(state) {
    if (!isEltActive(state)) return { ok: false, msg: "Disponível apenas em Eltoriel." };
    const es = ensureEltFortState(state);
    if (es.arsenalBuys >= 4) return { ok: false, msg: "Limite de 4 upgrades do Arsenal de Eltoriel atingido." };
    const cost = getArsenalCost(state);
    state.stats = state.stats || {};
    if (Number(state.stats.unidades || 0) < cost) return { ok: false, msg: `Precisa de ${cost} Unidades.` };

    state.stats.unidades -= cost;
    es.arsenalBuys += 1;
    if (state.fighter) {
      state.fighter.pg = Number(state.fighter.pg || 55) + 7;
      state.fighter.hpMax = Number(state.fighter.hpMax || 180) + 22;
      state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + 22);
      state.fighter.defense = Number(state.fighter.defense || 8) + 2;
    }
    const msg = `🏭 Upgrade Bélico instalado (-${cost} Uni → +7 PG, +22 HP Máx, +2 Def permanentes)!`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🏭 [Arsenal de Eltoriel] ${msg}`, chips: ["Eltoriel"] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function buildFissureRunEvent(state) {
    return {
      id: `ev_elt_fissure_trip_${state.cycle || 12}`,
      category: "regional",
      _isEltFissureTrip: true,
      npcName: "🌀 EXPEDIÇÃO DE ELTORIEL À FISSURA",
      renderedText: "Você embarca no transporte blindado de Eltoriel rumo à Fissura para extrair Cristais Nexus antes que o Campo de Força de Gales caia. A equipe de Red (Hydreigon, Haxorus e Tyranitar) garante a perímetro externo.",
      choices: [
        {
          label: "💎 Minerar na borda profunda da Fissura (+2 Cristais Nexus • -10 Saúde • +5 Exp)",
          effects: { saude: -10, experiencia: 5 },
          eltMod: { crystals: 2, energyDelta: 10 },
          log: "Você extraiu 2 Cristais Nexus puros sob tempestade dimensional!"
        },
        {
          label: "⚡ Coleta rápida na rota segura (+1 Cristal Nexus • +18 Uni)",
          effects: { unidades: 18, experiencia: 3 },
          eltMod: { crystals: 1 },
          log: "Extração limpa: 1 Cristal Nexus e excedente vendido no retorno."
        }
      ]
    };
  }

  function buildSiegeWaveCombat(tierNum, extraMod = {}) {
    const waves = PACK?.siegeWaves || [];
    const w = waves.find((x) => x.tier === tierNum) || waves[0];
    if (!w) return null;
    return {
      enemy: {
        name: w.name,
        icon: w.icon,
        hp: w.hp,
        pg: w.pg,
        def: w.def,
        xp: w.xp,
        uni: w.uni,
        skills: w.skills || []
      },
      onWin: {
        effects: { atletismo: 6, experiencia: 6 },
        eltMod: {
          waveCleared: w.id,
          siegeDelta: -38,
          energyDelta: 12,
          bumpWaveTier: true,
          pgBonus: 4 + tierNum,
          hpBonus: 14,
          ...extraMod
        },
        log: `🛡️ CERCO REPELIDO! ${w.allyNote} Você derrotou ${w.name}!`
      }
    };
  }

  function buildSiegeDefenseEvent(state) {
    const es = ensureEltFortState(state);
    const tier = Math.min(4, Math.max(1, Number(es.siegeWaveTier || 1)));
    const w = (PACK?.siegeWaves || []).find((x) => x.tier === tier) || PACK?.siegeWaves?.[0];
    if (!w) return null;

    return {
      id: `ev_elt_siege_wave_${tier}_${state.cycle || 12}`,
      category: "regional",
      _isEltSiegeWave: true,
      npcName: `🛡️ CERCO DE GALES • HORDA TIER ${tier}`,
      renderedText: `Alarme nas muralhas de Eltoriel! ${w.name} avança sobre o Campo de Força (${es.shieldEnergy}%). ${w.allyNote}`,
      choices: [
        {
          label: `⚔️ Defender as muralhas contra ${w.name} (Combate PvE • Reduz Cerco e fortalece PG)`,
          questCombat: buildSiegeWaveCombat(tier),
          log: `Você saltou para o front de Gales contra ${w.name}!`
        },
        {
          label: "⚡ Sobrecarregar o Campo de Força para repelir à distância (-25% Energia • -22 Cerco)",
          effects: { vontade: 4 },
          eltMod: { energyDelta: -25, siegeDelta: -22 },
          log: "O escudo absorveu o impacto da artilharia inglesa, mas drenou muita energia."
        }
      ]
    };
  }

  function buildContinentQuestStage(state, stageNum) {
    const q = PACK?.continentQuest;
    if (!q || !Array.isArray(q.stages)) return null;
    const raw = q.stages.find((s) => s.stage === stageNum);
    if (!raw) return null;
    const ev = JSON.parse(JSON.stringify(raw));
    ev.renderedText = ev.text;
    ev._isEltQuest = true;

    ev.choices.forEach((ch) => {
      if (ch.eltBossWave) {
        ch.questCombat = buildSiegeWaveCombat(ch.eltBossWave, ch.eltMod || {});
      }
    });

    const ori = String(state?.originId || "humano").toLowerCase();
    if (stageNum === 1 && ori === "humano") {
      ev.choices.push({
        label: "🏭 [Humano • Fortaleza da Humanidade] Comandar a artilharia integrada de Eltoriel (+Uni • -Cerco)",
        effects: { unidades: 34, atletismo: 6, experiencia: 6 },
        eltMod: { nextStage: 2, siegeDelta: -24, energyDelta: 12, routeFlag: "elt_q_humano_artilharia" },
        log: "Como humano no comando da tecnologia de Eltoriel, você virou a batalha no Rio Wellow!"
      });
    }
    return ev;
  }

  function applyEltMod(state, mod) {
    if (!state || !mod) return;
    const es = ensureEltFortState(state);
    if (mod.energyDelta) es.shieldEnergy = Math.max(0, Math.min(100, es.shieldEnergy + Number(mod.energyDelta)));
    if (mod.siegeDelta) es.siegePressure = Math.max(0, Math.min(100, es.siegePressure + Number(mod.siegeDelta)));
    if (mod.crystals) es.nexusCrystals = Math.max(0, es.nexusCrystals + Number(mod.crystals));
    if (mod.warShift) es.warTension = Math.max(-100, Math.min(100, Number(es.warTension || 0) + Number(mod.warShift)));
    if (mod.bumpWaveTier) es.siegeWaveTier = Math.min(4, Number(es.siegeWaveTier || 1) + 1);
    if (mod.waveCleared && !es.wavesCleared.includes(mod.waveCleared)) es.wavesCleared.push(mod.waveCleared);
    if (mod.nextStage) es.eltQuestStage = Number(mod.nextStage);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (mod.powerLoss && state.fighter) {
      state.fighter.pg = Math.max(30, Number(state.fighter.pg || 55) - 6);
    }
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }
    if (mod.finishQuest) {
      es.eltQuestStage = 4;
      es.eltQuestDone = true;
      es.siegeOutcome = mod.siegeOutcome || "concluido";
      if (mod.endingFlag) applyFlags(state, [mod.endingFlag]);
      if (mod.mood && state.livingWorld?.continents?.[LOC_ID]) {
        state.livingWorld.continents[LOC_ID].mood = mod.mood;
      }
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `🏆 [Cerco de Gales Concluído] ${mod.endingLabel || "Destino de Eltoriel Selado"}!`,
        chips: ["Eltoriel", "Quest Concluída"]
      });
    }
  }

  // 2) Wrappers (WorldPulse + Run + PvE)
  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._eltFortWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._eltFortWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const prevLen = Array.isArray(state?.chronicle) ? state.chronicle.length : 0;
        const logs = origApply.apply(this, arguments) || [];
        if (!isEltActive(state) || !isPostPrologue(state)) return logs;

        if (Array.isArray(state.chronicle) && state.chronicle.length > prevLen) {
          const added = state.chronicle.length - prevLen;
          for (let i = added - 1; i >= 0; i--) {
            const it = state.chronicle[i];
            if (it && Array.isArray(it.chips) && ((it.chips.includes("Mundo Vivo v3.0") || it.chips.includes("Crônica do Mundo")) || it.chips.includes("Crônica do Mundo")) && String(it.text || "").includes("[Eltoriel")) {
              state.chronicle.splice(i, 1);
            }
          }
        }

        const es = ensureEltFortState(state);
        const ori = String(state.originId || "humano").toLowerCase();
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};

        // Dreno natural do Cerco de Gales todo ano
        let eDelta = -10;
        let sDelta = 12;
        let note = "🏰 [Eltoriel] Guarnição sob o Cerco de Gales.";

        if (f === "trabalho" || f === "trabalhar") {
          const uGain = ori === "humano" ? 26 : ori === "mago" ? 12 : 18;
          state.stats.unidades = (state.stats.unidades || 0) + uGain;
          note = `🏭 [Indústria de Eltoriel] Contratos bélicos renderam +${uGain} Uni.`;
        } else if (f === "treino_fisico") {
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + 4);
          sDelta = -8;
          note = "🛡️ [Front de Gales] Combateu a vanguarda inglesa (+4 Atl • -8% Cerco).";
        } else if (f === "experiencia") {
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 4);
          state.stats.vontade = Math.min(140, (state.stats.vontade || 0) + 2);
          sDelta = -4;
          note = "📡 [Tática de Madara] Refinou estratégia de cerco (+4 Exp • +2 Von).";
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          const am = ori === "humano" ? 5 : ori === "mago" ? 1 : 3;
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + am);
          eDelta = 0;
          note = `🎖️ [Conselho de Red] Elevou o moral da fortaleza (+${am} Ami • manteve o Escudo).`;
        } else if (f === "treino_magico") {
          const arcDelta = ori === "mago" ? -2 : 3;
          if (arcDelta > 0) state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + arcDelta);
          eDelta = 4;
          note = ori === "mago"
            ? "🚫 [Supressão Antimágica] As muralhas de Eltoriel suprimiram seu fluxo arcano (+4% Escudo)."
            : "⚡ [Reator Nexus] Canalizou energia residual (+3 Arc • +4% Escudo).";
        } else if (f === "descansar") {
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 10);
          note = "🏥 [Bunker Blindado] Recuperou +10 Saúde extra longe da artilharia.";
        }

        es.shieldEnergy = Math.max(0, Math.min(100, es.shieldEnergy + eDelta));
        es.siegePressure = Math.max(0, Math.min(100, es.siegePressure + sDelta));

        if (es.shieldEnergy < 30) {
          state.stats.saude = Math.max(5, (state.stats.saude || 60) - 5);
          note += " ⚠️ Escudo Crítico (<30%): racionamento e desgaste (-5 Saúde)!";
        } else if (es.shieldEnergy >= 70) {
          state.stats.unidades = (state.stats.unidades || 0) + 6;
          note += " ✅ Escudo Estável (+6 Uni extra).";
        }

        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Ano ${state.cycle || 1}`,
          text: note,
          chips: ["Eltoriel", `Escudo ${es.shieldEnergy}%`]
        });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._eltFortWrapped) {
      Run._eltFortWrapped = true;

      ["saveRun", "setRunFocus", "createRun"].forEach((fn) => {
        if (typeof Run[fn] === "function") {
          const orig = Run[fn];
          Run[fn] = function (state) {
            const res = orig.apply(this, arguments);
            const target = fn === "createRun" ? res : state;
            if (target && typeof target === "object") {
              window.MVLife._ACTIVE_RUN = target;
              syncFocusDefs(target);
            }
            return res;
          };
        }
      });

      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          window.MVLife._ACTIVE_RUN = state;
          syncFocusDefs(state);
          if (state && isEltActive(state) && isPostPrologue(state) && !state.pendingEvent) {
            const es = ensureEltFortState(state);
            const cyc = Number(state.cycle || 11);

            // A) Horda do Cerco quando Pressão >= 80
            if (es.siegePressure >= 80 && cyc - Number(es.lastSiegeWaveCycle || 0) >= 3) {
              es.lastSiegeWaveCycle = cyc;
              state.pendingEvent = buildSiegeDefenseEvent(state);
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }

            // B) Quest de Eltoriel (Ciclos 13 / 16 / 19)
            if (!es.eltQuestDone) {
              if (es.eltQuestStage === 0 && cyc >= 13) {
                es.eltQuestStage = 1;
                state.pendingEvent = buildContinentQuestStage(state, 1);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (es.eltQuestStage === 2 && cyc >= 16) {
                state.pendingEvent = buildContinentQuestStage(state, 2);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (es.eltQuestStage === 3 && cyc >= 19) {
                state.pendingEvent = buildContinentQuestStage(state, 3);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
            }
          }
          return origStep.apply(this, arguments);
        };
      }

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          window.MVLife._ACTIVE_RUN = state;
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && isEltActive(target) && picked?.eltMod) {
            applyEltMod(target, picked.eltMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._eltFortWrapped) {
      PvE._eltFortWrapped = true;
      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.eltMod && !cb._eltOnWinApplied) {
          cb._eltOnWinApplied = true;
          applyEltMod(state, cb.questOnWin.eltMod);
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

  // 3) HUD Interativa de Eltoriel
  function renderEltHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existingHud = document.getElementById("mv-elt-hud");
    if (!run || !isEltActive(run) || run.phase !== "cycles") {
      if (existingHud) existingHud.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const es = ensureEltFortState(run);
    const arsCost = getArsenalCost(run);
    const ori = String(run.originId || "humano").toLowerCase();
    const shColor = es.shieldEnergy < 30 ? "#ef4444" : es.shieldEnergy >= 70 ? "#38bdf8" : "#f59e0b";
    const sgColor = es.siegePressure >= 80 ? "#ef4444" : "#f59e0b";

    let hud = existingHud;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-elt-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(15,23,42,0.95),rgba(30,41,59,0.95));border:1px solid rgba(56,189,248,0.5);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#7dd3fc;">🏰 Eltoriel • Cerco de Gales</strong>
        <span style="font-size:10.5px;color:${ori === "humano" ? "#4ade80" : ori === "mago" ? "#fb7185" : "#cbd5e1"};font-weight:700;">${ori === "humano" ? "Bônus Humano" : ori === "mago" ? "Hostil a Magos" : "Fortaleza"}</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:3px;">
        <span>⚡ Escudo: <b style="color:${shColor};">${es.shieldEnergy}%</b></span>
        <span>🛡️ Cerco: <b style="color:${sgColor};">${es.siegePressure}%</b></span>
        <span>💎 Cristais: <b style="color:#a78bfa;">${es.nexusCrystals}</b></span>
      </div>
      <div style="height:5px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;margin-bottom:7px;">
        <div style="width:${es.shieldEnergy}%;height:100%;background:${shColor};transition:width .25s;"></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <button type="button" data-elt-act="recharge" style="padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(56,189,248,0.55);background:rgba(12,74,110,0.78);color:#e0f2fe;cursor:pointer;">⚡ Recarregar Escudo</button>
        <button type="button" data-elt-act="fissure" style="padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(168,85,247,0.55);background:rgba(88,28,135,0.75);color:#f3e8ff;cursor:pointer;">🌀 Ir à Fissura</button>
        <button type="button" data-elt-act="arsenal" ${es.arsenalBuys >= 4 || (run.stats?.unidades || 0) < arsCost ? "disabled" : ""} style="padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(251,191,36,0.55);background:rgba(120,53,15,0.75);color:#fef3c7;cursor:pointer;opacity:${es.arsenalBuys >= 4 || (run.stats?.unidades || 0) < arsCost ? "0.5" : "1"};">🏭 Arsenal (${arsCost} Uni)</button>
        <button type="button" data-elt-act="siege" style="padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(239,68,68,0.55);background:rgba(127,29,29,0.78);color:#fee2e2;cursor:pointer;">🛡️ Defender (T${es.siegeWaveTier})</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(56,189,248,0.2);border:1px solid rgba(56,189,248,0.45);color:#e0f2fe;font-size:11px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._ELT_DOM_BOUND) return;
    window.MVLife._ELT_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-elt-act]");
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = btn.dataset.eltAct;
      if (act === "recharge") renderEltHud(rechargeShield(run).msg);
      else if (act === "arsenal") renderEltHud(buyArsenalUpgrade(run).msg);
      else if (act === "fissure") {
        run.pendingEvent = buildFissureRunEvent(run);
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        renderEltHud("🌀 Expedição à Fissura pronta! Clique em +1 ou aguarde o evento abrir.");
      } else if (act === "siege") {
        const ev = buildSiegeDefenseEvent(run);
        if (ev) {
          run.pendingEvent = ev;
          try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
          renderEltHud("🛡️ Horda do Cerco de Gales engajada! Clique em +1 ou aguarde o combate.");
        }
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-elt-hud") && document.querySelector(".focus-btn-v2")) {
          renderEltHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_ELTORIEL = data;
    syncFocusDefs(getActiveRun());
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack("eltoriel_fortaleza", {
        name: data.meta?.name || "Eltoriel",
        events: data.events || []
      });
    }
    renderEltHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/continent-eltoriel.json?v=3.8.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyPackData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 450);
  }

  window.MVLife.ContinentEltoriel = {
    init,
    applyPackData,
    syncFocusDefs,
    rechargeShield,
    buyArsenalUpgrade,
    buildFissureRunEvent,
    buildSiegeDefenseEvent,
    buildContinentQuestStage
  };
})();
