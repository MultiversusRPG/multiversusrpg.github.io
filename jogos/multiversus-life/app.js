(async () => {
  const PASS = "bythepower";
  const gate = document.getElementById("beta-gate");
  const gateForm = document.getElementById("gate-form");
  const gateMsg = document.getElementById("gate-msg");

  const LS_GM = "mv_life_gm_unlocked_v1";
  const isUnlocked = () => localStorage.getItem(LS_GM) === "1" || sessionStorage.getItem(LS_GM) === "1";
  const gmBtnTop = document.getElementById("btn-gm-top");

  function syncGmBtn() {
    if (!gmBtnTop) return;
    gmBtnTop.classList.toggle("unlocked", isUnlocked());
    gmBtnTop.textContent = isUnlocked() ? "⚙ GM ✔" : "⚙ GM";
  }

  if (isUnlocked()) gate.classList.add("hidden");
  syncGmBtn();

  gateForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("gate-pass").value.trim().toLowerCase();
    const remember = document.getElementById("gate-remember")?.checked;
    if (val === PASS) {
      if (remember) localStorage.setItem(LS_GM, "1");
      else sessionStorage.setItem(LS_GM, "1");
      gate.classList.add("hidden");
      syncGmBtn();
      setTimeout(() => globeCtrl?.resize?.(), 100);
    } else {
      gateMsg.textContent = "Senha incorreta. Acesso restrito aos Mestres em fase Beta.";
    }
  });

  // Carrega regras + mapa do live-sync.json (sem usar Supabase)
  const rules = await (await fetch("./data/rules.json?v=" + Date.now())).json();
  const eventsData = await (await fetch("./data/events.json?v=" + Date.now())).json();
  const namesData = await (await fetch("./data/names.json?v=" + Date.now())).json();
  let mapImg = "https://i.imgur.com/QJdMd6b.png";
  let LIVE_SYNC = null;
  try {
    LIVE_SYNC = await (await fetch("../../data/live-sync.json?v=" + Date.now())).json();
    if (LIVE_SYNC?.atlas?.mapImage) mapImg = LIVE_SYNC.atlas.mapImage;
    const norm = (s = "") => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const atlasLocs = LIVE_SYNC?.atlas?.locations || [];
    const matchAtlasCoords = (loc) => {
      const target = norm(loc.name);
      const tokens = target.split(/[\s&]+/).filter((t) => t.length >= 4);
      const hit = atlasLocs.find((a) => {
        const an = norm(a.name);
        return an === target || an.includes(target) || target.includes(an) || tokens.some((t) => an.includes(t));
      });
      if (hit && Number.isFinite(Number(hit.x)) && Number.isFinite(Number(hit.y))) {
        loc.x = Number(hit.x);
        loc.y = Number(hit.y);
        loc.atlasMatched = hit.name;
      }
    };
    rules.locations.forEach(matchAtlasCoords);
  } catch (_) {}

  // Abas
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x === b));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `pane-${b.dataset.tab}`));
      if (b.dataset.tab === "builder") setTimeout(() => globeCtrl?.resize?.(), 60);
    });
  });

  // Estado do Construtor
  const builderCfg = {
    name: "Viajante Beta",
    originId: "humano",
    classId: "vanguarda",
    potential: "A",
    locationId: "cidade_progresso",
    stats: { arcanismo: 12, atletismo: 14, experiencia: 10, vontade: 12, amizade: 10, saude: 60, unidades: 20 },
    systemPoints: 2,
    infoKnown: 55
  };

  // Popula selects
  const fillSelect = (id, list, valKey, lblKey) => {
    const el = document.getElementById(id);
    el.innerHTML = list.map((x) => `<option value="${x[valKey]}">${x[lblKey]}</option>`).join("");
  };
  fillSelect("b-origin", rules.origins, "id", "name");
  fillSelect("b-class", rules.classes, "id", "name");
  fillSelect("b-pot", rules.potentials, "code", "code");
  fillSelect("sim-pot-a", rules.potentials, "code", "code");
  fillSelect("sim-pot-b", rules.potentials, "code", "code");
  fillSelect("sim-cls-a", rules.classes, "id", "name");
  fillSelect("sim-cls-b", rules.classes, "id", "name");
  fillSelect("duel-enemy-pot", rules.potentials, "code", "code");

  document.getElementById("b-pot").value = builderCfg.potential;
  document.getElementById("sim-pot-a").value = "A";
  document.getElementById("sim-pot-b").value = "A";
  document.getElementById("sim-cls-b").value = "arcanista";
  document.getElementById("duel-enemy-pot").value = "A";

  // Globo 3D
  let globeCtrl = window.MVLife.GlobePicker.init({
    containerId: "globe-stage",
    mapImage: mapImg,
    locations: rules.locations,
    onSelect: (loc) => selectLocation(loc.id)
  });

  function isLocationUnlocked(loc) {
    if (!loc.restricted) return true;
    const ori = rules.origins.find((o) => o.id === builderCfg.originId);
    return ori?.restrictedUnlock?.includes(loc.id);
  }

  function selectLocation(locId) {
    const loc = rules.locations.find((l) => l.id === locId);
    if (!loc) return;
    if (!isLocationUnlocked(loc)) {
      alert(`Local restrito: ${loc.reqText || "Exige outra Origem."}`);
      return;
    }
    builderCfg.locationId = loc.id;
    globeCtrl?.focusLocation?.(loc.id);
    renderLocations();
    renderSheetPreview();
  }

  function renderLocations() {
    const root = document.getElementById("loc-grid");
    root.innerHTML = "";
    rules.locations.forEach((loc) => {
      const ok = isLocationUnlocked(loc);
      const b = document.createElement("button");
      b.type = "button";
      b.className = `loc-btn${builderCfg.locationId === loc.id ? " active" : ""}${!ok ? " locked" : ""}`;
      b.innerHTML = `<strong>${ok ? "📍" : "🔒"} ${loc.name}</strong><small>${loc.tag} • ${ok ? loc.desc.slice(0, 46) + "..." : loc.reqText}</small>`;
      b.addEventListener("click", () => selectLocation(loc.id));
      root.appendChild(b);
    });
    const cur = rules.locations.find((l) => l.id === builderCfg.locationId);
    document.getElementById("loc-desc-box").textContent = cur ? `${cur.name} (Mapa X:${Math.round(cur.x)} Y:${Math.round(cur.y)}${cur.atlasMatched ? " • Atlas: " + cur.atlasMatched : ""}): ${cur.desc}` : "";
  }

  function renderSheetPreview() {
    const f = window.MVLife.Stats.buildFighter(builderCfg, rules);
    document.getElementById("sheet-summary").innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        <div><strong style="color:#fff;font-size:15px;">${f.name}</strong> • <span style="color:var(--cyan);">${f.origin.name} / ${f.cls.name}</span></div>
        <span class="beta-badge">Rank ${f.rank.code} (${f.avgPct}%) • Potencial ${f.potential.code}</span>
      </div>
      <p style="font-size:12px;color:var(--muted);margin-bottom:6px;"><b>Passiva Origem:</b> ${f.origin.passive}</p>
      <p style="font-size:12px;color:var(--muted);margin-bottom:8px;"><b>Skill Fixa Classe:</b> ${f.cls.fixedSkill}</p>
      <div class="stat-pills">
        <div class="pill"><span>HP Máx</span><strong style="color:#4ade80;">${f.hpMax}</strong></div>
        <div class="pill"><span>Nexus Máx</span><strong style="color:#38bdf8;">${f.nexusMax}</strong></div>
        <div class="pill"><span>Poder</span><strong style="color:#c084fc;">${f.attrs.poder}</strong></div>
        <div class="pill"><span>Corpo</span><strong>${f.attrs.corpo}</strong></div>
        <div class="pill"><span>Coord.</span><strong>${f.attrs.coordenacao}</strong></div>
        <div class="pill"><span>Sentidos</span><strong>${f.attrs.sentidos}</strong></div>
        <div class="pill"><span>Mente</span><strong>${f.attrs.mente}</strong></div>
        <div class="pill"><span>Charme/Cmd</span><strong>${f.attrs.charme}/${f.attrs.comando}</strong></div>
      </div>
    `;
  }

  // Bindings do Construtor
  document.getElementById("b-name").addEventListener("input", (e) => { builderCfg.name = e.target.value || "Viajante"; renderSheetPreview(); });
  document.getElementById("b-origin").addEventListener("change", (e) => {
    builderCfg.originId = e.target.value;
    const curLoc = rules.locations.find((l) => l.id === builderCfg.locationId);
    if (curLoc && !isLocationUnlocked(curLoc)) builderCfg.locationId = "cidade_progresso";
    renderLocations(); renderSheetPreview();
  });
  document.getElementById("b-class").addEventListener("change", (e) => { builderCfg.classId = e.target.value; renderSheetPreview(); });
  document.getElementById("b-pot").addEventListener("change", (e) => { builderCfg.potential = e.target.value; renderSheetPreview(); });

  document.getElementById("btn-roll-origin").addEventListener("click", () => {
    const o = rules.origins[Math.floor(Math.random() * rules.origins.length)];
    const c = rules.classes[Math.floor(Math.random() * rules.classes.length)];
    builderCfg.originId = o.id; builderCfg.classId = c.id;
    document.getElementById("b-origin").value = o.id;
    document.getElementById("b-class").value = c.id;
    renderLocations(); renderSheetPreview();
  });

  ["arcanismo", "atletismo", "experiencia", "vontade", "amizade", "saude", "unidades"].forEach((k) => {
    const sl = document.getElementById(`sl-${k}`);
    const out = document.getElementById(`val-${k}`);
    sl.value = builderCfg.stats[k];
    out.textContent = builderCfg.stats[k];
    sl.addEventListener("input", () => {
      builderCfg.stats[k] = Number(sl.value);
      out.textContent = sl.value;
      renderSheetPreview();
    });
  });

  function rollYearOneBase() {
    const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
    const o = rules.origins[Math.floor(Math.random() * rules.origins.length)];
    const c = rules.classes[Math.floor(Math.random() * rules.classes.length)];
    const pots = ["C", "C", "B", "B", "A", "A", "S", "SS", "MV"];
    builderCfg.originId = o.id;
    builderCfg.classId = c.id;
    builderCfg.potential = pots[Math.floor(Math.random() * pots.length)];
    builderCfg.stats = {
      arcanismo: rnd(5, 22), atletismo: rnd(5, 22), experiencia: rnd(5, 22),
      vontade: rnd(5, 22), amizade: rnd(5, 22), saude: rnd(45, 75), unidades: rnd(10, 35)
    };
    document.getElementById("b-origin").value = builderCfg.originId;
    document.getElementById("b-class").value = builderCfg.classId;
    document.getElementById("b-pot").value = builderCfg.potential;
    ["arcanismo", "atletismo", "experiencia", "vontade", "amizade", "saude", "unidades"].forEach((k) => {
      document.getElementById("sl-" + k).value = builderCfg.stats[k];
      document.getElementById("val-" + k).textContent = builderCfg.stats[k];
    });
    const curLoc = rules.locations.find((l) => l.id === builderCfg.locationId);
    if (curLoc && !isLocationUnlocked(curLoc)) builderCfg.locationId = "cidade_progresso";
    renderLocations();
    renderSheetPreview();
  }
  document.getElementById("btn-roll-year1")?.addEventListener("click", rollYearOneBase);
  rollYearOneBase();
  setTimeout(() => globeCtrl?.focusLocation?.(builderCfg.locationId), 300);

  // ======================== ABA 2: DUELO INTERATIVO ========================
  let duel = null;
  let pendingEnemyActive = null;
  const duelLogEl = document.getElementById("duel-log");

  function startDuel() {
    const ePot = document.getElementById("duel-enemy-pot").value;
    const scenario = document.getElementById("duel-scenario").value;
    const randCls = rules.classes[Math.floor(Math.random() * rules.classes.length)].id;
    const randOri = rules.origins[Math.floor(Math.random() * rules.origins.length)].id;

    const player = window.MVLife.Stats.buildFighter(builderCfg, rules);
    const enemy = window.MVLife.Stats.makePresetByPotential(`Rival (${ePot})`, ePot, randCls, randOri, rules);
    duel = { player, enemy, scenario, turn: 0, ended: false, winner: null, history: [] };
    pendingEnemyActive = null;
    document.getElementById("react-alert").classList.remove("open");

    duel.history.push(`=== DUELO INICIADO (${scenario.toUpperCase()}) ===`);
    duel.history.push(`${player.name} (${player.rank.code} | HP ${player.hpMax} | Nexus ${player.nexusMax}) VS ${enemy.name} (${enemy.cls.name} | HP ${enemy.hpMax} | Nexus ${enemy.nexusMax})`);
    renderDuelUI();
  }

  function renderDuelUI() {
    if (!duel) return;
    const { player: p, enemy: e } = duel;
    const pct = (v, m) => Math.max(0, Math.min(100, Math.round((v / m) * 100)));

    document.getElementById("duel-bars").innerHTML = `
      <div class="fighter-box">
        <div style="display:flex;justify-content:space-between;"><strong>${p.name} (${p.rank.code})</strong><span>SP: ${p.systemPoints} • Turno ${duel.turn}</span></div>
        <small>HP: ${pct(p.hp, p.hpMax)}% (${p.hp}/${p.hpMax})</small>
        <div class="bar-track"><div class="bar-fill bar-hp" style="width:${pct(p.hp, p.hpMax)}%"></div></div>
        <small>Energia Nexus: ${pct(p.nexus, p.nexusMax)}% (${p.nexus}/${p.nexusMax})</small>
        <div class="bar-track"><div class="bar-fill bar-nx" style="width:${pct(p.nexus, p.nexusMax)}%"></div></div>
        <small>Informação sobre o Rival: ${p.infoKnown}% ${p.infoKnown >= 70 ? "🎯 (Ponto Fraco Liberado!)" : ""}</small>
        <div class="bar-track"><div class="bar-fill bar-info" style="width:${p.infoKnown}%"></div></div>
      </div>
      <div class="fighter-box">
        <div style="display:flex;justify-content:space-between;"><strong style="color:#fda4af;">${e.name}</strong><span>Afinidade: ${e.affinity > 0 ? "+" : ""}${e.affinity}</span></div>
        <small>HP: ${pct(e.hp, e.hpMax)}% (${e.hp}/${e.hpMax})</small>
        <div class="bar-track"><div class="bar-fill bar-hp" style="width:${pct(e.hp, e.hpMax)}%"></div></div>
        <small>Energia Nexus: ${pct(e.nexus, e.nexusMax)}% (${e.nexus}/${e.nexusMax})</small>
        <div class="bar-track"><div class="bar-fill bar-nx" style="width:${pct(e.nexus, e.nexusMax)}%"></div></div>
        <small style="color:var(--muted);">Classe: ${e.cls.name} • Origem: ${e.origin.name}</small>
      </div>
    `;
    duelLogEl.textContent = duel.history.join("\n");
    duelLogEl.scrollTop = duelLogEl.scrollHeight;
  }

  function submitPlayerTurn(choice) {
    if (!duel || duel.ended) return;

    // Se ainda não checamos se o inimigo vai soltar Habilidade Ativa nesta rodada:
    if (!pendingEnemyActive && !["fuga", "conversar"].includes(choice.action)) {
      const aiRoll = window.MVLife.Combat.pickAiAction(duel.enemy, duel.player);
      if (aiRoll.activeSkill) {
        pendingEnemyActive = { playerBaseChoice: choice, aiChoice: aiRoll };
        const box = document.getElementById("react-alert");
        document.getElementById("react-title").textContent =
          `⚡ ${duel.enemy.name} ativou "${aiRoll.activeSkill.name}" (${aiRoll.activeSkill.scale.toUpperCase()})! Escolha sua reação:`;
        box.classList.add("open");
        return;
      }
      const res = window.MVLife.Combat.resolveTurn(duel, choice, aiRoll);
      duel.history.push(`\n--- Turno ${duel.turn} ---`, ...res.log);
      renderDuelUI();
      return;
    }

    const res = window.MVLife.Combat.resolveTurn(duel, choice);
    duel.history.push(`\n--- Turno ${duel.turn} ---`, ...res.log);
    renderDuelUI();
  }

  // Botões das 3 Reações a Habilidade Ativa Inimiga
  document.querySelectorAll("[data-react]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!pendingEnemyActive) return;
      const mode = btn.dataset.react;
      const { playerBaseChoice, aiChoice } = pendingEnemyActive;
      pendingEnemyActive = null;
      document.getElementById("react-alert").classList.remove("open");

      const finalChoice = { ...playerBaseChoice, reactionMode: mode };
      if (mode === "ativa") { const sid = document.getElementById("sel-react-skill")?.value; finalChoice.activeSkill = rules.actives.find((a) => a.id === sid) || rules.actives[0]; }

      const res = window.MVLife.Combat.resolveTurn(duel, finalChoice, aiChoice);
      duel.history.push(`\n--- Turno ${duel.turn} (Reação: ${mode.toUpperCase()}) ---`, ...res.log);
      renderDuelUI();
    });
  });

  document.getElementById("btn-start-duel").addEventListener("click", startDuel);
  document.querySelectorAll("[data-act]").forEach((b) => {
    b.addEventListener("click", () => {
      const act = b.dataset.act;
      const useWp = document.getElementById("chk-wp").checked;
      const freeAction = document.getElementById("sel-free-action")?.value || "";
      const spMode = document.getElementById("sel-sp-mode")?.value || "";
      document.getElementById("chk-wp").checked = false;
      if (document.getElementById("sel-free-action")) document.getElementById("sel-free-action").value = "";
      if (document.getElementById("sel-sp-mode")) document.getElementById("sel-sp-mode").value = "";
      submitPlayerTurn({ action: act, useWeakpoint: useWp, freeAction, spMode });
    });
  });

  // Botões das Habilidades Ativas do jogador
  const actSkillsRoot = document.getElementById("active-skills-bar");
  rules.actives.forEach((sk) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-purple";
    b.textContent = `⚡ ${sk.name} (${sk.nexusCost} NX • ${sk.scale})`;
    b.title = sk.desc;
    b.addEventListener("click", () => submitPlayerTurn({ action: "ataque", activeSkill: sk }));
    actSkillsRoot.appendChild(b);
  });

  document.getElementById("btn-support-heal").addEventListener("click", () => {
    submitPlayerTurn({ action: "defesa", support: "estabilizar" });
  });

  document.getElementById("btn-copy-duel").addEventListener("click", () => {
    if (!duel) return;
    navigator.clipboard?.writeText(duel.history.join("\n")).then(() => alert("📋 Log do duelo copiado! Pode colar no chat."));
  });

  startDuel();

  // ======================== ABA 3: SIMULADOR 100 LUTAS ========================
  document.getElementById("btn-run-sim").addEventListener("click", () => {
    const potA = document.getElementById("sim-pot-a").value;
    const potB = document.getElementById("sim-pot-b").value;
    const clsA = document.getElementById("sim-cls-a").value;
    const clsB = document.getElementById("sim-cls-b").value;
    const scen = document.getElementById("sim-scenario").value;
    const count = Math.min(500, Math.max(10, Number(document.getElementById("sim-count").value) || 100));

    const lvl = { C: 25, B: 55, A: 95, S: 135, SS: 170, MV: 210 };
    const mk = (name, pot, cls) => ({
      name, originId: "humano", classId: cls, potential: pot, locationId: "cidade_progresso",
      stats: { arcanismo: lvl[pot], atletismo: lvl[pot], experiencia: lvl[pot], vontade: lvl[pot], amizade: lvl[pot], saude: 75, unidades: 50 },
      systemPoints: 2, infoKnown: 55
    });

    const skA = document.getElementById("sim-sk-a")?.value || "";
    const skB = document.getElementById("sim-sk-b")?.value || "";
    const out = window.MVLife.Combat.runBatchSimulation(mk(`Build A (${potA})`, potA, clsA), mk(`Build B (${potB})`, potB, clsB), scen, count, rules, skA, skB);
    document.getElementById("sim-report").value = out.reportText;
  });

  document.getElementById("btn-run-general")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-run-general");
    const box = document.getElementById("sim-loading");
    const txt = document.getElementById("sim-loading-txt");
    const pctEl = document.getElementById("sim-loading-pct");
    const bar = document.getElementById("sim-loading-bar");
    const outBox = document.getElementById("sim-report");
    btn.disabled = true;
    box.style.display = "block";
    outBox.value = "";
    try {
      const report = await window.MVLife.Combat.runFullDiagnosticSuite(rules, (pct, msg) => {
        txt.textContent = msg;
        pctEl.textContent = pct + "%";
        bar.style.width = pct + "%";
      });
      outBox.value = report;
    } catch (err) {
      outBox.value = "Erro nos Testes Gerais: " + err.message;
      console.error(err);
    } finally {
      setTimeout(() => { box.style.display = "none"; }, 400);
      btn.disabled = false;
    }
  });

  document.getElementById("btn-copy-sim").addEventListener("click", () => {
    const txt = document.getElementById("sim-report").value;
    if (!txt) return;
    navigator.clipboard?.writeText(txt).then(() => alert("📋 Relatório de balanceamento copiado! Cole no chat para ajustarmos as fórmulas."));
  });

  // ======================== MENU PRINCIPAL & PAINEL GM ========================
  function openTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x.dataset.tab === tabName));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === "pane-" + tabName));
    if (tabName === "builder") setTimeout(() => globeCtrl?.resize?.(), 80);
    if (tabName === "gm") renderGmPanel();
  }

  document.querySelectorAll("[data-go]").forEach((el) => {
    el.addEventListener("click", () => openTab(el.dataset.go));
  });

  const openGmSafe = () => {
    if (!isUnlocked()) {
      gate.classList.remove("hidden");
      return;
    }
    openTab("gm");
  };
  document.getElementById("btn-gm-top")?.addEventListener("click", openGmSafe);
  document.getElementById("menu-gm-card")?.addEventListener("click", openGmSafe);

  document.getElementById("btn-gm-lock")?.addEventListener("click", () => {
    localStorage.removeItem(LS_GM);
    sessionStorage.removeItem(LS_GM);
    syncGmBtn();
    gate.classList.remove("hidden");
  });

  let gmView = "ranks";
  document.querySelectorAll("[data-gmview]").forEach((b) => {
    b.addEventListener("click", () => {
      gmView = b.dataset.gmview;
      document.querySelectorAll("[data-gmview]").forEach((x) => x.classList.toggle("active", x === b));
      renderGmPanel();
    });
  });

  function renderGmPanel() {
    const syncSt = document.getElementById("gm-sync-status");
    const kpis = document.getElementById("gm-kpis");
    const box = document.getElementById("gm-content");
    if (!box) return;

    const c = LIVE_SYNC?.meta?.counts || {};
    syncSt.textContent = LIVE_SYNC
      ? "Conectado ao Foundry live-sync.json (" + (LIVE_SYNC.meta?.exportedLabel || "") + ")"
      : "live-sync.json não encontrado (exibindo apenas rules.json local).";

    kpis.innerHTML = `
      <div class="pill"><span>Classes / Origens</span><strong>${rules.classes.length} / ${rules.origins.length}</strong></div>
      <div class="pill"><span>Locais Iniciais</span><strong>${rules.locations.length}</strong></div>
      <div class="pill"><span>Passivas / Ativas</span><strong>${rules.passives.length} / ${rules.actives.length}</strong></div>
      <div class="pill"><span>NPCs Foundry</span><strong style="color:#38bdf8;">${c.npcs || 0}</strong></div>
      <div class="pill"><span>Facções Foundry</span><strong style="color:#4ade80;">${c.factions || 0}</strong></div>
      <div class="pill"><span>Itens Loja</span><strong style="color:#f59e0b;">${c.storeItems || 0}</strong></div>
    `;

    if (gmView === "ranks") {
      box.innerHTML = `
        <h4 style="color:#fff;margin-bottom:8px;">Tabela de Ranks (Escala % → Bônus)</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Rank</th><th>% Mínima</th><th>Bônus %</th><th>Patamar</th></tr></thead>
          <tbody>${rules.ranks.map((r) => `<tr><td><b>${r.code}</b></td><td>${r.minPct}%</td><td>+${Math.round(r.bonusPct * 100)}%</td><td>${r.label}</td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">Limites por Potencial</h4>
        <table class="gm-table">
          <thead><tr><th>Potencial</th><th>Teto %</th><th>Slots Memória</th><th>Slots Kit</th><th>Bônus HP Base</th></tr></thead>
          <tbody>${rules.potentials.map((p) => `<tr><td><b>${p.code}</b></td><td>${p.maxPct}%</td><td>${p.memSlots}</td><td>${p.kitSlots}</td><td>+${p.rankHpBonus} HP</td></tr>`).join("")}</tbody>
        </table>
      `;
    } else if (gmView === "classes") {
      box.innerHTML = `
        <h4 style="color:#fff;margin-bottom:8px;">7 Classes de Aventura</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Classe</th><th>Foco</th><th>Habilidade Base Fixa</th><th>Atributos Iniciais</th></tr></thead>
          <tbody>${rules.classes.map((cl) => `<tr><td><b>${cl.name}</b></td><td>${cl.focus}</td><td>${cl.fixedSkill}</td><td><small>${Object.entries(cl.base).map(([k,v]) => k.slice(0,3)+":"+v).join(" • ")}</small></td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">Origens</h4>
        <table class="gm-table">
          <thead><tr><th>Origem</th><th>Taxa Idade</th><th>Passiva Garantida</th><th>Locais Restritos Liberados</th></tr></thead>
          <tbody>${rules.origins.map((o) => `<tr><td><b>${o.name}</b></td><td>${o.ageRate}x</td><td>${o.passive}</td><td>${(o.restrictedUnlock || []).join(", ") || "Padrão"}</td></tr>`).join("")}</tbody>
        </table>
      `;
    } else if (gmView === "skills") {
      box.innerHTML = `
        <h4 style="color:#fff;margin-bottom:8px;">Habilidades Ativas</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Nome</th><th>Escala</th><th>Custo</th><th>Tipo</th><th>Descrição</th></tr></thead>
          <tbody>${rules.actives.map((a) => `<tr><td><b>${a.name}</b></td><td>${a.scale}</td><td>${a.nexusCost} NX</td><td>${a.kind}</td><td>${a.desc}</td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">Habilidades Passivas (Pool de Sorteio)</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Nome</th><th>Tag</th><th>+PG</th><th>+Def</th><th>Descrição</th></tr></thead>
          <tbody>${rules.passives.map((p) => `<tr><td><b>${p.name}</b></td><td>${p.tag}</td><td>+${p.pgBonus}</td><td>+${p.defBonus}</td><td>${p.desc}</td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">8 Locais de Nascimento</h4>
        <table class="gm-table">
          <thead><tr><th>Local</th><th>Tag</th><th>Restrição</th><th>Descrição</th></tr></thead>
          <tbody>${rules.locations.map((l) => `<tr><td><b>${l.name}</b></td><td>${l.tag}</td><td>${l.restricted ? (l.reqText || "Sim") : "Livre"}</td><td>${l.desc}</td></tr>`).join("")}</tbody>
        </table>
      `;
    } else if (gmView === "events") {
      const allLocEv = Object.entries(eventsData.locationEvents || {}).flatMap(([loc, arr]) => arr.map((e) => ({ scope: "Local: " + loc, text: e.text, choices: e.choices.length })));
      const allOriEv = Object.entries(eventsData.originEvents || {}).flatMap(([ori, arr]) => arr.map((e) => ({ scope: "Origem: " + ori, text: e.text, choices: e.choices.length })));
      const allCycEv = (eventsData.cycleEvents || []).map((e) => ({ scope: "Geral (" + e.tone + ")", text: e.text, choices: e.choices.length }));
      const allEv = [...allCycEv, ...allLocEv, ...allOriEv];
      box.innerHTML = `
        <h4 style="color:#fff;margin-bottom:8px;">Eventos de Ciclo, Local &amp; Origem (${allEv.length})</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Escopo</th><th>Texto do Evento</th><th>Opções</th></tr></thead>
          <tbody>${allEv.map((e) => `<tr><td><b>${e.scope}</b></td><td>${e.text}</td><td>${e.choices}</td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">Técnicas de Memória (${eventsData.techniques.length})</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Técnica</th><th>Marca</th><th>Estatística</th><th>Efeito</th></tr></thead>
          <tbody>${eventsData.techniques.map((t) => `<tr><td><b>${t.name}</b></td><td>${t.originTag}</td><td>${t.stat}</td><td>${t.desc}</td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">Bancos Culturais de Nomes &amp; Sobrenomes (${Object.keys(namesData).length} Regiões)</h4>
        <table class="gm-table">
          <thead><tr><th>Região</th><th>Combinações</th><th>Amostra</th></tr></thead>
          <tbody>${Object.entries(namesData).map(([k, v]) => `<tr><td><b>${v.label}</b></td><td>${v.first.length * v.last.length} nomes únicos</td><td>${v.first[0]} ${v.last[0]}, ${v.first[1]} ${v.last[1]}, ${v.first[2]} ${v.last[2]}</td></tr>`).join("")}</tbody>
        </table>
      `;
    } else if (gmView === "foundry") {
      const facs = LIVE_SYNC?.atlas?.factions || [];
      const npcs = LIVE_SYNC?.atlas?.npcs || [];
      box.innerHTML = `
        <h4 style="color:#fff;margin-bottom:8px;">Facções Públicas do Foundry (${facs.length})</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Facção</th><th>Líder</th><th>Local</th><th>Reputação</th></tr></thead>
          <tbody>${facs.map((f) => `<tr><td><b>${f.name}</b></td><td>${f.leader || "—"}</td><td>${f.locationName || "—"}</td><td>${f.reputation || 0}</td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">Amostra de NPCs Canônicos do Foundry (primeiros 40 de ${npcs.length})</h4>
        <table class="gm-table">
          <thead><tr><th>NPC</th><th>Facção</th><th>Local</th><th>Tier / Status</th></tr></thead>
          <tbody>${npcs.slice(0, 40).map((n) => `<tr><td><b>${n.name}</b></td><td>${n.factionName || "—"}</td><td>${n.locationName || "—"}</td><td>${n.tier || n.status || "—"}</td></tr>`).join("")}</tbody>
        </table>
      `;
    }
  }

  document.getElementById("btn-gm-copy-db")?.addEventListener("click", () => {
    const c = LIVE_SYNC?.meta?.counts || {};
    const rep = [
      "=== RELATÓRIO GERAL DA DATABASE — MULTIVERSUS LIFE (BETA) ===",
      "Sync Foundry: " + (LIVE_SYNC?.meta?.exportedLabel || "Offline"),
      "Contagens Minigame: " + rules.origins.length + " Origens | " + rules.classes.length + " Classes | " + rules.locations.length + " Locais | " + rules.passives.length + " Passivas | " + rules.actives.length + " Ativas",
      "Contagens Foundry: " + (c.locations || 0) + " Locais Atlas | " + (c.factions || 0) + " Facções | " + (c.npcs || 0) + " NPCs Públicos | " + (c.storeItems || 0) + " Itens Loja",
      "Ranks: " + rules.ranks.map((r) => r.code + "(" + r.minPct + "%/+" + Math.round(r.bonusPct*100) + "%)").join(", "),
      "Potenciais: " + rules.potentials.map((p) => p.code + "(max " + p.maxPct + "%, kit " + p.kitSlots + ")").join(", ")
    ].join("\n");
    navigator.clipboard?.writeText(rep).then(() => alert("📋 Relatório da Database copiado!"));
  });

  // Popula select de escolha de Ativa na reação
  const selReact = document.getElementById("sel-react-skill");
  if (selReact) selReact.innerHTML = rules.actives.map((a) => `<option value="${a.id}">${a.name} (${a.nexusCost} NX)</option>`).join("");

  // ======================== FASE 2: INTERFACE DA RUN ========================
  let RUN = window.MVLife.Run.loadRun();
  const runStage = document.getElementById("run-stage");

  function startNewRunFromBuilder() {
    RUN = window.MVLife.Run.createNewRun({
      name: builderCfg.name, originId: builderCfg.originId, classId: builderCfg.classId,
      potential: builderCfg.potential, locationId: builderCfg.locationId,
      rules, eventsData, namesData, liveSync: LIVE_SYNC
    });
    renderRunStage();
  }

  document.getElementById("btn-run-new")?.addEventListener("click", startNewRunFromBuilder);
  document.getElementById("btn-run-copy")?.addEventListener("click", () => {
    if (!RUN) return;
    navigator.clipboard?.writeText(window.MVLife.Run.buildRunReport(RUN)).then(() => alert("📋 Relatório da Run copiado!"));
  });

  function renderRunStage() {
    if (!runStage) return;
    if (!RUN) {
      runStage.innerHTML = `<p style="color:var(--muted);margin-bottom:12px;">Nenhuma run em andamento. Clique em <strong>🆕 Nova Run</strong> acima (usando a Origem e o Local escolhidos no Globo 3D) para começar do Ano 1!</p>`;
      return;
    }

    const s = RUN.stats;
    const tStr = Object.entries(RUN.temperament).map(([k, v]) => `${k}:${v}`).join(" • ");
    const avHtml = RUN.avatarUrl ? `<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;"><img src="${RUN.avatarUrl}" class="avatar-preview" style="width:48px;height:48px;margin:0;" onerror="this.style.display='none'" /><div><strong style="color:#fff;">${RUN.name}</strong><br/><small style="color:var(--cyan);">${RUN.originId.toUpperCase()} • ${RUN.classId.toUpperCase()}</small></div></div>` : "";
    const headerStats = avHtml + `
      <div class="stat-pills" style="margin-bottom:12px;">
        <div class="pill"><span>Fase</span><strong style="font-size:12px;color:var(--cyan);">${RUN.phase === "cycles" ? `Ciclo ${RUN.cycle}/${RUN.totalCycles}` : `Dia ${RUN.day}/${RUN.totalDays}`}</strong></div>
        <div class="pill"><span>Idade / Saúde</span><strong>${RUN.age}a • ${s.saude}%</strong></div>
        <div class="pill"><span>Arc / Atl / Exp</span><strong style="font-size:13px;">${s.arcanismo}/${s.atletismo}/${s.experiencia}</strong></div>
        <div class="pill"><span>Von / Ami / Uni</span><strong style="font-size:13px;">${s.vontade}/${s.amizade}/${s.unidades}</strong></div>
      </div>
      <p style="font-size:11.5px;color:var(--muted);margin-bottom:12px;"><b>Temperamento:</b> ${tStr} • <b>Técnica:</b> ${RUN.techniques[0]?.name} (Maestria ${RUN.techniques[0]?.mastery}) • <b>SP:</b> ${RUN.fighter?.systemPoints ?? RUN.systemPoints}</p>
    `;

    let body = "";

    if (RUN.pendingEvent) {
      body = `
        <div class="fighter-box" style="border-color:var(--amber);margin-bottom:12px;">
          <span class="beta-badge">EVENTO ALEATÓRIO</span>
          <p style="margin:10px 0;font-size:14px;color:#fff;">${RUN.pendingEvent.renderedText}</p>
          <div class="action-grid">
            ${RUN.pendingEvent.choices.map((c, i) => `<button type="button" class="btn btn-cyan" data-evch="${i}">${c.label}</button>`).join("")}
          </div>
        </div>
      `;
    } else if (RUN.phase === "cycles") {
      body = `
        <p style="font-size:13px;color:var(--muted);margin-bottom:8px;">Escolha seu foco neste ciclo na Dimensão X:</p>
        <div class="action-grid">
          <button type="button" class="btn btn-purple" data-cyc="arcanismo">🔮 Treinar Arcanismo</button>
          <button type="button" class="btn btn-rose" data-cyc="atletismo">💪 Treinar Atletismo</button>
          <button type="button" class="btn btn-cyan" data-cyc="experiencia">📚 Investigar / Experiência</button>
          <button type="button" class="btn btn-green" data-cyc="social">🤝 Vínculos &amp; Vontade</button>
          <button type="button" class="btn" data-cyc="tecnica">📘 Treinar Técnica de Memória</button>
          <button type="button" class="btn" data-cyc="procurar">🎒 Procurar Itens/Unidades</button>
          <button type="button" class="btn" data-cyc="descansar">🩺 Descansar (+Saúde)</button>
        </div>
      `;
    } else if (RUN.phase === "lobby_transition") {
      body = `
        <div class="fighter-box" style="border-color:var(--cyan);">
          <h4 style="color:var(--cyan);margin-bottom:6px;">🚨 CONVOCAÇÃO DA CPJAUR — ENTRADA NO LOBBY</h4>
          <p style="font-size:13.5px;margin-bottom:12px;">Sua fase de preparação terminou no Ciclo ${RUN.totalCycles} (Idade: ${RUN.age} anos). Suas 7 estatísticas serão consolidadas na Ficha de Aventura agora.</p>
          <button type="button" id="btn-enter-adv" class="btn btn-green">🌐 Entrar na Aventura (${RUN.totalDays} Dias até o Feast)</button>
        </div>
      `;
    } else if (RUN.phase === "adventure_day") {
      const f = RUN.fighter;
      const alive = RUN.rivals.filter((r) => r.alive && !r.surrendered);
      body = `
        <div class="fighter-box" style="margin-bottom:12px;">
          <strong>☀️ DIA ${RUN.day}/${RUN.totalDays} — Zona Atual: ${RUN.currentZone}</strong> (Zonas abertas: ${RUN.zones.length})<br/>
          <small>HP: ${Math.round((f.hp/f.hpMax)*100)}% (${f.hp}/${f.hpMax}) • Nexus: ${Math.round((f.nexus/f.nexusMax)*100)}% (${f.nexus}/${f.nexusMax}) • Rivais ativos: ${alive.length}</small>
        </div>
        <div class="action-grid">
          <button type="button" class="btn btn-cyan" data-day="investigar">🔍 Investigar Rival (+Info)</button>
          <button type="button" class="btn btn-green" data-day="conversar">💬 Conversar / Aliança (+Afinidade)</button>
          <button type="button" class="btn btn-purple" data-day="explorar">🗺️ Explorar Zona (Evento)</button>
          <button type="button" class="btn" data-day="preparar">⛺ Preparar Base (+HP/+Nexus)</button>
        </div>
      `;
    } else if (RUN.phase === "adventure_night") {
      const alive = RUN.rivals.filter((r) => r.alive && !r.surrendered);
      body = `
        <div class="fighter-box" style="border-color:var(--purple);margin-bottom:12px;">
          <strong>🌙 NOITE ${RUN.day}/${RUN.totalDays} — Ação Proativa</strong>
          <p style="font-size:12.5px;color:var(--muted);margin-top:4px;">Escolha um rival para caçar (você ganha +▲ Iniciativa nas 2 primeiras rodadas) ou oculte-se para descansar.</p>
        </div>
        <div class="action-grid">
          ${alive.map((r, i) => `<button type="button" class="btn btn-rose" data-hunt="${i}">⚔️ Caçar ${r.name} (Pot ${r.potential.code} • Info ${r.infoKnown}% • Afin ${r.affinity})</button>`).join("")}
          <button type="button" class="btn" data-night="ocultar">🌑 Ocultar-se e Descansar</button>
        </div>
      `;
    } else if (RUN.phase === "combat" && RUN.activeCombat) {
      const c = RUN.activeCombat;
      const pct = (v, m) => Math.max(0, Math.min(100, Math.round((v / m) * 100)));
      body = `
        <div class="arena-bars">
          <div class="fighter-box"><strong>${c.player.name}</strong> (SP: ${c.player.systemPoints})<br/>HP: ${pct(c.player.hp, c.player.hpMax)}% | NX: ${pct(c.player.nexus, c.player.nexusMax)}%</div>
          <div class="fighter-box"><strong style="color:#fda4af;">${c.enemy.name}</strong> (Afin: ${c.enemy.affinity})<br/>HP: ${pct(c.enemy.hp, c.enemy.hpMax)}% | NX: ${pct(c.enemy.nexus, c.enemy.nexusMax)}%</div>
        </div>
        ${c.ended
          ? `<button type="button" id="btn-run-end-combat" class="btn btn-green">✔ Encerrar Combate e Voltar à Aventura</button>`
          : `<div class="action-grid">
              <button type="button" class="btn btn-rose" data-rc="ataque">⚔️ Ataque</button>
              <button type="button" class="btn btn-cyan" data-rc="defesa">🛡️ Defesa</button>
              <button type="button" class="btn btn-green" data-rc="contra">↩️ Contra-Ataque</button>
              <button type="button" class="btn btn-purple" data-rc="ativa">⚡ Habilidade Ativa (8 NX)</button>
              <button type="button" class="btn" data-rc="conversar">💬 Conversar</button>
              <button type="button" class="btn" data-rc="sp_cura">💚 SP Curar +40% HP</button>
              <button type="button" class="btn" data-rc="sp_recuar">💨 SP Recuar (Insta)</button>
            </div>`
        }
        <div class="battle-log" style="height:170px;">${c.history.join("\n")}</div>
      `;
    } else if (RUN.phase === "feast") {
      const allies = RUN.rivals.filter((r) => r.alive && (r.affinity || 0) >= 3);
      body = `
        <div class="fighter-box" style="border-color:var(--amber);">
          <h4 style="color:#fde68a;margin-bottom:6px;">🔥 O FEAST — DECISÃO FINAL DO DESEJO</h4>
          <p style="font-size:13px;margin-bottom:12px;">Você chegou ao fim da aventura com <b>${RUN.fighter.systemPoints} System Points</b> e <b>${allies.length} aliado(s)</b>.</p>
          <div class="action-grid">
            <button type="button" class="btn btn-cyan" data-feast="claim">👑 Reivindicar o Desejo Sozinho</button>
            ${allies.length ? `<button type="button" class="btn btn-green" data-feast="split">🤝 Dividir o Desejo com ${allies[0].name}</button>` : ""}
            <button type="button" class="btn" data-feast="retire">🚪 Desistir e Sobreviver</button>
          </div>
        </div>
      `;
    } else if (RUN.phase === "ended") {
      body = `
        <div class="fighter-box" style="border-color:var(--green);">
          <h3 style="color:#4ade80;margin-bottom:6px;">${RUN.epilogue?.title || "FIM DA RUN"}</h3>
          <p style="font-size:14px;color:#fff;margin-bottom:12px;">${RUN.epilogue?.text || ""}</p>
          <button type="button" id="btn-run-restart" class="btn btn-cyan">🔄 Iniciar Nova Run</button>
        </div>
      `;
    }

    runStage.innerHTML = headerStats + body + `<div class="battle-log" style="height:160px;margin-top:12px;">${RUN.log.slice(-18).join("\n")}</div>`;

    // Bindings dinâmicos da Fase 2
    runStage.querySelectorAll("[data-cyc]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.stepCycle(RUN, b.dataset.cyc, rules, eventsData, namesData, LIVE_SYNC);
      renderRunStage();
    }));
    runStage.querySelectorAll("[data-evch]").forEach((b) => b.addEventListener("click", () => {
      RUN = RUN.phase === "cycles"
        ? window.MVLife.Run.resolveCycleEvent(RUN, Number(b.dataset.evch), rules)
        : window.MVLife.Run.resolveDayEvent(RUN, Number(b.dataset.evch));
      renderRunStage();
    }));
    runStage.querySelector("#btn-enter-adv")?.addEventListener("click", () => {
      RUN = window.MVLife.Run.enterAdventure(RUN, rules, eventsData, namesData, LIVE_SYNC);
      renderRunStage();
    });
    runStage.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.doDayAction(RUN, b.dataset.day, eventsData);
      renderRunStage();
    }));
    runStage.querySelectorAll("[data-hunt]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.doNightAction(RUN, "cacar", Number(b.dataset.hunt));
      renderRunStage();
    }));
    runStage.querySelector("[data-night='ocultar']")?.addEventListener("click", () => {
      RUN = window.MVLife.Run.doNightAction(RUN, "ocultar", 0);
      renderRunStage();
    });
    runStage.querySelectorAll("[data-rc]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.rc;
      const choice = k === "ativa" ? { action: "ataque", activeSkill: rules.actives[0] }
        : k === "sp_cura" ? { action: "defesa", spMode: "cura_hp" }
        : k === "sp_recuar" ? { action: "fuga", spMode: "recuar" }
        : { action: k };
      const res = window.MVLife.Combat.resolveTurn(RUN.activeCombat, choice);
      RUN.activeCombat.history.push(`--- Turno ${RUN.activeCombat.turn} ---`, ...res.log);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
    }));
    runStage.querySelector("#btn-run-end-combat")?.addEventListener("click", () => {
      RUN = window.MVLife.Run.finishCombatInRun(RUN);
      renderRunStage();
    });
    runStage.querySelectorAll("[data-feast]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.resolveFeast(RUN, b.dataset.feast);
      renderRunStage();
    }));
    runStage.querySelector("#btn-run-restart")?.addEventListener("click", startNewRunFromBuilder);
  }

  renderRunStage();

  // Popula selects de Ativa no Simulador
  const skOpts = '<option value="">Aleatória</option>' + rules.actives.map((a) => `<option value="${a.id}">${a.name}</option>`).join("");
  if (document.getElementById("sim-sk-a")) document.getElementById("sim-sk-a").innerHTML = skOpts;
  if (document.getElementById("sim-sk-b")) document.getElementById("sim-sk-b").innerHTML = skOpts;

  // Botão Simular Run Completa
  document.getElementById("btn-sim-run")?.addEventListener("click", () => {
    const outBox = document.getElementById("sim-report");
    outBox.value = window.MVLife.Run.simulateFullRun({ rules, eventsData, namesData, liveSync: LIVE_SYNC });
  });

  // ======================== MODO TESTE REAL (VISÃO DO JOGADOR) ========================
  const realStage = document.getElementById("real-stage");
  const LS_PLAYER_PROFILE = "mv_life_player_profile_v1";
  let realDraft = { step: 1, name: "", avatarUrl: "", origin: null, cls: null, pot: null };

  function renderRealTest() {
    if (!realStage) return;
    const savedProf = JSON.parse(localStorage.getItem(LS_PLAYER_PROFILE) || "{}");

    if (realDraft.step === 1) {
      realStage.innerHTML = `
        <span class="beta-badge">EXPERIÊNCIA REAL DO JOGADOR • STATS OCULTOS</span>
        <h3 style="margin:10px 0 6px;">Criar Novo Ser na Dimensão X</h3>
        <p style="font-size:13px;color:var(--muted);margin-bottom:14px;">Defina seu nome e, se quiser, cole um link de imagem (URL) para o retrato do seu personagem. Seus atributos iniciais e Potencial serão sorteados em segredo.</p>
        <img id="real-av-prev" class="avatar-preview" src="${savedProf.avatarUrl || "https://placehold.co/120x120/0b1224/00d4ff?text=SER"}" onerror="this.src='https://placehold.co/120x120/0b1224/00d4ff?text=SER'" />
        <form id="real-form" style="display:flex;flex-direction:column;gap:10px;text-align:left;">
          <label class="fld">Nome do Personagem<input type="text" id="real-name" value="${savedProf.name || ""}" placeholder="Ex: Kaelen" required /></label>
          <label class="fld">Link da Imagem do Personagem (URL opcional — salvo só no seu navegador)<input type="text" id="real-av" value="${savedProf.avatarUrl || ""}" placeholder="https://i.imgur.com/..." /></label>
          <button type="submit" class="btn btn-cyan" style="margin-top:6px;">🎲 Sortear Minha Origem</button>
        </form>
      `;
      realStage.querySelector("#real-av").addEventListener("input", (e) => {
        if (e.target.value.trim()) realStage.querySelector("#real-av-prev").src = e.target.value.trim();
      });
      realStage.querySelector("#real-form").addEventListener("submit", (e) => {
        e.preventDefault();
        realDraft.name = realStage.querySelector("#real-name").value.trim() || "Viajante";
        realDraft.avatarUrl = realStage.querySelector("#real-av").value.trim();
        localStorage.setItem(LS_PLAYER_PROFILE, JSON.stringify({ name: realDraft.name, avatarUrl: realDraft.avatarUrl }));
        realDraft.origin = rules.origins[Math.floor(Math.random() * rules.origins.length)];
        realDraft.cls = rules.classes[Math.floor(Math.random() * rules.classes.length)];
        const pots = ["C", "C", "B", "B", "A", "A", "S", "SS", "MV"];
        realDraft.pot = pots[Math.floor(Math.random() * pots.length)];
        realDraft.step = 2;
        renderRealTest();
      });
    } else if (realDraft.step === 2) {
      const o = realDraft.origin;
      const icons = { humano: "💠", mago: "🔮", monstro: "🩸", divindade: "👑" };
      const validLocs = rules.locations.filter((l) => !l.restricted || o.restrictedUnlock?.includes(l.id));
      realStage.innerHTML = `
        <div class="origin-cutscene ori-${o.id}">
          <div style="font-size:44px;margin-bottom:6px;">${icons[o.id] || "✨"}</div>
          <span class="beta-badge">ORIGEM REVELADA</span>
          <h2 style="font-family:'Orbitron',sans-serif;color:#fff;margin:8px 0;">${o.name.toUpperCase()}</h2>
          <p style="font-size:13px;color:#e2e8f0;margin-bottom:6px;">${o.passive}</p>
          <small style="color:var(--muted);">Afinidade de Classe: ${realDraft.cls.name} • Potencial oculto sorteado!</small>
        </div>
        <h4 style="color:var(--cyan);margin:12px 0 8px;">Escolha seu Local de Nascimento na Dimensão X:</h4>
        <div class="loc-grid">
          ${validLocs.map((l) => `<button type="button" class="loc-btn" data-rloc="${l.id}"><strong>📍 ${l.name}</strong><small>${l.tag}</small></button>`).join("")}
        </div>
      `;
      realStage.querySelectorAll("[data-rloc]").forEach((b) => b.addEventListener("click", () => {
        RUN = window.MVLife.Run.createNewRun({
          name: realDraft.name, avatarUrl: realDraft.avatarUrl,
          originId: realDraft.origin.id, classId: realDraft.cls.id,
          potential: realDraft.pot, locationId: b.dataset.rloc,
          rules, eventsData, namesData, liveSync: LIVE_SYNC
        });
        realDraft.step = 1;
        renderRunStage();
        openTab("run");
      }));
    }
  }
  renderRealTest();
})();
