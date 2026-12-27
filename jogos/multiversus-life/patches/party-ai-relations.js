(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PARTY_AI_RELATIONS_LOADED) return;
  window.MVLife._PARTY_AI_RELATIONS_LOADED = true;

  let DATA = window.MVLife._PARTY_DIALOGUES_DATA || null;

  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : "");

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
        memberIds: [],       // até 3 IDs de state.worldBonds
        cohesion: 50,        // 0..100%
        agendasAccepted: 0,
        agendasRefused: 0,
        talksCount: 0,
        lastAgendaCycle: 0
      };
    }
    return state.partyState;
  }

  // ==================== 1) FIX DE ESCALA DE AFINIDADE (run.js 0..10 -> -100..100) ====================
  function normalizeLegacyBondScales(state) {
    if (!state || !Array.isArray(state.worldBonds)) return;
    state.worldBonds.forEach((b) => {
      if (!b || !b.name) return;
      if (!b.id) b.id = `bond_${String(b.name).toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
      if (!b.role) b.role = "Contato da Jornada";
      // Vínculos antigos do engine/run.js vinham em 1..10 sem _scaled100
      if (!b._scaled100 && Number(b.affinity || 0) > 0 && Number(b.affinity || 0) <= 10) {
        b.affinity = Math.min(100, Number(b.affinity) * 12);
        b._scaled100 = true;
      } else {
        b._scaled100 = true;
      }
    });
  }

  // ==================== 2) PACK LITERÁRIO DE FALAS + REATIVIDADE CONTEXTUAL ====================
  const PERSONALITY_IDS = [
    "estoico", "ambicioso", "leal", "ironico", "visionario", "orgulhoso",
    "protetor", "sarcastico", "frio", "caotico", "honrado", "calculista", "apaixonado"
  ];
  const NAMED_PERSONALITY = {
    "Elena": "protetor",
    "Apolo": "orgulhoso",
    "Treze (Crow)": "leal",
    "Imperador Kaiser (O Destino)": "calculista",
    "Robzuum": "sarcastico",
    "Comandante de Sparta": "honrado",
    "Patonildo Original": "visionario"
  };

  function resolvePersonality(state, bond) {
    if (!bond) return { id: "leal", name: "Leal", icon: "🔰", likes: "compaixao" };
    if (!bond.personalityId) {
      if (NAMED_PERSONALITY[bond.name]) {
        bond.personalityId = NAMED_PERSONALITY[bond.name];
      } else {
        const castMatch = (state?.npcCast || []).find((m) => m && m.name === bond.name && m.personality?.id);
        if (castMatch) bond.personalityId = castMatch.personality.id;
        else {
          let hash = 0;
          const nm = String(bond.name || "npc");
          for (let i = 0; i < nm.length; i++) hash = (hash * 31 + nm.charCodeAt(i)) % 997;
          bond.personalityId = PERSONALITY_IDS[hash % PERSONALITY_IDS.length];
        }
      }
    }
    const official = window.MVLife?.Bonds?.getPersonality?.(bond.personalityId);
    if (official) return official;
    return { id: bond.personalityId, name: bond.personalityId, icon: "🎭", likes: "justica" };
  }

  function hasTemperamentMatch(state, pers) {
    const t = state?.temperament || {};
    const top = Object.entries(t).sort((a, b) => Number(b[1] || 0) - Number(a[1] || 0))[0];
    return Boolean(top && Number(top[1] || 0) > 0 && top[0] === pers?.likes);
  }

  function getDialogueLine(state, bond) {
    if (!bond) return "";
    const pers = resolvePersonality(state, bond);
    const aff = Number(bond.affinity || 0);
    const tierKey = (bond.isRomance && aff >= 50) ? "romance"
      : aff < 0 ? "inimigo"
      : aff < 30 ? "conhecido"
      : aff < 60 ? "aliado"
      : "confidente";

    const named = DATA?.namedDialogues?.[bond.name];
    const pPool = DATA?.personalityDialogues?.[pers.id]?.[tierKey];
    const pool = named?.[tierKey] || pPool || ["Estamos nessa juntos."];
    const mainLine = pick(pool);

    const ctx = DATA?.contextualReactions || {};
    const f = state?.fighter || {};
    const hpPct = Number(f.hp || 100) / Math.max(1, Number(f.hpMax || 100));
    let extra = "";
    if (aff >= 20 && hpPct < 0.45 && ctx.lowHp) extra = ctx.lowHp;
    else if (aff >= 0 && state?._flags?.rel_tem_rival && ctx.betrayer && Math.random() < 0.5) extra = ctx.betrayer;
    else if (aff >= 25 && Number(state?.stats?.unidades || 0) >= 320 && ctx.rich && Math.random() < 0.45) extra = ctx.rich;
    else if (aff >= 30 && hasTemperamentMatch(state, pers)) extra = `(Sintonia ${pers.icon} ${pers.name}: seus valores batem com os dele(a)! +Bônus de Afinidade)`;

    return extra ? `"${mainLine}"\n💬 ${extra}` : `"${mainLine}"`;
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
    if (Number(b.lastTalkCycle || 0) !== cyc) {
      b.lastTalkCycle = cyc;
      const pers = resolvePersonality(state, b);
      const bonus = hasTemperamentMatch(state, pers) ? 8 : 5;
      b.affinity = Math.min(100, Number(b.affinity || 0) + bonus);
    }
    const line = getDialogueLine(state, b);
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${cyc}`, text: `💬 [${b.name}] ${line.replace(/\n/g, " ")}`, chips: ["Diálogo", b.name] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    try { window.MVLife?.AchievementsV2?.evaluateAchievements?.(state); } catch (_) {}
    return { ok: true, line, msg: `${b.icon || "💬"} ${b.name}: ${line}` };
  }

  // ==================== 3) GESTÃO DE GRUPO (PARTY: ATÉ 3 MEMBROS + COESÃO) ====================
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
    const msg = `🛡️ ${b.name} entrou para o grupo "${ps.name}"! (${ps.memberIds.length}/3 membros • Coesão ${ps.cohesion}%)\n${line}`;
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
      state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `💔 [Ruptura] ${b?.name || "Um aliado"} cansou de ser ignorado e abandonou o grupo "${ps.name}"!`, chips: ["Grupo", "Abandono"] });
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
    const cohMult = 0.8 + (Number(ps?.cohesion || 50) / 100) * 0.4; // 0.8x .. 1.2x
    return {
      count: members.length,
      pgPct: Number((members.length * 0.06 * cohMult).toFixed(3)),
      defFlat: Math.round(members.length * 2 * cohMult),
      synergyActive: members.length >= 2,
      fullSquadCombo: members.length >= 3
    };
  }

  // ==================== 4) EVENTOS DE AGENDA PRÓPRIA DOS NPCs DO GRUPO ("ROUBAM TEMPO") ====================
  function buildPartyAgendaEvent(state) {
    const members = getPartyMembers(state);
    const list = DATA?.partyAgendas || [];
    if (!members.length || !list.length) return null;
    const npc = pick(members);
    const tpl = pick(list);
    const fill = (s) => String(s || "").replace(/\{NPC\}/g, npc.name);

    return {
      id: `ev_party_${tpl.id}_${state.cycle || 12}`,
      category: "regional",
      _isPartyAgenda: true,
      npcName: fill(tpl.title),
      renderedText: `${fill(tpl.text)}\n\n💬 ${npc.name}: ${getDialogueLine(state, npc)}`,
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
      // Se a afinidade cair abaixo de 15 ou a coesão abaixo de 15, o NPC abandona o grupo!
      if (b && (Number(b.affinity || 0) < 15 || Number(ps.cohesion || 0) < 15)) {
        removeFromParty(state, b.id, true);
      }
    }
    if (ps.cohesion >= 90) applyFlags(state, ["party_coesao_max"]);
    try { window.MVLife?.AchievementsV2?.evaluateAchievements?.(state); } catch (_) {}
  }

  // ==================== 5) WRAPPERS: PvE EM EQUIPE (cb.allies) + IA TÁTICA v2 + REATIVIDADE ====================
  function installWrappers() {
    // 5a) Injeta as 6 conquistas de Grupo no AchievementsV2
    const syncAch = () => {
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
    };
    syncAch();

    // 5b) Corrige escala sempre que RelationsEngine.syncAllRelations rodar
    const RE = window.MVLife?.RelationsEngine;
    if (RE && !RE._partyScaleWrapped && typeof RE.syncAllRelations === "function") {
      RE._partyScaleWrapped = true;
      const origSync = RE.syncAllRelations;
      RE.syncAllRelations = function (state) {
        normalizeLegacyBondScales(state);
        return origSync.apply(this, arguments);
      };
    }

    // 5c) Injeta membros do Grupo diretamente em cb.allies no PvE (combate em equipe nativo!)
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
                const scale = 0.55 + Math.max(0, Number(m.affinity || 30)) / 220;
                cb.allies.push({
                  id: `party_${m.id}`,
                  name: `${m.icon || "🛡️"} ${m.name} (Grupo)`,
                  hp: Math.round(baseHp * scale),
                  hpMax: Math.round(baseHp * scale),
                  pg: Math.round(basePg * scale * (bonus.synergyActive ? 1.1 : 1)),
                  def: Math.round(8 + bonus.defFlat),
                  alive: true
                });
              });
              const bark = pick(DATA?.partyCombatBarks || []).replace(/\{NPC\}/g, members[0].name);
              cb.logs = cb.logs || [];
              cb.logs.unshift(`🛡️ [GRUPO: ${ps.name}] ${members.map((m) => m.name).join(", ")} entraram na luta ao seu lado (+${Math.round(bonus.pgPct * 100)}% aura • Coesão ${ps.cohesion}%)! ${bark}`);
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
          // Combo Completo do Esquadrão (3 membros): 1x por combate dispara golpe combinado + +12 NX
          if (cb && !cb.finished && !cb._fullSquadComboUsed && getPartyMembers(state).length >= 3) {
            const target = (cb.enemies || []).find((e) => e && e.alive && Number(e.hp || 0) > 0);
            if (target && Number(cb.round || 1) >= 2) {
              cb._fullSquadComboUsed = true;
              const dmg = Math.max(28, Math.round(Number(state.fighter?.pg || 65) * 0.72));
              target.hp = Math.max(1, Number(target.hp || 0) - dmg);
              if (state.fighter) state.fighter.nexus = Math.min(Number(state.fighter.nexusMax || 90), Number(state.fighter.nexus || 0) + 12);
              cb.logs = cb.logs || [];
              cb.logs.unshift(`⚡ [COMBO DE ESQUADRÃO • 3 MEMBROS] Seu grupo executou formação sincronizada causando ${dmg} de dano em ${target.name} e restaurando +12 NX!`);
            }
          }
          if (cb && cb.finished && cb.outcome === "victory" && !cb._partyCohesionBumped && getPartyMembers(state).length) {
            cb._partyCohesionBumped = true;
            const ps = ensurePartyState(state);
            ps.cohesion = Math.min(100, Number(ps.cohesion || 50) + 5);
            if (ps.cohesion >= 90) applyFlags(state, ["party_coesao_max"]);
          }
          return res;
        };
      }
    }

    // 5d) Upgrade Real na IA de Combate (MVLife.AI.decideAiCombatTurn)
    const AI = window.MVLife?.AI;
    if (AI && !AI._tacticalV2Wrapped && typeof AI.decideAiCombatTurn === "function") {
      AI._tacticalV2Wrapped = true;
      const origDecide = AI.decideAiCombatTurn;
      AI.decideAiCombatTurn = function (ai, opp, preferredSkillId = "") {
        const res = origDecide.apply(this, arguments);
        if (!ai || !opp || !res) return res;
        const hpPct = (ai.hp || 0) / Math.max(1, ai.hpMax || 100);
        const oppHpPct = (opp.hp || 0) / Math.max(1, opp.hpMax || 100);
        const nxPct = (ai.nexus || 0) / Math.max(1, ai.nexusMax || 100);
        // Se a IA está sem Nexus (<15%) e não vai finalizar o oponente, prioriza defesa para recuperar ritmo
        if (nxPct < 0.15 && oppHpPct > 0.3 && res.stance === "ataque" && !res.useActive && Math.random() < 0.55) {
          res.stance = "defesa";
          res._aiTacticalReason = "recover_nexus";
        }
        // Se o oponente está em HP crítico (<30%) e a IA tem vida confortável (>40%), pressiona com ataque
        if (oppHpPct < 0.3 && hpPct > 0.4 && res.stance === "defesa") {
          res.stance = "ataque";
          res._aiTacticalReason = "execute_pressure";
        }
        return res;
      };
    }

    // 5e) Run.stepCycle (dispara Agenda Própria do Grupo periodicamente, fora da Ascensão) + resolveCycleEvent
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
            // A cada ~3 ciclos com grupo ativo, um membro pode interromper seu ciclo com Agenda Própria!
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

    // 5f) Reatividade Literária no ReactiveMiddleware (membro do grupo sussurra sobre o evento atual)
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

  // ==================== 6) INJETA SEÇÃO "🛡️ MEU GRUPO" E BOTÃO "💬 CONVERSAR" NO MODAL DE VÍNCULOS ====================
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

    // Caixa do Grupo no topo do modal de Vínculos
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

    // Adiciona botões "💬 Conversar" e "🛡️ Recrutar" em cada card de vínculo
    modal.querySelectorAll("[data-rel-act='gift']").forEach((giftBtn) => {
      const id = giftBtn.dataset.relId;
      const row = giftBtn.parentElement;
      if (!row || !id) return;
      const b = (run.worldBonds || []).find((x) => x.id === id);
      if (b) {
        const pers = resolvePersonality(run, b);
        const card = row.parentElement;
        if (card && !card.querySelector(".mv-pers-badge")) {
          const badge = document.createElement("span");
          badge.className = "mv-pers-badge";
          badge.textContent = ` ${pers.icon} ${pers.name}`;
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
      if (talk) {
        const r = talkToBond(run, talk.dataset.partyTalk);
        window.MVLife?.RelationsEngine?.openRelationsModal?.(r.msg);
        return;
      }
      const rec = e.target.closest("[data-party-recruit]");
      if (rec) {
        const r = recruitToParty(run, rec.dataset.partyRecruit);
        window.MVLife?.RelationsEngine?.openRelationsModal?.(r.msg);
        return;
      }
      const kick = e.target.closest("[data-party-kick]");
      if (kick) {
        const r = removeFromParty(run, kick.dataset.partyKick, false);
        window.MVLife?.RelationsEngine?.openRelationsModal?.(r.msg);
        return;
      }
      if (e.target.closest("[data-party-rename]")) {
        const val = document.getElementById("mv-party-rename-inp")?.value;
        const r = renameParty(run, val);
        window.MVLife?.RelationsEngine?.openRelationsModal?.(r.msg);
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
      fetch("./data/party-dialogues.json?v=3.21.0").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) applyData(d); }).catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") { document.addEventListener("DOMContentLoaded", init); setTimeout(init, 650); }

  window.MVLife.PartySystem = {
    init, applyData, ensurePartyState, normalizeLegacyBondScales,
    resolvePersonality, hasTemperamentMatch, getDialogueLine, talkToBond, getPartyMembers, recruitToParty,
    removeFromParty, renameParty, getPartyCombatBonus, buildPartyAgendaEvent
  };
})();
