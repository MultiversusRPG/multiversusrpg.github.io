window.MVLife = window.MVLife || {};

window.MVLife.Map = (() => {
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // Sorteia 9 áreas únicas da database e posiciona numa linha (slots 0..8)
  function drawNineAreas(areasData) {
    const pool = areasData?.areas || [];
    const chosen = shuffle(pool).slice(0, Math.min(9, pool.length));
    return chosen.map((a, idx) => ({
      ...a,
      slot: idx,
      collapsed: false
    }));
  }

  function getOpenAreas(mapAreas) {
    return (mapAreas || []).filter((a) => !a.collapsed);
  }

  function getAreaById(mapAreas, id) {
    return (mapAreas || []).find((a) => a.id === id) || null;
  }

  // Adjacência em linha considerando as áreas abertas (mapa de trás e mapa da frente)
  function getAdjacentAreas(mapAreas, currentAreaId) {
    const open = getOpenAreas(mapAreas);
    const idx = open.findIndex((a) => a.id === currentAreaId);
    if (idx === -1) return { prev: open[0] || null, next: open[1] || null, all: open.slice(0, 2) };
    const prev = idx > 0 ? open[idx - 1] : null;
    const next = idx < open.length - 1 ? open[idx + 1] : null;
    return { prev, next, all: [prev, next].filter(Boolean) };
  }

  // Confrontos só acontecem se estiver na mesma área ou adjacente (frente ou trás na linha)
  function areAdjacent(mapAreas, areaIdA, areaIdB) {
    if (!mapAreas?.length) return true;
    if (areaIdA === areaIdB) return true;
    const open = getOpenAreas(mapAreas);
    const iA = open.findIndex((a) => a.id === areaIdA);
    const iB = open.findIndex((a) => a.id === areaIdB);
    if (iA === -1 || iB === -1) return false;
    return Math.abs(iA - iB) <= 1;
  }

  // Se a área colapsar, encontra a área aberta mais próxima na linha
  function getNearestOpenArea(mapAreas, closedSlot) {
    const open = getOpenAreas(mapAreas);
    if (!open.length) return null;
    return open.slice().sort((a, b) => Math.abs(a.slot - closedSlot) - Math.abs(b.slot - closedSlot))[0];
  }

  // Colapsa 1 área aleatória proporcionalmente ao tempo total da aventura (garantindo que encolha até 1-2 áreas no Feast)
  function collapseStep(mapAreas, currentDay, totalDays) {
    /* CADENCE_14_DAYS */
    const _areas = arguments[0] || [];
    const _day = Number(arguments[1]) || 1;
    const _totalDays = Number(arguments[2]) || 14;
    if (_totalDays >= 12) {
      const collapseDays = [3, 5, 7, 9, 11, 12, 13];
      const openAreas = _areas.filter((a) => !a.collapsed);
      if (!collapseDays.includes(_day) || openAreas.length <= 2) {
        return { collapsedArea: null, fallbackArea: openAreas[0] || null };
      }
      const feastNames = Array.isArray(_areas._feastZones) ? _areas._feastZones : [];
      const candidates = openAreas.filter((a) => !feastNames.includes(a.name));
      const victim = candidates.length ? candidates[0] : openAreas[0];
      victim.collapsed = true;
      const remain = _areas.filter((a) => !a.collapsed);
      return { collapsedArea: victim, fallbackArea: remain[0] || null };
    }

    const open = getOpenAreas(mapAreas);
    if (open.length <= 1) return { collapsedArea: null, fallbackArea: open[0] || null };

    const remainingDays = Math.max(1, totalDays - currentDay + 1);
    const needToClose = open.length - 1;
    // Fecha se a proporção exigir fechamento neste dia
    const shouldClose = needToClose >= remainingDays || Math.random() < (needToClose / remainingDays);
    if (!shouldClose) return { collapsedArea: null, fallbackArea: null };

    const victim = open[Math.floor(Math.random() * open.length)];
    victim.collapsed = true;
    const fallback = getNearestOpenArea(mapAreas, victim.slot);
    return { collapsedArea: victim, fallbackArea: fallback };
  }

  return { drawNineAreas, getOpenAreas, getAreaById, getAdjacentAreas, areAdjacent, getNearestOpenArea, collapseStep };
})();
