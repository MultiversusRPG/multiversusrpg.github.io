(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_CN_LOADED) return;
  window.MVLife._PACK_CN_LOADED = true;

  let PACK = window.MVLife._PACK_CONTINENTE_NEGRO || null;
  const LOC_ID = "continente_negro";

  const isCN = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

  function ensureCnState(state) {
    if (!state) return null;
    state.cnState = state.cnState || {
      pressure: 10,
      trophies: 0,
      questStage: 0, // 0 = não iniciou, 1..3 = em andamento, 4 = concluída
      questDone: false,
      lastAmbushCycle: 0,
      forgePgBonus: 0,
      forgeHpBonus: 0
    };
    return state.cnState;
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

  function addPressure(state, delta) {
    const cs = ensureCnState(state);
    if (!cs) return 0;
    cs.pressure = Math.max(0, Math.min(100, Number(cs.pressure || 0) + Number(delta || 0)));
    return cs.pressure;
  }

  function addTrophies(state, delta) {
    const cs = ensureCnState(state);
    if (!cs || !delta) return 0;
    cs.trophies = Math.max(0, Number(cs.trophies || 0) + Number(delta));
    return cs.trophies;
  }

  // 1) Forja de Campo — Consome Troféus de Caça
  function useFieldForge(state, recipeId) {
    if (!isCN(state)) return { ok: false, msg: "Disponível apenas no Continente Negro." };
    const cs = ensureCnState(state);
    state.stats = state.stats || {};
    state.chronicle = state.chronicle || [];

    if (recipeId === "tonico" && cs.trophies >= 1) {
      cs.trophies -= 1;
      state.stats.saude = Math.min(100, (state.stats.saude || 60) + 22);
      addPressure(state, -25);
      const msg = "🧪 [Forja de Campo • Tônico da Mata] -1 Troféu → +22 Saúde e -25 Pressão da Selva!";
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: msg, chips: ["Continente Negro"] });
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      return { ok: true, msg };
    }

    if (recipeId === "forja_presas" && cs.trophies >= 2) {
      cs.trophies -= 2;
      cs.forgePgBonus += 6;
      cs.forgeHpBonus += 18;
      if (state.fighter) {
        state.fighter.pg = Number(state.fighter.pg || 55) + 6;
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + 18;
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + 18);
      }
      const msg = "🦴 [Forja de Campo • Lâmina/Carapaça de Presas] -2 Troféus → +6 PG e +18 HP Máx permanentes!";
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: msg, chips: ["Continente Negro"] });
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      return { ok: true, msg };
    }

    if (recipeId === "trofeu_alfa" && cs.trophies >= 3) {
      cs.trophies -= 3;
      state.stats.unidades = (state.stats.unidades || 0) + 55;
      state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 6);
      const msg = "👑 [Forja de Campo • Troféu de Alfa] -3 Troféus vendidos na fronteira → +55 Unidades e +6 Experiência!";
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: msg, chips: ["Continente Negro"] });
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      return { ok: true, msg };
    }

    return { ok: false, msg: "Troféus de Caça insuficientes." };
  }

  // 2) Emboscada do Predador (dispara quando Pressão da Selva >= 80)
  function buildPredatorAmbushEvent(state) {
    const ori = String(state?.originId || "humano").toLowerCase();
    const isMon = ori === "monstro";
    const trophyGain = isMon ? 2 : 1;
    const enemyHp = 135 + Math.min(60, Number(state.cycle || 12) * 3);
    const enemyPg = 48 + Math.min(24, Number(state.cycle || 12));

    const choices = [
      {
        label: `⚔️ Enfrentar o Predador Territorial (Combate PvE • +${trophyGain} Troféu • -45 Pressão)`,
        questCombat: {
          enemy: {
            name: "Predador Alfa da Selva",
            icon: "🦁",
            hp: enemyHp,
            pg: enemyPg,
            def: 8,
            xp: 85,
            uni: 28,
            skills: [{ name: "Bote Dilacerante", mult: 1.35, aoe: false, log: "A fera salta da mata fechada!" }]
          },
          onWin: {
            effects: { atletismo: 7, experiencia: 5 },
            cnMod: { pressure: -45, trophies: trophyGain },
            log: `Você abateu o Predador Alfa e recolheu +${trophyGain} Troféu(s) de Caça!`
          }
        },
        log: "Você encarou o predador de frente no meio da clareira!"
      },
      {
        label: "🏃 Fugir pela mata fechada (-12 Saúde • -35 Pressão)",
        effects: { saude: -12, experiencia: 3 },
        cnMod: { pressure: -35 },
        log: "Você escapou por pouco entre raízes e barrancos, mas a fera recuou."
      }
    ];

    if (isMon) {
      choices.unshift({
        label: "🩸 [Monstro • Rei do Bioma] Rugir e impor domínio territorial (+6 Atl • +1 Troféu • -45 Pressão)",
        effects: { atletismo: 6, vontade: 4 },
        cnMod: { pressure: -45, trophies: 1 },
        log: "O predador reconheceu uma criatura superior e recuou deixando sua marca."
      });
    }

    return {
      id: "ev_cn_ambush_" + (state.cycle || 12),
      category: "regional",
      _isCnAmbush: true,
      npcName: "⚠️ CAÇADA DO PREDADOR (Pressão ≥ 80)",
      renderedText: "A Pressão da Selva atingiu o limite! Os pássaros calaram-se de uma vez — um Predador Alfa rastreou seu cheiro pelo Continente Negro e bloqueia sua trilha!",
      choices
    };
  }

  // 3) Construtor da Quest de Continente (3 Etapas Ramificadas lendo WorldRemember)
  function buildContinentQuestStage(state, stageNum) {
    const q = PACK?.continentQuest;
    if (!q || !Array.isArray(q.stages)) return null;
    const raw = q.stages.find((s) => s.stage === stageNum);
    if (!raw) return null;
    const ev = JSON.parse(JSON.stringify(raw));
    ev.renderedText = ev.text;
    ev._isCnQuest = true;
    ev._cnStage = stageNum;

    const profile = window.MVLife?.WorldRemember?.getMemoryProfile?.(state) || {
      originId: String(state?.originId || "humano").toLowerCase(),
      hasTag: () => false,
      finalTitle: ""
    };

    // Injeta abordagem ramificada exclusiva conforme origem + memória do jogador
    if (stageNum === 1) {
      if (profile.originId === "monstro") {
        ev.choices.push({
          label: "🐾 [Monstro] Farejar o território do Alfa sem cair em armadilhas (+6 Atl • +1 Troféu)",
          effects: { atletismo: 6, vontade: 3 },
          cnMod: { nextStage: 2, trophies: 1, pressure: 8, routeFlag: "cn_q_monstro_faro" },
          log: "Seu faro predatório leu toda a movimentação do Vale dos Ossos antes da chegada."
        });
      } else if (profile.originId === "divindade") {
        ev.choices.push({
          label: "✨ [Divindade] Sentir o eco divino do obelisco no vale (+5 Ami • +5 Von • +10 Fé)",
          effects: { amizade: 5, vontade: 5 },
          feAdd: 10,
          cnMod: { nextStage: 2, pressure: 6, routeFlag: "cn_q_divindade_eco" },
          log: "Sua centelha antiga reconheceu a assinatura do obelisco enterrado no vale."
        });
      } else if (profile.originId === "mago") {
        ev.choices.push({
          label: "🌀 [Mago] Rastrear a distorção de mana do obelisco (+6 Arc • +4 Exp)",
          effects: { arcanismo: 6, experiencia: 4 },
          cnMod: { nextStage: 2, pressure: 10, routeFlag: "cn_q_mago_traco" },
          log: "Os registros da Ilha dos Magos ajudaram a mapear o núcleo energético da selva."
        });
      } else if (profile.originId === "humano") {
        ev.choices.push({
          label: "💼 [Humano] Recolher a carga comercial intacta da expedição (+34 Uni • +4 Exp)",
          effects: { unidades: 34, experiencia: 4 },
          cnMod: { nextStage: 2, pressure: 12, routeFlag: "cn_q_humano_carga" },
          log: "Você recuperou peças raras da expedição antes de avançar para o vale."
        });
      }
    } else if (stageNum === 2) {
      if (profile.hasTag("wr_inimigo_cpjaur")) {
        ev.choices.push({
          label: "🔥 [Ficha Vermelha] Mostrar seu histórico contra a CPJAUR ao clã (+6 Ami • +1 Troféu)",
          effects: { amizade: 6, vontade: 4 },
          cnMod: { nextStage: 3, trophies: 1, pressure: -15, routeFlag: "cn_q_aliado_rebelde" },
          log: "O clã odeia invasores da CPJAUR — sua fama abriu a ponte e rendeu um troféu de honra!"
        });
      } else if (profile.hasTag("wr_fera_sem_coleira")) {
        ev.choices.push({
          label: "🩸 [Fera Sem Coleira] Espantar a matilha e o clã num único rugido (+9 Atl • +1 Troféu)",
          effects: { atletismo: 9 },
          cnMod: { nextStage: 3, trophies: 1, pressure: 10, routeFlag: "cn_q_terror_vale" },
          log: "Nenhuma criatura no Vale dos Ossos ousou ficar no seu caminho."
        });
      }
    } else if (stageNum === 3) {
      if (profile.originId === "divindade") {
        ev.choices.push({
          label: "✨ [Divindade • Domínio] Subjugar o Alfa sob sua aura divina (+8 Ami/+8 Von/+16 Fé • +1 Troféu)",
          effects: { amizade: 8, vontade: 8 },
          feAdd: 16,
          cnMod: { finishQuest: true, trophies: 1, pressure: -40, endingFlag: "cn_end_deus_selva", endingLabel: "Divindade da Fronteira Proibida", mood: "estavel" },
          log: "O Alfa Primordial dobrou os joelhos diante da sua aura — o Continente Negro agora canta seu nome."
        });
      }
    }

    return ev;
  }

  // 4) Economia de Fronteira (+40% custos em Unidades / +45% ganhos brutos em Unidades)
  function applyFrontierEconomy(state, ev) {
    if (!isCN(state) || !isPostPrologue(state) || !ev || ev._cnEconApplied || ev.isPrologue || ev._isOriginExt) return;
    if (!Array.isArray(ev.choices)) return;
    ev._cnEconApplied = true;

    let modified = false;
    ev.choices.forEach((ch) => {
      if (!ch?.effects || typeof ch.effects.unidades !== "number") return;
      const u = ch.effects.unidades;
      if (u <= -10) {
        ch.effects.unidades = Math.round(u * 1.4);
        modified = true;
      } else if (u >= 10) {
        ch.effects.unidades = Math.round(u * 1.45);
        modified = true;
      }
    });

    if (modified && typeof ev.renderedText === "string" && !ev.renderedText.includes("[Economia da Selva]")) {
      ev.renderedText += "\n\n🌋 [Economia da Selva] No Continente Negro, moedas valem pouco (custos +40%), mas espólios brutos pagam muito bem (+45%).";
    }
  }

  function applyCnMod(state, mod) {
    if (!state || !mod) return;
    const cs = ensureCnState(state);
    if (mod.pressure) addPressure(state, mod.pressure);
    if (mod.trophies) addTrophies(state, mod.trophies);
    if (mod.nextStage) cs.questStage = Number(mod.nextStage);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (mod.pgBonus && state.fighter) {
      cs.forgePgBonus += Number(mod.pgBonus);
      state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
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
        text: `🏆 [Quest do Continente Negro Concluída] ${mod.endingLabel || "Fronteira Dominada"}!`,
        chips: ["Continente Negro", "Quest Concluída"]
      });
    }
  }

  // 5) Wrappers de Gameplay (WorldPulse + Run)
  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._cnWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._cnWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        const logs = origApply.apply(this, arguments) || [];
        if (!isCN(state) || !isPostPrologue(state)) return logs;

        const cs = ensureCnState(state);
        const ori = String(state.originId || "humano").toLowerCase();
        const isMon = ori === "monstro";
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};

        let pDelta = 10;
        let note = "";

        if (f === "treino_fisico") {
          pDelta = 18;
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + 3);
          if (!isMon) state.stats.saude = Math.max(5, (state.stats.saude || 60) - 3);
          if (Math.random() < (isMon ? 0.8 : 0.55)) {
            addTrophies(state, 1);
            note = "🩸 [Caçada Bruta] Abateu uma fera territorial (+3 Atl • +1 Troféu de Caça).";
          } else {
            note = "🩸 [Caçada Bruta] A caçada na mata fechada forjou seu corpo (+3 Atl).";
          }
        } else if (f === "trabalhar") {
          pDelta = 15;
          const uGain = ori === "humano" ? 20 : 14;
          state.stats.unidades = (state.stats.unidades || 0) + uGain;
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 2);
          if (!isMon) state.stats.saude = Math.max(5, (state.stats.saude || 60) - 2);
          note = `⛏️ [Extração de Fronteira] Espólios raros renderam +${uGain} Uni e +2 Exp.`;
        } else if (f === "treino_magico") {
          pDelta = 14;
          const aGain = ori === "mago" ? 7 : 4;
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + aGain);
          if (!isMon) state.stats.saude = Math.max(5, (state.stats.saude || 60) - 2);
          note = `🌀 [Canalização nas Ruínas] Mana primordial rendeu +${aGain} Arcanismo.`;
        } else if (f === "explorar" || f === "procurar_itens" || f === "procurar_mestre") {
          pDelta = 18;
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 4);
          if (Math.random() < 0.45) {
            addTrophies(state, 1);
            note = "🧭 [Expedição Profunda] Achou rastros valiosos (+4 Exp • +1 Troféu).";
          } else {
            note = "🧭 [Expedição Profunda] Mapeou trilhas perigosas (+4 Exp).";
          }
        } else if (f === "amizade" || f === "socializar") {
          pDelta = 6;
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 3);
          if (ori === "divindade" && window.MVLife?.PackDivindade?.addFaith) {
            window.MVLife.PackDivindade.addFaith(state, 6);
            note = "🔥 [Acampamento dos Clãs] Sua aura atraiu devotos (+3 Ami • +6 Fé).";
          } else {
            note = "🔥 [Acampamento dos Clãs] Ganhou respeito ao redor das fogueiras (+3 Ami).";
          }
        } else if (f === "descansar") {
          pDelta = -28;
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 8);
          note = "🏕️ [Abrigo & Fogueira] Recuperou +8 Saúde extra e derrubou a Pressão da Selva.";
        }

        const newP = addPressure(state, pDelta);
        if (newP >= 50 && pDelta > 0) {
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + 2);
          note += " ⚠️ Território em Alerta (+2 Atl extra).";
        }

        if (note) {
          state.chronicle = state.chronicle || [];
          state.chronicle.unshift({
            meta: `Ano ${state.cycle || 1}`,
            text: note,
            chips: ["Continente Negro", `Pressão ${newP}`]
          });
        }
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._cnWrapped) {
      Run._cnWrapped = true;
      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          window.MVLife._ACTIVE_RUN = state;
          if (state && isCN(state) && isPostPrologue(state) && !state.pendingEvent) {
            const cs = ensureCnState(state);
            const cyc = Number(state.cycle || 11);

            // A) Emboscada do Predador quando Pressão >= 80
            if (cs.pressure >= 80 && cyc - Number(cs.lastAmbushCycle || 0) >= 2) {
              cs.lastAmbushCycle = cyc;
              state.pendingEvent = buildPredatorAmbushEvent(state);
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }

            // B) Quest de Continente (3 etapas em ciclos 13 / 16 / 19)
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

          const res = origStep.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target?.pendingEvent && isCN(target)) {
            applyFrontierEconomy(target, target.pendingEvent);
          }
          return res;
        };
      }

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          window.MVLife._ACTIVE_RUN = state;
          const prevEv = state?.pendingEvent;
          const picked = prevEv?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && isCN(target)) {
            if (picked?.cnMod) applyCnMod(target, picked.cnMod);
            if (picked?.feAdd && window.MVLife?.PackDivindade?.addFaith) {
              window.MVLife.PackDivindade.addFaith(target, picked.feAdd);
            }
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    // Gancho de vitória PvE para aplicar cnMod em onWin de Emboscada / Quest do Continente
    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._cnWrapped && typeof PvE.finishPveAndReturn === "function") {
      PvE._cnWrapped = true;
      const origFin = PvE.finishPveAndReturn;
      PvE.finishPveAndReturn = function (state) {
        const wonMod = state?.activePve?.outcome === "victory" ? state?.activePve?.questOnWin?.cnMod : null;
        const res = origFin.apply(this, arguments);
        if (wonMod) applyCnMod(state, wonMod);
        return res;
      };
    }
  }

  // 6) Reescrita Visual dos Focos + HUD de Pressão & Forja de Campo (sem mexer no app.js)
  function decorateDom() {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existingHud = document.getElementById("mv-cn-hud");

    if (!run || !isCN(run) || run.phase !== "cycles") {
      if (existingHud) existingHud.remove();
      return;
    }

    // Reescreve os botões de foco do ciclo
    const ov = PACK?.focusOverrides || {};
    document.querySelectorAll(".focus-btn-v2[data-focus]").forEach((btn) => {
      const fId = btn.dataset.focus;
      const def = ov[fId];
      if (!def) return;
      const isAct = btn.classList.contains("locked-focus");
      const strong = btn.querySelector("strong");
      const small = btn.querySelector("small");
      if (strong) strong.textContent = `${isAct ? "✦ " : ""}${def.icon} ${def.label}`;
      if (small && fId !== "procurar_mestre" && fId !== "procurar_itens") small.textContent = def.short;
      const tip = btn.parentElement?.querySelector(".focus-tooltip");
      if (tip) {
        const b = tip.querySelector("b");
        const p = tip.querySelector("p");
        const g = tip.querySelector(".ft-gain");
        if (b) b.textContent = `${def.icon} ${def.label}`;
        if (p) p.textContent = def.desc;
        if (g) g.textContent = def.gain;
      }
    });

    // Injeta/Atualiza a HUD de Pressão da Selva & Forja de Campo
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;
    const cs = ensureCnState(run);
    const p = Number(cs.pressure || 0);
    const t = Number(cs.trophies || 0);
    const statusLabel = p >= 80 ? "🔴 CAÇADA IMINENTE" : p >= 50 ? "🟠 ALERTA (+2 Atl)" : "🟢 SELVA CALMA";
    const barColor = p >= 80 ? "#ef4444" : p >= 50 ? "#f59e0b" : "#10b981";

    let hud = existingHud;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-cn-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(20,30,20,0.9),rgba(15,23,42,0.9));border:1px solid rgba(245,158,11,0.45);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#fde68a;">🌋 Continente Negro</strong>
        <span style="font-size:11px;color:${barColor};font-weight:700;">${statusLabel}</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;">
        <span>Pressão da Selva: <b>${p}/100</b></span>
        <span>🦴 Troféus: <b style="color:#fbbf24;">${t}</b></span>
      </div>
      <div style="height:6px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;margin:5px 0 8px;">
        <div style="width:${p}%;height:100%;background:${barColor};transition:width .25s;"></div>
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        <button type="button" data-cn-forge="tonico" ${t < 1 ? "disabled" : ""} style="flex:1;padding:4px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(16,185,129,0.5);background:rgba(6,78,59,0.6);color:#ecfdf5;cursor:pointer;">🧪 Tônico (1)</button>
        <button type="button" data-cn-forge="forja_presas" ${t < 2 ? "disabled" : ""} style="flex:1;padding:4px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(245,158,11,0.5);background:rgba(120,53,15,0.6);color:#fef3c7;cursor:pointer;">🦴 +PG/+HP (2)</button>
        <button type="button" data-cn-forge="trofeu_alfa" ${t < 3 ? "disabled" : ""} style="flex:1;padding:4px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(234,179,8,0.6);background:rgba(113,63,18,0.6);color:#fef9c3;cursor:pointer;">👑 +55 Uni (3)</button>
      </div>
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._CN_DOM_BOUND) return;
    window.MVLife._CN_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cn-forge]");
      if (!btn) return;
      const run = getActiveRun();
      if (!run) return;
      const res = useFieldForge(run, btn.dataset.cnForge);
      if (res.ok) decorateDom();
    });

    if (typeof MutationObserver === "function") {
      let timer = null;
      const obs = new MutationObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(decorateDom, 40);
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_CONTINENTE_NEGRO = data;
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack(LOC_ID, {
        name: data.meta?.name || "Continente Negro",
        events: data.events || []
      });
    }
    decorateDom();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/continent-continente-negro.json?v=3.4.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyPackData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 650);
  }

  window.MVLife.ContinentContinenteNegro = {
    init,
    applyPackData,
    useFieldForge,
    buildPredatorAmbushEvent,
    buildContinentQuestStage,
    applyFrontierEconomy
  };
})();
