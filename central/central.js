(async () => {
  const FALLBACK_IMG = "https://placehold.co/400x240/0b1224/00d4ff?text=Multiversus";
  const STORAGE_KEY = "mv_linked_foundry_user";
  const RAR_COLORS = {
    comum: "#94a3b8", incomum: "#22c55e", raro: "#38bdf8",
    épico: "#a855f7", epico: "#a855f7", lendário: "#f59e0b", lendario: "#f59e0b",
    mítico: "#f43f5e", mitico: "#f43f5e", universal: "#22c55e"
  };

  let SYNC = null;
  let linkedKey = (localStorage.getItem(STORAGE_KEY) || "").trim().toLowerCase();
  let currentMarketTab = "net";
  let currentTag = "";

  const esc = (s = "") => String(s).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));

  const renderRichContent = (raw = "") => {
    const str = String(raw || "").trim();
    if (!str) return "";
    if (/<(div|header|section|main|style|h[1-6]|p|span|table|ul|ol|img|article|footer)\b/i.test(str)) {
      const safe = str
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
      return `<div class="rich-html-box">${safe}</div>`;
    }
    const lines = esc(str).split(/\r?\n/);
    let out = "", inList = false;
    for (const line of lines) {
      const t = line.trim();
      if (/^#{1,3}\s+/.test(t)) {
        if (inList) { out += "</ul>"; inList = false; }
        out += `<h4 class="md-h">${t.replace(/^#{1,3}\s+/, "")}</h4>`;
      } else if (/^[-•*]\s+/.test(t)) {
        if (!inList) { out += "<ul class='md-ul'>"; inList = true; }
        out += `<li>${t.replace(/^[-•*]\s+/, "")}</li>`;
      } else if (!t) {
        if (inList) { out += "</ul>"; inList = false; }
      } else {
        if (inList) { out += "</ul>"; inList = false; }
        out += `<p class="md-p">${t}</p>`;
      }
    }
    if (inList) out += "</ul>";
    return out
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");
  };

  let LIVE_WALLET = null;
  const getLinkedPlayer = () => {
    const base = (SYNC?.players && linkedKey) ? SYNC.players[linkedKey] : null;
    if (!base && !LIVE_WALLET) return null;
    const merged = { ...(base || { name: linkedKey, coins: 0, passTier: "cobre", storageItems: [], exclusiveStore: { items: [] } }) };
    if (LIVE_WALLET) {
      if (LIVE_WALLET.coins !== null && LIVE_WALLET.coins !== undefined) merged.coins = Number(LIVE_WALLET.coins);
      if (Array.isArray(LIVE_WALLET.storageItems)) merged.storageItems = [...LIVE_WALLET.storageItems];
      const pending = Array.isArray(LIVE_WALLET.pendingBuys) ? LIVE_WALLET.pendingBuys : [];
      if (pending.length) {
        const spent = pending.reduce((acc, t) => acc + (Number(t.nx_amount) || 0), 0);
        merged.coins = Math.max(0, (Number(merged.coins) || 0) - spent);
        merged.storageItems = [
          ...(Array.isArray(merged.storageItems) ? merged.storageItems : []),
          ...pending.map((t) => ({
            id: t.item_id || t.id,
            name: t.item_name,
            img: t.item_img || "",
            systemTag: t.item_tag || "Item",
            rarity: t.item_rarity || "Comum",
            pendingSync: true
          }))
        ];
      }
    }
    return merged;
  };
  window.mvApplyLiveWallet = (wallet) => {
    LIVE_WALLET = wallet || null;
    syncAccountUI();
    renderMarket();
    renderBattlePass();
  };

  // Abas principais
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${btn.dataset.tab}`));
    });
  });

  // Modal de dossiê / item
  const modal = document.getElementById("c-modal");
  const openModal = (html) => {
    document.getElementById("c-modal-body").innerHTML = html;
    modal.classList.add("open");
  };
  modal?.addEventListener("click", (e) => { if (e.target.dataset.close) modal.classList.remove("open"); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") modal?.classList.remove("open"); });

  function syncAccountUI() {
    const p = getLinkedPlayer();
    const nxEl = document.getElementById("nx-val");
    const mUser = document.getElementById("market-user-label");
    if (nxEl) nxEl.textContent = `${p ? p.coins : 0} NX`;
    if (mUser) mUser.textContent = p ? p.name.toUpperCase() : "GUEST_MODE (ENTRE COM DISCORD)";
  }

  // Função chamada pelo auth-supabase.js assim que o Discord logar
  let renderMarket = () => {};
  let renderBattlePass = () => {};
  window.mvApplyLinkedUsername = (name) => {
    linkedKey = String(name || "").trim().toLowerCase();
    if (linkedKey) localStorage.setItem(STORAGE_KEY, linkedKey);
    else localStorage.removeItem(STORAGE_KEY);
    syncAccountUI();
    renderMarket();
    renderBattlePass();
  };

  // Carrega data/live-sync.json
  try {
    const res = await fetch("../data/live-sync.json?v=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    SYNC = await res.json();
  } catch (err) {
    document.getElementById("sync-strip").innerHTML =
      `<span style="color:#f59e0b;">⚠ Não foi possível carregar <code>data/live-sync.json</code> (${esc(err.message)}). Rode a macro 🔄 Sync Site Web no Foundry.</span>`;
    return;
  }

  const c = SYNC.meta?.counts || {};
  document.getElementById("sync-strip").innerHTML =
    `<span>✔ Sincronizado com o Foundry em <strong>${esc(SYNC.meta?.exportedLabel || "")}</strong></span>` +
    `<span>${c.locations || 0} Locais • ${c.factions || 0} Facções • ${c.npcs || 0} NPCs Públicos • ${c.storeItems || 0} Itens</span>`;

  const dl = document.getElementById("players-datalist");
  if (dl) {
    dl.innerHTML = "";
    Object.values(SYNC.players || {}).forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.name;
      dl.appendChild(opt);
    });
  }

  syncAccountUI();

  // ======================== 1. MAPA 3D & 2D ========================
  const locs = SYNC.atlas?.locations || [];
  const mapImgUrl = SYNC.atlas?.mapImage || "https://i.imgur.com/QJdMd6b.png";
  document.getElementById("map-img").src = mapImgUrl;

  const svg = document.getElementById("map-borders");
  const pinsRoot = document.getElementById("map-pins");
  const locList = document.getElementById("loc-list");

  function openLocationModal(loc) {
    openModal(`
      ${loc.bannerImg ? `<img class="modal-hero-img" src="${esc(loc.bannerImg)}" onerror="this.style.display='none'" />` : ""}
      <span class="kicker">${esc(loc.level || "Território")} • COORD X:${Math.round(loc.x)} Y:${Math.round(loc.y)}</span>
      <h2 style="color:#fff;margin-bottom:4px;">${esc(loc.name)}</h2>
      <p style="color:#94a3b8;font-size:13px;margin-bottom:10px;">${esc(loc.subtitle)}</p>
      <div class="modal-meta">
        ${loc.faction ? `<span>🏛️ ${esc(loc.faction)}</span>` : ""}
        ${loc.danger ? `<span>⚠️ ${esc(loc.danger)}</span>` : ""}
        ${loc.lastActivityLabel ? `<span>🕒 ${esc(loc.lastActivityLabel)}</span>` : ""}
      </div>
      <div class="modal-rich">${renderRichContent(loc.publicDesc || "Sem descrição pública registrada.")}</div>
      ${loc.history ? `<h4 class="md-h" style="margin-top:16px;">HISTÓRIA</h4><div class="modal-rich">${renderRichContent(loc.history)}</div>` : ""}
    `);
  }

  const svgParts = [];
  locs.forEach((loc) => {
    if (Array.isArray(loc.border) && loc.border.length >= 3) {
      const pts = loc.border.map((pt) => Array.isArray(pt) ? `${pt[0]},${pt[1]}` : `${pt.x},${pt.y}`).join(" ");
      svgParts.push(`<polygon points="${pts}" fill="rgba(0,212,255,0.08)" stroke="#00d4ff" stroke-width="0.28" />`);
    }
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = `map-pin${loc.parentId ? " is-sub" : ""}`;
    pin.style.left = `${loc.x}%`;
    pin.style.top = `${loc.y}%`;
    pin.textContent = loc.name;
    pin.addEventListener("click", () => openLocationModal(loc));
    pinsRoot.appendChild(pin);
  });
  svg.innerHTML = svgParts.join("");

  function renderLocList(q = "") {
    const term = q.trim().toLowerCase();
    locList.innerHTML = "";
    locs
      .filter((l) => !term || `${l.name} ${l.subtitle} ${l.faction}`.toLowerCase().includes(term))
      .forEach((l) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "loc-item";
        b.innerHTML = `<span>${l.parentId ? "↳ " : ""}${esc(l.name)}</span><small>${esc(l.level || "")}</small>`;
        b.addEventListener("click", () => openLocationModal(l));
        locList.appendChild(b);
      });
  }
  renderLocList();
  document.getElementById("map-search")?.addEventListener("input", (e) => renderLocList(e.target.value));

  const globeCtrl = window.initMvGlobe3D?.({
    containerId: "globe-3d-wrap",
    mapImage: mapImgUrl,
    locations: locs,
    onSelectLocation: openLocationModal
  });
  document.querySelectorAll("#map-mode-switch .mm-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const mode = b.dataset.mode;
      document.querySelectorAll("#map-mode-switch .mm-btn").forEach((x) => x.classList.toggle("active", x === b));
      document.getElementById("globe-3d-wrap").style.display = mode === "3d" ? "block" : "none";
      document.getElementById("map-stage").style.display = mode === "2d" ? "block" : "none";
      if (mode === "3d") setTimeout(() => globeCtrl?.resize?.(), 40);
    });
  });

  // ======================== 2. DATABASE D.R.A.G.O.N. ========================
  const factions = SYNC.atlas?.factions || [];
  const npcs = SYNC.atlas?.npcs || [];
  document.getElementById("cnt-fac").textContent = factions.length;
  document.getElementById("cnt-npc").textContent = npcs.length;

  let dbView = "factions";
  const facGrid = document.getElementById("db-factions-grid");
  const npcGrid = document.getElementById("db-npcs-grid");
  const dbSearch = document.getElementById("db-search");

  function openNpcModal(n) {
    openModal(`
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px;">
        <img src="${esc(n.img || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" style="width:76px;height:76px;border-radius:12px;object-fit:cover;border:1px solid #00d4ff;" />
        <div>
          <span class="kicker">${esc(n.tier || "Registro D.R.A.G.O.N.")}</span>
          <h2 style="color:#fff;font-size:20px;">${esc(n.name)}</h2>
          <p style="color:#94a3b8;font-size:13px;">${esc(n.title)}</p>
        </div>
      </div>
      <div class="modal-meta">
        ${n.factionName ? `<span>🏛️ ${esc(n.factionName)}</span>` : ""}
        ${n.groupName ? `<span>👥 ${esc(n.groupName)}</span>` : ""}
        ${n.locationName ? `<span>📍 ${esc(n.locationName)}</span>` : ""}
        ${n.status ? `<span>● ${esc(n.status)}</span>` : ""}
      </div>
      <div class="modal-rich">${renderRichContent(n.dragonSummary || "Sem dossiê público registrado.")}</div>
    `);
  }

  function openFactionModal(f) {
    openModal(`
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px;">
        <img src="${esc(f.emblem || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" style="width:70px;height:70px;border-radius:12px;object-fit:cover;border:1px solid ${esc(f.color)};" />
        <div>
          <span class="kicker">FACÇÃO • ${esc(f.locationName || "Dimensão X")}</span>
          <h2 style="color:#fff;font-size:21px;">${esc(f.name)}</h2>
          <p style="color:#94a3b8;font-size:13px;">Líder: ${esc(f.leader || "Desconhecido")}</p>
        </div>
      </div>
      <div class="modal-meta">
        ${f.status ? `<span>● ${esc(f.status)}</span>` : ""}
        <span>⭐ Reputação: ${f.reputation}</span>
      </div>
      <div class="modal-rich">${renderRichContent(f.desc || "")}</div>
    `);
  }

  function renderDatabase() {
    const q = dbSearch.value.trim().toLowerCase();
    facGrid.style.display = dbView === "factions" ? "grid" : "none";
    npcGrid.style.display = dbView === "npcs" ? "grid" : "none";

    if (dbView === "factions") {
      facGrid.innerHTML = "";
      factions.forEach((f) => {
        const members = npcs.filter((n) => (n.factionName || "").toLowerCase() === f.name.toLowerCase());
        const matchFac = !q || `${f.name} ${f.leader} ${f.locationName} ${f.desc}`.toLowerCase().includes(q);
        const matchMem = q && members.some((m) => `${m.name} ${m.groupName} ${m.title}`.toLowerCase().includes(q));
        if (!matchFac && !matchMem) return;

        const card = document.createElement("article");
        card.className = `fac-card${matchMem ? " open" : ""}`;
        card.style.setProperty("--fc", f.color || "#00d4ff");
        card.innerHTML = `
          <div class="fac-top">
            <img class="fac-emblem" src="${esc(f.emblem || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" loading="lazy" />
            <div>
              <div class="fac-meta">FACÇÃO • ${esc(f.locationName || "DIMENSÃO X")}</div>
              <h3>${esc(f.name)}</h3>
              <p class="fac-desc">${esc(f.desc)}</p>
            </div>
          </div>
          <div class="fac-foot">
            <span class="fac-count">${members.length} visível(is)</span>
            <div class="fac-actions">
              <button type="button" class="mini-btn btn-dos">📖 Dossiê</button>
              <button type="button" class="mini-btn btn-exp">▾ Expandir</button>
            </div>
          </div>
          <div class="fac-members"></div>
        `;
        card.querySelector(".btn-dos").addEventListener("click", () => openFactionModal(f));
        card.querySelector(".btn-exp").addEventListener("click", () => card.classList.toggle("open"));
        const memBox = card.querySelector(".fac-members");
        members.forEach((m) => {
          const ch = document.createElement("button");
          ch.type = "button";
          ch.className = "member-chip";
          ch.innerHTML = `<img src="${esc(m.iconImg || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" /><span>${esc(m.name)}</span>`;
          ch.addEventListener("click", () => openNpcModal(m));
          memBox.appendChild(ch);
        });
        facGrid.appendChild(card);
      });
    } else {
      npcGrid.innerHTML = "";
      npcs
        .filter((n) => !q || `${n.name} ${n.title} ${n.factionName} ${n.groupName} ${n.locationName}`.toLowerCase().includes(q))
        .forEach((n) => {
          const card = document.createElement("article");
          card.className = "npc-card";
          card.innerHTML = `
            <img src="${esc(n.iconImg || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" loading="lazy" />
            <div>
              <h4>${esc(n.name)}</h4>
              <p>${esc(n.factionName || n.locationName || "Independente")}</p>
            </div>
          `;
          card.addEventListener("click", () => openNpcModal(n));
          npcGrid.appendChild(card);
        });
    }
  }

  document.querySelectorAll("[data-dbview]").forEach((b) => {
    b.addEventListener("click", () => {
      dbView = b.dataset.dbview;
      document.querySelectorAll("[data-dbview]").forEach((x) => x.classList.toggle("active", x === b));
      renderDatabase();
    });
  });
  dbSearch.addEventListener("input", renderDatabase);
  renderDatabase();

  // ======================== 3. LOJA (NET_MARKET) ========================
  const catalog = SYNC.store?.catalog || [];
  const tagChipsRoot = document.getElementById("market-tag-chips");
  tagChipsRoot.innerHTML = "";
  const allTags = ["", ...new Set(catalog.map((i) => i.systemTag).filter(Boolean))];
  allTags.forEach((t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `tag-chip${t === "" ? " active" : ""}`;
    b.textContent = t || "ALL_DATA";
    b.addEventListener("click", () => {
      currentTag = t;
      tagChipsRoot.querySelectorAll(".tag-chip").forEach((x) => x.classList.toggle("active", x === b));
      renderMarket();
    });
    tagChipsRoot.appendChild(b);
  });

  document.querySelectorAll(".m-tab").forEach((b) => {
    b.addEventListener("click", () => {
      currentMarketTab = b.dataset.mtab;
      document.querySelectorAll(".m-tab").forEach((x) => x.classList.toggle("active", x === b));
      renderMarket();
    });
  });
  document.getElementById("filter-rarity").addEventListener("change", () => renderMarket());
  document.getElementById("market-search").addEventListener("input", () => renderMarket());

  renderMarket = function () {
    const grid = document.getElementById("market-grid");
    const banner = document.getElementById("market-banner");
    const rar = document.getElementById("filter-rarity").value.toLowerCase();
    const q = document.getElementById("market-search").value.trim().toLowerCase();
    const player = getLinkedPlayer();

    let items = [];
    banner.style.display = "none";

    if (currentMarketTab === "net") {
      items = catalog.filter((i) => !i.isThematic);
    } else if (currentMarketTab === "thematic") {
      items = catalog.filter((i) => i.isThematic);
      const th = SYNC.store?.thematic || {};
      banner.style.display = "block";
      banner.innerHTML = th.isActive
        ? `🔥 <strong>THEMATIC_DROP ATIVO!</strong> Itens sazonais disponíveis por tempo limitado.`
        : `⏳ <strong>THEMATIC_DROP fechado no momento.</strong> Fique de olho no Discord para o próximo drop!`;
    } else if (currentMarketTab === "exclusive") {
      if (!player) {
        banner.style.display = "block";
        banner.innerHTML = `💬 <strong>Entre com Discord</strong> no topo da tela e vincule sua conta Foundry para ver sua <strong>Loja Exclusiva</strong>.`;
      } else {
        items = player.exclusiveStore?.items || [];
        banner.style.display = "block";
        const resetTxt = player.exclusiveStore?.nextReset ? new Date(player.exclusiveStore.nextReset).toLocaleString("pt-BR") : "A definir";
        banner.innerHTML = `⭐ Loja Exclusiva de <strong>${esc(player.name)}</strong> • Próximo reset: <strong>${esc(resetTxt)}</strong>`;
      }
    } else if (currentMarketTab === "storage") {
      if (!player) {
        banner.style.display = "block";
        banner.innerHTML = `💬 <strong>Entre com Discord</strong> para ver os itens salvos no seu <strong>LOCAL_STORAGE</strong>.`;
      } else {
        items = player.storageItems || [];
        banner.style.display = "block";
        banner.innerHTML = `📦 <strong>LOCAL_STORAGE</strong> de <strong>${esc(player.name)}</strong> (${items.length} item(ns) guardado(s)).`;
      }
    }

    const filtered = items.filter((it) => {
      const tagOk = !currentTag || currentMarketTab !== "net" || (it.systemTag || "") === currentTag;
      const rarOk = !rar || (it.rarity || "").toLowerCase() === rar;
      const qOk = !q || `${it.name || ""} ${it.systemTag || ""} ${it.description || ""}`.toLowerCase().includes(q);
      return tagOk && rarOk && qOk;
    });

    grid.innerHTML = "";
    if (!filtered.length) {
      grid.innerHTML = `<p style="color:#94a3b8;font-size:13px;grid-column:1/-1;">Nenhum item encontrado nesta visualização.</p>`;
      return;
    }

    filtered.forEach((it) => {
      const col = RAR_COLORS[(it.rarity || "comum").toLowerCase()] || "#94a3b8";
      const card = document.createElement("article");
      card.className = "m-card";
      card.innerHTML = `
        <div class="m-card-img"><img src="${esc(it.img || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" loading="lazy" /></div>
        <div class="m-card-body">
          <div class="m-card-tag"><span>[${esc(it.systemTag || "Item")}]</span><span class="rar-dot" style="background:${col};" title="${esc(it.rarity || "")}"></span></div>
          <h4>${esc(it.name || "Item")}</h4>
          <div class="m-card-price">
            <span>${currentMarketTab === "storage" ? "NO INVENTÁRIO" : `${Number(it.price || 0)} NX`}</span>
            <span>&gt;&gt;</span>
          </div>
        </div>
      `;
      card.addEventListener("click", () => {
        openModal(`
          <img class="modal-hero-img" src="${esc(it.img || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" />
          <span class="kicker">${esc(it.systemTag || "Item")} • ${esc(it.rarity || "Comum")}</span>
          <h2 style="color:#fff;margin-bottom:8px;">${esc(it.name)}</h2>
          <div class="modal-meta">
            ${currentMarketTab !== "storage" ? `<span>🪙 ${Number(it.price || 0)} NX</span>` : `<span>📦 Salvo na sua conta</span>`}
            ${it.stock !== null && it.stock !== undefined ? `<span>Estoque: ${Number(it.stock) < 0 ? "Ilimitado" : it.stock}</span>` : ""}
          </div>
          <div class="modal-rich">${renderRichContent(it.description || it.system?.description || "Item disponível dentro do Foundry Multiversus RPG.")}</div>
          ${currentMarketTab !== "storage" ? `
            <div style="margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.1);display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
              <button type="button" id="btn-buy-item-nx" class="btn-nx-paid" style="flex:1;min-width:210px;">
                🛒 Comprar por ${Number(it.price || 0)} NX
              </button>
              <button type="button" id="btn-open-pix-from-item" class="btn-buy-nx">💎 Recarregar NX</button>
            </div>
            <p id="item-buy-msg" class="acc-msg" style="margin-top:8px;"></p>
          ` : ""}
        `);
        const bBuy = document.getElementById("btn-buy-item-nx");
        const bPix = document.getElementById("btn-open-pix-from-item");
        const bMsg = document.getElementById("item-buy-msg");
        if (bPix) bPix.addEventListener("click", () => { modal.classList.remove("open"); window.openMvNexalitasShop?.(); });
        if (bBuy) {
          const pNow = getLinkedPlayer();
          const price = Number(it.price || 0);
          if (pNow && pNow.coins < price) {
            bBuy.disabled = true;
            bBuy.style.opacity = "0.6";
            bBuy.textContent = `Saldo insuficiente (você tem ${pNow.coins} NX)`;
          }
          bBuy.addEventListener("click", () => window.mvBuyStoreItem?.(it, currentMarketTab, bMsg, bBuy));
        }
      });
      grid.appendChild(card);
    });
  };
  renderMarket();

  // ======================== 4. PASSE DE BATALHA ========================
  renderBattlePass = function () {
    const bp = SYNC.store?.battlePass;
    const head = document.getElementById("bp-header");
    const weeksRoot = document.getElementById("bp-weeks");
    if (!bp) {
      head.innerHTML = `<div><h2>Passe de Batalha</h2><p style="color:#94a3b8;">Nenhuma temporada ativa no sync.</p></div>`;
      return;
    }

    const player = getLinkedPlayer();
    const tierOrder = ["cobre", "prata", "ouro", "diamante", "gambiarrite"];
    const playerTierIdx = player ? tierOrder.indexOf((player.passTier || "cobre").toLowerCase()) : -1;

    head.innerHTML = `
      <div>
        <span class="kicker">TEMPORADA ATIVA • 12 SEMANAS</span>
        <h2>${esc(bp.name || bp.id)}</h2>
      </div>
      <div class="bp-tier-badge">${player ? `SEU PASSE: ${esc(player.passTier)}` : "ENTRE COM DISCORD PARA VER SEU TIER"}</div>
    `;

    weeksRoot.innerHTML = "";
    (bp.rewardsMap || []).forEach((w) => {
      const card = document.createElement("div");
      card.className = "bp-week-card";
      card.innerHTML = `<div class="bp-week-title">SEMANA ${String(w.week).padStart(2, "0")}</div><div class="bp-tiers-row"></div>`;
      const row = card.querySelector(".bp-tiers-row");

      tierOrder.forEach((tKey, idx) => {
        const rw = w[tKey];
        const unlocked = playerTierIdx >= idx;
        const slot = document.createElement("div");
        slot.className = `bp-slot${unlocked ? " unlocked" : ""}`;
        slot.innerHTML = `
          <div class="bp-slot-tier">${tKey}${unlocked ? " ✔" : ""}</div>
          <img src="${esc(rw?.img || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" loading="lazy" />
          <div class="bp-slot-name">${esc(rw?.name || "—")}</div>
        `;
        if (rw?.name) {
          slot.addEventListener("click", () => openModal(`
            <img class="modal-hero-img" src="${esc(rw.img || FALLBACK_IMG)}" onerror="this.src='${FALLBACK_IMG}'" />
            <span class="kicker">SEMANA ${w.week} • PASSE ${tKey.toUpperCase()}</span>
            <h2 style="color:#fff;margin-bottom:6px;">${esc(rw.name)}</h2>
            <div class="modal-meta"><span>${esc(rw.systemTag || rw.type || "Recompensa")}</span><span>${esc(rw.rarity || "")}</span></div>
          `));
        }
        row.appendChild(slot);
      });
      weeksRoot.appendChild(card);
    });
  };
  renderBattlePass();

  // ======================== 5. AUTO-REFRESH SILENCIOSO (SEM F5) ========================
  let lastSyncHash = SYNC?.meta?.hash || SYNC?.meta?.exportedAt || "";

  window.mvApplyOptimisticBuy = (item) => {
    const p = getLinkedPlayer();
    if (!p) return;
    const price = Number(item?.price) || 0;
    p.coins = Math.max(0, (Number(p.coins) || 0) - price);
    if (!Array.isArray(p.storageItems)) p.storageItems = [];
    p.storageItems.push({
      id: item?.id || "tmp_" + Date.now(),
      name: item?.name || "Item",
      img: item?.img || "",
      systemTag: item?.systemTag || "Item",
      rarity: item?.rarity || "Comum",
      pendingSync: true
    });
    syncAccountUI();
    renderMarket();
  };

  window.mvRefreshSyncData = async () => {
    try {
      const res = await fetch("../data/live-sync.json?v=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return;
      const fresh = await res.json();
      const newHash = fresh?.meta?.hash || fresh?.meta?.exportedAt || "";
      if (!newHash || newHash === lastSyncHash) return;

      lastSyncHash = newHash;
      SYNC = fresh;

      const fc = SYNC.meta?.counts || {};
      const strip = document.getElementById("sync-strip");
      if (strip) {
        strip.innerHTML =
          `<span>✔ Sincronizado com o Foundry em <strong>${esc(SYNC.meta?.exportedLabel || "")}</strong></span>` +
          `<span>${fc.locations || 0} Locais • ${fc.factions || 0} Facções • ${fc.npcs || 0} NPCs Públicos • ${fc.storeItems || 0} Itens</span>`;
      }

      syncAccountUI();
      renderMarket();
      renderBattlePass();

      // Destaque discreto no saldo NX quando atualizar sozinho
      const pill = document.getElementById("nx-pill");
      if (pill) {
        pill.style.boxShadow = "0 0 18px #22c55e";
        setTimeout(() => { pill.style.boxShadow = ""; }, 2200);
      }
    } catch (_) {}
  };

  setInterval(() => {
    if (!document.hidden) window.mvRefreshSyncData();
  }, 20000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) window.mvRefreshSyncData();
  });
})();
