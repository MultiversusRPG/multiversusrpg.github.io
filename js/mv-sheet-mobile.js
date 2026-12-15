window.MVSheetMobile = (() => {
  const LS_SHEETS = "mv_foundry_sheets_v1";
  let sheets = [];
  let activeId = null;
  let subView = "menu"; // menu | profile | stats | powers | survivor
  let mountId = null;

  const loadLocal = () => { try { return JSON.parse(localStorage.getItem(LS_SHEETS) || "[]"); } catch { return []; } };
  const saveLocal = () => { try { localStorage.setItem(LS_SHEETS, JSON.stringify(sheets)); } catch (_) {} };

  function normalizeSheet(raw) {
    if (!raw) return null;
    const actor = raw.actor || raw;
    if (!actor || !actor.name) return null;
    const sys = actor.system || {};
    const flg = actor.flags || {};
    // Detecta flags customizadas do Multiversus OS (se existirem)
    const mvFlag = flg.multiversus || flg["multiversus-os"] || flg.wildtalents || Object.values(flg).find((v) => v && typeof v === "object" && (v.pg || v.nexus || v.wallpaper || v.origem || v.origin)) || {};
    return {
      id: actor.id || ("sh_" + Date.now()),
      name: actor.name,
      ownerUser: raw.ownerUser || "Jogador",
      exportedAt: raw.exportedAt || new Date().toISOString(),
      img: actor.img || "",
      wallpaper: mvFlag.wallpaper || mvFlag.bgUrl || raw.wallpaper || "",
      accent: mvFlag.accent || mvFlag.color || "#22c55e",
      origin: mvFlag.origem || mvFlag.origin || "Desconhecida",
      level: mvFlag.level || mvFlag.lvl || 1,
      pg: mvFlag.pg || mvFlag.warPotential || 0,
      pointsTotal: mvFlag.pointTotal ?? sys.pointTotal ?? 0,
      pointsAvail: mvFlag.pointsAvail ?? sys.xp ?? 0,
      willpower: mvFlag.willpower ?? sys.willpower ?? 0,
      willMax: mvFlag.willMax ?? sys.baseWill ?? sys.willpower ?? 0,
      nexus: mvFlag.nexus ?? 0,
      nexusMax: mvFlag.nexusMax ?? mvFlag.willMax ?? 0,
      stats: sys.stats || {},
      silhouette: Array.isArray(sys.silhouette) ? sys.silhouette : [],
      items: Array.isArray(actor.items) ? actor.items : [],
      notes: sys.notes || "",
      rawFlags: flg
    };
  }

  function upsertSheet(raw) {
    const norm = normalizeSheet(raw);
    if (!norm) return null;
    const idx = sheets.findIndex((s) => s.id === norm.id || s.name === norm.name);
    if (idx >= 0) sheets[idx] = norm;
    else sheets.unshift(norm);
    activeId = norm.id;
    saveLocal();
    return norm;
  }

  async function init(containerId) {
    mountId = containerId;
    sheets = loadLocal();

    // 1. Tenta carregar fichas sincronizadas pela Ponte do Foundry no GitHub (zero Supabase)
    try {
      const res = await fetch("./data/fichas-sync.json?v=" + Date.now());
      if (res.ok) {
        const data = await res.json();
        const arr = Array.isArray(data) ? data : (data.sheets || data.actors || []);
        arr.forEach((s) => upsertSheet(s));
      }
    } catch (_) {}

    // 2. Verifica se chegou uma ficha via link direto (#sheet=base64)
    try {
      const hash = window.location.hash || "";
      if (hash.startsWith("#sheet=")) {
        const b64 = decodeURIComponent(hash.slice(7));
        const json = decodeURIComponent(escape(atob(b64)));
        const parsed = JSON.parse(json);
        if (upsertSheet(parsed)) {
          subView = "profile";
          history.replaceState(null, "", window.location.pathname + window.location.search);
        }
      }
    } catch (_) {}

    if (!activeId && sheets.length) activeId = sheets[0].id;
    bindEvents();
    render();
  }

  function render() {
    const root = document.getElementById(mountId);
    if (!root) return;
    const cur = sheets.find((s) => s.id === activeId) || sheets[0] || null;

    const selectorHtml = sheets.length
      ? `<select id="mvos-sheet-sel" class="mvos-btn" style="max-width:210px;">
          ${sheets.map((s) => `<option value="${s.id}" ${cur && s.id === cur.id ? "selected" : ""}>${s.name} (${s.ownerUser})</option>`).join("")}
        </select>`
      : "";

    let bodyHtml = "";
    if (!cur) {
      bodyHtml = `
        <div class="mvos-card" style="text-align:center;padding:28px 16px;">
          <h3 style="color:var(--os-accent);margin-bottom:8px;">MULTIVERSUS OS // TERMINAL MOBILE</h3>
          <p style="font-size:13px;color:#94a3b8;max-width:520px;margin:0 auto 14px;">
            Nenhuma ficha carregada ainda. Clique em <b>🌐 Exportar Pro Site</b> na sua ficha do Foundry VTT para abrir direto aqui ou importe o arquivo <code>.json</code> abaixo (salvo localmente no seu celular).
          </p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <label class="mvos-btn active" style="cursor:pointer;">📂 Importar Ficha (.json)<input type="file" id="mvos-inp-file" accept=".json" style="display:none;" /></label>
            <button type="button" id="mvos-btn-paste" class="mvos-btn">📋 Colar JSON da Ficha</button>
          </div>
        </div>`;
    } else if (subView === "menu") {
      bodyHtml = `
        <div class="mvos-card">
          <div class="mvos-hero">
            <div style="display:flex;align-items:center;gap:12px;">
              ${cur.img ? `<img src="${cur.img}" class="mvos-avatar" onerror="this.remove()" />` : ""}
              <div>
                <div style="font-size:10px;color:#94a3b8;">CODENAME • ${cur.ownerUser.toUpperCase()}</div>
                <h2 style="margin:2px 0;color:#fff;font-size:20px;">${cur.name.toUpperCase()}</h2>
                <span class="mvos-badge">LVL ${cur.level}</span>
                ${cur.pg ? `<span class="mvos-badge" style="margin-left:5px;">⚡ ${cur.pg} PG</span>` : ""}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" id="mvos-btn-visual" class="mvos-btn">🎨 Fundo/Cor</button>
              <label class="mvos-btn" style="cursor:pointer;">📂 Importar<input type="file" id="mvos-inp-file" accept=".json" style="display:none;" /></label>
              <button type="button" id="mvos-btn-paste" class="mvos-btn">📋 Colar JSON</button>
            </div>
          </div>
        </div>
        <div class="mvos-menu-grid">
          <button type="button" class="mvos-tile" data-mvos-view="profile"><span>🪪</span>PERFIL</button>
          <button type="button" class="mvos-tile" data-mvos-view="stats"><span>🧬</span>ATRIBUTOS</button>
          <button type="button" class="mvos-tile" data-mvos-view="powers"><span>⚡</span>TALENTOS (${cur.items.length})</button>
          <button type="button" class="mvos-tile" data-mvos-view="survivor"><span>💚</span>SOBREVIVENTE</button>
        </div>`;
    } else if (subView === "profile") {
      bodyHtml = `
        <button type="button" class="mvos-btn" data-mvos-view="menu" style="margin-bottom:10px;">← [ VOLTAR AO MENU ]</button>
        <div class="mvos-card">
          <div class="mvos-hero">
            <div style="display:flex;gap:12px;align-items:center;">
              ${cur.img ? `<img src="${cur.img}" class="mvos-avatar" onerror="this.remove()" />` : ""}
              <div>
                <small style="color:#94a3b8;">CODENAME</small>
                <h2 style="margin:2px 0;color:#fff;">${cur.name.toUpperCase()}</h2>
                <small style="color:var(--os-accent);">ORIGEM: ${String(cur.origin).toUpperCase()}</small>
              </div>
            </div>
            <div style="text-align:right;font-size:12px;">
              <div>Pontos Totais: <b style="color:var(--os-accent);">${cur.pointsTotal}</b></div>
              <div>Disponíveis: <b>${cur.pointsAvail}</b></div>
              ${cur.pg ? `<div>Potencial de Guerra: <b style="color:#fde047;">${cur.pg} PG</b></div>` : ""}
            </div>
          </div>
        </div>
        <div class="mvos-card">
          <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span>Força de Vontade</span><b style="color:var(--os-accent);">${cur.willpower} / ${cur.willMax}</b></div>
          <div style="display:flex;justify-content:space-between;"><span>Energia Nexus</span><b style="color:#38bdf8;">${cur.nexus} / ${cur.nexusMax}</b></div>
        </div>
        ${cur.notes ? `<div class="mvos-card"><small style="color:var(--os-accent);">ANOTAÇÕES</small><p style="font-size:12.5px;margin-top:6px;white-space:pre-wrap;">${cur.notes}</p></div>` : ""}`;
    } else if (subView === "stats") {
      const labels = { body: "CORPO", coordination: "COORDENAÇÃO", sense: "SENTIDOS", mind: "MENTE", charm: "CHARME", command: "COMANDO" };
      const rows = Object.entries(labels).map(([k, lbl]) => {
        const val = cur.stats[k] ?? "1d";
        return `<div class="mvos-stat-row"><strong>${lbl}</strong><span class="mvos-badge">${val}</span></div>`;
      }).join("");
      bodyHtml = `
        <button type="button" class="mvos-btn" data-mvos-view="menu" style="margin-bottom:10px;">← [ VOLTAR AO MENU ]</button>
        <div class="mvos-card"><h4 style="margin:0 0 10px;color:var(--os-accent);">run/stats.exe — ATRIBUTOS</h4>${rows}</div>`;
    } else if (subView === "powers") {
      const rows = cur.items.length ? cur.items.map((it) => `
        <div class="mvos-power">
          ${it.img && /^https?:\/\//i.test(it.img) ? `<img src="${it.img}" onerror="this.remove()" />` : ""}
          <div style="min-width:0;flex:1;">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <strong style="color:#fff;font-size:13.5px;">${it.name}</strong>
              <span class="mvos-badge">${(it.type || "power").toUpperCase()}</span>
            </div>
            ${it.desc ? `<p style="font-size:12px;color:#cbd5e1;margin:5px 0 0;line-height:1.45;">${it.desc}</p>` : `<small style="color:#64748b;">Sem descrição textual.</small>`}
          </div>
        </div>`).join("") : `<p style="color:#94a3b8;font-size:13px;">Nenhum talento ou item registrado.</p>`;
      bodyHtml = `
        <button type="button" class="mvos-btn" data-mvos-view="menu" style="margin-bottom:10px;">← [ VOLTAR AO MENU ]</button>
        <div class="mvos-card"><h4 style="margin:0 0 10px;color:var(--os-accent);">run/powers.exe — TALENTOS &amp; ITENS (${cur.items.length})</h4>${rows}</div>`;
    } else if (subView === "survivor") {
      const parts = cur.silhouette.map((p) => {
        const boxes = Number(p.boxes || 0);
        const shock = Number(p.shockDamage || 0);
        const kill = Number(p.killingDamage || 0);
        const free = Math.max(0, boxes - shock - kill);
        return `<div class="mvos-stat-row">
          <div><strong>${p.name}</strong> <small style="color:#94a3b8;">(Loc ${p.hitLocations})</small></div>
          <div style="font-size:12px;">💚 ${free}/${boxes} ${shock ? `• 🟡 ${shock}S` : ""} ${kill ? `• 🔴 ${kill}K` : ""}</div>
        </div>`;
      }).join("");
      bodyHtml = `
        <button type="button" class="mvos-btn" data-mvos-view="menu" style="margin-bottom:10px;">← [ VOLTAR AO MENU ]</button>
        <div class="mvos-card"><h4 style="margin:0 0 10px;color:var(--os-accent);">SILHUETA DE SAÚDE</h4>${parts || "<p>Sem dados de silhueta.</p>"}</div>`;
    }

    root.innerHTML = `
      <div class="mvos-wrap" style="--os-accent:${cur?.accent || "#22c55e"};--os-accent-dim:${(cur?.accent || "#22c55e")}44;">
        ${cur?.wallpaper ? `<div class="mvos-bg" style="background-image:url('${cur.wallpaper}');"></div>` : ""}
        <div class="mvos-inner">
          <div class="mvos-topbar">
            <span>● ONLINE • MULTIVERSUS OS // TERMINAL_OS</span>
            <div style="display:flex;gap:6px;align-items:center;">${selectorHtml}</div>
          </div>
          ${bodyHtml}
        </div>
      </div>`;
  }

  function bindEvents() {
    if (window._mvosBound) return;
    window._mvosBound = true;
    document.addEventListener("click", (e) => {
      const vBtn = e.target.closest("[data-mvos-view]");
      if (vBtn) { subView = vBtn.dataset.mvosView; render(); return; }
      if (e.target.closest("#mvos-btn-paste")) {
        const txt = prompt("Cole aqui o JSON copiado pelo botão 'Exportar Pro Site' no Foundry:");
        if (!txt) return;
        try {
          if (upsertSheet(JSON.parse(txt))) { subView = "profile"; render(); }
          else alert("JSON de ficha inválido.");
        } catch (err) { alert("Erro no JSON: " + err.message); }
      }
      if (e.target.closest("#mvos-btn-visual")) {
        const cur = sheets.find((s) => s.id === activeId);
        if (!cur) return;
        const wp = prompt("URL da imagem de fundo (ex: wallpaper do personagem):", cur.wallpaper || "");
        if (wp !== null) cur.wallpaper = wp.trim();
        const col = prompt("Cor tema em HEX (ex: #22c55e verde, #38bdf8 azul, #f43f5e vermelho, #e8b95a ouro):", cur.accent || "#22c55e");
        if (col && /^#[0-9a-f]{3,6}$/i.test(col.trim())) cur.accent = col.trim();
        saveLocal();
        render();
      }
    });
    document.addEventListener("change", (e) => {
      if (e.target.id === "mvos-sheet-sel") { activeId = e.target.value; render(); }
      if (e.target.id === "mvos-inp-file") {
        const f = e.target.files?.[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            if (upsertSheet(JSON.parse(String(r.result || "")))) { subView = "profile"; render(); }
          } catch (err) { alert("Arquivo inválido: " + err.message); }
        };
        r.readAsText(f);
      }
    });
  }

  return { init, render, upsertSheet };
})();
