(() => {
  const caughtErrors = [];
  window.addEventListener("error", (ev) => {
    caughtErrors.push(`[ERROR] ${ev.message} (${(ev.filename || "").split("/").pop()}:${ev.lineno || 0})`);
    if (caughtErrors.length > 25) caughtErrors.shift();
  });
  window.addEventListener("unhandledrejection", (ev) => {
    const msg = String(ev.reason?.message || ev.reason || "");
    if (/Receiving end does not exist/i.test(msg)) return; // Ignora erro de extensão do Chrome
    caughtErrors.push(`[PROMISE] ${msg}`);
    if (caughtErrors.length > 25) caughtErrors.shift();
  });

  function buildLiveReport() {
    let run = null;
    try { run = JSON.parse(localStorage.getItem("mv_life_run_save_v1") || "null"); } catch (_) {}
    const activePane = document.querySelector(".pane.active")?.id || "desconhecida";
    const c = run?.activeCombat;
    const rivals = run?.rivals || [];
    const alive = rivals.filter((r) => r.alive && !r.surrendered).length;
    const dead = rivals.filter((r) => !r.alive && !r.surrendered).length;
    const surr = rivals.filter((r) => r.surrendered).length;

    const lines = [
      "=== 🩺 RAIO-X EM TEMPO REAL (MULTIVERSUS LIFE) ===",
      `Tela ativa: #${activePane} | Fase: ${run?.phase || "nenhuma"} | Ciclo: ${run?.cycle || 0} | Dia Guerra: ${run?.day || 0}/${run?.totalDays || 0} (${run?.warPeriod || "-"})`,
      `Foco ativo: ${run?.activeFocus || "-"} | Potencial: ${run?.potential || "-"} | Origem/Classe: ${run?.originId || "-"}/${run?.classId || "-"}`,
      `Zona atual: ${run?.currentZone || "-"} | Rivais: ${alive} vivos, ${dead} mortos, ${surr} rendidos`,
      c ? `Combate Ativo: Rodada ${c.turn} | Jogador HP ${c.player?.hp}/${c.player?.hpMax} NX ${c.player?.nexus}/${c.player?.nexusMax} | Rival ${c.enemy?.name} HP ${c.enemy?.hp}/${c.enemy?.hpMax} | Encerrado: ${Boolean(c.ended)} (${c.winner || "-"})`
        : "Combate Ativo: Nenhum",
      `Modal Combate Tela Cheia no DOM: ${Boolean(document.querySelector(".cb-fullscreen-overlay"))} | Pop-up Evento aberto: ${!document.getElementById("ev-popup")?.classList.contains("hidden")}`,
      `Botões desabilitados visíveis: ${document.querySelectorAll("#pane-run button:disabled").length}`,
      "",
      `[ERROS JS CAPTURADOS NESTA SESSÃO (${caughtErrors.length})]`,
      ...(caughtErrors.length ? caughtErrors : ["✔ Nenhum erro JS do jogo capturado até agora."])
    ];
    return lines.join("\n");
  }

  window.MVDiag = () => {
    const rep = buildLiveReport();
    console.log(rep);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(rep).then(() => alert("🩺 Raio-X copiado! Cole no chat para corrigirmos na hora.")).catch(() => prompt("Copie o Raio-X abaixo:", rep));
    } else {
      prompt("Copie o Raio-X abaixo:", rep);
    }
    return rep;
  };

  window.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("mv-live-diag-btn")) return;
    const btn = document.createElement("button");
    btn.id = "mv-live-diag-btn";
    btn.type = "button";
    btn.textContent = "🩺 Raio-X Agora";
    btn.title = "Copia o diagnóstico exato desta tela/combate para enviar no chat";
    btn.addEventListener("click", () => window.MVDiag());
    document.body.appendChild(btn);
  });
})();
