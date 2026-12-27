(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_UK_LOADED) return;
  window.MVLife._PACK_UK_LOADED = true;

  let PACK = window.MVLife._PACK_INGLATERRA || null;
  const LOC_ID = "inglaterra";

  const isUK = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

  function ensureUkState(state) {
    if (!state) return null;
    state.ukState = state.ukState || {
      region: "londres",      // "londres" | "york" | "birmingham"
      prestige: 10,
      rankLevel: 0,           // 0..4 (Cidadão -> Cavaleiro -> Vassalo -> Duque -> Pretendente Real)
      knighted: false,
      housePledge: null,
      yorkSecret: 0,          // 0..100% (Segredo Tecnológico de York)
      yorkClaimed: false,
      eltorielRaids: 0,
      questStage: 0,
      questDone: false
    };
    return state.ukState;
  }

  function getRankObj(level) {
    const ranks = PACK?.ranks || [{ level: 0, title: "Cidadão da Coroa", dividend: 4 }];
    return ranks.find((r) => r.level === level) || ranks[0];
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

  function grantRewardItem(state, itemKey) {
    const raw = PACK?.rewardItems?.[itemKey];
    if (!state || !raw) return null;
    state.acquiredItems = state.acquiredItems || [];
    if (state.acquiredItems.some((x) => x && x.id === raw.id)) return raw;
    const item = JSON.parse(JSON.stringify(raw));
    item.rpText = item.rpText || item.rpDesc || item.desc || "";
    item.effectText = item.effectText || item.desc || "";
    state.acquiredItems.push(item);

    if (state.fighter) {
      if (item.pg) state.fighter.pg = Number(state.fighter.pg || 55) + Number(item.pg);
      if (item.hp) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(item.hp);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(item.hp));
      }
      if (item.def) state.fighter.defense = Number(state.fighter.defense || 8) + Number(item.def);
    }
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Ano ${state.cycle || 1}`,
      text: `🎁 [Relíquia da Inglaterra] Recebeu ${item.icon} ${item.name} (${item.rarity}) — ${item.effectText}`,
      chips: ["Inglaterra", `Rank ${item.rarity}`]
    });
    return item;
  }

  function addPrestige(state, delta) {
    const us = ensureUkState(state);
    if (!us || !delta) return 0;
    us.prestige = Math.max(0, Number(us.prestige || 0) + Number(delta));
    const ranks = PACK?.ranks || [];
    const oldLvl = us.rankLevel;
    for (const r of ranks) {
      if (us.prestige >= r.minPrestige) us.rankLevel = Math.max(us.rankLevel, r.level);
    }
    if (us.rankLevel >= 1) us.knighted = true;
    if (us.rankLevel > oldLvl) {
      const rObj = getRankObj(us.rankLevel);
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `👑 [Ascensão de Status] Você foi elevado a ${rObj.title} na Corte da Inglaterra!`,
        chips: ["Inglaterra", rObj.title]
      });
    }
    return us.prestige;
  }

  function addYorkSecret(state, delta) {
    const us = ensureUkState(state);
    if (!us || !delta) return 0;
    us.yorkSecret = Math.max(0, Math.min(100, Number(us.yorkSecret || 0) + Number(delta)));
    if (us.yorkSecret >= 100 && !us.yorkClaimed) {
      us.yorkClaimed = true;
      grantRewardItem(state, "nucleo_liga_york");
      applyFlags(state, ["uk_segredo_york_descoberto"]);
    }
    return us.yorkSecret;
  }

  // Zero Flicker: aplica os 9 focos da Inglaterra in-place quando isUK(state)
  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) {
      Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    }
    if (!state || !isUK(state) || !PACK?.focusOverrides) return;
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (PACK.focusOverrides[f.id]) Object.assign(f, base, PACK.focusOverrides[f.id]);
    });
  }

  // 1) Ações da HUD: Viajar (Londres/York/Birmingham), Torneio de Cavalaria, Atacar Eltoriel, Investigar York
  function travelRegion(state, regionId) {
    if (!isUK(state) || !PACK?.regions?.[regionId]) return { ok: false, msg: "Região inválida." };
    const us = ensureUkState(state);
    us.region = regionId;
    const r = PACK.regions[regionId];
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg: `${r.icon} Viajou para ${r.name} (${r.subtitle}) — ${r.perk}.` };
  }

  function buildCombatSpec(encKey, extraMod = {}, winLog = "Vitória pela Coroa Inglesa!") {
    const e = PACK?.encounters?.[encKey];
    if (!e) return null;
    return {
      enemy: { name: e.name, icon: e.icon, hp: e.hp, pg: e.pg, def: e.def, xp: e.xp, uni: e.uni, skills: e.skills || [] },
      onWin: {
        effects: { atletismo: 6, experiencia: 6 },
        ukMod: extraMod,
        log: winLog
      }
    };
  }

  function buildTournamentEvent(state) {
    const ori = String(state?.originId || "humano").toLowerCase();
    const monNote = ori === "monstro"
      ? " Mesmo não sendo humano, a plateia de Birmingham vibra com sua força bruta na arena!"
      : ori === "divindade"
        ? " Os nobres cochicham sobre sua aura real ao vê-lo empunhar a lança."
        : "";
    return {
      id: `ev_uk_torneio_${state.cycle || 12}`,
      category: "regional",
      _isUkTournament: true,
      npcName: "⚔️ TORNEIO DE CAVALARIA DE BIRMINGHAM",
      renderedText: `As trombetas ecoam na arena de aço de Birmingham! Vencer o Campeão Blindado garante o título de Cavaleiro Real, Prestígio na Corte e +6 PG permanente.${monNote}`,
      choices: [
        {
          label: "⚔️ Enfrentar Sir Reginald na Justa Real (Combate PvE • Título de Cavaleiro +6 PG)",
          questCombat: buildCombatSpec(
            "torneio_cavaleiro",
            { prestige: 30, knighted: true, pgBonus: 6, hpBonus: 18, routeFlag: "uk_campeao_torneio" },
            "🏆 VITÓRIA NA JUSTA! Você derrubou Sir Reginald e foi sagrado Cavaleiro Real diante da Corte!"
          ),
          log: "Você baixou o elmo e avançou contra o Campeão Blindado de Birmingham!"
        },
        {
          label: "Recuar e treinar mais antes de entrar na justa",
          effects: { vontade: 2 },
          log: "Você adiou sua estreia no Torneio de Cavalaria."
        }
      ]
    };
  }

  function buildEltorielRaidEvent(state) {
    const us = ensureUkState(state);
    const isHard = us.eltorielRaids >= 1;
    const encKey = isHard ? "raid_eltoriel_boss" : "raid_eltoriel_t1";
    const e = PACK?.encounters?.[encKey];
    return {
      id: `ev_uk_raid_elt_${state.cycle || 12}`,
      category: "regional",
      _isUkRaid: true,
      npcName: "🛸 OFENSIVA INGLESA CONTRA ELTORIEL (FRONT DE GALES)",
      renderedText: `A partir de Birmingham, você organiza um ataque direto às linhas avançadas de Eltoriel em Gales para saquear tecnologia do Nexus, Unidades e Prestígio militar.`,
      choices: [
        {
          label: `⚔️ Atacar ${e?.name || "Guarda de Eltoriel"} (Combate PvE • Saque pesado em Uni + Prestígio + Segredo)`,
          questCombat: buildCombatSpec(
            encKey,
            { prestige: 28, raidWin: true, secretDelta: 22, pgBonus: 5, hpBonus: 15, routeFlag: "uk_saqueou_eltoriel" },
            "🏆 OFENSIVA BEM-SUCEDIDA! Você saqueou tecnologia avançada de Eltoriel e voltou como herói em Birmingham!"
          ),
          log: "As baterias de Birmingham abriram fogo enquanto você avançava sobre Gales!"
        },
        {
          label: "🕵️ Fazer apenas reconhecimento furtivo da muralha de Eltoriel (+6 Exp • +15% Segredo)",
          effects: { experiencia: 6, unidades: 18 },
          ukMod: { secretDelta: 15, prestige: 10 },
          log: "Você coletou dados das armas de Eltoriel sem sofrer baixas."
        }
      ]
    };
  }

  function investigateYorkAction(state) {
    if (!isUK(state)) return { ok: false, msg: "Disponível apenas na Inglaterra." };
    const us = ensureUkState(state);
    if (us.yorkClaimed) return { ok: false, msg: "Você já desvendou e conquistou o Segredo de York!" };
    state.stats = state.stats || {};
    const cost = us.region === "york" ? 14 : 20;
    if (Number(state.stats.unidades || 0) < cost) return { ok: false, msg: `Precisa de ${cost} Unidades para subornar engenheiros/auditar York.` };
    state.stats.unidades -= cost;
    const gain = String(state.originId || "").toLowerCase() === "mago" ? 30 : 24;
    const pct = addYorkSecret(state, gain);
    const msg = pct >= 100
      ? "⚙️ SEGREDO DE YORK DESVENDADO (100%)! Você conquistou o Núcleo de Liga Proibida!"
      : `🔍 Investigação em York avançou (-${cost} Uni → Segredo ${pct}/100%).`;
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  // 2) Quest de Continente (3 Etapas Ramificadas)
  function buildContinentQuestStage(state, stageNum) {
    const q = PACK?.continentQuest;
    if (!q || !Array.isArray(q.stages)) return null;
    const raw = q.stages.find((s) => s.stage === stageNum);
    if (!raw) return null;
    const ev = JSON.parse(JSON.stringify(raw));
    ev.renderedText = ev.text;
    ev._isUkQuest = true;

    ev.choices.forEach((ch) => {
      if (ch.ukRaidBoss) {
        ch.questCombat = buildCombatSpec(ch.ukRaidBoss, ch.ukMod || {}, "🏆 Vitória inglesa no Front de Gales!");
      }
    });

    const ori = String(state?.originId || "humano").toLowerCase();
    if (stageNum === 1 && ori === "divindade") {
      ev.choices.push({
        label: "✨ [Divindade • Direito Divino] Exibir sua aura ancestral aos Nobres Sem Coroa (+Alto Prestígio • +Fé)",
        effects: { amizade: 8, vontade: 6 },
        feAdd: 12,
        ukMod: { nextStage: 2, prestige: 42, routeFlag: "uk_q_direito_divino" },
        log: "Os aristocratas de Londres viram em você a legitimidade perdida desde o Reset!"
      });
    } else if (stageNum === 2 && ori === "mago") {
      ev.choices.push({
        label: "🔮 [Mago] Calibrar secretamente as ligas raras de York para a Coroa (+Segredo +35% • +Uni)",
        effects: { arcanismo: 7, unidades: 34 },
        ukMod: { nextStage: 3, secretDelta: 35, prestige: 20, routeFlag: "uk_q_mago_york" },
        log: "Mesmo com o discurso anti-magia oficial, os engenheiros de York pagaram caro pela sua perícia arcana."
      });
    }
    return ev;
  }

  function applyUkMod(state, mod) {
    if (!state || !mod) return;
    const us = ensureUkState(state);
    if (mod.prestige) addPrestige(state, mod.prestige);
    if (mod.secretDelta) addYorkSecret(state, mod.secretDelta);
    if (mod.knighted) { us.knighted = true; us.rankLevel = Math.max(us.rankLevel, 1); }
    if (mod.housePledge) us.housePledge = mod.housePledge;
    if (mod.raidWin) us.eltorielRaids += 1;
    if (mod.exposureDelta) state.exposure = Math.max(0, Math.min(100, Number(state.exposure || 0) + Number(mod.exposureDelta)));
    if (mod.nextStage) us.questStage = Number(mod.nextStage);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (mod.grantItemKey) grantRewardItem(state, mod.grantItemKey);
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }
    if (mod.finishQuest) {
      us.questStage = 4;
      us.questDone = true;
      if (mod.endingFlag) applyFlags(state, [mod.endingFlag]);
      if (mod.mood && state.livingWorld?.continents?.[LOC_ID]) {
        state.livingWorld.continents[LOC_ID].mood = mod.mood;
      }
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `🏆 [Quest da Inglaterra Concluída] ${mod.endingLabel || "Coroa de Ferro Selada"}!`,
        chips: ["Inglaterra", "Quest Concluída"]
      });
    }
  }

  // 3) Wrappers (WorldPulse + Run + PvE)
  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._ukWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._ukWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const prevLen = Array.isArray(state?.chronicle) ? state.chronicle.length : 0;
        const logs = origApply.apply(this, arguments) || [];
        if (!isUK(state) || !isPostPrologue(state)) return logs;

        if (Array.isArray(state.chronicle) && state.chronicle.length > prevLen) {
          const added = state.chronicle.length - prevLen;
          for (let i = added - 1; i >= 0; i--) {
            const it = state.chronicle[i];
            if (it && Array.isArray(it.chips) && ((it.chips.includes("Mundo Vivo v3.0") || it.chips.includes("Crônica do Mundo")) || it.chips.includes("Crônica do Mundo")) && String(it.text || "").includes("[Inglaterra]")) {
              state.chronicle.splice(i, 1);
            }
          }
        }

        const us = ensureUkState(state);
        const reg = PACK?.regions?.[us.region] || { icon: "🏛️", name: "Londres" };
        const rObj = getRankObj(us.rankLevel);
        const ori = String(state.originId || "humano").toLowerCase();
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};

        // Dividendo anual pelo Status de Nobreza + proteção CPJAUR
        state.stats.unidades = (state.stats.unidades || 0) + rObj.dividend;
        state.exposure = Math.max(0, Number(state.exposure || 0) - 4);

        let pGain = 8;
        let note = `${reg.icon} [${reg.name}] Dividendo de ${rObj.title} (+${rObj.dividend} Uni).`;

        if (f === "trabalho" || f === "trabalhar") {
          const uGain = 12 + rObj.dividend + (us.region === "londres" ? 8 : 4) + (ori === "humano" ? 6 : 0);
          state.stats.unidades = (state.stats.unidades || 0) + uGain;
          note = `🏭 [${reg.name}] Produção industrial e comércio renderam +${uGain} Uni.`;
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          pGain = (us.region === "londres" ? 18 : 14) + (ori === "divindade" ? 6 : 0);
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 4);
          note = `🏛️ [${reg.name}] Articulação na Corte rendeu +4 Ami e +${pGain} Prestígio.`;
        } else if (f === "experiencia") {
          const sec = us.region === "york" ? 20 : 14;
          addYorkSecret(state, sec);
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 4);
          note = `🔍 [${reg.name}] Auditoria secreta rendeu +4 Exp e +${sec}% Segredo de York.`;
        } else if (f === "treino_fisico") {
          const at = (us.region === "birmingham" || ori === "monstro") ? 5 : 3;
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + at);
          pGain = 12;
          note = `⚔️ [${reg.name}] Treino de justa e aço rendeu +${at} Atl e +${pGain} Prestígio.`;
        } else if (f === "treino_magico") {
          const a = ori === "mago" ? 5 : 3;
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + a);
          addYorkSecret(state, 14);
          note = `⚙️ [${reg.name}] Estudou ligas raras nas fundições (+${a} Arc • +14% Segredo).`;
        } else if (f === "descansar") {
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 10);
          state.exposure = Math.max(0, Number(state.exposure || 0) - 8);
          pGain = 4;
          note = `☕ [${reg.name}] Clube Real restaurou +10 Saúde e reduziu Exposição da CPJAUR.`;
        }

        addPrestige(state, pGain);
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Ano ${state.cycle || 1}`,
          text: note,
          chips: ["Inglaterra", getRankObj(us.rankLevel).title]
        });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._ukWrapped) {
      Run._ukWrapped = true;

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
          if (state && isUK(state) && isPostPrologue(state) && !state.pendingEvent) {
            const us = ensureUkState(state);
            const cyc = Number(state.cycle || 11);
            if (!us.questDone) {
              if (us.questStage === 0 && cyc >= 13) {
                us.questStage = 1;
                state.pendingEvent = buildContinentQuestStage(state, 1);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (us.questStage === 2 && cyc >= 16) {
                state.pendingEvent = buildContinentQuestStage(state, 2);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (us.questStage === 3 && cyc >= 19) {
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
          if (target && isUK(target)) {
            if (picked?.ukMod) applyUkMod(target, picked.ukMod);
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
    if (PvE && !PvE._ukWrapped) {
      PvE._ukWrapped = true;
      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.ukMod && !cb._ukOnWinApplied) {
          cb._ukOnWinApplied = true;
          applyUkMod(state, cb.questOnWin.ukMod);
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

  // 4) HUD Interativa da Inglaterra (3 Regiões + Status de Nobreza + Segredo de York + Torneio + Atacar Eltoriel)
  function renderUkHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existingHud = document.getElementById("mv-uk-hud");
    if (!run || !isUK(run) || run.phase !== "cycles") {
      if (existingHud) existingHud.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const us = ensureUkState(run);
    const rObj = getRankObj(us.rankLevel);
    const regs = PACK?.regions || {};
    const regBtns = ["londres", "york", "birmingham"].map((id) => {
      const r = regs[id];
      if (!r) return "";
      const act = us.region === id;
      return `<button type="button" data-uk-reg="${id}" style="flex:1;padding:3px 5px;font-size:10px;border-radius:6px;border:1px solid ${act ? "#f59e0b" : "rgba(148,163,184,0.3)"};background:${act ? "rgba(120,53,15,0.88)" : "rgba(15,23,42,0.75)"};color:${act ? "#fef3c7" : "#cbd5e1"};cursor:pointer;">${r.icon} ${r.name}</button>`;
    }).join("");

    const yorkCost = us.region === "york" ? 14 : 20;

    let hud = existingHud;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-uk-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(40,22,18,0.94),rgba(15,23,42,0.95));border:1px solid rgba(245,158,11,0.5);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#fde68a;">👑 Inglaterra • Coroa</strong>
        <span style="font-size:10.5px;color:#fbbf24;font-weight:700;">${rObj.title}</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:5px;">
        <span>Prestígio: <b style="color:#fbbf24;">${us.prestige}</b></span>
        <span>⚙️ Segredo York: <b style="color:#38bdf8;">${us.yorkSecret}%</b></span>
      </div>
      <div style="display:flex;gap:4px;margin-bottom:6px;">${regBtns}</div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        <button type="button" data-uk-act="torneio" style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(245,158,11,0.55);background:rgba(120,53,15,0.75);color:#fef3c7;cursor:pointer;">⚔️ Torneio</button>
        <button type="button" data-uk-act="raid" style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(239,68,68,0.55);background:rgba(127,29,29,0.78);color:#fee2e2;cursor:pointer;">🛸 Atacar Eltoriel</button>
        <button type="button" data-uk-act="york" ${us.yorkClaimed || (run.stats?.unidades || 0) < yorkCost ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(56,189,248,0.5);background:rgba(12,74,110,0.75);color:#e0f2fe;cursor:pointer;opacity:${us.yorkClaimed || (run.stats?.unidades || 0) < yorkCost ? "0.5" : "1"};">🔍 York (${yorkCost})</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(245,158,11,0.2);border:1px solid rgba(245,158,11,0.45);color:#fef3c7;font-size:11px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._UK_DOM_BOUND) return;
    window.MVLife._UK_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const rBtn = e.target.closest("[data-uk-reg]");
      if (rBtn) {
        const run = getActiveRun();
        if (!run) return;
        renderUkHud(travelRegion(run, rBtn.dataset.ukReg).msg);
        return;
      }
      const actBtn = e.target.closest("[data-uk-act]");
      if (!actBtn || actBtn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = actBtn.dataset.ukAct;
      if (act === "york") renderUkHud(investigateYorkAction(run).msg);
      else if (act === "torneio") {
        run.pendingEvent = buildTournamentEvent(run);
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        renderUkHud("⚔️ Torneio de Cavalaria aberto! Clique em +1 ou aguarde a justa.");
      } else if (act === "raid") {
        run.pendingEvent = buildEltorielRaidEvent(run);
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        renderUkHud("🛸 Ofensiva contra Eltoriel pronta! Clique em +1 ou aguarde o combate.");
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-uk-hud") && document.querySelector(".focus-btn-v2")) {
          renderUkHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_INGLATERRA = data;
    syncFocusDefs(getActiveRun());
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack(LOC_ID, {
        name: data.meta?.name || "Inglaterra",
        events: data.events || []
      });
    }
    renderUkHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/continent-inglaterra.json?v=3.10.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyPackData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 460);
  }

  window.MVLife.ContinentInglaterra = {
    init,
    applyPackData,
    syncFocusDefs,
    travelRegion,
    investigateYorkAction,
    buildTournamentEvent,
    buildEltorielRaidEvent,
    buildContinentQuestStage
  };
})();
