(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_MONSTROS_LOADED) return;
  window.MVLife._PACK_MONSTROS_LOADED = true;

  let PACK = window.MVLife._PACK_MONSTROS || null;

  const isMonster = (st) => String(st?.originId || "").toLowerCase() === "monstro";

  function resolveLocName(state) {
    const locId = state?.locationId || state?.prologue?.profile?.spawnId || "";
    const locObj = (window.MVLife?._RULES?.locations || []).find((l) => l && l.id === locId);
    return locObj?.name || state?.locationName || locId || "Dimensão X";
  }

  function addUniqueById(targetArr, items) {
    if (!Array.isArray(targetArr) || !Array.isArray(items)) return;
    const seen = new Set(targetArr.map((x) => x && x.id).filter(Boolean));
    for (const it of items) {
      if (it && it.id && !seen.has(it.id)) {
        targetArr.push(it);
        seen.add(it.id);
      }
    }
  }

  function ensureTechBattleLabels(run) {
    const fixArr = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((t) => {
        if (t && !t.battleLabel) {
          const ico = t.icon ? t.icon + " " : "✦ ";
          t.battleLabel = ico + (t.name || t.label || t.id || "Técnica");
        }
      });
    };
    fixArr(run?.techniques);
    fixArr(window.MVLife?._ARSENAL_FINAL?.freeActions);
    fixArr(window.MVLife?._EXPANSION?.animeTechniques);
  }

  function ensureMonsterState(state) {
    if (!state) return null;
    state.monsterState = state.monsterState || {
      monstruosidade: 0,
      triggeredLevels: [],
      sanityChecked: false,
      feralFallen: false,
      pgBonus: 0,
      hpBonus: 0,
      defBonus: 0
    };
    return state.monsterState;
  }

  function applyFlags(state, flags) {
    if (!state || !Array.isArray(flags) || !flags.length) return;
    state._flags = state._flags || {};
    state.eventDirector = state.eventDirector || { flags: {} };
    state.eventDirector.flags = state.eventDirector.flags || {};
    state.prologue = state.prologue || {};
    state.prologue.profile = state.prologue.profile || {};
    state.prologue.profile.tags = state.prologue.profile.tags || [];
    flags.forEach((fl) => {
      if (!fl) return;
      const key = String(fl).toLowerCase();
      state._flags[key] = true;
      state.eventDirector.flags[key] = true;
      if (!state.prologue.profile.tags.includes(fl)) state.prologue.profile.tags.push(fl);
    });
  }

  function applyMonsterFighterBonuses(state, { pgFlat = 0, hpFlat = 0, defFlat = 0 } = {}) {
    const ms = ensureMonsterState(state);
    ms.pgBonus += Number(pgFlat || 0);
    ms.hpBonus += Number(hpFlat || 0);
    ms.defBonus += Number(defFlat || 0);
    if (state.fighter) {
      if (pgFlat) state.fighter.pg = Number(state.fighter.pg || 50) + pgFlat;
      if (hpFlat) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + hpFlat;
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + hpFlat);
      }
      if (defFlat) state.fighter.defense = Number(state.fighter.defense || 8) + defFlat;
    }
  }

  function triggerFeralFall(state) {
    const ms = ensureMonsterState(state);
    if (ms.feralFallen) return;
    ms.feralFallen = true;
    applyFlags(state, ["mon_fera_sem_coleira"]);

    // Ganho brutal de poder físico
    const extraPg = Math.max(10, Math.round(Number(state.fighter?.pg || 60) * 0.18));
    applyMonsterFighterBonuses(state, { pgFlat: extraPg, hpFlat: 45, defFlat: 4 });

    // Isolamento social total: zera alianças, derruba amizade e aumenta cartaz
    if (state.stats) {
      state.stats.amizade = Math.max(0, Math.min(10, Math.round(Number(state.stats.amizade || 0) * 0.25)));
    }
    if (Array.isArray(state.rivals)) {
      state.rivals.forEach((r) => {
        if (!r) return;
        r.allied = false;
        r.affinity = Math.min(-3, Number(r.affinity || 0) - 4);
        r.distrustsPlayer = true;
      });
    }
    if (Array.isArray(state.npcCast)) {
      state.npcCast.forEach((m) => {
        if (!m) return;
        m.canJoinLobby = false;
        m.affinity = Math.min(0, Number(m.affinity || 0) - 3);
      });
    }
    state.endgame = state.endgame || {};
    state.endgame.bounty = Number(state.endgame.bounty || 0) + 45000;

    state.chronicle = state.chronicle || [];
    state.chronicle.push({
      cycle: state.cycle || 1,
      text: `🩸 [QUEDA DE SANIDADE — FERA SEM COLEIRA] Sua mente cedeu ao instinto! (+${extraPg} PG, +45 HP Máx, +4 Def • Todas as alianças rompidas, Amizade colapsada e Cartaz +45k).`,
      chips: ["Fera Sem Coleira", "Sem Aliados"]
    });
  }

  function checkSanityThreshold(state) {
    if (!isMonster(state)) return;
    const ms = ensureMonsterState(state);
    if (ms.feralFallen || ms.monstruosidade < 3) return;

    const von = Number(state.stats?.vontade || 20);
    const req = 62 + (ms.monstruosidade - 3) * 14;
    ms.sanityChecked = true;
    state.chronicle = state.chronicle || [];

    if (von >= req) {
      applyFlags(state, ["mon_fera_lucida"]);
      state.chronicle.push({
        cycle: state.cycle || 1,
        text: `🧠 [TESTE DE SANIDADE SUPERADO — FERA LÚCIDA] Monstruosidade ${ms.monstruosidade}: sua Vontade (${von} ≥ ${req}) segurou o instinto! Você mantém as mutações sem perder a razão.`,
        chips: ["Fera Lúcida", `Monstruosidade ${ms.monstruosidade}`]
      });
    } else {
      triggerFeralFall(state);
    }
  }

  function captureStdSummary(state) {
    const prof = state?.prologue?.profile || {};
    const flags = Object.keys(state?._flags || {}).filter((k) => state._flags[k]);
    return {
      resetStance: prof.resetStance || null,
      portalStyle: prof.portalStyle || null,
      cpjaurStance: prof.cpjaurStance || null,
      hiveOutcome: prof.hiveOutcome || null,
      dimXArrival: prof.dimXArrival || null,
      localGoal: prof.localGoal || null,
      backgroundTitle: prof.backgroundTitle || null,
      universe: state?.prologue?.universe || null,
      tags: Array.isArray(prof.tags) ? prof.tags.slice() : [],
      flags,
      locationName: resolveLocName(state),
      bounty: Number(state?.endgame?.bounty || 0)
    };
  }

  function buildMonsterBridge(sum, locName) {
    const s = sum || {};
    const parts = [];
    const bonus = { atletismo: 0, vontade: 0, amizade: 0, experiencia: 0 };
    const notes = [];

    if (s.portalStyle === "absorveu") {
      parts.push("A radiação do Portal Vermelho ainda corre sob sua pele, deixando suas veias escuras e pulsantes.");
      bonus.atletismo += 4;
      notes.push("+4 Atl (Mutação do Portal)");
    }

    if (s.cpjaurStance === "rebelde" || s.bounty > 0) {
      parts.push("Desde que você arrebentou a contenção da CPJAUR, seu retrato já circula como Ameaça Biológica.");
      bonus.vontade += 4;
      notes.push("+4 Von (Fera Procurada)");
    } else if (s.cpjaurStance === "infiltrado") {
      parts.push("Você conseguiu atravessar a triagem da CPJAUR sem disparar alarmes — uma raridade para alguém com sua aparência.");
      bonus.experiencia += 4;
      notes.push("+4 Exp (Passagem discreta)");
    }

    if (s.hiveOutcome === "cacador") {
      parts.push("O próprio enxame do Planeta Colmeia recuou diante da sua presença alfa.");
      bonus.atletismo += 4;
      notes.push("+4 Atl (Alfa da Colmeia)");
    } else if (s.hiveOutcome === "salvador") {
      parts.push("Mesmo tendo salvo um sobrevivente na Colmeia, o medo nos olhos dele lembrou você do que as pessoas enxergam.");
      bonus.amizade += 3;
      notes.push("+3 Ami (Resquício de empatia)");
    }

    if (s.universe && s.universe !== "Dimensão X") {
      parts.push(`Os ecos de ${s.universe} já não importam — aqui, sua própria carne é um crime.`);
    }

    const prevTitle = s.backgroundTitle ? ` ("${s.backgroundTitle}")` : "";
    parts.push(`Ao pisar em ${locName}${prevTitle} após o Reset, o mundo deixa claro que não há lugar fácil para um monstro.`);

    return { text: parts.join(" "), bonus, notes };
  }

  function buildMonsterExtEvent(state) {
    if (!PACK || !PACK.prologue || !isMonster(state)) return null;
    const cyc = Number(state.cycle || 0);
    const locName = resolveLocName(state);
    const fmt = (txt) => String(txt || "").replace(/\{LOCAL\}/g, locName);
    const meta = { isPrologue: true, originExt: "monstro", step: cyc };

    if (cyc === 7) {
      const node = PACK.prologue.cycle1;
      const sum = state.prologue?.stdSummary || captureStdSummary(state);
      const bridge = buildMonsterBridge(sum, locName);
      const bridgeTag = bridge.notes.length ? `\n\n[Eco do Prólogo Padrão: ${bridge.notes.join(" • ")}]` : "";
      return {
        id: node.id,
        title: node.title,
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "monstro",
        prologueStep: 7,
        prologueTotal: 10,
        renderedText: bridge.text + "\n\n" + fmt(node.text) + bridgeTag,
        choices: node.choices.map((ch) => ({
          ...ch,
          label: fmt(ch.label),
          log: fmt(ch.log),
          _mwEventMeta: meta,
          prologueAction: { monNextNode: ch.nextNode, addTags: ch.setFlags || [], isExtBridge: true }
        }))
      };
    }

    const nextId = state?.prologue?.monNextNode;
    if (cyc === 8 && PACK.prologue.cycle2[nextId]) {
      const node = PACK.prologue.cycle2[nextId];
      return {
        id: node.id,
        title: node.title,
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "monstro",
        prologueStep: 8,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { monNextNode: ch.nextNode, addTags: ch.setFlags || [], monstruosidadeAdd: ch.monstruosidadeAdd || 0 }
        }))
      };
    }

    if (cyc === 9 && PACK.prologue.cycle3[nextId]) {
      const node = PACK.prologue.cycle3[nextId];
      return {
        id: node.id,
        title: node.title,
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "monstro",
        prologueStep: 9,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { monNextNode: ch.nextNode, addTags: ch.setFlags || [], monstruosidadeAdd: ch.monstruosidadeAdd || 0 }
        }))
      };
    }

    if (cyc === 10) {
      const node = PACK.prologue.cycle4[nextId] || PACK.prologue.cycle4.mon_pro_4_01;
      return {
        id: node.id,
        title: node.title,
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "monstro",
        prologueStep: 10,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: [
          {
            label: "🐾 Consolidar Natureza: " + node.backgroundTitle,
            effects: node.effects || {},
            setFlags: node.setFlags || [],
            log: fmt(node.log),
            _mwEventMeta: meta,
            prologueAction: {
              finishExtPrologue: true,
              monBackgroundTitle: node.backgroundTitle,
              addTags: node.setFlags || []
            }
          }
        ]
      };
    }

    return null;
  }

  function buildPendingEvolutionEvent(state) {
    if (!PACK || !Array.isArray(PACK.evolutions) || !isMonster(state)) return null;
    const lvl = Number(state.lobbyLevel || 1);
    const ms = ensureMonsterState(state);
    const due = PACK.evolutions.find((ev) => lvl >= ev.level && !ms.triggeredLevels.includes(ev.level));
    if (!due) return null;
    return {
      id: due.id,
      title: due.title,
      _isMonsterEvo: true,
      _evoLevel: due.level,
      renderedText: due.text + `\n\n[Monstruosidade atual: ${ms.monstruosidade}/3 antes do Teste de Sanidade]`,
      choices: due.choices.map((ch) => ({ ...ch }))
    };
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_MONSTROS = data;

    const rules = window.MVLife._RULES;
    if (rules && data.originRework && Array.isArray(rules.origins)) {
      const mon = rules.origins.find((o) => o && o.id === "monstro");
      if (mon) {
        mon.passive = data.originRework.passive || mon.passive;
        mon.effectText = data.originRework.effectText || mon.effectText;
        mon.hooks = data.originRework.hooks || mon.hooks;
        if (mon.mods) mon.mods.hpFlat = Math.max(Number(mon.mods.hpFlat || 28), 35);
      }
    }

    if (Array.isArray(data.events)) {
      const normalized = data.events.map((ev) => ({
        ...ev,
        when: { ...(ev.when || {}), cycleMin: Math.max(11, Number(ev.when?.cycleMin || 11)) }
      }));
      if (Array.isArray(window.MVLife._EVENTOS_FINAL)) {
        addUniqueById(window.MVLife._EVENTOS_FINAL, normalized);
      } else if (window.MVLife._EVENTOS_FINAL && Array.isArray(window.MVLife._EVENTOS_FINAL.events)) {
        addUniqueById(window.MVLife._EVENTOS_FINAL.events, normalized);
      }
      if (typeof window.MVLife?.EventDirector?.registerEvents === "function") {
        window.MVLife.EventDirector.registerEvents(normalized);
      }
    }
  }

  // 1) Ação Bônus Exclusiva do Monstro (1v1): "🩸 Frenesi Primal"
  function registerMonsterBonusAction() {
    const CC = window.MVLife?.CombatCore;
    if (!CC || typeof CC.registerBonusAction !== "function") return;

    CC.registerBonusAction({
      id: "mon_frenesi_primal",
      icon: "🩸",
      label: "Frenesi Primal",
      costMana: 0,
      cooldown: 2,
      desc: "Exclusivo Monstro: sacrifica 10% do HP atual para ganhar +2▲ postura na rodada e aplicar Sangramento no rival.",
      isUnlocked: (run) => isMonster(run),
      execute: (combat, run) => {
        const st = run || window.MVLife?._ACTIVE_RUN;
        const p = combat.player;
        const e = combat.enemy;
        const hpCost = Math.max(8, Math.round((p.hp || 100) * 0.1));
        if ((p.hp || 0) <= Math.max(15, Math.round((p.hpMax || 100) * 0.15))) {
          combat.usedFreeThisTurn = false;
          combat.bonusActionUsedTurn = -1;
          if (combat.actionCooldowns) combat.actionCooldowns.mon_frenesi_primal = 0;
          return "⚠️ [Frenesi Primal] HP muito baixo para sacrificar sangue!";
        }
        p.hp = Math.max(1, (p.hp || 1) - hpCost);
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 2);
        if (CC.applyStatus && e) {
          CC.applyStatus(e, { id: "bleed", name: "Sangramento Primal", turns: 2, value: 0.08 });
        }
        const feral = Boolean(st?.monsterState?.feralFallen);
        let extraTxt = "";
        if (feral && e) {
          const feralDmg = Math.max(12, Math.round((e.hpMax || 160) * 0.08));
          e.hp = Math.max(1, (e.hp || 1) - feralDmg);
          extraTxt = ` + Fera Sem Coleira causou -${feralDmg} HP direto!`;
        }
        if (Array.isArray(combat.pendingPlayerEffects)) {
          combat.pendingPlayerEffects.push({
            name: "Frenesi Primal",
            effectType: "buff",
            source: feral ? "Fera Sem Coleira" : "Instinto Monstruoso",
            context: `+2▲ postura e Sangramento no alvo (-${hpCost} HP)`
          });
        }
        return `🩸 [Frenesi Primal] Você rasgou seus limites (-${hpCost} HP): +2▲ postura e Sangramento em ${e?.name || "alvo"}!${extraTxt}`;
      }
    });

    if (!CC._monsterRenderWrapped && typeof CC.renderBonusActionsHtml === "function") {
      CC._monsterRenderWrapped = true;
      const origRender = CC.renderBonusActionsHtml;
      CC.renderBonusActionsHtml = function (combat, run, player) {
        ensureTechBattleLabels(run);
        const html = origRender.apply(this, arguments);
        if (!combat || !isMonster(run)) return html;
        const cd = Number(combat.actionCooldowns?.mon_frenesi_primal || 0);
        const usedTurn = Boolean(combat.usedFreeThisTurn || combat.bonusActionUsedTurn === combat.turn);
        const curHp = Number(player?.hp ?? combat.player?.hp ?? 0);
        const maxHp = Number(player?.hpMax ?? combat.player?.hpMax ?? 100);
        const dis = usedTurn || cd > 0 || curHp <= Math.max(15, Math.round(maxHp * 0.15));
        const statusTxt = cd > 0 ? `CD ${cd}t` : "10% HP";
        const feralTag = run?.monsterState?.feralFallen ? " • Fera Sem Coleira" : "";
        const btn =
          `<button type="button" class="cb-act-btn" data-core-bonus="mon_frenesi_primal" ${dis ? "disabled" : ""}>` +
          `<div class="cb-act-top"><strong>🩸 Frenesi Primal${feralTag}</strong><span class="cb-tag cost">${statusTxt}</span></div>` +
          `<div class="cb-act-desc">Exclusivo Monstro: sacrifica 10% do HP atual para ganhar +2▲ postura e aplicar Sangramento no rival.</div>` +
          `</button>`;
        if (html.includes('data-core-bonus="mon_frenesi_primal"')) {
          return html.replace(/<button[^>]*data-core-bonus="mon_frenesi_primal"[\s\S]*?<\/button>/, () => btn);
        }
        return btn + html;
      };
    }
  }

  // 2) Prólogo 10 ciclos + Mutações por Nível + Bloqueio de Aliança quando Fera Sem Coleira
  function wrapMonsterLifecycle() {
    const Pro = window.MVLife?.Prologue;
    if (Pro && !Pro._monsterPrologueWrapped) {
      Pro._monsterPrologueWrapped = true;
      const origBuild = Pro.buildEvent;
      Pro.buildEvent = function (state) {
        const ev = origBuild.apply(this, arguments);
        const cyc = Number(state?.cycle || 1);
        if (ev && isMonster(state) && cyc >= 1 && cyc <= 6) {
          ev.prologueTotal = 10;
          if (typeof ev.title === "string") {
            ev.title = ev.title.replace(/(\d+)\s*\/\s*6\b/, "$1/10");
          }
        }
        return ev;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._monsterRunWrapped) {
      Run._monsterRunWrapped = true;
      const origStep = Run.stepCycle;
      const origResolve = Run.resolveCycleEvent;
      const origAlly = Run.proposeWarAlliance;

      if (typeof origAlly === "function") {
        Run.proposeWarAlliance = function (state, rivalId) {
          if (isMonster(state) && state?.monsterState?.feralFallen) {
            state.chronicle = state.chronicle || [];
            state.chronicle.push({
              cycle: state.cycle || 1,
              text: "❌ [Fera Sem Coleira] Sua aura monstruosa impede qualquer pacto pacífico no Lobby!",
              chips: ["Aliança Bloqueada"]
            });
            if (typeof Run.saveRun === "function") Run.saveRun(state);
            return state;
          }
          return origAlly.apply(this, arguments);
        };
      }

      if (typeof origStep === "function") {
        Run.stepCycle = function (state) {
          if (state && isMonster(state) && !state.pendingEvent) {
            // Prólogo estendido 7..10
            if (
              !state.prologue?.extDone &&
              state.cycle >= 7 &&
              state.cycle <= 10 &&
              (state.prologue?.extPending || state.prologue?.monNextNode)
            ) {
              const ev = buildMonsterExtEvent(state);
              if (ev) {
                state.pendingEvent = ev;
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
            }
            // Evento Evolutivo por Nível (Nv. 2, 4, 6) após o prólogo
            if (state.prologue?.extDone || state.cycle >= 11) {
              const evoEv = buildPendingEvolutionEvent(state);
              if (evoEv) {
                state.pendingEvent = evoEv;
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
            }
          }
          return origStep.apply(this, arguments);
        };
      }

      if (typeof origResolve === "function") {
        Run.resolveCycleEvent = function (state, choiceIdx) {
          const prevPending = state?.pendingEvent;
          const prevCycle = Number(state?.cycle || 1);
          const picked = prevPending && Array.isArray(prevPending.choices) ? prevPending.choices[choiceIdx] : null;
          const isExtMon = Boolean(prevPending?._isOriginExt && prevPending?._originExtId === "monstro");
          const isEvoMon = Boolean(prevPending?._isMonsterEvo);

          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (!target || !isMonster(target)) return res;

          const ms = ensureMonsterState(target);

          // Ponte 6 -> 7
          if (prevCycle === 6 && !target.prologue?.extDone && Number(target.cycle || 0) >= 7) {
            target.prologue = target.prologue || {};
            target.prologue.stdSummary = captureStdSummary(target);
            target.prologue.stdBackgroundTitle = target.prologue.stdSummary.backgroundTitle || null;
            target.prologue.extPending = true;
            target.prologue.extDone = false;
            target.prologue.done = false;
            target.chronicle = target.chronicle || [];
            target.chronicle.push({
              cycle: 6,
              text: "🔗 [Transição de Origem] Seu prólogo padrão foi registrado — iniciando a etapa de Monstro (7/10 a 10/10).",
              chips: ["Prólogo 6/10", "Continua p/ Monstro"]
            });
            if (typeof Run.saveRun === "function") Run.saveRun(target);
            return res;
          }

          // Eventos normais que adicionam monstruosidade
          if (!isExtMon && !isEvoMon && picked?.monstruosidadeAdd) {
            ms.monstruosidade += Number(picked.monstruosidadeAdd);
            checkSanityThreshold(target);
          }

          // Resolução de Evolução Corporal (Nv. 2/4/6)
          if (isEvoMon && picked) {
            const lvl = Number(prevPending._evoLevel || 2);
            if (!ms.triggeredLevels.includes(lvl)) ms.triggeredLevels.push(lvl);
            const em = picked.evoMods || {};
            applyMonsterFighterBonuses(target, em);
            if (em.tag) applyFlags(target, [em.tag]);
            if (em.monstruosidade) {
              ms.monstruosidade += Number(em.monstruosidade);
              checkSanityThreshold(target);
            }
            if (target.pendingEvent?.id === prevPending.id) target.pendingEvent = null;
            if (typeof Run.saveRun === "function") Run.saveRun(target);
            return res;
          }

          // Resolução do Prólogo Estendido (7..10)
          if (isExtMon && picked) {
            const act = picked.prologueAction || {};
            target.prologue = target.prologue || {};
            target.prologue.profile = target.prologue.profile || {};
            target.stats = target.stats || {};

            if (act.monNextNode) target.prologue.monNextNode = act.monNextNode;
            if (Array.isArray(act.addTags) && act.addTags.length) applyFlags(target, act.addTags);
            if (Array.isArray(picked.setFlags) && picked.setFlags.length) applyFlags(target, picked.setFlags);
            if (act.monstruosidadeAdd) {
              ms.monstruosidade += Number(act.monstruosidadeAdd);
              checkSanityThreshold(target);
            }

            if (act.isExtBridge && !target.prologue.stdBonusApplied) {
              target.prologue.stdBonusApplied = true;
              const bridge = buildMonsterBridge(target.prologue.stdSummary, resolveLocName(target));
              for (const [k, v] of Object.entries(bridge.bonus)) {
                if (v) target.stats[k] = (Number(target.stats[k]) || 0) + v;
              }
              if (bridge.notes.length) {
                target.chronicle = target.chronicle || [];
                target.chronicle.push({
                  cycle: prevCycle,
                  text: "🌉 [Eco do Prólogo Padrão] " + bridge.notes.join(" • "),
                  chips: ["Continuidade"]
                });
              }
            }

            if (act.finishExtPrologue) {
              if (!target.prologue.stdBackgroundTitle && target.prologue.profile.backgroundTitle) {
                target.prologue.stdBackgroundTitle = target.prologue.profile.backgroundTitle;
              }
              if (act.monBackgroundTitle) {
                target.prologue.profile.backgroundTitle = act.monBackgroundTitle;
              }
              target.prologue.extPending = false;
              target.prologue.extDone = true;
              target.prologue.done = true;
              target.chronicle = target.chronicle || [];
              target.chronicle.push({
                cycle: prevCycle,
                text: `🏁 [Prólogo 10/10 Concluído] Natureza de Monstro consolidada: ${act.monBackgroundTitle || "Fera"} (Monstruosidade: ${ms.monstruosidade}).`,
                chips: ["Prólogo 10/10"]
              });
            }

            if (target.pendingEvent?.id === prevPending.id) target.pendingEvent = null;
            if (Number(target.cycle || 0) === prevCycle) target.cycle = prevCycle + 1;
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }

          return res;
        };
      }
    }
  }

  function init() {
    registerMonsterBonusAction();
    wrapMonsterLifecycle();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/pack-monstros.json?v=3.0.9")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (data) applyPackData(data); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 600);
  }

  window.MVLife.PackMonstros = { init, applyPackData, buildMonsterExtEvent, buildPendingEvolutionEvent, checkSanityThreshold };
})();
