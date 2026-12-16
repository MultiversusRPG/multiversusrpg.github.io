window.MVLife = window.MVLife || {};

window.MVLife.PacksLoader = (() => {
  let loadedPromise = null;

  async function fetchJsonSafe(url, fb) {
    try {
      const r = await fetch(url + "?v=" + Date.now());
      if (!r.ok) return fb;
      return await r.json();
    } catch (_) {
      return fb;
    }
  }

  function ensureLoaded(rules, expansionData) {
    if (!loadedPromise) {
      loadedPromise = Promise.all([
        fetchJsonSafe("./data/quests-pack-a.json", {}),
        fetchJsonSafe("./data/events-pack-c.json", {}),
        fetchJsonSafe("./data/arsenal-pack-d.json", {}),
        fetchJsonSafe("./data/pve-pack-h.json", {}),
        fetchJsonSafe("./data/community-destroyers.json", { destroyers: [] }),
        fetchJsonSafe("./data/eventos-final.json", { events: [] }),
        fetchJsonSafe("./data/arsenal-final.json", { items: [], passives: [], actives: [], freeActions: [] })
      ]).then(([packA, packC, packD, packH, commDest, eventosFinal, arsenalFinal]) => {
        window.MVLife._PACK_A = packA || {};
        window.MVLife._PACK_C = packC || {};
        window.MVLife._PACK_H = packH || {};
        window.MVLife._EVENTOS_FINAL = eventosFinal || { events: [] };
        window.MVLife._ARSENAL_FINAL = arsenalFinal || { items: [], passives: [], actives: [], freeActions: [] };
        window.MVLife._COMM_DESTROYERS = Array.isArray(commDest?.destroyers) ? commDest.destroyers : [];
        if (window.MVLife?.SystemEffects?.mergeArsenalFinal) {
          window.MVLife.SystemEffects.mergeArsenalFinal(rules, expansionData, window.MVLife._ARSENAL_FINAL);
        }
        window.MVLife._PACK_D = window.MVLife?.Arsenal?.mergePackD
          ? window.MVLife.Arsenal.mergePackD(rules, expansionData, packD || {})
          : (packD || {});
        return true;
      });
    } else if (rules && window.MVLife._PACK_D && window.MVLife?.Arsenal?.mergePackD) {
      window.MVLife.Arsenal.mergePackD(rules, expansionData, window.MVLife._PACK_D);
    }
    return loadedPromise;
  }

  return { ensureLoaded };
})();
