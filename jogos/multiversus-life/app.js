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
  const areasData = await (await fetch("./data/adventure-areas.json?v=" + Date.now())).json();
  window.MVLife._ADVENTURE_AREAS = areasData.areas || areasData || [];
  const expansionData = await (await fetch("./data/expansion-pack.json?v=" + Date.now())).json();
  rules.passives = [...rules.passives, ...(expansionData.animePassives || [])];
  rules.actives = [...rules.actives, ...(expansionData.animeActives || [])];
  rules.items = [...(expansionData.items || []), ...Object.values(expansionData.regionalStarters || {}).map((x) => x.item)];
  await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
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
    const reactSkillSelect = document.getElementById("sel-react-skill");
    if (reactSkillSelect) {
      reactSkillSelect.replaceChildren(...(player.actives || []).map((skill) => {
        const option = document.createElement("option");
        option.value = skill.id;
        option.textContent = window.MVLife.WarNarrative.prettyActionLabel({ activeSkill: skill }, duel);
        return option;
      }));
    }

    duel.history.push(`=== DUELO INICIADO (${scenario.toUpperCase()}) ===`);
    duel.history.push(`${player.name} (${player.rank.code} | HP ${player.hpMax} | Nexus ${player.nexusMax}) VS ${enemy.name} (${enemy.cls.name} | HP ${enemy.hpMax} | Nexus ${enemy.nexusMax})`);
    renderDuelUI();
  }

  function renderDuelUI() {
    if (!duel) return;
    const { player: p, enemy: e } = duel;
    const pct = (v, m) => {
      const value = Number(v), maximum = Number(m);
      return Number.isFinite(value) && Number.isFinite(maximum) && maximum > 0
        ? Math.max(0, Math.min(100, Math.round((value / maximum) * 100)))
        : 0;
    };

    document.getElementById("duel-bars").innerHTML = `
      <div class="fighter-box">
        <div style="display:flex;justify-content:space-between;"><strong>${p.name} (${p.rank.code})</strong><span>Selos: ${p.systemPoints} • Bônus: ${duel.usedFreeThisTurn ? "usada" : "disponível"} • Turno ${duel.turn}</span></div>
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
        const skillName = window.MVLife.WarNarrative.prettyActionLabel(aiRoll, duel);
        const scaleName = typeof aiRoll.activeSkill.scale === "string" ? ` (${aiRoll.activeSkill.scale.toUpperCase()})` : "";
        document.getElementById("react-title").textContent =
          `⚡ ${duel.enemy.name} prepara ${skillName}${scaleName}. Escolha sua reação antes da troca:`;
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
      if (mode === "ativa") {
        const sid = document.getElementById("sel-react-skill")?.value;
        finalChoice.activeSkill = duel.player.actives.find((skill) => skill.id === sid);
        if (!finalChoice.activeSkill) {
          pendingEnemyActive = { playerBaseChoice, aiChoice };
          document.getElementById("react-alert").classList.add("open");
          alert("Selecione uma Habilidade Ativa disponível para responder.");
          return;
        }
        finalChoice.action = "ataque";
      }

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
      document.getElementById("chk-wp").checked = false;
      submitPlayerTurn({ action: act, useWeakpoint: useWp });
    });
  });

  document.getElementById("btn-use-duel-bonus")?.addEventListener("click", () => {
    if (!duel || duel.ended) return;
    const action = document.getElementById("sel-free-action")?.value || "";
    if (!action) { alert("Escolha uma Ação Bônus antes de aplicar."); return; }
    const result = window.MVLife.Combat.executeFreeAction(duel, action, 1, { chargeMana: false });
    if (!result.ok) alert(result.msg);
    else document.getElementById("sel-free-action").value = "";
    renderDuelUI();
  });

  document.getElementById("btn-use-duel-selo")?.addEventListener("click", () => {
    if (!duel || duel.ended) return;
    const mode = document.getElementById("sel-sp-mode")?.value || "";
    if (!mode) { alert("Escolha um Selo de Comando antes de aplicar."); return; }
    const result = window.MVLife.Combat.executeInstantSp(duel, mode);
    if (!result.ok) alert(result.msg);
    else document.getElementById("sel-sp-mode").value = "";
    renderDuelUI();
  });

  // Botões das Habilidades Ativas do jogador
  const actSkillsRoot = document.getElementById("active-skills-bar");
  rules.actives.forEach((sk) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-purple";
    b.textContent = `${window.MVLife.WarNarrative.prettyActionLabel({ activeSkill: sk }, duel)} (${window.MVLife?.SystemEffects?.getSkillRealCost ? window.MVLife.SystemEffects.getSkillRealCost((window.RUN || window.MVLife?._ACTIVE_RUN)?.fighter, sk) : (sk.cost ?? sk.nexusCost ?? 14)} NX • ${typeof sk.scale === "string" ? sk.scale : "escala não catalogada"})`;
    b.title = typeof sk.desc === "string" ? sk.desc : "";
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
    if (tabName === "real") tabName = "realtest";
    if (!document.getElementById("pane-" + tabName)) tabName = "menu";
    document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x.dataset.tab === tabName));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === "pane-" + tabName));
    if (tabName === "builder") setTimeout(() => globeCtrl?.resize?.(), 80);
    if (tabName === "gm") renderGmPanel();
    document.body.classList.toggle("in-title-menu", tabName === "menu");
    if (tabName === "menu") { refreshTitleMenu(); window.MVLife?.Backdrop?.resize?.(); }
    if (tabName === "menu" || tabName === "builder" || tabName === "gm" || tabName === "sim") {
      document.getElementById("mv-diary-fab")?.remove();
    }
    if (tabName === "legacy") renderLegacyTab();
    if (tabName === "run" && RUN?.phase === "cycles" && !RUN?.pendingEvent && !userPaused && !tlPlaying) startTimeline();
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
    const gmBody = document.getElementById("gm-body") || document.getElementById("gm-stage") || document.querySelector("#pane-gm .card");
    if (gmBody && window.MVLife?.GMInspector?.render) {
      window.MVLife.GMInspector.render(gmBody, { rules, eventsData, areasData, expansionData });
      return;
    }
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
          <tbody>${rules.actives.map((a) => `<tr><td><b>${a.name}</b></td><td>${a.scale}</td><td>${window.MVLife?.SystemEffects?.getSkillRealCost ? window.MVLife.SystemEffects.getSkillRealCost((window.RUN || window.MVLife?._ACTIVE_RUN)?.fighter, a) : (a.cost ?? a.nexusCost ?? 14)} NX</td><td>${a.kind}</td><td>${a.desc}</td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">Habilidades Passivas (Pool de Sorteio)</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Nome</th><th>Tag</th><th>+PG</th><th>+Def</th><th>Descrição</th></tr></thead>
          <tbody>${rules.passives.map((p) => `<tr><td><b>${p.name}</b></td><td>${p.tag}</td><td>+${p.pgBonus}</td><td>+${p.defBonus}</td><td>${p.desc}</td></tr>`).join("")}</tbody>
        </table>
        <h4 style="color:#fff;margin-bottom:8px;">Itens Temáticos &amp; Regionais (${(rules.items || []).length})</h4>
        <table class="gm-table" style="margin-bottom:18px;">
          <thead><tr><th>Item</th><th>Rank</th><th>Bônus</th><th>Descrição</th></tr></thead>
          <tbody>${(rules.items || []).map((it) => `<tr><td><b>${it.name}</b></td><td>${it.rarity || "B"}</td><td>HP+${it.hpFlat||0} NX+${it.nexusFlat||0} PG+${it.pgBonus||0} Def+${it.defBonus||0}</td><td>${it.desc}</td></tr>`).join("")}</tbody>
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
        ${buildGmAreasTable(areasData)}<h4 style="color:#fff;margin-bottom:8px;">Bancos Culturais de Nomes &amp; Sobrenomes (${Object.keys(namesData).length} Regiões)</h4>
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

  document.getElementById("btn-gm-backup-save")?.addEventListener("click", () => {
    try {
      const st = window.MVLife?.Run?.loadRun?.() || window.MVLife?._ACTIVE_RUN;
      if (!st) { alert("Nenhuma run ativa para fazer backup."); return; }
      localStorage.setItem("mv_life_gm_backup_v1", JSON.stringify({ savedAt: new Date().toISOString(), run: st }));
      alert("✔ Backup salvo na aba GM!");
    } catch (e) { alert("Erro ao salvar backup: " + e.message); }
  });
  document.getElementById("btn-gm-backup-restore")?.addEventListener("click", () => {
    try {
      const raw = localStorage.getItem("mv_life_gm_backup_v1");
      if (!raw) { alert("Nenhum backup encontrado."); return; }
      const data = JSON.parse(raw);
      if (!data?.run) { alert("Backup inválido."); return; }
      window.MVLife?.Run?.saveRun?.(data.run);
      alert("✔ Backup restaurado (" + (data.savedAt || "") + "). Recarregando...");
      location.reload();
    } catch (e) { alert("Erro ao restaurar backup: " + e.message); }
  });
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
  if (selReact) selReact.innerHTML = rules.actives.map((a) => `<option value="${a.id}">${a.name} (${window.MVLife?.SystemEffects?.getSkillRealCost ? window.MVLife.SystemEffects.getSkillRealCost((window.RUN || window.MVLife?._ACTIVE_RUN)?.fighter, a) : (a.cost ?? a.nexusCost ?? 14)} NX)</option>`).join("");

  // ======================== FASE 2: INTERFACE DA RUN ========================
  window.MVLife?.Diagnostics?.runOneTimeCleanupIfNeeded?.();
  let RUN = window.MVLife.Run.loadRun();
  const runStage = document.getElementById("run-stage");

  function startNewRunFromBuilder() {
    RUN = window.MVLife.Run.createNewRun({
      name: builderCfg.name, originId: builderCfg.originId, classId: builderCfg.classId,
      potential: builderCfg.potential, locationId: builderCfg.locationId,
      rules, eventsData, namesData, liveSync: LIVE_SYNC, expansionData
    });
    renderRunStage();
  }

  document.getElementById("btn-run-new")?.addEventListener("click", startNewRunFromBuilder);
  document.getElementById("btn-run-copy")?.addEventListener("click", () => {
    if (!RUN) return;
    navigator.clipboard?.writeText(window.MVLife.Run.buildRunReport(RUN)).then(() => alert("📋 Relatório da Run copiado!"));
  });

  const popupEl = document.getElementById("mv-popup");
  const popupBody = document.getElementById("mv-popup-body");
  let centralBaseTargetId = "";
  let renderedDecisionEventKey = "";
  popupEl?.addEventListener("click", (e) => {
    if (e.target !== popupEl || RUN?.pendingEvent) return;
    if (window.MVLife.Run.getPendingLobbyResult?.(RUN)) {
      window.MVLife.Run.dismissLobbyResult(RUN);
      renderRunStage();
    } else {
      popupEl.classList.add("hidden");
    }
  });

  function openRivalDossier(r) {
    if (!popupEl || !popupBody || !r) return;
    const info = Number(r.infoKnown) || 0;
    const dots = (n) => "●".repeat(n) + "○".repeat(Math.max(0, 5 - n));
    const lvl = Math.min(5, Math.floor(info / 20));
    const showName = info >= 25;
    const showMid = info >= 50;
    const showFull = info >= 75;

    const dbNpc = (LIVE_SYNC?.atlas?.npcs || []).find((n) => n.name === r.name);
    const rImg = r.avatarImg || dbNpc?.img || dbNpc?.iconImg || "";
    const dosAv = (showName && rImg) ? `<img src="${rImg}" class="dossier-avatar" onerror="this.remove()" />` : "";
    if (window.MVLife?.Intel?.buildFullDossierHtml) {
      popupBody.innerHTML = window.MVLife.Intel.buildFullDossierHtml(RUN, r);
      popupEl.classList.remove("hidden");
    }
  }

  let tlTimer = null;
  let tlPlaying = false;
  let userPaused = false;
  let tlSpeed = 1; // 1x = 1400ms, 2x = 750ms, 4x = 380ms
  let featuredMessageTimer = null;
  let featuredMessageKey = "";
  let featuredMessageVisible = 0;
  let featuredMessageText = "";
  let featuredMessageStartedAt = 0;
  let queuedEventTimer = null;
  let queuedEventTimerKey = "";

  function getLatestRunMessageText(state) {
    return state?.chronicle?.[0]?.text || state?.log?.[state.log.length - 1] || "Início da jornada.";
  }

  function clearFeaturedMessageTimer() {
    if (featuredMessageTimer) {
      clearInterval(featuredMessageTimer);
      featuredMessageTimer = null;
    }
  }

  function clearQueuedEventTimer() {
    if (queuedEventTimer) {
      clearTimeout(queuedEventTimer);
      queuedEventTimer = null;
    }
    queuedEventTimerKey = "";
  }

  function scheduleQueuedEvent(state, latest) {
    if (!state || state.pendingEvent || !state.pendingEventQueue?.length) {
      clearQueuedEventTimer();
      return;
    }
    const queued = state.pendingEventQueue[0];
    const message = String(latest?.text || getLatestRunMessageText(state));
    const key = `${state.phase}|${latest?.meta || ""}|${message}|${queued.id || queued.renderedText || ""}`;
    if (queuedEventTimer && queuedEventTimerKey === key) return;
    clearQueuedEventTimer();
    queuedEventTimerKey = key;
    const scheduledState = state;
    queuedEventTimer = setTimeout(() => {
      queuedEventTimer = null;
      queuedEventTimerKey = "";
      if (RUN !== scheduledState || RUN.pendingEvent || !RUN.pendingEventQueue?.length) return;
      RUN = window.MVLife.Run.releaseQueuedEvent(RUN);
      renderRunStage();
    }, window.MVLife.Run.getNarrativeReadDelayMs(message, tlSpeed));
  }

  function animateFeaturedMessage(state, latest) {
    const text = String(latest?.text || "");
    const key = `${latest?.meta || ""}\u0000${text}\u0000${(latest?.chips || []).join("\u0000")}`;
    const isNewMessage = key !== featuredMessageKey;
    if (isNewMessage) {
      featuredMessageKey = key;
      featuredMessageVisible = 0;
      featuredMessageText = text;
      featuredMessageStartedAt = Date.now();
    }

    const node = document.getElementById("run-featured-text");
    if (!node) return;
    node.textContent = text.slice(0, featuredMessageVisible);
    if (featuredMessageVisible >= text.length) {
      node.classList.remove("is-typing");
      clearFeaturedMessageTimer();
      return;
    }
    node.classList.add("is-typing");
    if (!featuredMessageTimer) {
      featuredMessageTimer = setInterval(() => {
        const activeNode = document.getElementById("run-featured-text");
        if (!activeNode) {
          clearFeaturedMessageTimer();
          return;
        }
        const activeText = featuredMessageText;
        const revealMs = window.MVLife.Run.getNarrativeRevealMs(activeText, tlSpeed);
        const nextVisible = Math.min(activeText.length, Math.floor(((Date.now() - featuredMessageStartedAt) / revealMs) * activeText.length));
        if (nextVisible > featuredMessageVisible) {
          featuredMessageVisible = nextVisible;
          activeNode.textContent = activeText.slice(0, featuredMessageVisible);
        }
        if (featuredMessageVisible >= activeText.length) {
          clearFeaturedMessageTimer();
          activeNode.classList.remove("is-typing");
        }
      }, 32);
    }

    window.MVLife._renderRun = () => { if (typeof renderRunStage === "function") renderRunStage(); else window.MVLife?._renderRun?.(); };
    window.MVLife?.Epilogue?.syncEpilogueButton?.(state, () => { try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {} });
    if (isNewMessage && !state.pendingEvent && (state.phase === "adventure_day" || state.phase === "adventure_night")) {
      const featured = document.getElementById("run-featured");
      const bounds = featured?.getBoundingClientRect();
      if (bounds && (bounds.bottom < 0 || bounds.top > window.innerHeight)) {
        featured.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  function stopTimeline() {
    tlPlaying = false;
    if (tlTimer) { clearInterval(tlTimer); tlTimer = null; }
  }

  let tlElapsed = 0;
  function startTimeline() {
    if (!RUN || RUN.phase !== "cycles" || RUN.pendingEvent) return;
    stopTimeline();
    tlPlaying = true;
    tlElapsed = 0;
    let totalMs = window.MVLife.Run.getCycleDisplayMs(getLatestRunMessageText(RUN), tlSpeed);
    const tickMs = 80;
    tlTimer = setInterval(() => {
      if (!RUN || RUN.phase !== "cycles" || RUN.pendingEvent) {
        stopTimeline();
        renderRunStage();
        return;
      }
      tlElapsed += tickMs;
      const bar = document.getElementById("tl-progress-bar");
      if (bar) bar.style.width = Math.min(100, Math.round((tlElapsed / totalMs) * 100)) + "%";
      if (tlElapsed >= totalMs) {
        tlElapsed = 0;
        RUN = window.MVLife.Run.stepCycle(RUN, RUN.currentFocus || "experiencia", rules, eventsData, namesData, LIVE_SYNC, expansionData);
        totalMs = window.MVLife.Run.getCycleDisplayMs(getLatestRunMessageText(RUN), tlSpeed);
        if (RUN.pendingEvent || RUN.phase !== "cycles") stopTimeline();
        renderRunStage();
      }
    }, tickMs);
    renderRunStage();
  }

  function attrToRank(val) {
    const pct = Math.max(0, Math.min(220, (val - 3) * 14));
    return window.MVLife.Stats.getRankFromPct(pct, rules).code;
  }



  const combatCollapsed = { master: true, round: false, sp: false, stop: false };

  function formatCombatFeedHtml(history) {
    const list = Array.isArray(history) ? history : [];
    return list.map((line) => {
      const s = String(line || "");
      let cls = "cb-msg";
      if (s.startsWith("---")) cls += " round";
      else if (s.includes("🪄") || s.includes("[Ki") || s.includes("[Chakra") || s.includes("[Reiatsu") || s.includes("[Haki")) cls += " master";
      else if (s.includes("⚡ [Selo") || s.includes("💚 [Selo") || s.includes("🔷 [Selo") || s.includes("💨 [Selo")) cls += " sp";
      else if (s.includes("[Evento de Combate]") || s.includes("🤝")) cls += " event";
      else if (s.includes("💀") || s.includes("⚠") || s.includes("GOLPE VITAL")) cls += " danger";
      return '<div class="' + cls + '">' + s.replace(/</g, "&lt;").replace(/>/g, "&gt;") + '</div>';
    }).join("");
  }


  const LS_VISUAL_PREFS = "mv_life_visual_prefs_v1";
  const MICRO_THEMES = [
    { id: "cyber-gold",     name: "Cyber-Ouro",       c1: "#e8b95a", c2: "#38bdf8" },
    { id: "neon-rift",      name: "Neon Fenda",       c1: "#c084fc", c2: "#38bdf8" },
    { id: "crimson-dojo",   name: "Carmesim Dojo",    c1: "#fb7185", c2: "#f59e0b" },
    { id: "emerald-wild",   name: "Esmeralda Selva",  c1: "#4ade80", c2: "#2dd4bf" },
    { id: "obsidian-clean", name: "Obsidiana Clean",  c1: "#e2e8f0", c2: "#64748b" }
  ];

  function loadVisualPrefs() {
    try { return JSON.parse(localStorage.getItem(LS_VISUAL_PREFS) || "null") || { theme: "cyber-gold", bgMode: "auto", bgUrl: "" }; }
    catch { return { theme: "cyber-gold", bgMode: "auto", bgUrl: "" }; }
  }

  function applyVisualPrefs(runObj) {
    const prefs = loadVisualPrefs();
    MICRO_THEMES.forEach((t) => document.body.classList.remove("mtheme-" + t.id));
    if (prefs.theme && prefs.theme !== "cyber-gold") document.body.classList.add("mtheme-" + prefs.theme);

    const bg = document.getElementById("mv-ambient-bg");
    if (!bg) return;
    bg.className = "";
    bg.style.backgroundImage = "";
    if (prefs.bgMode === "custom" && safeImgUrl(prefs.bgUrl)) {
      bg.classList.add("bg-custom-img");
      bg.style.backgroundImage = 'url("' + safeImgUrl(prefs.bgUrl) + '")';
    } else if (prefs.bgMode === "auto" && runObj?.locationId) {
      bg.classList.add("spawn-bg-" + runObj.locationId);
    }
  }

  function openVisualPrefsModal() {
    if (!popupEl || !popupBody) return;
    const prefs = loadVisualPrefs();
    const swatches = MICRO_THEMES.map((t) =>
      '<button type="button" class="theme-swatch ' + (prefs.theme === t.id ? "active" : "") + '" data-pick-mtheme="' + t.id + '">' +
        '<div class="theme-dots"><span style="background:' + t.c1 + ';"></span><span style="background:' + t.c2 + ';"></span></div>' +
        '<strong style="font-size:12px;">' + t.name + '</strong>' +
      '</button>'
    ).join("");
    popupBody.innerHTML =
      '<span class="beta-badge">CUSTOMIZAÇÃO VISUAL DA RUN</span>' +
      '<h3 style="font-family:Orbitron,sans-serif;color:#fde68a;margin:8px 0 4px;">🎨 Micro-Temas &amp; Fundo</h3>' +
      '<p style="font-size:12px;color:var(--text-soft);margin-bottom:8px;">Personalize a atmosfera da sua jornada (salvo localmente no seu navegador).</p>' +
      '<div class="theme-swatch-grid">' + swatches + '</div>' +
      '<label class="fld" style="margin-bottom:10px;">Modo de Tela de Fundo' +
        '<select id="vis-bg-mode">' +
          '<option value="auto" ' + (prefs.bgMode === "auto" ? "selected" : "") + '>Automático (Cenário do Continente da Run)</option>' +
          '<option value="theme" ' + (prefs.bgMode === "theme" ? "selected" : "") + '>Gradiente do Micro-Tema</option>' +
          '<option value="custom" ' + (prefs.bgMode === "custom" ? "selected" : "") + '>Imagem Customizada (URL)</option>' +
        '</select>' +
      '</label>' +
      '<label class="fld" style="margin-bottom:12px;">URL da Imagem de Fundo (opcional)<input type="text" id="vis-bg-url" value="' + (prefs.bgUrl || "") + '" placeholder="https://..." /></label>' +
      '<div style="display:flex;gap:8px;">' +
        '<button type="button" id="vis-close" class="btn">Fechar</button>' +
        '<button type="button" id="vis-save" class="btn btn-green" style="flex:1;">✔ Aplicar Visual</button>' +
      '</div>';
    popupEl.classList.remove("hidden");

    let chosenTheme = prefs.theme;
    popupBody.querySelectorAll("[data-pick-mtheme]").forEach((b) => b.addEventListener("click", () => {
      chosenTheme = b.dataset.pickMtheme;
      popupBody.querySelectorAll("[data-pick-mtheme]").forEach((x) => x.classList.toggle("active", x.dataset.pickMtheme === chosenTheme));
    }));
    popupBody.querySelector("#vis-close").addEventListener("click", () => popupEl.classList.add("hidden"));
    popupBody.querySelector("#vis-save").addEventListener("click", () => {
      const nextPrefs = {
        theme: chosenTheme,
        bgMode: popupBody.querySelector("#vis-bg-mode").value,
        bgUrl: safeImgUrl(popupBody.querySelector("#vis-bg-url").value)
      };
      localStorage.setItem(LS_VISUAL_PREFS, JSON.stringify(nextPrefs));
      applyVisualPrefs(RUN);
      popupMinimized = false; popupEl.classList.add("hidden"); document.getElementById("mv-popup-dock")?.classList.add("hidden");
    });
  }


  let popupMinimized = false;
  function setPopupMinimized(min, labelText = "✦ Evento Pendente • Expandir ▴") {
    popupMinimized = Boolean(min);
    const dock = document.getElementById("mv-popup-dock");
    if (!popupEl || !dock) return;
    if (popupMinimized) {
      popupEl.classList.add("hidden");
      dock.textContent = labelText;
      dock.classList.remove("hidden");
    } else {
      dock.classList.add("hidden");
      popupEl.classList.remove("hidden");
    }
  }

  function getPopupDockLabel() {
    if (RUN?.phase === "cycles") return `✦ Ano ${RUN.age} • Evento Pendente • Expandir ▴`;
    return `✦ Dia ${RUN?.day || 1} • Evento • Expandir ▴`;
  }

  function buildTopHudHtml(run) {
    if (!run) return "";
    const s = run.stats || {};
    const inCombat = run.phase === "adventure_combat" && run.activeCombat;
    const isCycles = run.phase === "cycles";
    const combatHp = inCombat ? window.MVLife.Stats.getCombatHpDisplay(run.activeCombat.player) : null;
    const combatNexus = inCombat ? window.MVLife.Stats.getCombatNexusDisplay(run.activeCombat.player) : null;
    const stageTag = isCycles
      ? (run.cycle <= 6 && !run.prologue?.done ? ("Prólogo • Ano " + run.cycle + "/6") : (run.age + " anos • Ciclo " + run.cycle))
      : ("Lobby • Dia " + run.day + "/" + run.totalDays);

    const potObjHud = (rules?.potentials || []).find((p) => p.code === run.potential) || { maxPct: 100 };
    const capHud = Math.max(100, potObjHud.maxPct || 100);
    const miniItems = inCombat
      ? [
          { k: "HP", v: combatHp.percent + "%", p: combatHp.percent, c: "#4ade80" },
          { k: "Nexus", v: combatNexus.percent + "%", p: combatNexus.percent, c: "#38bdf8" },
          { k: "Mana Dia", v: (run.activeCombat.masterMana ?? 100), p: ((run.activeCombat.masterMana ?? 100) / Math.max(1, run.activeCombat.masterManaMax || 100)) * 100, c: "#c084fc" },
          { k: "Selos", v: run.activeCombat.player.systemPoints, p: Math.min(100, (run.activeCombat.player.systemPoints || 0) * 33), c: "#f59e0b" }
        ]
      : [
          { k: "Arc", v: s.arcanismo || 0, p: Math.min(100, ((s.arcanismo || 0) / capHud) * 100), c: "#c084fc" },
          { k: "Atl", v: s.atletismo || 0, p: Math.min(100, ((s.atletismo || 0) / capHud) * 100), c: "#fb7185" },
          { k: "Exp", v: s.experiencia || 0, p: Math.min(100, ((s.experiencia || 0) / capHud) * 100), c: "#38bdf8" },
          { k: "Von", v: s.vontade || 0, p: Math.min(100, ((s.vontade || 0) / capHud) * 100), c: "#f59e0b" },
          { k: "Ami", v: s.amizade || 0, p: Math.min(100, ((s.amizade || 0) / capHud) * 100), c: "#f472b6" },
          { k: "Saúde", v: s.saude || 0, p: Math.min(100, ((s.saude || 0) / 100) * 100), c: "#4ade80" },
          { k: "Uni", v: s.unidades || 0, p: Math.min(100, ((s.unidades || 0) / 100) * 100), c: "#eab308" }
        ];

    const miniHtml = miniItems.map((m) =>
      '<div class="hud-ms"><div class="hud-ms-top"><span>' + m.k + '</span><b>' + m.v + '</b></div>' +
      '<div class="hud-ms-bar"><div class="hud-ms-fill" style="width:' + Math.max(0, Math.min(100, m.p)) + '%;background:' + m.c + ';color:' + m.c + ';"></div></div></div>'
    ).join("");

    const playControls = isCycles
      ? '<div class="hud-ctrl-group">' +
          '<button type="button" class="tl-btn ' + (Boolean(tlPlaying) ? "active" : "") + '" data-hud-play="1">' + (Boolean(tlPlaying) ? "⏸" : "▶") + '</button>' +
          '<button type="button" class="tl-btn" data-hud-step="1">+1</button>' +
          '<button type="button" class="tl-btn ' + ((tlSpeed || 1) === 1 ? "active" : "") + '" data-hud-spd="1">1x</button>' +
          '<button type="button" class="tl-btn ' + ((tlSpeed || 1) === 2 ? "active" : "") + '" data-hud-spd="2">2x</button>' +
          '<button type="button" class="tl-btn ' + ((tlSpeed || 1) === 4 ? "active" : "") + '" data-hud-spd="4">4x</button>' +
          '<button type="button" class="tl-btn ' + ((tlSpeed || 1) === 8 ? "active" : "") + '" data-hud-spd="8">8x</button>' +
        '</div>'
      : '';

    const initCh = (run.name || "S").trim().charAt(0).toUpperCase();
    const sAv = safeImgUrl(run.avatarUrl);
    const avSmall = sAv
      ? '<img src="' + sAv + '" style="width:36px;height:36px;border-radius:9px;object-fit:cover;border:1.5px solid var(--gold);" onerror="this.remove()" />'
      : '<div class="avatar-crest" style="width:36px;height:36px;font-size:15px;">' + initCh + '</div>';

    return '<div class="game-top-hud">' +
      '<div class="hud-left">' +
        '<div class="hud-identity">' + avSmall + '<div><strong>' + run.name + '</strong><small>' + stageTag + ' • ' + (run.originId || "").toUpperCase() + '</small></div></div>' +
        '<div class="hud-ministats">' + miniHtml + '</div>' +
      '</div>' +
      '<div class="hud-right">' +
        playControls +
        '<button type="button" id="btn-toggle-music" class="btn" style="padding:6px 9px;font-size:11.5px;" title="Mostrar/Esconder Player de Música">🎵</button>' +
        '<button type="button" id="btn-visual-prefs" class="btn btn-purple" style="padding:6px 10px;font-size:11.5px;">🎨 Tema</button>' +
        '<button type="button" id="btn-run-copy-report" class="btn btn-green" style="padding:6px 10px;font-size:11.5px;">📋 Relatório</button>' +
        '<button type="button" id="btn-run-new" class="btn btn-cyan gm-only" style="padding:6px 10px;font-size:11.5px;">🆕 Nova (GM)</button>' +
        '<button type="button" class="btn" data-go="menu" style="padding:6px 10px;font-size:11.5px;">Sair</button>' +
      '</div>' +
    '</div>';
  }

  function buildFocusGridHtml(run) {
    if (run && run.cycle <= 6 && !run.prologue?.done) {
      return '<div class="prologue-banner"><b>✦ PRÓLOGO (ANO ' + run.cycle + ' DE 6)</b><br/>Suas escolhas de background definem seu Universo, 1ª Técnica, 1º Item, Passiva e Habilidade Ativa. Clique em <b>▶ Play</b> ou <b>+1</b> para avançar o prólogo!</div>';
    }
    const defs = window.MVLife?.Run?.FOCUS_DEFS || [];
    const cur = run?.currentFocus || "equilibrado";
    const sp = run?.searchProgress || { master: 0, item: 0 };
    const cards = defs.map((f, idx) => {
      const isAct = cur === f.id;
      const span = idx === defs.length - 1 && defs.length % 2 === 1 ? " span-2" : "";
      let shortTxt = f.short;
      if (f.id === "procurar_mestre") shortTxt = (sp.master || 0) + "% " + (sp.masterTheme ? ("• " + sp.masterTheme) : "");
      if (f.id === "procurar_itens")  shortTxt = (sp.item || 0) + "% " + (sp.itemTheme ? ("• " + sp.itemTheme) : "");
      return '<div class="focus-wrap' + span + '">' +
        '<button type="button" class="focus-btn-v2 ' + (isAct ? "locked-focus" : "") + '" data-focus="' + f.id + '">' +
          '<strong>' + (isAct ? "✦ " : "") + f.icon + ' ' + f.label + '</strong>' +
          '<small>' + shortTxt + '</small>' +
        '</button>' +
        '<div class="focus-tooltip">' +
          '<b>' + f.icon + ' ' + f.label + '</b>' +
          '<p>' + f.desc + '</p>' +
          '<div class="ft-gain">' + f.gain + '</div>' +
        '</div>' +
      '</div>';
    }).join("");
    return '<div class="focus-grid-v2">' + cards + '</div>';
  }

  function buildAdvMapHtml(run) {
    if (!window.MVLife.Run.isLobbyAdventurePhase(run)) return "";
    const map = (run.mapAreas && run.mapAreas.length) ? run.mapAreas : ((run.adventureMap && run.adventureMap.length) ? run.adventureMap : (areasData?.areas?.slice(0, 9) || []));
    run.adventureMap = map;
    if (!run.currentZone && map[0]) run.currentZone = map[0].name;

    const curIdx = map.findIndex((z) => z.name === run.currentZone);
    const daysLeft = Math.max(0, (run.totalDays || 9) - (run.day || 1));
    const showFeastWarn = daysLeft <= 4 && Array.isArray(run.feastZones) && run.feastZones.length;
    const isMorning = run.phase === "adventure_day" && run.movedOnDay !== run.day;
    const mapMin = Boolean(window._mvMapMinimized);

    const cells = map.map((z, idx) => {
      const isHere = z.name === run.currentZone;
      const isAdj = !z.collapsed && Math.abs(idx - curIdx) === 1;
      const isFeastFinal = showFeastWarn && run.feastZones.includes(z.name);
      const th = window.MVLife?.WarV2?.getZoneTheme ? window.MVLife.WarV2.getZoneTheme(z.universe) : { icon: "🏛️", color: "#38bdf8", cls: "zt-lobby" };
      const knownRivalsHere = (run.rivals || []).filter((r) => r.alive && !r.surrendered && r.zone === z.name && (r.hideoutFound || Math.max(r.info || 0, r.infoKnown || 0) >= 50));
      const remExp = run.zoneExplorations?.[z.name] ?? 2;
      const hasBase = run.playerBase?.zone === z.name;
      const hasJewel = (run.endgame?.jewelsMap || []).some((j) => j.zone === z.name && j.discovered && !j.claimed && !j.lost && !j.despawned && !j.claimedBy);

      return '<div class="adv-zone-card-v3 ' + th.cls + (isHere ? " current" : "") + (isAdj ? " adj" : "") + (z.collapsed ? " collapsed" : "") + (isFeastFinal ? " feast-final-zone" : "") + '">' +
        '<div class="az-top"><span class="az-num">#' + (idx + 1) + '</span><span class="az-ico">' + th.icon + '</span></div>' +
        '<strong class="az-name">' + z.name + '</strong>' +
        '<div class="az-uni">' + (z.universe || "Lobby") + '</div>' +
        '<div class="az-status">' +
          (isHere ? '<span class="az-pill here">📍 VOCÊ</span>' : (z.collapsed ? '<span class="az-pill dead">🌪️ Colapsou</span>' : (isAdj ? '<span class="az-pill adj">⇄ Adjacente</span>' : '<span class="az-pill">—</span>'))) +
          (hasBase ? '<span class="az-pill base">🏕️ Base</span>' : '') +
          (knownRivalsHere.length ? '<span class="az-pill warn">👁️ ' + knownRivalsHere.length + '</span>' : '') +
          (hasJewel ? '<span class="az-pill jewel">💎</span>' : '') +
        '</div>' +
        '<div class="adv-zone-tip">' +
          '<b style="color:var(--gold);">' + th.icon + ' ' + z.name + '</b><br/>' +
          '<span>' + (z.bonus || z.desc || "Setor tático do Lobby") + '</span><br/>' +
          '<small style="color:#86efac;">Explorações restantes: ' + remExp + '</small>' +
          (isFeastFinal ? '<br/><small style="color:#fde047;">🔥 ÁREA FINAL DO FEAST!</small>' : '') +
        '</div>' +
      '</div>';
    }).join("");

    const adjZones = isMorning ? map.filter((z, idx) => !z.collapsed && Math.abs(idx - curIdx) === 1) : [];
    const moveBtns = adjZones.map((z) =>
      '<button type="button" class="btn" data-travel-zone="' + z.name + '" title="Só na Manhã: viaja para este setor, consome o turno da manhã e reduz regen na madrugada">🚶 Viajar p/ ' + z.name + ' (Manhã • Regen ▼)</button>'
    ).join("");

    const feastBanner = showFeastWarn
      ? '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(245,158,11,0.14);border:1px solid var(--gold);font-size:11.5px;color:#fef3c7;">🔥 <b>AVISO DO FEAST (' + daysLeft + 'd):</b> As 2 áreas finais serão <b>' + run.feastZones.join(" + ") + '</b>! Domine uma delas para +2 passos de vantagem.</div>'
      : '';

    const destAlert = (run.rivals || []).some((r) => r.alive && r.isSystemDestroyer)
      ? '<div class="destroyer-alert">⚠️ <b>ANOMALIA #8 DETECTADA:</b> O <b>Destruidor de Sistemas</b> invadiu a Guerra do Lobby! Poder acima da escala normal (S–MV).</div>'
      : '';

    const _actObj = window.MVLife?.WarNarrative?.getWarActAndObjective ? window.MVLife.WarNarrative.getWarActAndObjective(run) : null;
    const actCompass = _actObj
      ? '<div class="adv-act-compass tone-' + _actObj.tone + '">' +
          '<div class="adv-act-top">' +
            '<span class="adv-act-pill">' + escapeHtml(_actObj.actTitle) + '</span>' +
            '<div class="adv-act-rel">' +
              '<span class="adv-rel-chip ally">🤝 Aliados: ' + _actObj.alliesCount + '</span>' +
              '<span class="adv-rel-chip nemesis">💀 Nêmesis: ' + _actObj.nemesesCount + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="adv-act-goal"><b>🎯 Objetivo do Dia:</b> ' + escapeHtml(_actObj.objective) + '</div>' +
        '</div>'
      : '';

    return actCompass + destAlert + '<div class="adv-map-box-v3">' +
      '<div class="adv-map-head-v3">' +
        '<div><strong style="font-size:12px;color:var(--tech);">🗺️ MAPA DO LOBBY (' + map.length + ' ÁREAS • ' + (run.phase === "adventure_night" ? "🌙 NOITE" : "☀️ MANHÃ") + ' • DIA ' + run.day + '/' + run.totalDays + ')</strong>' +
        '<div style="font-size:11px;color:var(--gold);">Você é o Competidor #' + (run.playerCompNum || 1) + ' • Local: <b>' + run.currentZone + '</b>' + (run.playerBase ? (' • 🏕️ Base em ' + run.playerBase.zone) : '') + '</div></div>' +
        '<button type="button" id="btn-toggle-map" class="cb-collapse-btn">' + (mapMin ? 'Expandir Mapa ▾' : 'Minimizar Mapa ▴') + '</button>' +
      '</div>' +
      (mapMin ? '' : (
        '<div class="adv-map-grid-v3">' + cells + '</div>' +
        feastBanner +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">' +
          (isMorning ? moveBtns : '<small style="color:#94a3b8;align-self:center;">🚶 Viagem disponível apenas durante a <b>Manhã</b> (1x por dia).</small>') +
          (run.phase === "adventure_day" ? '<button type="button" class="btn btn-green" id="btn-build-base">🏕️ Construir/Reforçar Base</button>' : '') +
          (showFeastWarn && run.feastZones.includes(run.currentZone) && !run.feastDominated ? '<button type="button" class="btn btn-purple" id="btn-dom-feast">👑 Dominar Área do Feast (+2 Vantagem)</button>' : '') +
        '</div>'
      )) +
    '</div>';
  }

  function buildGmAreasTable(data) {
    const list = (data && data.areas) ? data.areas : [];
    const rows = list.map((a) => '<tr><td><b>' + a.name + '</b></td><td>' + a.universe + '</td><td>' + a.tag + '</td><td>' + a.ruleLabel + '</td></tr>').join("");
    return '<h4 style="color:#fff;margin-bottom:8px;">Mapa da Aventura — ' + list.length + ' Áreas Icônicas (' + (list.length * 3) + ' Eventos)</h4>' +
      '<table class="gm-table" style="margin-bottom:18px;"><thead><tr><th>Área</th><th>Universo</th><th>Tema</th><th>Regra Especial</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }


  function buildCentralBaseActionsHtml(run) {
    const rivals = (run.rivals || []).filter((rival) => rival.alive && !rival.surrendered);
    if (!rivals.length) {
      return `<section class="base-actions-central"><strong>AÇÕES DE BASE RIVAL</strong><p>Nenhum rival disponível para estas ações.</p></section>`;
    }

    const target = rivals.find((rival) => String(rival.id) === centralBaseTargetId) || rivals[0];
    centralBaseTargetId = String(target.id);
    const intel = window.MVLife?.Intel;
    const actions = [
      { mode: "spy", icon: "👁️", label: "Espionar Base", detail: "Consome o período; ganha Info e aumenta exposição." },
      { mode: "attack", icon: "💥", label: "Atacar Base", detail: "Consome o período; custa 9% do HP máximo.", className: "dossier-action-attack" },
      { mode: "hire", icon: "💰", label: "Mercenários", detail: "Consome o período; custa 25 Unidades; uma vez por dia.", className: "dossier-action-hire" }
    ];
    const options = rivals.map((rival) => {
      const info = Math.max(Number(rival.info) || 0, Number(rival.infoKnown) || 0);
      const baseKnown = Boolean(rival.base?.discovered || rival.hideoutFound || info >= 50);
      const name = info >= 25 ? rival.name : `Competidor`;
      const location = baseKnown ? (rival.base?.zone || rival.zone || "localização conhecida") : "base não localizada";
      return `<option value="${escapeHtml(rival.id)}" ${String(rival.id) === centralBaseTargetId ? "selected" : ""}>${escapeHtml(name)} — ${escapeHtml(location)}</option>`;
    }).join("");
    const buttons = actions.map((action) => {
      const availability = intel?.getRivalBaseActionAvailability
        ? intel.getRivalBaseActionAvailability(run, target.id, action.mode)
        : { ok: false, reason: "Ações de base indisponíveis." };
      const detail = availability.ok ? action.detail : availability.reason;
      return `<button type="button" class="btn dossier-action-btn ${action.className || ""}" data-base-act="${escapeHtml(target.id)}:${action.mode}" ${availability.ok ? "" : "disabled"} title="${escapeHtml(availability.reason)}" aria-disabled="${!availability.ok}">
        <span class="dossier-action-icon">${action.icon}</span>
        <span class="dossier-action-copy"><strong>${action.label}</strong><small>${escapeHtml(detail)}</small></span>
      </button>`;
    }).join("");

    return `<section class="base-actions-central">
      <div class="base-actions-central-heading">
        <strong>🏕️ AÇÕES DE BASE RIVAL</strong>
        <small>Escolha um alvo. Uma ação consome o período; Mercenários também custam 25 Unidades.</small>
      </div>
      <label class="base-actions-central-target">Rival
        <select id="sel-base-action-target" class="ca-sel">${options}</select>
      </label>
      <div class="dossier-actions base-actions-central-grid">${buttons}</div>
    </section>`;
  }

  function buildWarUnifiedMenuHtml(run) {
    if (!run || (run.phase !== "adventure_day" && run.phase !== "adventure_night") || (run.warPeriod === "dia0" && !run.warTutorialDone)) return "";
    if (window.MVLife?.Intel?.ensureIntelState) window.MVLife.Intel.ensureIntelState(run);
    if (window.MVLife?.PvE?.ensurePveState) window.MVLife.PvE.ensurePveState(run);
    if (window.MVLife?.Endgame?.initWarJewels) window.MVLife.Endgame.initWarJewels(run);
    if (window.MVLife?.Endgame?.syncLostJewels) window.MVLife.Endgame.syncLostJewels(run);

    const isNight = run.phase === "adventure_night";
    const activeNightPosture = window.MVLife.Run.ensureNightPosture(run);
    const nightPostureOptions = window.MVLife.Run.NIGHT_POSTURES;
    const nightPostureHtml = isNight ? `
      <section class="night-posture-panel" aria-label="Postura Noturna">
        <div class="night-posture-heading">
          <strong>POSTURA NOTURNA</strong>
          <small>Escolha antes de executar a ação da noite.</small>
        </div>
        <div class="night-posture-options">
          ${Object.entries(nightPostureOptions).map(([id, posture]) => `
            <button type="button" class="night-posture-choice ${activeNightPosture === id ? "is-active" : ""}"
              data-night-posture="${id}" aria-pressed="${activeNightPosture === id}">
              <strong>${posture.label}</strong><small>${posture.description}</small>
            </button>
          `).join("")}
        </div>
      </section>
    ` : "";
    const f = run.fighter || { hp: 100, hpMax: 100, nexus: 50, nexusMax: 50 };
    const fighterHp = window.MVLife.Stats.getCombatHpDisplay(f);
    const fighterNexus = window.MVLife.Stats.getCombatNexusDisplay(f);
    const ws = window.MVLife?.ClassActions?.ensureWarSpecials ? window.MVLife.ClassActions.ensureWarSpecials(run) : {};
    const oriDef = window.MVLife?.ClassActions?.ORIGIN_SPECIALS?.[run.originId] || { icon: "🛠️", label: "Ação de Origem", desc: "" };
    const clsDef = window.MVLife?.ClassActions?.CLASS_SPECIALS?.[run.classId] || { icon: "⚔️", archetype: "Classe", actionLabel: "Ação de Classe", actionDesc: "" };
    const originActionTitle = "Gasta a ação da manhã. Efeito: " + (oriDef.desc || "");
    const classActionTitle = "Gasta a ação da " + (isNight ? "noite" : "manhã") + ". Efeito: " + (clsDef.actionDesc || "");
    const selos = window.MVLife?.ClassActions?.getSelos ? window.MVLife.ClassActions.getSelos(run) : (f.systemPoints || 0);

    // 1. Ações Principais do Período (todas consomem Manhã -> Noite ou Noite -> Próximo Dia!)
    let mainBtns = "";
    if (!isNight) {
      const oriDisabled = (run.originId === "divindade" && ws.miracleUsed) || (run.originId === "humano" && ws.humanCrafted);
      const isDayClassAct = !["sombra", "arcanista", "berserker"].includes(run.classId);
      mainBtns =
        ((window.MVLife?.PendingAffairs?.getPendingList?.(run) || []).length > 0 ? '<button type="button" class="btn" id="btn-pending-affairs" style="border-color:#facc15;background:linear-gradient(135deg,rgba(234,179,8,0.28),rgba(15,23,42,0.9));color:#fef08a;font-weight:700;" title="Resolva consequências pendentes da sua run antes de avançar no Lobby">📋 Assuntos Pendentes (' + window.MVLife.PendingAffairs.getPendingList(run).length + ')</button>' : '') +
        '<button type="button" class="btn btn-cyan" data-day="investigar" title="Consome Manhã: coleta pistas de rivais próximos ou rastreia as 4 Joias ocultas">🔍 Investigar Pistas</button>' +
        '<button type="button" class="btn btn-cyan" data-day="procurar_base" title="Consome Manhã: descobre esconderijo de um rival para invadir à noite">🗺️ Procurar Esconderijo</button>' +
        '<button type="button" class="btn btn-green" data-day="conversar" title="Consome Manhã: aproxima-se de um rival para elevar Afinidade/Aliança">💬 Conversar (+Afin.)</button>' +
        '<button type="button" class="btn btn-purple" id="btn-explore-finite" title="Consome Manhã: explora 1 cena finita desta área">🧭 Explorar (' + (run.zoneExplorations?.[run.currentZone] ?? 2) + ' rest.)</button>' +
        '<button type="button" class="btn" id="btn-day-hide-turn" title="Consome Manhã: apaga rastros e reduz sua Exposição">🕵️ Se Ocultar (-Exp.)</button>' +
        '<button type="button" class="btn" data-day="preparar" title="Consome Manhã: descansa e recupera +12% HP / +14% NX (+5%/+6% na Base)">⛺ Descansar (+HP/+NX)</button>' +
        '<button type="button" class="btn btn-purple" id="btn-war-origin-act" ' + (oriDisabled ? "disabled" : "") + ' title="' + originActionTitle + '">' + oriDef.icon + ' Origem: ' + oriDef.label + (run.originId === "humano" && !ws.humanCrafted ? (" (" + (ws.humanForgePct || 0) + "%)") : "") + '</button>' +
        (isDayClassAct ? ('<button type="button" class="btn btn-cyan" id="btn-war-class-act" title="' + classActionTitle + '">' + clsDef.icon + ' Classe: ' + clsDef.actionLabel + '</button>') : '');
    } else {
      const alive = (run.rivals || []).filter((r) => r.alive && !r.surrendered && (r.affinity || 0) < 4);
      const adjAlive = run.mapAreas?.length && window.MVLife?.Map ? alive.filter((r) => window.MVLife.Map.areAdjacent(run.mapAreas, run.currentAreaId, r.areaId)) : alive;
      const known = adjAlive.filter((r) => r.hideoutFound);
      const isNightClassAct = run.classId === "sombra" || run.classId === "arcanista";
      const hasLocalBase = Boolean(run.playerBase?.zone && run.playerBase.zone === run.currentZone);
      const fortificationLevel = Math.min(4, Math.max(1, Number(run.baseRes?.fort) || 1));
      const fortificationUnavailable = !hasLocalBase || fortificationLevel >= 4;
      const fortificationTitle = !run.playerBase?.zone
        ? "Consome a ação noturna. Construa uma Base antes de fortificá-la."
        : !hasLocalBase
          ? "Consome a ação noturna. Você precisa estar na sua Base."
          : fortificationLevel >= 4
            ? "A fortificação da Base já atingiu o limite."
            : "Consome a ação noturna. Reforça a defesa e prepara uma contramedida contra infiltrações.";
      mainBtns =
        known.map((r, i) => '<button type="button" class="btn btn-rose" data-hunt="' + i + '">⚔️ Invadir ' + ((r.infoKnown || 0) >= 25 ? r.name : ("Esconderijo #" + (i + 1))) + ' (' + (r.infoKnown || 0) + '% Info)</button>').join("") +
        '<button type="button" class="btn btn-purple" data-night="recon">👁️ Reconhecimento Noturno (+Esconderijo / Risco)</button>' +
        '<button type="button" class="btn btn-cyan" data-night="patrulhar">🦇 Patrulhar / Emboscar</button>' +
        '<button type="button" class="btn" data-night="ocultar">🌑 Ocultar-se na Base</button>' +
        '<button type="button" class="btn btn-green" data-night="fortificar_base" ' + (fortificationUnavailable ? "disabled" : "") + ' title="' + fortificationTitle + '">🧱 Fortificar Base</button>' +
        '<button type="button" class="btn btn-purple" data-night="falso_rastro" title="Consome a ação noturna. Reduz rastros diante de rivais ativos e dificulta o rastreamento desta noite.">🌫️ Falso Rastro</button>' +
        (isNightClassAct ? ('<button type="button" class="btn btn-rose" id="btn-war-class-act" title="' + classActionTitle + '">' + clsDef.icon + ' Classe: ' + clsDef.actionLabel + '</button>') : '');
    }

    // 2. Ações Contextuais da Zona Atual (PvE local, Bosses locais, Joia local, Cadáver local — TODAS consomem o período!)
    const jewelFreeActionsHtml = window.MVLife?.SystemEffects?.buildLobbyEffectsPanelHtml
      ? window.MVLife.SystemEffects.buildLobbyEffectsPanelHtml(run)
      : "";
    const ctxBtns = [];
    const pw = run.pveWorld;
    const mobsHere = (pw?.creaturesByZone?.[run.currentZone] || []).filter((m) => m.alive);
    if (mobsHere.length) {
      ctxBtns.push('<button type="button" class="btn btn-purple" data-start-pve="minions" title="Consome o período: enfrenta criaturas de ' + run.currentZone + ' por XP e loot">👾 Caçar Criaturas (' + mobsHere.length + ' vivas)</button>');
    }
    if (pw?.miniBoss?.alive && pw.miniBoss.zone === run.currentZone) {
      ctxBtns.push('<button type="button" class="btn btn-rose" data-start-pve="miniboss">⚠️ Enfrentar Mini-Boss: ' + pw.miniBoss.name + '</button>');
    }
    if (pw?.boss?.alive && pw.boss.zone === run.currentZone) {
      ctxBtns.push('<button type="button" class="btn btn-rose" data-start-pve="boss">☠️ Enfrentar Boss MV: ' + pw.boss.name + '</button>');
    }

    const eg = window.MVLife?.Endgame?.ensureEndgameState?.(run);
    const localJewels = (eg?.jewelsMap || []).filter((j) => j.zone === run.currentZone && !j.claimed && !j.lost && !j.despawned && !j.claimedBy);
    localJewels.forEach((jm) => {
      jm.discovered = true;
      ctxBtns.push('<button type="button" class="btn btn-cyan" style="border-color:' + jm.color + ';" data-jewel-step="' + jm.id + '">💎 Sintonizar ' + jm.name + ' (' + (jm.progress || 0) + '/3)</button>');
    });

    const localCorpses = (eg?.corpses || []).filter((c) => !c.looted && c.zone === run.currentZone);
    localCorpses.forEach((c) => {
      ctxBtns.push('<button type="button" class="btn btn-rose" data-open-corpse="' + c.id + '">💀 Saquear Cadáver de ' + c.name + '</button>');
    });

    const daysLeft = Math.max(0, (run.totalDays || 9) - (run.day || 1));
    if (eg && !eg.devilsTriggered && (daysLeft <= 3 || fighterHp.percent < 35)) {
      ctxBtns.push('<button type="button" id="btn-trigger-devils" class="btn btn-rose">🎲 Operação Dados &amp; Diabos (Sinal Anômalo)</button>');
    }

    // 3. Ações Instantâneas (System Points / Teleporte Grátis & Level Up — NÃO consomem turno)
    window.MVLife._ACTIVE_RUN = run;
    const freeTp = false;
    const openZones = (run.adventureMap || run.mapAreas || []).filter((z) => !z.collapsed && z.name !== run.currentZone);
    const zoneOpts = openZones.map((z) => '<option value="' + z.name + '">' + z.name + '</option>').join("");
    const tpCostLbl = "1 SP";
    const instantBar =
      '<div class="ca-selo-bar" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
          '<span style="font-size:11px;color:var(--gold);font-weight:700;">⚡ Instantâneas (System Points: ' + selos + '' + '):</span>' +
          '<select id="sel-selo-tp" class="ca-sel">' + (zoneOpts || '<option value="">Sem zonas</option>') + '</select>' +
          '<button type="button" class="btn" id="btn-selo-tp" ' + ((!freeTp && selos <= 0) || !openZones.length ? "disabled" : "") + '>⚡ Teleportar (' + tpCostLbl + ')</button>' +
          (run.playerBase?.zone ? ('<button type="button" class="btn btn-green" id="btn-selo-base" ' + ((!freeTp && selos <= 0) || run.playerBase.zone === run.currentZone ? "disabled" : "") + '>🏠 Base: ' + run.playerBase.zone + ' (' + tpCostLbl + ')</button>') : '') +
        '</div>' +
        ((run.pendingLevelUps || 0) > 0 ? '<button type="button" class="btn btn-green" id="btn-open-levelup">🌟 Subir Nível (' + run.pendingLevelUps + ')</button>' : '<small style="color:#94a3b8;">Nv.' + (run.lobbyLevel || 1) + ' • XP ' + (run.lobbyXp || 0) + '/' + (run.lobbyXpNext || 95) + '</small>') +
      '</div>';

    // 4. Painel de Consulta Recolhível (Radar de Bosses, Intel/Dossiês & Joias/Cadáveres — SEM duplicar ações!)
    const infoOpen = Boolean(window._mvWarRadarOpen);
    const radarLines = [];
    if (pw?.miniBoss?.alive) radarLines.push('⚠️ Mini-Boss: <b>' + pw.miniBoss.name + '</b> em <b>' + pw.miniBoss.zone + '</b> (' + Math.round((pw.miniBoss.hp / Math.max(1, pw.miniBoss.hpMax)) * 100) + '% HP)');
    if (pw?.boss?.alive) radarLines.push('☠️ Boss MV: <b>' + pw.boss.name + '</b> em <b>' + pw.boss.zone + '</b> (' + Math.round((pw.boss.hp / Math.max(1, pw.boss.hpMax)) * 100) + '% HP)');
    const visJewels = (eg?.jewelsMap || []).filter((j) => j.claimed || j.lost || j.despawned || j.discovered || j.zone === run.currentZone);
    const jewelInfo = visJewels.length
      ? visJewels.map((j) => j.icon + ' <b>' + j.name + '</b>: ' + (j.claimed ? '✔ Sua' : (j.claimedBy ? ('⚠️ Com ' + j.claimedBy) : (j.lost ? '💔 Perdida' : (j.despawned ? '🌀 Despawnou' : ('📍 ' + j.zone + ' (' + (j.progress || 0) + '/3)')))))).join(" • ")
      : "Nenhuma Joia rastreada ainda (use Investigar Pistas).";
    const corpseInfo = (eg?.corpses || []).filter((c) => !c.looted).map((c) => '💀 ' + c.name + ' (' + c.zone + ')').join(" • ") || "Nenhum cadáver ativo.";
    const baseActionsHtml = buildCentralBaseActionsHtml(run);

    const consultPanel = infoOpen ? (
      '<div class="radar-grid-v3">' +
        '<div class="radar-card-v3 bosses">' +
          '<div class="rc-title">📡 RADAR DE BOSSES</div>' +
          (radarLines.length ? radarLines.map((l) => '<div class="rc-line">' + l + '</div>').join("") : '<div class="rc-empty">Nenhum Boss vivo no radar.</div>') +
        '</div>' +
        '<div class="radar-card-v3 jewels">' +
          '<div class="rc-title">💎 4 JOIAS (' + (eg?.jewelsOwned?.length || 0) + '/4)</div>' +
          (visJewels.length ? visJewels.map((j) => '<div class="rc-line">' + j.icon + ' <b>' + j.name + '</b><br/><span class="rc-sub">' + (j.claimed ? '✔ Conquistada' : (j.claimedBy ? ('⚠️ Com ' + j.claimedBy) : (j.lost ? '💔 Perdida no colapso' : (j.despawned ? '🌀 Despawnou' : ('📍 ' + j.zone + ' (' + (j.progress || 0) + '/3)'))))) + '</span></div>').join("") : '<div class="rc-empty">Use Investigar Pistas para rastrear.</div>') +
        '</div>' +
        '<div class="radar-card-v3 corpses">' +
          '<div class="rc-title">💀 CADÁVERES NO MAPA</div>' +
          ((eg?.corpses || []).filter((c) => !c.looted).length
            ? (eg.corpses.filter((c) => !c.looted).map((c) => '<div class="rc-line">💀 <b>' + c.name + '</b><br/><span class="rc-sub">📍 ' + c.zone + '</span></div>').join(""))
            : '<div class="rc-empty">Nenhum cadáver loteável.</div>') +
        '</div>' +
      '</div>'
    ) : '';

    return '<div class="side-card" style="border-color:' + (isNight ? "var(--purple)" : "var(--amber)") + ';">' +
      '<h4>' + (isNight ? ('🌙 NOITE ' + run.day + '/' + run.totalDays + ' — AÇÃO NOTURNA') : ('☀️ MANHÃ — DIA ' + run.day + '/' + run.totalDays + ' • ' + run.currentZone)) +
        ' <span>HP ' + fighterHp.percent + '% • NX ' + fighterNexus.percent + '%</span></h4>' +
      '<div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">' +
        (isNight ? 'Escolha 1 ação noturna (avança para o próximo dia). Invasões só funcionam em esconderijos descobertos.' : 'Escolha 1 ação da Manhã (avança para a Noite). Todas as ações abaixo compartilham o mesmo turno.') +
      '</div>' +
      nightPostureHtml +
      '<div class="action-grid">' + mainBtns + '</div>' +
      jewelFreeActionsHtml +
      baseActionsHtml +
      (ctxBtns.length ? ('<div style="margin-top:10px;padding-top:8px;border-top:1px dashed rgba(56,189,248,0.28);"><div style="font-size:10.5px;color:var(--tech);font-weight:700;margin-bottom:6px;">📍 OPORTUNIDADES EM ' + String(run.currentZone || "").toUpperCase() + ' (CONSOMEM O PERÍODO):</div><div class="action-grid">' + ctxBtns.join("") + '</div></div>') : '') +
      instantBar +
      '<div style="margin-top:8px;display:flex;justify-content:flex-end;">' +
        '<button type="button" id="btn-toggle-war-radar" class="cb-collapse-btn">' + (infoOpen ? 'Recolher Radar, Joias & Cadáveres ▴' : '📡 Ver Radar de Bosses, Joias & Cadáveres ▾') + '</button>' +
      '</div>' +
      consultPanel +
    '</div>';
  }
  function buildWarHubTabsHtml(run) { return ""; }

  function escapeHtml(text) {
    return String(text ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function buildEventContextHtml(run) {
    const context = window.MVLife.Run.getEventContext(run);
    return `<aside class="mv-event-context" aria-label="Contexto da jornada">
      <div><strong>CONTEXTO DA JORNADA</strong><small>${escapeHtml(context.moment)}</small></div>
      <p>${escapeHtml(context.summary)}</p>
    </aside>`;
  }

  function finishRunCombatTurn(result) {
    const combat = RUN?.activeCombat;
    if (!combat || !result) return;
    combat.history.push(`--- Rodada ${combat.turn} ---`, ...(result.log || []));
    window.MVLife.Run.saveRun(RUN);
    renderRunStage();
  }

  function submitRunCombatTurn(choice) {
    if (!RUN?.activeCombat) return;
    const hadReaction = Boolean(RUN.activeCombat.pendingEnemyActiveReaction);
    const prepared = window.MVLife.Combat.preparePlayerTurn(RUN.activeCombat, choice);
    if (!prepared.ok) { alert(prepared.msg); return; }
    if (prepared.bonusOnly) {
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }
    if (prepared.requiresReaction) {
      if (hadReaction) {
        const panel = runStage?.querySelector(".cb-active-reaction-panel");
        if (panel) {
          panel.classList.remove("cb-react-nudge");
          void panel.offsetWidth;
          panel.classList.add("cb-react-nudge");
          panel.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        return;
      }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }
    finishRunCombatTurn(prepared.result);
  }

  function resolveRunCombatReaction(mode, activeSkill = null) {
    if (!RUN?.activeCombat?.pendingEnemyActiveReaction) return;
    const resolution = window.MVLife.Combat.resolveActiveSkillReaction(RUN.activeCombat, mode, activeSkill);
    if (!resolution.ok) { alert(resolution.msg); return; }
    finishRunCombatTurn(resolution.result);
  }

  function renderRunStage() {
    try { window.MVLife?.LivingWorld?.syncDiaryButton?.(RUN); } catch (_) {}
    if (RUN && RUN.phase === "adventure_day" && Number(RUN.day || 1) === 1 && !RUN._pendingAffairsAutoOpened && !RUN.pendingEvent && !RUN.activeCombat) {
      const _paList = window.MVLife?.PendingAffairs?.getPendingList?.(RUN) || [];
      if (_paList.length > 0) {
        RUN._pendingAffairsAutoOpened = true;
        setTimeout(() => window.MVLife?.PendingAffairs?.openModal?.(RUN, () => renderRunStage()), 120);
      }
    }
    if (!runStage) return;
    if (!RUN) {
      stopTimeline();
      clearFeaturedMessageTimer();
      clearQueuedEventTimer();
      featuredMessageKey = "";
      featuredMessageVisible = 0;
      featuredMessageText = "";
      featuredMessageStartedAt = 0;
      renderedDecisionEventKey = "";
      centralBaseTargetId = "";
      runStage.innerHTML = `<p style="color:var(--muted);margin-bottom:12px;">Nenhuma run em andamento. Use <strong>▶ Teste Real</strong> ou clique em <strong>🆕 Nova Run</strong> acima para começar do Ano 1!</p>`;
      return;
    }

    const previousNightPosture = RUN.nightPosture;
    window.MVLife.Run.ensureNightPosture(RUN);
    if (RUN.nightPosture !== previousNightPosture) window.MVLife.Run.saveRun(RUN);

    const s = RUN.stats || {};
    const rawPreviewF = RUN.fighter || window.MVLife.Stats.buildFighter({
      name: RUN.name, originId: RUN.originId, classId: RUN.classId,
      potential: RUN.potential, locationId: RUN.locationId,
      stats: RUN.stats, systemPoints: RUN.systemPoints
    }, rules);
    const previewF = window.MVLife.Stats.getCombatFighterDisplay(rawPreviewF, RUN.name || "Ser Experimental");
    const statusHp = RUN.fighter ? window.MVLife.Stats.getCombatHpDisplay(RUN.fighter) : null;
    const statusNexus = RUN.fighter ? window.MVLife.Stats.getCombatNexusDisplay(RUN.fighter) : null;

    const chron = Array.isArray(RUN.chronicle) && RUN.chronicle.length
      ? RUN.chronicle
      : RUN.log.slice().reverse().map((t) => ({ meta: "Registro", text: t, chips: [] }));
    const latest = chron[0] || { meta: "Ano 1", text: "Início da jornada." };

    const STAT_TIPS = {
      Arcanismo: "Energia arcana e circuitos. Alimenta Poder (PL), Mente e Energia Nexus Máxima.",
      Atletismo: "Vigor físico e fôlego. Alimenta Corpo (HP/Defesa) e Coordenação.",
      Experiência: "Conhecimento e leitura. Revela seu Potencial (>=30), alimenta Sentidos, Mente e Informação.",
      Vontade: "Firmeza mental contra pressão. Alimenta Comando, Corpo e Poder.",
      Amizade: "Vínculos e relações. Alimenta Charme, Comando e facilita alianças.",
      Saúde: "Integridade vital real. Se chegar a 0 na Aventura, você morre definitivamente.",
      Unidades: "Recursos e créditos usados em eventos, compras e preparo."
    };
    const barRow = (lbl, val, max, col) => `
      <div class="stat-bar-row" data-tip="${STAT_TIPS[lbl] || ""}">
        <span style="color:var(--muted);">${lbl}</span>
        <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${Math.min(100, Math.round((val / max) * 100))}%;background:${col};"></div></div>
        <strong style="text-align:right;color:#fff;">${val}</strong>
      </div>
    `;

    const potText = RUN.potentialRevealed ? `Potencial ${RUN.potential}` : "Potencial ??? (Estude p/ revelar)";
    const safeRunAv = safeImgUrl(RUN?.avatarUrl);
    const avHtml = RUN.avatarUrl
      ? `<img src="${safeRunAv}" class="avatar-preview" style="width:52px;height:52px;margin:0;" onerror="this.remove()" />`
      : "";

    // Caixas de Atributos em Rank com indicação de influência (Print 2)
    const a = previewF.attrs;
    const paramBoxes = `
      <div class="param-grid">
        <div class="param-box" data-tip="Influenciado por Atletismo + Vontade"><span class="p-lbl">Corpo</span><span class="p-rank">${attrToRank(a.corpo)}</span><span class="p-src">Atl/Von (${a.corpo})</span></div>
        <div class="param-box" data-tip="Influenciado por Saúde + Atletismo"><span class="p-lbl">Coord.</span><span class="p-rank">${attrToRank(a.coordenacao)}</span><span class="p-src">Saú/Atl (${a.coordenacao})</span></div>
        <div class="param-box" data-tip="Influenciado por Experiência + Saúde"><span class="p-lbl">Sentidos</span><span class="p-rank">${attrToRank(a.sentidos)}</span><span class="p-src">Exp/Saú (${a.sentidos})</span></div>
        <div class="param-box" data-tip="Influenciado por Experiência + Arcanismo"><span class="p-lbl">Mente</span><span class="p-rank">${attrToRank(a.mente)}</span><span class="p-src">Exp/Arc (${a.mente})</span></div>
        <div class="param-box" data-tip="Influenciado por Amizade + Experiência"><span class="p-lbl">Charme</span><span class="p-rank">${attrToRank(a.charme)}</span><span class="p-src">Ami/Exp (${a.charme})</span></div>
        <div class="param-box" data-tip="Influenciado por Vontade + Amizade"><span class="p-lbl">Comando</span><span class="p-rank">${attrToRank(a.comando)}</span><span class="p-src">Von/Ami (${a.comando})</span></div>
        <div class="param-box" style="grid-column:span 2;border-color:rgba(168,85,247,0.45);" data-tip="Influenciado por Arcanismo + Vontade"><span class="p-lbl">Poder (PL)</span><span class="p-rank" style="color:#c084fc;">${attrToRank(a.poder)}</span><span class="p-src">Arcanismo/Vontade (${a.poder})</span></div>
      </div>
    `;

    // Card de Habilidades (Print 3: Classe, Origem, Passivas, Técnicas e Ativas)
    const skillsCard = `
      <div class="side-card">
        <h4>◆ Habilidades <span>Classe • Passivas</span></h4>
${RUN.classId ? `<div class="skill-list-item">
          <div class="skill-list-head"><strong>${previewF.cls.name} (Fixa)</strong><span class="skill-rank-tag">CLASSE</span></div>
          <p>${previewF.cls.fixedSkill}</p>
        </div>` : `<div class="skill-list-item"><div class="skill-list-head"><strong>Classe de Aventura</strong><span class="skill-rank-tag">BLOQUEADA</span></div><p>Definida ao ser convocado pela CPJAUR no Lobby.</p></div>`}
        <div class="skill-list-item">
          <div class="skill-list-head"><strong>Origem: ${previewF.origin.name}</strong><span class="skill-rank-tag">ORIGEM</span></div>
          <p>${previewF.origin.passive}</p>
        </div>
        ${(RUN.techniques || []).map((t) => {
          const mLabel = t.mastery === 3 ? "Maestria" : (t.mastery === 2 ? "Perícia" : "Iniciação");
          const nextLabel = t.mastery === 1 ? "Perícia" : "Maestria";
          const reqVal = t.mastery === 1 ? (t.reqVal2 || 35) : (t.reqVal3 || 65);
          const curVal = RUN.stats?.[t.stat] || 0;
          const cycPass = Math.max(0, (RUN.cycle || 1) - (t.learnedCycle || 1));
          const prof = t.prof || 0, profMax = t.profMax || 4;
          return `
          <div class="skill-list-item tech-item">
            <div class="skill-list-head"><strong style="text-decoration:underline dotted rgba(245,158,11,0.6);">${t.name}</strong><span class="skill-rank-tag">${mLabel.toUpperCase()}</span></div>
            <p>Batalha: <b style="color:#fde68a;">${t.battleLabel || "Ação Bônus"}</b> • Prof: ${prof}/${profMax}</p>
            <div class="tech-popover">
              <strong style="color:#fde68a;">${t.mastery >= 3 ? "★ Nível Máximo (Maestria)" : "Próximo nível • " + nextLabel}</strong><br/>
              ${t.mastery < 3 ? `
                <span class="${curVal >= reqVal ? "req-ok" : "req-no"}">${curVal >= reqVal ? "✔" : "✕"} ${t.statLabel || t.stat} ${reqVal} ou mais • agora ${curVal}</span><br/>
                <span class="${cycPass >= 2 ? "req-ok" : "req-no"}">${cycPass >= 2 ? "✔" : "✕"} 2+ ciclos desde que aprendeu • agora ${cycPass}</span><br/>
                <span class="${prof >= profMax ? "req-ok" : "req-no"}">${prof >= profMax ? "✔" : "•"} Proficiência ${prof} / ${profMax} (sobe no ${t.stat === "arcanismo" ? "Treino Mágico" : (t.stat === "atletismo" || t.stat === "vontade" ? "Treino Físico" : "Estudar & Investigar")})</span><br/>
              ` : "<span class='req-ok'>✔ Técnica dominada no potencial máximo.</span><br/>"}
              <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(148,163,184,0.2);color:#94a3b8;">
                <b style="color:#fde68a;">Batalha:</b> ${t.battleLabel || "Ação Bônus"} — ${window.MVLife?.Arsenal?.buildSkillDetailsHtml ? window.MVLife.Arsenal.buildSkillDetailsHtml(t) : (t.desc || "")}
              </div>
            </div>
          </div>`;
        }).join("")}
        ${(RUN.acquiredPassives || []).map((p) => `
          <div class="skill-list-item">
            <div class="skill-list-head"><strong>${p.name || "Passiva"}</strong><span class="skill-rank-tag">RANK ${p.rank || "B"} • ${String(p.tag || "PASSIVA").toUpperCase()}</span></div>
            <p>${window.MVLife?.Arsenal?.buildSkillDetailsHtml ? window.MVLife.Arsenal.buildSkillDetailsHtml(p) : (p.desc || "")}</p>
          </div>
        `).join("")}
        <h4 style="margin-top:12px;">◆ Itens Equipados <span>${(RUN.acquiredItems || []).length}</span></h4>
        ${window.MVLife?.Arsenal?.buildItemsSectionHtml ? window.MVLife.Arsenal.buildItemsSectionHtml(RUN) : ""}
        <h4 style="margin-top:12px;">◆ Habilidades Ativas <span>Energia Nexus</span></h4>
        ${(RUN.acquiredActives || []).map((act) => `
          <div class="skill-list-item">
            <div class="skill-list-head"><strong>${act.name}</strong><span class="skill-rank-tag">RANK ${act.rank || "B"} • ${window.MVLife?.SystemEffects?.getSkillRealCost ? window.MVLife.SystemEffects.getSkillRealCost((window.RUN || window.MVLife?._ACTIVE_RUN)?.fighter, act) : (act.cost ?? act.nexusCost ?? 14)} NX</span></div>
            <p>${window.MVLife?.Arsenal?.buildSkillDetailsHtml ? window.MVLife.Arsenal.buildSkillDetailsHtml(act) : (act.desc || "")}</p>
          </div>
        `).join("")}
      </div>
    `;

    // Coluna Direita inferior: Foco Travado (Ciclos) ou 6 Rivais (Aventura)
    let sideBottom = "";
    const curFoc = RUN.currentFocus || "experiencia";
    if (RUN.phase === "cycles") {
      const fBtn = (id, label) => `<button type="button" class="focus-btn ${curFoc === id ? "locked-focus" : ""}" data-lock="${id}">${curFoc === id ? "🔒 " : ""}${label}</button>`;
      sideBottom = `
        <div class="side-card">
          <h4>◆ Foco Travado <span>Pause p/ trocar</span></h4>
          ${buildFocusGridHtml(RUN)}
      </div>
      `;
    } else if (RUN.rivals?.length) {
      sideBottom = `
        <div class="side-card">
          <h4>◆ 6 Seres na Arena <span>Clique p/ Dossiê</span></h4>
          ${RUN.rivals.map((r, i) => {
            const dots = "●".repeat(Math.min(5, Math.floor((r.infoKnown || 0) / 20))) + "○".repeat(Math.max(0, 5 - Math.floor((r.infoKnown || 0) / 20)));
            const label = (r.infoKnown || 0) >= 25 ? r.name : `Competidor #${i + 1}`;
            return `<button type="button" class="rival-row-btn" data-dos="${i}">
              <span>${r.alive ? "◈" : "💀"} ${label}<br/><small style="color:var(--muted);">${(r.hideoutFound || Math.max(r.info || 0, r.infoKnown || 0) >= 50) ? r.zone : "📍 Local Desconhecido"}</small></span>
              <span class="info-dots">${dots}</span>
            </button>`;
          }).join("")}
        </div>
      `;
    }

    // Coluna Esquerda: Timeline (Ciclos) ou Ações da Aventura / Combate
    let mainActionHtml = "";
    if (RUN.phase === "cycles") {
      mainActionHtml = `
        <div class="timeline-bar">
          <div>
            <strong style="color:#fde68a;font-size:13px;">⏳ Linha do Tempo — Ciclo ${RUN.cycle} (${RUN.age} anos)</strong><br/>
            <small style="color:var(--muted);">Foco ativo: <b style="color:var(--cyan);">${curFoc.toUpperCase()}</b> • ${tlPlaying ? "Rodando..." : "Pausado"}</small>
          </div>
          <small style="color:var(--gold);font-size:11px;">Controles na barra superior • <b>Espaço</b> pausa/continua</small>
          <div class="tl-progress-wrap"><div id="tl-progress-bar" class="tl-progress-fill"></div></div>
        </div>
      `;
    } else if (RUN.phase === "lobby_transition") {
      mainActionHtml = `
        <div class="side-card" style="border-color:var(--cyan);">
          <h4>🚨 CONVOCAÇÃO DA CPJAUR</h4>
          <p style="font-size:13.5px;margin-bottom:10px;">Sua preparação terminou (Idade: ${RUN.age} anos). Com base nas suas 7 estatísticas, o sistema do Lobby definiu sua classe automaticamente:</p>
          <div class="fighter-box" style="margin-bottom:10px;border-color:var(--amber);">
            <strong style="color:#fde68a;">🛡️ ${window.MVLife.Run.determineClassFromStats(RUN.stats, rules).name}</strong><br/>
            <small style="color:var(--muted);">${window.MVLife.Run.determineClassFromStats(RUN.stats, rules).fixedSkill}</small>
          </div>
          <button type="button" id="btn-enter-adv" class="btn btn-green" style="width:100%;">🌐 Entrar na Aventura (${RUN.totalDays} Dias até o Feast)</button>
        </div>
      `;
    } else if (RUN.phase === "adventure_day" && RUN.warPeriod === "dia0" && !RUN.warTutorialDone && window.MVLife?.WarV2) {
      mainActionHtml = window.MVLife.WarV2.buildDay0TutorialHtml(RUN);
    } else if (RUN.phase === "adventure_day" || RUN.phase === "adventure_night") {
      mainActionHtml = buildWarUnifiedMenuHtml(RUN);
    } else if (RUN.phase === "combat" && RUN.activeCombat) {
      const c = RUN.activeCombat;
      const roundNumber = (Number(c.turn) || 0) + 1;
      const p = window.MVLife.Stats.getCombatFighterDisplay(c.player || RUN.fighter, "Você");
      const e = window.MVLife.Stats.getCombatFighterDisplay(c.enemy, "Rival desconhecido");
      const pHp = window.MVLife.Stats.getCombatHpDisplay(p);
      const eHp = window.MVLife.Stats.getCombatHpDisplay(e);
      const pNexus = window.MVLife.Stats.getCombatNexusDisplay(p);
      const eNexus = window.MVLife.Stats.getCombatNexusDisplay(e);
      const pct = (v, m) => Math.max(0, Math.min(100, Math.round((v / m) * 100)));
      const knowledge = window.MVLife.Stats.getCombatKnowledgeDisplay(e, p.infoKnown);
      const info = knowledge.info;
      const showName = info >= 25;
      const showClassPot = info >= 50;
      const showFull = knowledge.unlocked;
      const _cbMin = Boolean(window._mvCombatMinimized);
      const _cbEnAv = (info >= 25 && (c.enemy?.avatarImg || c.enemy?.avatarUrl))
        ? '<img src="' + escapeHtml(c.enemy.avatarImg || c.enemy.avatarUrl) + '" class="cb-av-pic" onerror="this.remove()" />'
        : '';
      const _cbPlAv = safeRunAv ? '<img src="' + escapeHtml(safeRunAv) + '" class="cb-av-pic" onerror="this.remove()" />' : '';
      const _cc = c.lastClashCard;
      const _rp = c.lastRoundPopup;
      const _hasPendingReaction = Boolean(c.pendingEnemyActiveReaction);
      const _clashKey = _cc ? `${c.turn || 0}|${_cc.round || ""}|${_cc.clashType || ""}|${_cc.playerAction || ""}|${_cc.enemyAction || ""}` : "";
      const _clashAlreadyShown = Boolean(_clashKey && window._mvLastClashKey === _clashKey);
      if (_clashKey && !_hasPendingReaction) window._mvLastClashKey = _clashKey;
      const _clashWrapCls = _clashAlreadyShown ? "cb-clash-wrap cb-clash-static" : "cb-clash-wrap";
      const _roundBannerHtml = _hasPendingReaction
        ? ""
        : (_cc && !window._mvHideRoundPop && window.MVLife?.WarNarrative?.buildClashCardHtml)
        ? ('<div class="' + _clashWrapCls + '">' + window.MVLife.WarNarrative.buildClashCardHtml(_cc, false) + '</div>')
        : (_rp && !window._mvHideRoundPop) ? (
        '<div class="cb-round-pop">' +
          '<div class="cb-rp-head"><strong>' + _rp.headline + '</strong><button type="button" class="cb-collapse-btn" id="btn-close-rpop">✕</button></div>' +
          '<div class="cb-rp-chips">' +
            (_rp.eDmgTaken > 0 ? '<span class="rp-chip dmg">⚔️ Dano Causado: -' + _rp.eDmgTaken + ' HP</span>' : '') +
            (_rp.pDmgTaken > 0 ? '<span class="rp-chip dmg">🩸 Dano Recebido: -' + _rp.pDmgTaken + ' HP</span>' : '') +
            (_rp.pNxSpent > 0 ? '<span class="rp-chip nx">🔷 Nexus Gasto: -' + _rp.pNxSpent + ' NX</span>' : '') +
            (_rp.pHealed > 0 ? '<span class="rp-chip heal">💚 Cura: +' + _rp.pHealed + ' HP</span>' : '') +
          '</div>' +
          '<div class="cb-rp-lines">' + (_rp.lines || []).map((l) => '<div>• ' + l + '</div>').join('') + '</div>' +
        '</div>'
      ) : '';

      // Descobre qual é o ataque mais forte do jogador (Corpo vs Poder vs Sentidos)
      const atkScores = [
        { key: "fisico", val: p.attrs.corpo },
        { key: "magico", val: p.attrs.poder },
        { key: "disparos", val: p.attrs.sentidos }
      ].sort((x, y) => y.val - x.val);
      const bestAtk = atkScores[0].key;

      // Recomendação tática por Informação (>= 30%)
      const hint = !c.ended && c.player && c.enemy ? window.MVLife.Combat.getTacticalHint?.(c) : null;
      const enemyPosture = window.MVLife?.WarNarrative?.getCombatPostureDisplay
        ? window.MVLife.WarNarrative.getCombatPostureDisplay(c)
        : { key: "unknown", label: "Leitura pendente" };
      const _postureTip = info >= 30 && window.MVLife?.WarNarrative?.getPostureHint
        ? window.MVLife.WarNarrative.getPostureHint(c)
        : "";
      const isAssassin = p.cls?.id === "sombra";
      const recBadge = (actKey) => (hint && hint.recommended === actKey) ? `<span class="cb-tag rec">▲ Recomendado (${hint.accuracy}%)</span>` : "";
      const bestBadge = (mode) => bestAtk === mode ? `<span class="cb-tag best">★ MAIS FORTE</span>` : "";

      const enemySkillsHtml = knowledge.unlocked
        ? `<div class="cb-skill-catalog">
            <strong>Habilidades catalogadas</strong>
            ${knowledge.knownSkills.length
              ? `<div class="cb-skill-list">${knowledge.knownSkills.map((skill) => `<span class="cb-skill-chip"><small>${escapeHtml(skill.category)}</small>${escapeHtml(skill.name)}</span>`).join("")}</div>`
              : `<p class="cb-skill-unknown">Nenhuma técnica identificada no catálogo.</p>`}
            ${knowledge.hiddenCount > 0 ? `<small class="cb-skill-hidden">${knowledge.hiddenCount} habilidade(s) ainda não catalogada(s).</small>` : ""}
          </div>`
        : `<div class="cb-skill-catalog is-locked">
            <strong>Catálogo de habilidades</strong>
            <p class="cb-skill-unknown">Técnicas ainda ocultas; requer 75% de Info (atual: ${info}%).</p>
          </div>`;

      const pBadges = [
        info >= 70 ? `<span class="arrow-badge">🎯 Ponto Fraco Liberado</span>` : ""
      ].filter(Boolean).join("");
      const pEffects = window.MVLife.Stats.getCombatEffectsDisplay(p, {
        pendingEffects: c.pendingPlayerEffects,
        pendingArrow: c.pendingPlayerArrow,
        pendingSpMode: c.pendingSpMode,
        incomingEffects: e.buffs,
        incomingSource: e.name
      });
      const eEffects = window.MVLife.Stats.getCombatEffectsDisplay(e, {
        pendingEffects: c.pendingEnemyEffects,
        pendingArrow: c.pendingEnemyArrow,
        incomingEffects: p.buffs,
        incomingSource: p.name
      });
      const renderParam = (label, value, visible = true) => {
        const numeric = Number(value);
        const safeValue = Number.isFinite(numeric) ? numeric : 0;
        return `<div class="cb-pbox"><span>${label}</span><strong class="${visible ? "" : "unk"}">${visible ? `${attrToRank(safeValue)}<small>${safeValue}</small>` : "?"}</strong></div>`;
      };
      const renderVital = (label, current, maximum, percent, barClass, delta, deltaUnit = "") => {
        const deltaValue = Number(delta);
        const deltaHtml = Number.isFinite(deltaValue) && deltaValue !== 0
          ? `<span class="delta-pill ${deltaValue < 0 ? "loss" : "gain"}">${deltaValue > 0 ? "+" : ""}${deltaValue}${deltaUnit}</span>`
          : "";
        return `<div class="cb-vital-row">
          <div class="cb-vital-label"><span>${label}</span><strong>${percent}% <small>(${current}/${maximum})</small>${deltaHtml}</strong></div>
          <div class="bar-track" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
            <div class="bar-fill ${barClass}" style="width:${percent}%"></div>
          </div>
        </div>`;
      };
      const renderEffects = (effects) => `<section class="cb-effects" aria-label="Efeitos ativos">
        <strong>Efeitos ativos</strong>
        ${effects.length
          ? `<div class="cb-effect-list">${effects.map((effect) => `<span class="cb-effect-chip ${effect.tone}">
              <b>${escapeHtml(effect.name)}</b>${effect.duration ? `<small>${escapeHtml(effect.duration)}</small>` : ""}
              ${effect.detail ? `<em>${escapeHtml(effect.detail)}</em>` : ""}
            </span>`).join("")}</div>`
          : `<small class="cb-effects-empty">Nenhum efeito ativo.</small>`}
      </section>`;
      const initiativeRounds = Math.max(0, 2 - (Number(c.turn) || 0));
      const initiativeLabel = initiativeRounds > 0
        ? (c.initWinner === "player" ? "Você" : (c.initWinner === "enemy" ? "Rival" : "Em definição"))
        : "Bônus inicial encerrado";
      const clashType = c.lastClashCard?.clashType;
      const advantage = !clashType ? "Aguardando a primeira troca"
        : (["win", "comeback"].includes(clashType) ? "Vantagem do jogador"
          : (clashType === "lose" ? "Vantagem do rival" : "Troca equilibrada"));
      const advantageTone = ["win", "comeback"].includes(clashType)
        ? "positive"
        : (clashType === "lose" ? "negative" : "neutral");
      const postureLabel = info >= 30 ? enemyPosture.label : "Oculta até 30% de Info";
      const activeReaction = c.pendingEnemyActiveReaction;
      const activeReactionName = activeReaction
        ? window.MVLife.WarNarrative.prettyActionLabel(activeReaction.aiChoice, c)
        : "";
      const runActiveReactionHtml = activeReaction ? `
        <div class="cb-section cb-active-reaction-panel">
          <strong>⚡ ${escapeHtml(showName ? e.name : "O rival")} prepara ${escapeHtml(activeReactionName)}.</strong>
          <p>Escolha uma resposta antes da troca. Uma ativa escolhida aqui substitui a ação principal já selecionada.</p>
          <div class="action-grid">
            <button type="button" class="btn btn-rose" data-run-react="frente">Manter a ação e responder de frente</button>
            <button type="button" class="btn btn-cyan" data-run-react="recuar">Recuar e reduzir o dano</button>
            ${(p.actives || []).map((skill) => `<button type="button" class="btn btn-purple" data-run-react-active="${escapeHtml(String(skill.id ?? ""))}">Responder com ${escapeHtml(window.MVLife.WarNarrative.prettyActionLabel({ activeSkill: skill }, c))}</button>`).join("")}
            <button type="button" class="btn" data-run-react-cancel>Voltar às ações</button>
          </div>
        </div>` : "";
      const initiativeDetail = c.initWinner && initiativeRounds
        ? `${initiativeRounds} ${initiativeRounds === 1 ? "rodada restante" : "rodadas restantes"}`
        : (initiativeRounds ? "Calculada na primeira resolução" : "Sem bônus inicial ativo");
      const pIdentity = [p.origin.name, p.cls.name, p.archetype && p.archetype !== p.cls.name ? p.archetype : "", `Potencial ${p.potential.code}`]
        .filter(Boolean).join(" • ");
      const eClassIdentity = [e.cls.name, e.archetype && e.archetype !== e.cls.name ? e.archetype : ""].filter(Boolean).join(" / ");

      mainActionHtml = _cbMin
      ? '<div class="cb-min-bar"><span>⚔️ <b>COMBATE ATIVO (Rodada ' + roundNumber + ')</b> — ' + escapeHtml(p.name) + ' vs ' + escapeHtml(showName ? e.name : 'Competidor') + '</span><button type="button" id="btn-cb-toggle-min" class="btn btn-rose">⚔️ Expandir Combate (Tela Cheia)</button></div>'
      : `
        <div class="cb-fullscreen-overlay">
        <div class="cb-fullscreen-inner">
        <div class="cb-fs-topbar">
          <span class="beta-badge">⚔️ ARENA DE COMBATE • RODADA ${roundNumber}</span>
          <div style="display:flex;gap:8px;align-items:center;">
            ${RUN.classId === "berserker" && !p._madnessActive ? '<button type="button" id="btn-cb-madness" class="btn btn-rose" style="padding:5px 10px;font-size:11.5px;">🔥 Ativar Selo de Loucura (+2 ▲▲ / 2× NX)</button>' : ''}
            <button type="button" id="btn-cb-toggle-min" class="btn" style="padding:5px 10px;font-size:11.5px;">🗕 Minimizar (Ver Ficha)</button>
          </div>
        </div>
        ${_postureTip ? '<div class="cb-posture-bar">👁️ <b>Leitura de Postura:</b> ' + _postureTip + '</div>' : ''}${_roundBannerHtml}
        <div class="side-card" style="border-color:var(--rose);margin:0;">
          <h4 class="cb-inner-dup-head">⚔️ CONFRONTO ATIVO — RODADA ${roundNumber} <span>Selos: ${p.systemPoints}</span></h4>

          <div class="cb-split">
            <div>
              <div class="cb-log-heading">◆ Histórico do Combate <span>Exposição: ${Number(c.exposure) || 0}%</span></div>
              <div class="cb-log-feed" id="run-combat-log">${formatCombatFeedHtml(c.history)}</div>
            </div>
            <div>
          <div class="cb-tactical-summary" aria-label="Estado tático do confronto">
            <div class="cb-tactical-item"><small>Iniciativa</small><strong>${escapeHtml(initiativeLabel)}</strong><span>${escapeHtml(initiativeDetail)}</span></div>
            <div class="cb-tactical-item ${advantageTone}"><small>Última troca</small><strong>${escapeHtml(advantage)}</strong><span>${escapeHtml(c.lastClashCard?.readingText || "O resultado aparecerá após a primeira troca.")}</span></div>
            <div class="cb-tactical-item"><small>Postura rival</small><strong>${escapeHtml(postureLabel)}</strong><span>${info >= 30 ? escapeHtml(enemyPosture.key === "unknown" ? "Aguardando leitura do próximo movimento." : "Leitura baseada no movimento disponível.") : "Acumule informação para revelar o movimento."}</span></div>
          </div>
          <div class="cb-top-grid">
            <!-- CARD JOGADOR -->
            <div class="cb-card player">
              <div class="cb-head">
                <div class="cb-identity">
                  ${_cbPlAv}
                  <div class="cb-identity-copy">
                    <div class="cb-name">${escapeHtml(p.name)}</div>
                    <div class="cb-sub">${escapeHtml(pIdentity)}</div>
                  </div>
                </div>
                <span class="cb-tag">VOCÊ</span>
              </div>
              <div class="cb-params">
                ${renderParam("Corpo", p.attrs.corpo)}
                ${renderParam("Coordenação", p.attrs.coordenacao)}
                ${renderParam("Sentidos", p.attrs.sentidos)}
                ${renderParam("Mente", p.attrs.mente)}
                ${renderParam("Poder", p.attrs.poder)}
              </div>
              ${renderVital("HP", pHp.hp, pHp.hpMax, pHp.percent, "bar-hp", c.lastDeltas?.pHp, "%")}
              ${renderVital("Energia Nexus", pNexus.nexus, pNexus.nexusMax, pNexus.percent, "bar-nx", c.lastDeltas?.pNx, " NX")}
              ${pBadges ? `<div class="cb-badges">${pBadges}</div>` : ""}
              ${renderEffects(pEffects)}
            </div>

            <!-- CARD ADVERSÁRIO (REVELADO POR INFO) -->
            <div class="cb-card enemy">
              <div class="cb-head">
                <div class="cb-identity">
                  ${_cbEnAv}
                  <div class="cb-identity-copy">
                    <div class="cb-name">${escapeHtml(showName ? e.name : "Ser Desconhecido")}</div>
                    <div class="cb-sub">${escapeHtml(showName ? e.origin.name : "Origem ???")} • ${escapeHtml(showClassPot ? eClassIdentity : "Classe/arquétipo ???")} • ${showClassPot ? "Pot " + escapeHtml(e.potential.code) : "Pot ???"}</div>
                  </div>
                </div>
                <span class="cb-tag sp">RIVAL</span>
              </div>
              <div class="cb-params">
                ${renderParam("Corpo", e.attrs.corpo, showFull)}
                ${renderParam("Coordenação", e.attrs.coordenacao, showFull)}
                ${renderParam("Sentidos", e.attrs.sentidos, showFull)}
                ${renderParam("Mente", e.attrs.mente, showFull)}
                ${renderParam("Poder", e.attrs.poder, showFull)}
              </div>
              ${renderVital("HP", eHp.hp, eHp.hpMax, eHp.percent, "bar-hp", c.lastDeltas?.eHp, "%")}
              ${renderVital("Energia Nexus", eNexus.nexus, eNexus.nexusMax, eNexus.percent, "bar-nx", c.lastDeltas?.eNx, " NX")}
              <div class="cb-affinity">Afinidade <strong>${e.affinity > 0 ? "+" : ""}${e.affinity}</strong></div>
              <div class="cb-info-panel">
                <div class="cb-info-heading"><strong>Info sobre o rival</strong><span>${knowledge.info}%</span></div>
                <div class="bar-track" role="progressbar" aria-label="Info sobre o rival" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${knowledge.info}">
                  <div class="bar-fill bar-info" style="width:${knowledge.info}%"></div>
                </div>
                ${enemySkillsHtml}
              </div>
              ${renderEffects(eEffects)}
            </div>
          </div>

          ${c.ended
            ? `<button type="button" id="btn-run-end-combat" class="btn ${c.winner === "enemy" ? "btn-rose" : "btn-green"}" style="width:100%;margin-bottom:10px;">${c.winner === "enemy" ? "💀 Ver Resultado Final (Você Caiu em Combate)" : "✔ Encerrar Combate e Voltar à Aventura"}</button>`
            : `
              <!-- 1. AÇÕES BÔNUS (CUSTAM MANA DIÁRIA — NÃO PASSAM O TURNO) -->
              <div class="cb-section">
                <div class="cb-sec-title">
                  <span>🪄 Ações Bônus • Mana Diária: <b style="color:#c084fc;">${c.masterMana ?? p.nexusMax}/${c.masterManaMax ?? p.nexusMax}</b></span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span>${c.usedFreeThisTurn ? "✔ Usada nesta rodada" : "Instantânea"}</span>
                    <button type="button" class="cb-collapse-btn" data-toggle-sec="free">${combatCollapsed.free ? "Expandir ▾" : "Recolher ▴"}</button>
                  </div>
                </div>
                <div class="mana-daily-bar"><div class="mana-daily-fill" style="width:${pct(c.masterMana ?? p.nexusMax, c.masterManaMax ?? p.nexusMax)}%"></div></div>
                <div class="cb-sec-body ${combatCollapsed.free ? "collapsed" : ""}">
                <div class="cb-action-cards">
                  ${window.MVLife?.CombatCore?.renderBonusActionsHtml ? window.MVLife.CombatCore.renderBonusActionsHtml(c, RUN, p) : ""}
                  ${[...(window.MVLife.Run.MEMORY_TECH_DEFS || []), ...(expansionData.animeTechniques || []), ...((RUN.techniques || []).filter((t) => !(window.MVLife.Run.MEMORY_TECH_DEFS || []).some((d) => d.id === t.id) && !(expansionData.animeTechniques || []).some((d) => d.id === t.id)))].filter((def, idx, arr) => arr.findIndex((x) => x.id === def.id) === idx).filter((def) => (RUN.techniques || []).some((t) => t.id === def.id)).map((def) => {
                    const owned = (RUN.techniques || []).find((t) => t.id === def.id);
                    const mLvl = owned?.mastery || 0;
                    const mTxt = mLvl === 3 ? "Maestria" : (mLvl === 2 ? "Perícia" : (mLvl === 1 ? "Iniciação" : "Não aprendida"));
                    const mCost = window.MVLife.Combat.getMasterActionCost ? window.MVLife.Combat.getMasterActionCost(def.freeAction, mLvl || 1) : 25;
                    const curMana = c.masterMana ?? p.nexusMax ?? 100;
                    const dis = !owned || c.usedFreeThisTurn || curMana < mCost || (def.freeAction === "heal_emerg" && c.usedEmergencyHeal);
                    return `<button type="button" class="cb-act-btn" data-free="${def.freeAction}" data-mlvl="${mLvl}" ${dis ? "disabled" : ""}>
                      <div class="cb-act-top"><strong>${def.battleLabel}</strong><span class="cb-tag cost">${mCost} Mana • ${mTxt}</span></div>
                      <span class="cb-act-desc">${owned ? def.desc : "Aprenda " + def.name + " treinando Técnicas de Memória nos ciclos."}</span>
                    </button>`;
                  }).join("")}
                  ${(() => {
                    const EG = window.MVLife?.Endgame;
                    if (!EG?.hasJewel) return "";
                    let html = "";
                    if (EG.hasJewel(RUN, "jewel_matter") || EG.hasJewel(p, "jewel_matter")) {
                      const disM = Boolean(c.usedMatterForgeTurn === c.turn);
                      html += `<button type="button" class="cb-act-btn" data-jewel-combat="jewel_matter_forge" style="border-color:#f59e0b;" ${disM ? "disabled" : ""}>
                        <div class="cb-act-top"><strong>🪨 Forjar Poder (Joia da Matéria)</strong><span class="cb-tag cost">${disM ? "Usada nesta rodada" : "Ação Livre • 0 Mana"}</span></div>
                        <span class="cb-act-desc">Forja poder puro em combate (+PG / +▲ nesta rodada) sem gastar seu turno.</span>
                      </button>`;
                    }
                    if (EG.hasJewel(RUN, "jewel_reality") || EG.hasJewel(p, "jewel_reality")) {
                      const disR = Boolean(c.usedRealityShiftTurn === c.turn);
                      html += `<button type="button" class="cb-act-btn" data-jewel-combat="jewel_reality_shift" style="border-color:#c084fc;" ${disR ? "disabled" : ""}>
                        <div class="cb-act-top"><strong>🌟 Mudança de Realidade (Joia do Desejo)</strong><span class="cb-tag cost">${disR ? "Usada nesta rodada" : "Ação Livre • 0 Mana"}</span></div>
                        <span class="cb-act-desc">Dobra a realidade ao redor do alvo, aplicando debuff ▼ no inimigo nesta rodada.</span>
                      </button>`;
                    }
                    return html;
                  })()}
                </div>
                </div>
              </div>

              <!-- 2. AÇÕES PRINCIPAIS (PASSAM O TURNO) -->
              <div class="cb-section">
                <div class="cb-sec-title">
                  <span>⚔️ Ação da Rodada (Ataque &gt; Contra &gt; Defesa)</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span>${hint ? (hint.enemyUsingActive
                      ? `Intenção: ${escapeHtml(window.MVLife.WarNarrative.prettyActionLabel(c._lockedAiIntent, c))} • escolha sua resposta`
                      : "Indício " + hint.accuracy + "%") : "30%+ Info p/ leitura"}</span>
                    <button type="button" class="cb-collapse-btn" data-toggle-sec="main">${combatCollapsed.main ? "Expandir ▾" : "Recolher ▴"}</button>
                  </div>
                </div>
                <div class="cb-sec-body ${combatCollapsed.main ? "collapsed" : ""}">
                ${runActiveReactionHtml || `<div class="cb-action-cards">
                  <button type="button" class="cb-act-btn ${bestAtk === "fisico" ? "best" : ""} ${hint?.recommended === "ataque" ? "rec" : ""}" data-rc="fisico">
                    <div class="cb-act-top"><strong>🥊 Ataque Físico</strong>${bestBadge("fisico") || recBadge("ataque")}</div>
                    <span class="cb-act-desc">Usa <b>Corpo (${p.attrs.corpo})</b> • 3 NX • Vence Contra-Ataque, perde p/ Defesa.</span>
                  </button>
                  <button type="button" class="cb-act-btn ${bestAtk === "magico" ? "best" : ""} ${hint?.recommended === "ataque" ? "rec" : ""}" data-rc="magico">
                    <div class="cb-act-top"><strong>🔮 Ataque Mágico</strong>${bestBadge("magico") || recBadge("ataque")}</div>
                    <span class="cb-act-desc">Usa <b>Poder (${p.attrs.poder})</b> • 3 NX • Vence Contra-Ataque, perde p/ Defesa.</span>
                  </button>
                  <button type="button" class="cb-act-btn ${bestAtk === "disparos" ? "best" : ""} ${hint?.recommended === "ataque" ? "rec" : ""}" data-rc="disparos">
                    <div class="cb-act-top"><strong>🎯 Disparos</strong>${bestBadge("disparos") || recBadge("ataque")}</div>
                    <span class="cb-act-desc">Usa <b>Sentidos (${p.attrs.sentidos})</b> • 3 NX • Vence Contra-Ataque, perde p/ Defesa.</span>
                  </button>
                  <button type="button" class="cb-act-btn ${hint?.recommended === "defesa" ? "rec" : ""}" data-rc="defesa">
                    <div class="cb-act-top"><strong>🛡️ Defesa</strong>${recBadge("defesa") || '<span class="cb-tag">3 NX</span>'}</div>
                    <span class="cb-act-desc">Fecha guarda (+Redução Real) • Vence Ataque, perde p/ Contra-Ataque.</span>
                  </button>
                  <button type="button" class="cb-act-btn ${hint?.recommended === "contra" ? "rec" : ""}" data-rc="contra">
                    <div class="cb-act-top"><strong>↩️ Contra-Ataque</strong>${recBadge("contra") || '<span class="cb-tag">3 NX</span>'}</div>
                    <span class="cb-act-desc">Usa <b>Coordenação (${p.attrs.coordenacao})</b> • Vence Defesa, perde p/ Ataque.</span>
                  </button>
                  <button type="button" class="cb-act-btn" data-rc="vital" ${p.systemPoints <= 0 ? "disabled" : ""}>
                    <div class="cb-act-top"><strong>🗡️ Ponto Vital</strong><span class="cb-tag sp">1 Selo • ${isAssassin ? "50%" : "35%"}</span></div>
                    <span class="cb-act-desc">Golpe de assassinato direto na <b>Saúde</b> do alvo (alta chance de Hit-Kill).</span>
                  </button>
                  ${(p.actives || []).map((sk) => {
                    const _j = window.MVLife?.WarNarrative?.resolveActiveJuice ? window.MVLife.WarNarrative.resolveActiveJuice(sk) : { family: "strike" };
                    return `
                    <button type="button" class="cb-act-btn cb-active-btn juice-${_j.family}" data-rc-skill="${escapeHtml(String(sk.id ?? ""))}">
                      <div class="cb-act-top"><strong>${escapeHtml(window.MVLife.WarNarrative.prettyActionLabel({ activeSkill: sk }, c))} (${escapeHtml(String(sk.rank || "B"))})</strong><span class="cb-tag cost">${escapeHtml(String(window.MVLife?.CombatCore?.getSkillNxCost ? window.MVLife.CombatCore.getSkillNxCost(sk, RUN) : (sk.nexusCost ?? sk.cost ?? 8)))} NX</span></div>
                      <span class="cb-act-desc">${escapeHtml(typeof sk.desc === "string" ? sk.desc : "")}</span>
                    </button>
                  `;
                  }).join("")}
                </div>`}
                </div>
              </div>

              <!-- 3. SELOS DE COMANDO & PARAR DE LUTAR -->
              <div class="cb-top-grid">
                <div class="cb-section" style="margin:0;">
                  <div class="cb-sec-title">
                    <span>⚡ Selos de Comando (${p.systemPoints})</span>
                    <button type="button" class="cb-collapse-btn" data-toggle-sec="sp">${combatCollapsed.sp ? "Expandir ▾" : "Recolher ▴"}</button>
                  </div>
                  <div class="cb-sec-body ${combatCollapsed.sp ? "collapsed" : ""}">
                  <div class="action-grid" style="margin:0;">
                    <button type="button" class="btn btn-rose" data-sp-now="vencer" ${p.systemPoints <= 0 ? "disabled" : ""} title="+3 em todos os atributos e ▲ no próximo ataque">⚡ Vencer (1 Selo)</button>
                    <button type="button" class="btn btn-green" data-sp-now="cura_hp" ${p.systemPoints <= 0 ? "disabled" : ""} title="Recupera +40% HP na hora">💚 +40% HP (1 Selo)</button>
                    <button type="button" class="btn btn-cyan" data-sp-now="cura_nx" ${p.systemPoints <= 0 ? "disabled" : ""} title="Recupera +40% Nexus na hora">🔷 +40% NX (1 Selo)</button>
                    <button type="button" class="btn" data-sp-now="recuar" ${p.systemPoints <= 0 ? "disabled" : ""} title="Fuga garantida imediata">💨 Voltar (1 Selo)</button>
                  </div>
                  </div>
                </div>
                <div class="cb-section" style="margin:0;">
                  <div class="cb-sec-title">
                    <span>🚪 Parar de Lutar (Sem Selo de Comando)</span>
                    <button type="button" class="cb-collapse-btn" data-toggle-sec="stop">${combatCollapsed.stop ? "Expandir ▾" : "Recolher ▴"}</button>
                  </div>
                  <div class="cb-sec-body ${combatCollapsed.stop ? "collapsed" : ""}">
                  <div class="action-grid" style="margin:0;">
                    <button type="button" class="btn btn-cyan" data-rc="conversar" title="Usa Charme para pausar a luta e ganhar Afinidade">💬 Conversar (Charme ${p.attrs.charme})</button>
                    <button type="button" class="btn" data-rc="fuga" title="Testa Coordenação + Sentidos para escapar sem gastar Selo">💨 Fugir (Sem Selo de Comando)</button>
                    ${!c.enemy?.isSystemDestroyer ? '<button type="button" id="btn-cb-surrender" class="btn btn-rose" title="Rende-se para sobreviver à guerra">🏳️ Render-se</button>' : ''}
                  </div>
                  </div>
                </div>
              </div>
            `
          }
            </div>
          </div>
        </div></div></div>
      `;
      if ((!c.player || !c.enemy) && !c.ended) {
        mainActionHtml = `
          <div class="side-card" style="border-color:var(--rose);">
            <h4>⚠️ Combate indisponível <span>Dados incompletos</span></h4>
            <p style="font-size:12px;color:var(--muted);">Não foi possível carregar todos os dados dos combatentes. Nenhuma ação de combate foi habilitada.</p>
            <button type="button" id="btn-cb-toggle-min" class="btn" style="margin-top:8px;">Minimizar Combate</button>
          </div>`;
      }
    } else if (RUN.phase === "feast") {
      const hostiles = RUN.rivals.filter((r) => r.alive && !r.surrendered && (r.affinity || 0) < 4);
      const allies = RUN.rivals.filter((r) => r.alive && (r.affinity || 0) >= 4);
      mainActionHtml = `
        <div class="side-card" style="border-color:var(--amber);">
          <h4>🔥 O FEAST — ARENA FINAL <span>${hostiles.length} hostil(is) • ${allies.length} aliado(s)</span></h4>
          ${hostiles.length ? `
            <p style="font-size:13px;color:#fde68a;margin-bottom:10px;">Ainda restam <b>${hostiles.length} rival(is) hostil(is)</b> disputando os Selos de Comando! Derrote-os na arena do Feast para liberar o Desejo${allies.length ? " (seu aliado " + allies[0].name + " te dará +▲ na luta!)" : ""}.</p>
            <div class="action-grid">
              ${hostiles.map((h, i) => {
                const rivalDisplay = window.MVLife.Stats.getCombatFighterDisplay(h, "Rival");
                return `<button type="button" class="btn btn-rose" data-feast-fight="${i}">⚔️ Enfrentar ${rivalDisplay.name} (Pot ${rivalDisplay.potential.code})</button>`;
              }).join("")}
              <button type="button" class="btn" data-feast="retire">🚪 Desistir do Desejo e Sobreviver</button>
            </div>
          ` : `
            <p style="font-size:13px;color:#86efac;margin-bottom:8px;">Todos os rivais hostis foram eliminados! Escolha <b>seu Desejo</b> abaixo (ele definirá seu Epílogo pós-Lobby na Dimensão X):</p>
            <div class="wish-grid">
              ${(window.MVLife?.Meta?.WISHES || []).map((w, idx) => `
                <button type="button" class="wish-card ${(RUN.selectedWishId || "poder_absoluto") === w.id ? "selected" : ""}" data-wish-pick="${w.id}">
                  <strong style="color:#fde68a;">${w.icon} ${w.name}</strong><br/>
                  <small style="color:var(--muted);">${w.desc}</small>
                </button>
              `).join("")}
            </div>
            <div class="action-grid">
              <button type="button" class="btn btn-cyan" data-feast="claim">👑 Realizar Desejo Sozinho</button>
              ${allies.length ? `<button type="button" class="btn btn-green" data-feast="split">🤝 Dividir o Desejo com ${allies[0].name}</button>` : ""}
              <button type="button" class="btn" data-feast="retire">🚪 Abrir Mão e Voltar Vivo</button>
            </div>
          `}
        </div>
      `;
    } else if (RUN.phase === "pve_combat" && window.MVLife?.PvE) {
      mainActionHtml = window.MVLife.PvE.buildPveCombatHtml(RUN);
    } else if (RUN.phase === "wish_climax" && window.MVLife?.Intel) {
      mainActionHtml = window.MVLife.Intel.buildDramaticWishSceneHtml(RUN);
    } else if ((RUN.phase === "epilogue" || RUN.phase === "epilogue_playable") && window.MVLife?.Epilogue) {
      mainActionHtml = window.MVLife.Epilogue.buildInlineEpilogueHtml(RUN);
    } else if (false && window.MVLife?.Quests) {
      const epD = window.MVLife.Quests.buildEpilogueStepData(RUN);
      mainActionHtml = `
        <div class="side-card" style="border-color:var(--gold);background:linear-gradient(155deg, rgba(16,24,48,0.96), rgba(5,9,20,0.98));">
          <span class="beta-badge">${epD.badge}</span>
          <h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:10px 0 8px;">${epD.title}</h3>
          <p style="font-size:13.5px;color:#e2e8f0;line-height:1.6;margin-bottom:14px;">${epD.text}</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${epD.choices.map((c) => `
              <button type="button" class="choice-btn" data-ep-choice="${c.id}">
                <span class="choice-num">✦</span>
                <div style="flex:1;"><div>${c.label}</div><small style="color:var(--gold);">${c.tag}</small></div>
              </button>
            `).join("")}
          </div>
        </div>`;
    } else if (RUN.phase === "ended") {
      const ep = RUN.epilogue || {};
      const timelineHtml = (ep.timeline || []).map((st) =>
        '<div class="ep-step"><small style="color:var(--cyan);font-weight:700;">' + st.age + ' anos • ' + st.chapter + '</small><p style="font-size:13.5px;color:#f8fafc;margin-top:3px;line-height:1.55;">' + st.text + '</p></div>'
      ).join("");
      const achHtml = (ep.newlyUnlocked || []).length
        ? '<div style="margin-bottom:12px;padding:10px;border-radius:9px;background:rgba(34,197,94,0.12);border:1px solid #22c55e;"><strong style="color:#86efac;">🏆 Conquistas Desbloqueadas nesta Run:</strong> ' + ep.newlyUnlocked.map((a) => a.icon + ' ' + a.name).join(' • ') + '</div>'
        : '';
      const rivalsHtml = (ep.rivalsFate || []).length
        ? '<div style="background:#040814;border:1px solid var(--border);border-radius:9px;padding:10px;margin-bottom:12px;"><div style="font-size:11px;color:var(--amber);text-transform:uppercase;margin-bottom:6px;">◆ Destino dos 6 Participantes da Guerra</div>' +
          ep.rivalsFate.map((rf) => '<div style="font-size:12px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.1);"><b>' + rf.name + '</b> <small style="color:var(--muted);">(' + rf.arch + ')</small> — ' + rf.status + '</div>').join("") + '</div>'
        : '';
      mainActionHtml =
        '<div class="side-card" style="border-color:var(--amber);background:linear-gradient(180deg, rgba(245,158,11,0.12), #060c1b);">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">' +
            '<span class="beta-badge">EPÍLOGO COMPLETO • DESEJO: ' + (ep.wishName || "NENHUM") + '</span>' +
            '<small style="color:var(--cyan);">' + (ep.bondSummary || "Jornada Solitária") + '</small>' +
          '</div>' +
          '<h3 style="font-family:Orbitron,sans-serif;color:#fde68a;margin-bottom:6px;">' + (ep.title || "FIM DA RUN") + '</h3>' +
          (ep.statsLine ? '<p style="font-size:12px;color:var(--cyan);margin-bottom:10px;"><b>' + ep.statsLine + '</b></p>' : '') +
          achHtml +
          '<div class="ep-timeline">' + (timelineHtml || '<p>' + (ep.text || '') + '</p>') + '</div>' +
          (RUN.epilogueV3?.finalEnding ? '<div style="margin:10px 0;padding:12px;border:1px solid rgba(245,158,11,.45);border-radius:9px;background:#0d111f;"><small style="color:#fde68a;">FINAL CANÔNICO ESCOLHIDO</small><h3 style="font-family:Orbitron,sans-serif;color:#fde68a;margin:5px 0;">' + RUN.epilogueV3.finalEnding.title + '</h3><p style="line-height:1.55;color:#e2e8f0;">' + RUN.epilogueV3.finalEnding.desc + '</p></div>' : '') +
          (RUN.epilogueV3?.family ? '<div style="margin:10px 0;padding:10px;border:1px solid rgba(56,189,248,.25);border-radius:9px;background:#040814;"><b style="color:#7dd3fc;">Família &amp; Vínculos:</b> Cônjuge: ' + (RUN.epilogueV3.family.married ? RUN.epilogueV3.family.partner : 'Solteiro(a)') + ' • Filhos/Herdeiros: ' + (RUN.epilogueV3.family.children?.length ? RUN.epilogueV3.family.children.map((c) => c.name + ' (' + c.trait + ')').join(', ') : 'Nenhum') + '</div>' : '') +
          (window.MVLife?.Quests?.buildQuestEpiloguesHtml ? window.MVLife.Quests.buildQuestEpiloguesHtml(RUN) : '') +
          rivalsHtml +
          (window.MVLife?.Endgame?.buildJewelsAndCasualtiesEpilogueHtml ? window.MVLife.Endgame.buildJewelsAndCasualtiesEpilogueHtml(RUN) : '') +
          '<div class="action-grid">' +
            '<button type="button" id="btn-gen-legend-card" class="btn btn-cyan">📸 Gerar Card da Lenda (PNG Discord)</button>' +
            ((RUN.wonWar || RUN.defeatedSystemDestroyer || (RUN.endgame?.jewelsOwned?.length >= 4)) && !RUN.playerSurrenderedWar ? '<button type="button" id="btn-reg-destroyer" class="btn btn-rose">💀 Salvar como Destruidor de Sistemas</button>' : '') +
            '<button type="button" id="btn-save-memory" class="btn btn-green">💾 Salvar Run nas Memórias</button>' +
            '<button type="button" id="btn-go-legacy" class="btn btn-purple">🏆 Ver Conquistas &amp; Vínculos</button>' +
            '<button type="button" id="btn-run-restart" class="btn btn-cyan">🔄 Iniciar Nova Run</button>' +
          '</div>' +
        '</div>';
    }

    runStage.innerHTML = `
      ${buildTopHudHtml(RUN)}
      <div class="run-layout">
        <div>
          <div class="run-featured">
            <small>${latest.meta}</small>
            <p id="run-featured-text" class="run-chat-text" aria-live="polite" aria-atomic="true"></p>
          </div>
          ${buildAdvMapHtml(RUN)}
          ${mainActionHtml}
          <div class="chronicle-box">
            <div class="chronicle-title">◆ Registro da Vida • Mais recentes primeiro</div>
            ${chron.slice(0, 28).map((c) => `
              <div class="chron-entry">
                <div class="chron-meta">${c.meta}</div>
                <div class="chron-text">
                  ${c.prompt ? `<div style="color:#94a3b8;font-size:12px;margin-bottom:3px;">${c.prompt}</div>` : ""}
                  ${c.choiceLabel ? `<div style="color:#fde68a;font-size:12px;font-weight:700;margin-bottom:3px;">◆ ${c.choiceLabel}</div>` : ""}
                  <div>${c.text}</div>
                  ${c.chips?.length ? `<div class="chron-chips">${c.chips.map((ch) => `<span class="delta-chip ${ch.includes("-") ? "neg" : ""}">${ch}</span>`).join("")}</div>` : ""}
                </div>
              </div>
            `).join("")}
          </div>
        </div>

        <div>
          <div class="side-card">
            <h4>◆ Status <span>${RUN.age} anos • Selos: ${RUN.fighter?.systemPoints ?? RUN.systemPoints}</span></h4>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
              ${avHtml}
              <div>
                <strong style="color:#fff;font-size:14.5px;">${RUN.name}</strong><br/>
                <small style="color:var(--cyan);">${String(RUN.originId || previewF.origin.id || "humano").toUpperCase()} • ${RUN.classId ? String(previewF.cls.name || "CLASSE").toUpperCase() : "SEM CLASSE (LOBBY)"} • ${potText}</small>
              </div>
            </div>
            ${paramBoxes}
            ${RUN.fighter ? `
              <div style="margin:8px 0;padding:8px;border-radius:8px;background:#040814;border:1px solid rgba(0,212,255,0.2);">
                <small>HP Combate: <b>${statusHp.percent}%</b> (${statusHp.hp}/${statusHp.hpMax})</small>
                <div class="bar-track" style="height:9px;"><div class="bar-fill bar-hp" style="width:${statusHp.percent}%"></div></div>
                <small>Energia Nexus: <b>${statusNexus.percent}%</b> (${statusNexus.nexus}/${statusNexus.nexusMax})</small>
                <div class="bar-track" style="height:9px;margin-bottom:0;"><div class="bar-fill bar-nx" style="width:${statusNexus.percent}%"></div></div>
              </div>
            ` : ""}
            ${(() => {
              const potObjSide = (rules?.potentials || []).find((p) => p.code === RUN.potential) || { maxPct: 100 };
              const capHud = Math.max(100, potObjSide.maxPct || 100);
              return [
                barRow("Arcanismo", s.arcanismo, capHud, "#a855f7"),
                barRow("Atletismo", s.atletismo, capHud, "#ef4444"),
                barRow("Experiência", s.experiencia, capHud, "#38bdf8"),
                barRow("Vontade", s.vontade, capHud, "#f59e0b"),
                barRow("Amizade", s.amizade, capHud, "#ec4899")
              ].join("\n            ");
            })()}
            ${barRow("Saúde", s.saude, 100, "#22c55e")}
            ${barRow("Unidades", s.unidades, 100, "#eab308")}
            ${window.MVLife?.WarV2?.buildAlignmentHtml ? window.MVLife.WarV2.buildAlignmentHtml(RUN.temperament) : ""}
          </div>
          ${sideBottom}
          ${skillsCard}
          ${window.MVLife?.Endgame?.buildSidebarReputationHtml ? window.MVLife.Endgame.buildSidebarReputationHtml(RUN) : ""}
          ${window.MVLife?.Bonds?.buildBondsPanelHtml ? window.MVLife.Bonds.buildBondsPanelHtml(RUN) : ""}
        </div>
      </div>
    `;
    animateFeaturedMessage(RUN, latest);
    scheduleQueuedEvent(RUN, latest);

    if (!RUN.pendingEvent) renderedDecisionEventKey = "";

    // Popup de Evento (com foto do NPC do Foundry se existir!)
    if (RUN.pendingEvent && popupEl && popupBody) {
      if (!RUN.pendingEvent._mwEnriched && window.MVLife?.ReactiveMiddleware?.enrichEvent) {
        window.MVLife.ReactiveMiddleware.enrichEvent(RUN, RUN.pendingEvent);
      }
      const decisionEventKey = `${RUN.phase}:${RUN.pendingEvent.id || ""}:${RUN.pendingEvent.renderedText || ""}`;
      const isNewDecisionEvent = decisionEventKey !== renderedDecisionEventKey;
      const npcImgHtml = RUN.pendingEvent.npcImg
        ? `<div class="npc-event-head"><img src="${RUN.pendingEvent.npcImg}" class="npc-event-img" onerror="this.remove()" /><div><small style="color:var(--amber);">ENCONTRO LOCAL</small><br/><strong style="color:#fff;font-size:15px;">${RUN.pendingEvent.npcName}</strong></div></div>`
        : "";
      popupBody.innerHTML = `
        <div class="mv-popup-event-toolbar">
          <div class="mv-popup-event-badges">
            <span class="beta-badge">${RUN.phase === "cycles" ? `EVENTO DO CICLO ${RUN.cycle} • ${RUN.age} ANOS` : `EVENTO DO DIA ${RUN.day}`}</span>
            ${RUN.pendingEvent._isFirstTime ? '<span class="mv-event-first-badge" title="Primeira vez que você encontra este evento">✦ INÉDITO</span>' : ""}
          </div>
          <button type="button" id="btn-minimize-popup" class="mv-popup-minimize-btn" aria-label="Minimizar ações do evento">− Minimizar ações</button>
        </div>
        ${RUN.pendingEvent.isPrologue ? (() => {
          const step = RUN.pendingEvent.prologueStep || RUN.cycle || 1;
          const tot = RUN.pendingEvent.prologueTotal || 6;
          const pctW = Math.round((step / tot) * 100);
          const themes = {
            reset: "linear-gradient(135deg,rgba(99,102,241,0.28),rgba(15,23,42,0.92));border-color:rgba(129,140,248,0.55);",
            portal: "linear-gradient(135deg,rgba(220,38,38,0.30),rgba(15,23,42,0.92));border-color:rgba(248,113,113,0.6);",
            cpjaur: "linear-gradient(135deg,rgba(234,88,12,0.28),rgba(15,23,42,0.92));border-color:rgba(251,146,60,0.55);",
            colmeia: "linear-gradient(135deg,rgba(202,138,4,0.28),rgba(15,23,42,0.92));border-color:rgba(250,204,21,0.55);",
            dimx: "linear-gradient(135deg,rgba(6,182,212,0.26),rgba(15,23,42,0.92));border-color:rgba(34,211,238,0.55);",
            spawn: "linear-gradient(135deg,rgba(16,185,129,0.26),rgba(15,23,42,0.92));border-color:rgba(52,211,153,0.55);"
          };
          const st = themes[RUN.pendingEvent.prologueTheme] || themes.reset;
          return `<div class="mv-prologue-banner" style="margin:8px 0 12px;padding:10px 12px;border-radius:10px;border:1px solid;background:${st}">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:700;letter-spacing:.04em;color:#f8fafc;">
              <span>🌌 ${RUN.pendingEvent.prologueBanner || "PRÓLOGO"}</span>
              <span style="color:#fde68a;">Etapa ${step}/${tot}</span>
            </div>
            <div style="height:5px;border-radius:999px;background:rgba(148,163,184,0.2);margin-top:7px;overflow:hidden;">
              <div style="height:100%;width:${pctW}%;background:linear-gradient(90deg,#38bdf8,#f43f5e,#f59e0b);border-radius:999px;"></div>
            </div>
          </div>`;
        })() : ""}
        ${buildEventContextHtml(RUN)}
        ${npcImgHtml}
        ${RUN.pendingEvent._mwFramingHtml || ""}
        <p style="font-size:14.5px;line-height:1.6;color:#f8fafc;margin:10px 0 16px;">${RUN.pendingEvent.renderedText}</p>
        ${RUN.pendingEvent._mwWhispersHtml || ""}
        <div>
          ${RUN.pendingEvent.choices.map((c, i) => `
            <button type="button" class="mv-popup-choice" data-evch="${i}" style="${c._isReactiveInjected || c._isPrologueBridge || c._isEpithetInjected || c._isRumorChoice ? 'border-color:rgba(250,204,21,0.65);background:linear-gradient(135deg,rgba(234,179,8,0.16),rgba(15,23,42,0.9));' : ''}">
              <span class="mv-choice-num">${i + 1}</span>
              <span>${window.MVLife.Run.sanitizeChoiceLabel(c.label)}</span>
            </button>
          `).join("")}
        </div>
      `;
      if (isNewDecisionEvent) popupBody.scrollTop = 0;
      const _mwToneBorderApplied = RUN.pendingEvent._mwTone || "padrao";
      const _toneColors = { nemesis: "#f87171", webquest: "#facc15", bond: "#22d3ee", arcano: "#c084fc", politica: "#fb923c", padrao: "#3b4a7a" };
      const _cardEl = popupBody.closest(".mv-popup-card") || popupBody.parentElement;
      if (_cardEl && _cardEl.style) {
        _cardEl.style.borderColor = _toneColors[_mwToneBorderApplied] || "#3b4a7a";
        _cardEl.style.boxShadow = _mwToneBorderApplied === "padrao" ? "" : `0 0 24px ${_toneColors[_mwToneBorderApplied]}26`;
      }
      renderedDecisionEventKey = decisionEventKey;
      if (popupMinimized) setPopupMinimized(true, getPopupDockLabel());
      else {
        document.getElementById("mv-popup-dock")?.classList.add("hidden");
        popupEl.classList.remove("hidden");
      }
      popupBody.querySelector("#btn-minimize-popup")?.addEventListener("click", () => {
        setPopupMinimized(true, getPopupDockLabel());
      });
      popupBody.querySelectorAll("[data-evch]").forEach((b) => b.addEventListener("click", () => {
        popupMinimized = false;
        document.getElementById("mv-popup-dock")?.classList.add("hidden");
        popupEl.classList.add("hidden");
        RUN = RUN.phase === "cycles"
          ? window.MVLife.Run.resolveCycleEvent(RUN, Number(b.dataset.evch), rules, expansionData)
          : window.MVLife.Run.resolveDayEvent(RUN, Number(b.dataset.evch));
        renderRunStage();
        if (RUN.phase === "cycles" && !RUN.pendingEvent && !userPaused) startTimeline();
      }));
    } else if (window.MVLife.Run.getPendingLobbyResult?.(RUN) && popupEl && popupBody) {
      const result = window.MVLife.Run.getPendingLobbyResult(RUN);
      popupBody.innerHTML = `
        <section class="mv-lobby-result" aria-labelledby="mv-lobby-result-title">
          <div class="mv-lobby-result-heading">
            <span class="beta-badge">LOBBY • RESULTADO</span>
            ${result.meta ? `<small>${escapeHtml(result.meta)}</small>` : ""}
          </div>
          <h2 id="mv-lobby-result-title">Resultado da jornada</h2>
          ${result.prompt ? `<p class="mv-lobby-result-context">${escapeHtml(result.prompt)}</p>` : ""}
          ${result.choiceLabel ? `<p class="mv-lobby-result-choice">${escapeHtml(result.choiceLabel)}</p>` : ""}
          <p class="mv-lobby-result-text">${escapeHtml(result.text).replace(/\n/g, "<br>")}</p>
          ${Array.isArray(result.chips) && result.chips.length ? `
            <div class="mv-lobby-result-effects" aria-label="Ganhos e efeitos">
              <strong>Ganhos e efeitos</strong>
              <ul>${result.chips.map((chip) => `<li>${escapeHtml(chip)}</li>`).join("")}</ul>
            </div>
          ` : ""}
          <button type="button" class="btn btn-cyan mv-lobby-result-close" data-close-lobby-result>Fechar</button>
        </section>
      `;
      popupMinimized = false;
      document.getElementById("mv-popup-dock")?.classList.add("hidden");
      popupEl.classList.remove("hidden");
      popupBody.scrollTop = 0;
      popupBody.querySelector("[data-close-lobby-result]")?.addEventListener("click", () => {
        window.MVLife.Run.dismissLobbyResult(RUN);
        popupEl.classList.add("hidden");
        renderRunStage();
      });
    } else if (popupEl && !popupBody?.querySelector("#btn-close-dos")) {
      popupEl.classList.add("hidden");
      popupMinimized = false;
      document.getElementById("mv-popup-dock")?.classList.add("hidden");
    }

    // Bindings da Timeline + Trava de Foco
    runStage.querySelector("#btn-tl-toggle")?.addEventListener("click", () => {
      if (tlPlaying) { userPaused = true; stopTimeline(); renderRunStage(); }
      else { userPaused = false; startTimeline(); }
    });
    runStage.querySelector("#btn-tl-step")?.addEventListener("click", () => {
      stopTimeline();
      RUN = window.MVLife.Run.stepCycle(RUN, RUN.currentFocus || "experiencia", rules, eventsData, namesData, LIVE_SYNC, expansionData);
      renderRunStage();
    });
    runStage.querySelectorAll("[data-spd]").forEach((b) => b.addEventListener("click", () => {
      tlSpeed = Math.max(1, Number(b.dataset.spd) || 1);
      tlElapsed = 0;
      if (tlPlaying) startTimeline();
      else renderRunStage();
    }));
    runStage.querySelectorAll("[data-lock]").forEach((b) => b.addEventListener("click", () => {
      window.MVLife.Run.setRunFocus(RUN, b.dataset.lock);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
    }));
    runStage.querySelector("#sel-base-action-target")?.addEventListener("change", (e) => {
      centralBaseTargetId = e.currentTarget.value;
      renderRunStage();
    });

    // Bindings da Aventura & Combate
    runStage.querySelectorAll("[data-dos]").forEach((b) => b.addEventListener("click", () => openRivalDossier(RUN.rivals[Number(b.dataset.dos)])));
    runStage.querySelector("#btn-enter-adv")?.addEventListener("click", () => {
      RUN = window.MVLife.Run.enterAdventure(RUN, rules, eventsData, namesData, LIVE_SYNC, null, areasData);
      renderRunStage();
    });
    runStage.querySelectorAll("[data-move-area]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.moveArea(RUN, b.dataset.moveArea);
      renderRunStage();
    }));
    runStage.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.doDayAction(RUN, b.dataset.day, eventsData);
      renderRunStage();
    }));
    runStage.querySelectorAll("[data-hunt]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.doNightAction(RUN, "cacar", Number(b.dataset.hunt));
      renderRunStage();
    }));
    runStage.querySelectorAll("[data-night]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.doNightAction(RUN, b.dataset.night, 0);
      renderRunStage();
    }));
    runStage.querySelectorAll("[data-night-posture]").forEach((b) => b.addEventListener("click", () => {
      const result = window.MVLife.Run.setNightPosture(RUN, b.dataset.nightPosture);
      if (!result.ok) { alert(result.msg); return; }
      renderRunStage();
    }));
    // Recolher/Expandir seções de combate
    runStage.querySelectorAll("[data-toggle-sec]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.toggleSec;
      combatCollapsed[k] = !combatCollapsed[k];
      renderRunStage();
    }));

    // Auto-scroll no log de combate
    const rcLog = runStage.querySelector("#run-combat-log");
    if (rcLog) rcLog.scrollTop = rcLog.scrollHeight;

    // Ação Bônus instantânea (não passa o turno)
    runStage.querySelectorAll("[data-free]").forEach((b) => b.addEventListener("click", () => {
      const result = window.MVLife.Combat.executeFreeAction(RUN.activeCombat, b.dataset.free, Number(b.dataset.mlvl) || 1);
      if (!result.ok) alert(result.msg);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
    }));

    // Ações Bônus do CombatCore (dinâmicas, máx. 1 por rodada)
    runStage.querySelectorAll("[data-core-bonus]").forEach((b) => b.addEventListener("click", () => {
      if (!RUN?.activeCombat) return;
      const res = window.MVLife?.CombatCore?.executeBonusAction?.(RUN.activeCombat, RUN, b.dataset.coreBonus);
      if (res) {
        if (window.MVLife?.Epilogue?.showToast) window.MVLife.Epilogue.showToast(res.msg, Boolean(res.ok));
        else if (!res.ok) alert(res.msg);
      }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
    }));

    // Ações Livres de Joias Multiversais em Combate (Joia da Matéria / Realidade)
    runStage.querySelectorAll("[data-jewel-combat]").forEach((b) => b.addEventListener("click", () => {
      if (!RUN?.activeCombat) return;
      const actId = b.dataset.jewelCombat;
      const c = RUN.activeCombat;
      const EG = window.MVLife?.Endgame;
      if (!EG) return;
      if (c.player && Array.isArray(RUN.acquiredItems)) {
        c.player.items = c.player.items || RUN.acquiredItems;
      }
      let res = null;
      if (actId === "jewel_matter_forge") {
        res = EG.useMatterCombatForge(c);
        if (res?.ok) c.usedMatterForgeTurn = c.turn;
      } else if (actId === "jewel_reality_shift") {
        res = EG.useRealityShift(c);
        if (res?.ok) c.usedRealityShiftTurn = c.turn;
      }
      if (res) {
        if (window.MVLife?.Epilogue?.showToast) window.MVLife.Epilogue.showToast(res.msg, Boolean(res.ok));
        else if (!res.ok) alert(res.msg);
        window.MVLife.Run.saveRun(RUN);
        renderRunStage();
      }
    }));

    // Selo de Comando como ação instantânea; Voltar encerra o combate.
    runStage.querySelectorAll("[data-sp-now]").forEach((b) => b.addEventListener("click", () => {
      const result = window.MVLife.Combat.executeInstantSp(RUN.activeCombat, b.dataset.spNow);
      if (!result.ok) alert(result.msg);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
    }));

    // Habilidade Ativa do kit
    runStage.querySelectorAll("[data-rc-skill]").forEach((b) => b.addEventListener("click", () => {
      const sk = (RUN.activeCombat.player.actives || []).find((x) => x.id === b.dataset.rcSkill);
      if (!sk) { alert("Habilidade Ativa indisponível."); return; }
      submitRunCombatTurn({ action: "ataque", activeSkill: sk, useWeakpoint: (RUN.activeCombat.player.infoKnown || 0) >= 70 });
    }));

    // Ações principais (Físico, Mágico, Disparos, Defesa, Contra, Conversar, Fuga sem selo, Ponto Vital)
    runStage.querySelectorAll("[data-rc]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.rc;
      const wp = (RUN.activeCombat.player.infoKnown || 0) >= 70;
      let choice = { action: k, useWeakpoint: wp };
      if (["fisico", "magico", "disparos"].includes(k)) choice = { action: "ataque", attackMode: k, useWeakpoint: wp };
      submitRunCombatTurn(choice);
    }));
    runStage.querySelectorAll("[data-run-react]").forEach((b) => b.addEventListener("click", () => {
      resolveRunCombatReaction(b.dataset.runReact);
    }));
    runStage.querySelectorAll("[data-run-react-active]").forEach((b) => b.addEventListener("click", () => {
      const skill = (RUN.activeCombat?.player?.actives || []).find((item) => item.id === b.dataset.runReactActive);
      if (!skill) { alert("Habilidade Ativa indisponível para a reação."); return; }
      resolveRunCombatReaction("ativa", skill);
    }));
    runStage.querySelector("[data-run-react-cancel]")?.addEventListener("click", () => {
      window.MVLife.Combat.cancelActiveSkillReaction(RUN.activeCombat);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
    });
    runStage.querySelector("#btn-run-end-combat")?.addEventListener("click", () => {
      RUN = window.MVLife.Run.finishCombatInRun(RUN);
      renderRunStage();
    });
    runStage.querySelectorAll("[data-feast-fight]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.startFeastFight(RUN, Number(b.dataset.feastFight));
      renderRunStage();
    }));
    runStage.querySelectorAll("[data-wish-pick]").forEach((b) => b.addEventListener("click", () => {
      RUN.selectedWishId = b.dataset.wishPick;
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
    }));
    runStage.querySelectorAll("[data-feast]").forEach((b) => b.addEventListener("click", () => {
      RUN = window.MVLife.Run.resolveFeast(RUN, b.dataset.feast, RUN.selectedWishId || "poder_absoluto");
      renderRunStage();
    }));
    runStage.querySelector("#btn-save-memory")?.addEventListener("click", (e) => {
      window.MVLife.Meta.saveRunMemory(RUN);
      e.target.textContent = "✔ Salva nas Memórias!";
      e.target.disabled = true;
    });
    runStage.querySelector("#btn-go-legacy")?.addEventListener("click", () => openTab("legacy"));
    runStage.querySelector("#btn-run-restart")?.addEventListener("click", startNewRunFromBuilder);
  }

  try { renderRunStage(); } catch (err) { console.error("Erro ao renderizar Run no boot:", err); }

  // Popula selects de Ativa no Simulador
  const skOpts = '<option value="">Aleatória</option>' + rules.actives.map((a) => `<option value="${a.id}">${a.name}</option>`).join("");
  if (document.getElementById("sim-sk-a")) document.getElementById("sim-sk-a").innerHTML = skOpts;
  if (document.getElementById("sim-sk-b")) document.getElementById("sim-sk-b").innerHTML = skOpts;

  // Botão Simular Run Completa
  document.getElementById("btn-sim-exp")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-sim-exp");
    const box = document.getElementById("sim-loading");
    const txt = document.getElementById("sim-loading-txt");
    const pctEl = document.getElementById("sim-loading-pct");
    const bar = document.getElementById("sim-loading-bar");
    const outBox = document.getElementById("sim-report");
    btn.disabled = true; box.style.display = "block"; outBox.value = "";
    try {
      const rep = await window.MVLife.Combat.runExpansionDiagnosticSuite(
        rules, expansionData,
        { rules, eventsData, namesData, liveSync: LIVE_SYNC, areasData },
        (pct, msg) => { txt.textContent = msg; pctEl.textContent = pct + "%"; bar.style.width = pct + "%"; }
      );
      outBox.value = rep;
    } catch (err) {
      outBox.value = "Erro no Teste de Expansão: " + err.message;
    } finally {
      setTimeout(() => { box.style.display = "none"; }, 350);
      btn.disabled = false;
    }
  });

  document.getElementById("btn-sim-war")?.addEventListener("click", () => {
    const outBox = document.getElementById("sim-report");
    outBox.value = window.MVLife.Run.simulateWar({ rules, eventsData, namesData, liveSync: LIVE_SYNC, expansionData, areasData });
  });

  document.getElementById("btn-sim-run")?.addEventListener("click", () => {
    const outBox = document.getElementById("sim-report");
    outBox.value = window.MVLife.Run.simulateFullRun({ rules, eventsData, namesData, liveSync: LIVE_SYNC, expansionData, areasData });
  });

  // ======================== MODO TESTE REAL (VISÃO DO JOGADOR) ========================
  const realStage = document.getElementById("real-stage");
  function safeImgUrl(u) { const s = String(u || "").trim(); return /^https?:\/\//i.test(s) ? s : ""; }
  const LS_PLAYER_PROFILE = "mv_life_player_profile_v1";

  function sanitizeSavedAvatars() {
    try {
      const prof = JSON.parse(localStorage.getItem(LS_PLAYER_PROFILE) || "null");
      if (prof && prof.avatarUrl && !safeImgUrl(prof.avatarUrl)) {
        prof.avatarUrl = "";
        localStorage.setItem(LS_PLAYER_PROFILE, JSON.stringify(prof));
      }
      const runSave = JSON.parse(localStorage.getItem("mv_life_run_save_v1") || "null");
      if (runSave && runSave.avatarUrl && !safeImgUrl(runSave.avatarUrl)) {
        runSave.avatarUrl = "";
        localStorage.setItem("mv_life_run_save_v1", JSON.stringify(runSave));
      }
      const hall = JSON.parse(localStorage.getItem("mv_life_hall_v1") || "null");
      if (Array.isArray(hall)) {
        let changed = false;
        hall.forEach((h) => {
          if (h && h.avatarUrl && !safeImgUrl(h.avatarUrl)) { h.avatarUrl = ""; changed = true; }
        });
        if (changed) localStorage.setItem("mv_life_hall_v1", JSON.stringify(hall));
      }
    } catch (_) {}
  }
  sanitizeSavedAvatars();

  let realDraft = { step: 1, name: "", avatarUrl: "", origin: null, cls: null, pot: null };

  let realGlobeCtrl = null;
  function renderRealTest() {
    if (!realStage) return;
    const savedProf = JSON.parse(localStorage.getItem(LS_PLAYER_PROFILE) || "{}");
    const allLocs = rules.locations || [];
    if (!realDraft.selectedLocId) realDraft.selectedLocId = allLocs[0]?.id || "cidade_progresso";
    const curLoc = allLocs.find((l) => l.id === realDraft.selectedLocId) || allLocs[0];

    const stepBar = (cur) =>
      '<div class="birth-steps">' +
        '<span class="birth-step-pill ' + (cur === 1 ? "active" : "") + '">1. Local de Nascimento</span>' +
        '<span class="birth-step-pill ' + (cur === 2 ? "active" : "") + '">2. Nome &amp; Retrato</span>' +
        '<span class="birth-step-pill ' + (cur === 3 ? "active" : "") + '">3. Despertar da Origem</span>' +
      '</div>';

    const getHeritageHtml = (locObj) => {
      const reg = expansionData?.regionalStarters?.[locObj.id];
      const regTxt = reg
        ? '<div style="margin-top:6px;font-size:11.5px;color:#86efac;"><b>Herança Única:</b> 🎒 ' + reg.item.name + ' • 📘 ' + reg.technique.name + (reg.passive ? ' • ✨ ' + reg.passive.name : '') + '</div>'
        : '';
      return '<b style="color:#fde68a;">📍 ' + locObj.name + ' (' + locObj.tag + '):</b> ' + locObj.desc + regTxt;
    };

    if (realDraft.step === 1) {
      const btnsHtml = allLocs.map((l) =>
        '<button type="button" class="loc-btn ' + (l.id === curLoc.id ? "active" : "") + '" data-rloc-pick="' + l.id + '"><strong>📍 ' + l.name + '</strong><small>' + l.tag + '</small></button>'
      ).join("");

      realStage.innerHTML =
        '<div class="birth-stage-wrap">' +
          '<div id="birth-bg" class="birth-bg-layer spawn-bg-' + curLoc.id + '"></div>' +
          '<div class="birth-content">' +
            stepBar(1) +
            '<h3 style="font-family:Orbitron,sans-serif;color:#f8fafc;margin-bottom:4px;">Onde Você Vai Nascer?</h3>' +
            '<p style="font-size:12.5px;color:var(--text-soft);margin-bottom:12px;">Gire o Globo 3D ou clique em um continente. Cada região molda seu cenário, eventos e herança inicial.</p>' +
            '<div id="real-globe-stage" style="width:100%;height:255px;border-radius:12px;background:rgba(3,7,18,0.55);border:1px solid var(--hairline);overflow:hidden;cursor:grab;"></div>' +
            '<div id="real-loc-info" style="font-size:12.5px;color:#e2e8f0;margin:10px 0;padding:11px;border-radius:10px;background:rgba(4,8,20,0.78);border:1px solid var(--gold-dim);text-align:left;">' + getHeritageHtml(curLoc) + '</div>' +
            '<div class="loc-grid" style="margin-bottom:14px;">' + btnsHtml + '</div>' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" class="btn" data-go="menu">← Menu</button>' +
              '<button type="button" id="btn-birth-step2" class="btn btn-green" style="flex:1;">Confirmar ' + curLoc.name + ' &amp; Escolher Identidade →</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      const selectRealLoc = (locId) => {
        const found = allLocs.find((l) => l.id === locId);
        if (!found) return;
        realDraft.selectedLocId = found.id;
        realGlobeCtrl?.focusLocation?.(found.id);
        const bgEl = realStage.querySelector("#birth-bg");
        if (bgEl) bgEl.className = "birth-bg-layer spawn-bg-" + found.id;
        realStage.querySelectorAll("[data-rloc-pick]").forEach((x) => x.classList.toggle("active", x.dataset.rlocPick === found.id));
        const infoEl = realStage.querySelector("#real-loc-info");
        if (infoEl) infoEl.innerHTML = getHeritageHtml(found);
        const nextBtn = realStage.querySelector("#btn-birth-step2");
        if (nextBtn) nextBtn.textContent = "Confirmar " + found.name + " & Escolher Identidade →";
      };

      setTimeout(() => {
        realGlobeCtrl = window.MVLife.GlobePicker.init({
          containerId: "real-globe-stage",
          mapImage: mapImg,
          locations: allLocs,
          onSelect: (loc) => selectRealLoc(loc.id)
        });
        realGlobeCtrl?.focusLocation?.(curLoc.id);
      }, 60);

      realStage.querySelectorAll("[data-rloc-pick]").forEach((b) => b.addEventListener("click", () => selectRealLoc(b.dataset.rlocPick)));
      realStage.querySelector("[data-go='menu']")?.addEventListener("click", () => openTab("menu"));
      realStage.querySelector("#btn-birth-step2").addEventListener("click", () => {
        realDraft.step = 2;
        renderRealTest();
      });

    } else if (realDraft.step === 2) {
      const initName = realDraft.name || savedProf.name || "";
      const initAv = safeImgUrl(realDraft.avatarUrl || savedProf.avatarUrl);
      const fbImg = "https://placehold.co/120x120/081226/e8b95a?text=SER";

      realStage.innerHTML =
        '<div class="birth-stage-wrap">' +
          '<div class="birth-bg-layer spawn-bg-' + curLoc.id + '"></div>' +
          '<div class="birth-content" style="max-width:520px;margin:0 auto;">' +
            stepBar(2) +
            '<span class="beta-badge">📍 ' + curLoc.name.toUpperCase() + ' • ' + curLoc.tag.toUpperCase() + '</span>' +
            '<h3 style="font-family:Orbitron,sans-serif;color:#f8fafc;margin:10px 0 6px;">Quem Vai Despertar Aqui?</h3>' +
            '<p style="font-size:12.5px;color:var(--text-soft);margin-bottom:14px;">Defina seu nome e, se quiser, um retrato por URL. Em seguida sua <b>Origem</b> e <b>Potencial Oculto</b> serão sorteados.</p>' +
            '<img id="real-av-prev" class="avatar-preview" src="' + (initAv || fbImg) + '" data-fb="' + fbImg + '" onerror="this.onerror=null;this.src=this.dataset.fb" />' +
            '<form id="real-form" style="display:flex;flex-direction:column;gap:12px;text-align:left;">' +
              '<label class="fld">Nome do Personagem<input type="text" id="real-name" value="' + initName + '" placeholder="Ex: Kaelen" required /></label>' +
              '<label class="fld">Link da Imagem (URL opcional — salvo só no navegador)<input type="text" id="real-av" value="' + initAv + '" placeholder="https://i.imgur.com/..." /></label>' +
              '<div style="display:flex;gap:8px;margin-top:6px;">' +
                '<button type="button" class="btn" data-go="menu">← Menu</button><button type="button" id="btn-birth-back1" class="btn">← Mapa</button>' +
                '<button type="submit" class="btn btn-cyan" style="flex:1;">🎲 Despertar Minha Origem →</button>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>';

      realStage.querySelector("#real-av").addEventListener("input", (e) => {
        const val = e.target.value.trim();
        realStage.querySelector("#real-av-prev").src = safeImgUrl(val) || fbImg;
      });
      realStage.querySelector("#btn-birth-back1").addEventListener("click", () => {
        realDraft.step = 1;
        renderRealTest();
      });
      realStage.querySelector("#real-form").addEventListener("submit", (e) => {
        e.preventDefault();
        realDraft.name = realStage.querySelector("#real-name").value.trim() || "Viajante";
        realDraft.avatarUrl = safeImgUrl(realStage.querySelector("#real-av").value);
        localStorage.setItem(LS_PLAYER_PROFILE, JSON.stringify({ name: realDraft.name, avatarUrl: realDraft.avatarUrl }));

        // Sorteia Origem (em Eltoriel prioriza Mago/Divindade pela lore)
        const oriPool = curLoc.id === "eltoriel"
          ? rules.origins.filter((o) => o.id === "mago" || o.id === "divindade")
          : rules.origins;
        realDraft.origin = oriPool[Math.floor(Math.random() * oriPool.length)];
        realDraft.cls = null;
        const pots = ["C", "C", "B", "B", "A", "A", "S", "SS", "MV"];
        realDraft.pot = pots[Math.floor(Math.random() * pots.length)];
        realDraft.step = 3;
        renderRealTest();
      });

    } else if (realDraft.step === 3) {
      const o = realDraft.origin || rules.origins[0];
      const icons = { humano: "💠", mago: "🔮", monstro: "🩸", divindade: "👑" };
      const loreQuotes = {
        humano: "Sem nascença divina, mas capaz de dobrar qualquer regra pela pura adaptação.",
        mago: "Circuitos arcanos despertam sob sua pele — o fluxo da Dimensão X responde ao seu chamado.",
        monstro: "Um vigor predatório pulsa em seu sangue; o mundo recua quando você avança.",
        divindade: "Uma centelha superior ecoa em sua essência, atraindo olhares de todas as fendas."
      };

      realStage.innerHTML =
        '<div class="birth-stage-wrap">' +
          '<div class="birth-bg-layer spawn-bg-' + curLoc.id + '" style="opacity:0.45;"></div>' +
          '<div class="birth-content" style="max-width:600px;margin:0 auto;">' +
            stepBar(3) +
            '<div class="origin-reveal-stage ori-stage-' + o.id + '">' +
              '<div class="origin-ring"></div>' +
              '<div class="origin-ring inner"></div>' +
              '<div style="position:relative;z-index:2;">' +
                '<div class="origin-emblem">' + (icons[o.id] || "✨") + '</div><br/>' +
                '<span class="beta-badge">ORIGEM DESPERTADA • ' + realDraft.name.toUpperCase() + '</span>' +
                '<h2 style="font-family:Orbitron,sans-serif;font-size:32px;color:#fff;margin:8px 0 6px;letter-spacing:2px;">' + o.name.toUpperCase() + '</h2>' +
                '<p style="font-size:13.5px;color:#fef3c7;max-width:440px;margin:0 auto 10px;line-height:1.5;">' + (loreQuotes[o.id] || "") + '</p>' +
                '<div style="display:inline-block;padding:7px 12px;border-radius:8px;background:rgba(4,8,20,0.72);border:1px solid var(--hairline);font-size:12px;color:#cbd5e1;">' + o.passive + '</div>' +
                '<div style="margin-top:12px;font-size:11.5px;color:var(--tech);">Local: <b>' + curLoc.name + '</b> • Potencial Oculto Sorteado • Classe definida no Lobby</div>' +
              '</div>' +
            '</div>' +
            '<div style="display:flex;gap:8px;align-items:stretch;"><button type="button" class="btn" data-go="menu">← Menu</button><button type="button" id="btn-real-start-life" class="title-birth-btn" style="margin:0;flex:1;">✦ Iniciar Vida em ' + curLoc.name + ' ✦</button></div>' +
          '</div>' +
        '</div>';

      realStage.querySelector("#btn-real-start-life").addEventListener("click", () => {
        RUN = window.MVLife.Run.createNewRun({
          name: realDraft.name, avatarUrl: realDraft.avatarUrl,
          originId: o.id, classId: null,
          potential: realDraft.pot, locationId: curLoc.id,
          rules, eventsData, namesData, liveSync: LIVE_SYNC, expansionData
        });
        realDraft.step = 1;
        userPaused = false;
        renderRunStage();
        openTab("run");
      });
    }
  }

  renderRealTest();

  // Atalhos de teclado (1-9 para escolhas em popups, Espaço para Play/Pause na Run)
  const mvKeyShortcuts = true;
  document.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    const isRunActive = document.getElementById("pane-run")?.classList.contains("active");
    if (!isRunActive) return;

    if (popupEl && !popupEl.classList.contains("hidden") && /^[1-9]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      const btn = popupBody?.querySelector(`[data-evch="${idx}"]`);
      if (btn) { e.preventDefault(); btn.click(); }
      return;
    }
    if (e.code === "Space" && RUN?.phase === "cycles" && !RUN?.pendingEvent) {
      e.preventDefault();
      if (tlPlaying) { userPaused = true; stopTimeline(); renderRunStage(); }
      else { userPaused = false; startTimeline(); }
    }
  });

  // ======================== ABA LEGADO, CONQUISTAS, VÍNCULOS & SAVE ========================
  function renderLegacyTab() {
    const root = document.getElementById("legacy-stage");
    const Meta = window.MVLife?.Meta;
    if (!root || !Meta) return;
    const unlocked = Meta.getUnlockedAchievements();
    const bonds = Meta.getBondsArchive();
    const hall = Meta.getSavedRuns();
    const prog = Meta.getMetaProgress();
    const unlockedCount = Object.keys(unlocked).length;

    const achCards = window.MVLife.Meta.renderAchievementsHtml({ achievements: unlocked });

    const bondsHtml = bonds.length
      ? '<table class="gm-table"><thead><tr><th>NPC / Personagem</th><th>Vínculo</th><th>Seu Personagem</th><th>Origem</th><th>Data</th></tr></thead><tbody>' +
        bonds.map((b) => '<tr><td><b>' + b.npcName + '</b></td><td>' + b.type + '</td><td>' + b.playerName + '</td><td>' + b.source + '</td><td>' + b.date + '</td></tr>').join("") +
        '</tbody></table>'
      : '<p style="font-size:12.5px;color:var(--muted);">Nenhum camarada ou romance registrado ainda. Construa afinidade com NPCs nos ciclos e na guerra!</p>';

    const hallHtml = hall.length
      ? '<div class="journey-grid">' + hall.map((h, idx) =>
        '<button type="button" class="journey-card" data-open-journey="' + idx + '">' +
          (safeImgUrl(h.avatarUrl)
            ? '<img src="' + safeImgUrl(h.avatarUrl) + '" class="journey-avatar" data-fb="" onerror="this.remove()" />'
            : '<div class="journey-avatar">✦</div>') +
          '<div style="min-width:0;flex:1;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">' +
              '<strong style="color:#fef3c7;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + h.name + '</strong>' +
              '<span class="cb-tag">Pot ' + h.potential + '</span>' +
            '</div>' +
            '<div style="font-size:11.5px;color:var(--tech);margin:2px 0;">' + h.origin.toUpperCase() + ' • ' + h.cls.toUpperCase() + ' • ' + h.ageFinal + 'a</div>' +
            '<div style="font-size:11.5px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + h.title + '</div>' +
            '<small style="color:var(--gold);font-size:10.5px;">' + (h.wish || "Ver card geral →") + '</small>' +
          '</div>' +
        '</button>'
      ).join("") + '</div>'
      : '<p style="font-size:12.5px;color:var(--muted);">Nenhuma jornada salva ainda. Ao finalizar uma run, clique em <b>💾 Salvar Run nas Memórias</b> para guardá-la aqui!</p>';
    root.innerHTML =
      '<div class="stat-pills" style="margin-bottom:16px;">' +
        '<div class="pill"><span>Conquistas</span><strong style="color:#4ade80;">' + unlockedCount + '/' + Meta.ACHIEVEMENTS.length + '</strong></div>' +
        '<div class="pill"><span>Origens Jogadas</span><strong>' + prog.origins.length + '/4</strong></div>' +
        '<div class="pill"><span>Locais Visitados</span><strong>' + prog.locations.length + '/8</strong></div>' +
        '<div class="pill"><span>Finais Descobertos</span><strong>' + prog.endings.length + '/5</strong></div>' +
      '</div>' +
      '<h4 style="color:#fde68a;margin-bottom:10px;">🏅 Conquistas</h4>' +
      '<div class="ach-grid" style="margin-bottom:20px;">' + achCards + '</div>' +
      '<h4 style="color:#fde68a;margin-bottom:10px;">❤️ Arquivo de Vínculos (Camaradas &amp; Romances)</h4>' +
      '<div style="margin-bottom:20px;">' + bondsHtml + '</div>' +
      '<h4 style="color:#fde68a;margin-bottom:10px;">📖 Memórias de Runs Salvas (' + hall.length + ')</h4>' +
      hallHtml;
  }

  document.getElementById("btn-export-save")?.addEventListener("click", () => {
    const json = window.MVLife.Meta.exportAllSaveData();
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "multiversus-life-save.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  document.getElementById("inp-import-save")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        window.MVLife.Meta.importAllSaveData(String(reader.result || ""));
        RUN = window.MVLife.Run.loadRun();
        renderRunStage();
        renderLegacyTab();
        alert("✔ Save importado com sucesso! Conquistas, vínculos e memórias restaurados.");
      } catch (err) {
        alert("Erro ao importar save: " + err.message);
      }
    };
    reader.readAsText(file);
  });

  // ======================== MENU PRINCIPAL, MODO GM, MODAL DE JORNADA & SIMULADOR DE EVENTOS ========================
  function openJourneyCardModal(entry) {
    if (!popupEl || !popupBody || !entry) return;
    const tl = (entry.timeline || []).map((t) =>
      '<div class="ep-step"><small style="color:var(--tech);font-weight:700;">' + t.age + ' anos • ' + t.chapter + '</small><p style="font-size:12.5px;color:#e2e8f0;margin-top:2px;">' + t.text + '</p></div>'
    ).join("");
    const rf = (entry.rivalsFate || []).map((r) =>
      '<div style="font-size:11.5px;padding:3px 0;border-bottom:1px solid rgba(148,163,184,0.1);"><b>' + r.name + '</b> (' + r.arch + ') — ' + r.status + '</div>'
    ).join("");
    popupBody.innerHTML =
      '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">' +
        (safeImgUrl(entry.avatarUrl) ? '<img src="' + safeImgUrl(entry.avatarUrl) + '" class="dossier-avatar" />' : '<div class="journey-avatar" style="width:60px;height:60px;">✦</div>') +
        '<div>' +
          '<span class="beta-badge">HISTÓRICO DE JORNADA • ' + (entry.savedAt || "") + '</span>' +
          '<h3 style="font-family:Orbitron,sans-serif;color:#fde68a;margin:4px 0 2px;">' + entry.name + '</h3>' +
          '<small style="color:var(--tech);">' + entry.origin.toUpperCase() + ' • ' + entry.cls.toUpperCase() + ' • Potencial ' + entry.potential + ' • Viveu ' + entry.ageFinal + ' anos</small>' +
        '</div>' +
      '</div>' +
      '<div style="padding:10px;border-radius:9px;background:#040814;border:1px solid var(--hairline);margin-bottom:10px;font-size:12px;">' +
        '<b style="color:#fde68a;">' + entry.title + '</b><br/>' +
        '<span style="color:#cbd5e1;">Desejo: ' + entry.wish + ' • Guerra: ' + entry.daysWar + '/' + entry.totalDays + 'd • Combates: ' + entry.combatCount + '</span>' +
        (entry.bondSummary ? '<div style="color:#f9a8d4;margin-top:4px;">' + entry.bondSummary + '</div>' : '') +
        '<div style="color:#94a3b8;margin-top:6px;">Arc ' + entry.stats.arcanismo + ' • Atl ' + entry.stats.atletismo + ' • Exp ' + entry.stats.experiencia + ' • Von ' + entry.stats.vontade + ' • Ami ' + entry.stats.amizade + ' • Uni ' + entry.stats.unidades + '</div>' +
      '</div>' +
      (tl ? '<div class="ep-timeline" style="max-height:200px;overflow-y:auto;">' + tl + '</div>' : '') +
      (rf ? '<div style="background:#040814;border:1px solid var(--hairline);border-radius:9px;padding:9px;margin-bottom:10px;max-height:140px;overflow-y:auto;"><small style="color:var(--gold);text-transform:uppercase;">Destino dos Rivais</small>' + rf + '</div>' : '') +
      '<button type="button" id="btn-close-journey" class="btn btn-cyan" style="width:100%;">Fechar Card</button>';
    popupEl.classList.remove("hidden");
    popupBody.querySelector("#btn-close-journey").addEventListener("click", () => popupEl.classList.add("hidden"));
  }

  // Intercepta clique nos cards de jornada na aba Legado
  document.getElementById("legacy-stage")?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-open-journey]");
    if (!card) return;
    const list = window.MVLife?.Meta?.getSavedRuns?.() || [];
    const entry = list[Number(card.dataset.openJourney)];
    if (entry) openJourneyCardModal(entry);
  });

  function refreshTitleMenu() {
    const Meta = window.MVLife?.Meta;
    const contBtn = document.getElementById("btn-title-continue");
    const contMeta = document.getElementById("title-continue-meta");
    if (contBtn && contMeta) {
      if (RUN && RUN.phase !== "ended") {
        contBtn.style.display = "block";
        const stageTxt = RUN.phase === "cycles" ? ("Ciclo " + RUN.cycle) : ("Dia " + RUN.day + "/" + RUN.totalDays);
        contMeta.textContent = RUN.name + " • " + RUN.age + " anos • " + stageTxt;
      } else {
        contBtn.style.display = "none";
      }
    }
    if (Meta) {
      const achEl = document.getElementById("cnt-title-ach");
      const hallEl = document.getElementById("cnt-title-hall");
      const bondEl = document.getElementById("cnt-title-bonds");
      if (achEl) achEl.textContent = Object.keys(Meta.getUnlockedAchievements()).length + " / " + Meta.ACHIEVEMENTS.length;
      if (hallEl) hallEl.textContent = Meta.getSavedRuns().length + " vidas";
      if (bondEl) bondEl.textContent = Meta.getBondsArchive().length + " laços";
    }
  }

  const GM_AUTH_KEY = "mv_life_gm_auth_v1";
  const GM_PASS_DEFAULT = "multiversusgm";

  function enterGmMode() {
    document.body.classList.add("gm-mode");
    window.MVLife?.Backdrop?.resize?.();
  }

  function exitGmMode() {
    document.body.classList.remove("gm-mode");
    document.getElementById("gm-modal")?.classList.add("hidden");
    const curPane = document.querySelector(".tab-pane.active")?.id || "";
    if (["pane-builder", "pane-duel", "pane-sim"].includes(curPane)) openTab("menu");
    window.MVLife?.Backdrop?.resize?.();
  }

  function openGmPasswordGate() {
    if (document.body.classList.contains("gm-mode")) { exitGmMode(); return; }
    if (localStorage.getItem(GM_AUTH_KEY) === "1") { enterGmMode(); return; }
    if (!popupEl || !popupBody) return;
    popupBody.innerHTML =
      '<span class="beta-badge">ACESSO RESTRITO • MESTRE (GM)</span>' +
      '<h3 style="font-family:Orbitron,sans-serif;color:#fde68a;margin:10px 0 6px;">Painel de Mestre</h3>' +
      '<p style="font-size:12.5px;color:var(--text-soft);margin-bottom:12px;">Digite a senha de GM para liberar Simulador, Construtor, Duelo Tático e Database.</p>' +
      '<form id="gm-pass-form" style="display:flex;flex-direction:column;gap:10px;">' +
        '<input type="password" id="gm-pass-inp" placeholder="Senha de Mestre" style="padding:10px;border-radius:8px;border:1px solid var(--hairline);background:#040814;color:#fff;" required />' +
        '<label style="font-size:12px;color:#cbd5e1;display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="gm-pass-save" checked /> Salvar senha neste navegador</label>' +
        '<div id="gm-pass-err" style="font-size:12px;color:#fb7185;display:none;">Senha incorreta.</div>' +
        '<div style="display:flex;gap:8px;margin-top:4px;">' +
          '<button type="button" id="gm-pass-cancel" class="btn">Cancelar</button>' +
          '<button type="submit" class="btn btn-cyan" style="flex:1;">🔓 Entrar no Modo GM</button>' +
        '</div>' +
      '</form>';
    popupEl.classList.remove("hidden");
    setTimeout(() => popupBody.querySelector("#gm-pass-inp")?.focus(), 40);
    popupBody.querySelector("#gm-pass-cancel").addEventListener("click", () => popupEl.classList.add("hidden"));
    popupBody.querySelector("#gm-pass-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = popupBody.querySelector("#gm-pass-inp").value.trim();
      const saveIt = popupBody.querySelector("#gm-pass-save").checked;
      if (val === GM_PASS_DEFAULT) {
        if (saveIt) localStorage.setItem(GM_AUTH_KEY, "1");
        popupEl.classList.add("hidden");
        enterGmMode();
      } else {
        popupBody.querySelector("#gm-pass-err").style.display = "block";
      }
    });
  }

  function toggleGmMode() { openGmPasswordGate(); }

  // Botões do Menu Principal
  document.getElementById("btn-title-continue")?.addEventListener("click", () => {
    renderRunStage();
    openTab("run");
  });
  document.getElementById("btn-title-birth")?.addEventListener("click", () => {
    realDraft.step = 1;
    renderRealTest();
    openTab("realtest");
  });
  document.getElementById("btn-title-gm")?.addEventListener("click", toggleGmMode);
  document.getElementById("btn-gm-open")?.addEventListener("click", () => {
    if (!document.body.classList.contains("gm-mode")) {
      document.body.classList.add("gm-mode");
      localStorage.setItem("mv_life_gm_mode", "1");
    }
  });
  document.querySelectorAll("[data-legacy-jump]").forEach((b) => b.addEventListener("click", () => {
    openTab("legacy");
  }));
  document.getElementById("btn-title-export")?.addEventListener("click", () => {
    document.getElementById("btn-export-save")?.click();
  });
  document.getElementById("inp-title-import")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        window.MVLife.Meta.importAllSaveData(String(reader.result || ""));
        RUN = window.MVLife.Run.loadRun();
        refreshTitleMenu();
        renderRunStage();
        renderLegacyTab();
        alert("✔ Save importado com sucesso!");
      } catch (err) { alert("Erro ao importar save: " + err.message); }
    };
    reader.readAsText(file);
  });

  // Simulador de Eventos (50 Vidas Aleatórias)
  document.getElementById("btn-sim-events")?.addEventListener("click", () => {
    const outBox = document.getElementById("sim-report");
    outBox.value = window.MVLife.Run.simulateEventBatch({ rules, eventsData, namesData, liveSync: LIVE_SYNC, areasData, expansionData }, 50);
  });

  // Atalho Esc para fechar popups
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && popupEl && !popupEl.classList.contains("hidden") && !RUN?.pendingEvent) {
      if (window.MVLife.Run.getPendingLobbyResult?.(RUN)) {
        window.MVLife.Run.dismissLobbyResult(RUN);
        renderRunStage();
      } else {
        popupEl.classList.add("hidden");
      }
    }
  });

  // Inicialização limpa no Menu Principal
  document.body.classList.remove("gm-mode");
  document.body.classList.add("in-title-menu");
  refreshTitleMenu();
  window.MVLife?.Backdrop?.start?.("mv-title-canvas");

  document.getElementById("btn-exit-gm")?.addEventListener("click", exitGmMode);
  document.getElementById("btn-sim-bugs")?.addEventListener("click", () => {
    const outBox = document.getElementById("sim-report");
    outBox.value = window.MVLife.Diagnostics.runBugAudit({ rules, eventsData, namesData, areasData, expansionData, liveSync: LIVE_SYNC });
  });
  document.getElementById("btn-reset-save")?.addEventListener("click", () => {
    if (!confirm("Resetar Run atual, Conquistas, Vínculos e Histórico de Jornadas deste navegador?")) return;
    window.MVLife.Diagnostics.resetPlayerProgress(true);
    RUN = null;
    refreshTitleMenu();
    renderLegacyTab();
    const outBox = document.getElementById("sim-report");
    if (outBox) outBox.value = "✔ Save, Conquistas, Vínculos e Histórico resetados com sucesso! Pronto para jogar limpo.";
  });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "g") {
      e.preventDefault();
      openGmPasswordGate();
    }
  });

  // data-go-global-delegate: garante que qualquer botão ← Menu ou [data-go] funcione sempre
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-go]");
    if (!btn) return;
    const dest = btn.dataset.go;
    if (dest) openTab(dest);
  });

  // mv-popup-dock-wired
  document.getElementById("mv-popup-dock")?.addEventListener("click", () => setPopupMinimized(false));
  document.addEventListener("click", (e) => {
    const pBtn = e.target.closest("[data-hud-play]");
    if (pBtn) { document.getElementById("btn-tl-play")?.click(); return; }
    const sBtn = e.target.closest("[data-hud-step]");
    if (sBtn) { document.getElementById("btn-tl-step")?.click(); return; }
    const spBtn = e.target.closest("[data-hud-spd]");
    if (spBtn) {
      const spd = spBtn.dataset.hudSpd;
      window._mvSpeed = Number(spd) || 1;
      document.querySelector('[data-spd="' + spd + '"]')?.click();
      return;
    }
    if (e.target.closest("#btn-run-copy-report")) {
      if (!RUN) return;
      const txt = window.MVLife.Run.buildRunReport(RUN);
      navigator.clipboard?.writeText(txt).then(() => alert("✔ Relatório completo da Run copiado!")).catch(() => alert(txt));
      return;
    }
    if (e.target.closest("#btn-run-new")) {
      openTab("builder");
      return;
    }
  });

  // mv-warv2-space-wired
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
      if (document.getElementById("pane-run")?.classList.contains("active") && RUN?.phase === "cycles" && !RUN.pendingEvent) {
        e.preventDefault();
        document.getElementById("btn-tl-play")?.click();
      }
    }
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("#btn-toggle-music")) {
      document.getElementById("mvs-mini-tracker")?.classList.toggle("mvs-show");
      return;
    }
    if (e.target.closest("#btn-start-day1") && RUN) {
      RUN = window.MVLife.Run.startDay1FromTutorial(RUN);
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-build-base") && RUN) {
      RUN = window.MVLife.Run.buildPlayerBase(RUN);
      renderRunStage();
      return;
    }
    const trBtn = e.target.closest("[data-travel-zone]");
    if (trBtn && RUN) {
      RUN = window.MVLife.Run.travelToAdjacentZone(RUN, trBtn.dataset.travelZone, rules);
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-dom-feast") && RUN) {
      RUN = window.MVLife.Run.dominateFeastZone(RUN);
      renderRunStage();
      return;
    }
  });

  // data-ep-choice-wired
  document.addEventListener("click", (e) => {
    if (RUN && window.MVLife?.Epilogue) {
      const epFocus = e.target.closest("[data-mv-ep-focus]");
      if (epFocus) {
        window.MVLife.Epilogue.chooseFocus(RUN, epFocus.dataset.mvEpFocus);
        window.MVLife.Run.saveRun(RUN);
        if (typeof renderRunStage === "function") renderRunStage(); else window.MVLife?._renderRun?.();
        return;
      }
      const epChoice = e.target.closest("[data-mv-ep-choice]");
      if (epChoice) {
        const result = window.MVLife.Epilogue.applyChoice(RUN, Number(epChoice.dataset.mvEpChoice));
        if (result?.done) RUN.phase = "ended";
        window.MVLife.Run.saveRun(RUN);
        if (typeof renderRunStage === "function") renderRunStage(); else window.MVLife?._renderRun?.();;
        return;
      }
      if (e.target.closest("#mv-ep-finish-now")) {
        window.MVLife.Epilogue.finalizeEpilogue(RUN);
        window.MVLife.Run.saveRun(RUN);
        if (typeof renderRunStage === "function") renderRunStage(); else window.MVLife?._renderRun?.();;
        return;
      }
    }
    if (e.target.closest("#btn-play-epilogue") && RUN) {
      if (window.MVLife?.Epilogue?.canEnterEpilogue?.(RUN)) {
        window.MVLife.Epilogue.openUI(RUN, () => { try { window.MVLife?.Run?.saveRun?.(RUN); if (typeof renderRunStage === "function") renderRunStage(); else window.MVLife?._renderRun?.();; } catch (_) {} });
        return;
      }
      RUN.phase = "ended";
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }
    const epBtn = e.target.closest("[data-ep-choice]");
    if (epBtn && RUN && window.MVLife?.Quests) {
      window.MVLife.Quests.resolveEpilogueChoice(RUN, epBtn.dataset.epChoice, window.MVLife._PACK_A);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      refreshTitleMenu();
    }
  });

  // mv-pack-b-wired
  document.addEventListener("click", (e) => {
    const bSet = e.target.closest("[data-bond-set]");
    if (bSet && RUN && RUN.worldBonds) {
      const [idxStr, relType] = bSet.dataset.bondSet.split(":");
      const b = RUN.worldBonds[Number(idxStr)];
      if (b) {
        b.relationType = relType;
        b.memories.unshift("Ano " + RUN.age + ": Relação definida como " + relType.toUpperCase());
        window.MVLife.Run.saveRun(RUN);
        renderRunStage();
      }
      return;
    }
    if (e.target.closest("#btn-pending-affairs") && RUN) {
      window.MVLife?.PendingAffairs?.openModal?.(RUN, () => renderRunStage());
      return;
    }
    if (e.target.closest("#btn-explore-finite") && RUN) {
      RUN = window.MVLife.Run.exploreZoneFinite(RUN);
      renderRunStage();
      return;
    }
    const alBtn = e.target.closest("[data-war-ally]");
    if (alBtn && RUN) {
      RUN = window.MVLife.Run.proposeWarAlliance(RUN, alBtn.dataset.warAlly);
      renderRunStage();
      return;
    }
    const btBtn = e.target.closest("[data-war-betray]");
    if (btBtn && RUN) {
      RUN = window.MVLife.Run.betrayWarAlliance(RUN, btBtn.dataset.warBetray);
      renderRunStage();
      return;
    }
  });

  // mv-pack-g-wired
  function openDossierModal(rivalId) {
    if (!popupEl || !popupBody || !RUN || !window.MVLife?.Intel) return;
    const rv = (RUN.rivals || []).find((r) => r.id === rivalId);
    if (!rv) return;
    popupBody.innerHTML = window.MVLife.Intel.buildFullDossierHtml(RUN, rv);
    popupEl.classList.remove("hidden");
  }

  document.addEventListener("click", (e) => {
    if (!RUN || !window.MVLife?.Intel) return;

    if (e.target.closest("#btn-close-dossier")) {
      popupEl?.classList.add("hidden");
      return;
    }
    const dosBtn = e.target.closest("[data-open-dossier]");
    if (dosBtn) { openDossierModal(dosBtn.dataset.openDossier); return; }

    const invBtn = e.target.closest("[data-intel-inv]");
    if (invBtn) {
      const res = window.MVLife.Intel.investigateTarget(RUN, invBtn.dataset.intelInv);
      if (!res.ok) { alert(res.msg); return; }
      popupEl?.classList.add("hidden");
      if (res.contactEvent) RUN.pendingEvent = res.contactEvent;
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    if (e.target.closest("#btn-intel-hide")) {
      window.MVLife.Intel.hideAndReduceExposure(RUN);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    if (e.target.closest("#btn-intel-contact")) {
      const ev = window.MVLife.Intel.buildSpontaneousContactEvent(RUN, null);
      if (!ev) { alert("Não há outro competidor vivo nesta mesma zona agora."); return; }
      RUN.pendingEvent = ev;
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    const myBaseBtn = e.target.closest("[data-mybase]");
    if (myBaseBtn) {
      const res = window.MVLife.Intel.managePlayerBase(RUN, myBaseBtn.dataset.mybase);
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    const bAct = e.target.closest("[data-base-act]");
    if (bAct) {
      const [rId, mode] = bAct.dataset.baseAct.split(":");
      const res = window.MVLife.Run.executeDossierBaseAction(RUN, rId, mode);
      if (!res.ok) {
        alert(res.msg);
        if (bAct.closest(".base-actions-central")) renderRunStage();
        else openDossierModal(rId);
        return;
      }
      popupEl?.classList.add("hidden");
      renderRunStage();
      return;
    }

    const sendK = e.target.closest("[data-send-kidnapped]");
    if (sendK) {
      if (!confirm("Enviar seu Sequestrado para lutar por você? (Ele não tem Selos e NÃO pode se render — pode morrer!)")) return;
      const res = window.MVLife.Intel.sendKidnappedToFight(RUN, sendK.dataset.sendKidnapped);
      if (!res.ok) { alert(res.msg); return; }
      popupEl?.classList.add("hidden");
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    if (e.target.closest("#btn-cb-surrender")) {
      if (!confirm("Deseja se RENDER agora para sobreviver à guerra?")) return;
      RUN = window.MVLife.Run.surrenderPlayerCombat(RUN);
      renderRunStage();
      return;
    }

    const wBtn = e.target.closest("[data-wish-final]");
    if (wBtn) {
      RUN = window.MVLife.Run.resolveDramaticWish(RUN, wBtn.dataset.wishFinal);
      renderRunStage();
      return;
    }
  });

  // mv-pack-h-wired
  document.addEventListener("click", (e) => {
    if (!RUN || !window.MVLife?.PvE) return;

    const startBtn = e.target.closest("[data-start-pve]");
    if (startBtn) {
      const raw = startBtn.dataset.startPve;
      const withTeam = raw.endsWith("_team");
      const mode = raw.replace(/_team$/, "");
      const res = window.MVLife.PvE.startPveEncounter(RUN, mode, { withTeam });
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    const coalBtn = e.target.closest("[data-start-coalition]");
    if (coalBtn) {
      const rv = (RUN.rivals || []).find((r) => r.id === coalBtn.dataset.startCoalition);
      const res = window.MVLife.PvE.startPveEncounter(RUN, "coalition", { withTeam: true, isCoalition: true, targetRival: rv });
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    const tgtCard = e.target.closest("[data-pve-target]");
    if (tgtCard && RUN.activePve) {
      RUN.activePve.targetIdx = Number(tgtCard.dataset.pveTarget) || 0;
      renderRunStage();
      return;
    }

    const actBtn = e.target.closest("[data-pve-act]");
    if (actBtn && RUN.activePve) {
      const previousChronicleEntry = RUN.chronicle?.[0];
      const val = actBtn.dataset.pveAct;
      if (val.startsWith("active:")) {
        window.MVLife.PvE.stepPveTurn(RUN, "active", Number(val.split(":")[1]), RUN.activePve.targetIdx || 0);
      } else {
        window.MVLife.PvE.stepPveTurn(RUN, val, -1, RUN.activePve.targetIdx || 0);
      }
      if (!RUN.activePve && RUN.chronicle?.[0] !== previousChronicleEntry) {
        window.MVLife.Run.queueLobbyResult(RUN, RUN.chronicle[0]);
      }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    if (e.target.closest("#btn-pve-finish") && RUN) {
      const pveTitle = RUN.activePve?.title || "";
      const pveResult = RUN.chronicle?.find((entry) =>
        entry && typeof entry.text === "string" && pveTitle && entry.text.includes(pveTitle)
      );
      const retPhase = RUN.activePve?.returnPhase || "adventure_day";
      RUN.activePve = null;
      RUN.phase = retPhase;
      if ((retPhase === "adventure_day" || retPhase === "adventure_night") && window.MVLife?.Run?.advanceWarPeriod) {
        window.MVLife.Run.advanceWarPeriod(RUN);
      }
      if (pveResult) window.MVLife.Run.queueLobbyResult(RUN, pveResult);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    if (e.target.closest("#btn-open-lvlup, #btn-open-levelup")) {
      const availability = window.MVLife.PvE?.getLevelUpAvailability?.(RUN) || {
        ok: false,
        msg: "O sistema de Level Up está indisponível."
      };
      if (!availability.ok) { alert(availability.msg); return; }
      if (!popupEl || !popupBody) { alert("A tela de Level Up não está disponível."); return; }
      popupBody.innerHTML = window.MVLife.PvE.buildLevelUpModalHtml(RUN);
      popupEl.classList.remove("hidden");
      return;
    }
    if (e.target.closest("#btn-lvlup-cancel")) {
      popupEl?.classList.add("hidden");
      return;
    }
    if (e.target.closest("#btn-lvlup-confirm")) {
      if (!window.MVLife.PvE?.applyLevelUpChoice) {
        alert("O sistema de Level Up está indisponível.");
        return;
      }
      const attr = document.getElementById("lvlup-attr")?.value || "equilibrado";
      const sk = document.getElementById("lvlup-skill")?.value || "";
      const result = window.MVLife.PvE.applyLevelUpChoice(RUN, attr, sk);
      if (!result.ok) {
        const feedback = popupBody?.querySelector("#lvlup-feedback");
        if (feedback) {
          feedback.textContent = result.msg || "Não foi possível aplicar o Level Up.";
          feedback.hidden = false;
        } else {
          alert(result.msg || "Não foi possível aplicar o Level Up.");
        }
        return;
      }
      popupEl?.classList.add("hidden");
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }
  });

  // mv-pack-i-wired
  function openItemSwapModal() {
    const eg = window.MVLife?.Endgame?.ensureEndgameState?.(RUN);
    const pend = eg?.pendingSwapItem;
    if (!pend || !popupEl || !popupBody) return;
    const it = pend.item;
    const curList = (RUN.acquiredItems || []).map((cur, idx) =>
      '<button type="button" class="choice-btn" data-confirm-swap="' + idx + '">' +
        '<span class="choice-num">' + (idx + 1) + '</span>' +
        '<div style="flex:1;"><div>Trocar <b>' + (cur.icon || "🎒") + ' ' + cur.name + '</b> (' + (cur.rarity || "B") + ')</div><small style="color:#94a3b8;">' + (cur.desc || "").slice(0, 65) + '</small></div>' +
      '</button>'
    ).join("");
    popupBody.innerHTML =
      '<span class="beta-badge">INVENTÁRIO LOTADO (' + RUN.acquiredItems.length + '/' + window.MVLife.Endgame.getItemCap(RUN.potential) + ')</span>' +
      '<h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:8px 0 6px;">Trocar Item por Loot do Cadáver?</h3>' +
      '<p style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">Novo item encontrado em <b>' + pend.sourceLabel + '</b>: <b style="color:var(--gold);">' + (it.icon || "🎒") + ' ' + it.name + ' (' + (it.rarity || "A") + ')</b> — ' + (it.desc || "") + '</p>' +
      '<div style="display:flex;flex-direction:column;gap:7px;">' + curList + '</div>' +
      '<button type="button" id="btn-cancel-swap" class="btn" style="margin-top:10px;width:100%;">Deixar Item no Cadáver</button>';
    popupEl.classList.remove("hidden");
  }

  document.addEventListener("click", async (e) => {
    if (!RUN || !window.MVLife?.Endgame) return;

    const jBtn = e.target.closest("[data-jewel-step]");
    if (jBtn) {
      const res = window.MVLife.Endgame.startJewelMicroStep(RUN, jBtn.dataset.jewelStep);
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    const cBtn = e.target.closest("[data-loot-corpse]");
    if (cBtn) {
      if (!window.MVLife.Run.canLootCorpse(RUN)) { alert("Saquear um cadáver exige uma ação disponível no período atual."); return; }
      const res = window.MVLife.Endgame.lootCorpse(RUN, cBtn.dataset.lootCorpse);
      if (res.needSwapModal) {
        const eg = window.MVLife.Endgame.ensureEndgameState(RUN);
        if (eg.pendingSwapItem) eg.pendingSwapItem.isImmediateKill = false;
        openItemSwapModal();
        return;
      }
      if (!res.ok && !res.emptyCorpse) { alert(res.msg); return; }
      window.MVLife.Run.consumeCorpseLootPeriod(RUN);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      if (res.emptyCorpse) alert(res.msg);
      return;
    }

    const swBtn = e.target.closest("[data-confirm-swap]");
    if (swBtn) {
      const eg = window.MVLife.Endgame.ensureEndgameState(RUN);
      const cid = eg.pendingSwapItem?.corpseId;
      const isImmediateKill = Boolean(eg.pendingSwapItem?.isImmediateKill);
      if (!window.MVLife.Run.canLootCorpse(RUN, isImmediateKill)) { alert("Saquear um cadáver exige uma ação disponível no período atual."); return; }
      const res = window.MVLife.Endgame.equipLootedItem(RUN, cid, Number(swBtn.dataset.confirmSwap));
      if (!res?.ok) { alert(res?.msg || "Não foi possível equipar o item saqueado."); return; }
      popupEl?.classList.add("hidden");
      window.MVLife.Run.consumeCorpseLootPeriod(RUN, isImmediateKill);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    if (e.target.closest("#btn-cancel-swap")) {
      const eg = window.MVLife.Endgame.ensureEndgameState(RUN);
      if (eg) eg.pendingSwapItem = null;
      popupEl?.classList.add("hidden");
      return;
    }

    if (e.target.closest("#btn-trigger-devils")) {
      RUN.pendingEvent = window.MVLife.Endgame.buildDataAndDevilsEvent(RUN);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    if (e.target.closest("#btn-gen-legend-card") && popupEl && popupBody) {
      const dataUrl = await window.MVLife.Endgame.generateLegendCardDataUrl(RUN);
      popupBody.innerHTML =
        '<span class="beta-badge">CARD DA LENDA • PRONTO PARA O DISCORD</span>' +
        '<h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:8px 0 8px;">📸 ' + RUN.name + '</h3>' +
        '<img src="' + dataUrl + '" style="width:100%;border-radius:10px;border:1px solid var(--gold);margin-bottom:10px;" />' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<a href="' + dataUrl + '" download="card-lenda-' + String(RUN.name || "mv").toLowerCase().replace(/[^a-z0-9]+/g, "-") + '.png" class="btn btn-green" style="flex:1;text-align:center;text-decoration:none;">⬇ Baixar PNG para Discord</a>' +
          '<button type="button" id="btn-close-card" class="btn">Fechar</button>' +
        '</div>';
      popupEl.classList.remove("hidden");
      return;
    }

    if (e.target.closest("#btn-close-card")) {
      popupEl?.classList.add("hidden");
      return;
    }
  });

  // mv-pack-final-wired
  function openCorpseLootModal(corpseId, isImmediateKill = false) {
    if (!RUN || !popupEl || !popupBody || !window.MVLife?.Endgame) return;
    if (!window.MVLife.Run.canLootCorpse(RUN, isImmediateKill)) {
      alert("Saquear um cadáver exige uma ação disponível no período atual.");
      return;
    }
    const eg = window.MVLife.Endgame.ensureEndgameState(RUN);
    const c = (eg.corpses || []).find((x) => x.id === corpseId);
    if (!c) return;
    if (!isImmediateKill && c.zone !== RUN.currentZone) {
      alert("Você precisa estar em " + c.zone + " para vasculhar o cadáver de " + c.name + ".");
      return;
    }
    const items = Array.isArray(c.items) ? c.items : [];
    const cap = window.MVLife.Endgame.getItemCap(RUN.potential);
    if (c.looted || !items.length) {
      if (!c.looted) {
        c.looted = true;
        eg.pendingKillLoot = null;
        window.MVLife.Run.consumeCorpseLootPeriod(RUN, isImmediateKill);
      }
      window.MVLife.Run.saveRun(RUN);
      popupBody.innerHTML =
        '<span class="beta-badge">CADÁVER EM ' + c.zone + '</span>' +
        '<h3 style="font-family:Orbitron,sans-serif;color:#fda4af;margin:8px 0 6px;">💀 ' + c.name + '</h3>' +
        '<p style="font-size:13px;color:#94a3b8;margin-bottom:12px;">Você vasculhou o corpo, mas ele está <b>sem itens</b> úteis.</p>' +
        '<button type="button" id="btn-close-corpse" class="btn" style="width:100%;">Fechar</button>';
      popupEl.classList.remove("hidden");
      return;
    }
    const itemBtns = items.map((it, idx) =>
      '<button type="button" class="choice-btn" data-take-corpse-item="' + c.id + ':' + idx + '" data-immediate-loot="' + (isImmediateKill ? "1" : "0") + '">' +
        '<span class="choice-num">' + (idx + 1) + '</span>' +
        '<div style="flex:1;"><div><b>' + (it.icon || "🎒") + ' ' + it.name + '</b> (Rank ' + (it.rarity || "A") + ')</div><small style="color:#cbd5e1;">' + (it.desc || "") + '</small></div>' +
      '</button>'
    ).join("");
    popupBody.innerHTML =
      '<span class="beta-badge">' + (isImmediateKill ? "ABATE CONFIRMADO • SAQUE IMEDIATO" : ("CADÁVER EM " + c.zone)) + '</span>' +
      '<h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:8px 0 6px;">💀 Saquear ' + c.name + ' (Slots: ' + (RUN.acquiredItems || []).length + '/' + cap + ')</h3>' +
      '<p style="font-size:12px;color:var(--text-soft);margin-bottom:10px;">Escolha 1 item para levar (se estiver lotado, você poderá trocar por um item atual):</p>' +
      '<div style="display:flex;flex-direction:column;gap:7px;">' + itemBtns + '</div>' +
      '<button type="button" id="btn-close-corpse" class="btn" style="margin-top:10px;width:100%;">Deixar no Corpo</button>';
    popupEl.classList.remove("hidden");
  }

  // Verifica após renderRunStage se há saque imediato pendente de um abate
  const _origRenderRunStage = renderRunStage;
  renderRunStage = function() {
    _origRenderRunStage();
    if (RUN?.endgame?.pendingKillLoot && RUN.phase === "adventure_day") {
      const pk = RUN.endgame.pendingKillLoot;
      RUN.endgame.pendingKillLoot = null;
      openCorpseLootModal(pk.corpseId, true);
    }
  };

  function setSimProgress(show, pctVal = 0, lbl = "") {
    const w = document.getElementById("sim-progress-wrap");
    const b = document.getElementById("sim-progress-bar");
    const p = document.getElementById("sim-progress-pct");
    const l = document.getElementById("sim-progress-lbl");
    if (w) w.style.display = show ? "block" : "none";
    if (b) b.style.width = pctVal + "%";
    if (p) p.textContent = pctVal + "%";
    if (l && lbl) l.textContent = lbl;
  }

  document.getElementById("btn-sim-200-lives")?.addEventListener("click", async () => {
    const out = document.getElementById("sim-report");
    if (!out) return;
    setSimProgress(true, 2, "Iniciando Teste Bruto: 200 Vidas...");
    out.value = "⏳ Simulando 200 vidas completas (Pacotes A → Final)...";
    out.value = await window.MVLife.BulkSim.runBulkLifeAnalysis(
      { rules, eventsData, namesData, liveSync: LIVE_SYNC, areasData, expansionData }, 200,
      (pv, lbl) => setSimProgress(true, pv, lbl)
    );
    setTimeout(() => setSimProgress(false), 1200);
  });

  document.getElementById("btn-sim-100-wars")?.addEventListener("click", async () => {
    const out = document.getElementById("sim-report");
    if (!out) return;
    setSimProgress(true, 2, "Iniciando Teste Bruto: 100 Guerras v2...");
    out.value = "⏳ Simulando 100 Guerras v2 com IA Tática...";
    out.value = await window.MVLife.BulkSim.runBulkWarAnalysis(
      { rules, eventsData, namesData, liveSync: LIVE_SYNC, areasData, expansionData }, 100,
      (pv, lbl) => setSimProgress(true, pv, lbl)
    );
    setTimeout(() => setSimProgress(false), 1200);
  });

  document.getElementById("btn-sim-1run-v2")?.addEventListener("click", async () => {
    const out = document.getElementById("sim-report");
    if (out) { out.value = "⏳ Simulando 1 Run completa v3.0 (Ciclos + Loja Pré-Lobby + Guerra 14d)..."; out.value = await window.MVLife.BulkSim.runSingleFullRunDetailed({ rules, eventsData, namesData, liveSync: LIVE_SYNC, areasData, expansionData }); }
  });
  document.getElementById("btn-sim-7x7-v2")?.addEventListener("click", async () => {
    const out = document.getElementById("sim-report");
    if (out) { out.value = "⏳ Executando Torneio 7x7 das Classes com IA Tática..."; out.value = await window.MVLife.BulkSim.runClassTournament7x7({ rules, expansionData }); }
  });
  
  document.getElementById("btn-sim-bal-skills")?.addEventListener("click", async () => {
    const out = document.getElementById("sim-report");
    if (!out) return;
    setSimProgress(true, 10, "Auditando todas as Ativas e Passivas...");
    out.value = "⏳ Testando balanceamento de todas as Habilidades (Ativas & Passivas)...";
    out.value = await window.MVLife.BulkSim.runSkillBalanceAudit({ rules, expansionData }, (pv, lbl) => setSimProgress(true, pv, lbl));
    setTimeout(() => setSimProgress(false), 1000);
  });
  document.getElementById("btn-sim-bal-items")?.addEventListener("click", async () => {
    const out = document.getElementById("sim-report");
    if (!out) return;
    setSimProgress(true, 10, "Auditando todos os Itens no estoque...");
    out.value = "⏳ Testando balanceamento de todos os Itens no Estoque...";
    out.value = await window.MVLife.BulkSim.runItemBalanceAudit({ rules, expansionData }, (pv, lbl) => setSimProgress(true, pv, lbl));
    setTimeout(() => setSimProgress(false), 1000);
  });
  document.getElementById("btn-sim-bal-quests")?.addEventListener("click", async () => {
    const out = document.getElementById("sim-report");
    if (!out) return;
    out.value = await window.MVLife.BulkSim.runQuestBalanceAudit({ rules, expansionData });
  });

  document.getElementById("btn-sim-audit-all")?.addEventListener("click", async () => {
    const out = document.getElementById("sim-report");
    if (out) out.value = await window.MVLife.BulkSim.runSystemsSmokeAudit({ rules, expansionData });
  });

  document.addEventListener("click", (e) => {
    const openC = e.target.closest("[data-open-corpse]");
    if (openC && RUN) { openCorpseLootModal(openC.dataset.openCorpse, false); return; }

    const takeC = e.target.closest("[data-take-corpse-item]");
    if (takeC && RUN && window.MVLife?.Endgame) {
      const isImmediateKill = takeC.dataset.immediateLoot === "1";
      if (!window.MVLife.Run.canLootCorpse(RUN, isImmediateKill)) { alert("Saquear um cadáver exige uma ação disponível no período atual."); return; }
      const [cid, idxStr] = takeC.dataset.takeCorpseItem.split(":");
      const res = window.MVLife.Endgame.lootCorpse(RUN, cid, Number(idxStr) || 0);
      if (res.needSwapModal) {
        const eg = window.MVLife.Endgame.ensureEndgameState(RUN);
        if (eg.pendingSwapItem) eg.pendingSwapItem.isImmediateKill = isImmediateKill;
        openItemSwapModal();
        return;
      }
      if (!res.ok && !res.emptyCorpse) { alert(res.msg); return; }
      popupEl?.classList.add("hidden");
      window.MVLife.Run.consumeCorpseLootPeriod(RUN, isImmediateKill);
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      if (res.emptyCorpse) alert(res.msg);
      return;
    }

    if (e.target.closest("#btn-close-corpse")) {
      popupEl?.classList.add("hidden");
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }

    if (e.target.closest("#btn-reg-destroyer") && RUN && window.MVLife?.Endgame) {
      const entry = window.MVLife.Endgame.exportRunAsDestroyer(RUN);
      const json = JSON.stringify(entry, null, 2);
      navigator.clipboard?.writeText(json)
        .then(() => alert("💀 '" + entry.name + "' salvo localmente como Destruidor de Sistemas E JSON copiado! Mande no Discord para o Mestre adicionar ao site da mesa!"))
        .catch(() => alert("Salvo localmente! Copie este JSON para mandar ao Mestre:\n" + json));
      return;
    }
  });

  /* MASTER_HUD_WIRED */
  document.addEventListener("click", (e) => {
    const hudPlay = e.target.closest("[data-hud-play]");
    if (hudPlay && RUN?.phase === "cycles") {
      if (tlPlaying) stopTimeline(); else startTimeline();
      renderRunStage();
      return;
    }
    const hudStep = e.target.closest("[data-hud-step]");
    if (hudStep && RUN?.phase === "cycles" && !RUN.pendingEvent) {
      stopTimeline();
      RUN = window.MVLife.Run.stepCycle(RUN, RUN.activeFocus || "equilibrado", rules, eventsData, namesData, LIVE_SYNC, expansionData);
      renderRunStage();
      return;
    }
    const hudSpd = e.target.closest("[data-hud-spd]");
    if (hudSpd) {
      tlSpeed = Math.max(1, Number(hudSpd.dataset.hudSpd) || 1);
      tlElapsed = 0;
      if (tlPlaying) { stopTimeline(); startTimeline(); }
      else renderRunStage();
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-toggle-map")) {
      window._mvMapMinimized = !window._mvMapMinimized;
      renderRunStage();
      return;
    }
    const whTab = e.target.closest("[data-war-hub]");
    if (whTab) {
      window._mvWarHubTab = whTab.dataset.warHub;
      renderRunStage();
      return;
    }
  });

  // Corrige tecla Espaço para usar tlPlaying/startTimeline/stopTimeline direto!
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(document.activeElement?.tagName)) {
      if (document.getElementById("pane-run")?.classList.contains("active") && RUN?.phase === "cycles" && !RUN.pendingEvent) {
        e.preventDefault();
        if (tlPlaying) stopTimeline(); else startTimeline();
        renderRunStage();
      }
    }
  });

  /* OVERHAUL_UX_CLICKS */
  document.addEventListener("click", (e) => {
    if (e.target.closest("#btn-cb-toggle-min")) {
      window._mvCombatMinimized = !window._mvCombatMinimized;
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-close-rpop")) {
      window._mvHideRoundPop = true;
      renderRunStage();
      return;
    }
    if (e.target.closest("[data-cb-act], [data-cb-active], [data-sp-now]")) {
      window._mvHideRoundPop = false;
    }
    if (e.target.closest("#btn-cb-madness") && RUN?.activeCombat?.player) {
      const p = RUN.activeCombat.player;
      p._madnessActive = true;
      p._doubleManaRounds = 3;
      RUN.activeCombat.pendingPlayerArrow = (RUN.activeCombat.pendingPlayerArrow || 0) + 2;
      if (!Array.isArray(RUN.activeCombat.pendingPlayerEffects)) RUN.activeCombat.pendingPlayerEffects = [];
      RUN.activeCombat.pendingPlayerEffects.push({
        name: "Selo de Loucura",
        effectType: "buff",
        turns: 1,
        source: "Berserker",
        context: "Bônus ofensivo desta rodada; ataques consomem o dobro de Energia Nexus"
      });
      RUN.activeCombat.history.unshift("🔥 [SELO DE LOUCURA ATIVADO!] +2 setinhas ▲▲ ativas por 3 rodadas (ataques custam 2× Nexus)!");
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-day-hide-turn") && RUN && window.MVLife?.Intel) {
      window.MVLife.Intel.hideAndReduceExposure(RUN);
      RUN.phase = "adventure_night";
      RUN.warPeriod = "noite";
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }
  });

  /* UNLOCK_FOCUS_CLICK */
  document.addEventListener("click", (e) => {
    const fBtn = e.target.closest("[data-focus], [data-foc]");
    if (fBtn && RUN?.phase === "cycles") {
      const val = fBtn.dataset.focus || fBtn.dataset.foc;
      if (window.MVLife.Run.setRunFocus(RUN, val)) {
        window.MVLife.Run.saveRun(RUN);
        renderRunStage();
      }
    }
  });

  /* UNIFIED_WAR_HANDLERS */
  function openMiracleChoiceModal() {
    if (!popupEl || !popupBody) return;
    popupBody.innerHTML =
      '<span class="beta-badge">✨ ORIGEM: DIVINDADE • MILAGRE MANIFESTO (MV)</span>' +
      '<h3 style="font-family:Orbitron,sans-serif;color:#fef3c7;margin:8px 0;">Escolha o Efeito do Milagre (1x por Guerra)</h3>' +
      '<p style="font-size:12px;color:#94a3b8;margin-bottom:10px;">Aplica <b>▼ Fadiga Divina</b> até você descansar 100%.</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px;">' +
        '<button type="button" class="choice-btn" data-miracle-pick="restore"><span class="choice-num">1</span><div><b>💚 Restauração Divina</b><br/><small>Recupera 100% HP e 100% Nexus imediatamente.</small></div></button>' +
        '<button type="button" class="choice-btn" data-miracle-pick="smite"><span class="choice-num">2</span><div><b>⚡ Julgamento Celestial</b><br/><small>Atinge um rival vivo causando -42% HP direto.</small></div></button>' +
        '<button type="button" class="choice-btn" data-miracle-pick="feast"><span class="choice-num">3</span><div><b>👑 Bênção Absoluta</b><br/><small>Garante +2 setinhas ▲▲ no próximo combate decisivo.</small></div></button>' +
        '<button type="button" class="choice-btn" data-miracle-pick="omniscience"><span class="choice-num">4</span><div><b>👁️ Onisciência</b><br/><small>Revela esconderijos e +40% Info de 2 rivais.</small></div></button>' +
      '</div>' +
      '<button type="button" id="btn-cancel-miracle" class="btn" style="margin-top:10px;width:100%;">Cancelar</button>';
    popupEl.classList.remove("hidden");
  }

  document.addEventListener("click", (e) => {
    if (!RUN) return;
    if (e.target.closest("#btn-toggle-war-radar")) {
      window._mvWarRadarOpen = !window._mvWarRadarOpen;
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-war-origin-act") && window.MVLife?.ClassActions) {
      const res = window.MVLife.ClassActions.executeOriginAction(RUN);
      if (res.needMiracleModal) { openMiracleChoiceModal(); return; }
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.advanceWarPeriod?.(RUN);
      renderRunStage();
      return;
    }
    const mirBtn = e.target.closest("[data-miracle-pick]");
    if (mirBtn && window.MVLife?.ClassActions) {
      const res = window.MVLife.ClassActions.executeOriginAction(RUN, mirBtn.dataset.miraclePick);
      popupEl?.classList.add("hidden");
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.advanceWarPeriod?.(RUN);
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-cancel-miracle")) { popupEl?.classList.add("hidden"); return; }

    if (e.target.closest("#btn-war-class-act") && window.MVLife?.ClassActions) {
      const res = window.MVLife.ClassActions.executeClassAction(RUN);
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.advanceWarPeriod?.(RUN);
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-selo-tp") && window.MVLife?.ClassActions) {
      const targetZ = document.getElementById("sel-selo-tp")?.value;
      const res = window.MVLife.ClassActions.teleportWithSelo(RUN, targetZ);
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }
    if (e.target.closest("#btn-selo-base") && window.MVLife?.ClassActions) {
      const res = window.MVLife.ClassActions.returnToBaseWithSelo(RUN);
      if (!res.ok) { alert(res.msg); return; }
      window.MVLife.Run.saveRun(RUN);
      renderRunStage();
      return;
    }
  });

  /* WAR_BEAT_TRANSITION */
  function flashWarBeat(msg = "⏳ Avançando período...") {
    let el = document.getElementById("mv-war-beat");
    if (!el) {
      el = document.createElement("div");
      el.id = "mv-war-beat";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window._mvBeatTimer);
    window._mvBeatTimer = setTimeout(() => el.classList.remove("show"), 420);
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-day], [data-night], #btn-day-hide-turn, #btn-war-origin-act, #btn-war-class-act")) {
      flashWarBeat(RUN?.phase === "adventure_night" ? "🌌 A noite avança para a madrugada..." : "🌆 O período avança no Lobby...");
    }
  }, true);

  /* GM_SANDBOX_BRIDGE */
  function goToRunScreen() {
    if (typeof showPane === "function") showPane("run");
    else document.querySelector('[data-go="run"]')?.click();
  }
  function ensureSandboxRun(cfg = {}) {
    if (!RUN || cfg.forceNew) {
      RUN = window.MVLife.Run.createNewRun({
        name: cfg.name || "GM_Sandbox",
        originId: cfg.originId || "humano",
        classId: cfg.classId || null,
        potential: cfg.potential || "A",
        locationId: cfg.locationId || "grecia",
        rules, eventsData, namesData, liveSync: LIVE_SYNC, areasData, expansionData
      });
      RUN.stats = { arcanismo: 68, atletismo: 68, experiencia: 68, vontade: 68, amizade: 62, saude: 100, unidades: 85 };
      RUN.potentialRevealed = true;
      RUN.cycle = 10;
    }
    return RUN;
  }

  window.MVLife._GMBridge = {
    async reloadPacks() {
      try {
        const ra = await fetch("./data/quests-pack-a.json?v=" + Date.now());
        if (ra.ok) window.MVLife._PACK_A = await ra.json();
      } catch (_) {}
    },
    launchQuestTest(qId, stage = 1, kind = "web") {
      stopTimeline?.();
      ensureSandboxRun({ forceNew: !RUN || RUN.phase !== "cycles" });
      RUN.phase = "cycles";
      const qs = window.MVLife?.Quests?.ensureQuestState?.(RUN);
      if (kind === "global") {
        RUN.pendingEvent = window.MVLife.Quests.buildGlobalStepEvent(RUN, qId, Math.min(3, Math.max(1, stage)));
      } else {
        if (qs) { qs.activeId = qId; qs.stage = stage; }
        RUN.pendingEvent = window.MVLife.Quests.buildWebQuestEvent(qId, stage, RUN);
      }
      if (!RUN.pendingEvent) { alert("Etapa " + stage + " não existe para " + qId + "."); return; }
      window.MVLife.Run.saveRun(RUN);
      goToRunScreen();
      renderRunStage();
    },
    launchSpecialEvent(kind) {
      stopTimeline?.();
      if (kind === "crossroads") {
        if (!RUN || RUN.phase === "cycles") this.launchWarSandbox({ day: 3 });
        RUN.phase = "adventure_day";
        RUN.pendingEvent = window.MVLife?.WarNarrative?.buildWarCrossroadsEvent?.(RUN);
      } else {
        ensureSandboxRun({ forceNew: !RUN || RUN.phase !== "cycles" });
        RUN.phase = "cycles";
        if (kind === "hounds") RUN.pendingEvent = window.MVLife?.Endgame?.buildCpjaurHoundsEvent?.(RUN);
        if (kind === "devils") RUN.pendingEvent = window.MVLife?.Endgame?.buildDataAndDevilsEvent?.(RUN);
      }
      window.MVLife.Run.saveRun(RUN);
      goToRunScreen();
      renderRunStage();
    },
    launchWarSandbox({ originId = "humano", classId = "vanguarda", potential = "A", day = 1 } = {}) {
      stopTimeline?.();
      ensureSandboxRun({ forceNew: true, originId, potential });
      window.MVLife.Run.enterAdventure(RUN, rules, eventsData, namesData, LIVE_SYNC, classId, areasData);
      window.MVLife.Run.startDay1FromTutorial(RUN);
      RUN.day = Math.max(1, Math.min(14, Number(day) || 1));
      RUN.phase = "adventure_day";
      RUN.warPeriod = "manha";
      window.MVLife.Run.saveRun(RUN);
      goToRunScreen();
      renderRunStage();
    },
    launchCombatTest(mode) {
      stopTimeline?.();
      if (!RUN || RUN.phase === "cycles" || !RUN.fighter) {
        this.launchWarSandbox({ day: 3 });
      }
      if (mode === "pvp") {
        const rv = (RUN.rivals || []).find((r) => r.alive) || RUN.rivals?.[0];
        if (!rv) return;
        rv.hideoutFound = true; rv.areaId = RUN.currentAreaId; rv.zone = RUN.currentZone;
        RUN.phase = "adventure_night";
        window.MVLife.Run.doNightAction(RUN, "cacar", 0);
      } else if (mode === "miniboss" || mode === "boss") {
        window.MVLife?.PvE?.ensurePveState?.(RUN);
        if (mode === "miniboss" && RUN.pveWorld?.miniBoss) { RUN.pveWorld.miniBoss.alive = true; RUN.pveWorld.miniBoss.zone = RUN.currentZone; }
        if (mode === "boss" && RUN.pveWorld?.boss) { RUN.pveWorld.boss.alive = true; RUN.pveWorld.boss.zone = RUN.currentZone; }
        const res = window.MVLife.PvE.startPveEncounter(RUN, mode, { withTeam: false });
        if (!res.ok) alert(res.msg);
      } else if (mode === "jewel") {
        window.MVLife.Endgame.initWarJewels?.(RUN);
        const eg = window.MVLife.Endgame.ensureEndgameState(RUN);
        const jm = (eg.jewelsMap || [])[0];
        if (!jm) { alert("Nenhuma joia inicializada."); return; }
        if (jm) { jm.zone = RUN.currentZone; jm.discovered = true; jm.claimed = false; jm.lost = false; jm.despawned = false; }
        window.MVLife.Endgame.startJewelMicroStep(RUN, jm.id);
      }
      window.MVLife.Run.saveRun(RUN);
      goToRunScreen();
      renderRunStage();
    }
  };
})();

// Listener desacoplado do SystemEffects (v2.10.5)
window.addEventListener("mv:system-effect-applied", () => {
  try { if (typeof renderRunStage === "function") renderRunStage(); } catch (_) {}
});
