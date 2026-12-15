window.MVLife = window.MVLife || {};

window.MVLife.GMInspector = (() => {
  let activeTab = "overview";
  let activePatch = "ALL";
  let searchTerm = "";
  const expandedIds = new Set();
  const jsonOpenIds = new Set();

  const TABS = [
    { id: "overview",   label: "📋 Visão Geral" },
    { id: "origins",    label: "🧬 Origens & Classes" },
    { id: "events",     label: "📜 Eventos" },
    { id: "quests",     label: "🕸️ Quests & Finais" },
    { id: "arsenal",    label: "⚔️ Arsenal (D)" },
    { id: "bonds",      label: "💞 Personalidades" },
    { id: "war_pve",    label: "👾 Guerra & PvE" },
    { id: "endgame",    label: "💎 Sinergias & Conq." },
    { id: "destroyers", label: "💀 Destruidores" }
  ];

  const PATCHES = ["ALL", "Base", "Pacote A", "Pacote B", "Pacote C", "Pacote D", "Pacote F", "Pacote G", "Pacote H", "Pacote I", "Final"];
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // Monta visualização detalhada e bonita de qualquer registro (Quests completas com 3 etapas, Eventos com escolhas, Bosses com skills, etc.)
  function formatDetailsHtml(row) {
    const raw = row.raw || {};
    const blocks = [];

    // 1) Se tiver etapas (Quests Teia / Eventos Globais)
    if (Array.isArray(raw.stages) && raw.stages.length) {
      raw.stages.forEach((st, i) => {
        const chHtml = (st.choices || []).map((c, j) =>
          `<div class="gm-ch-line"><b>${j + 1}.</b> ${esc(c.label)} ${c.effects ? `<span class="gm-tag-eff">${esc(JSON.stringify(c.effects))}</span>` : ""} ${c.temp ? `<span class="gm-tag-tmp">Temp: ${esc(JSON.stringify(c.temp))}</span>` : ""}${c.log ? `<br/><i style="color:#94a3b8;">→ ${esc(c.log)}</i>` : ""}</div>`
        ).join("");
        blocks.push(`<div class="gm-sub-card"><div class="gm-sub-h">Etapa ${i + 1}: ${esc(st.npcName || st.title || "")}</div><p>${esc(st.renderedText || st.text || "")}</p>${chHtml}</div>`);
      });
    }

    // 2) Se tiver escolhas (Eventos de Ciclo / Big 4 / Regionais)
    if (Array.isArray(raw.choices) && raw.choices.length) {
      const chHtml = raw.choices.map((c, j) =>
        `<div class="gm-ch-line"><b>Opção ${j + 1}:</b> ${esc(c.label)}<br/>` +
        `${c.effects ? `<span class="gm-tag-eff">Efeitos: ${esc(JSON.stringify(c.effects))}</span> ` : ""}` +
        `${c.temp ? `<span class="gm-tag-tmp">Alinhamento: ${esc(JSON.stringify(c.temp))}</span>` : ""}` +
        `${c.log ? `<div style="color:#94a3b8;font-style:italic;margin-top:2px;">Log: ${esc(c.log)}</div>` : ""}</div>`
      ).join("");
      blocks.push(`<div class="gm-sub-card"><div class="gm-sub-h">Texto Completo &amp; Escolhas</div><p>${esc(raw.text || raw.renderedText || row.desc)}</p>${chHtml}</div>`);
    }

    // 3) Se tiver falas (Personalidades)
    if (raw.barks) {
      const bLines = Object.entries(raw.barks).map(([k, arr]) =>
        `<div><b style="color:var(--gold);">${esc(k.toUpperCase())}:</b> ${(arr || []).map((l) => `“${esc(l)}”`).join(" | ")}</div>`
      ).join("");
      blocks.push(`<div class="gm-sub-card"><div class="gm-sub-h">Falas em Combate &amp; Aliança</div>${bLines}</div>`);
    }

    // 4) Se tiver skills e dropItem (Mini-Bosses / Bosses)
    if (Array.isArray(raw.skills) && raw.skills.length) {
      const skLines = raw.skills.map((sk) =>
        `<div class="gm-ch-line"><b>${esc(sk.name)}</b> (Mult ${sk.mult}x • ${sk.aoe ? "🌊 AoE" : "🎯 Alvo"}): ${esc(sk.log || "")}</div>`
      ).join("");
      const drop = raw.dropItem ? `<div style="margin-top:6px;color:#fde68a;"><b>Drop Exclusivo:</b> ${esc(raw.dropItem.icon || "")} ${esc(raw.dropItem.name)} (Rank ${esc(raw.dropItem.rarity)}) — ${esc(raw.dropItem.desc)}</div>` : "";
      blocks.push(`<div class="gm-sub-card"><div class="gm-sub-h">Skills &amp; Recompensa do Chefe</div>${skLines}${drop}</div>`);
    }

    // 5) Se for item/ativa/passiva/origem/classe/sinergia (propriedades numéricas formatadas!)
    if (!blocks.length) {
      const kv = Object.entries(raw)
        .filter(([k, v]) => v !== null && v !== undefined && typeof v !== "function" && !["id", "name"].includes(k))
        .map(([k, v]) => `<div><b style="color:var(--tech);">${esc(k)}:</b> <span style="color:#e2e8f0;">${esc(typeof v === "object" ? JSON.stringify(v) : v)}</span></div>`)
        .join("");
      blocks.push(`<div class="gm-sub-card"><div class="gm-sub-h">Ficha Completa do Registro</div>${kv || `<p>${esc(row.desc)}</p>`}</div>`);
    }

    const showJson = jsonOpenIds.has(row.uid);
    const safeRawJson = JSON.stringify(raw, (k, v) => (typeof v === "function" ? "[Função Dinâmica]" : v), 2);

    return `
      <div class="gm-expand-body">
        ${blocks.join("")}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="bond-mini-btn" data-gm-toggle-json="${esc(row.uid)}">${showJson ? "Ocultar JSON" : "{ } Ver JSON Bruto"}</button>
          <button type="button" class="bond-mini-btn" style="border-color:var(--gold);color:#fef3c7;" data-gm-copy-rework="${esc(row.uid)}">📋 Copiar p/ Rework no Chat</button>
        </div>
        ${showJson ? `<pre class="gm-json-pre">${esc(safeRawJson)}</pre>` : ""}
      </div>`;
  }

  function buildCatalog({ rules, eventsData, areasData, expansionData }) {
    const packA = window.MVLife._PACK_A || {};
    const packC = window.MVLife._PACK_C || {};
    const packD = window.MVLife._PACK_D || {};
    const packH = window.MVLife._PACK_H || {};
    const rows = [];
    let seq = 0;
    const add = (tab, patch, type, name, meta, desc, raw = {}) =>
      rows.push({ uid: `row_${seq++}`, tab, patch, type, name: String(name || ""), meta: String(meta || ""), desc: String(desc || ""), raw });

    // Origens, Traços Sorteáveis & Classes
    (rules?.origins || []).forEach((o) => {
      const sp = window.MVLife?.ClassActions?.ORIGIN_SPECIALS?.[o.id];
      add("origins", "Base", "Origem", o.name, o.id, o.desc || "", { ...o, warSpecial: sp || null });
    });
    Object.entries(packD.originTraits || {}).forEach(([ori, arr]) =>
      arr.forEach((t) => add("origins", "Pacote D", `Traço (${ori})`, `${t.icon || ""} ${t.name}`, t.id, t.desc, t))
    );
    (rules?.classes || []).forEach((c) => {
      const sp = window.MVLife?.ClassActions?.CLASS_SPECIALS?.[c.id];
      add("origins", sp ? "Pacote F" : "Base", "Classe", c.name, sp ? `${c.id} • ${sp.archetype}` : c.id, sp ? `${c.desc || ""} | Especial: ${sp.actionLabel}` : (c.desc || ""), { ...c, warSpecial: sp || null });
    });

    // Eventos
    (eventsData?.cycleEvents || []).forEach((e) => add("events", "Base", "Ciclo Base", e.id, "Dimensão X", e.text || "", e));
    (expansionData?.animeCycleEvents || []).forEach((e) => add("events", "Base", "Big 4 Expansão", e.id, e.universe || "Anime", e.text || "", e));
    (packA.iconicAnimeEvents || []).forEach((e) => add("events", "Pacote A", "Momento Icônico", e.title, e.universe, e.text, e));
    (packC.generalEvents || []).forEach((e) => add("events", "Pacote C", "Ciclo Geral/DX", e.npcName, e.id, e.text, e));
    Object.entries(packC.regionalEvents || {}).forEach(([reg, arr]) =>
      arr.forEach((e) => add("events", "Pacote C", `Região (${reg})`, e.npcName, e.id, e.text, { region: reg, ...e }))
    );
    (packC.animeCycleEvents || []).forEach((e) => add("events", "Pacote C", `Big 4 (${e.universe})`, e.npcName, e.id, e.text, e));

    // Quests Teia (com TODAS as 3 etapas extraídas direto de Quests!) + 3 Eventos Globais + 26 Finais
    const dummyState = { stats: { atletismo: 50, vontade: 50, experiencia: 50, arcanismo: 50 }, temperament: {} };
    const qDefs = [
      ["q1_viego", "Pacote A", "A Redenção de Viego", "Alenys/Isobel & Milena Seishiro — 3 etapas + 3 finais"],
      ["q2_dragon", "Pacote A", "O Dragão Selvagem", "Norte de Delfos — 4 rotas (Montador, Caçador, Ovo, Juramento)"],
      ["q3_fenrir", "Pacote A", "Os Fenrir & Delfos", "Oráculo Starly vs Tribo Fenrir — 3 rotas"],
      ["q4_maestro", "Pacote A", "A Ilusão do Maestro", "Continente Negro / Guilda Tártaro / Aizen — 2 rotas"],
      ["q5_infernalis", "Pacote A", "Anomalias da Rua de Trás", "Cidade do Progresso / Grupo Infernalis — 2 rotas"],
      ["q6_kidnapped", "Pacote G", "Meu Sequestrado", "Kael percebe a simulação do Lobby — 2ª ficha aliada C..A"]
    ];
    qDefs.forEach(([id, p, n, d]) => {
      const stages = window.MVLife?.Quests?.inspectWebQuestStages ? window.MVLife.Quests.inspectWebQuestStages(id, dummyState) : [];
      add("quests", p, "Quest Teia", n, id, d, { id, name: n, summary: d, stages });
    });
    [
      ["g_baki", "Pacote A", "Torneio do Baki", "3 lutas progressivas com risco de morte real"],
      ["g_ruin", "Pacote A", "A Ruína de Viego", "Mini-survival de 3 testes até contactar O Aliado"],
      ["g_shadows", "Pacote A", "Invasão à Terra das Sombras", "Expedição em 3 camadas perdendo saúde por rodada"]
    ].forEach(([id, p, n, d]) => {
      const stages = window.MVLife?.Quests?.buildGlobalStepEvent
        ? [1, 2, 3].map((s) => window.MVLife.Quests.buildGlobalStepEvent(dummyState, id, s))
        : [];
      add("quests", p, "Evento Global", n, id, d, { id, name: n, summary: d, stages });
    });
    (packA.endingsAlbum || []).forEach((f) => {
      const p = /Sequestrado|Rendição/i.test(f.cat) ? "Pacote G" : (/4 Joias|Rafael|Tarô|D\.R\.A\.G\.O\.N\./i.test(f.cat) ? "Pacote I" : (/Vínculo|Chefe Extra/i.test(f.cat) ? "Pacote B" : "Pacote A"));
      add("quests", p, "Final Álbum", f.title, f.cat, f.hint, f);
    });

    // Arsenal (Ativas, Passivas, Itens, Técnicas Regionais)
    const dActIds = new Set((packD.actives || []).map((x) => x.id));
    const dPasIds = new Set((packD.passives || []).map((x) => x.id));
    const dItIds  = new Set((packD.items || []).map((x) => x.id));
    (rules?.actives || []).forEach((a) => add("arsenal", dActIds.has(a.id) ? "Pacote D" : "Base", "Ativa", `${a.icon || "⚡"} ${a.name}`, `${a.cost || 10} NX • ${a.universe || "Base"}`, a.desc || "", a));
    (rules?.passives || []).forEach((p) => add("arsenal", dPasIds.has(p.id) ? "Pacote D" : "Base", "Passiva", `${p.icon || "✨"} ${p.name}`, p.universe || p.category || "Base", p.desc || "", p));
    (expansionData?.items || []).forEach((it) => add("arsenal", dItIds.has(it.id) ? "Pacote D" : "Base", "Item", `${it.icon || "🎒"} ${it.name}`, `Rank ${it.rarity || "B"} • ${it.universe || "Base"}`, it.desc || "", it));
    Object.entries(packD.regionalTechPools || {}).forEach(([reg, arr]) =>
      arr.forEach((t) => add("arsenal", "Pacote D", `Técnica (${reg})`, t.name, `${t.statLabel} • ${t.battleLabel}`, t.battleDesc || "", t))
    );

    // Personalidades, Estilos de IA & Desejos
    (window.MVLife?.Bonds?.PERSONALITIES || []).forEach((p, idx) =>
      add("bonds", idx < 5 ? "Pacote C" : "Pacote B", "Personalidade", `${p.icon} ${p.name}`, `Alinhamento favorito: ${p.likes}`, (p.barks?.start || []).join(" / "), p)
    );
    Object.values(window.MVLife?.AITactics?.FIGHT_STYLES || {}).forEach((st) =>
      add("bonds", "Final", "Estilo IA Combate", `${st.icon} ${st.name}`, `Ativas: ${Math.round(st.activeBias * 100)}% • Defesa <${Math.round(st.defendHp * 100)}% HP`, "Comportamento tático de sobrevivência e vitória dos NPCs.", st)
    );
    (window.MVLife?.Intel?.WISH_LIST || []).forEach((w) => add("bonds", "Pacote G", "Desejo", w.label, `Tema: ${w.theme}`, w.desc, w));

    // Guerra v2 & PvE
    (areasData?.areas || []).forEach((a) => add("war_pve", "Base", "Área do Lobby", a.name, a.universe || "Lobby", a.bonus || "", a));
    Object.entries(packH.minionsByUniverse || {}).forEach(([uni, arr]) =>
      arr.forEach((m) => add("war_pve", "Pacote H", `Minion (${uni})`, `${m.icon} ${m.name}`, `HP ${m.hp} • PG ${m.pg} • ${m.xp} XP`, `Tier: ${m.tier}`, m))
    );
    (packH.miniBosses || []).forEach((mb) => add("war_pve", "Pacote H", "Mini-Boss (Drop A)", `${mb.icon} ${mb.name}`, `HP ${mb.hp} • PG ${mb.pg} • ${mb.xp} XP`, `Drop: ${mb.dropItem?.name}`, mb));
    (packH.bosses || []).forEach((b) => add("war_pve", "Pacote H", "Boss MV (+1 Selo)", `${b.icon} ${b.name}`, `HP ${b.hp} • PG ${b.pg} • ${b.xp} XP`, `Drop MV: ${b.dropItem?.name}`, b));
    (window.MVLife?.Endgame?.JEWEL_DEFS || []).forEach((j) => add("war_pve", "Pacote I", "Joia Multiversal", `${j.icon} ${j.name}`, `Teste: ${j.statLbl}`, j.item?.desc || "", j));

    // Sinergias, Tarô & Conquistas
    (window.MVLife?.Endgame?.SYNERGY_DEFS || []).forEach((s) => add("endgame", "Pacote I", "Sinergia", `${s.icon} ${s.name}`, s.transform, s.reqDesc, s));
    (window.MVLife?.Endgame?.TAROT_CARDS || []).forEach((t) => add("endgame", "Pacote I", "Tarô Arcano", t.name, `Alinhamento: ${t.align}`, t.desc, t));
    (window.MVLife?.Meta?.ACHIEVEMENTS || []).forEach((a) => add("endgame", /pve_|syn_|cpjaur_|dragon_|pact_|jewels|corpse|tarot|legend_card|sys_destroyer/.test(a.id) ? "Pacote I" : "Base", "Conquista", `${a.icon} ${a.title}`, a.id, a.desc, a));

    // Destruidores Comunitários
    const allDest = window.MVLife?.Endgame?.getAllCommunityDestroyers ? window.MVLife.Endgame.getAllCommunityDestroyers() : [];
    allDest.forEach((d) => add("destroyers", "Final", d._local ? "Local" : "Site (JSON)", `💀 ${d.name}`, `${d.originId}/${d.classId} • Pot ${d.potential} • Por: ${d.owner || "Jogador"}`, d.title || "Destruidor Comunitário", d));

    return rows;
  }

  function render(container, deps) {
    if (!container) return;
    const rows = buildCatalog(deps);
    const byUid = new Map(rows.map((r) => [r.uid, r]));
    const patchCounts = {};
    rows.forEach((r) => { patchCounts[r.patch] = (patchCounts[r.patch] || 0) + 1; });

    const q = searchTerm.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (activeTab !== "overview" && r.tab !== activeTab) return false;
      if (activePatch !== "ALL" && r.patch !== activePatch) return false;
      if (q && !(r.name.toLowerCase().includes(q) || r.meta.toLowerCase().includes(q) || r.desc.toLowerCase().includes(q) || r.type.toLowerCase().includes(q) || r.patch.toLowerCase().includes(q))) return false;
      return true;
    });

    const tabsHtml = TABS.map((t) =>
      `<button type="button" class="gm-tab-pill ${activeTab === t.id ? "active" : ""}" data-gm-tab="${t.id}">${t.label}</button>`
    ).join("");

    const patchOpts = PATCHES.map((p) =>
      `<option value="${p}" ${activePatch === p ? "selected" : ""}>${p === "ALL" ? `Todos os Patchs (${rows.length})` : `${p} (${patchCounts[p] || 0})`}</option>`
    ).join("");

    let bodyHtml = "";
    if (activeTab === "overview" && !q && activePatch === "ALL") {
      const summaryCards = PATCHES.filter((p) => p !== "ALL").map((p) => `
        <div class="gm-stat-card" data-gm-jump-patch="${p}" style="cursor:pointer;">
          <small style="color:var(--tech);">${p}</small>
          <strong style="font-size:20px;color:#fef3c7;">${patchCounts[p] || 0}</strong>
          <span style="font-size:10.5px;color:#94a3b8;">registros detectados</span>
        </div>`).join("");
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:8px;margin-bottom:14px;">${summaryCards}</div>
        <p style="font-size:12px;color:#94a3b8;">Total na Database Viva: <b style="color:#fff;">${rows.length} registros</b>. Clique em qualquer aba acima e depois em qualquer card para <b>expandir todos os textos, escolhas e JSON</b>!</p>`;
    } else {
      const destBar = activeTab === "destroyers"
        ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <button type="button" id="btn-gm-import-dest" class="btn btn-purple">📥 Colar JSON de Jogador (Destruidor)</button>
            <button type="button" id="btn-gm-export-comm" class="btn btn-green">📋 Copiar community-destroyers.json</button>
          </div>` : "";
      bodyHtml = `
        ${destBar}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:11.5px;color:#94a3b8;">
          <span>Exibindo <b>${filtered.length}</b> registro(s) — clique em qualquer card para expandir detalhes &amp; JSON:</span>
          <button type="button" class="bond-mini-btn" id="btn-gm-expand-all">↕ Expandir / Recolher Todos</button>
        </div>
        <div class="gm-db-list">
          ${filtered.slice(0, 150).map((r) => {
            const isOpen = expandedIds.has(r.uid);
            return `
            <div class="gm-db-row ${isOpen ? "open" : ""}">
              <div class="gm-row-head" data-gm-toggle-row="${r.uid}" style="cursor:pointer;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="color:#f8fafc;font-size:12.5px;">${isOpen ? "▾" : "▸"} ${esc(r.name)}</strong>
                  <div style="display:flex;gap:4px;">
                    <span class="ar-pill spec">${esc(r.patch)}</span>
                    <span class="ar-pill">${esc(r.type)}</span>
                  </div>
                </div>
                ${r.meta ? `<div style="font-size:10.5px;color:var(--tech);margin-top:2px;">${esc(r.meta)}</div>` : ""}
                ${r.desc ? `<div style="font-size:11.5px;color:#cbd5e1;margin-top:4px;line-height:1.45;">${esc(r.desc)}</div>` : ""}
              </div>
              ${isOpen ? formatDetailsHtml(r) : ""}
            </div>`;
          }).join("") || `<p style="color:#94a3b8;font-size:12px;">Nenhum registro encontrado para este filtro.</p>`}
        </div>`;
    }

    container.innerHTML = `
      <div class="gm-insp-bar">
        <input type="text" id="gm-insp-search" value="${esc(searchTerm)}" placeholder="🔎 Pesquisar em toda a Database (nome, efeito, universo, patch...)" />
        <select id="gm-insp-patch">${patchOpts}</select>
      </div>
      <div class="gm-tab-strip">${tabsHtml}</div>
      <div>${bodyHtml}</div>`;

    container.querySelectorAll("[data-gm-tab]").forEach((b) => b.addEventListener("click", () => { activeTab = b.dataset.gmTab; render(container, deps); }));
    container.querySelectorAll("[data-gm-jump-patch]").forEach((b) => b.addEventListener("click", () => { activePatch = b.dataset.gmJumpPatch; render(container, deps); }));
    container.querySelector("#gm-insp-search")?.addEventListener("input", (e) => { searchTerm = e.target.value; render(container, deps); });
    container.querySelector("#gm-insp-patch")?.addEventListener("change", (e) => { activePatch = e.target.value; render(container, deps); });

    container.querySelectorAll("[data-gm-toggle-row]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.gmToggleRow;
      if (expandedIds.has(id)) expandedIds.delete(id); else expandedIds.add(id);
      render(container, deps);
    }));
    container.querySelectorAll("[data-gm-toggle-json]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.gmToggleJson;
      if (jsonOpenIds.has(id)) jsonOpenIds.delete(id); else jsonOpenIds.add(id);
      render(container, deps);
    }));
    container.querySelectorAll("[data-gm-copy-rework]").forEach((el) => el.addEventListener("click", () => {
      const row = byUid.get(el.dataset.gmCopyRework);
      if (!row) return;
      const payload = `[REWORK GM • ${row.patch} • ${row.type}: ${row.name}]\n` + JSON.stringify(row.raw, (k, v) => (typeof v === "function" ? "[Função]" : v), 2);
      navigator.clipboard?.writeText(payload).then(() => alert(`✔ "${row.name}" copiado! Cole no chat para fazer rework.`)).catch(() => alert(payload));
    }));
    container.querySelector("#btn-gm-expand-all")?.addEventListener("click", () => {
      const anyClosed = filtered.slice(0, 40).some((r) => !expandedIds.has(r.uid));
      filtered.slice(0, 40).forEach((r) => { if (anyClosed) expandedIds.add(r.uid); else expandedIds.delete(r.uid); });
      render(container, deps);
    });
    container.querySelector("#btn-gm-import-dest")?.addEventListener("click", () => {
      const raw = prompt("Cole o JSON copiado pelo jogador no botão 'Salvar como Destruidor de Sistemas':");
      if (!raw) return;
      const res = window.MVLife?.Endgame?.importCommunityDestroyerJson?.(raw);
      alert(res?.ok ? `✔ "${res.entry.name}" adicionado!` : ("Erro: " + (res?.msg || "JSON inválido")));
      render(container, deps);
    });
    container.querySelector("#btn-gm-export-comm")?.addEventListener("click", () => {
      const all = window.MVLife?.Endgame?.getAllCommunityDestroyers?.() || [];
      const out = JSON.stringify({ version: 1, destroyers: all.map(({ _local, ...rest }) => rest) }, null, 2);
      navigator.clipboard?.writeText(out).then(() => alert("✔ JSON completo copiado! Cole em data/community-destroyers.json.")).catch(() => alert(out));
    });
  }

  return { render, buildCatalog };
})();
