(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_CP_LOADED) return;
  window.MVLife._PACK_CP_LOADED = true;

  let PACK = window.MVLife._PACK_CIDADE_PROGRESSO || null;
  const LOC_ID = "cidade_progresso";

  const isCP = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

  function ensureCpState(state) {
    if (!state) return null;
    state.cpState = state.cpState || {
      pole: "rua_de_tras", // "rua_de_tras" | "ninho"
      fixerGrade: 9,       // 9 -> 5 -> 3 -> 1 -> 0 (Cor)
      fixerRep: 0,
      warBalance: 0,       // -100 (Rua de Trás) .. +100 (Ninho / Universe Corp)
      implantsBought: 0,
      bpContractCount: 0,
      bossesDefeated: [],
      questStage: 0,
      questDone: false
    };
    if (!Array.isArray(state.cpState.bossesDefeated)) state.cpState.bossesDefeated = [];
    return state.cpState;
  }

  function getFixerGradeLabel(grade) {
    if (grade <= 0) return "Fixer Cor";
    return `Fixer Grau ${grade}`;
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

  function addFixerRep(state, delta) {
    const cs = ensureCpState(state);
    if (!cs || !delta) return 0;
    cs.fixerRep = Math.max(0, Number(cs.fixerRep || 0) + Number(delta));
    const oldG = cs.fixerGrade;
    if (cs.fixerRep >= 140 || cs.bossesDefeated.includes("sr_kang")) cs.fixerGrade = 0;
    else if (cs.fixerRep >= 95 || cs.bossesDefeated.includes("black_pink")) cs.fixerGrade = Math.min(cs.fixerGrade, 1);
    else if (cs.fixerRep >= 55) cs.fixerGrade = Math.min(cs.fixerGrade, 3);
    else if (cs.fixerRep >= 25) cs.fixerGrade = Math.min(cs.fixerGrade, 5);

    if (cs.fixerGrade < oldG) {
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `🏙️ [Associação de Fixers] Você subiu para ${getFixerGradeLabel(cs.fixerGrade)} no Distrito U!`,
        chips: ["Cidade do Progresso", getFixerGradeLabel(cs.fixerGrade)]
      });
    }
    return cs.fixerRep;
  }

  function shiftWar(state, delta) {
    const cs = ensureCpState(state);
    if (!cs || !delta) return 0;
    cs.warBalance = Math.max(-100, Math.min(100, Number(cs.warBalance || 0) + Number(delta)));
    return cs.warBalance;
  }

  // Zero Flicker: troca Run.FOCUS_DEFS in-place apenas na Cidade do Progresso
  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) {
      Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    }
    if (!state || !isCP(state) || !PACK?.focusOverrides) return;
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (PACK.focusOverrides[f.id]) Object.assign(f, base, PACK.focusOverrides[f.id]);
    });
  }

  // 1) Ações da HUD: Trocar Polo (Ninho / Rua de Trás), Contrato Black Pink, Oficina de Implantes e Operação Distrito U
  function switchPole(state, poleId) {
    if (!isCP(state) || !PACK?.poles?.[poleId]) return { ok: false, msg: "Polo inválido." };
    const cs = ensureCpState(state);
    cs.pole = poleId;
    const p = PACK.poles[poleId];
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg: `${p.icon} Movido para ${p.name} — ${p.perk}.` };
  }

  function runBlackPinkContract(state) {
    if (!isCP(state)) return { ok: false, msg: "Disponível apenas na Cidade do Progresso." };
    const cs = ensureCpState(state);
    if (cs.fixerRep < 25) return { ok: false, msg: "Precisa de 25 Rep Fixer para acionar o Quartel Rosa." };
    cs.fixerRep -= 25;
    cs.bpContractCount += 1;
    state.stats = state.stats || {};
    state.stats.unidades = (state.stats.unidades || 0) + 22;
    state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 5);
    shiftWar(state, -10);

    let extra = "";
    if (cs.bpContractCount === 1 && state.fighter) {
      state.fighter.pg = Number(state.fighter.pg || 55) + 4;
      extra = " e +4 PG permanente (Selo Rosa)";
    }
    const msg = `🌸 Contrato da Black Pink concluído (+22 Uni, +5 Exp${extra})!`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🌸 [Quartel Rosa] ${msg}`, chips: ["Cidade do Progresso", "Black Pink"] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function buyImplant(state) {
    if (!isCP(state)) return { ok: false, msg: "Disponível apenas na Cidade do Progresso." };
    const cs = ensureCpState(state);
    if (cs.implantsBought >= 3) return { ok: false, msg: "Limite de 3 Implantes de Fixer atingido." };
    const isDiscount = cs.pole === "ninho" || String(state.originId || "").toLowerCase() === "humano";
    const cost = isDiscount ? 16 : 22;
    state.stats = state.stats || {};
    if (Number(state.stats.unidades || 0) < cost) return { ok: false, msg: `Precisa de ${cost} Unidades.` };

    state.stats.unidades -= cost;
    cs.implantsBought += 1;
    if (state.fighter) {
      state.fighter.pg = Number(state.fighter.pg || 55) + 6;
      state.fighter.hpMax = Number(state.fighter.hpMax || 180) + 18;
      state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + 18);
    }
    const msg = `🧬 Implante de Fixer instalado (-${cost} Uni → +6 PG e +18 HP Máx permanentes)!`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🧬 [Oficina Distrito U] ${msg}`, chips: ["Cidade do Progresso"] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function buildBossCombatSpec(bossId, extraMod = {}) {
    const b = PACK?.bosses?.[bossId];
    if (!b) return null;
    return {
      enemy: {
        name: b.name,
        icon: b.icon,
        hp: b.hp,
        pg: b.pg,
        def: b.def,
        xp: b.xp,
        uni: b.uni,
        skills: b.skills || []
      },
      onWin: {
        effects: { experiencia: 8, vontade: 6 },
        cpMod: {
          defeatedBoss: bossId,
          rep: b.reward?.rep || 35,
          warShift: b.reward?.warShift || -15,
          pgBonus: b.reward?.pg || 6,
          hpBonus: b.reward?.hp || 18,
          routeFlag: b.reward?.flag,
          ...extraMod
        },
        log: `🏆 VITÓRIA NO DISTRITO U! Você derrotou ${b.name}!`
      }
    };
  }

  function buildDistrictOpEvent(state) {
    const cs = ensureCpState(state);
    const bosses = PACK?.bosses || {};
    const choices = [];
    ["guarda_temporal", "black_pink", "sr_kang"].forEach((id) => {
      const b = bosses[id];
      if (!b || cs.bossesDefeated.includes(id)) return;
      choices.push({
        label: `${b.icon} Enfrentar ${b.name} (HP ${b.hp} • PG ${b.pg} — Combate PvE)`,
        questCombat: buildBossCombatSpec(id),
        log: `Operação iniciada contra ${b.name}!`
      });
    });
    if (!choices.length) return null;
    choices.push({ label: "Adiar operação e reforçar equipamentos", effects: { experiencia: 2 }, log: "Você recuou para planejar melhor." });

    return {
      id: `ev_cp_op_${state.cycle || 12}`,
      category: "regional",
      _isCpOp: true,
      npcName: "🌀 OPERAÇÃO DISTRITO U (Ninho vs Rua de Trás)",
      renderedText: "O conflito entre o Quartel Rosa na Rua de Trás e a Universe Corp no Ninho atingiu ponto crítico. Escolha seu alvo prioritário:",
      choices
    };
  }

  // 2) Quest de Continente (3 Etapas Ramificadas)
  function buildContinentQuestStage(state, stageNum) {
    const q = PACK?.continentQuest;
    if (!q || !Array.isArray(q.stages)) return null;
    const raw = q.stages.find((s) => s.stage === stageNum);
    if (!raw) return null;
    const ev = JSON.parse(JSON.stringify(raw));
    ev.renderedText = ev.text;
    ev._isCpQuest = true;

    ev.choices.forEach((ch) => {
      if (ch.cpBossFight) ch.questCombat = buildBossCombatSpec(ch.cpBossFight, ch.cpMod || {});
    });

    const ori = String(state?.originId || "humano").toLowerCase();
    if (stageNum === 1 && ori === "humano") {
      ev.choices.push({
        label: "💼 [Humano] Assinar contrato duplo entre o Quartel Rosa e o Ninho",
        effects: { unidades: 40, experiencia: 6 },
        cpMod: { nextStage: 2, rep: 20, routeFlag: "cp_q_humano_duplo" },
        log: "Você jogou os dois lados um contra o outro e faturou pesado."
      });
    } else if (stageNum === 2 && ori === "monstro") {
      ev.choices.push({
        label: "🩸 [Monstro] Atravessar os muros do Ninho na força bruta sem precisar de credencial",
        effects: { atletismo: 8, vontade: 5 },
        cpMod: { nextStage: 3, rep: 22, warShift: -20, routeFlag: "cp_q_monstro_invasao" },
        log: "Os drones do Distrito U não seguraram seu avanço."
      });
    }
    return ev;
  }

  function applyCpMod(state, mod) {
    if (!state || !mod) return;
    const cs = ensureCpState(state);
    if (mod.rep) addFixerRep(state, mod.rep);
    if (mod.warShift) shiftWar(state, mod.warShift);
    if (mod.pole && PACK?.poles?.[mod.pole]) cs.pole = mod.pole;
    if (mod.nextStage) cs.questStage = Number(mod.nextStage);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (mod.defeatedBoss && !cs.bossesDefeated.includes(mod.defeatedBoss)) {
      cs.bossesDefeated.push(mod.defeatedBoss);
      addFixerRep(state, 10);
    }
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }
    if (mod.finishQuest) {
      cs.questStage = 4;
      cs.questDone = true;
      if (mod.endingFlag) applyFlags(state, [mod.endingFlag]);
      if (mod.mood && state.livingWorld?.continents?.[LOC_ID]) {
        state.livingWorld.continents[LOC_ID].mood = mod.mood;
      }
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `🏆 [Quest da Cidade do Progresso Concluída] ${mod.endingLabel || "Distrito U Decidido"}!`,
        chips: ["Cidade do Progresso", "Quest Concluída"]
      });
    }
  }

  // 3) Wrappers (WorldPulse + Run + PvE)
  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._cpWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._cpWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const prevLen = Array.isArray(state?.chronicle) ? state.chronicle.length : 0;
        const logs = origApply.apply(this, arguments) || [];
        if (!isCP(state) || !isPostPrologue(state)) return logs;

        if (Array.isArray(state.chronicle) && state.chronicle.length > prevLen) {
          const added = state.chronicle.length - prevLen;
          for (let i = added - 1; i >= 0; i--) {
            const it = state.chronicle[i];
            if (it && Array.isArray(it.chips) && ((it.chips.includes("Mundo Vivo v3.0") || it.chips.includes("Crônica do Mundo")) || it.chips.includes("Crônica do Mundo")) && String(it.text || "").includes("[Cidade do Progresso]")) {
              state.chronicle.splice(i, 1);
            }
          }
        }

        const cs = ensureCpState(state);
        const pole = PACK?.poles?.[cs.pole] || { icon: "🕶️", name: "Rua de Trás" };
        const ori = String(state.originId || "humano").toLowerCase();
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};

        let repGain = cs.pole === "rua_de_tras" ? 10 : 7;
        let note = `${pole.icon} [${pole.name}] Movimentação no Distrito U concluída.`;

        if (f === "trabalho" || f === "trabalhar") {
          const gradeMult = cs.fixerGrade === 0 ? 22 : cs.fixerGrade <= 1 ? 18 : cs.fixerGrade <= 3 ? 14 : 10;
          const uGain = gradeMult + (ori === "humano" ? 8 : 0) + (cs.pole === "ninho" ? 6 : 4);
          state.stats.unidades = (state.stats.unidades || 0) + uGain;
          repGain += 4;
          shiftWar(state, cs.pole === "ninho" ? 6 : -6);
          note = `💼 [${pole.name}] Contrato de ${getFixerGradeLabel(cs.fixerGrade)} pago (+${uGain} Uni • +${repGain} Rep).`;
        } else if (f === "experiencia") {
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 4);
          repGain += 4;
          note = `🕵️ [${pole.name}] Coletou dossiês sobre o Sr. Kang (+4 Exp • +${repGain} Rep).`;
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 3);
          repGain += 5;
          shiftWar(state, cs.pole === "rua_de_tras" ? -8 : 8);
          note = `🌸 [${pole.name}] Articulou alianças com ${cs.pole === "rua_de_tras" ? "o Quartel Rosa" : "executivos do Ninho"} (+3 Ami • +${repGain} Rep).`;
        } else if (f === "treino_fisico") {
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + 3);
          repGain += 6;
          shiftWar(state, -6);
          note = `⚔️ [${pole.name}] Confrontos nas ruas do Distrito U (+3 Atl • +${repGain} Rep).`;
        } else if (f === "treino_magico") {
          const a = ori === "mago" ? 5 : 3;
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + a);
          note = `🌀 [${pole.name}] Estudou resíduos da Fissura Artificial (+${a} Arc • +${repGain} Rep).`;
        } else if (f === "descansar") {
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 10);
          repGain = 3;
          note = `☕ [${pole.name}] Descanso na safehouse longe dos drones (+10 Saúde extra).`;
        }

        addFixerRep(state, repGain);
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Ano ${state.cycle || 1}`,
          text: note,
          chips: ["Cidade do Progresso", getFixerGradeLabel(cs.fixerGrade)]
        });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._cpWrapped) {
      Run._cpWrapped = true;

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
          if (state && isCP(state) && isPostPrologue(state) && !state.pendingEvent) {
            const cs = ensureCpState(state);
            const cyc = Number(state.cycle || 11);
            if (!cs.questDone) {
              if (cs.questStage === 0 && cyc >= 13) {
                cs.questStage = 1;
                state.pendingEvent = buildContinentQuestStage(state, 1);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (cs.questStage === 2 && cyc >= 16) {
                state.pendingEvent = buildContinentQuestStage(state, 2);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (cs.questStage === 3 && cyc >= 19) {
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
          if (target && isCP(target) && picked?.cpMod) {
            applyCpMod(target, picked.cpMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._cpWrapped) {
      PvE._cpWrapped = true;
      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.cpMod && !cb._cpOnWinApplied) {
          cb._cpOnWinApplied = true;
          applyCpMod(state, cb.questOnWin.cpMod);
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

  // 4) HUD Interativa (2 Polos + Guerra + Grau Fixer + Quartel Rosa + Oficina + Operação Distrito U)
  function renderCpHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existingHud = document.getElementById("mv-cp-hud");
    if (!run || !isCP(run) || run.phase !== "cycles") {
      if (existingHud) existingHud.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const cs = ensureCpState(run);
    const impCost = (cs.pole === "ninho" || String(run.originId || "").toLowerCase() === "humano") ? 16 : 22;
    const opsLeft = 3 - cs.bossesDefeated.length;
    const warPct = Math.round((cs.warBalance + 100) / 2); // 0 = Rua de Trás, 100 = Ninho
    const warLabel = cs.warBalance <= -20 ? "🌸 Rua de Trás em Vantagem" : cs.warBalance >= 20 ? "🏙️ Ninho Dominante" : "⚖️ Guerra Equilibrada";

    let hud = existingHud;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-cp-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(45,15,35,0.92),rgba(12,24,42,0.94));border:1px solid rgba(244,114,182,0.45);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#fbcfe8;">🏙️ Distrito U • Progresso</strong>
        <span style="font-size:11px;color:#f472b6;font-weight:700;">${getFixerGradeLabel(cs.fixerGrade)}</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:4px;">
        <span>Rep Fixer: <b style="color:#f472b6;">${cs.fixerRep}</b></span>
        <span>${warLabel}</span>
      </div>
      <div style="height:6px;background:linear-gradient(90deg,#ec4899 0%,#38bdf8 100%);border-radius:999px;position:relative;margin-bottom:7px;">
        <div style="position:absolute;top:-2px;left:calc(${warPct}% - 4px);width:8px;height:10px;background:#fff;border-radius:3px;"></div>
      </div>
      <div style="display:flex;gap:4px;margin-bottom:6px;">
        <button type="button" data-cp-pole="rua_de_tras" style="flex:1;padding:4px 6px;font-size:10.5px;border-radius:6px;border:1px solid ${cs.pole === "rua_de_tras" ? "#ec4899" : "rgba(148,163,184,0.3)"};background:${cs.pole === "rua_de_tras" ? "rgba(131,24,67,0.85)" : "rgba(15,23,42,0.75)"};color:#fce7f3;cursor:pointer;">🕶️ Rua de Trás</button>
        <button type="button" data-cp-pole="ninho" style="flex:1;padding:4px 6px;font-size:10.5px;border-radius:6px;border:1px solid ${cs.pole === "ninho" ? "#38bdf8" : "rgba(148,163,184,0.3)"};background:${cs.pole === "ninho" ? "rgba(12,74,110,0.85)" : "rgba(15,23,42,0.75)"};color:#e0f2fe;cursor:pointer;">🏙️ O Ninho (Corp)</button>
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        <button type="button" data-cp-act="bp" ${cs.fixerRep < 25 ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(244,114,182,0.55);background:rgba(131,24,67,0.7);color:#fce7f3;cursor:pointer;opacity:${cs.fixerRep < 25 ? "0.5" : "1"};">🌸 Black Pink (25)</button>
        <button type="button" data-cp-act="implant" ${cs.implantsBought >= 3 || (run.stats?.unidades || 0) < impCost ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(56,189,248,0.5);background:rgba(12,74,110,0.7);color:#e0f2fe;cursor:pointer;opacity:${cs.implantsBought >= 3 || (run.stats?.unidades || 0) < impCost ? "0.5" : "1"};">🧬 Implante (${impCost})</button>
        <button type="button" data-cp-act="op" ${opsLeft <= 0 ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(251,191,36,0.55);background:rgba(120,53,15,0.75);color:#fef3c7;cursor:pointer;opacity:${opsLeft <= 0 ? "0.5" : "1"};">⏳ Op. U (${opsLeft})</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(244,114,182,0.2);border:1px solid rgba(244,114,182,0.45);color:#fce7f3;font-size:11px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._CP_DOM_BOUND) return;
    window.MVLife._CP_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const poleBtn = e.target.closest("[data-cp-pole]");
      if (poleBtn) {
        const run = getActiveRun();
        if (!run) return;
        renderCpHud(switchPole(run, poleBtn.dataset.cpPole).msg);
        return;
      }
      const actBtn = e.target.closest("[data-cp-act]");
      if (!actBtn || actBtn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = actBtn.dataset.cpAct;
      if (act === "bp") renderCpHud(runBlackPinkContract(run).msg);
      else if (act === "implant") renderCpHud(buyImplant(run).msg);
      else if (act === "op") {
        const ev = buildDistrictOpEvent(run);
        if (ev) {
          run.pendingEvent = ev;
          try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
          renderCpHud("⏳ Operação Distrito U aberta! Clique em +1 ou aguarde o evento aparecer.");
        }
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-cp-hud") && document.querySelector(".focus-btn-v2")) {
          renderCpHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_CIDADE_PROGRESSO = data;
    syncFocusDefs(getActiveRun());
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack(LOC_ID, {
        name: data.meta?.name || "Cidade do Progresso",
        events: data.events || []
      });
    }
    renderCpHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/continent-cidade-progresso.json?v=3.6.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyPackData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 430);
  }

  window.MVLife.ContinentCidadeProgresso = {
    init,
    applyPackData,
    syncFocusDefs,
    switchPole,
    runBlackPinkContract,
    buyImplant,
    buildDistrictOpEvent,
    buildContinentQuestStage
  };
})();
