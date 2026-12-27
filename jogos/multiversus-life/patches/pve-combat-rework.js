(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PVE_REWORK_LOADED) return;
  window.MVLife._PVE_REWORK_LOADED = true;

  function pct(val, max) {
    return Math.max(0, Math.min(100, Math.round((Number(val || 0) / Math.max(1, Number(max || 1))) * 100)));
  }

  function guessEnemyIntent(en, cb, f) {
    if (!en || !en.alive) return { icon: "💀", label: "Abatido", color: "#64748b" };
    const enPct = pct(en.hp, en.hpMax);
    const plPct = pct(f?.hp, f?.hpMax);
    if (plPct <= 35) return { icon: "🩸", label: "Foco em Execução", color: "#fb7185" };
    if (Array.isArray(en.skills) && en.skills.length && (Number(cb?.round || 1) % 2 === 0 || enPct <= 45)) {
      return { icon: "🔥", label: `Preparando: ${en.skills[0].name}`, color: "#f59e0b" };
    }
    return { icon: "⚔️", label: "Investida Direta", color: "#fda4af" };
  }

  function renderStatusChips(fighter) {
    const arr = Array.isArray(fighter?.statuses) ? fighter.statuses : [];
    if (!arr.length) return "";
    return `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">${arr.map((s) =>
      `<span style="font-size:10px;padding:2px 6px;border-radius:999px;background:rgba(168,85,247,0.2);border:1px solid rgba(168,85,247,0.45);color:#e9d5ff;">${s.icon || "✨"} ${s.name || s.id}${s.turns ? ` (${s.turns}t)` : ""}</span>`
    ).join("")}</div>`;
  }

  function styleLogLine(line) {
    const t = String(line || "");
    let color = "#cbd5e1";
    let border = "rgba(148,163,184,0.2)";
    if (/RESGATE|💞|🤝|GRUPO|COMBO DE ESQUADRÃO/i.test(t)) { color = "#fbcfe8"; border = "rgba(244,114,182,0.45)"; }
    else if (/EXPANSÃO DE DOMÍNIO|🌋|REFORÇO 2x1|WAAAAGH/i.test(t)) { color = "#fde68a"; border = "rgba(251,191,36,0.5)"; }
    else if (/VITÓRIA|🏆|abateu|derrotou/i.test(t)) { color = "#86efac"; border = "rgba(74,222,128,0.45)"; }
    else if (/dano|golpe|causou|sofreu|-\d+\s*HP/i.test(t)) { color = "#fecaca"; border = "rgba(248,113,113,0.35)"; }
    return `<div style="padding:5px 8px;margin-bottom:4px;border-left:3px solid ${border};background:rgba(15,23,42,0.65);border-radius:4px;color:${color};font-size:11.5px;line-height:1.4;">${t}</div>`;
  }

  function buildUnifiedPveHtml(state) {
    const cb = state?.activePve;
    const f = state?.fighter;
    if (!cb || !f) return "";

    const playerHp = window.MVLife?.Stats?.getCombatHpDisplay ? window.MVLife.Stats.getCombatHpDisplay(f) : { hp: f.hp, hpMax: f.hpMax };
    const plHpPct = pct(playerHp.hp, playerHp.hpMax);
    const plNxPct = pct(f.nexus, f.nexusMax);
    const noFlee = Boolean(cb._isOrkNoFlee || cb.canFlee === false);
    const partyBonus = window.MVLife?.PartySystem?.getPartyCombatBonus?.(state);

    // Mini-cards de Aliados do Grupo em campo
    const alliesHtml = (cb.allies || []).length
      ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(56,189,248,0.3);">
          <div style="font-size:10.5px;color:#7dd3fc;font-weight:700;margin-bottom:5px;">🛡️ EQUIPE EM CAMPO (${cb.allies.filter((a) => a.hp > 0).length}/${cb.allies.length})</div>
          <div style="display:grid;gap:5px;">
            ${cb.allies.map((al) => {
              const ap = pct(al.hp, al.hpMax);
              return `<div style="padding:6px 8px;border-radius:7px;background:rgba(12,74,110,0.28);border:1px solid rgba(56,189,248,0.35);opacity:${al.hp > 0 ? "1" : "0.45"};">
                <div style="display:flex;justify-content:space-between;font-size:11px;">
                  <strong style="color:#e0f2fe;">${al.name}</strong>
                  <span style="color:#bae6fd;">${al.hp > 0 ? `${al.hp}/${al.hpMax} HP` : "💀 Caído"}</span>
                </div>
                <div style="height:5px;border-radius:99px;background:rgba(15,23,42,0.8);margin-top:4px;overflow:hidden;">
                  <div style="height:100%;width:${ap}%;background:linear-gradient(90deg,#38bdf8,#22d3ee);"></div>
                </div>
              </div>`;
            }).join("")}
          </div>
        </div>`
      : "";

    // Cards dos Inimigos (clicáveis para selecionar alvo!)
    const enemyCards = (cb.enemies || []).map((en, idx) => {
      const ep = pct(en.hp, en.hpMax);
      const sel = idx === (cb.targetIdx || 0) && en.alive;
      const intent = guessEnemyIntent(en, cb, f);
      return `<div class="pve-enemy-card ${en.alive ? "" : "dead"} ${sel ? "selected" : ""}" data-pve-target="${idx}" style="padding:10px;border-radius:10px;cursor:${en.alive ? "pointer" : "default"};background:${sel ? "linear-gradient(145deg,rgba(88,16,32,0.92),rgba(24,10,24,0.95))" : "rgba(15,23,42,0.82)"};border:1.5px solid ${sel ? "#fb7185" : en.alive ? "rgba(248,113,113,0.35)" : "rgba(100,116,139,0.25)"};box-shadow:${sel ? "0 0 14px rgba(251,113,133,0.28)" : "none"};opacity:${en.alive ? "1" : "0.45"};transition:all .15s;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="color:#fff1f2;font-size:12.5px;">${en.icon || "👾"} ${en.name}</strong>
          ${sel ? `<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:#e11d48;color:#fff;font-weight:700;">ALVO</span>` : ""}
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11px;margin-top:4px;color:#fda4af;">
          <span>HP: <b>${en.alive ? `${en.hp}/${en.hpMax}` : "ABATIDO"}</b></span>
          <span>PG ${en.pg || "?"} • Def ${en.def || "?"}</span>
        </div>
        <div style="height:7px;border-radius:99px;background:rgba(15,23,42,0.9);margin-top:5px;overflow:hidden;">
          <div style="height:100%;width:${ep}%;background:linear-gradient(90deg,#e11d48,#fb7185);transition:width .25s;"></div>
        </div>
        <div style="margin-top:6px;font-size:10.5px;color:${intent.color};display:flex;align-items:center;gap:4px;">
          <span>${intent.icon}</span><span>${intent.label}</span>
        </div>
      </div>`;
    }).join("");

    // Botões de Técnicas e Skills Ativas
    const techBtns = (!cb.usedTechThisFight && Array.isArray(state.techniques) && state.techniques.length)
      ? state.techniques.slice(0, 2).map((t, ti) =>
          `<button type="button" class="btn btn-amber" data-pve-act="tech" data-pve-idx="${ti}">🔥 Técnica: ${t.name}</button>`
        ).join("")
      : "";

    const actBtns = (state.acquiredActives || []).map((a, idx) => {
      const isAoe = a.scale === "anti-exercito" || a.scale === "anti-fortaleza" || a.aoe;
      const cost = a.cost || 10;
      return `<button type="button" class="btn btn-purple" data-pve-act="active:${idx}" ${(f.nexus || 0) < cost ? "disabled" : ""}>
        ${a.icon || "⚡"} ${a.name} (${cost} NX)${isAoe ? " • 🌊 AoE" : ""}
      </button>`;
    }).join("");

    return `
      <div class="side-card mv-pve-unified" style="border:1.5px solid rgba(251,113,133,0.65);background:linear-gradient(160deg,rgba(18,12,32,0.98),rgba(8,11,24,0.99));padding:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid rgba(148,163,184,0.18);">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="beta-badge" style="background:rgba(225,29,72,0.22);border-color:#fb7185;color:#fecdd3;">⚔️ RODADA ${cb.round}</span>
            <strong style="color:#f8fafc;font-size:13.5px;">${cb.title}</strong>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${cb._jogoDomain ? `<span style="font-size:10px;padding:2px 7px;border-radius:999px;background:rgba(234,88,12,0.28);border:1px solid #fb923c;color:#fed7aa;">🌋 Domínio Ativo</span>` : ""}
            ${noFlee ? `<span style="font-size:10px;padding:2px 7px;border-radius:999px;background:rgba(153,27,27,0.38);border:1px solid #f87171;color:#fecaca;">🪓 Sem Fuga</span>` : ""}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:12px;">
          <div style="padding:11px;border-radius:10px;background:linear-gradient(145deg,rgba(12,32,48,0.88),rgba(15,23,42,0.92));border:1.5px solid rgba(56,189,248,0.5);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#e0f2fe;font-size:13px;">🧑 ${state.name || "Você"}</strong>
              <span style="font-size:11px;color:#7dd3fc;">PG <b>${f.pg || 55}</b> • Def <b>${f.defense || 8}</b></span>
            </div>
            <div style="margin-top:8px;">
              <div style="display:flex;justify-content:space-between;font-size:11px;color:#86efac;"><span>❤️ Vida</span><b>${playerHp.hp} / ${playerHp.hpMax}</b></div>
              <div style="height:8px;border-radius:99px;background:rgba(15,23,42,0.9);margin-top:3px;overflow:hidden;">
                <div style="height:100%;width:${plHpPct}%;background:linear-gradient(90deg,#16a34a,#4ade80);transition:width .25s;"></div>
              </div>
            </div>
            <div style="margin-top:7px;">
              <div style="display:flex;justify-content:space-between;font-size:11px;color:#38bdf8;"><span>⚡ Energia Nexus</span><b>${f.nexus} / ${f.nexusMax} NX</b></div>
              <div style="height:7px;border-radius:99px;background:rgba(15,23,42,0.9);margin-top:3px;overflow:hidden;">
                <div style="height:100%;width:${plNxPct}%;background:linear-gradient(90deg,#2563eb,#38bdf8);transition:width .25s;"></div>
              </div>
            </div>
            ${partyBonus?.count ? `<div style="margin-top:6px;font-size:10.5px;color:#fde68a;">🛡️ Aura do Grupo: +${Math.round(partyBonus.pgPct * 100)}% PG • +${partyBonus.defFlat} Def</div>` : ""}
            ${renderStatusChips(f)}
            ${alliesHtml}
          </div>

          <div style="display:grid;gap:8px;align-content:start;">
            ${enemyCards}
          </div>
        </div>

        ${cb.finished ? `
          <button type="button" id="btn-pve-finish" class="title-birth-btn" style="width:100%;margin-top:4px;">✔ Coletar Recompensas &amp; Continuar</button>
        ` : `
          <div style="padding:10px;border-radius:9px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.2);">
            <div style="font-size:10px;letter-spacing:.08em;color:#94a3b8;font-weight:700;margin-bottom:6px;">AÇÕES DE COMBATE</div>
            <div style="display:flex;gap:7px;flex-wrap:wrap;">
              <button type="button" class="btn btn-cyan" data-pve-act="basic">⚔️ Ataque Básico</button>
              <button type="button" class="btn btn-green" data-pve-act="defend">🛡️ Defender (+10 NX)</button>
              <button type="button" class="btn btn-purple" data-pve-act="counter">⚡ Contra-Ataque (+6 NX)</button>
              ${noFlee
                ? `<button type="button" class="btn" disabled title="O WAAAAGH! não fecha com fujões!" style="opacity:.4;cursor:not-allowed;">🪓 Fuga Bloqueada</button>`
                : `<button type="button" class="btn" data-pve-act="retreat" title="Recua mantendo o dano já causado nos inimigos">🏃 Recuar</button>`}
            </div>
            ${(techBtns || actBtns) ? `
              <div style="font-size:10px;letter-spacing:.08em;color:#c084fc;font-weight:700;margin:9px 0 6px;">TÉCNICAS &amp; HABILIDADES ATIVAS</div>
              <div style="display:flex;gap:7px;flex-wrap:wrap;">${techBtns}${actBtns}</div>
            ` : ""}
          </div>
        `}

        <div class="pve-log-box" style="margin-top:10px;max-height:190px;overflow:auto;">
          ${(cb.logs || []).slice(0, 8).map(styleLogLine).join("")}
        </div>
      </div>`;
  }

  function install() {
    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._visualReworkWrapped && typeof PvE.buildPveCombatHtml === "function") {
      PvE._visualReworkWrapped = true;
      PvE.buildPveCombatHtml = buildUnifiedPveHtml;
    }
  }

  install();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", install);
    setTimeout(install, 400);
  }

  window.MVLife.PveCombatRework = { install, buildUnifiedPveHtml, guessEnemyIntent };
})();
