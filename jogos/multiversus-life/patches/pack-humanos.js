(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_HUMANOS_LOADED) return;
  window.MVLife._PACK_HUMANOS_LOADED = true;

  let PACK = window.MVLife._PACK_HUMANOS || null;

  const isHuman = (st) => String(st?.originId || "").toLowerCase() === "humano";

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
      style: state?.prologue?.style || null,
      tags: Array.isArray(prof.tags) ? prof.tags.slice() : [],
      flags,
      locationName: resolveLocName(state),
      bounty: Number(state?.endgame?.bounty || 0)
    };
  }

  function buildHumanBridge(sum, locName) {
    const s = sum || {};
    const parts = [];
    const bonus = { unidades: 0, experiencia: 0, amizade: 0, vontade: 0 };
    const notes = [];

    if (s.portalStyle === "adaptavel") {
      parts.push("A disciplina que você forçou ao atravessar o Portal Vermelho ainda mantém sua mente afiada.");
    } else if (s.portalStyle === "absorveu") {
      parts.push("A radiação que você absorveu no Portal Vermelho deu fôlego extra para encarar riscos altos.");
    }

    if (s.cpjaurStance === "infiltrado") {
      parts.push("Como conseguiu enganar o oficial da CPJAUR e manter sua ficha limpa, você entra no mercado sem vigilância pesada.");
      bonus.unidades += 6;
      notes.push("+6 Uni (Ficha limpa na CPJAUR)");
    } else if (s.cpjaurStance === "rebelde" || s.bounty > 0) {
      parts.push("Com a CPJAUR no seu encalço desde o convés, você aprendeu rápido a negociar por baixo dos panos.");
      bonus.experiencia += 4;
      notes.push("+4 Exp (Operação sob radar)");
    }

    if (s.hiveOutcome === "saqueador") {
      parts.push("A sucata e os módulos resgatados no Planeta Colmeia renderam seu primeiro capital de giro.");
      bonus.unidades += 8;
      notes.push("+8 Uni (Sucata da Colmeia)");
    } else if (s.hiveOutcome === "salvador") {
      parts.push("O sobrevivente que você tirou do Planeta Colmeia abriu portas e virou seu primeiro contato confiável.");
      bonus.amizade += 4;
      notes.push("+4 Ami (Contato da Colmeia)");
    } else if (s.hiveOutcome === "cacador") {
      parts.push("Sua postura fria contra os predadores da Colmeia já lhe rende respeito entre contratantes.");
      bonus.vontade += 4;
      notes.push("+4 Von (Reputação da Colmeia)");
    }

    if (s.universe && s.universe !== "Dimensão X") {
      parts.push(`Mesmo longe do eco de ${s.universe}, você percebeu que nesta realidade tudo tem preço.`);
    }

    const prevTitle = s.backgroundTitle ? ` ("${s.backgroundTitle}")` : "";
    parts.push(`Agora, com os pés firmes em ${locName}${prevTitle} após o Reset, a fase de apenas sobreviver acaba — começa sua ascensão humana.`);

    return { text: parts.join(" "), bonus, notes };
  }

  function buildHumanExtEvent(state) {
    if (!PACK || !PACK.prologue || !isHuman(state)) return null;
    const cyc = Number(state.cycle || 0);
    const locName = resolveLocName(state);
    const fmt = (txt) => String(txt || "").replace(/\{LOCAL\}/g, locName);
    const meta = { isPrologue: true, originExt: "humano", step: cyc };

    if (cyc === 7) {
      const node = PACK.prologue.cycle1;
      const sum = state.prologue?.stdSummary || captureStdSummary(state);
      const bridge = buildHumanBridge(sum, locName);
      const bridgeTag = bridge.notes.length ? `\n\n[Eco do Prólogo Padrão: ${bridge.notes.join(" • ")}]` : "";
      return {
        id: node.id,
        title: "PRÓLOGO HUMANO • 7/10 — TRANSIÇÃO & O PRIMEIRO CAPITAL",
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "humano",
        prologueStep: 7,
        prologueTotal: 10,
        renderedText: bridge.text + "\n\n" + fmt(node.text) + bridgeTag,
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { humNextNode: ch.nextNode, addTags: ch.setFlags || [], isExtBridge: true }
        }))
      };
    }

    const nextId = state?.prologue?.humNextNode;
    if (cyc === 8 && PACK.prologue.cycle2[nextId]) {
      const node = PACK.prologue.cycle2[nextId];
      return {
        id: node.id,
        title: node.title.replace("2/4", "8/10"),
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "humano",
        prologueStep: 8,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { humNextNode: ch.nextNode, addTags: ch.setFlags || [] }
        }))
      };
    }

    if (cyc === 9 && PACK.prologue.cycle3[nextId]) {
      const node = PACK.prologue.cycle3[nextId];
      return {
        id: node.id,
        title: node.title.replace("3/4", "9/10"),
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "humano",
        prologueStep: 9,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { humNextNode: ch.nextNode, addTags: ch.setFlags || [] }
        }))
      };
    }

    if (cyc === 10) {
      const node = PACK.prologue.cycle4[nextId] || PACK.prologue.cycle4.hum_pro_4_01;
      return {
        id: node.id,
        title: node.title.replace("4/4", "10/10"),
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "humano",
        prologueStep: 10,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: [
          {
            label: "✨ Consolidar Legado: " + node.backgroundTitle + " (Receber Equipamento Inicial)",
            effects: node.effects || {},
            setFlags: node.setFlags || [],
            log: fmt(node.log),
            _mwEventMeta: meta,
            prologueAction: {
              finishExtPrologue: true,
              humBackgroundTitle: node.backgroundTitle,
              humGrantItemId: node.grantItemId,
              addTags: node.setFlags || []
            }
          }
        ]
      };
    }

    return null;
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_HUMANOS = data;

    const ar = data.arsenal || {};
    const af = window.MVLife._ARSENAL_FINAL;
    if (af) {
      addUniqueById(af.items, ar.items);
      addUniqueById(af.passives, ar.passives);
      addUniqueById(af.actives, ar.actives);
      addUniqueById(af.freeActions, ar.freeActions);
    }
    const rules = window.MVLife._RULES;
    if (rules) {
      addUniqueById(rules.items, ar.items);
      addUniqueById(rules.passives, ar.passives);
      addUniqueById(rules.actives, ar.actives);
      addUniqueById(rules.freeActions, ar.freeActions);

      if (data.originRework && Array.isArray(rules.origins)) {
        const hum = rules.origins.find((o) => o && o.id === "humano");
        if (hum) {
          hum.passive = data.originRework.passive || hum.passive;
          hum.effectText = data.originRework.effectText || hum.effectText;
          hum.hooks = data.originRework.hooks || hum.hooks;
        }
      }
    }

    if (Array.isArray(data.events)) {
      // Garante que eventos reativos humanos só disparem após o prólogo de 10 ciclos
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

  function registerHumanBonusAction() {
    const CC = window.MVLife?.CombatCore;
    if (!CC || typeof CC.registerBonusAction !== "function") return;

    CC.registerBonusAction({
      id: "hum_pagar_alguem",
      icon: "💰",
      label: "Pagar Alguém",
      costMana: 0,
      cooldown: 2,
      desc: "Exclusivo Humano: gasta 20 Unidades para contratar sabotagem/disparo imediato (-2▼ no inimigo nesta rodada).",
      isUnlocked: (run) => isHuman(run),
      execute: (combat, run) => {
        const st = run || window.MVLife?._ACTIVE_RUN;
        const curUni = Number(st?.stats?.unidades || 0);
        if (curUni < 20) {
          combat.usedFreeThisTurn = false;
          combat.bonusActionUsedTurn = -1;
          if (combat.actionCooldowns) combat.actionCooldowns.hum_pagar_alguem = 0;
          return "⚠️ [Pagar Alguém] Unidades insuficientes (precisa de 20 Uni, você tem " + curUni + ").";
        }
        st.stats.unidades = curUni - 20;
        combat.pendingEnemyArrow = Math.max(-3, (Number(combat.pendingEnemyArrow) || 0) - 2);
        if (Array.isArray(combat.pendingEnemyEffects)) {
          combat.pendingEnemyEffects.push({
            name: "Pagar Alguém",
            effectType: "debuff",
            source: "Contrato Humano",
            context: "-2▼ postura nesta rodada (-20 Uni)"
          });
        }
        return "💰 [Pagar Alguém] Você transferiu 20 Unidades — um atirador contratado quebrou o ritmo inimigo (-2▼ nesta rodada)!";
      }
    });

    if (!CC._humanBonusWrapped && typeof CC.getAvailableBonusActions === "function") {
      CC._humanBonusWrapped = true;
      const origGet = CC.getAvailableBonusActions;
      CC.getAvailableBonusActions = function (run) {
        const list = origGet.apply(this, arguments);
        if (!isHuman(run)) return list;
        if (list.some((a) => a && a.id === "hum_pagar_alguem")) return list;
        const humDef = {
          id: "hum_pagar_alguem",
          icon: "💰",
          label: "Pagar Alguém",
          costMana: 0,
          cooldown: 2,
          desc: "Exclusivo Humano: gasta 20 Unidades para contratar sabotagem/disparo imediato (-2▼ no inimigo nesta rodada)."
        };
        return [humDef, ...list.slice(0, 3)];
      };
    }
    if (!CC._humanRenderWrapped && typeof CC.renderBonusActionsHtml === "function") {
      CC._humanRenderWrapped = true;
      const origRender = CC.renderBonusActionsHtml;
      CC.renderBonusActionsHtml = function (combat, run, player) {
        ensureTechBattleLabels(run);
        const html = origRender.apply(this, arguments);
        if (!combat || !isHuman(run)) return html;
        const cd = Number(combat.actionCooldowns?.hum_pagar_alguem || 0);
        const usedTurn = Boolean(combat.usedFreeThisTurn || combat.bonusActionUsedTurn === combat.turn);
        const curUni = Number(run?.stats?.unidades || 0);
        const dis = usedTurn || cd > 0 || curUni < 20;
        const statusTxt = cd > 0 ? `CD ${cd}t` : "20 Uni";
        const btn =
          `<button type="button" class="cb-act-btn" data-core-bonus="hum_pagar_alguem" ${dis ? "disabled" : ""}>` +
          `<div class="cb-act-top"><strong>💰 Pagar Alguém</strong><span class="cb-tag cost">${statusTxt}</span></div>` +
          `<div class="cb-act-desc">Exclusivo Humano: gasta 20 Unidades para contratar sabotagem/disparo imediato (-2▼ no inimigo nesta rodada).</div>` +
          `</button>`;
        if (html.includes('data-core-bonus="hum_pagar_alguem"')) {
          return html.replace(/<button[^>]*data-core-bonus="hum_pagar_alguem"[\s\S]*?<\/button>/, () => btn);
        }
        return btn + html;
      };
    }
  }

  function wrapHumanPrologue() {
    const Pro = window.MVLife?.Prologue;
    if (Pro && !Pro._humanPrologueWrapped) {
      Pro._humanPrologueWrapped = true;
      const origBuild = Pro.buildEvent;

      // Mantém ciclos 1–6 originais intactos e apenas atualiza o indicador visual para /10
      Pro.buildEvent = function (state) {
        const ev = origBuild.apply(this, arguments);
        const cyc = Number(state?.cycle || 1);
        if (ev && isHuman(state) && cyc >= 1 && cyc <= 6) {
          ev.prologueTotal = 10;
          if (typeof ev.title === "string") {
            ev.title = ev.title.replace(/(\d+)\s*\/\s*6\b/, "$1/10");
          }
        }
        return ev;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._humanRunWrapped) {
      Run._humanRunWrapped = true;
      const origStep = Run.stepCycle;
      const origResolve = Run.resolveCycleEvent;

      if (typeof origStep === "function") {
        Run.stepCycle = function (state) {
          if (
            state &&
            isHuman(state) &&
            !state.pendingEvent &&
            !state.prologue?.extDone &&
            state.cycle >= 7 &&
            state.cycle <= 10 &&
            (state.prologue?.extPending || state.prologue?.humNextNode)
          ) {
            const ev = buildHumanExtEvent(state);
            if (ev) {
              state.pendingEvent = ev;
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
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
          const isExtHum = Boolean(prevPending?._isOriginExt && prevPending?._originExtId === "humano");

          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (!target || !isHuman(target)) return res;

          // Transição automática 6 -> 7 preservando o desfecho real do prólogo padrão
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
              text: "🔗 [Transição de Origem] Seu prólogo padrão foi registrado — iniciando a etapa humana (7/10 a 10/10).",
              chips: ["Prólogo 6/10", "Continua p/ Humano"]
            });
            if (typeof Run.saveRun === "function") Run.saveRun(target);
            return res;
          }

          if (isExtHum && picked) {
            const act = picked.prologueAction || {};
            target.prologue = target.prologue || {};
            target.prologue.profile = target.prologue.profile || {};
            target.stats = target.stats || {};

            if (act.humNextNode) target.prologue.humNextNode = act.humNextNode;
            if (Array.isArray(act.addTags) && act.addTags.length) applyFlags(target, act.addTags);
            if (Array.isArray(picked.setFlags) && picked.setFlags.length) applyFlags(target, picked.setFlags);

            // Aplica o pequeno bônus de continuidade uma única vez na ponte (Ciclo 7)
            if (act.isExtBridge && !target.prologue.stdBonusApplied) {
              target.prologue.stdBonusApplied = true;
              const bridge = buildHumanBridge(target.prologue.stdSummary, resolveLocName(target));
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

            // Consolidação final (Ciclo 10/10)
            if (act.finishExtPrologue) {
              if (!target.prologue.stdBackgroundTitle && target.prologue.profile.backgroundTitle) {
                target.prologue.stdBackgroundTitle = target.prologue.profile.backgroundTitle;
              }
              if (act.humBackgroundTitle) {
                target.prologue.profile.backgroundTitle = act.humBackgroundTitle;
              }
              if (act.humGrantItemId && PACK?.arsenal?.items) {
                const item = PACK.arsenal.items.find((it) => it.id === act.humGrantItemId);
                if (item) {
                  target.acquiredItems = target.acquiredItems || [];
                  if (!target.acquiredItems.some((x) => x && x.id === item.id)) {
                    target.acquiredItems.push({ ...item });
                  }
                }
              }
              target.prologue.extPending = false;
              target.prologue.extDone = true;
              target.prologue.done = true;
              target.chronicle = target.chronicle || [];
              target.chronicle.push({
                cycle: prevCycle,
                text: `🏁 [Prólogo 10/10 Concluído] Origem Humana consolidada: ${act.humBackgroundTitle || "Sobrevivente"}.`,
                chips: ["Prólogo 10/10"]
              });
            }

            // Fallback seguro caso o resolvedor não tenha avançado o ciclo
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
    registerHumanBonusAction();
    wrapHumanPrologue();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/pack-humanos.json?v=3.0.6")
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

  window.MVLife.PackHumanos = { init, applyPackData, buildHumanExtEvent, captureStdSummary };
})();
