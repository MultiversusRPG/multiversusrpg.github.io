window.MVLife = window.MVLife || {};

window.MVLife.GMInspector = (() => {
  let activeTab = "overview";
  let activePatch = "ALL";
  let searchTerm = "";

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

  function buildCatalog({ rules, eventsData, areasData, expansionData }) {
    const packA = window.MVLife._PACK_A || {};
    const packC = window.MVLife._PACK_C || {};
    const packD = window.MVLife._PACK_D || {};
    const packH = window.MVLife._PACK_H || {};
    const rows = [];
    const add = (tab, patch, type, name, meta, desc) => rows.push({ tab, patch, type, name: String(name || ""), meta: String(meta || ""), desc: String(desc || "") });

    // Origens, Classes e Traços sorteáveis
    (rules?.origins || []).forEach((o) => add("origins", "Base", "Origem", o.name, o.id, o.desc || ""));
    Object.entries(packD.originTraits || {}).forEach(([ori, arr]) =>
      arr.forEach((t) => add("origins", "Pacote D", `Traço (${ori})`, `${t.icon || ""} ${t.name}`, t.id, t.desc))
    );
    (rules?.classes || []).forEach((c) => {
      const sp = window.MVLife?.ClassActions?.CLASS_SPECIALS?.[c.id];
      add("origins", sp ? "Pacote F" : "Base", "Classe", c.name, sp ? `${c.id} • ${sp.archetype}` : c.id, sp ? `${c.desc || ""} | Especial: ${sp.actionLabel} — ${sp.actionDesc}` : (c.desc || ""));
    });

    // Eventos (Base + Expansão + Pacote C + Big 4 Icônicos)
    (eventsData?.cycleEvents || []).forEach((e) => add("events", "Base", "Ciclo Base", e.id, "Dimensão X", e.text || ""));
    (expansionData?.animeCycleEvents || []).forEach((e) => add("events", "Base", "Big 4 Expansão", e.id, e.universe || "Anime", e.text || ""));
    (packA.iconicAnimeEvents || []).forEach((e) => add("events", "Pacote A", "Momento Icônico", e.title, e.universe, e.text));
    (packC.generalEvents || []).forEach((e) => add("events", "Pacote C", "Ciclo Geral/DX", e.npcName, e.id, e.text));
    Object.entries(packC.regionalEvents || {}).forEach(([reg, arr]) =>
      arr.forEach((e) => add("events", "Pacote C", `Região (${reg})`, e.npcName, e.id, e.text))
    );
    (packC.animeCycleEvents || []).forEach((e) => add("events", "Pacote C", `Big 4 (${e.universe})`, e.npcName, e.id, e.text));

    // Quests Teia (6) + 3 Eventos Globais + 26 Finais do Álbum
    [
      ["q1_viego", "Pacote A", "A Redenção de Viego", "Alenys/Isobel & Milena Seishiro — 3 etapas + 3 finais"],
      ["q2_dragon", "Pacote A", "O Dragão Selvagem", "Norte de Delfos — 4 rotas (Montador, Caçador, Ovo, Juramento)"],
      ["q3_fenrir", "Pacote A", "Os Fenrir & Delfos", "Oráculo Starly vs Tribo Fenrir — 3 rotas"],
      ["q4_maestro", "Pacote A", "A Ilusão do Maestro", "Continente Negro / Guilda Tártaro / Aizen — 2 rotas"],
      ["q5_infernalis", "Pacote A", "Anomalias da Rua de Trás", "Cidade do Progresso / Grupo Infernalis — 2 rotas"],
      ["q6_kidnapped", "Pacote G", "Meu Sequestrado", "Kael percebe a simulação do Lobby — 2ª ficha aliada C..A"]
    ].forEach(([id, p, n, d]) => add("quests", p, "Quest Teia", n, id, d));
    [
      ["g_baki", "Pacote A", "Torneio do Baki", "3 lutas progressivas com risco de morte real"],
      ["g_ruin", "Pacote A", "A Ruína de Viego", "Mini-survival de 3 testes até contactar O Aliado"],
      ["g_shadows", "Pacote A", "Invasão à Terra das Sombras", "Expedição em 3 camadas perdendo saúde por rodada"]
    ].forEach(([id, p, n, d]) => add("quests", p, "Evento Global", n, id, d));
    (packA.endingsAlbum || []).forEach((f) => {
      const p = /Sequestrado|Rendição/i.test(f.cat) ? "Pacote G" : (/4 Joias|Rafael|Tarô|D\.R\.A\.G\.O\.N\./i.test(f.cat) ? "Pacote I" : (/Vínculo|Chefe Extra/i.test(f.cat) ? "Pacote B" : "Pacote A"));
      add("quests", p, "Final Álbum", f.title, f.cat, f.hint);
    });

    // Arsenal (Ativas, Passivas, Itens, Técnicas Regionais)
    const dActIds = new Set((packD.actives || []).map((x) => x.id));
    const dPasIds = new Set((packD.passives || []).map((x) => x.id));
    const dItIds  = new Set((packD.items || []).map((x) => x.id));
    (rules?.actives || []).forEach((a) => add("arsenal", dActIds.has(a.id) ? "Pacote D" : "Base", "Ativa", `${a.icon || "⚡"} ${a.name}`, `${a.cost || 10} NX • ${a.universe || "Base"}`, a.desc || ""));
    (rules?.passives || []).forEach((p) => add("arsenal", dPasIds.has(p.id) ? "Pacote D" : "Base", "Passiva", `${p.icon || "✨"} ${p.name}`, p.universe || p.category || "Base", p.desc || ""));
    (expansionData?.items || []).forEach((it) => add("arsenal", dItIds.has(it.id) ? "Pacote D" : "Base", "Item", `${it.icon || "🎒"} ${it.name}`, `Rank ${it.rarity || "B"} • ${it.universe || "Base"}`, it.desc || ""));
    Object.entries(packD.regionalTechPools || {}).forEach(([reg, arr]) =>
      arr.forEach((t) => add("arsenal", "Pacote D", `Técnica (${reg})`, t.name, `${t.statLabel} • ${t.battleLabel}`, t.battleDesc || ""))
    );

    // Personalidades & Desejos
    (window.MVLife?.Bonds?.PERSONALITIES || []).forEach((p, idx) =>
      add("bonds", idx < 5 ? "Pacote C" : "Pacote B", "Personalidade", `${p.icon} ${p.name}`, `Gosta de: ${p.likes}`, (p.barks?.start || []).join(" / "))
    );
    (window.MVLife?.Intel?.WISH_LIST || []).forEach((w) => add("bonds", "Pacote G", "Desejo", w.label, `Tema: ${w.theme}`, w.desc));

    // Guerra v2 & PvE (Áreas, Minions, Mini-Bosses, Bosses, 4 Joias)
    (areasData?.areas || []).forEach((a) => add("war_pve", "Base", "Área do Lobby", a.name, a.universe || "Lobby", a.bonus || ""));
    Object.entries(packH.minionsByUniverse || {}).forEach(([uni, arr]) =>
      arr.forEach((m) => add("war_pve", "Pacote H", `Minion (${uni})`, `${m.icon} ${m.name}`, `HP ${m.hp} • PG ${m.pg} • ${m.xp} XP`, `Tier: ${m.tier}`))
    );
    (packH.miniBosses || []).forEach((mb) => add("war_pve", "Pacote H", "Mini-Boss (Drop A)", `${mb.icon} ${mb.name}`, `HP ${mb.hp} • PG ${mb.pg} • ${mb.xp} XP`, `Drop: ${mb.dropItem?.name}`));
    (packH.bosses || []).forEach((b) => add("war_pve", "Pacote H", "Boss MV (+1 Selo)", `${b.icon} ${b.name}`, `HP ${b.hp} • PG ${b.pg} • ${b.xp} XP`, `Drop MV: ${b.dropItem?.name}`));
    (window.MVLife?.Endgame?.JEWEL_DEFS || []).forEach((j) => add("war_pve", "Pacote I", "Joia Multiversal", `${j.icon} ${j.name}`, `Teste: ${j.statLbl}`, j.item?.desc || ""));

    // Sinergias, Tarô & Conquistas
    (window.MVLife?.Endgame?.SYNERGY_DEFS || []).forEach((s) => add("endgame", "Pacote I", "Sinergia", `${s.icon} ${s.name}`, s.transform, s.reqDesc));
    (window.MVLife?.Endgame?.TAROT_CARDS || []).forEach((t) => add("endgame", "Pacote I", "Tarô Arcano", t.name, `Alinhamento: ${t.align}`, t.desc));
    (window.MVLife?.Meta?.ACHIEVEMENTS || []).forEach((a) => add("endgame", /pve_|syn_|cpjaur_|dragon_|pact_|jewels|corpse|tarot|legend_card|sys_destroyer/.test(a.id) ? "Pacote I" : "Base", "Conquista", `${a.icon} ${a.title}`, a.id, a.desc));

    // Destruidores de Sistemas da Comunidade
    const allDest = window.MVLife?.Endgame?.getAllCommunityDestroyers ? window.MVLife.Endgame.getAllCommunityDestroyers() : [];
    allDest.forEach((d) => add("destroyers", "Final", d._local ? "Local" : "Site (JSON)", `💀 ${d.name}`, `${d.originId}/${d.classId} • Pot ${d.potential} • Por: ${d.owner || "Jogador"}`, d.title || "Destruidor de Sistemas Comunitário"));

    return rows;
  }

  function render(container, deps) {
    if (!container) return;
    const rows = buildCatalog(deps);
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
        <p style="font-size:12px;color:#94a3b8;">Total na Database Viva: <b style="color:#fff;">${rows.length} registros</b> separados por Patch. Clique em qualquer card de Patch acima ou use as abas e a busca para inspecionar tudo.</p>`;
    } else if (activeTab === "destroyers") {
      const itemsHtml = filtered.map((r) => `
        <div class="gm-db-row">
          <div style="display:flex;justify-content:space-between;gap:8px;"><strong>${r.name}</strong><span class="ar-rar">${r.type}</span></div>
          <div style="font-size:11px;color:var(--tech);">${r.meta}</div>
          <div style="font-size:11.5px;color:#cbd5e1;margin-top:3px;">${r.desc}</div>
        </div>`).join("") || `<p style="color:#94a3b8;font-size:12px;">Nenhum Destruidor cadastrado ainda.</p>`;
      bodyHtml = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <button type="button" id="btn-gm-import-dest" class="btn btn-purple">📥 Colar JSON de Jogador (Destruidor)</button>
          <button type="button" id="btn-gm-export-comm" class="btn btn-green">📋 Copiar community-destroyers.json</button>
        </div>
        <div class="gm-db-list">${itemsHtml}</div>`;
    } else {
      bodyHtml = `
        <div style="font-size:11.5px;color:#94a3b8;margin-bottom:8px;">Exibindo <b>${filtered.length}</b> registro(s):</div>
        <div class="gm-db-list">
          ${filtered.slice(0, 140).map((r) => `
            <div class="gm-db-row">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong style="color:#f8fafc;font-size:12.5px;">${r.name}</strong>
                <div style="display:flex;gap:4px;">
                  <span class="ar-pill spec">${r.patch}</span>
                  <span class="ar-pill">${r.type}</span>
                </div>
              </div>
              ${r.meta ? `<div style="font-size:10.5px;color:var(--tech);margin-top:2px;">${r.meta}</div>` : ""}
              ${r.desc ? `<div style="font-size:11.5px;color:#cbd5e1;margin-top:4px;line-height:1.45;">${r.desc}</div>` : ""}
            </div>`).join("") || `<p style="color:#94a3b8;font-size:12px;">Nenhum registro encontrado para este filtro.</p>`}
        </div>`;
    }

    container.innerHTML = `
      <div class="gm-insp-bar">
        <input type="text" id="gm-insp-search" value="${searchTerm.replace(/"/g, "&quot;")}" placeholder="🔎 Pesquisar em toda a Database (nome, efeito, universo, patch...)" />
        <select id="gm-insp-patch">${patchOpts}</select>
      </div>
      <div class="gm-tab-strip">${tabsHtml}</div>
      <div>${bodyHtml}</div>`;

    container.querySelectorAll("[data-gm-tab]").forEach((b) => b.addEventListener("click", () => { activeTab = b.dataset.gmTab; render(container, deps); }));
    container.querySelectorAll("[data-gm-jump-patch]").forEach((b) => b.addEventListener("click", () => { activePatch = b.dataset.gmJumpPatch; render(container, deps); }));
    const sInp = container.querySelector("#gm-insp-search");
    if (sInp) {
      sInp.addEventListener("input", (e) => { searchTerm = e.target.value; render(container, deps); });
    }
    container.querySelector("#gm-insp-patch")?.addEventListener("change", (e) => { activePatch = e.target.value; render(container, deps); });

    container.querySelector("#btn-gm-import-dest")?.addEventListener("click", () => {
      const raw = prompt("Cole o JSON copiado pelo jogador no botão 'Registrar como Destruidor de Sistemas':");
      if (!raw) return;
      const res = window.MVLife?.Endgame?.importCommunityDestroyerJson?.(raw);
      alert(res?.ok ? `✔ "${res.entry.name}" adicionado! Agora ele pode invadir Guerras.` : ("Erro: " + (res?.msg || "JSON inválido")));
      render(container, deps);
    });
    container.querySelector("#btn-gm-export-comm")?.addEventListener("click", () => {
      const all = window.MVLife?.Endgame?.getAllCommunityDestroyers?.() || [];
      const out = JSON.stringify({ version: 1, destroyers: all.map(({ _local, ...rest }) => rest) }, null, 2);
      navigator.clipboard?.writeText(out).then(() => alert("✔ JSON completo copiado! Cole em jogos/multiversus-life/data/community-destroyers.json no GitHub.")).catch(() => alert(out));
    });
  }

  return { render, buildCatalog };
})();
