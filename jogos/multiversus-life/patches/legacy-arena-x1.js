(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._LEGACY_ARENA_LOADED) return;
  window.MVLife._LEGACY_ARENA_LOADED = true;

  const HALL_KEY = "mv_life_hall_of_legends_v1";
  const MURAL_KEY = "mv_life_mural_unlocks_v1";
  const SUPA_CFG_KEY = "mv_life_supabase_cfg_v1";
  const RARITY_WEIGHT = { C: 15, B: 30, A: 55, S: 90, SS: 145, MV: 220 };

  let DATA = window.MVLife._LEGACY_MURAL_DATA || null;

  // ==================== 1) POWER SCORE OFICIAL & SERIALIZAÇÃO DE LENDA ====================
  function computePowerScore(state) {
    if (!state || typeof state !== "object") return { score: 0, rank: "C" };
    const f = state.fighter || {};
    const s = state.stats || {};
    const pg = Number(f.pg || 55);
    const hpMax = Number(f.hpMax || 180);
    const def = Number(f.defense || 8);
    const nxMax = Number(f.nexusMax || 90);
    const lvl = Number(state.level || state.runLevel || 1);

    const itemScore = (state.acquiredItems || []).reduce((acc, it) => acc + (RARITY_WEIGHT[String(it?.rarity || "B").toUpperCase()] || 30), 0);
    const actScore  = (state.acquiredActives || []).reduce((acc, a) => acc + (RARITY_WEIGHT[String(a?.rank || a?.rarity || "B").toUpperCase()] || 30) * 0.7, 0);
    const pasScore  = (state.acquiredPassives || []).reduce((acc, p) => acc + (RARITY_WEIGHT[String(p?.rank || p?.rarity || "B").toUpperCase()] || 30) * 0.75, 0);
    const statScore = (Number(s.arcanismo || 0) + Number(s.atletismo || 0) + Number(s.vontade || 0) + Number(s.experiencia || 0)) * 0.9;
    const achBonus  = (state.achievementsUnlocked || []).length * 25;

    const raw = Math.round(pg * 5.2 + hpMax * 0.9 + def * 8 + nxMax * 0.8 + lvl * 28 + itemScore + actScore + pasScore + statScore + achBonus);
    const score = Number.isFinite(raw) ? Math.max(100, raw) : 100;

    const rank = score >= 2100 ? "MV+" : score >= 1700 ? "MV" : score >= 1400 ? "SS" : score >= 1150 ? "S+" : score >= 950 ? "S" : score >= 750 ? "A" : score >= 550 ? "B" : "C";
    return { score, rank };
  }

  function exportLegendSnapshot(state) {
    if (!state) return null;
    const f = state.fighter || {};
    const { score, rank } = computePowerScore(state);
    return {
      id: `leg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(state.name || "Viajante"),
      title: String(state.ascState?.ascendedEnding || state.title || state.endingTitle || `Lenda de ${state.locationId || "Dimensão X"}`),
      originId: String(state.originId || "humano"),
      locationId: String(state.locationId || "fissuras"),
      level: Number(state.level || state.runLevel || 1),
      pg: Math.max(40, Math.round(Number(f.pg || 60))),
      hpMax: Math.max(120, Math.round(Number(f.hpMax || 200))),
      defense: Math.max(4, Math.round(Number(f.defense || 10))),
      nexusMax: Math.max(60, Math.round(Number(f.nexusMax || 90))),
      items: (state.acquiredItems || []).slice(0, 6).map((it) => ({
        name: it.name, rarity: it.rarity || "B", pg: Number(it.pg || 0),
        pgPct: Number(it.hooks?.combat?.pgPct || 0),
        defFlat: Number(it.hooks?.combat?.defFlat || 0),
        costDelta: Number(it.hooks?.combat?.costFlatDelta || 0)
      })),
      actives: (state.acquiredActives || []).slice(0, 4).map((a) => ({
        name: a.name, rank: a.rank || a.rarity || "A",
        mult: Number(a.mult || (String(a.rank) === "SS" ? 1.56 : String(a.rank) === "S" ? 1.46 : 1.36)),
        cost: Math.max(8, Number(a.cost || 18))
      })),
      passives: (state.acquiredPassives || []).slice(0, 4).map((p) => ({
        name: p.name, rank: p.rank || p.rarity || "A",
        pgPct: Number(p.hooks?.combat?.pgPct || 0.06),
        defFlat: Number(p.hooks?.combat?.defFlat || 2)
      })),
      score,
      rank,
      savedAt: new Date().toISOString()
    };
  }

  function encodeLegendCode(snapshot) {
    try {
      const json = JSON.stringify(snapshot);
      const b64 = (typeof btoa === "function")
        ? btoa(unescape(encodeURIComponent(json)))
        : Buffer.from(json, "utf8").toString("base64");
      return `MVX1:${b64}`;
    } catch (_) {
      return "";
    }
  }

  function decodeLegendCode(code) {
    try {
      const clean = String(code || "").trim().replace(/^MVX1:/i, "");
      const json = (typeof atob === "function")
        ? decodeURIComponent(escape(atob(clean)))
        : Buffer.from(clean, "base64").toString("utf8");
      const obj = JSON.parse(json);
      if (!obj || !obj.name || !obj.pg || !obj.hpMax) return null;
      return obj;
    } catch (_) {
      return null;
    }
  }

  // ==================== 2) HALL DAS LENDAS (LOCAL + SUPABASE ONLINE) ====================
  function loadHall() {
    let local = [];
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(HALL_KEY);
        if (raw) local = JSON.parse(raw) || [];
      }
    } catch (_) {}
    const presets = Array.isArray(DATA?.presetLegends) ? DATA.presetLegends : [];
    const map = new Map();
    presets.forEach((p) => map.set(p.id, p));
    local.forEach((l) => { if (l?.id) map.set(l.id, l); });
    return Array.from(map.values()).sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
  }

  function saveToHall(snapshot) {
    if (!snapshot) return null;
    let local = [];
    try {
      if (typeof localStorage !== "undefined") {
        local = JSON.parse(localStorage.getItem(HALL_KEY) || "[]") || [];
        local = [snapshot, ...local.filter((x) => x.id !== snapshot.id)].slice(0, 40);
        localStorage.setItem(HALL_KEY, JSON.stringify(local));
      }
    } catch (_) {}
    // Envia silenciosamente para o Supabase se configurado
    syncLegendToSupabase(snapshot).catch(() => {});
    return snapshot;
  }

  function getSupabaseConfig() {
    if (window.MV_SUPABASE_URL && window.MV_SUPABASE_ANON_KEY) {
      return { url: window.MV_SUPABASE_URL, key: window.MV_SUPABASE_ANON_KEY };
    }
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(SUPA_CFG_KEY);
        if (raw) return JSON.parse(raw);
      }
    } catch (_) {}
    return null;
  }

  async function syncLegendToSupabase(snapshot) {
    const cfg = getSupabaseConfig();
    if (!cfg?.url || !cfg?.key || typeof fetch !== "function") return { ok: false, offline: true };
    const res = await fetch(`${cfg.url.replace(/\/$/, "")}/rest/v1/mvlife_legends`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Prefer: "resolution=merge-duplicates"
      },
      body: JSON.stringify({
        id: snapshot.id,
        name: snapshot.name,
        title: snapshot.title,
        origin_id: snapshot.originId,
        location_id: snapshot.locationId,
        score: snapshot.score,
        rank: snapshot.rank,
        build_code: encodeLegendCode(snapshot)
      })
    });
    return { ok: res.ok };
  }

  async function fetchOnlineLeaderboard(limit = 30) {
    const cfg = getSupabaseConfig();
    if (!cfg?.url || !cfg?.key || typeof fetch !== "function") return { ok: false, rows: loadHall(), offline: true };
    try {
      const res = await fetch(`${cfg.url.replace(/\/$/, "")}/rest/v1/mvlife_legends?select=*&order=score.desc&limit=${limit}`, {
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` }
      });
      if (!res.ok) return { ok: false, rows: loadHall(), offline: true };
      const rows = await res.json();
      return { ok: true, rows, offline: false };
    } catch (_) {
      return { ok: false, rows: loadHall(), offline: true };
    }
  }

  // ==================== 3) MURAL DE LEGADO (SLAY THE SPIRE — DESBLOQUEIOS PERMANENTES) ====================
  function loadMuralState() {
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(MURAL_KEY);
        if (raw) return JSON.parse(raw);
      }
    } catch (_) {}
    return { unlockedIds: [], equippedId: null };
  }

  function saveMuralState(ms) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(MURAL_KEY, JSON.stringify(ms));
    } catch (_) {}
    return ms;
  }

  function getAvailableLegacyPoints() {
    const earned = Number(window.MVLife?.AchievementsV2?.getLegacyPoints?.() || 0);
    const ms = loadMuralState();
    const spent = (DATA?.unlockables || [])
      .filter((u) => (ms.unlockedIds || []).includes(u.id))
      .reduce((acc, u) => acc + Number(u.cost || 0), 0);
    return Math.max(0, earned - spent);
  }

  function getUnlockedPoolItems() {
    const ms = loadMuralState();
    const ids = Array.isArray(ms.unlockedIds) ? ms.unlockedIds : [];
    return (DATA?.unlockables || [])
      .filter((u) => ids.includes(u.id) && u.item)
      .map((u) => JSON.parse(JSON.stringify(u.item)));
  }

  function unlockMuralItem(unlockId) {
    const def = (DATA?.unlockables || []).find((u) => u.id === unlockId);
    if (!def) return { ok: false, msg: "Desbloqueio não encontrado." };
    const ms = loadMuralState();
    ms.unlockedIds = Array.isArray(ms.unlockedIds) ? ms.unlockedIds : [];
    if (ms.unlockedIds.includes(unlockId)) {
      return { ok: true, msg: `✔ ${def.icon} ${def.name} já está ativa na Pool de Drops das suas runs!` };
    }
    const avail = getAvailableLegacyPoints();
    if (avail < def.cost) return { ok: false, msg: `Precisa de ${def.cost} Pontos de Legado (você tem ${avail}).` };
    ms.unlockedIds.push(unlockId);
    saveMuralState(ms);
    window.MVLife._MURAL_POOL_ITEMS = getUnlockedPoolItems();
    return { ok: true, msg: `🔓 ${def.icon} ${def.name} liberada na Pool de Drops, Buscas e Lojas das próximas runs!` };
  }

  function applyEquippedLegacyToNewRun(state) {
    // Estilo Slay the Spire: NÃO entrega item grátis no turno 1 — apenas sincroniza a Pool de Drops desbloqueada!
    window.MVLife._MURAL_POOL_ITEMS = getUnlockedPoolItems();
    if (state) state._muralPoolUnlockedCount = window.MVLife._MURAL_POOL_ITEMS.length;
  }

  // ==================== 4) ARENA X1 OFFLINE (1v1 REAL • SEM FUGA E SEM CONVERSA • MANUAL OU AUTO) ====================
  function hydrateDuelist(snap) {
    const pgPct = (snap.items || []).reduce((a, i) => a + Number(i.pgPct || 0), 0) + (snap.passives || []).reduce((a, p) => a + Number(p.pgPct || 0), 0);
    const defFlat = (snap.items || []).reduce((a, i) => a + Number(i.defFlat || 0), 0) + (snap.passives || []).reduce((a, p) => a + Number(p.defFlat || 0), 0);
    const costDelta = (snap.items || []).reduce((a, i) => a + Number(i.costDelta || 0), 0);
    return {
      name: snap.name,
      title: snap.title || "",
      rank: snap.rank || "A",
      hp: Number(snap.hpMax || 200),
      hpMax: Number(snap.hpMax || 200),
      pg: Math.round(Number(snap.pg || 65) * (1 + Math.min(0.65, pgPct))),
      def: Number(snap.defense || 10) + defFlat,
      nx: Number(snap.nexusMax || 90),
      nxMax: Number(snap.nexusMax || 90),
      costDelta,
      guarding: false,
      actives: (snap.actives && snap.actives.length) ? snap.actives : [{ name: "Golpe Decisivo", rank: "A", mult: 1.4, cost: 18 }]
    };
  }

  function createArenaMatch(snapA, snapB) {
    return {
      a: hydrateDuelist(snapA),
      b: hydrateDuelist(snapB),
      turn: 0,
      maxTurns: 30,
      canFlee: false,
      canTalk: false,
      finished: false,
      winner: null,
      logs: [`⚔️ ARENA X1 INICIADA (Sem fuga • Sem conversa): ${snapA.name} [${snapA.rank}] × ${snapB.name} [${snapB.rank}]!`]
    };
  }

  function executeDuelAction(attacker, defender, mode, skillIdx = 0) {
    attacker.guarding = false;
    if (mode === "defend") {
      attacker.guarding = true;
      const rec = Math.min(attacker.nxMax - attacker.nx, 16);
      attacker.nx += rec;
      return `🛡️ ${attacker.name} fechou a guarda (-45% dano recebido, +${rec} NX).`;
    }
    let mult = 1.0;
    let moveName = "Ataque Básico";
    if (mode === "active") {
      const sk = attacker.actives[skillIdx % attacker.actives.length];
      const cost = Math.max(6, Number(sk.cost || 18) + Number(attacker.costDelta || 0));
      if (attacker.nx >= cost) {
        attacker.nx -= cost;
        mult = Number(sk.mult || 1.45);
        moveName = sk.name;
      }
    }
    const variance = 0.92 + Math.random() * 0.16;
    const rawDmg = attacker.pg * mult * variance;
    const mitigation = defender.def * (defender.guarding ? 1.45 : 0.65);
    const dmg = Math.max(8, Math.round((rawDmg - mitigation) * (defender.guarding ? 0.55 : 1)));
    defender.hp = Math.max(0, defender.hp - dmg);
    attacker.nx = Math.min(attacker.nxMax, attacker.nx + 6);
    return `⚔️ ${attacker.name} usou ${moveName} e causou ${dmg} de dano em ${defender.name} (HP: ${defender.hp}/${defender.hpMax})!`;
  }

  function stepArenaTurn(match, playerAction = "basic", skillIdx = 0) {
    if (!match || match.finished) return match;
    if (["flee", "fugir", "talk", "conversar"].includes(String(playerAction).toLowerCase())) {
      match.logs.unshift("🚫 Na Arena X1 não existe fuga nem conversa — apenas combate até a queda!");
      return match;
    }
    match.turn += 1;
    match.logs.unshift(executeDuelAction(match.a, match.b, playerAction, skillIdx));
    if (match.b.hp <= 0) {
      match.finished = true;
      match.winner = match.a.name;
      match.logs.unshift(`🏆 VITÓRIA NA ARENA X1! ${match.a.name} derrotou ${match.b.name} no turno ${match.turn}!`);
      return match;
    }
    // IA tática do oponente
    const bAct = match.b.nx >= 20 && Math.random() < 0.55 ? "active" : (match.b.hp < match.b.hpMax * 0.35 && Math.random() < 0.3 ? "defend" : "basic");
    match.logs.unshift(executeDuelAction(match.b, match.a, bAct, match.turn));
    if (match.a.hp <= 0) {
      match.finished = true;
      match.winner = match.b.name;
      match.logs.unshift(`💀 DERROTA NA ARENA X1! ${match.b.name} superou ${match.a.name} no turno ${match.turn}!`);
      return match;
    }
    if (match.turn >= match.maxTurns) {
      match.finished = true;
      const pctA = match.a.hp / match.a.hpMax;
      const pctB = match.b.hp / match.b.hpMax;
      match.winner = pctA >= pctB ? match.a.name : match.b.name;
      match.logs.unshift(`⏱️ Decisão por pontos no turno ${match.maxTurns}: ${match.winner} venceu!`);
    }
    return match;
  }

  function simulateArenaAuto(snapA, snapB) {
    const m = createArenaMatch(snapA, snapB);
    while (!m.finished && m.turn < m.maxTurns) {
      const aAct = m.a.nx >= 20 && Math.random() < 0.55 ? "active" : "basic";
      stepArenaTurn(m, aAct, m.turn);
    }
    return m;
  }

  // ==================== 5) MODAL UNIFICADO: MURAL DO LEGADO + HISTÓRIA + ARENA X1 ====================
  let CURRENT_MATCH = null;
  let ACTIVE_TAB = "mural"; // "mural" | "lore" | "arena"

  function openHubModal(tab = "mural") {
    if (typeof document === "undefined") return;
    ACTIVE_TAB = tab;
    let modal = document.getElementById("mv-legacy-hub-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "mv-legacy-hub-modal";
      modal.style.cssText = "position:fixed;inset:0;z-index:9990;background:rgba(5,8,20,0.86);display:flex;align-items:center;justify-content:center;padding:16px;";
      document.body.appendChild(modal);
    }
    renderHubModal(modal);
  }

  function renderHubModal(modal, msg = "") {
    if (!modal) return;
    const availPts = getAvailableLegacyPoints();
    const ms = loadMuralState();
    const unlockedAch = window.MVLife?.AchievementsV2?.loadUnlockedSet?.() || new Set();
    const hall = loadHall();

    const tabBtn = (id, label) => `<button type="button" data-hub-tab="${id}" style="flex:1;padding:8px;font-size:12px;font-weight:700;border-radius:8px;border:1px solid ${ACTIVE_TAB === id ? "#fbbf24" : "rgba(148,163,184,0.3)"};background:${ACTIVE_TAB === id ? "rgba(120,53,15,0.85)" : "rgba(15,23,42,0.8)"};color:${ACTIVE_TAB === id ? "#fef3c7" : "#cbd5e1"};cursor:pointer;">${label}</button>`;

    let content = "";
    if (ACTIVE_TAB === "mural") {
      const cards = (DATA?.unlockables || []).map((u) => {
        const owned = ms.unlockedIds.includes(u.id);
        const eq = ms.equippedId === u.id;
        return `<div style="padding:10px;border-radius:8px;background:rgba(15,23,42,0.85);border:1px solid ${eq ? "#fbbf24" : owned ? "rgba(56,189,248,0.5)" : "rgba(148,163,184,0.22)"};display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div><div style="font-weight:700;color:#f8fafc;">${u.icon} ${u.name} <span style="font-size:10px;color:#fbbf24;">[${u.rarity}]</span></div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${u.desc}</div></div>
          <button type="button" data-mural-buy="${u.id}" style="padding:6px 10px;font-size:11px;font-weight:700;border-radius:6px;border:1px solid #fbbf24;background:${eq ? "#065f46" : owned ? "#0c4a6e" : "#78350f"};color:#fef3c7;cursor:pointer;white-space:nowrap;">${owned ? "✔ Na Pool" : `🔓 ${u.cost} pts`}</button>
        </div>`;
      }).join("");
      content = `<div style="margin-bottom:8px;font-size:12px;color:#fde68a;">Pontos de Legado disponíveis: <b>${availPts}</b> (ganhos desbloqueando conquistas). Estilo Slay the Spire: desbloqueie relíquias exclusivas para liberá-las na Pool de Drops, Buscas e Lojas das próximas runs!</div><div style="display:grid;gap:8px;">${cards}</div>`;
    } else if (ACTIVE_TAB === "lore") {
      const chaps = (DATA?.loreChapters || []).map((c) => {
        const open = !c.reqAch || unlockedAch.has(c.reqAch);
        return `<div style="padding:10px;border-radius:8px;background:rgba(15,23,42,0.85);border:1px solid ${open ? "rgba(168,85,247,0.5)" : "rgba(148,163,184,0.2)"};opacity:${open ? "1" : "0.6"};">
          <div style="font-weight:700;color:${open ? "#e9d5ff" : "#94a3b8"};">${c.icon} ${c.title} ${open ? "" : "🔒"}</div>
          <div style="font-size:11.5px;color:#cbd5e1;margin-top:4px;line-height:1.45;">${open ? c.text : "Desbloqueie a conquista correspondente nas suas runs para revelar este arquivo da história da mesa."}</div>
        </div>`;
      }).join("");
      content = `<div style="display:grid;gap:8px;">${chaps}</div>`;
    } else {
      const opts = hall.map((h, i) => `<option value="${i}">${h.name} [${h.rank} • ${h.score} pts] — ${h.title}</option>`).join("");
      const matchBox = CURRENT_MATCH ? `
        <div style="margin-top:10px;padding:10px;border-radius:8px;background:rgba(15,23,42,0.92);border:1px solid rgba(244,63,94,0.5);">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px;">
            <div><b>${CURRENT_MATCH.a.name}</b> • HP ${CURRENT_MATCH.a.hp}/${CURRENT_MATCH.a.hpMax} • NX ${CURRENT_MATCH.a.nx}</div>
            <div><b>${CURRENT_MATCH.b.name}</b> • HP ${CURRENT_MATCH.b.hp}/${CURRENT_MATCH.b.hpMax} • NX ${CURRENT_MATCH.b.nx}</div>
          </div>
          ${!CURRENT_MATCH.finished ? `<div style="display:flex;gap:6px;margin-bottom:8px;">
            <button type="button" data-arena-act="basic" style="flex:1;padding:6px;border-radius:6px;background:#7f1d1d;color:#fee2e2;border:1px solid #ef4444;cursor:pointer;">⚔️ Ataque</button>
            <button type="button" data-arena-act="active" style="flex:1;padding:6px;border-radius:6px;background:#581c87;color:#f3e8ff;border:1px solid #a855f7;cursor:pointer;">⚡ Skill Ativa</button>
            <button type="button" data-arena-act="defend" style="flex:1;padding:6px;border-radius:6px;background:#0c4a6e;color:#e0f2fe;border:1px solid #38bdf8;cursor:pointer;">🛡️ Defender</button>
          </div>` : `<div style="padding:6px;border-radius:6px;background:rgba(251,191,36,0.2);color:#fef3c7;font-weight:700;text-align:center;margin-bottom:8px;">🏆 Vencedor: ${CURRENT_MATCH.winner}</div>`}
          <div style="max-height:130px;overflow:auto;font-size:11px;color:#cbd5e1;line-height:1.45;">${CURRENT_MATCH.logs.slice(0, 8).map((l) => `<div>${l}</div>`).join("")}</div>
        </div>` : "";

      content = `
        <div style="font-size:11.5px;color:#cbd5e1;margin-bottom:8px;">Teste qualquer personagem salvo no Hall das Lendas (ou cole o Código de um amigo do Discord) em um <b>1v1 real sem fuga e sem conversa</b>!</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div><label style="font-size:11px;color:#94a3b8;">Seu Lutador (A)</label><select id="mv-x1-a" style="width:100%;padding:6px;border-radius:6px;background:#0f172a;color:#f8fafc;border:1px solid #334155;">${opts}</select></div>
          <div><label style="font-size:11px;color:#94a3b8;">Oponente (B)</label><select id="mv-x1-b" style="width:100%;padding:6px;border-radius:6px;background:#0f172a;color:#f8fafc;border:1px solid #334155;">${opts}</select></div>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button type="button" data-arena-start="manual" style="flex:1;padding:7px;font-weight:700;border-radius:6px;background:#991b1b;color:#fee2e2;border:1px solid #f87171;cursor:pointer;">⚔️ X1 Manual (Turno a Turno)</button>
          <button type="button" data-arena-start="auto" style="flex:1;padding:7px;font-weight:700;border-radius:6px;background:#1e3a8a;color:#dbeafe;border:1px solid #60a5fa;cursor:pointer;">⚡ Simular X1 Instantâneo</button>
          <button type="button" data-arena-copy="1" style="padding:7px 10px;border-radius:6px;background:#065f46;color:#d1fae5;border:1px solid #34d399;cursor:pointer;">📋 Copiar Código</button>
        </div>
        <div style="display:flex;gap:6px;">
          <input id="mv-x1-import" placeholder="Cole aqui um código MVX1:... de um amigo do Discord" style="flex:1;padding:6px 8px;border-radius:6px;background:#0f172a;color:#f8fafc;border:1px solid #334155;font-size:11px;" />
          <button type="button" data-arena-import="1" style="padding:6px 10px;border-radius:6px;background:#581c87;color:#f3e8ff;border:1px solid #c084fc;cursor:pointer;font-size:11px;">Importar</button>
        </div>
        ${matchBox}
      `;
    }

    modal.innerHTML = `
      <div style="width:100%;max-width:720px;max-height:88vh;overflow:auto;background:#0b1120;border:1px solid rgba(251,191,36,0.55);border-radius:14px;padding:16px;color:#f8fafc;box-shadow:0 16px 48px rgba(0,0,0,0.65);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:15px;color:#fde68a;">🏛️ Mural do Legado, História & Arena X1</strong>
          <button type="button" data-hub-close="1" style="padding:4px 10px;border-radius:6px;background:#1e293b;color:#cbd5e1;border:1px solid #475569;cursor:pointer;">✕</button>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:12px;">
          ${tabBtn("mural", "🏛️ Mural (Desbloqueios)")}
          ${tabBtn("lore", "📜 História da Mesa")}
          ${tabBtn("arena", "⚔️ Arena X1 & Ranking")}
        </div>
        ${msg ? `<div style="margin-bottom:10px;padding:7px 10px;border-radius:8px;background:rgba(56,189,248,0.18);border:1px solid rgba(56,189,248,0.45);color:#e0f2fe;font-size:11.5px;">${msg}</div>` : ""}
        ${content}
      </div>
    `;
  }

  function injectLauncherButton() {
    if (typeof document === "undefined" || document.getElementById("mv-legacy-hub-btn")) return;
    const btn = document.createElement("button");
    btn.id = "mv-legacy-hub-btn";
    btn.type = "button";
    btn.textContent = "🏛️ Mural & Arena X1";
    btn.style.cssText = "position:fixed;bottom:16px;left:16px;z-index:9000;padding:8px 13px;border-radius:999px;font-size:12px;font-weight:700;background:linear-gradient(135deg,#78350f,#581c87);color:#fef3c7;border:1px solid rgba(251,191,36,0.7);box-shadow:0 6px 20px rgba(0,0,0,0.45);cursor:pointer;";
    btn.addEventListener("click", () => openHubModal("mural"));
    document.body.appendChild(btn);
  }

  function installWrappers() {
    const Run = window.MVLife?.Run;
    if (Run && !Run._legacyArenaWrapped) {
      Run._legacyArenaWrapped = true;
      if (typeof Run.createRun === "function") {
        const origCreate = Run.createRun;
        Run.createRun = function () {
          const st = origCreate.apply(this, arguments);
          if (st) applyEquippedLegacyToNewRun(st);
          return st;
        };
      }
    }
    const Gacha = window.MVLife?.ArsenalGachaPity;
    if (Gacha && !Gacha._muralPoolWrapped && typeof Gacha.getUnifiedPools === "function") {
      Gacha._muralPoolWrapped = true;
      const origPools = Gacha.getUnifiedPools;
      Gacha.getUnifiedPools = function () {
        const res = origPools.apply(this, arguments) || { items: [], actives: [], passives: [] };
        const extra = getUnlockedPoolItems();
        if (extra.length) {
          const existing = new Set((res.items || []).map((x) => x && x.id));
          extra.forEach((it) => { if (!existing.has(it.id)) res.items.push(it); });
        }
        return res;
      };
    }

    const EP = window.MVLife?.Epilogue;
    if (EP && !EP._legacyArenaWrapped && typeof EP.startEpilogue === "function") {
      EP._legacyArenaWrapped = true;
      const origEp = EP.startEpilogue;
      EP.startEpilogue = function (state) {
        const res = origEp.apply(this, arguments);
        if (state && !state._savedToHall) {
          state._savedToHall = true;
          saveToHall(exportLegendSnapshot(state));
        }
        return res;
      };
    }
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._LEGACY_DOM_BOUND) return;
    window.MVLife._LEGACY_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const modal = document.getElementById("mv-legacy-hub-modal");
      if (!modal) return;
      if (e.target.closest("[data-hub-close]")) { modal.remove(); return; }
      const tab = e.target.closest("[data-hub-tab]");
      if (tab) { ACTIVE_TAB = tab.dataset.hubTab; renderHubModal(modal); return; }
      const buy = e.target.closest("[data-mural-buy]");
      if (buy) { const r = unlockMuralItem(buy.dataset.muralBuy); renderHubModal(modal, r.msg); return; }

      const start = e.target.closest("[data-arena-start]");
      if (start) {
        const hall = loadHall();
        const a = hall[Number(document.getElementById("mv-x1-a")?.value || 0)] || hall[0];
        const b = hall[Number(document.getElementById("mv-x1-b")?.value || 1)] || hall[1] || hall[0];
        CURRENT_MATCH = start.dataset.arenaStart === "auto" ? simulateArenaAuto(a, b) : createArenaMatch(a, b);
        renderHubModal(modal);
        return;
      }
      const act = e.target.closest("[data-arena-act]");
      if (act && CURRENT_MATCH) {
        stepArenaTurn(CURRENT_MATCH, act.dataset.arenaAct, CURRENT_MATCH.turn);
        renderHubModal(modal);
        return;
      }
      if (e.target.closest("[data-arena-copy]")) {
        const hall = loadHall();
        const a = hall[Number(document.getElementById("mv-x1-a")?.value || 0)] || hall[0];
        const code = encodeLegendCode(a);
        try { navigator.clipboard?.writeText?.(code); } catch (_) {}
        renderHubModal(modal, `📋 Código de ${a.name} copiado! Cole no Discord para desafiarem sua build.`);
        return;
      }
      if (e.target.closest("[data-arena-import]")) {
        const val = document.getElementById("mv-x1-import")?.value;
        const dec = decodeLegendCode(val);
        if (!dec) { renderHubModal(modal, "⚠️ Código inválido. Cole um código começando com MVX1:..."); return; }
        saveToHall(dec);
        renderHubModal(modal, `✅ ${dec.name} [${dec.rank} • ${dec.score} pts] importado para o Hall das Lendas!`);
      }
    });
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._LEGACY_MURAL_DATA = data;
    injectLauncherButton();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (DATA) applyData(DATA);
    else if (typeof fetch === "function") {
      fetch("./data/legacy-mural.json?v=3.19.0").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) applyData(d); }).catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") { document.addEventListener("DOMContentLoaded", init); setTimeout(init, 600); }

  window.MVLife.LegacyArenaX1 = {
    init, applyData, computePowerScore, exportLegendSnapshot,
    encodeLegendCode, decodeLegendCode, loadHall, saveToHall,
    loadMuralState, getAvailableLegacyPoints, getUnlockedPoolItems, unlockMuralItem, applyEquippedLegacyToNewRun,
    createArenaMatch, stepArenaTurn, simulateArenaAuto,
    syncLegendToSupabase, fetchOnlineLeaderboard, openHubModal
  };
})();
