(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_HUMANOS_LOADED) return;
  window.MVLife._PACK_HUMANOS_LOADED = true;

  let PACK = window.MVLife._PACK_HUMANOS || null;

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

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_HUMANOS = data;

    // 1) Injeta Arsenal Humano no catálogo unificado e nas regras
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

      // Rework da origem Humano (sem alterar rules.json)
      if (data.originRework && Array.isArray(rules.origins)) {
        const hum = rules.origins.find((o) => o && o.id === "humano");
        if (hum) {
          hum.passive = data.originRework.passive || hum.passive;
          hum.effectText = data.originRework.effectText || hum.effectText;
          hum.hooks = data.originRework.hooks || hum.hooks;
        }
      }
    }

    // 2) Injeta Eventos Reativos exclusivos de Humano
    if (Array.isArray(data.events)) {
      if (Array.isArray(window.MVLife._EVENTOS_FINAL)) {
        addUniqueById(window.MVLife._EVENTOS_FINAL, data.events);
      } else if (window.MVLife._EVENTOS_FINAL && Array.isArray(window.MVLife._EVENTOS_FINAL.events)) {
        addUniqueById(window.MVLife._EVENTOS_FINAL.events, data.events);
      }
      if (typeof window.MVLife?.EventDirector?.registerEvents === "function") {
        window.MVLife.EventDirector.registerEvents(data.events);
      }
    }
  }

  // 3) Registra Ação Livre Exclusiva de Humano: "Pagar Alguém" (20 Uni -> -2▼ no inimigo)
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
      isUnlocked: (run) => String(run?.originId || "").toLowerCase() === "humano",
      execute: (combat, run) => {
        const st = run || window.MVLife?._ACTIVE_RUN;
        const curUni = Number(st?.stats?.unidades || 0);
        if (curUni < 20) {
          // Devolve o uso do turno/cooldown se não houver Unidades suficientes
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

    // Garante que "Pagar Alguém" sempre apareça nos 4 slots do Humano
    if (!CC._humanBonusWrapped && typeof CC.getAvailableBonusActions === "function") {
      CC._humanBonusWrapped = true;
      const origGet = CC.getAvailableBonusActions;
      CC.getAvailableBonusActions = function (run) {
        const list = origGet.apply(this, arguments);
        if (String(run?.originId || "").toLowerCase() !== "humano") return list;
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
  }

  // 4) Prólogo Exclusivo do Humano (4 ciclos ramificados -> 16 desfechos)
  function wrapHumanPrologue() {
    const Pro = window.MVLife?.Prologue;
    if (!Pro || Pro._humanPrologueWrapped) return;
    Pro._humanPrologueWrapped = true;

    const origBuild = Pro.buildEvent;
    const origApply = Pro.applyChoiceHook;

    Pro.buildEvent = function (state, rules, expansionData) {
      if (!PACK || !PACK.prologue || String(state?.originId || "").toLowerCase() !== "humano") {
        return origBuild.apply(this, arguments);
      }
      const cyc = Number(state.cycle || 1);
      if (cyc < 1 || cyc > 4 || state?.prologue?.done) {
        return origBuild.apply(this, arguments);
      }

      const locName = state.locationName || state.locationId || "sua região";
      const fmt = (txt) => String(txt || "").replace(/\{LOCAL\}/g, locName);

      if (cyc === 1) {
        const node = PACK.prologue.cycle1;
        return {
          id: node.id,
          title: node.title,
          isPrologue: true,
          prologueStep: 1,
          prologueTotal: 4,
          renderedText: fmt(node.text),
          choices: node.choices.map((ch) => ({
            ...ch,
            prologueAction: { humNextNode: ch.nextNode, addTags: ch.setFlags || [] }
          }))
        };
      }

      const nextId = state?.prologue?.humNextNode;
      if (cyc === 2 && PACK.prologue.cycle2[nextId]) {
        const node = PACK.prologue.cycle2[nextId];
        return {
          id: node.id,
          title: node.title,
          isPrologue: true,
          prologueStep: 2,
          prologueTotal: 4,
          renderedText: fmt(node.text),
          choices: node.choices.map((ch) => ({
            ...ch,
            prologueAction: { humNextNode: ch.nextNode, addTags: ch.setFlags || [] }
          }))
        };
      }

      if (cyc === 3 && PACK.prologue.cycle3[nextId]) {
        const node = PACK.prologue.cycle3[nextId];
        return {
          id: node.id,
          title: node.title,
          isPrologue: true,
          prologueStep: 3,
          prologueTotal: 4,
          renderedText: fmt(node.text),
          choices: node.choices.map((ch) => ({
            ...ch,
            prologueAction: { humNextNode: ch.nextNode, addTags: ch.setFlags || [] }
          }))
        };
      }

      if (cyc === 4) {
        const node = PACK.prologue.cycle4[nextId] || PACK.prologue.cycle4.hum_pro_4_01;
        return {
          id: node.id,
          title: node.title,
          isPrologue: true,
          prologueStep: 4,
          prologueTotal: 4,
          renderedText: fmt(node.text),
          choices: [
            {
              label: "✨ Consolidar Legado: " + node.backgroundTitle + " (Receber Equipamento Inicial)",
              effects: node.effects || {},
              setFlags: node.setFlags || [],
              log: fmt(node.log),
              prologueAction: {
                finishPrologue: true,
                humBackgroundTitle: node.backgroundTitle,
                humGrantItemId: node.grantItemId,
                addTags: node.setFlags || []
              }
            }
          ]
        };
      }

      return origBuild.apply(this, arguments);
    };

    Pro.applyChoiceHook = function (state, ch) {
      const act = ch && ch.prologueAction;
      if (act && state && String(state.originId || "").toLowerCase() === "humano") {
        state.prologue = state.prologue || { universe: null, style: null, done: false };
        if (act.humNextNode) state.prologue.humNextNode = act.humNextNode;
        if (act.humBackgroundTitle) {
          state.prologue.profile = state.prologue.profile || {};
          state.prologue.profile.backgroundTitle = act.humBackgroundTitle;
        }
        if (act.humGrantItemId && PACK?.arsenal?.items) {
          const item = PACK.arsenal.items.find((it) => it.id === act.humGrantItemId);
          if (item) {
            state.acquiredItems = state.acquiredItems || [];
            if (!state.acquiredItems.some((x) => x && x.id === item.id)) {
              state.acquiredItems.push({ ...item });
            }
          }
        }
      }
      return origApply ? origApply.apply(this, arguments) : null;
    };
  }

  function init() {
    registerHumanBonusAction();
    wrapHumanPrologue();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/pack-humanos.json?v=3.0.4")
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

  window.MVLife.PackHumanos = { init, applyPackData };
})();
