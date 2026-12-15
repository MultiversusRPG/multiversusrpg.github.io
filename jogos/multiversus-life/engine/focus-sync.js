(() => {
  const FOCUS_OPTIONS = [
    { id: "balanced", label: "Equilibrado", hint: "Todos os stats" },
    { id: "physical", label: "Treino Físico", hint: "Atl + Téc. Físicas" },
    { id: "magic", label: "Treino Mágico", hint: "Arc + Téc. Mágicas" },
    { id: "study", label: "Estudar & Investigar", hint: "Exp + Téc. Táticas" },
    { id: "social", label: "Vínculos & Social", hint: "Ami + Laços" },
    { id: "work", label: "Fazer Trabalhos", hint: "Riqueza (Uni)" },
    { id: "master", label: "Procurar Mestre", hint: "Mestre / Progresso" },
    { id: "items", label: "Procurar Itens", hint: "Busca / Espólios" },
    { id: "rest", label: "Descansar", hint: "+Saúde" }
  ];

  function normalizeFocusId(raw) {
    if (!raw) return "balanced";
    const key = String(raw).trim().toLowerCase();
    const found = FOCUS_OPTIONS.find(
      (opt) => opt.id === key || opt.label.toLowerCase() === key
    );
    return found ? found.id : key;
  }

  function applyFocusImmediately(state, nextFocus, onRender) {
    if (!state || typeof state !== "object") {
      return { ok: false, focus: "balanced" };
    }
    const resolvedId = normalizeFocusId(nextFocus);
    state.cycleFocus = resolvedId;
    state.yearFocus = resolvedId;
    state.focusLocked = false;
    state.pendingFocus = null;
    state.focusChangedAt = Date.now();

    if (typeof onRender === "function") {
      onRender(resolvedId, state);
    }
    return { ok: true, focus: resolvedId, state };
  }

  function bindFocusContainer(container, state, onRender) {
    if (!container || typeof container.addEventListener !== "function") return;
    container.addEventListener("click", (ev) => {
      const target = ev.target.closest("[data-focus-id], [data-focus]");
      if (!target) return;
      const rawFocus = target.getAttribute("data-focus-id") || target.getAttribute("data-focus");
      applyFocusImmediately(state, rawFocus, onRender);
    });
  }

  const api = {
    FOCUS_OPTIONS,
    normalizeFocusId,
    applyFocusImmediately,
    bindFocusContainer
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.MVFocusSync = api;
  }
})();
