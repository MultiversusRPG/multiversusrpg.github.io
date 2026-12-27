(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PARTY_AI_RELATIONS_LOADED) return;
  window.MVLife._PARTY_AI_RELATIONS_LOADED = true;

  let DATA = window.MVLife._PARTY_DIALOGUES_DATA || null;

  const PERSONALITY_IDS = [
    "estoico", "ambicioso", "leal", "ironico", "visionario", "orgulhoso",
    "protetor", "sarcastico", "frio", "caotico", "honrado", "calculista", "apaixonado"
  ];
  const LIFESTYLE_IDS = [
    "sobrevivente", "nomade", "aristocrata", "mercenario",
    "estudioso", "cacador", "sonhador", "devoto"
  ];
  const NAMED_PROFILE = {
    "Elena":                        { pers: "protetor",   life: "nomade" },
    "Apolo":                        { pers: "orgulhoso",  life: "aristocrata" },
    "Treze (Crow)":                 { pers: "leal",       life: "sobrevivente" },
    "Imperador Kaiser (O Destino)": { pers: "calculista", life: "aristocrata" },
    "Robzuum":                      { pers: "sarcastico", life: "mercenario" },
    "Comandante de Sparta":         { pers: "honrado",    life: "sobrevivente" },
    "Patonildo Original":           { pers: "visionario", life: "estudioso" }
  };

  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : "");

  function pickFresh(state, key, pool) {
    if (!Array.isArray(pool) || !pool.length) return "";
    if (!state) return pick(pool);
    state._seenDialogues = state._seenDialogues || {};
    const seen = Array.isArray(state._seenDialogues[key]) ? state._seenDialogues[key] : [];
    const fresh = pool.filter((line) => !seen.includes(line));
    const chosen = fresh.length ? pick(fresh) : pick(pool);
    state._seenDialogues[key] = fresh.length ? [...seen, chosen].slice(-24) : [chosen];
    return chosen;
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

  function ensurePartyState(state) {
    if (!state) return null;
    if (!state.partyState) {
      state.partyState = {
        name: pick(DATA?.defaultPartyNames) || "Vanguarda do Nexus",
        memberIds: [],
        cohesion: 50,
        agendasAccepted: 0,
        agendasRefused: 0,
        talksCount: 0,
        lastAgendaCycle: 0
      };
    }
    return state.partyState;
  }

  function normalizeLegacyBondScales(state) {
    if (!state || !Array.isArray(state.worldBonds)) return;
    state.worldBonds.forEach((b) => {
      if (!b || !b.name) return;
      if (!b.id) b.id = `bond_${String(b.name).toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
      if (!b.role) b.role = "Contato da Jornada";
      if (!b._scaled100 && Number(b.affinity || 0) > 0 && Number(b.affinity || 0) <= 10) {
        b.affinity = Math.min(100, Number(b.affinity) * 12);
      }
      b._scaled100 = true;
    });
  }

  function hashStr(str) {
    let h = 0;
    const s = String(str || "npc");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
    return h;
  }

  function resolvePersonality(state, bond) {
    if (!bond) return { id: "leal", name: "Leal", icon: "🔰", likes: "compaixao" };
    if (!bond.personalityId) {
      if (NAMED_PROFILE[bond.name]?.pers) bond.personalityId = NAMED_PROFILE[bond.name].pers;
      else {
        const castMatch = (state?.npcCast || []).find((m) => m && m.name === bond.name && m.personality?.id);
        bond.personalityId = castMatch ? castMatch.personality.id : PERSONALITY_IDS[hashStr(bond.name) % PERSONALITY_IDS.length];
      }
    }
    const official = window.MVLife?.Bonds?.getPersonality?.(bond.personalityId);
    return official || { id: bond.personalityId, name: bond.personalityId, icon: "🎭", likes: "justica" };
  }

  function resolveLifestyle(bond) {
    if (!bond) return { id: "sobrevivente", icon: "🩹", name: "Sobrevivente de Guerra", openers: [], campLines: [] };
    if (!bond.lifestyleId) {
      bond.lifestyleId = NAMED_PROFILE[bond.name]?.life || LIFESTYLE_IDS[hashStr(bond.name + "_life") % LIFESTYLE_IDS.length];
    }
    return DATA?.lifestyles?.[bond.lifestyleId] || { id: bond.lifestyleId, icon: "🧭", name: "Viajante", openers: [], campLines: [] };
  }

  function hasTemperamentMatch(state, pers) {
    const t = state?.temperament || {};
    const top = Object.entries(t).sort((a, b) => Number(b[1] || 0) - Number(a[1] || 0))[0];
    return Boolean(top && Number(top[1] || 0) > 0 && top[0] === pers?.likes);
  }

  // ==================== DIÁLOGO ANTI-REPETIÇÃO (13 PERSONALIDADES × 8 ESTILOS DE VIDA × CONTINENTE) ====================
  function getDialogueLine(state, bond) {
    if (!bond) return "";
    const pers = resolvePersonality(state, bond);
    const life = resolveLifestyle(bond);
    const aff = Number(bond.affinity || 0);
    const tierKey = (bond.isRomance && aff >= 50) ? "romance"
      : aff < 0 ? "inimigo"
      : aff < 30 ? "conhecido"
      : aff < 60 ? "aliado"
      : "confidente";

    const named = DATA?.namedDialogues?.[bond.name]?.[tierKey] || [];
    const pPool = DATA?.personalityDialogues?.[pers.id]?.[tierKey] || [];
    const mergedPool = [...named, ...pPool];
    const mainLine = pickFresh(state, `${bond.id}_${tierKey}`, mergedPool.length ? mergedPool : ["Estamos nessa juntos."]);

    // Segunda camada: Estilo de Vida ou Sabor do Continente ou Reação Contextual (alternando sem repetir!)
    const ctx = DATA?.contextualReactions || {};
    const f = state?.fighter || {};
    const hpPct = Number(f.hp || 100) / Math.max(1, Number(f.hpMax || 100));
    let second = "";

    if (aff >= 20 && hpPct < 0.45 && ctx.lowHp) {
      second = ctx.lowHp;
    } else if (aff >= 0 && state?._flags?.rel_tem_rival && ctx.betrayer && Math.random() < 0.35) {
      second = ctx.betrayer;
    } else if (Math.random() < 0.55 && life.openers?.length) {
      second = pickFresh(state, `life_${life.id}`, life.openers);
    } else {
      const locPool = DATA?.continentFlavor?.[String(state?.locationId || "").toLowerCase()] || [];
      if (locPool.length) second = pickFresh(state, `loc_${state.locationId}`, locPool);
      else if (aff >= 30 && hasTemperamentMatch(state, pers)) {
        second = `(Sintonia ${pers.icon} ${pers.name}: seus valores combinam! +Bônus de Afinidade)`;
      }
    }

    return second ? `"${mainLine}"\n${life.icon} ${second}` : `"${mainLine}"`;
  }

  function talkToBond(state, bondId) {
    if (!state) return { ok: false, msg: "Run inválida." };
    normalizeLegacyBondScales(state);
    const b = (state.worldBonds || []).find((x) => x && x.id === bondId);
    if (!b) return { ok: false, msg: "Contato não encontrado." };
    const ps = ensurePartyState(state);
    ps.talksCount = Number(ps.talksCount || 0) + 1;
    if (ps.talksCount >= 5) applyFlags(state, ["party_conversas_5"]);

    const cyc = Number(state.cycle || 1);
    const pers = resolvePersonality(state, b);
    if (Number(b.lastTalkCycle || 0) !== cyc) {
      b.lastTalkCycle = cyc;
      b.affinity = Math.min(100, Number(b.affinity || 0) + (hasTemperamentMatch(state, pers) ? 8 : 5));
    }
    const line = getDialogueLine(state, b);
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${cyc}`, text: `💬 [${b.name}] ${line.replace(/\n/g, " ")}`, chips: ["Diálogo", b.name] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    try { window.MVLife?.AchievementsV2?.evaluateAchievements?.(state); } catch (_) {}
    return { ok: true, line, msg: `${b.icon || "💬"} ${b.name}: ${line}` };
  }

  function getPartyMembers(state) {
    if (!state) return [];
    normalizeLegacyBondScales(state);
    const ps = ensurePartyState(state);
    const bonds = Array.isArray(state.worldBonds) ? state.worldBonds : [];
    ps.memberIds = (ps.memberIds || []).filter((id) => bonds.some((b) => b && b.id === id && Number(b.affinity || 0) > -25));
    return ps.memberIds.map((id) => bonds.find((b) => b.id === id)).filter(Boolean);
  }

  function recruitToParty(state, bondId) {
    if (!state) return { ok: false, msg: "Run inválida." };
    normalizeLegacyBondScales(state);
    const ps = ensurePartyState(state);
    const b = (state.worldBonds || []).find((x) => x && x.id === bondId);
    if (!b) return { ok: false, msg: "Contato não encontrado." };
    if (ps.memberIds.includes(bondId)) return { ok: false, msg: `${b.name} já faz parte do grupo ${ps.name}.` };
    if (Number(b.affinity || 0) < 30) return { ok: false, msg: `Precisa de 30+ Afinidade (Aliado) para recrutar ${b.name} (atual: ${b.affinity}).` };
    if (ps.memberIds.length >= 3) return { ok: false, msg: `Seu grupo (${ps.name}) já está cheio (máx. 3 aliados).` };

    ps.memberIds.push(bondId);
    ps.cohesion = Math.min(100, Number(ps.cohesion || 50) + 8);
    applyFlags(state, ["party_fundado"]);
    if (ps.memberIds.length >= 3) applyFlags(state, ["party_completo_3"]);
    if (ps.cohesion >= 90) applyFlags(state, ["party_coesao_max"]);

    const line = getDialogueLine(state, b);
    const msg = `🛡️ ${b.name} entrou para o grupo "${ps.name}"! (${ps.memberIds.length}/3 • Coesão ${ps.cohesion}%)\n${line}`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🛡️ [Grupo ${ps.name}] ${b.name} juntou-se ao esquadrão!`, chips: ["Grupo", b.name] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    try { window.MVLife?.AchievementsV2?.evaluateAchievements?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function removeFromParty(state, bondId, forced = false) {
    if (!state) return { ok: false, msg: "Run inválida." };
    const ps = ensurePartyState(state);
    const b = (state.worldBonds || []).find((x) => x && x.id === bondId);
    ps.memberIds = (ps.memberIds || []).filter((id) => id !== bondId);
    if (forced) {
      applyFlags(state, ["party_membro_saiu"]);
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `💔 [Ruptura] ${b?.name || "Um aliado"} abandonou o grupo "${ps.name}"!`, chips: ["Grupo", "Abandono"] });
    }
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    try { window.MVLife?.AchievementsV2?.evaluateAchievements?.(state); } catch (_) {}
    return { ok: true, msg: forced ? `💔 ${b?.name || "Aliado"} abandonou o grupo!` : `${b?.name || "Aliado"} saiu do grupo.` };
  }

  function renameParty(state, newName) {
    const clean = String(newName || "").trim().slice(0, 32);
    if (!state || !clean) return { ok: false, msg: "Nome inválido." };
    ensurePartyState(state).name = clean;
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg: `🛡️ Grupo renomeado para "${clean}"!` };
  }

  function getPartyCombatBonus(state) {
    const members = getPartyMembers(state);
    const ps = ensurePartyState(state);
    const cohMult = 0.8 + (Number(ps?.cohesion || 50) / 100) * 0.4;
    return {
      count: members.length,
      pgPct: Number((members.length * 0.06 * cohMult).toFixed(3)),
      defFlat: Math.round(members.length * 2 * cohMult),
      synergyActive: members.length >= 2,
      fullSquadCombo: members.length >= 3
    };
  }

  function buildPartyAgendaEvent(state) {
    const members = getPartyMembers(state);
    const list = DATA?.partyAgendas || [];
    if (!members.length || !list.length) return null;
    const npc = pick(members);
    const tpl = pick(list);
    const fill = (s) => String(s || "").replace(/\{NPC\}/g, npc.name);
    const life = resolveLifestyle(npc);
    const camp = life.campLines?.length ? `\n\n${life.icon} ${fill(pickFresh(state, `camp_${life.id}`, life.campLines))}` : "";

    return {
      id: `ev_party_${tpl.id}_${state.cycle || 12}`,
      category: "regional",
      _isPartyAgenda: true,
      npcName: fill(tpl.title),
      renderedText: `${fill(tpl.text)}${camp}\n\n💬 ${npc.name}: ${getDialogueLine(state, npc)}`,
      choices: [
        {
          label: fill(tpl.acceptLabel),
          effects: tpl.acceptEffects || {},
          partyMod: { bondId: npc.id, accepted: true, affDelta: tpl.acceptAff || 16, cohDelta: tpl.acceptCohesion || 14 },
          log: fill(tpl.acceptLog)
        },
        {
          label: fill(tpl.refuseLabel),
          effects: { vontade: 2 },
          partyMod: { bondId: npc.id, accepted: false, affDelta: tpl.refuseAff || -14, cohDelta: tpl.refuseCohesion || -14 },
          log: fill(tpl.refuseLog)
        }
      ]
    };
  }

  function applyPartyMod(state, mod) {
    if (!state || !mod) return;
    const ps = ensurePartyState(state);
    const b = (state.worldBonds || []).find((x) => x && x.id === mod.bondId);
    if (b && mod.affDelta) b.affinity = Math.max(-100, Math.min(100, Number(b.affinity || 0) + Number(mod.affDelta)));
    if (mod.cohDelta) ps.cohesion = Math.max(0, Math.min(100, Number(ps.cohesion || 50) + Number(mod.cohDelta)));

    if (mod.accepted) {
      ps.agendasAccepted = Number(ps.agendasAccepted || 0) + 1;
      if (ps.agendasAccepted >= 3) applyFlags(state, ["party_agendas_3"]);
    } else {
      ps.agendasRefused = Number(ps.agendasRefused || 0) + 1;
      if (b && (Number(b.affinity || 0) < 15 || Number(ps.cohesion || 0) < 15)) {
        removeFromParty(state, b.id, true);
      }
    }
    if (ps.cohesion >= 90) applyFlags(state, ["party_coesao_max"]);
    try { window.MVLife?.AchievementsV2?.evaluateAchievements?.(state); } catch (_) {}
  }

  function installWrappers() {
    const achData = window.MVLife?._ACHIEVEMENTS_V2_DATA;
    if (achData && Array.isArray(achData.achievements) && Array.isArray(DATA?.partyAchievements)) {
      const ids = new Set(achData.achievements.map((a) => a.id));
      DATA.partyAchievements.forEach((a) => { if (!ids.has(a.id)) achData.achievements.push(a); });
    }
    const Meta = window.MVLife?.Meta;
    if (Meta && Array.isArray(Meta.ACHIEVEMENTS) && Array.isArray(DATA?.partyAchievements)) {
      const ids = new Set(Meta.ACHIEVEMENTS.map((a) => a.id));
      DATA.partyAchievements.forEach((a) => { if (!ids.has(a.id)) Meta.ACHIEVEMENTS.push(a); });
    }

    const RE = window.MVLife?.RelationsEngine;
    if (RE && !RE._partyScaleWrapped && typeof RE.syncAllRelations === "function") {
      RE._partyScaleWrapped = true;
      const origSync = RE.syncAllRelations;
      RE.syncAllRelations = function (state) {
        normalizeLegacyBondScales(state);
        return origSync.apply(this, arguments);
      };
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._partyTeamWrapped) {
      PvE._partyTeamWrapped = true;
      if (typeof PvE.startQuestCombat === "function") {
        const origStart = PvE.startQuestCombat;
        PvE.startQuestCombat = function (state, cfg) {
          const res = origStart.apply(this, arguments);
          const cb = state?.activePve;
          if (cb && state) {
            const members = getPartyMembers(state);
            if (members.length) {
              const ps = ensurePartyState(state);
              const bonus = getPartyCombatBonus(state);
              const basePg = Number(state.fighter?.pg || 65);
              const baseHp = Number(state.fighter?.hpMax || 200);
              cb.allies = Array.isArray(cb.allies) ? cb.allies : [];
              members.forEach((m) => {
                if (cb.allies.some((a) => a.id === `party_${m.id}`)) return;
                const scale = 0.30 + Math.max(0, Number(m.affinity || 30)) / 400;
                cb.allies.push({
                  id: `party_${m.id}`,
                  name: `${m.icon || "🛡️"} ${m.name} (Grupo)`,
                  hp: Math.round(baseHp * scale),
                  hpMax: Math.round(baseHp * scale),
                  pg: Math.round(basePg * scale * (bonus.synergyActive ? 1.06 : 1)),
                  def: Math.round(8 + bonus.defFlat),
                  alive: true
                });
              });
              // Fúria de Cerco: inimigos escalam +25% HP por aliado do Grupo em campo para manter tensão tática
              if (!cb._partySiegeScaled && Array.isArray(cb.enemies)) {
                cb._partySiegeScaled = true;
                const hpMult = 1 + members.length * 0.25;
                cb.enemies.forEach((en) => {
                  if (!en || !en.alive) return;
                  en.hpMax = Math.round(Number(en.hpMax || en.hp || 180) * hpMult);
                  en.hp = en.hpMax;
                });
              }
              const bark = pick(DATA?.partyCombatBarks || []).replace(/\{NPC\}/g, members[0].name);
              cb.logs = cb.logs || [];
              cb.logs.unshift(`🛡️ [GRUPO: ${ps.name}] ${members.map((m) => m.name).join(", ")} entraram na luta ao seu lado (+${Math.round(bonus.pgPct * 100)}% aura)! ${bark}`);
            }
          }
          return res;
        };
      }

      if (typeof PvE.stepPveTurn === "function") {
        const origTurn = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state) {
          const res = origTurn.apply(this, arguments);
          const cb = state?.activePve;
          if (cb && !cb.finished && !cb._fullSquadComboUsed && getPartyMembers(state).length >= 3) {
            const target = (cb.enemies || []).find((e) => e && e.alive && Number(e.hp || 0) > 0);
            if (target && Number(cb.round || 1) >= 2) {
              cb._fullSquadComboUsed = true;
              const dmg = Math.max(22, Math.round(Number(state.fighter?.pg || 65) * 0.45));
              target.hp = Math.max(1, Number(target.hp || 0) - dmg);
              if (state.fighter) state.fighter.nexus = Math.min(Number(state.fighter.nexusMax || 90), Number(state.fighter.nexus || 0) + 10);
              cb.logs = cb.logs || [];
              cb.logs.unshift(`⚡ [COMBO DE ESQUADRÃO • 3 MEMBROS] Formação sincronizada causou ${dmg} de dano em ${target.name} (+12 NX)!`);
            }
          }
          if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && !cb._partyCohesionBumped && getPartyMembers(state).length) {
            cb._partyCohesionBumped = true;
            const ps = ensurePartyState(state);
            ps.cohesion = Math.min(100, Number(ps.cohesion || 50) + 5);
            if (ps.cohesion >= 90) applyFlags(state, ["party_coesao_max"]);
          }
          return res;
        };
      }
    }

    const AI = window.MVLife?.AI;
    if (AI && !AI._tacticalV2Wrapped && typeof AI.decideAiCombatTurn === "function") {
      AI._tacticalV2Wrapped = true;
      const origDecide = AI.decideAiCombatTurn;
      AI.decideAiCombatTurn = function (ai, opp) {
        const res = origDecide.apply(this, arguments);
        if (!ai || !opp || !res) return res;
        const hpPct = (ai.hp || 0) / Math.max(1, ai.hpMax || 100);
        const oppHpPct = (opp.hp || 0) / Math.max(1, opp.hpMax || 100);
        const nxPct = (ai.nexus || 0) / Math.max(1, ai.nexusMax || 100);
        if (nxPct < 0.15 && oppHpPct > 0.3 && res.stance === "ataque" && !res.useActive && Math.random() < 0.55) {
          res.stance = "defesa";
          res._aiTacticalReason = "recover_nexus";
        }
        if (oppHpPct < 0.3 && hpPct > 0.4 && res.stance === "defesa") {
          res.stance = "ataque";
          res._aiTacticalReason = "execute_pressure";
        }
        return res;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._partyAgendaWrapped) {
      Run._partyAgendaWrapped = true;
      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          const res = origStep.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && !target.pendingEvent && !target.ascState?.active && target.phase === "cycles") {
            const members = getPartyMembers(target);
            const ps = ensurePartyState(target);
            const cyc = Number(target.cycle || 1);
            if (members.length && cyc - Number(ps.lastAgendaCycle || 0) >= 3 && Math.random() < 0.45) {
              ps.lastAgendaCycle = cyc;
              target.pendingEvent = buildPartyAgendaEvent(target);
              if (typeof Run.saveRun === "function") Run.saveRun(target);
            }
          }
          return res;
        };
      }
      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && picked?.partyMod) {
            applyPartyMod(target, picked.partyMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const RM = window.MVLife?.ReactiveMiddleware;
    if (RM && !RM._partyWhisperWrapped && typeof RM.buildCastWhisper === "function") {
      RM._partyWhisperWrapped = true;
      const origWhisper = RM.buildCastWhisper;
      RM.buildCastWhisper = function (state, meta) {
        const members = getPartyMembers(state);
        if (members.length && Math.random() < 0.6) {
          const m = pick(members);
          const line = getDialogueLine(state, m).split("\n")[0];
          return `🛡️ ${m.name} (seu grupo): ${line}`;
        }
        return origWhisper.apply(this, arguments);
      };
    }
  }

  function enhanceRelationsModal() {
    if (typeof document === "undefined") return;
    const modal = document.getElementById("mv-rel-modal");
    const run = getActiveRun();
    if (!modal || !run || modal.dataset.partyEnhanced === "1") return;
    modal.dataset.partyEnhanced = "1";

    const inner = modal.firstElementChild;
    if (!inner) return;
    const ps = ensurePartyState(run);
    const members = getPartyMembers(run);
    const bonus = getPartyCombatBonus(run);

    const partyBox = document.createElement("div");
    partyBox.id = "mv-party-panel";
    partyBox.style.cssText = "margin-bottom:12px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(15,23,42,0.95),rgba(30,27,75,0.92));border:1px solid rgba(56,189,248,0.55);";
    partyBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="color:#bae6fd;">🛡️ Grupo: ${ps.name} (${members.length}/3)</strong>
        <span style="font-size:11px;color:#fbbf24;font-weight:700;">Coesão: ${ps.cohesion}% • Aura +${Math.round(bonus.pgPct * 100)}% PG</span>
      </div>
      <div style="font-size:11px;color:#cbd5e1;margin-bottom:6px;">
        ${members.length ? members.map((m) => `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 7px;margin:2px;border-radius:999px;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.4);">${m.icon || "👤"} ${m.name} <button type="button" data-party-kick="${m.id}" style="background:none;border:none;color:#f87171;cursor:pointer;font-size:10px;">✕</button></span>`).join("") : "Nenhum aliado no grupo ainda. Recrute Aliados (30+ Afinidade) abaixo!"}
      </div>
      <div style="display:flex;gap:6px;">
        <input id="mv-party-rename-inp" value="${ps.name}" maxlength="32" style="flex:1;padding:4px 7px;font-size:11px;border-radius:6px;background:#0f172a;color:#f8fafc;border:1px solid #334155;" />
        <button type="button" data-party-rename="1" style="padding:4px 9px;font-size:11px;border-radius:6px;background:#0c4a6e;color:#e0f2fe;border:1px solid #38bdf8;cursor:pointer;">Renomear</button>
      </div>
    `;
    inner.insertBefore(partyBox, inner.children[2] || null);

    modal.querySelectorAll("[data-rel-act='gift']").forEach((giftBtn) => {
      const id = giftBtn.dataset.relId;
      const row = giftBtn.parentElement;
      if (!row || !id) return;
      const b = (run.worldBonds || []).find((x) => x && x.id === id);
      if (b) {
        const pers = resolvePersonality(run, b);
        const life = resolveLifestyle(b);
        const card = row.parentElement;
        if (card && !card.querySelector(".mv-pers-badge")) {
          const badge = document.createElement("span");
          badge.className = "mv-pers-badge";
          badge.textContent = `${pers.icon} ${pers.name} • ${life.icon} ${life.name}`;
          badge.style.cssText = "display:inline-block;margin-left:6px;padding:1px 6px;font-size:10px;border-radius:999px;background:rgba(168,85,247,0.18);border:1px solid rgba(168,85,247,0.4);color:#e9d5ff;";
          const titleEl = card.querySelector("strong");
          if (titleEl) titleEl.after(badge);
        }
      }
      const talkBtn = document.createElement("button");
      talkBtn.type = "button";
      talkBtn.dataset.partyTalk = id;
      talkBtn.textContent = "💬 Conversar";
      talkBtn.style.cssText = "padding:4px 8px;font-size:10.5px;border-radius:6px;background:#1e3a8a;color:#dbeafe;border:1px solid #60a5fa;cursor:pointer;";
      row.insertBefore(talkBtn, giftBtn);

      if (b && Number(b.affinity || 0) >= 30 && !ps.memberIds.includes(id) && ps.memberIds.length < 3) {
        const recBtn = document.createElement("button");
        recBtn.type = "button";
        recBtn.dataset.partyRecruit = id;
        recBtn.textContent = "🛡️ Recrutar pro Grupo";
        recBtn.style.cssText = "padding:4px 8px;font-size:10.5px;border-radius:6px;background:#065f46;color:#d1fae5;border:1px solid #34d399;cursor:pointer;";
        row.appendChild(recBtn);
      }
    });
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._PARTY_DOM_BOUND) return;
    window.MVLife._PARTY_DOM_BOUND = true;
    document.addEventListener("click", (e) => {
      const run = getActiveRun();
      if (!run) return;
      const talk = e.target.closest("[data-party-talk]");
      if (talk) { window.MVLife?.RelationsEngine?.openRelationsModal?.(talkToBond(run, talk.dataset.partyTalk).msg); return; }
      const rec = e.target.closest("[data-party-recruit]");
      if (rec) { window.MVLife?.RelationsEngine?.openRelationsModal?.(recruitToParty(run, rec.dataset.partyRecruit).msg); return; }
      const kick = e.target.closest("[data-party-kick]");
      if (kick) { window.MVLife?.RelationsEngine?.openRelationsModal?.(removeFromParty(run, kick.dataset.partyKick, false).msg); return; }
      if (e.target.closest("[data-party-rename]")) {
        const val = document.getElementById("mv-party-rename-inp")?.value;
        window.MVLife?.RelationsEngine?.openRelationsModal?.(renameParty(run, val).msg);
      }
    });
    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => enhanceRelationsModal());
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._PARTY_DIALOGUES_DATA = data;
    installWrappers();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (DATA) applyData(DATA);
    else if (typeof fetch === "function") {
      fetch("./data/party-dialogues.json?v=3.22.1").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) applyData(d); }).catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") { document.addEventListener("DOMContentLoaded", init); setTimeout(init, 650); }

  window.MVLife.PartySystem = {
    init, applyData, ensurePartyState, normalizeLegacyBondScales,
    resolvePersonality, resolveLifestyle, hasTemperamentMatch,
    getDialogueLine, talkToBond, getPartyMembers, recruitToParty,
    removeFromParty, renameParty, getPartyCombatBonus, buildPartyAgendaEvent
  };
})();
