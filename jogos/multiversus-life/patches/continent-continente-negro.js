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
      ambushTier: 1,
      questStage: 0,
      questDone: false,
      lastAmbushCycle: 0,
      forgePgBonus: 0,
      forgeHpBonus: 0
    };
    if (!state.cnState.ambushTier) state.cnState.ambushTier = 1;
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

  // Zero Flicker: altera Run.FOCUS_DEFS in-place ANTES do app.js renderizar
  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) {
      Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    }
    const useCn = Boolean(state && isCN(state) && PACK?.focusOverrides);
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (useCn && PACK.focusOverrides[f.id]) {
        Object.assign(f, base, PACK.focusOverrides[f.id]);
      } else {
        Object.assign(f, base);
      }
    });
  }

  // 1) Forja de Campo — Consome Troféus de Caça (atualiza RUN vivo + feedback visual imediato)
  function useFieldForge(state, recipeId) {
    if (!isCN(state)) return { ok: false, msg: "Disponível apenas no Continente Negro." };
    const cs = ensureCnState(state);
    state.stats = state.stats || {};
    state.chronicle = state.chronicle || [];

    if (recipeId === "tonico" && cs.trophies >= 1) {
      cs.trophies -= 1;
      state.stats.saude = Math.min(100, (state.stats.saude || 60) + 22);
      addPressure(state, -30);
      const msg = "🧪 Tônico da Mata usado! Saúde restaurada e Pressão da Selva reduzida.";
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🧪 [Forja de Campo] ${msg}`, chips: ["Continente Negro"] });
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
      const msg = "🦴 Forja de Presas concluída! Ganho permanente de PG e HP Máximo.";
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🦴 [Forja de Campo] ${msg}`, chips: ["Continente Negro"] });
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      return { ok: true, msg };
    }

    if (recipeId === "trofeu_alfa" && cs.trophies >= 3) {
      cs.trophies -= 3;
      state.stats.unidades = (state.stats.unidades || 0) + 55;
      state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 6);
      const msg = "👑 Troféu de Alfa vendido na fronteira! +55 Unidades e +6 Experiência.";
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `👑 [Forja de Campo] ${msg}`, chips: ["Continente Negro"] });
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      return { ok: true, msg };
    }

    return { ok: false, msg: "Troféus de Caça insuficientes." };
  }

  // 2) Emboscada com Escalada de Predadores por Tier (Tier 1 -> 4+)
  function buildPredatorAmbushEvent(state) {
    const cs = ensureCnState(state);
    const tier = Math.max(1, Number(cs.ambushTier || 1));
    const lvl = Math.max(1, Number(state.lobbyLevel || state.level || 1));
    const ori = String(state?.originId || "humano").toLowerCase();
    const isMon = ori === "monstro";

    const tiers = [
      { name: "Fera Territorial da Mata", icon: "🐺", hpBase: 125, pgBase: 44, def: 7, xp: 85, uni: 26, skill: "Investida Selvagem" },
      { name: "Predador Alfa da Fronteira", icon: "🦁", hpBase: 175, pgBase: 56, def: 10, xp: 115, uni: 38, skill: "Bote Dilacerante" },
      { name: "Colosso Blindado da Selva", icon: "🦏", hpBase: 235, pgBase: 68, def: 13, xp: 150, uni: 52, skill: "Esmagamento Sísmico" },
      { name: "Apex Primordial (Ameaça Máxima)", icon: "🦖", hpBase: 300, pgBase: 82, def: 16, xp: 200, uni: 72, skill: "Rugido Extintor" }
    ];
    const spec = tiers[Math.min(tiers.length - 1, tier - 1)];
    const enemyHp = spec.hpBase + lvl * 18;
    const enemyPg = spec.pgBase + lvl * 4;
    const trophyGain = (isMon ? 2 : 1) + (tier >= 3 ? 1 : 0);

    const choices = [
      {
        label: `⚔️ Enfrentar ${spec.name} em Combate PvE (Derruba Pressão e rende Troféu de Caça)`,
        questCombat: {
          enemy: {
            name: `${spec.name} (Tier ${tier})`,
            icon: spec.icon,
            hp: enemyHp,
            pg: enemyPg,
            def: spec.def,
            xp: spec.xp,
            uni: spec.uni,
            skills: [{ name: spec.skill, mult: 1.32 + tier * 0.04, aoe: false, log: `${spec.name} avança com fúria brutal!` }]
          },
          onWin: {
            effects: { atletismo: 5 + tier, experiencia: 4 + tier },
            cnMod: { pressure: -50, trophies: trophyGain, bumpAmbushTier: true },
            log: `Você abateu ${spec.name} (Tier ${tier}), derrubou a Pressão da Selva e recolheu Troféu(s) de Caça!`
          }
        },
        log: `Você encarou ${spec.name} de frente na clareira!`
      },
      {
        label: "🏃 Recuar pela mata fechada evitando a luta (Perde Saúde, mas acalma a Pressão)",
        effects: { saude: -10, experiencia: 3 },
        cnMod: { pressure: -40 },
        log: "Você escapou entre raízes e barrancos e despistou o predador."
      }
    ];

    if (isMon && tier <= 2) {
      choices.unshift({
        label: "🩸 [Monstro • Rei do Bioma] Rugir e impor domínio territorial sobre a fera",
        effects: { atletismo: 6, vontade: 4 },
        cnMod: { pressure: -50, trophies: 1, bumpAmbushTier: true },
        log: "A fera reconheceu uma criatura superior e recuou deixando seu território marcado."
      });
    }

    return {
      id: `ev_cn_ambush_t${tier}_${state.cycle || 12}`,
      category: "regional",
      _isCnAmbush: true,
      npcName: `⚠️ CAÇADA NA SELVA • TIER ${tier}`,
      renderedText: `A Pressão da Selva atingiu o limite! Um ${spec.name} (Tier ${tier}) rastreou seu cheiro pelo Continente Negro e bloqueia sua trilha. Quanto mais forte você fica, mais letais são os predadores atraídos.`,
      choices
    };
  }

  // 3) Quest de Continente (3 Etapas Ramificadas)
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
      hasTag: () => false
    };

    if (stageNum === 1) {
      if (profile.originId === "monstro") {
        ev.choices.push({
          label: "🐾 [Monstro] Farejar o território do Alfa sem cair em armadilhas",
          effects: { atletismo: 6, vontade: 3 },
          cnMod: { nextStage: 2, trophies: 1, pressure: 6, routeFlag: "cn_q_monstro_faro" },
          log: "Seu faro predatório leu toda a movimentação do Vale dos Ossos antes da chegada."
        });
      } else if (profile.originId === "divindade") {
        ev.choices.push({
          label: "✨ [Divindade] Sentir o eco divino do obelisco enterrado no vale",
          effects: { amizade: 5, vontade: 5 },
          feAdd: 10,
          cnMod: { nextStage: 2, pressure: 5, routeFlag: "cn_q_divindade_eco" },
          log: "Sua centelha antiga reconheceu a assinatura do obelisco enterrado no vale."
        });
      } else if (profile.originId === "mago") {
        ev.choices.push({
          label: "🌀 [Mago] Rastrear a distorção de mana do obelisco",
          effects: { arcanismo: 6, experiencia: 4 },
          cnMod: { nextStage: 2, pressure: 8, routeFlag: "cn_q_mago_traco" },
          log: "Os registros da Ilha dos Magos ajudaram a mapear o núcleo energético da selva."
        });
      } else if (profile.originId === "humano") {
        ev.choices.push({
          label: "💼 [Humano] Recolher a carga comercial intacta da expedição",
          effects: { unidades: 34, experiencia: 4 },
          cnMod: { nextStage: 2, pressure: 8, routeFlag: "cn_q_humano_carga" },
          log: "Você recuperou peças raras da expedição antes de avançar para o vale."
        });
      }
    } else if (stageNum === 2) {
      if (profile.hasTag("wr_inimigo_cpjaur")) {
        ev.choices.push({
          label: "🔥 [Ficha Vermelha] Mostrar seu histórico contra a CPJAUR ao clã",
          effects: { amizade: 6, vontade: 4 },
          cnMod: { nextStage: 3, trophies: 1, pressure: -15, routeFlag: "cn_q_aliado_rebelde" },
          log: "O clã odeia invasores da CPJAUR — sua fama abriu a ponte e rendeu um troféu de honra!"
        });
      } else if (profile.hasTag("wr_fera_sem_coleira")) {
        ev.choices.push({
          label: "🩸 [Fera Sem Coleira] Espantar a matilha e o clã num único rugido",
          effects: { atletismo: 9 },
          cnMod: { nextStage: 3, trophies: 1, pressure: 8, routeFlag: "cn_q_terror_vale" },
          log: "Nenhuma criatura no Vale dos Ossos ousou ficar no seu caminho."
        });
      }
    } else if (stageNum === 3 && profile.originId === "divindade") {
      ev.choices.push({
        label: "✨ [Divindade • Domínio] Subjugar o Alfa sob sua aura divina",
        effects: { amizade: 8, vontade: 8 },
        feAdd: 16,
        cnMod: { finishQuest: true, trophies: 1, pressure: -40, endingFlag: "cn_end_deus_selva", endingLabel: "Divindade da Fronteira Proibida", mood: "estavel" },
        log: "O Alfa Primordial dobrou os joelhos diante da sua aura — o Continente Negro agora canta seu nome."
      });
    }

    return ev;
  }

  function applyFrontierEconomy(state, ev) {
    if (!isCN(state) || !isPostPrologue(state) || !ev || ev._cnEconApplied || ev.isPrologue || ev._isOriginExt) return;
    if (!Array.isArray(ev.choices)) return;
    ev._cnEconApplied = true;

    let modified = false;
    ev.choices.forEach((ch) => {
      if (!ch?.effects || typeof ch.effects.unidades !== "number") return;
      const u = ch.effects.unidades;
      if (u <= -10) { ch.effects.unidades = Math.round(u * 1.4); modified = true; }
      else if (u >= 10) { ch.effects.unidades = Math.round(u * 1.45); modified = true; }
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
    if (mod.bumpAmbushTier) cs.ambushTier = Math.min(5, Number(cs.ambushTier || 1) + 1);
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

  // 4) Wrappers de Gameplay (WorldPulse + Run + PvE)
  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._cnWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._cnWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const prevLen = Array.isArray(state?.chronicle) ? state.chronicle.length : 0;
        const logs = origApply.apply(this, arguments) || [];
        if (!isCN(state) || !isPostPrologue(state)) return logs;

        const cs = ensureCnState(state);
        const ori = String(state.originId || "humano").toLowerCase();
        const isMon = ori === "monstro";
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};

        // Remove linha genérica duplicada "Mundo Vivo v3.0" do Continente Negro (bônus já aplicados)
        if (Array.isArray(state.chronicle) && state.chronicle.length > prevLen) {
          const added = state.chronicle.length - prevLen;
          for (let i = added - 1; i >= 0; i--) {
            const it = state.chronicle[i];
            if (it && Array.isArray(it.chips) && ((it.chips.includes("Mundo Vivo v3.0") || it.chips.includes("Crônica do Mundo")) || it.chips.includes("Crônica do Mundo")) && String(it.text || "").includes("[Continente Negro]")) {
              state.chronicle.splice(i, 1);
            }
          }
        }

        let pDelta = 6;
        let note = "🌿 [Sobrevivência na Selva] Manteve o ritmo na fronteira (+4 Exp, +2 Atl).";

        if (f === "treino_fisico") {
          pDelta = 11;
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + 3);
          if (!isMon) state.stats.saude = Math.max(5, (state.stats.saude || 60) - 2);
          if (Math.random() < (isMon ? 0.8 : 0.55)) {
            addTrophies(state, 1);
            note = "🩸 [Caçada Bruta] Abateu uma fera territorial (+3 Atl • +1 Troféu de Caça).";
          } else {
            note = "🩸 [Caçada Bruta] A caçada na mata fechada forjou seu corpo (+3 Atl).";
          }
        } else if (f === "trabalho" || f === "trabalhar") {
          pDelta = 9;
          const uGain = ori === "humano" ? 20 : 14;
          state.stats.unidades = (state.stats.unidades || 0) + uGain;
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 2);
          if (!isMon) state.stats.saude = Math.max(5, (state.stats.saude || 60) - 2);
          note = `⛏️ [Extração de Fronteira] Espólios raros renderam +${uGain} Uni e +2 Exp.`;
        } else if (f === "treino_magico") {
          pDelta = 8;
          const aGain = ori === "mago" ? 7 : 4;
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + aGain);
          if (!isMon) state.stats.saude = Math.max(5, (state.stats.saude || 60) - 2);
          note = `🌀 [Ruínas Arcanas] Mana primordial rendeu +${aGain} Arcanismo.`;
        } else if (f === "experiencia" || f === "explorar" || f === "procurar_itens" || f === "procurar_mestre") {
          pDelta = f === "experiencia" ? 10 : 8;
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 3);
          if (f === "experiencia" && Math.random() < 0.4) {
            addTrophies(state, 1);
            note = "🧭 [Rastreio na Selva] Mapeou trilhas e abateu uma presa (+3 Exp • +1 Troféu).";
          } else {
            note = "🧭 [Fronteira Hostil] Explorou ruínas e rastros perigosos (+3 Exp).";
          }
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          pDelta = 4;
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 3);
          if (ori === "divindade" && window.MVLife?.PackDivindade?.addFaith) {
            window.MVLife.PackDivindade.addFaith(state, 6);
            note = "🔥 [Clãs Locais] Sua aura atraiu devotos nas fogueiras (+3 Ami • +6 Fé).";
          } else {
            note = "🔥 [Clãs Locais] Ganhou respeito ao redor das fogueiras (+3 Ami).";
          }
        } else if (f === "descansar") {
          pDelta = -32;
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 8);
          note = "🏕️ [Abrigo & Fogueira] Recuperou +8 Saúde extra e esfriou a Pressão da Selva.";
        }

        const newP = addPressure(state, pDelta);
        if (newP >= 55 && pDelta > 0) {
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + 2);
          note += " ⚠️ Território em Alerta (+2 Atl extra).";
        }

        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Ano ${state.cycle || 1}`,
          text: note,
          chips: ["Continente Negro", `Pressão ${newP}`]
        });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._cnWrapped) {
      Run._cnWrapped = true;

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
          if (state && isCN(state) && isPostPrologue(state) && !state.pendingEvent) {
            const cs = ensureCnState(state);
            const cyc = Number(state.cycle || 11);

            // Emboscada só em Pressão >= 85 com cooldown de 4 ciclos
            if (cs.pressure >= 85 && cyc - Number(cs.lastAmbushCycle || 0) >= 4) {
              cs.lastAmbushCycle = cyc;
              state.pendingEvent = buildPredatorAmbushEvent(state);
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }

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
          if (target?.pendingEvent && isCN(target)) applyFrontierEconomy(target, target.pendingEvent);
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

    // Garante aplicação de cnMod na hora exata em que a vitória PvE acontece
    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._cnWrapped) {
      PvE._cnWrapped = true;
      const handleVictoryMod = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.cnMod && !cb._cnOnWinApplied) {
          cb._cnOnWinApplied = true;
          applyCnMod(state, cb.questOnWin.cnMod);
          try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
        }
      };
      if (typeof PvE.stepPveTurn === "function") {
        const origStepPve = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state) {
          const res = origStepPve.apply(this, arguments);
          handleVictoryMod(state);
          return res;
        };
      }
      if (typeof PvE.finishPveAndReturn === "function") {
        const origFin = PvE.finishPveAndReturn;
        PvE.finishPveAndReturn = function (state) {
          handleVictoryMod(state);
          return origFin.apply(this, arguments);
        };
      }
    }
  }

  // 5) HUD do Continente Negro (Forja clicável com feedback imediato, sem tocar nos botões de foco)
  function renderCnHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existingHud = document.getElementById("mv-cn-hud");
    if (!run || !isCN(run) || run.phase !== "cycles") {
      if (existingHud) existingHud.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const cs = ensureCnState(run);
    const p = Number(cs.pressure || 0);
    const t = Number(cs.trophies || 0);
    const tier = Number(cs.ambushTier || 1);
    const statusLabel = p >= 85 ? `🔴 CAÇADA TIER ${tier}` : p >= 55 ? "🟠 ALERTA (+2 Atl)" : "🟢 SELVA CALMA";
    const barColor = p >= 85 ? "#ef4444" : p >= 55 ? "#f59e0b" : "#10b981";

    let hud = existingHud;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-cn-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(20,30,20,0.92),rgba(15,23,42,0.92));border:1px solid rgba(245,158,11,0.45);font-size:12px;";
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
        <button type="button" data-cn-forge="tonico" ${t < 1 ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(16,185,129,0.5);background:${t >= 1 ? "rgba(6,78,59,0.85)" : "rgba(30,41,59,0.4)"};color:#ecfdf5;cursor:${t >= 1 ? "pointer" : "not-allowed"};opacity:${t >= 1 ? "1" : "0.5"};">🧪 Tônico (1)</button>
        <button type="button" data-cn-forge="forja_presas" ${t < 2 ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(245,158,11,0.5);background:${t >= 2 ? "rgba(120,53,15,0.85)" : "rgba(30,41,59,0.4)"};color:#fef3c7;cursor:${t >= 2 ? "pointer" : "not-allowed"};opacity:${t >= 2 ? "1" : "0.5"};">🦴 +PG/+HP (2)</button>
        <button type="button" data-cn-forge="trofeu_alfa" ${t < 3 ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(234,179,8,0.6);background:${t >= 3 ? "rgba(113,63,18,0.85)" : "rgba(30,41,59,0.4)"};color:#fef9c3;cursor:${t >= 3 ? "pointer" : "not-allowed"};opacity:${t >= 3 ? "1" : "0.5"};">👑 +55 Uni (3)</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(16,185,129,0.2);border:1px solid rgba(16,185,129,0.45);color:#a7f3d0;font-size:11px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._CN_DOM_BOUND) return;
    window.MVLife._CN_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cn-forge]");
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const res = useFieldForge(run, btn.dataset.cnForge);
      renderCnHud(res.msg);
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-cn-hud") && document.querySelector(".focus-btn-v2")) {
          renderCnHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_CONTINENTE_NEGRO = data;
    syncFocusDefs(getActiveRun());
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack(LOC_ID, {
        name: data.meta?.name || "Continente Negro",
        events: data.events || []
      });
    }
    renderCnHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/continent-continente-negro.json?v=3.4.1")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyPackData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 400);
  }

  window.MVLife.ContinentContinenteNegro = {
    init,
    applyPackData,
    syncFocusDefs,
    useFieldForge,
    buildPredatorAmbushEvent,
    buildContinentQuestStage,
    applyFrontierEconomy
  };
})();
