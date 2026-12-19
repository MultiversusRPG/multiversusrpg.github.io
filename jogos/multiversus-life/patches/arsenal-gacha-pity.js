(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._ARSENAL_GACHA_PITY_LOADED) return;
  window.MVLife._ARSENAL_GACHA_PITY_LOADED = true;

  let PACK_D = window.MVLife._PACK_D || null;

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function dedupeById(list) {
    const seen = new Set();
    const out = [];
    for (const x of list || []) {
      if (!x || !x.id || seen.has(x.id)) continue;
      seen.add(x.id);
      out.push(x);
    }
    return out;
  }

  // Unifica TODOS os catálogos (rules + arsenal-final + arsenal-pack-d + expansion-pack)
  function getUnifiedPools() {
    const rules = window.MVLife._RULES || {};
    const af = window.MVLife._ARSENAL_FINAL || {};
    const exp = window.MVLife._EXPANSION || {};
    const pd = PACK_D || window.MVLife._PACK_D || {};

    const actives = dedupeById([
      ...(rules.actives || []),
      ...(af.actives || []),
      ...(pd.actives || []),
      ...(exp.animeActives || [])
    ]);
    const passives = dedupeById([
      ...(rules.passives || []),
      ...(af.passives || []),
      ...(pd.passives || []),
      ...(exp.animePassives || [])
    ]);
    const items = dedupeById([
      ...(exp.items || []),
      ...(af.items || []),
      ...(pd.items || [])
    ]);
    return { actives, passives, items };
  }

  // Injeta itens/habilidades faltantes nos arrays base para que claimSearch do core reconheça 100% dos IDs
  function syncUnifiedIntoCorePools() {
    const pools = getUnifiedPools();
    if (window.MVLife._RULES) {
      window.MVLife._RULES.actives = pools.actives;
      window.MVLife._RULES.passives = pools.passives;
    }
    if (window.MVLife._EXPANSION) {
      window.MVLife._EXPANSION.items = pools.items;
    }
    return pools;
  }

  function countPlayerArsenal(state) {
    return (
      (state?.acquiredPassives?.length || 0) +
      (state?.acquiredActives?.length || 0) +
      (state?.acquiredItems?.length || 0) +
      (state?.techniques?.length || 0)
    );
  }

  function grantArsenalReward(state, reward) {
    if (!state || !reward) return;
    const pools = getUnifiedPools();
    state.acquiredPassives = state.acquiredPassives || [];
    state.acquiredActives = state.acquiredActives || [];
    state.acquiredItems = state.acquiredItems || [];

    if (reward.kind === "passive") {
      const obj = pools.passives.find((p) => p.id === reward.id);
      if (obj && !state.acquiredPassives.some((x) => x.id === obj.id)) {
        state.acquiredPassives.push({ ...obj });
      }
    } else if (reward.kind === "active") {
      const obj = pools.actives.find((a) => a.id === reward.id);
      if (obj && !state.acquiredActives.some((x) => x.id === obj.id)) {
        state.acquiredActives.push({ ...obj });
      }
    } else if (reward.kind === "item") {
      const obj = pools.items.find((i) => i.id === reward.id);
      if (obj && !state.acquiredItems.some((x) => x.id === obj.id)) {
        const norm = { ...obj, rpText: obj.rpText || obj.rpDesc || obj.desc || "", effectText: obj.effectText || obj.desc || "", hooks: obj.hooks || {} };
        state.acquiredItems.push(norm);
        if (state.fighter) {
          if (norm.pg) state.fighter.pg = Number(state.fighter.pg || 55) + Number(norm.pg);
          if (norm.hp) { state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(norm.hp); state.fighter.hp = Number(state.fighter.hp || 180) + Number(norm.hp); }
          if (norm.def) state.fighter.defense = Number(state.fighter.defense || 8) + Number(norm.def);
          if (norm.nx) { state.fighter.nexusMax = Number(state.fighter.nexusMax || 90) + Number(norm.nx); state.fighter.nexus = Number(state.fighter.nexus || 90) + Number(norm.nx); }
        }
      }
    }
    state.arsenalPity = { cyclesWithoutGain: 0, lastTotalCount: countPlayerArsenal(state) };
  }

  // Constrói Evento Reativo de Pity (escolha real entre 1 Passiva, 1 Ativa e 1 Item do catálogo unificado)
  function buildPityArsenalEvent(state) {
    const pools = syncUnifiedIntoCorePools();
    const ownedP = new Set((state.acquiredPassives || []).map((x) => x.id));
    const ownedA = new Set((state.acquiredActives || []).map((x) => x.id));
    const ownedI = new Set((state.acquiredItems || []).map((x) => x.id));

    const candP = shuffle(pools.passives.filter((p) => !ownedP.has(p.id)))[0];
    const candA = shuffle(pools.actives.filter((a) => !ownedA.has(a.id)))[0];
    const candI = shuffle(pools.items.filter((i) => !ownedI.has(i.id)))[0];

    const choices = [];
    if (candP) {
      choices.push({
        label: `✨ Despertar Passiva: ${candP.name} (Rank ${candP.rarity || candP.rank || "B"})`,
        _arsenalPityReward: { kind: "passive", id: candP.id },
        effects: { vontade: 3 },
        log: `Você consolidou a nova Passiva ${candP.name}!`
      });
    }
    if (candA) {
      choices.push({
        label: `⚡ Dominar Habilidade Ativa: ${candA.name} (Rank ${candA.rarity || candA.rank || "B"})`,
        _arsenalPityReward: { kind: "active", id: candA.id },
        effects: { experiencia: 3 },
        log: `Você aprendeu a Habilidade Ativa ${candA.name}!`
      });
    }
    if (candI) {
      choices.push({
        label: `🎒 Adquirir Relíquia: ${candI.name} (Rank ${candI.rarity || "B"})`,
        _arsenalPityReward: { kind: "item", id: candI.id },
        effects: { experiencia: 2 },
        log: `Você equipou a relíquia ${candI.name}!`
      });
    }
    if (!choices.length) return null;

    return {
      id: `ev_arsenal_pity_${state.cycle || 12}`,
      category: "general",
      _isArsenalPity: true,
      npcName: "✨ DESPERTAR DE ARSENAL (Garantia Progressiva)",
      renderedText: "Sua jornada pelos ciclos acumulou experiência suficiente para um salto real de poder. Diante de uma oportunidade rara — entre um mentor errante, um lampejo de combate e um cofre esquecido — qual legado você escolhe incorporar agora?",
      choices
    };
  }

  // Melhora o Gacha de 100% do Procurar Mestre / Procurar Itens para sortear do catálogo completo
  function upgradeSearchGachaEvent(state, ev) {
    if (!ev || ev._gachaUpgraded || !String(ev.id || "").startsWith("ev_search_100_")) return;
    ev._gachaUpgraded = true;
    const pools = syncUnifiedIntoCorePools();
    const isMaster = String(ev.id).includes("master");

    if (isMaster) {
      const ownedA = new Set((state.acquiredActives || []).map((x) => x.id));
      const ownedP = new Set((state.acquiredPassives || []).map((x) => x.id));
      const pickedA = shuffle(pools.actives.filter((a) => !ownedA.has(a.id))).slice(0, 3);
      const pickedP = shuffle(pools.passives.filter((p) => !ownedP.has(p.id))).slice(0, 2);
      const opts = [
        ...pickedA.map((a) => ({ label: `⚡ Ativa: ${a.name} (Rank ${a.rarity || a.rank || "B"})`, claimSearch: { kind: "master", sub: "active", id: a.id }, log: `Você dominou a habilidade ativa ${a.name}!` })),
        ...pickedP.map((p) => ({ label: `✨ Passiva: ${p.name} (Rank ${p.rarity || p.rank || "B"})`, claimSearch: { kind: "master", sub: "passive", id: p.id }, log: `Você gravou a passiva ${p.name}!` }))
      ];
      if (opts.length) ev.choices = opts;
    } else {
      const ownedI = new Set((state.acquiredItems || []).map((x) => x.id));
      const pickedI = shuffle(pools.items.filter((i) => !ownedI.has(i.id))).slice(0, 5);
      const opts = pickedI.map((it) => ({
        label: `🎒 ${it.name} (Rank ${it.rarity || "B"}) — ${String(it.effectText || it.desc || "Equipamento raro").slice(0, 52)}`,
        claimSearch: { kind: "item", id: it.id },
        log: `Relíquia conquistada no Gacha de Arsenal: ${it.name}!`
      }));
      if (opts.length) ev.choices = opts;
    }
  }

  function installWrappers() {
    const Run = window.MVLife?.Run;
    if (!Run || Run._arsenalPityWrapped) return;
    Run._arsenalPityWrapped = true;

    if (typeof Run.stepCycle === "function") {
      const origStep = Run.stepCycle;
      Run.stepCycle = function (state) {
        syncUnifiedIntoCorePools();
        if (state && (state.prologue?.done || Number(state.cycle || 0) >= 11) && !state.pendingEvent) {
          const totalNow = countPlayerArsenal(state);
          state.arsenalPity = state.arsenalPity || { cyclesWithoutGain: 0, lastTotalCount: totalNow };
          if (totalNow > state.arsenalPity.lastTotalCount) {
            state.arsenalPity.cyclesWithoutGain = 0;
            state.arsenalPity.lastTotalCount = totalNow;
          } else {
            state.arsenalPity.cyclesWithoutGain += 1;
          }

          // Curva de Pity: 2 ciclos = 25%, 3 = 55%, 4 = 80%, 5+ = 100% garantido
          const miss = state.arsenalPity.cyclesWithoutGain;
          const chance = miss >= 5 ? 1.0 : miss === 4 ? 0.8 : miss === 3 ? 0.55 : miss === 2 ? 0.25 : 0;
          if (chance > 0 && Math.random() < chance) {
            const pityEv = buildPityArsenalEvent(state);
            if (pityEv) {
              state.pendingEvent = pityEv;
              state.arsenalPity.cyclesWithoutGain = 0;
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }
          }
        }

        const res = origStep.apply(this, arguments);
        const target = (res && typeof res === "object") ? res : state;
        if (target?.pendingEvent) upgradeSearchGachaEvent(target, target.pendingEvent);
        return res;
      };
    }

    if (typeof Run.resolveCycleEvent === "function") {
      const origResolve = Run.resolveCycleEvent;
      Run.resolveCycleEvent = function (state, choiceIdx) {
        const picked = state?.pendingEvent?.choices?.[choiceIdx];
        const res = origResolve.apply(this, arguments);
        const target = (res && typeof res === "object") ? res : state;
        if (target && picked?._arsenalPityReward) {
          grantArsenalReward(target, picked._arsenalPityReward);
          if (typeof Run.saveRun === "function") Run.saveRun(target);
        }
        return res;
      };
    }
  }

  function init() {
    installWrappers();
    syncUnifiedIntoCorePools();
    if (!PACK_D && typeof fetch === "function") {
      fetch("./data/arsenal-pack-d.json?v=3.4.1")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) {
            PACK_D = d;
            window.MVLife._PACK_D = d;
            syncUnifiedIntoCorePools();
          }
        })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 500);
  }

  window.MVLife.ArsenalGachaPity = {
    init,
    getUnifiedPools,
    syncUnifiedIntoCorePools,
    buildPityArsenalEvent,
    grantArsenalReward,
    upgradeSearchGachaEvent
  };
})();
