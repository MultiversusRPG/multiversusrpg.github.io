(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_MAGOS_LOADED) return;
  window.MVLife._PACK_MAGOS_LOADED = true;

  let PACK = window.MVLife._PACK_MAGOS || null;

  const isMage = (st) => String(st?.originId || "").toLowerCase() === "mago";

  function resolveLocName(state) {
    const locId = state?.locationId || state?.prologue?.profile?.spawnId || "";
    const locObj = (window.MVLife?._RULES?.locations || []).find((l) => l && l.id === locId);
    return locObj?.name || state?.locationName || locId || "Ilha dos Magos";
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

  function buildMageBridge(sum, locName) {
    const s = sum || {};
    const parts = [];
    const bonus = { arcanismo: 0, experiencia: 0, amizade: 0, vontade: 0, unidades: 0 };
    const notes = [];

    if (s.portalStyle === "absorveu") {
      parts.push("Os vestígios do Portal Vermelho ainda vibram nos seus circuitos de mana e fizeram os cristais da Academia dispararem.");
      bonus.arcanismo += 3;
      notes.push("+3 Arc (Eco do Portal)");
    } else if (s.portalStyle === "adaptavel") {
      parts.push("Sua adaptação rápida ao vácuo do Portal Vermelho chamou atenção dos instrutores durante o exame.");
    }

    if (s.cpjaurStance === "infiltrado") {
      parts.push("Sua discrição diante da CPJAUR impressionou especialmente os observadores da Casa Lennister.");
      bonus.experiencia += 4;
      notes.push("+4 Exp (Passado discreto na CPJAUR)");
    } else if (s.cpjaurStance === "rebelde" || s.bounty > 0) {
      parts.push("Seu confronto contra a CPJAUR já correu boca a boca nos corredores — Targerian e Patonildo adoraram a audácia.");
      bonus.arcanismo += 4;
      notes.push("+4 Arc (Fama rebelde)");
    }

    if (s.hiveOutcome === "salvador") {
      parts.push("A compaixão demonstrada no Planeta Colmeia tocou a Arquimaga Lilly e a ala honrada da Casa Stark.");
      bonus.amizade += 4;
      notes.push("+4 Ami (Benevolência na Colmeia)");
    } else if (s.hiveOutcome === "saqueador") {
      parts.push("As relíquias trazidas do Planeta Colmeia financiaram seus primeiros materiais arcanos sem dívidas.");
      bonus.unidades += 8;
      notes.push("+8 Uni (Espólio da Colmeia)");
    } else if (s.hiveOutcome === "cacador") {
      parts.push("Sua frieza de caçador na Colmeia garantiu respeito automático nos pátios de duelo.");
      bonus.vontade += 4;
      notes.push("+4 Von (Postura de duelo)");
    }

    if (s.universe && s.universe !== "Dimensão X") {
      parts.push(`Um eco arcano residual de ${s.universe} acompanha sua assinatura mágica desde o Reset.`);
    }

    const prevTitle = s.backgroundTitle ? ` ("${s.backgroundTitle}")` : "";
    parts.push(`Deixando ${locName}${prevTitle} para trás após o prólogo padrão, uma carta celeste convoca você à Ilha dos Magos — onde começa seu Ano 1.`);

    return { text: parts.join(" "), bonus, notes };
  }

  function buildMageExtEvent(state) {
    if (!PACK || !PACK.prologue || !isMage(state)) return null;
    const cyc = Number(state.cycle || 0);
    const locName = resolveLocName(state);
    const meta = { isPrologue: true, originExt: "mago", step: cyc };

    if (cyc === 7) {
      const node = PACK.prologue.cycle1;
      const sum = state.prologue?.stdSummary || captureStdSummary(state);
      const bridge = buildMageBridge(sum, locName);
      const bridgeTag = bridge.notes.length ? `\n\n[Eco do Prólogo Padrão: ${bridge.notes.join(" • ")}]` : "";
      return {
        id: node.id,
        title: "PRÓLOGO MAGO • 7/10 — TRANSIÇÃO & A ILHA NO CÉU",
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "mago",
        prologueStep: 7,
        prologueTotal: 10,
        renderedText: bridge.text + "\n\n" + node.text + bridgeTag,
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { magNextNode: ch.nextNode, addTags: ch.setFlags || [], isExtBridge: true }
        }))
      };
    }

    const nextId = state?.prologue?.magNextNode;
    if (cyc === 8 && PACK.prologue.cycle2[nextId]) {
      const node = PACK.prologue.cycle2[nextId];
      return {
        id: node.id,
        title: node.title.replace("ANO 2/4", "8/10 • ANO 2"),
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "mago",
        prologueStep: 8,
        prologueTotal: 10,
        renderedText: node.text,
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { magNextNode: ch.nextNode, addTags: ch.setFlags || [] }
        }))
      };
    }

    if (cyc === 9 && PACK.prologue.cycle3[nextId]) {
      const node = PACK.prologue.cycle3[nextId];
      return {
        id: node.id,
        title: node.title.replace("ANO 3/4", "9/10 • ANO 3"),
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "mago",
        prologueStep: 9,
        prologueTotal: 10,
        renderedText: node.text,
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { magNextNode: ch.nextNode, addTags: ch.setFlags || [] }
        }))
      };
    }

    if (cyc === 10) {
      const node = PACK.prologue.cycle4[nextId] || PACK.prologue.cycle4.mag_pro_4_01;
      return {
        id: node.id,
        title: node.title.replace("ANO 4/4", "10/10 • ANO 4"),
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "mago",
        prologueStep: 10,
        prologueTotal: 10,
        renderedText: node.text,
        choices: [
          {
            label: "🎓 Formar-se na Academia: " + node.backgroundTitle,
            effects: node.effects || {},
            setFlags: node.setFlags || [],
            log: node.log,
            _mwEventMeta: meta,
            prologueAction: {
              finishExtPrologue: true,
              magBackgroundTitle: node.backgroundTitle,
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
    window.MVLife._PACK_MAGOS = data;

    const rules = window.MVLife._RULES;
    if (rules && data.originRework && Array.isArray(rules.origins)) {
      const mag = rules.origins.find((o) => o && o.id === "mago");
      if (mag) {
        mag.passive = data.originRework.passive || mag.passive;
        mag.effectText = data.originRework.effectText || mag.effectText;
        mag.hooks = data.originRework.hooks || mag.hooks;
        if (mag.mods) mag.mods.nexusFlat = Math.max(Number(mag.mods.nexusFlat || 22), 32);
      }
    }

    if (Array.isArray(data.events)) {
      // Garante que eventos reativos de mago só disparem após o prólogo de 10 ciclos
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

  const CHAOS_ROLLS = [
    {
      name: "Chama Targerian",
      apply: (combat) => {
        const e = combat.enemy;
        const dmg = Math.max(14, Math.round((e.hpMax || 160) * 0.1));
        e.hp = Math.max(1, (e.hp || 1) - dmg);
        combat.pendingEnemyArrow = Math.max(-3, (Number(combat.pendingEnemyArrow) || 0) - 1);
        return `🔥 Chama Targerian: -${dmg} HP direto no inimigo e -1▼ postura!`;
      }
    },
    {
      name: "Estagnação Stark",
      apply: (combat) => {
        combat.pendingEnemyArrow = Math.max(-3, (Number(combat.pendingEnemyArrow) || 0) - 2);
        return "❄️ Estagnação Stark: inimigo congelado com -2▼ postura nesta rodada!";
      }
    },
    {
      name: "Miragem Lennister",
      apply: (combat) => {
        const p = combat.player;
        const shield = Math.max(16, Math.round((p.hpMax || 160) * 0.12));
        p.barrier = (Number(p.barrier) || 0) + shield;
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 1);
        return `🎭 Miragem Lennister: +${shield} Barreira e +1▲ postura!`;
      }
    },
    {
      name: "Surto Baratheon",
      apply: (combat) => {
        const p = combat.player;
        p.nexus = Math.min(p.nexusMax || 120, (p.nexus || 0) + 18);
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 2);
        return "⚡ Surto Baratheon: +18 NX imediato e +2▲ postura nesta rodada!";
      }
    },
    {
      name: "Sifão de Patonildo",
      apply: (combat) => {
        const p = combat.player;
        const e = combat.enemy;
        const heal = Math.max(14, Math.round((p.hpMax || 160) * 0.12));
        p.hp = Math.min(p.hpMax || 160, (p.hp || 0) + heal);
        e.nexus = Math.max(0, (e.nexus || 0) - 14);
        return `🦆 Sifão de Patonildo: +${heal} HP recuperado e -14 NX drenados do inimigo!`;
      }
    },
    {
      name: "Selo Celeste de Lilly",
      apply: (combat) => {
        const p = combat.player;
        p.nexus = Math.min(p.nexusMax || 120, (p.nexus || 0) + 14);
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 1);
        combat.pendingEnemyArrow = Math.max(-3, (Number(combat.pendingEnemyArrow) || 0) - 1);
        return "✨ Selo Celeste de Lilly: +14 NX, +1▲ para você e -1▼ no inimigo!";
      }
    },
    {
      name: "Ruptura Instável",
      apply: (combat) => {
        const p = combat.player;
        const e = combat.enemy;
        const dmg = Math.max(18, Math.round((e.hpMax || 160) * 0.13));
        const recoil = Math.max(6, Math.round((p.hpMax || 160) * 0.05));
        e.hp = Math.max(1, (e.hp || 1) - dmg);
        p.hp = Math.max(1, (p.hp || 1) - recoil);
        return `💥 Ruptura Instável: -${dmg} HP no inimigo (recuo de -${recoil} HP em você)!`;
      }
    }
  ];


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

  function registerMageBonusAction() {
    const CC = window.MVLife?.CombatCore;
    if (!CC || typeof CC.registerBonusAction !== "function") return;

    CC.registerBonusAction({
      id: "mag_caos",
      icon: "🌀",
      label: "Caos",
      costMana: 15,
      cooldown: 2,
      desc: "Exclusivo Mago: conjura uma Magia Única aleatória (sorteio de efeito único exibido no turno).",
      isUnlocked: (run) => isMage(run),
      execute: (combat) => {
        const rolled = CHAOS_ROLLS[Math.floor(Math.random() * CHAOS_ROLLS.length)];
        const detail = rolled.apply(combat);
        combat.lastChaosRoll = detail;
        if (Array.isArray(combat.pendingPlayerEffects)) {
          combat.pendingPlayerEffects.push({
            name: "Caos: " + rolled.name,
            effectType: "buff",
            source: "Magia Única",
            context: detail
          });
        }
        return `🌀 [CAOS • Sorteado: ${rolled.name}] ${detail}`;
      }
    });

    if (!CC._mageBonusWrapped && typeof CC.getAvailableBonusActions === "function") {
      CC._mageBonusWrapped = true;
      const origGet = CC.getAvailableBonusActions;
      CC.getAvailableBonusActions = function (run) {
        const list = origGet.apply(this, arguments);
        if (!isMage(run)) return list;
        if (list.some((a) => a && a.id === "mag_caos")) return list;
        const magDef = {
          id: "mag_caos",
          icon: "🌀",
          label: "Caos",
          costMana: 15,
          cooldown: 2,
          desc: "Exclusivo Mago: conjura uma Magia Única aleatória (sorteio de efeito único exibido no turno)."
        };
        return [magDef, ...list.slice(0, 3)];
      };
    }
    if (!CC._mageRenderWrapped && typeof CC.renderBonusActionsHtml === "function") {
      CC._mageRenderWrapped = true;
      const origRender = CC.renderBonusActionsHtml;
      CC.renderBonusActionsHtml = function (combat, run, player) {
        ensureTechBattleLabels(run);
        const html = origRender.apply(this, arguments);
        if (!combat || !isMage(run)) return html;
        if (html.includes('data-core-bonus="mag_caos"')) return html;
        const cd = Number(combat.actionCooldowns?.mag_caos || 0);
        const usedTurn = Boolean(combat.usedFreeThisTurn || combat.bonusActionUsedTurn === combat.turn);
        const curMana = Number(combat.masterMana ?? player?.nexusMax ?? 100);
        const dis = usedTurn || cd > 0 || curMana < 15;
        const statusTxt = cd > 0 ? `CD ${cd}t` : "15 Mana";
        const btn =
          `<button type="button" class="cb-act-btn" data-core-bonus="mag_caos" ${dis ? "disabled" : ""}>` +
          `<div class="cb-act-top"><strong>🌀 Caos</strong><span class="cb-tag cost">${statusTxt}</span></div>` +
          `<div class="cb-act-desc">Exclusivo Mago: conjura uma Magia Única aleatória (sorteio de efeito único exibido no turno).</div>` +
          `</button>`;
        return btn + html;
      };
    }
  }

  function wrapMagePve() {
    const PvE = window.MVLife?.PvE;
    if (!PvE || PvE._magePveWrapped) return;
    PvE._magePveWrapped = true;

    const origHtml = PvE.buildPveCombatHtml;
    const origStep = PvE.stepPveTurn;

    PvE.buildPveCombatHtml = function (state) {
      let html = origHtml.apply(this, arguments);
      if (html && isMage(state) && state?.activePve && !state.activePve.finished) {
        const anchor = "data-pve-act=\"basic\">⚔️ Ataque Básico (Alvo)</button>";
        if (html.includes(anchor) && !html.includes("data-pve-act=\"chaotic_attack\"")) {
          const btn = "<button type=\"button\" class=\"btn btn-purple\" data-pve-act=\"chaotic_attack\" title=\"Dispara um ataque com uma Habilidade Ativa aleatória do Multiverso!\">🌀 Ataque Caótico (Aleatório)</button>";
          html = html.replace(anchor, anchor + "\n            " + btn);
        }
      }
      return html;
    };

    PvE.stepPveTurn = function (state, action) {
      if (action === "chaotic_attack" && isMage(state) && state?.activePve) {
        const allActives = [
          ...(window.MVLife?._RULES?.actives || []),
          ...(window.MVLife?._ARSENAL_FINAL?.actives || [])
        ];
        const offensivePool = allActives.filter((a) => {
          if (!a || !a.name) return false;
          const hasDmg = Number(a.bonusPg || 0) > 0 || Number(a.mult || 0) > 0;
          const isPureSupport = /^(cura|regenera|bênção|bencao|barreira|escudo|energia reversa)/i.test(a.name) && !hasDmg;
          return hasDmg && !isPureSupport;
        });
        const pool = offensivePool.length ? offensivePool : allActives.filter((a) => a && a.name && !a.healPct);

        const targetIdx = arguments.length >= 4 && arguments[3] !== undefined && arguments[3] !== null
          ? Number(arguments[3])
          : Number(state.activePve.targetIdx || 0);

        if (pool.length) {
          const picked = pool[Math.floor(Math.random() * pool.length)];
          const rawCost = Number(picked.cost || 10);
          const curNx = Number(state.fighter?.nexus || 0);
          const chaosCost = Math.min(12, Math.max(6, rawCost));
          const targetEnemy = state.activePve.enemies?.[targetIdx]?.alive
            ? state.activePve.enemies[targetIdx]
            : (state.activePve.enemies || []).find((en) => en && en.alive && en.hp > 0);
          const hpBefore = Number(targetEnemy?.hp || 0);

          if (curNx < 6) {
            const res = origStep.apply(this, [state, "basic", -1, targetIdx]);
            if (Array.isArray(state.activePve?.logs)) {
              state.activePve.logs.unshift("⚠️ [Ataque Caótico] Nexus insuficiente (< 6 NX). Executando Ataque Básico.");
            }
            return res;
          }

          const chaosSkill = {
            ...picked,
            cost: Math.min(chaosCost, curNx),
            bonusPg: Number(picked.bonusPg || 0) > 0 ? Number(picked.bonusPg) : Math.max(14, Math.round((Number(state.fighter?.pg || 40)) * Math.max(0.25, (Number(picked.mult || 1.2) - 1))))
          };
          state.acquiredActives = Array.isArray(state.acquiredActives) ? state.acquiredActives : [];
          const tmpIdx = state.acquiredActives.length;
          state.acquiredActives.push(chaosSkill);
          let res;
          try {
            res = origStep.apply(this, [state, "active", tmpIdx, targetIdx]);
          } finally {
            state.acquiredActives.splice(tmpIdx, 1);
          }
          const hpAfter = Number(targetEnemy?.hp || 0);
          const dealt = Math.max(0, hpBefore - hpAfter);
          if (Array.isArray(state.activePve?.logs)) {
            state.activePve.logs.unshift(`🌀 [Ataque Caótico] Magia Única: ${chaosSkill.name} (-${dealt} HP • -${chaosSkill.cost} NX)!`);
          }
          return res;
        }
        return origStep.apply(this, [state, "basic", -1, targetIdx]);
      }
      return origStep.apply(this, arguments);
    };
  }

  function wrapMagePrologue() {
    const Pro = window.MVLife?.Prologue;
    if (Pro && !Pro._magePrologueWrapped) {
      Pro._magePrologueWrapped = true;
      const origBuild = Pro.buildEvent;

      // Mantém ciclos 1–6 originais intactos e apenas atualiza o indicador visual para /10
      Pro.buildEvent = function (state) {
        const ev = origBuild.apply(this, arguments);
        const cyc = Number(state?.cycle || 1);
        if (ev && isMage(state) && cyc >= 1 && cyc <= 6) {
          ev.prologueTotal = 10;
          if (typeof ev.title === "string") {
            ev.title = ev.title.replace(/(\d+)\s*\/\s*6\b/, "$1/10");
          }
        }
        return ev;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._mageRunWrapped) {
      Run._mageRunWrapped = true;
      const origStep = Run.stepCycle;
      const origResolve = Run.resolveCycleEvent;

      if (typeof origStep === "function") {
        Run.stepCycle = function (state) {
          if (
            state &&
            isMage(state) &&
            !state.pendingEvent &&
            !state.prologue?.extDone &&
            state.cycle >= 7 &&
            state.cycle <= 10 &&
            (state.prologue?.extPending || state.prologue?.magNextNode)
          ) {
            const ev = buildMageExtEvent(state);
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
          const isExtMag = Boolean(prevPending?._isOriginExt && prevPending?._originExtId === "mago");

          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (!target || !isMage(target)) return res;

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
              text: "🔗 [Transição de Origem] Seu prólogo padrão foi registrado — iniciando a etapa na Academia da Ilha dos Magos (7/10 a 10/10).",
              chips: ["Prólogo 6/10", "Continua p/ Mago"]
            });
            if (typeof Run.saveRun === "function") Run.saveRun(target);
            return res;
          }

          if (isExtMag && picked) {
            const act = picked.prologueAction || {};
            target.prologue = target.prologue || {};
            target.prologue.profile = target.prologue.profile || {};
            target.stats = target.stats || {};

            if (act.magNextNode) target.prologue.magNextNode = act.magNextNode;
            if (Array.isArray(act.addTags) && act.addTags.length) applyFlags(target, act.addTags);
            if (Array.isArray(picked.setFlags) && picked.setFlags.length) applyFlags(target, picked.setFlags);

            // Aplica o pequeno bônus de continuidade uma única vez na ponte (Ciclo 7)
            if (act.isExtBridge && !target.prologue.stdBonusApplied) {
              target.prologue.stdBonusApplied = true;
              const bridge = buildMageBridge(target.prologue.stdSummary, resolveLocName(target));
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

            // Formatura final (Ciclo 10/10)
            if (act.finishExtPrologue) {
              if (!target.prologue.stdBackgroundTitle && target.prologue.profile.backgroundTitle) {
                target.prologue.stdBackgroundTitle = target.prologue.profile.backgroundTitle;
              }
              if (act.magBackgroundTitle) {
                target.prologue.profile.backgroundTitle = act.magBackgroundTitle;
              }
              target.prologue.extPending = false;
              target.prologue.extDone = true;
              target.prologue.done = true;
              target.chronicle = target.chronicle || [];
              target.chronicle.push({
                cycle: prevCycle,
                text: `🏁 [Prólogo 10/10 Concluído] Formatura na Ilha dos Magos: ${act.magBackgroundTitle || "Mago"}.`,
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
    registerMageBonusAction();
    wrapMagePve();
    wrapMagePrologue();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/pack-magos.json?v=3.0.6")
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

  window.MVLife.PackMagos = { init, applyPackData, buildMageExtEvent, captureStdSummary };
})();
