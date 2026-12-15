window.MVLife = window.MVLife || {};

window.MVLife.GMInspector = (() => {
  const SNAP_KEY = "mv_life_gm_patch_snapshot_v1";
  let _patchNotesCache = null;

  async function ensurePatchNotes() {
    if (_patchNotesCache) return _patchNotesCache;
    try {
      const r = await fetch("./data/patch-notes.json?v=" + Date.now());
      if (r.ok) _patchNotesCache = await r.json();
    } catch (_) {}
    if (!_patchNotesCache) {
      _patchNotesCache = { version: "Beta v2.4 — Guerra 14 Dias, Fluxo Narrativo & Deep Quests", updatedAt: "2026-12-15", patches: [] };
    }
    return _patchNotesCache;
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function computeSystemSnapshot(deps = {}) {
    const rules = deps.rules || window.MVLife?._RULES || {};
    const exp = deps.expansionData || window.MVLife?._EXPANSION || {};
    const packA = window.MVLife?._PACK_A || {};
    const packC = window.MVLife?._PACK_C || {};
    const packH = window.MVLife?._PACK_H || {};
    const deepCount = Object.keys(packA.deepQuests || {}).length;
    const totalQuestStages = ["q1_viego","q2_dragon","q3_fenrir","q4_maestro","q5_infernalis","q6_kidnapped"].reduce((acc, id) => {
      const stg = window.MVLife?.Quests?.inspectWebQuestStages ? window.MVLife.Quests.inspectWebQuestStages(id, { stats: {} }) : [];
      return acc + (stg?.length || 0);
    }, 0);
    const loadedMods = Object.keys(window.MVLife || {}).filter((k) => !k.startsWith("_") && typeof window.MVLife[k] === "object").sort();
    return {
      version: _patchNotesCache?.version || "Beta v2.4",
      capturedAt: new Date().toLocaleString("pt-BR"),
      warDays: 14,
      origins: (rules.origins || []).length,
      classes: (rules.classes || []).length,
      actives: (rules.actives || []).length,
      passives: (rules.passives || []).length,
      items: (exp.items || []).length,
      deepQuests: deepCount,
      questStagesTotal: totalQuestStages,
      endings: (packA.endings || []).length,
      packCEvents: (packC.generalEvents || []).length + (packC.animeCycleEvents || []).length,
      miniBosses: (packH.miniBosses || []).length,
      bosses: (packH.bosses || []).length,
      modules: loadedMods.length,
      moduleNames: loadedMods
    };
  }

  function getSavedSnapshot() {
    try { return JSON.parse(localStorage.getItem(SNAP_KEY) || "null"); } catch { return null; }
  }
  function saveCurrentSnapshot(deps) {
    const snap = computeSystemSnapshot(deps);
    try { localStorage.setItem(SNAP_KEY, JSON.stringify(snap)); } catch (_) {}
    return snap;
  }

  function buildCatalog({ rules, eventsData, areasData, expansionData }) {
    const rows = [];
    const push = (tab, patch, kind, id, name, summary, detailsObj) => {
      rows.push({
        tab, patch, kind, id, name, summary,
        detailsObj,
        searchBlob: (tab + " " + patch + " " + kind + " " + id + " " + name + " " + summary + " " + JSON.stringify(detailsObj || {})).toLowerCase()
      });
    };

    // 1. ORIGENS & CLASSES
    (rules?.origins || []).forEach((o) => {
      const traits = window.MVLife?.Arsenal?.ORIGIN_TRAITS?.[o.id] || [];
      push("origens", "Base + D", "Origem", o.id, o.name, (o.desc || "") + " • " + traits.length + " características", { ...o, traits });
    });
    (rules?.classes || []).forEach((c) => {
      const sp = window.MVLife?.ClassActions?.CLASS_SPECIALS?.[c.id] || null;
      push("origens", "Base + F", "Classe", c.id, c.name, (c.fixedSkill || "") + (sp ? (" • Ação: " + sp.actionLabel) : ""), { ...c, warSpecial: sp });
    });

    // 2. EVENTOS
    const pc = window.MVLife._PACK_C || {};
    (pc.generalEvents || []).forEach((ev) => push("eventos", "Pacote C", "Evento Geral", ev.id, ev.npcName || ev.id, (ev.text || "").slice(0, 120), ev));
    Object.entries(pc.regionalEvents || {}).forEach(([reg, list]) => {
      (list || []).forEach((ev) => push("eventos", "Pacote C", "Regional • " + reg, ev.id, ev.npcName || ev.id, (ev.text || "").slice(0, 120), ev));
    });
    (pc.animeCycleEvents || []).forEach((ev) => push("eventos", "Pacote C", "Big 4 • " + (ev.universe || ""), ev.id, ev.npcName || ev.id, (ev.text || "").slice(0, 120), ev));

    // 3. QUESTS TEIA (LÊ DINAMICAMENTE DEEP QUESTS DE 6 ETAPAS + FINAIS!)
    const dummy = { stats: { atletismo: 60, arcanismo: 60, experiencia: 60, vontade: 60, amizade: 60, saude: 100, unidades: 50 }, temperament: {} };
    const packA = window.MVLife._PACK_A || {};
    const qDefs = [
      ["q1_viego", "A Redenção de Viego"],
      ["q2_dragon", "O Dragão Verdadeiro de Delfos"],
      ["q3_fenrir", "Os Fenrir & Delfos"],
      ["q4_maestro", "A Ilusão do Maestro"],
      ["q5_infernalis", "Anomalias da Rua de Trás"],
      ["q6_kidnapped", "Meu Sequestrado (2ª Ficha)"]
    ];
    qDefs.forEach(([id, fallbackName]) => {
      const dq = packA.deepQuests?.[id];
      const stages = window.MVLife?.Quests?.inspectWebQuestStages ? window.MVLife.Quests.inspectWebQuestStages(id, dummy) : [];
      const combats = stages.reduce((acc, s) => acc + (s?.choices || []).filter((c) => c.questCombat).length, 0);
      const endings = (stages[stages.length - 1]?.choices || []).filter((c) => c.questFinish || c.questCombat?.onWin?.questFinish).length;
      const patchTag = dq ? "Deep Quest v2.3" : "Pacote A";
      const sum = dq?.summary || (stages.length + " etapas • " + combats + " combate(s) real(is) • " + endings + " finais");
      push("quests", patchTag, "Quest Teia", id, dq?.name || fallbackName, sum, { id, name: dq?.name || fallbackName, summary: sum, isDeep: Boolean(dq), stages });
    });

    [
      ["g_baki", "Evento Global: Torneio do Baki", "3 etapas de torneio clandestino com apostas e lutas"],
      ["g_ruin", "Evento Global: A Ruína de Viego", "3 etapas da invasão da Névoa Negra em escala mundial"],
      ["g_shadows", "Evento Global: Invasão à Terra das Sombras", "3 camadas de exploração de alto risco"]
    ].forEach(([id, name, sum]) => {
      const stages = window.MVLife?.Quests?.buildGlobalStepEvent ? [1, 2, 3].map((st) => window.MVLife.Quests.buildGlobalStepEvent(dummy, id, st)) : [];
      push("quests", "Pacote A", "Evento Global", id, name, sum, { id, name, stages });
    });

    (packA.endings || []).forEach((e) => {
      push("quests", "Pacote A", "Final • " + (e.category || "Geral"), e.id, e.title, e.desc || "", e);
    });

    // 4. ARSENAL (ATIVAS, PASSIVAS & ITENS ATUALIZADOS)
    (rules?.actives || []).forEach((a) => push("arsenal", "v2.4 Bal.", "Ativa (" + (a.cost || 22) + " NX)", a.id, a.name, (a.universe || "Base") + " • " + (a.desc || ""), a));
    (rules?.passives || []).forEach((pa) => push("arsenal", "v2.4 Bal.", "Passiva", pa.id, pa.name, (pa.universe || pa.category || "Base") + " • PG+" + (pa.pg || 0) + " HP+" + (pa.hp || 0) + " Def+" + (pa.def || 0), pa));
    (expansionData?.items || []).forEach((it) => push("arsenal", "v2.4 Bal.", "Item • Rank " + (it.rarity || "B"), it.id, it.name, (it.universe || "Base") + " • PG+" + (it.pg || 0) + " HP+" + (it.hp || 0) + " Def+" + (it.def || 0) + " NX+" + (it.nx || 0), it));

    // 5. PERSONALIDADES & ESTILOS DE IA
    Object.values(window.MVLife?.Bonds?.PERSONALITIES || {}).forEach((p) => {
      push("personalidades", "Pacote B", "Personalidade", p.id, p.icon + " " + p.name, "Traição: " + Math.round((p.betray || 0) * 100) + "% • Rendição: " + Math.round((p.surrender || 0) * 100) + "%", p);
    });
    Object.values(window.MVLife?.AITactics?.FIGHT_STYLES || {}).forEach((st) => {
      push("personalidades", "IA Tática", "Estilo de Luta IA", st.id, st.icon + " " + st.name, "Ativas: " + Math.round(st.activeBias * 100) + "% • Defesa <" + Math.round(st.defendHp * 100) + "% HP", st);
    });

    // 6. GUERRA 14 DIAS, PvE & BOSSES
    const ph = window.MVLife._PACK_H || {};
    (ph.miniBosses || []).forEach((mb) => push("pve", "Pacote H", "Mini-Boss", mb.id, mb.icon + " " + mb.name, "HP " + mb.hp + " • PG " + mb.pg + " • Drop: " + (mb.dropItem?.name || "-"), mb));
    (ph.bosses || []).forEach((b) => push("pve", "Pacote H", "Boss MV", b.id, b.icon + " " + b.name, "HP " + b.hp + " • PG " + b.pg + " • Drop MV: " + (b.dropItem?.name || "-"), b));
    (window.MVLife?.Intel?.WISH_LIST || []).forEach((w) => push("pve", "Pacote G", "Desejo", w.id, w.label, w.desc || "", w));

    // 7. SINERGIAS & 4 JOIAS
    (window.MVLife?.Endgame?.SYNERGIES || []).forEach((s) => push("sinergias", "Pacote I", "Sinergia", s.id, s.icon + " " + s.name, s.desc || "", s));
    (window.MVLife?.Endgame?.JEWEL_DEFS || []).forEach((j) => push("sinergias", "Pacote I", "Joia Multiversal", j.id, j.icon + " " + j.name, (j.desc || "") + " • 3 etapas", j));

    // 8. DESTRUIDORES
    let savedDest = [];
    try { savedDest = JSON.parse(localStorage.getItem("mv_life_custom_destroyers_v1") || "[]"); } catch (_) {}
    const allDest = [...(window.MVLife._COMM_DESTROYERS || []), ...savedDest];
    allDest.forEach((d, idx) => push("destruidores", "Finais", "Destruidor #8", d.id || ("d_" + idx), "💀 " + d.name, "Pot " + (d.potential || "S") + " • " + (d.classId || "") + " • Autor: " + (d.author || "Comunidade"), d));

    return rows;
  }

  function renderDetailsHtml(row) {
    const obj = row.detailsObj || {};
    if (Array.isArray(obj.stages) && obj.stages.length) {
      const testBar = (row.kind === "Quest Teia" || row.kind === "Evento Global") ? `
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px;padding:8px 10px;border-radius:9px;background:rgba(56,189,248,0.10);border:1px solid rgba(56,189,248,0.35);">
          <strong style="font-size:11.5px;color:#bae6fd;">🧪 Testar esta ${row.kind} no Jogo Agora:</strong>
          ${obj.stages.map((_, idx) => `<button type="button" class="btn btn-cyan" style="padding:4px 9px;font-size:11px;" data-gm-run-quest="${row.id}:${idx + 1}:${row.kind === "Evento Global" ? "global" : "web"}">▶ Etapa ${idx + 1}</button>`).join("")}
        </div>` : "";
      const stagesHtml = obj.stages.map((st, idx) => `
        <div class="gm-stage-box">
          <div class="gm-stage-ttl">ETAPA ${idx + 1}/${obj.stages.length}: ${esc(st?.npcName || "")}</div>
          <p style="font-size:12px;color:#e2e8f0;margin:4px 0 8px;">${esc(st?.renderedText || st?.text || "")}</p>
          <div class="gm-choices-list">
            ${(st?.choices || []).map((c, ci) => `
              <div class="gm-choice-row">
                <b>${ci + 1}. ${esc(c.label)}</b>
                ${c.questCombat ? '<span class="gm-eff" style="color:#fda4af;">⚔️ Combate Real: ' + esc(c.questCombat.enemy?.name || "") + '</span>' : ""}
                ${c.questRewards ? '<span class="gm-eff" style="color:#fde68a;">🎁 Impacto na Guerra</span>' : ""}
                ${c.effects ? '<span class="gm-eff">' + esc(JSON.stringify(c.effects)) + '</span>' : ""}
                <div style="font-size:11px;color:#94a3b8;">→ ${esc(c.log || "")}</div>
              </div>`).join("")}
          </div>
        </div>`).join("");
      return testBar + stagesHtml + `<details class="gm-json-det"><summary>Ver JSON completo</summary><pre class="gm-json-pre">${esc(JSON.stringify(obj, null, 2))}</pre></details>`;
    }
    return `<pre class="gm-json-pre">${esc(JSON.stringify(obj, null, 2))}</pre>`;
  }

  function renderPatchDetectorHtml(deps) {
    const cur = computeSystemSnapshot(deps);
    const prev = getSavedSnapshot();
    const notes = _patchNotesCache || { version: cur.version, updatedAt: "-", patches: [] };

    const metricLabels = [
      ["warDays", "Dias Fixos da Guerra"],
      ["deepQuests", "Deep Quests (6 Etapas)"],
      ["questStagesTotal", "Total de Etapas nas Quests Teia"],
      ["endings", "Finais no Álbum"],
      ["actives", "Habilidades Ativas"],
      ["passives", "Passivas"],
      ["items", "Itens no Estoque"],
      ["miniBosses", "Mini-Bosses PvE"],
      ["bosses", "Bosses MV"],
      ["modules", "Módulos de Engine Carregados"]
    ];

    const diffs = [];
    if (prev) {
      metricLabels.forEach(([k, lbl]) => {
        if (prev[k] !== cur[k]) {
          const delta = Number(cur[k]) - Number(prev[k]);
          diffs.push(`• <b>${lbl}:</b> ${prev[k]} → <b style="color:${delta >= 0 ? "#4ade80" : "#fb7185"};">${cur[k]} (${delta >= 0 ? "+" : ""}${delta})</b>`);
        }
      });
      const addedMods = (cur.moduleNames || []).filter((m) => !(prev.moduleNames || []).includes(m));
      const remMods = (prev.moduleNames || []).filter((m) => !(cur.moduleNames || []).includes(m));
      if (addedMods.length) diffs.push(`• <b style="color:#4ade80;">+ Módulos Novos:</b> ${addedMods.join(", ")}`);
      if (remMods.length) diffs.push(`• <b style="color:#fb7185;">- Módulos Removidos:</b> ${remMods.join(", ")}`);
    }

    const patchCards = (notes.patches || []).map((pt) => `
      <div class="gm-stage-box" style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="color:#fef3c7;">🚀 ${esc(pt.id)} — ${esc(pt.title)}</strong>
          <small style="color:#94a3b8;">${esc(pt.date)}</small>
        </div>
        <ul style="margin:6px 0 0 16px;padding:0;font-size:12px;color:#cbd5e1;line-height:1.5;">
          ${(pt.changes || []).map((c) => `<li>${esc(c)}</li>`).join("")}
        </ul>
      </div>`).join("");

    return `
      <div class="gm-stage-box" style="border-color:var(--gold);margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <strong style="color:#fef3c7;font-size:13px;">🧭 VERSÃO ATIVA DO MOTOR: ${esc(notes.version)}</strong><br/>
            <small style="color:#94a3b8;">Último snapshot base: ${prev ? esc(prev.capturedAt) : "Nenhum salvo ainda (clique abaixo para marcar base)"}</small>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" id="btn-gm-save-snap" class="btn btn-green" style="padding:6px 10px;font-size:11.5px;">📌 Marcar Estado Atual como Base</button>
            <button type="button" id="btn-gm-reload-db" class="btn btn-cyan" style="padding:6px 10px;font-size:11.5px;">🔄 Sincronizar Database</button>
          </div>
        </div>
        <div style="margin-top:10px;padding:9px 11px;border-radius:9px;background:rgba(4,8,20,0.85);font-size:12px;color:#e2e8f0;">
          ${!prev
            ? "ℹ️ Salve o snapshot base para o painel passar a detectar automaticamente qualquer patch, item, quest ou módulo adicionado/removido nas próximas atualizações."
            : (diffs.length ? ("<b style='color:#fde68a;'>🔔 ALTERAÇÕES DETECTADAS DESDE A ÚLTIMA BASE:</b><br/>" + diffs.join("<br/>")) : "✔ Nenhuma alteração pendente desde a última base salva.")}
        </div>
      </div>
      <div class="gm-ov-grid" style="margin-bottom:12px;">
        ${metricLabels.map(([k, lbl]) => `<div class="gm-ov-card"><span>${esc(lbl)}</span><strong>${cur[k]}</strong></div>`).join("")}
      </div>
      <h4 style="color:var(--gold);font-family:Orbitron,sans-serif;font-size:12px;margin:10px 0 8px;">📜 HISTÓRICO OFICIAL DE PATCHS (data/patch-notes.json)</h4>
      ${patchCards || '<p style="color:#94a3b8;font-size:12px;">Sem entradas no patch-notes.json.</p>'}
    `;
  }

  function renderSandboxHtml(deps) {
    const rules = deps.rules || window.MVLife?._RULES || {};
    const oriOpts = (rules.origins || []).map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join("");
    const clsOpts = (rules.classes || []).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
    const potOpts = ["C","B","A","S","SS","MV"].map((p) => `<option value="${p}" ${p === "A" ? "selected" : ""}>Potencial ${p}</option>`).join("");

    return `
      <div class="gm-stage-box" style="border-color:var(--tech);margin-bottom:12px;">
        <div class="gm-stage-ttl">🧪 SANDBOX DO GM — TESTE QUALQUER QUEST, EVENTO, GUERRA OU COMBATE EM 1 CLIQUE</div>
        <p style="font-size:12px;color:#94a3b8;margin:4px 0 10px;">Sem precisar jogar ciclos esperando sorte: injete diretamente na tela de Run e teste o sistema real agora!</p>

        <div class="ca-grid">
          <div class="ca-box">
            <div class="ca-title">🕸️ 1. Testar Quest Teia / Evento Global</div>
            <p>Escolha a Quest e a Etapa exata (1 a 6) para abrir o popup jogável e testar combates/recompensas:</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <select id="sb-quest-id" class="ca-sel" style="flex:1;">
                <option value="q1_viego:web">q1_viego — A Redenção de Viego (6 etapas)</option>
                <option value="q2_dragon:web">q2_dragon — O Dragão de Delfos (6 etapas)</option>
                <option value="q3_fenrir:web">q3_fenrir — Os Fenrir & Delfos</option>
                <option value="q4_maestro:web">q4_maestro — A Ilusão do Maestro</option>
                <option value="q5_infernalis:web">q5_infernalis — Anomalias da Rua de Trás</option>
                <option value="q6_kidnapped:web">q6_kidnapped — Meu Sequestrado (2ª Ficha)</option>
                <option value="g_baki:global">g_baki — Global: Torneio do Baki</option>
                <option value="g_ruin:global">g_ruin — Global: A Ruína de Viego</option>
                <option value="g_shadows:global">g_shadows — Global: Terra das Sombras</option>
              </select>
              <select id="sb-quest-stage" class="ca-sel">
                <option value="1">Etapa 1</option><option value="2">Etapa 2</option><option value="3">Etapa 3</option>
                <option value="4">Etapa 4</option><option value="5">Etapa 5</option><option value="6">Etapa 6 (Final)</option>
              </select>
            </div>
            <button type="button" id="btn-sb-run-quest" class="btn btn-cyan">▶ Abrir Quest Agora na Run</button>
          </div>

          <div class="ca-box">
            <div class="ca-title">🚨 2. Testar Eventos Especiais & Encruzilhada</div>
            <p>Dispare imediatamente os eventos críticos dos Ciclos ou a Encruzilhada da Tarde na Guerra:</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-rose" data-sb-special="hounds">🐕 Cães de Caça (Combate Real)</button>
              <button type="button" class="btn btn-purple" data-sb-special="devils">🎲 Dados &amp; Diabos</button>
              <button type="button" class="btn btn-cyan" data-sb-special="crossroads">🌆 Encruzilhada da Tarde</button>
            </div>
          </div>

          <div class="ca-box">
            <div class="ca-title">⚔️ 3. Saltar Direto para a Guerra (14 Dias)</div>
            <p>Cria uma ficha pronta e entra direto na Guerra de 14 dias no Dia escolhido (sem Prólogo/Ciclos):</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <select id="sb-war-ori" class="ca-sel">${oriOpts}</select>
              <select id="sb-war-cls" class="ca-sel">${clsOpts}</select>
              <select id="sb-war-pot" class="ca-sel">${potOpts}</select>
              <select id="sb-war-day" class="ca-sel">
                <option value="1">Dia 1 (Início)</option>
                <option value="5">Dia 5 (Meio)</option>
                <option value="10">Dia 10 (Aviso Feast)</option>
                <option value="13">Dia 13 (Véspera Feast)</option>
              </select>
            </div>
            <button type="button" id="btn-sb-jump-war" class="btn btn-green">🌐 Entrar na Guerra 14d Agora</button>
          </div>

          <div class="ca-box">
            <div class="ca-title">💥 4. Arena Instantânea (PvP, Bosses & Joia)</div>
            <p>Testa o Modal Tela Cheia com Card de Choque (↔), PvE de Boss ou Micro-Quest de Joia agora:</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-rose" data-sb-combat="pvp">⚔️ Duelo PvP (Choque ↔)</button>
              <button type="button" class="btn btn-purple" data-sb-combat="miniboss">⚠️ Mini-Boss PvE</button>
              <button type="button" class="btn btn-rose" data-sb-combat="boss">☠️ Boss MV PvE</button>
              <button type="button" class="btn btn-cyan" data-sb-combat="jewel">💎 Joia Multiversal (1/3)</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function resolveContainer(arg) {
    if (arg && typeof arg === "object" && ("innerHTML" in arg || typeof arg.querySelector === "function")) return arg;
    if (typeof arg === "string") return document.querySelector(arg) || document.getElementById(arg);
    return document.getElementById("gm-inspector-root")
      || document.getElementById("gm-db-body")
      || document.getElementById("gm-db-content")
      || document.querySelector("#pane-gm .gm-panel")
      || document.getElementById("pane-gm");
  }

  function renderInto(a, b) {
    let container = null;
    let deps = {};
    if (a && typeof a === "object" && ("innerHTML" in a || typeof a.querySelector === "function")) {
      container = a;
      deps = b || {};
    } else if (b && typeof b === "object" && ("innerHTML" in b || typeof b.querySelector === "function")) {
      container = b;
      deps = a || {};
    } else if (typeof a === "string") {
      container = resolveContainer(a);
      deps = b || {};
    } else {
      container = resolveContainer(null);
      deps = a || b || {};
    }
    if (!container) return;

    // Fallback automático de deps caso o chamador não passe todos os objetos
    deps = {
      rules: deps.rules || window.MVLife?._RULES || {},
      eventsData: deps.eventsData || window.MVLife?._EVENTS || {},
      areasData: deps.areasData || window.MVLife?._AREAS || {},
      expansionData: deps.expansionData || window.MVLife?._EXPANSION || {},
      ...deps
    };

    // Renderiza IMEDIATAMENTE (síncrono) e depois atualiza o Patch Log quando o JSON chegar
    mountUi(container, deps);
    ensurePatchNotes().then(() => {
      const banner = document.querySelector("#pane-gm .beta-notice, #pane-gm [style*='Fase 1']");
      if (banner && _patchNotesCache?.version) {
        banner.innerHTML = "🧪 <b>" + esc(_patchNotesCache.version) + "</b>: Guerra de 14 dias, Fluxo Narrativo, Deep Quests (6 etapas) &amp; Sandbox do GM ativos.";
      }
      if (container._gmTab === "patches") mountUi(container, deps);
    });
  }

  function mountUi(container, deps) {
    let rows = buildCatalog(deps);
    let curTab = container._gmTab || "patches";
    let curPatch = "ALL";
    let curQuery = "";
    const openIds = new Set();

    const tabs = [
      { id: "patches",        label: "📋 Patch Log & Detector" },
      { id: "sandbox",        label: "🧪 Sandbox (Testar Agora)" },
      { id: "overview",       label: "📊 Visão Geral" },
      { id: "origens",        label: "🧬 Origens & Classes" },
      { id: "eventos",        label: "📜 Eventos" },
      { id: "quests",         label: "🕸️ Quests & Finais" },
      { id: "arsenal",        label: "⚔️ Arsenal (v2.4)" },
      { id: "personalidades", label: "🎭 Personalidades" },
      { id: "pve",            label: "👾 Guerra & PvE" },
      { id: "sinergias",      label: "💎 Sinergias & Joias" },
      { id: "destruidores",   label: "💀 Destruidores" }
    ];

    function draw() {
      container._gmTab = curTab;
      const patches = [...new Set(rows.map((r) => r.patch))];
      const filtered = rows.filter((r) => {
        if (curTab !== "overview" && curTab !== "patches" && curTab !== "sandbox" && r.tab !== curTab) return false;
        if (curPatch !== "ALL" && r.patch !== curPatch) return false;
        if (curQuery && !r.searchBlob.includes(curQuery)) return false;
        return true;
      });

      const countsByTab = {};
      rows.forEach((r) => { countsByTab[r.tab] = (countsByTab[r.tab] || 0) + 1; });

      let bodyHtml = "";
      if (curTab === "patches") {
        bodyHtml = renderPatchDetectorHtml(deps);
      } else if (curTab === "sandbox") {
        bodyHtml = renderSandboxHtml(deps);
      } else if (curTab === "overview") {
        bodyHtml = `
          <div class="gm-ov-grid">
            ${tabs.filter((t) => !["overview","patches","sandbox"].includes(t.id)).map((t) => `
              <div class="gm-ov-card" data-gm-jump="${t.id}" style="cursor:pointer;">
                <span>${t.label}</span>
                <strong>${countsByTab[t.id] || 0} registros</strong>
              </div>`).join("")}
          </div>
          <p style="font-size:12px;color:#94a3b8;margin-top:10px;">Clique em qualquer categoria acima para inspecionar ou use a aba <b>🧪 Sandbox</b> para disparar qualquer Quest/Combate no jogo agora.</p>`;
      } else {
        bodyHtml = `
          <div class="gm-list-bar">
            <small style="color:#94a3b8;">Exibindo <b>${filtered.length}</b> registro(s) — clique para expandir detalhes &amp; testar:</small>
            <button type="button" id="btn-gm-exp-all" class="btn" style="padding:4px 9px;font-size:11px;">↕ Expandir / Recolher Todos</button>
          </div>
          <div class="gm-cards-list">
            ${filtered.map((r) => {
              const key = r.tab + ":" + r.id;
              const isOpen = openIds.has(key);
              return `
                <div class="gm-item-card ${isOpen ? "open" : ""}">
                  <div class="gm-item-head" data-gm-toggle="${esc(key)}">
                    <div>
                      <strong style="color:#fef3c7;">${isOpen ? "▾" : "▸"} ${esc(r.name)}</strong>
                      <small style="color:#38bdf8;margin-left:6px;">${esc(r.id)}</small>
                      <div style="font-size:11.5px;color:#94a3b8;margin-top:2px;">${esc(r.summary)}</div>
                    </div>
                    <div style="display:flex;gap:5px;align-items:center;flex-shrink:0;">
                      <span class="gm-tag patch">${esc(r.patch)}</span>
                      <span class="gm-tag kind">${esc(r.kind)}</span>
                    </div>
                  </div>
                  ${isOpen ? `<div class="gm-item-body">${renderDetailsHtml(r)}</div>` : ""}
                </div>`;
            }).join("")}
          </div>`;
      }

      container.innerHTML = `
        <div class="gm-inspector-shell">
          <div class="gm-search-row">
            <input type="text" id="gm-search-inp" value="${esc(curQuery)}" placeholder="🔍 Pesquisar na Database (nome, efeito, universo, quest...)" />
            <select id="gm-patch-sel">
              <option value="ALL">Todos os Patchs (${rows.length})</option>
              ${patches.map((p) => `<option value="${esc(p)}" ${curPatch === p ? "selected" : ""}>${esc(p)}</option>`).join("")}
            </select>
          </div>
          <div class="gm-tab-strip">
            ${tabs.map((t) => `<button type="button" class="gm-tab-pill ${curTab === t.id ? "active" : ""}" data-gm-tab="${t.id}">${t.label}</button>`).join("")}
          </div>
          <div class="gm-body-area">${bodyHtml}</div>
        </div>`;

      const inp = container.querySelector("#gm-search-inp");
      inp?.addEventListener("input", (e) => { curQuery = e.target.value.trim().toLowerCase(); if (["overview","patches","sandbox"].includes(curTab) && curQuery) curTab = "quests"; draw(); const ni = container.querySelector("#gm-search-inp"); ni?.focus(); ni?.setSelectionRange(ni.value.length, ni.value.length); });
      container.querySelector("#gm-patch-sel")?.addEventListener("change", (e) => { curPatch = e.target.value; draw(); });
      container.querySelectorAll("[data-gm-tab]").forEach((b) => b.addEventListener("click", () => { curTab = b.dataset.gmTab; draw(); }));
      container.querySelectorAll("[data-gm-jump]").forEach((b) => b.addEventListener("click", () => { curTab = b.dataset.gmJump; draw(); }));
      container.querySelectorAll("[data-gm-toggle]").forEach((h) => h.addEventListener("click", () => { const k = h.dataset.gmToggle; if (openIds.has(k)) openIds.delete(k); else openIds.add(k); draw(); }));
      container.querySelector("#btn-gm-exp-all")?.addEventListener("click", () => {
        if (openIds.size >= filtered.length) openIds.clear();
        else filtered.forEach((r) => openIds.add(r.tab + ":" + r.id));
        draw();
      });

      // Patch Detector buttons
      container.querySelector("#btn-gm-save-snap")?.addEventListener("click", () => { saveCurrentSnapshot(deps); draw(); });
      container.querySelector("#btn-gm-reload-db")?.addEventListener("click", async () => {
        _patchNotesCache = null;
        await ensurePatchNotes();
        if (window.MVLife?._GMBridge?.reloadPacks) await window.MVLife._GMBridge.reloadPacks();
        rows = buildCatalog(deps);
        draw();
      });

      // Sandbox & Direct Card Test buttons!
      container.querySelectorAll("[data-gm-run-quest]").forEach((b) => b.addEventListener("click", () => {
        const [qId, stageStr, kind] = b.dataset.gmRunQuest.split(":");
        window.MVLife?._GMBridge?.launchQuestTest?.(qId, Number(stageStr) || 1, kind);
      }));
      container.querySelector("#btn-sb-run-quest")?.addEventListener("click", () => {
        const raw = container.querySelector("#sb-quest-id")?.value || "q1_viego:web";
        const [qId, kind] = raw.split(":");
        const stg = Number(container.querySelector("#sb-quest-stage")?.value || 1);
        window.MVLife?._GMBridge?.launchQuestTest?.(qId, stg, kind);
      });
      container.querySelectorAll("[data-sb-special]").forEach((b) => b.addEventListener("click", () => {
        window.MVLife?._GMBridge?.launchSpecialEvent?.(b.dataset.sbSpecial);
      }));
      container.querySelector("#btn-sb-jump-war")?.addEventListener("click", () => {
        const ori = container.querySelector("#sb-war-ori")?.value || "humano";
        const cls = container.querySelector("#sb-war-cls")?.value || "vanguarda";
        const pot = container.querySelector("#sb-war-pot")?.value || "A";
        const day = Number(container.querySelector("#sb-war-day")?.value || 1);
        window.MVLife?._GMBridge?.launchWarSandbox?.({ originId: ori, classId: cls, potential: pot, day });
      });
      container.querySelectorAll("[data-sb-combat]").forEach((b) => b.addEventListener("click", () => {
        window.MVLife?._GMBridge?.launchCombatTest?.(b.dataset.sbCombat);
      }));
    }

    draw();
  }

  return { buildCatalog, computeSystemSnapshot, saveCurrentSnapshot, ensurePatchNotes, render: renderInto, renderInto: renderInto, mount: renderInto, renderInspector: renderInto, renderGmInspector: renderInto, renderDatabase: renderInto, renderGmDatabase: renderInto, renderPanel: renderInto, open: renderInto, init: renderInto };
})();
