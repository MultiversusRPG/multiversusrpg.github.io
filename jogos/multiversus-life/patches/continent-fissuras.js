(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_FIS_LOADED) return;
  window.MVLife._PACK_FIS_LOADED = true;

  let PACK = window.MVLife._PACK_FISSURAS || null;
  const LOC_ID = "fissuras";

  const isFIS = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

  function ensureFisState(state) {
    if (!state) return null;
    state.fisState = state.fisState || {
      zone: "new_tokyo",     // "new_tokyo" | "vale_prata" | "serra_granizo" | "cataclisma_sul"
      resonance: 20,         // 0..100%
      crystals: 1,           // Cristais Nexus
      orkRaidTier: 1,        // 1..3
      orkBasesCleared: 0,
      cataclysmCleared: false,
      forgeCount: 0,
      exploreCount: 0
    };
    return state.fisState;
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
      if (item.nx) {
        state.fighter.nexusMax = Number(state.fighter.nexusMax || 90) + Number(item.nx);
        state.fighter.nexus = Math.min(state.fighter.nexusMax, Number(state.fighter.nexus || 90) + Number(item.nx));
      }
    }
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Ano ${state.cycle || 1}`,
      text: `🎁 [Relíquia da Fissura] Recebeu ${item.icon} ${item.name} (${item.rarity}) — ${item.effectText}`,
      chips: ["As Fissuras", `Rank ${item.rarity}`]
    });
    return item;
  }

  // Zero Flicker: aplica os 9 focos das Fissuras in-place
  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) {
      Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    }
    if (!state || !isFIS(state) || !PACK?.focusOverrides) return;
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (PACK.focusOverrides[f.id]) Object.assign(f, base, PACK.focusOverrides[f.id]);
    });
  }

  // 1) Ações da HUD: Viajar Zona, Raid Ork, Portal do Cataclisma, Forja Nexus, Explorar Fenda
  function travelZone(state, zoneId) {
    if (!isFIS(state) || !PACK?.zones?.[zoneId]) return { ok: false, msg: "Zona inválida." };
    const fs = ensureFisState(state);
    fs.zone = zoneId;
    const z = PACK.zones[zoneId];
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg: `${z.icon} Movido para ${z.name} (${z.subtitle}) — ${z.perk}.` };
  }

  function forgeCrystalAction(state) {
    if (!isFIS(state)) return { ok: false, msg: "Disponível apenas nas Fissuras." };
    const fs = ensureFisState(state);
    if (fs.crystals < 2) return { ok: false, msg: "Precisa de 2 Cristais Nexus." };
    fs.crystals -= 2;
    fs.forgeCount += 1;

    // 1ª Forja entrega Passe Dimensional 9 3/4 (com Teleporte Livre); próximas dão PG/HP permanentes e estabilizam Ressonância
    if (fs.forgeCount === 1) {
      grantRewardItem(state, "passe_estacao_934");
      fs.resonance = Math.max(0, fs.resonance - 25);
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      return { ok: true, msg: "🚉 Forjado Passe Dimensional 9 3/4 (Teleporte Livre +10 Uni/ciclo) e -25% Ressonância!" };
    }

    if (state.fighter) {
      state.fighter.pg = Number(state.fighter.pg || 55) + 6;
      state.fighter.hpMax = Number(state.fighter.hpMax || 180) + 18;
      state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + 18);
    }
    fs.resonance = Math.max(0, fs.resonance - 30);
    const msg = "💎 Cristais condensados (-2 Cristais → +6 PG, +18 HP Máx e -30% Ressonância)!";
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `💎 [Forja Nexus] ${msg}`, chips: ["As Fissuras"] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function buildOrkRaidEvent(state) {
    const fs = ensureFisState(state);
    const tier = Math.min(3, Math.max(1, Number(fs.orkRaidTier || 1)));
    const raid = (PACK?.orkRaids || []).find((r) => r.tier === tier) || PACK?.orkRaids?.[0];
    if (!raid) return null;

    return {
      id: `ev_fis_ork_raid_t${tier}_${state.cycle || 12}`,
      category: "regional",
      _isFisOrkRaid: true,
      npcName: `🪓 RAID CONTRA BASE ORK • TIER ${tier}`,
      renderedText: `Na Serra do Granizo, ${raid.name} ergueu uma base de sucata e acumula Cristais Nexus roubados da Fissura Principal!`,
      choices: [
        {
          label: `⚔️ Invadir e enfrentar ${raid.name} (Combate PvE • +${raid.crystals} Cristal • +Uni${raid.rewardItemKey ? " • Drop Cutelo WAAAGH!" : ""})`,
          questCombat: {
            enemy: { name: raid.name, icon: raid.icon, hp: raid.hp, pg: raid.pg, def: raid.def, xp: raid.xp, uni: raid.uni, skills: raid.skills },
            onWin: {
              effects: { atletismo: 6, experiencia: 5 },
              fisMod: {
                crystals: raid.crystals,
                orkCleared: true,
                pgBonus: 5,
                hpBonus: 16,
                grantItemKey: raid.rewardItemKey || null,
                routeFlag: `fis_ork_${raid.id}`
              },
              log: `🏆 BASE ORK DESTRUÍDA! Você derrubou ${raid.name} e saqueou +${raid.crystals} Cristal(is) Nexus!`
            }
          },
          log: `Você invadiu o acampamento de ${raid.name}!`
        },
        {
          label: "Recuar para New Tokyo antes que o WAAAGH! perceba",
          effects: { vontade: 2 },
          log: "Você recuou para se equipar melhor."
        }
      ]
    };
  }

  function buildCataclysmPortalEvent(state) {
    const fs = ensureFisState(state);
    const b = PACK?.cataclysmBoss;
    if (!b) return null;

    return {
      id: `ev_fis_cataclysm_${state.cycle || 14}`,
      category: "arc",
      _isFisCataclysm: true,
      npcName: "🌀 PORTAL DO CATACLISMA • ANOMALIA HIGH-LEVEL",
      renderedText: `O gigantesco Portal Vermelho no sul da Fissura Principal pulsa com memórias da 1ª Era (Ressonância ${fs.resonance}%). Diante da fenda ergue-se o ${b.name}.`,
      choices: [
        {
          label: "⚔️ Mergulhar no Portal do Cataclisma e enfrentar o Guardião (Boss High-Level • Relíquia MV!)",
          questCombat: {
            enemy: { name: b.name, icon: b.icon, hp: b.hp, pg: b.pg, def: b.def, xp: b.xp, uni: b.uni, skills: b.skills },
            onWin: {
              effects: { arcanismo: 8, vontade: 8, experiencia: 8 },
              fisMod: {
                cataclysmCleared: true,
                crystals: 2,
                resDelta: -35,
                grantItemKey: b.rewardItemKey,
                routeFlag: "fis_venceu_cataclisma"
              },
              log: "🏆 VITÓRIA NO CATACLISMA! Você superou o Eco da 1ª Era e arrancou o Estilhaço do Portal!"
            }
          },
          log: "Você atravessou o limiar rubro do Portal do Cataclisma!"
        },
        {
          label: "🔭 Apenas coletar leituras da borda do portal (+8 Exp • +1 Cristal • +15% Ressonância)",
          effects: { experiencia: 8, arcanismo: 5 },
          fisMod: { crystals: 1, resDelta: 15 },
          log: "Você registrou a assinatura do Portal Vermelho sem despertar o Guardião."
        }
      ]
    };
  }

  function buildRandomExplorationEvent(state) {
    const fs = ensureFisState(state);
    const pool = PACK?.explorationPool || [];
    if (!pool.length) return null;
    const targetTier = fs.resonance >= 70 ? "high" : fs.resonance >= 35 ? "mid" : "low";
    const candidates = pool.filter((e) => e.tier === targetTier);
    const list = candidates.length ? candidates : pool;
    const picked = list[fs.exploreCount % list.length];
    fs.exploreCount += 1;
    const ev = JSON.parse(JSON.stringify(picked));
    ev.id = `ev_fis_explore_${state.cycle || 12}_${fs.exploreCount}`;
    ev.category = "regional";
    ev.npcName = ev.title;
    ev.renderedText = ev.text;
    ev._isFisExplore = true;
    return ev;
  }

  function applyFisMod(state, mod) {
    if (!state || !mod) return;
    const fs = ensureFisState(state);
    if (mod.crystals) fs.crystals = Math.max(0, Number(fs.crystals || 0) + Number(mod.crystals));
    if (mod.resDelta) fs.resonance = Math.max(0, Math.min(100, Number(fs.resonance || 0) + Number(mod.resDelta)));
    if (mod.orkCleared) {
      fs.orkBasesCleared += 1;
      fs.orkRaidTier = Math.min(3, Number(fs.orkRaidTier || 1) + 1);
    }
    if (mod.cataclysmCleared) fs.cataclysmCleared = true;
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (mod.grantItemKey) grantRewardItem(state, mod.grantItemKey);
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }
  }

  // 2) Wrappers (WorldPulse + Run + PvE)
  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._fisWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._fisWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const prevLen = Array.isArray(state?.chronicle) ? state.chronicle.length : 0;
        const logs = origApply.apply(this, arguments) || [];
        if (!isFIS(state) || !isPostPrologue(state)) return logs;

        if (Array.isArray(state.chronicle) && state.chronicle.length > prevLen) {
          const added = state.chronicle.length - prevLen;
          for (let i = added - 1; i >= 0; i--) {
            const it = state.chronicle[i];
            if (it && Array.isArray(it.chips) && ((it.chips.includes("Mundo Vivo v3.0") || it.chips.includes("Crônica do Mundo")) || it.chips.includes("Crônica do Mundo")) && String(it.text || "").includes("[Fissuras")) {
              state.chronicle.splice(i, 1);
            }
          }
        }

        const fs = ensureFisState(state);
        const z = PACK?.zones?.[fs.zone] || { icon: "🏙️", name: "New Tokyo" };
        const ori = String(state.originId || "humano").toLowerCase();
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};

        let resDelta = 8;
        let note = `${z.icon} [${z.name}] Patrulha na Fissura Principal concluída.`;

        if (f === "trabalho" || f === "trabalhar") {
          const uGain = 16 + (fs.zone === "new_tokyo" ? 10 : 4) + (ori === "humano" ? 6 : 0);
          state.stats.unidades = (state.stats.unidades || 0) + uGain;
          fs.crystals += 1;
          note = `💎 [${z.name}] Extração Nexus rendeu +${uGain} Uni e +1 Cristal Nexus.`;
        } else if (f === "treino_magico") {
          const a = (fs.zone === "vale_prata" || ori === "mago") ? 6 : 4;
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + a);
          resDelta = 16;
          note = `🌀 [${z.name}] Canalizou energia do Vórtice (+${a} Arc • +16% Ressonância).`;
        } else if (f === "treino_fisico") {
          const at = (fs.zone === "serra_granizo" || ori === "monstro") ? 6 : 4;
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + at);
          if (Math.random() < 0.45) fs.crystals += 1;
          note = `🪓 [${z.name}] Caçou patrulhas Ork (+${at} Atl).`;
        } else if (f === "experiencia") {
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 5);
          resDelta = 14;
          if (fs.zone === "cataclisma_sul") fs.crystals += 1;
          note = `🔭 [${z.name}] Sondou anomalias dimensionais (+5 Exp • +14% Ressonância).`;
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 4);
          if (ori === "divindade" && window.MVLife?.PackDivindade?.addFaith) {
            window.MVLife.PackDivindade.addFaith(state, 5);
          }
          note = `🤝 [${z.name}] Fortaleceu rede de transcritos em Player's Town (+4 Ami).`;
        } else if (f === "descansar") {
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 10);
          resDelta = -24;
          note = `🏨 [${z.name}] Descansou em New Tokyo (+10 Saúde extra • -24% Ressonância).`;
        }

        fs.resonance = Math.max(0, Math.min(100, Number(fs.resonance || 0) + resDelta));
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Ano ${state.cycle || 1}`,
          text: note,
          chips: ["As Fissuras", `Ress. ${fs.resonance}%`]
        });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._fisWrapped) {
      Run._fisWrapped = true;

      ["saveRun", "setRunFocus", "createRun"].forEach((fn) => {
        if (typeof Run[fn] === "function") {
          const orig = Run[fn];
          Run[fn] = function (state) {
            const res = orig.apply(this, arguments);
            const target = fn === "createRun" ? res : state;
            if (target && typeof target === "object") {
              window.MVLife._ACTIVE_RUN = target;
              if (isFIS(target)) ensureFisState(target);
              syncFocusDefs(target);
            }
            return res;
          };
        }
      });

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          window.MVLife._ACTIVE_RUN = state;
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && isFIS(target) && picked?.fisMod) {
            applyFisMod(target, picked.fisMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._fisWrapped) {
      PvE._fisWrapped = true;
      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.fisMod && !cb._fisOnWinApplied) {
          cb._fisOnWinApplied = true;
          applyFisMod(state, cb.questOnWin.fisMod);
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

  // 3) HUD Interativa da Fissura Principal (4 Zonas do Mapa + Ressonância + Cristais + 4 Ações)
  function renderFisHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existingHud = document.getElementById("mv-fis-hud");
    if (!run || !isFIS(run) || run.phase !== "cycles") {
      if (existingHud) existingHud.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const fs = ensureFisState(run);
    const zones = PACK?.zones || {};
    const zoneBtns = ["new_tokyo", "vale_prata", "serra_granizo", "cataclisma_sul"].map((id) => {
      const z = zones[id];
      if (!z) return "";
      const act = fs.zone === id;
      return `<button type="button" data-fis-zone="${id}" style="padding:3px 5px;font-size:10px;border-radius:6px;border:1px solid ${act ? "#a855f7" : "rgba(148,163,184,0.3)"};background:${act ? "rgba(88,28,135,0.88)" : "rgba(15,23,42,0.75)"};color:${act ? "#f3e8ff" : "#cbd5e1"};cursor:pointer;">${z.icon} ${z.name}</button>`;
    }).join("");

    const resColor = fs.resonance >= 71 ? "#ef4444" : fs.resonance >= 36 ? "#a855f7" : "#38bdf8";
    const resTag = fs.resonance >= 71 ? "🔴 RUPTURA HIGH-LVL" : fs.resonance >= 36 ? "🟣 CONVERGÊNCIA" : "🔵 ESTÁVEL";
    const canCataclysm = !fs.cataclysmCleared && (fs.resonance >= 50 || fs.crystals >= 2);

    let hud = existingHud;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-fis-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(24,14,48,0.94),rgba(12,20,38,0.95));border:1px solid rgba(168,85,247,0.5);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#e9d5ff;">🌀 Fissura Principal</strong>
        <span style="font-size:10px;color:${resColor};font-weight:700;">${resTag}</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:4px;">
        <span>Ressonância: <b style="color:${resColor};">${fs.resonance}%</b></span>
        <span>💎 Cristais: <b style="color:#38bdf8;">${fs.crystals}</b></span>
      </div>
      <div style="height:5px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;margin-bottom:6px;">
        <div style="width:${fs.resonance}%;height:100%;background:${resColor};transition:width .25s;"></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:6px;">${zoneBtns}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <button type="button" data-fis-act="explore" style="padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(168,85,247,0.55);background:rgba(88,28,135,0.75);color:#f3e8ff;cursor:pointer;">🎲 Explorar Fenda</button>
        <button type="button" data-fis-act="forge" ${fs.crystals < 2 ? "disabled" : ""} style="padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(56,189,248,0.55);background:rgba(12,74,110,0.75);color:#e0f2fe;cursor:pointer;opacity:${fs.crystals < 2 ? "0.5" : "1"};">💎 Forja (2 Cr.)</button>
        <button type="button" data-fis-act="ork" style="padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(245,158,11,0.55);background:rgba(120,53,15,0.75);color:#fef3c7;cursor:pointer;">🪓 Raid Ork (T${fs.orkRaidTier})</button>
        <button type="button" data-fis-act="cataclysm" ${!canCataclysm ? "disabled" : ""} style="padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(239,68,68,0.6);background:rgba(127,29,29,0.78);color:#fee2e2;cursor:pointer;opacity:${!canCataclysm ? "0.5" : "1"};">🌀 Cataclisma</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(168,85,247,0.2);border:1px solid rgba(168,85,247,0.45);color:#f3e8ff;font-size:11px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._FIS_DOM_BOUND) return;
    window.MVLife._FIS_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const zBtn = e.target.closest("[data-fis-zone]");
      if (zBtn) {
        const run = getActiveRun();
        if (!run) return;
        renderFisHud(travelZone(run, zBtn.dataset.fisZone).msg);
        return;
      }
      const actBtn = e.target.closest("[data-fis-act]");
      if (!actBtn || actBtn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = actBtn.dataset.fisAct;
      if (act === "forge") renderFisHud(forgeCrystalAction(run).msg);
      else if (act === "explore") {
        run.pendingEvent = buildRandomExplorationEvent(run);
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        renderFisHud("🎲 Anomalia localizada! Clique em +1 ou aguarde o evento abrir.");
      } else if (act === "ork") {
        run.pendingEvent = buildOrkRaidEvent(run);
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        renderFisHud("🪓 Raid contra Base Ork pronto! Clique em +1 ou aguarde o combate.");
      } else if (act === "cataclysm") {
        run.pendingEvent = buildCataclysmPortalEvent(run);
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        renderFisHud("🌀 Portal do Cataclisma aberto! Clique em +1 ou aguarde o confronto.");
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-fis-hud") && document.querySelector(".focus-btn-v2")) {
          renderFisHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_FISSURAS = data;
    syncFocusDefs(getActiveRun());
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack(LOC_ID, {
        name: data.meta?.name || "As Fissuras",
        events: data.events || []
      });
    }
    renderFisHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/continent-fissuras.json?v=3.11.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyPackData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 470);
  }

  window.MVLife.ContinentFissuras = {
    init,
    applyPackData,
    syncFocusDefs,
    ensureFisState,
    travelZone,
    forgeCrystalAction,
    buildOrkRaidEvent,
    buildCataclysmPortalEvent,
    buildRandomExplorationEvent,
    grantRewardItem
  };
})();
