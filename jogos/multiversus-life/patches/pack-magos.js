(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_MAGOS_LOADED) return;
  window.MVLife._PACK_MAGOS_LOADED = true;

  let PACK = window.MVLife._PACK_MAGOS || null;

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

  // 1) Ação Bônus Exclusiva do Mago (1v1): "Caos" (Magia Única aleatória)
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
      isUnlocked: (run) => String(run?.originId || "").toLowerCase() === "mago",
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
        if (String(run?.originId || "").toLowerCase() !== "mago") return list;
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
  }

  // 2) Botão "🌀 Ataque Caótico" no PvE (ataca sorteando uma Habilidade Ativa aleatória)
  function wrapMagePve() {
    const PvE = window.MVLife?.PvE;
    if (!PvE || PvE._magePveWrapped) return;
    PvE._magePveWrapped = true;

    const origHtml = PvE.buildPveCombatHtml;
    const origStep = PvE.stepPveTurn;

    PvE.buildPveCombatHtml = function (state) {
      let html = origHtml.apply(this, arguments);
      if (html && String(state?.originId || "").toLowerCase() === "mago" && state?.activePve && !state.activePve.finished) {
        const anchor = "data-pve-act=\"basic\">⚔️ Ataque Básico (Alvo)</button>";
        if (html.includes(anchor) && !html.includes("data-pve-act=\"chaotic_attack\"")) {
          const btn = "<button type=\"button\" class=\"btn btn-purple\" data-pve-act=\"chaotic_attack\" title=\"Dispara um ataque com uma Habilidade Ativa aleatória do Multiverso!\">🌀 Ataque Caótico (Aleatório)</button>";
          html = html.replace(anchor, anchor + "\n            " + btn);
        }
      }
      return html;
    };

    PvE.stepPveTurn = function (state, action) {
      if (action === "chaotic_attack" && String(state?.originId || "").toLowerCase() === "mago" && state?.activePve) {
        const pool = [
          ...(window.MVLife?._RULES?.actives || []),
          ...(window.MVLife?._ARSENAL_FINAL?.actives || [])
        ].filter((a) => a && a.name);

        if (pool.length) {
          const picked = pool[Math.floor(Math.random() * pool.length)];
          const chaosSkill = { ...picked, cost: Math.min(12, Number(picked.cost || 10)) };
          state.acquiredActives = Array.isArray(state.acquiredActives) ? state.acquiredActives : [];
          const tmpIdx = state.acquiredActives.length;
          state.acquiredActives.push(chaosSkill);
          if (state.fighter && (state.fighter.nexus || 0) < chaosSkill.cost) {
            state.fighter.nexus = chaosSkill.cost;
          }
          const restArgs = Array.prototype.slice.call(arguments, 2);
          const res = origStep.apply(this, [state, "active:" + tmpIdx, ...restArgs]);
          state.acquiredActives.splice(tmpIdx, 1);
          if (Array.isArray(state.activePve?.logs)) {
            state.activePve.logs.unshift(`🌀 [Ataque Caótico] Magia Única sorteada: ${chaosSkill.name}!`);
          }
          return res;
        }
        const restArgs = Array.prototype.slice.call(arguments, 2);
        return origStep.apply(this, [state, "basic", ...restArgs]);
      }
      return origStep.apply(this, arguments);
    };
  }

  // 3) Prólogo Exclusivo do Mago (4 Anos na Academia da Ilha dos Magos -> 16 Finais)
  function wrapMagePrologue() {
    const Pro = window.MVLife?.Prologue;
    if (!Pro || Pro._magePrologueWrapped) return;
    Pro._magePrologueWrapped = true;

    const origBuild = Pro.buildEvent;
    const origApply = Pro.applyChoiceHook;

    Pro.buildEvent = function (state) {
      if (!PACK || !PACK.prologue || String(state?.originId || "").toLowerCase() !== "mago") {
        return origBuild.apply(this, arguments);
      }
      const cyc = Number(state.cycle || 1);
      if (cyc < 1 || cyc > 4 || state?.prologue?.done) {
        return origBuild.apply(this, arguments);
      }

      if (cyc === 1) {
        const node = PACK.prologue.cycle1;
        return {
          id: node.id,
          title: node.title,
          isPrologue: true,
          prologueStep: 1,
          prologueTotal: 4,
          renderedText: node.text,
          choices: node.choices.map((ch) => ({
            ...ch,
            prologueAction: { magNextNode: ch.nextNode, addTags: ch.setFlags || [] }
          }))
        };
      }

      const nextId = state?.prologue?.magNextNode;
      if (cyc === 2 && PACK.prologue.cycle2[nextId]) {
        const node = PACK.prologue.cycle2[nextId];
        return {
          id: node.id,
          title: node.title,
          isPrologue: true,
          prologueStep: 2,
          prologueTotal: 4,
          renderedText: node.text,
          choices: node.choices.map((ch) => ({
            ...ch,
            prologueAction: { magNextNode: ch.nextNode, addTags: ch.setFlags || [] }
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
          renderedText: node.text,
          choices: node.choices.map((ch) => ({
            ...ch,
            prologueAction: { magNextNode: ch.nextNode, addTags: ch.setFlags || [] }
          }))
        };
      }

      if (cyc === 4) {
        const node = PACK.prologue.cycle4[nextId] || PACK.prologue.cycle4.mag_pro_4_01;
        return {
          id: node.id,
          title: node.title,
          isPrologue: true,
          prologueStep: 4,
          prologueTotal: 4,
          renderedText: node.text,
          choices: [
            {
              label: "🎓 Formar-se na Academia: " + node.backgroundTitle,
              effects: node.effects || {},
              setFlags: node.setFlags || [],
              log: node.log,
              prologueAction: {
                finishPrologue: true,
                magBackgroundTitle: node.backgroundTitle,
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
      if (act && state && String(state.originId || "").toLowerCase() === "mago") {
        state.prologue = state.prologue || { universe: null, style: null, done: false };
        if (act.magNextNode) state.prologue.magNextNode = act.magNextNode;
        if (act.magBackgroundTitle) {
          state.prologue.profile = state.prologue.profile || {};
          state.prologue.profile.backgroundTitle = act.magBackgroundTitle;
        }
      }
      return origApply ? origApply.apply(this, arguments) : null;
    };
  }

  function init() {
    registerMageBonusAction();
    wrapMagePve();
    wrapMagePrologue();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/pack-magos.json?v=3.0.5")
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

  window.MVLife.PackMagos = { init, applyPackData };
})();
