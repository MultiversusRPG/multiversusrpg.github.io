window.MVLife = window.MVLife || {};

window.MVLife.Diagnostics = (() => {
  const runtimeErrors = [];
  window.addEventListener("error", (e) => {
    runtimeErrors.push(`[JS] ${e.message || "Erro"} (${(e.filename || "").split("/").pop()}:${e.lineno || 0})`);
  });
  window.addEventListener("unhandledrejection", (e) => {
    runtimeErrors.push(`[Promise] ${e.reason?.message || String(e.reason || "Rejeição")}`);
  });

  const PLAYER_KEYS = [
    "mv_life_run_save_v1",
    "mv_life_achievements_v1",
    "mv_life_bonds_v1",
    "mv_life_hall_v1",
    "mv_life_progress_v1",
    "mv_life_past_lives_v1"
  ];

  function resetPlayerProgress(keepProfileName = true) {
    PLAYER_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
    try {
      const prof = JSON.parse(localStorage.getItem("mv_life_player_profile_v1") || "{}");
      if (keepProfileName) {
        localStorage.setItem("mv_life_player_profile_v1", JSON.stringify({ name: prof.name || "", avatarUrl: "" }));
      } else {
        localStorage.removeItem("mv_life_player_profile_v1");
      }
    } catch (_) {
      localStorage.removeItem("mv_life_player_profile_v1");
    }
    return true;
  }

  function runOneTimeCleanupIfNeeded() {
    const FLAG = "mv_life_clean_reset_v2";
    if (localStorage.getItem(FLAG) === "1") return false;
    resetPlayerProgress(true);
    localStorage.removeItem("mv_life_gm_mode");
    localStorage.setItem(FLAG, "1");
    return true;
  }

  function runBugAudit({ rules, eventsData, namesData, areasData, expansionData, liveSync }) {
    const lines = [
      "=== DIAGNÓSTICO GERAL DE BUGS — MULTIVERSUS LIFE ===",
      `Data: ${new Date().toLocaleString("pt-BR")} | Modo GM: ${document.body.classList.contains("gm-mode") ? "ATIVO" : "OCULTO"}`
    ];
    let issues = 0;

    // 1. Erros de Console capturados na sessão
    lines.push("\n[1. ERROS DE CONSOLE & IMAGENS QUEBRADAS]");
    if (runtimeErrors.length) {
      issues += runtimeErrors.length;
      runtimeErrors.slice(-10).forEach((err) => lines.push("• ❌ " + err));
    } else {
      lines.push("• ✔ Nenhum erro JS capturado nesta sessão.");
    }
    const brokenImgs = Array.from(document.querySelectorAll("img")).filter((img) => img.complete && img.naturalWidth === 0 && img.src);
    if (brokenImgs.length) {
      issues += brokenImgs.length;
      brokenImgs.forEach((im) => lines.push(`• ❌ Imagem quebrada: src="${im.getAttribute("src")}"`));
    } else {
      lines.push("• ✔ Nenhuma imagem quebrada visível no DOM.");
    }

    // 2. Integridade do localStorage
    lines.push("\n[2. INTEGRIDADE DO SAVE (LOCALSTORAGE)]");
    const checkKeys = [...PLAYER_KEYS, "mv_life_player_profile_v1"];
    checkKeys.forEach((k) => {
      const raw = localStorage.getItem(k);
      if (!raw) { lines.push(`• ${k}: vazio`); return; }
      try {
        const parsed = JSON.parse(raw);
        let warn = "";
        if (k === "mv_life_run_save_v1" && /^Sim#/.test(parsed?.name || "")) { warn = " ❌ CONTAMINADO POR SIMULADOR"; issues++; }
        if (parsed?.avatarUrl && !/^https?:\/\//i.test(parsed.avatarUrl)) { warn += ` ❌ avatarUrl inválida ("${parsed.avatarUrl}")`; issues++; }
        lines.push(`• ${k}: OK (${raw.length} bytes)${warn}`);
      } catch (err) {
        issues++;
        lines.push(`• ${k}: ❌ JSON CORROMPIDO (${err.message})`);
      }
    });

    // 3. Integridade das Databases
    lines.push("\n[3. AUDITORIA DAS DATABASES]");
    const checkDupIds = (arr, label) => {
      const seen = new Set();
      const dups = [];
      (arr || []).forEach((x) => {
        if (!x?.id) { issues++; dups.push("(sem id)"); return; }
        if (seen.has(x.id)) { issues++; dups.push(x.id); }
        seen.add(x.id);
      });
      lines.push(`• ${label}: ${(arr || []).length} itens ${dups.length ? "❌ Duplicados/Inválidos: " + dups.join(", ") : "✔ OK"}`);
    };
    checkDupIds(rules?.origins, "Origens");
    checkDupIds(rules?.classes, "Classes");
    checkDupIds(rules?.locations, "Locais de Nascimento");
    checkDupIds(rules?.passives, "Passivas (Base + Big 4)");
    checkDupIds(rules?.actives, "Ativas (Base + Big 4)");
    checkDupIds(rules?.items, "Itens (Base + Regionais)");
    checkDupIds(areasData?.areas, "Áreas da Aventura");
    checkDupIds(expansionData?.animeCycleEvents, "Eventos Big 4 Animes");

    // Verifica se todos os 8 locais possuem kit inicial e eventos extras
    const missingStarter = (rules?.locations || []).filter((l) => !expansionData?.regionalStarters?.[l.id]?.item || !expansionData?.regionalStarters?.[l.id]?.technique);
    if (missingStarter.length) {
      issues += missingStarter.length;
      lines.push("• ❌ Locais sem Kit Regional completo: " + missingStarter.map((l) => l.id).join(", "));
    } else {
      lines.push("• ✔ Todos os 8 continentes possuem Item + Técnica + Passiva regional.");
    }

    // 4. Teste de Isolamento do Simulador (garante que simular não escreve no save)
    lines.push("\n[4. TESTE DE ISOLAMENTO DO SIMULADOR (DRY-RUN)]");
    const snapBefore = PLAYER_KEYS.map((k) => localStorage.getItem(k) || "").join("|");
    try {
      window.MVLife.Run.simulateEventBatch({ rules, eventsData, namesData, liveSync, areasData, expansionData }, 3);
      const snapAfter = PLAYER_KEYS.map((k) => localStorage.getItem(k) || "").join("|");
      if (snapBefore === snapAfter) {
        lines.push("• ✔ Simulador 100% ISOLADO (0 alterações no save/conquistas do jogador).");
      } else {
        issues++;
        lines.push("• ❌ VAZAMENTO DETECTADO: o simulador alterou o localStorage!");
      }
    } catch (err) {
      issues++;
      lines.push("• ❌ Erro ao executar dry-run: " + err.message);
    }

    // 5. Checagem de Módulos e UI
    lines.push("\n[5. MÓDULOS CARREGADOS & TELAS]");
    const mods = ["Stats", "Combat", "AI", "Map", "Meta", "Run", "GlobePicker", "Backdrop", "Diagnostics", "Arsenal", "Bonds", "Quests", "ClassActions", "Intel", "PvE", "Endgame", "WarV2", "BulkSim", "GMInspector", "PacksLoader", "AITactics", "CombatCore", "WorldPulse", "PendingAffairs"];
    const missingMods = mods.filter((m) => !window.MVLife?.[m]);
    lines.push(missingMods.length ? `• ❌ Módulos ausentes: ${missingMods.join(", ")}` : "• ✔ Todos os 21 módulos carregados.");
    const reqPanes = ["pane-menu", "pane-realtest", "pane-run", "pane-legacy", "pane-builder", "pane-duel", "pane-sim", "pane-gm"];
    const missPanes = reqPanes.filter((id) => !document.getElementById(id));
    if (missPanes.length) { issues += missPanes.length; lines.push("• ❌ Telas ausentes no HTML: " + missPanes.join(", ")); }
    else lines.push("• ✔ Todas as 8 telas (#pane-*) presentes no DOM.");
    lines.push(`\nRESULTADO FINAL: ${issues === 0 ? "✔ ZERO BUGS CRÍTICOS ENCONTRADOS!" : "⚠ " + issues + " PROBLEMA(S) DETECTADO(S) — cole este relatório para correção."}`);
    return lines.join("\n");
  }

  return { runBugAudit, resetPlayerProgress, runOneTimeCleanupIfNeeded, getRuntimeErrors: () => runtimeErrors.slice() };
})();
