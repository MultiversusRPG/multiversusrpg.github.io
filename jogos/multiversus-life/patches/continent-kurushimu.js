(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_KU_LOADED) return;
  window.MVLife._PACK_KU_LOADED = true;

  let PACK = window.MVLife._PACK_KURUSHIMU || null;
  const LOC_ID = "kurushimu";

  const isKU = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

  function ensureKuState(state) {
    if (!state) return null;
    state.kuState = state.kuState || {
      region: "haru",
      grade: 4, // 4 -> 3 -> 2 -> 1 -> 0 (Grau Especial)
      exorcismPts: 0,
      clanInfluence: 20,
      shikigami: null,
      shopBuys: 0,
      bossesDefeated: [],
      questStage: 0,
      questDone: false
    };
    if (!Array.isArray(state.kuState.bossesDefeated)) state.kuState.bossesDefeated = [];
    return state.kuState;
  }

  function getGradeLabel(grade) {
    if (grade <= 0) return "Grau Especial";
    return `Grau ${grade}`;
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

  function addExorcismPts(state, delta) {
    const ks = ensureKuState(state);
    if (!ks || !delta) return 0;
    ks.exorcismPts = Math.max(0, Number(ks.exorcismPts || 0) + Number(delta));
    // Promoção automática de Grau de Feiticeiro
    const oldGrade = ks.grade;
    if (ks.exorcismPts >= 140 || ks.bossesDefeated.includes("dark_soul")) ks.grade = 0;
    else if (ks.exorcismPts >= 95) ks.grade = Math.min(ks.grade, 1);
    else if (ks.exorcismPts >= 55) ks.grade = Math.min(ks.grade, 2);
    else if (ks.exorcismPts >= 25) ks.grade = Math.min(ks.grade, 3);

    if (ks.grade < oldGrade) {
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `⛩️ [Promoção Jujutsu] Você ascendeu para ${getGradeLabel(ks.grade)} em Kurushimu!`,
        chips: ["Kurushimu", getGradeLabel(ks.grade)]
      });
    }
    return ks.exorcismPts;
  }

  function addInfluence(state, delta) {
    const ks = ensureKuState(state);
    if (!ks || !delta) return 0;
    ks.clanInfluence = Math.max(0, Math.min(100, Number(ks.clanInfluence || 20) + Number(delta)));
    return ks.clanInfluence;
  }

  // Zero Flicker: altera Run.FOCUS_DEFS in-place apenas quando o jogador está em Kurushimu
  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) {
      Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    }
    if (!state || !isKU(state) || !PACK?.focusOverrides) return;
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (PACK.focusOverrides[f.id]) Object.assign(f, base, PACK.focusOverrides[f.id]);
    });
  }

  // 1) Ações da HUD: Viajar entre as 5 Regiões, Invocar Shikigami, Shopping Jujutsu e Caçar Boss
  function travelRegion(state, regionId) {
    if (!isKU(state) || !PACK?.regions?.[regionId]) return { ok: false, msg: "Região inválida." };
    const ks = ensureKuState(state);
    ks.region = regionId;
    const reg = PACK.regions[regionId];
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg: `${reg.icon} Viajou para ${reg.name} (${reg.subtitle}) — ${reg.perk}.` };
  }

  function summonShikigami(state) {
    if (!isKU(state)) return { ok: false, msg: "Disponível apenas em Kurushimu." };
    const ks = ensureKuState(state);
    if (ks.shikigami) return { ok: false, msg: `Shikigami ${ks.shikigami} já está vinculado.` };
    const cost = String(state.originId || "").toLowerCase() === "mago" ? 22 : 30;
    if (ks.exorcismPts < cost) return { ok: false, msg: `Precisa de ${cost} PE para invocar Shikigami.` };

    ks.exorcismPts -= cost;
    const byRegion = {
      haru:   { name: "Cão Divino de Haru", pg: 7, def: 3, hp: 16 },
      natsu:  { name: "Serpente de Natsu", pg: 6, def: 4, hp: 18 },
      aki:    { name: "Cervo Real de Aki", pg: 6, def: 5, hp: 20 },
      fuyu:   { name: "Lobo Glacial de Fuyu", pg: 9, def: 2, hp: 16 },
      gensho: { name: "Coruja Abissal de Gensho", pg: 10, def: 4, hp: 22 }
    };
    const sh = byRegion[ks.region] || byRegion.haru;
    ks.shikigami = sh.name;
    if (state.fighter) {
      state.fighter.pg = Number(state.fighter.pg || 55) + sh.pg;
      state.fighter.defense = Number(state.fighter.defense || 8) + sh.def;
      state.fighter.hpMax = Number(state.fighter.hpMax || 180) + sh.hp;
      state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + sh.hp);
    }
    applyFlags(state, ["ku_shikigami_ativo"]);
    const msg = `🐺 Shikigami vinculado: ${sh.name} (+${sh.pg} PG, +${sh.def} Def, +${sh.hp} HP)!`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `⛩️ [Invocação] ${msg}`, chips: ["Kurushimu", "Shikigami"] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function buyJujutsuShop(state) {
    if (!isKU(state)) return { ok: false, msg: "Disponível apenas em Kurushimu." };
    const ks = ensureKuState(state);
    if (ks.shopBuys >= 3) return { ok: false, msg: "Limite de 3 compras no Shopping Jujutsu atingido." };
    const isDiscount = ks.region === "natsu" || String(state.originId || "").toLowerCase() === "humano" || ks.clanInfluence >= 50;
    const cost = isDiscount ? 18 : 25;
    state.stats = state.stats || {};
    if (Number(state.stats.unidades || 0) < cost) return { ok: false, msg: `Precisa de ${cost} Unidades.` };

    state.stats.unidades -= cost;
    state.stats.saude = Math.min(100, Number(state.stats.saude || 60) + 10);
    ks.shopBuys += 1;
    if (state.fighter) {
      state.fighter.pg = Number(state.fighter.pg || 55) + 5;
      state.fighter.hpMax = Number(state.fighter.hpMax || 180) + 15;
      state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + 15);
    }
    const msg = `🛍️ Ferramenta Amaldiçoada comprada (-${cost} Uni → +5 PG, +15 HP Máx, +10 Saúde)!`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🛍️ [Shopping Natsu] ${msg}`, chips: ["Kurushimu"] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function buildBossCombatSpec(bossId, extraMod = {}) {
    const b = PACK?.legendaryBosses?.[bossId];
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
        effects: { vontade: 8, experiencia: 8 },
        kuMod: {
          defeatedBoss: bossId,
          pe: b.reward?.pe || 40,
          pgBonus: b.reward?.pg || 6,
          hpBonus: b.reward?.hp || 20,
          routeFlag: b.reward?.flag,
          ...extraMod
        },
        log: `🏆 VITÓRIA LENDÁRIA! Você exorcizou ${b.name} e conquistou o título ${b.reward?.title || "Caçador de Calamidades"}!`
      }
    };
  }

  function buildBossHuntEvent(state) {
    const ks = ensureKuState(state);
    const bosses = PACK?.legendaryBosses || {};
    const choices = [];
    ["arashi", "jogo", "dark_soul"].forEach((id) => {
      const b = bosses[id];
      if (!b || ks.bossesDefeated.includes(id)) return;
      choices.push({
        label: `${b.icon} Caçar ${b.name} (HP ${b.hp} • PG ${b.pg} — Boss PvE Lendário)`,
        questCombat: buildBossCombatSpec(id),
        log: `Você partiu para a caçada lendária contra ${b.name}!`
      });
    });
    if (!choices.length) return null;
    choices.push({ label: "Recuar e se preparar melhor antes da caçada", effects: { vontade: 2 }, log: "Você adiou o confronto lendário." });

    return {
      id: `ev_ku_boss_hunt_${state.cycle || 12}`,
      category: "regional",
      _isKuBossHunt: true,
      npcName: "☠️ CAÇADA ÀS 3 CALAMIDADES DE KURUSHIMU",
      renderedText: "Os registros dos Clãs apontam a posição das Maldições Lendárias ativas em Kurushimu. Dark Soul possui poder equivalente a um Boss do Lobby — escolha seu alvo com cuidado!",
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
    ev._isKuQuest = true;

    ev.choices.forEach((ch) => {
      if (ch.kuBossFight) {
        ch.questCombat = buildBossCombatSpec(ch.kuBossFight, ch.kuMod || {});
      }
    });

    const ori = String(state?.originId || "humano").toLowerCase();
    if (stageNum === 1 && ori === "mago") {
      ev.choices.push({
        label: "🌀 [Mago • Ilha dos Magos] Neutralizar o véu de Arashi com contrabarreira arcana",
        effects: { arcanismo: 8, experiencia: 5 },
        kuMod: { nextStage: 2, pe: 25, routeFlag: "ku_q_mago_barreira" },
        log: "Sua barreira da Ilha dos Magos desestabilizou a tempestade de Arashi!"
      });
    } else if (stageNum === 2 && ori === "divindade") {
      ev.choices.push({
        label: "✨ [Divindade] Purificar o santuário de Aki sob sua aura divina",
        effects: { amizade: 8, vontade: 6 },
        feAdd: 14,
        kuMod: { nextStage: 3, pe: 28, influence: 18, routeFlag: "ku_q_divindade_purifica" },
        log: "Os Clãs de Aki ajoelharam diante da purificação do santuário!"
      });
    }
    return ev;
  }

  function applyKuMod(state, mod) {
    if (!state || !mod) return;
    const ks = ensureKuState(state);
    if (mod.pe) addExorcismPts(state, mod.pe);
    if (mod.influence) addInfluence(state, mod.influence);
    if (mod.nextStage) ks.questStage = Number(mod.nextStage);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (mod.defeatedBoss && !ks.bossesDefeated.includes(mod.defeatedBoss)) {
      ks.bossesDefeated.push(mod.defeatedBoss);
      addExorcismPts(state, 10);
    }
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }
    if (mod.finishQuest) {
      ks.questStage = 4;
      ks.questDone = true;
      if (mod.endingFlag) applyFlags(state, [mod.endingFlag]);
      if (mod.mood && state.livingWorld?.continents?.[LOC_ID]) {
        state.livingWorld.continents[LOC_ID].mood = mod.mood;
      }
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `🏆 [Quest de Kurushimu Concluída] ${mod.endingLabel || "Selo das Três Calamidades"}!`,
        chips: ["Kurushimu", "Quest Concluída"]
      });
    }
  }

  // 3) Wrappers (WorldPulse + Run + PvE)
  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._kuWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._kuWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const prevLen = Array.isArray(state?.chronicle) ? state.chronicle.length : 0;
        const logs = origApply.apply(this, arguments) || [];
        if (!isKU(state) || !isPostPrologue(state)) return logs;

        // Remove linha genérica duplicada do Mundo Vivo v3.0 para Kurushimu
        if (Array.isArray(state.chronicle) && state.chronicle.length > prevLen) {
          const added = state.chronicle.length - prevLen;
          for (let i = added - 1; i >= 0; i--) {
            const it = state.chronicle[i];
            if (it && Array.isArray(it.chips) && ((it.chips.includes("Mundo Vivo v3.0") || it.chips.includes("Crônica do Mundo")) || it.chips.includes("Crônica do Mundo")) && String(it.text || "").includes("[Kurushimu]")) {
              state.chronicle.splice(i, 1);
            }
          }
        }

        const ks = ensureKuState(state);
        const reg = PACK?.regions?.[ks.region] || { icon: "⛩️", name: "Haru" };
        const ori = String(state.originId || "humano").toLowerCase();
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};

        let peGain = 8;
        let note = `${reg.icon} [${reg.name}] Patrulha jujutsu concluída.`;

        if (f === "treino_magico") {
          const a = ori === "mago" ? 5 : 3;
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + a);
          peGain = ks.region === "haru" ? 16 : 12;
          note = `🔮 [${reg.name}] Refinou Energia Amaldiçoada (+${a} Arc • +${peGain} PE).`;
        } else if (f === "treino_fisico") {
          const at = (ks.region === "fuyu" || ori === "monstro") ? 5 : 3;
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + at);
          peGain = ks.region === "fuyu" ? 18 : 14;
          note = `⚔️ [${reg.name}] Exorcizou maldições em combate (+${at} Atl • +${peGain} PE).`;
        } else if (f === "trabalho" || f === "trabalhar") {
          const gradeBonus = Math.max(1, 5 - ks.grade) * 5;
          const uGain = 10 + gradeBonus + (ks.region === "natsu" ? 10 : 0) + (ori === "humano" ? 6 : 0);
          state.stats.unidades = (state.stats.unidades || 0) + uGain;
          peGain = 10;
          note = `💼 [${reg.name}] Contrato de ${getGradeLabel(ks.grade)} pago (+${uGain} Uni • +${peGain} PE).`;
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          const inf = ks.region === "aki" ? 16 : 10;
          addInfluence(state, ori === "monstro" ? Math.round(inf * 0.5) : inf);
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 3);
          note = `🍁 [${reg.name}] Articulação com os Clãs (+3 Ami • +${inf} Influência).`;
        } else if (f === "descansar") {
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 10);
          peGain = 4;
          note = `♨️ [${reg.name}] Descanso nas termas (+10 Saúde extra).`;
        } else if (f === "experiencia") {
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 4);
          peGain = ks.region === "gensho" ? 18 : 12;
          note = `👁️ [${reg.name}] Investigou véus e resíduos amaldiçoados (+4 Exp • +${peGain} PE).`;
        }

        if (ks.region === "gensho") {
          peGain += 6;
          if (ori !== "monstro") state.stats.saude = Math.max(5, (state.stats.saude || 60) - 2);
        }
        if (ori === "divindade" && window.MVLife?.PackDivindade?.addFaith) {
          window.MVLife.PackDivindade.addFaith(state, 4);
        }
        addExorcismPts(state, peGain);

        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Ano ${state.cycle || 1}`,
          text: note,
          chips: ["Kurushimu", getGradeLabel(ks.grade)]
        });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._kuWrapped) {
      Run._kuWrapped = true;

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
          if (state && isKU(state) && isPostPrologue(state) && !state.pendingEvent) {
            const ks = ensureKuState(state);
            const cyc = Number(state.cycle || 11);
            if (!ks.questDone) {
              if (ks.questStage === 0 && cyc >= 13) {
                ks.questStage = 1;
                state.pendingEvent = buildContinentQuestStage(state, 1);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (ks.questStage === 2 && cyc >= 16) {
                state.pendingEvent = buildContinentQuestStage(state, 2);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (ks.questStage === 3 && cyc >= 19) {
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
          if (target && isKU(target)) {
            if (picked?.kuMod) applyKuMod(target, picked.kuMod);
            if (picked?.feAdd && window.MVLife?.PackDivindade?.addFaith) {
              window.MVLife.PackDivindade.addFaith(target, picked.feAdd);
            }
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._kuWrapped) {
      PvE._kuWrapped = true;
      const handleVictory = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.kuMod && !cb._kuOnWinApplied) {
          cb._kuOnWinApplied = true;
          applyKuMod(state, cb.questOnWin.kuMod);
          try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
        }
      };
      if (typeof PvE.stepPveTurn === "function") {
        const orig = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state) {
          const res = orig.apply(this, arguments);
          handleVictory(state);
          return res;
        };
      }
      if (typeof PvE.finishPveAndReturn === "function") {
        const orig = PvE.finishPveAndReturn;
        PvE.finishPveAndReturn = function (state) {
          handleVictory(state);
          return orig.apply(this, arguments);
        };
      }
    }
  }

  // 4) HUD Interativa de Kurushimu (5 Regiões + Grau + Shikigami + Shopping + Caçar Boss)
  function renderKuHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existingHud = document.getElementById("mv-ku-hud");
    if (!run || !isKU(run) || run.phase !== "cycles") {
      if (existingHud) existingHud.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const ks = ensureKuState(run);
    const regs = PACK?.regions || {};
    const regPills = ["haru", "natsu", "aki", "fuyu", "gensho"].map((id) => {
      const r = regs[id];
      if (!r) return "";
      const act = ks.region === id;
      return `<button type="button" data-ku-reg="${id}" style="padding:3px 6px;font-size:10px;border-radius:6px;border:1px solid ${act ? "#a855f7" : "rgba(148,163,184,0.3)"};background:${act ? "rgba(88,28,135,0.85)" : "rgba(15,23,42,0.75)"};color:${act ? "#f3e8ff" : "#cbd5e1"};cursor:pointer;">${r.icon} ${r.name}</button>`;
    }).join("");

    const shCost = String(run.originId || "").toLowerCase() === "mago" ? 22 : 30;
    const shopCost = (ks.region === "natsu" || String(run.originId || "").toLowerCase() === "humano" || ks.clanInfluence >= 50) ? 18 : 25;
    const bossesLeft = 3 - ks.bossesDefeated.length;

    let hud = existingHud;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-ku-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(30,15,45,0.92),rgba(15,23,42,0.92));border:1px solid rgba(168,85,247,0.45);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#e9d5ff;">⛩️ Kurushimu</strong>
        <span style="font-size:11px;color:#c084fc;font-weight:700;">${getGradeLabel(ks.grade)}</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:5px;">
        <span>PE: <b style="color:#a855f7;">${ks.exorcismPts}</b></span>
        <span>Clãs: <b style="color:#f59e0b;">${ks.clanInfluence}%</b></span>
        <span>🐺 ${ks.shikigami ? "Ativo" : "Nenhum"}</span>
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:7px;">${regPills}</div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        <button type="button" data-ku-act="shikigami" ${ks.shikigami || ks.exorcismPts < shCost ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(168,85,247,0.5);background:rgba(88,28,135,0.7);color:#f3e8ff;cursor:pointer;opacity:${ks.shikigami || ks.exorcismPts < shCost ? "0.5" : "1"};">🐺 Shikigami (${shCost} PE)</button>
        <button type="button" data-ku-act="shop" ${ks.shopBuys >= 3 || (run.stats?.unidades || 0) < shopCost ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(56,189,248,0.5);background:rgba(12,74,110,0.7);color:#e0f2fe;cursor:pointer;opacity:${ks.shopBuys >= 3 || (run.stats?.unidades || 0) < shopCost ? "0.5" : "1"};">🛍️ Shop (${shopCost} Uni)</button>
        <button type="button" data-ku-act="boss" ${bossesLeft <= 0 ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(239,68,68,0.55);background:rgba(127,29,29,0.75);color:#fee2e2;cursor:pointer;opacity:${bossesLeft <= 0 ? "0.5" : "1"};">☠️ Boss (${bossesLeft})</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(168,85,247,0.2);border:1px solid rgba(168,85,247,0.45);color:#f3e8ff;font-size:11px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._KU_DOM_BOUND) return;
    window.MVLife._KU_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const regBtn = e.target.closest("[data-ku-reg]");
      if (regBtn) {
        const run = getActiveRun();
        if (!run) return;
        const res = travelRegion(run, regBtn.dataset.kuReg);
        renderKuHud(res.msg);
        return;
      }
      const actBtn = e.target.closest("[data-ku-act]");
      if (!actBtn || actBtn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = actBtn.dataset.kuAct;
      if (act === "shikigami") renderKuHud(summonShikigami(run).msg);
      else if (act === "shop") renderKuHud(buyJujutsuShop(run).msg);
      else if (act === "boss") {
        const ev = buildBossHuntEvent(run);
        if (ev) {
          run.pendingEvent = ev;
          try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
          renderKuHud("☠️ Caçada às Calamidades aberta! Clique em +1 ou aguarde o evento aparecer.");
        }
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-ku-hud") && document.querySelector(".focus-btn-v2")) {
          renderKuHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_KURUSHIMU = data;
    syncFocusDefs(getActiveRun());
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack(LOC_ID, {
        name: data.meta?.name || "Kurushimu",
        events: data.events || []
      });
    }
    renderKuHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/continent-kurushimu.json?v=3.5.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyPackData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 420);
  }

  window.MVLife.ContinentKurushimu = {
    init,
    applyPackData,
    syncFocusDefs,
    travelRegion,
    summonShikigami,
    buyJujutsuShop,
    buildBossHuntEvent,
    buildContinentQuestStage,
    LEGENDARY_BOSSES: () => PACK?.legendaryBosses || {}
  };
})();
