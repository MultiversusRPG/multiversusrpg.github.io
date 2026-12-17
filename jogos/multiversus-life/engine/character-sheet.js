window.MVLife = window.MVLife || {};

window.MVLife.CharacterSheet = (() => {
  function xpNeededForLevel(lvl) {
    return 95 + (Math.max(1, Number(lvl) || 1) - 1) * 75;
  }

  function ensureProgression(state) {
    if (!state) return;
    if (!Number.isFinite(Number(state.lobbyLevel)) || state.lobbyLevel < 1) state.lobbyLevel = 1;
    if (!Number.isFinite(Number(state.lobbyXp)) || state.lobbyXp < 0) state.lobbyXp = 0;
    if (!Number.isFinite(Number(state.pendingLevelUps)) || state.pendingLevelUps < 0) state.pendingLevelUps = 0;
    state.lobbyXpNext = xpNeededForLevel(state.lobbyLevel);
  }

  // Concede XP real na mesma curva do PvE, funcionando fora e dentro do Lobby
  function awardRunXp(state, amount, reason = "") {
    if (!state || !Number.isFinite(Number(amount)) || amount <= 0) return { leveledUp: false, levelsGained: 0 };
    ensureProgression(state);
    state.lobbyXp += Math.round(amount);
    let gained = 0;
    while (state.lobbyXp >= xpNeededForLevel(state.lobbyLevel)) {
      state.lobbyXp -= xpNeededForLevel(state.lobbyLevel);
      state.lobbyLevel += 1;
      state.pendingLevelUps += 1;
      state.lobbyXpNext = xpNeededForLevel(state.lobbyLevel);
      gained += 1;
    }
    if (gained > 0) {
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: state.phase === "cycles" ? `Ano ${state.cycle || 1}` : `Dia ${state.day || 1}`,
        text: `🌟 [SUBIU DE NÍVEL • Nv.${state.lobbyLevel}] ${reason ? reason + " — " : ""}Abra sua Ficha para distribuir a evolução!`,
        chips: [`Nível ${state.lobbyLevel}`, "Evolução Disponível"]
      });
      window.MVLife?.Epilogue?.showToast?.(`🌟 Nível ${state.lobbyLevel} alcançado! Abra a Ficha para evoluir.`, true);
    }
    return { leveledUp: gained > 0, levelsGained: gained };
  }

  // Recuperação gradual entre anos/ciclos após lutas e ferimentos
  function recoverBetweenCycles(state, focusId = "equilibrado") {
    if (!state) return;
    state.stats = state.stats || {};
    const curHealth = Number(state.stats.saude ?? 80);
    const healHealth = focusId === "descansar" ? 16 : (focusId === "equilibrado" ? 8 : 5);
    if (curHealth < 100) {
      state.stats.saude = Math.min(100, curHealth + healHealth);
    }
    if (state.fighter) {
      const hpMax = Number(state.fighter.hpMax || 100);
      const nxMax = Number(state.fighter.nexusMax || 50);
      const hpPct = focusId === "descansar" ? 0.35 : 0.22;
      const nxPct = focusId === "treino_magico" || focusId === "descansar" ? 0.40 : 0.25;
      state.fighter.hp = Math.min(hpMax, Math.round((state.fighter.hp ?? hpMax) + hpMax * hpPct));
      state.fighter.nexus = Math.min(nxMax, Math.round((state.fighter.nexus ?? nxMax) + nxMax * nxPct));
    }
  }

  // Aplica 1 Level Up pendente direto pela Ficha (funciona fora e dentro do Lobby)
  function applyQuickLevelUp(state, focusStat = "vontade", upgradeSkillId = "") {
    ensureProgression(state);
    if ((state.pendingLevelUps || 0) <= 0) return { ok: false, msg: "Nenhum ponto de Level Up pendente." };

    state.pendingLevelUps -= 1;
    state.stats = state.stats || {};
    const validStats = ["arcanismo", "atletismo", "experiencia", "vontade", "amizade"];
    const statKey = validStats.includes(focusStat) ? focusStat : "vontade";
    state.stats[statKey] = (state.stats[statKey] || 0) + 6;
    state.stats.saude = Math.min(100, (state.stats.saude || 70) + 12);

    // Aplica evolução direta no Fighter (se já existir) e acumula bônus de nível
    state.levelUpBonuses = state.levelUpBonuses || { pg: 0, hp: 0, nx: 0, def: 0 };
    state.levelUpBonuses.pg += 4;
    state.levelUpBonuses.hp += 18;
    state.levelUpBonuses.nx += 8;
    state.levelUpBonuses.def += 1;

    if (state.fighter) {
      state.fighter.hpMax = (state.fighter.hpMax || 100) + 18;
      state.fighter.hp = Math.min(state.fighter.hpMax, (state.fighter.hp || 100) + 28);
      state.fighter.nexusMax = (state.fighter.nexusMax || 50) + 8;
      state.fighter.nexus = Math.min(state.fighter.nexusMax, (state.fighter.nexus || 50) + 14);
      state.fighter.pg = (state.fighter.pg || 50) + 4;
      state.fighter.def = (state.fighter.def || 6) + 1;
    }

    let skillNote = "";
    if (upgradeSkillId) {
      const rankOrder = ["C", "C+", "B", "B+", "A", "A+", "S", "S+", "SS", "MV"];
      const allSkills = [...(state.acquiredActives || []), ...(state.acquiredPassives || []), ...(state.fighter?.actives || []), ...(state.fighter?.passives || [])];
      const sk = allSkills.find((x) => x && x.id === upgradeSkillId);
      if (sk) {
        const curRk = String(sk.rank || sk.rarity || "B").toUpperCase();
        const idx = rankOrder.indexOf(curRk);
        if (idx >= 0 && idx < rankOrder.length - 1) {
          const nextRk = rankOrder[idx + 1];
          sk.rank = nextRk;
          sk.rarity = nextRk;
          if (sk.bonusPg) sk.bonusPg = Math.round(sk.bonusPg * 1.15) + 2;
          if (sk.pgBonus) sk.pgBonus = Math.round(sk.pgBonus * 1.15) + 2;
          skillNote = ` • Técnica evoluída: ${sk.name} (${curRk} → ${nextRk})`;
        }
      }
    }

    const msg = `🌟 Nível ${state.lobbyLevel} consolidado! +${6} ${statKey.toUpperCase()}, +18 HP Máx, +8 NX Máx, +4 PG${skillNote}.`;
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function resizeImageFileToDataUrl(file, cb) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 420;
        const scale = Math.min(1, maxW / (img.width || maxW));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round((img.width || maxW) * scale);
        canvas.height = Math.round((img.height || 600) * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        cb(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => cb(reader.result);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function openSheetModal(state, initialTab = "sheet") {
    if (!state) return;
    ensureProgression(state);
    const old = document.getElementById("mv-char-sheet-modal");
    if (old) old.remove();

    const s = state.stats || {};
    const f = state.fighter || null;
    const hpCur = f ? Math.max(0, Math.round(f.hp ?? f.hpMax ?? 100)) : Math.max(0, Math.round(s.saude ?? 80));
    const hpMax = f ? Math.max(1, Math.round(f.hpMax ?? 100)) : 100;
    const nxCur = f ? Math.max(0, Math.round(f.nexus ?? f.nexusMax ?? 50)) : Math.round((s.arcanismo || 20) * 0.8 + 20);
    const nxMax = f ? Math.max(1, Math.round(f.nexusMax ?? 50)) : Math.max(nxCur, Math.round((s.arcanismo || 20) * 0.8 + 20));
    const xpCur = Number(state.lobbyXp || 0);
    const xpNeed = xpNeededForLevel(state.lobbyLevel || 1);
    const lvl = Number(state.lobbyLevel || 1);
    const pendLvl = Number(state.pendingLevelUps || 0);

    const hpPct = Math.min(100, Math.max(0, Math.round((hpCur / hpMax) * 100)));
    const nxPct = Math.min(100, Math.max(0, Math.round((nxCur / nxMax) * 100)));
    const xpPct = Math.min(100, Math.max(0, Math.round((xpCur / Math.max(1, xpNeed)) * 100)));

    const portraitUrl = state.fullBodyUrl || state.avatarUrl || "";
    const ep = state?.worldPulse?.activeEpithet;
    const bgTitle = state?.prologue?.profile?.backgroundTitle || "";
    const estPg = f?.pg ? Math.round(f.pg) : Math.round(24 + ((s.arcanismo || 0) + (s.atletismo || 0) + (s.vontade || 0)) * 0.25 + (state.levelUpBonuses?.pg || 0));
    const estDef = f?.def != null ? Math.round(f.def) : Math.round(4 + (s.atletismo || 0) * 0.08 + (state.levelUpBonuses?.def || 0));

    const items = state.acquiredItems || f?.items || [];
    const actives = state.acquiredActives || f?.actives || [];
    const passives = state.acquiredPassives || f?.passives || [];
    const getNxCost = (sk) => window.MVLife?.CombatCore?.getSkillNxCost ? window.MVLife.CombatCore.getSkillNxCost(sk, state) : (sk.nexusCost || sk.cost || 8);

    const statBar = (label, val, color, max = 120) => {
      const pct = Math.min(100, Math.round(((Number(val) || 0) / max) * 100));
      return `<div style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;"><span style="color:#cbd5e1;">${label}</span><b style="color:${color};">${Math.round(val || 0)}</b></div>
        <div style="height:6px;background:rgba(148,163,184,0.16);border-radius:999px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:${color};border-radius:999px;"></div></div>
      </div>`;
    };

    const temps = state.temperament || {};
    const tempPill = (icon, name, val, color) => `<div style="background:rgba(15,23,42,0.7);border:1px solid ${color}44;border-radius:8px;padding:6px 8px;display:flex;justify-content:space-between;font-size:11.5px;"><span>${icon} ${name}</span><b style="color:${color};">${val || 0}</b></div>`;

    const badge = (txt, bg, col) => `<span style="font-size:10px;padding:1px 6px;border-radius:6px;background:${bg};color:${col};font-weight:700;">${txt}</span>`;
    const itemsHtml = items.length
      ? items.map((it) => {
          const pills = [];
          if (Number(it.pgBonus ?? it.pg) > 0) pills.push(badge(`+${Number(it.pgBonus ?? it.pg)} PG`, "rgba(250,204,21,0.16)", "#fde68a"));
          if (Number(it.defBonus ?? it.def) > 0) pills.push(badge(`+${Number(it.defBonus ?? it.def)} Def`, "rgba(56,189,248,0.16)", "#7dd3fc"));
          if (Number(it.hpBonus ?? it.hp) > 0) pills.push(badge(`+${Number(it.hpBonus ?? it.hp)} HP`, "rgba(34,197,94,0.16)", "#86efac"));
          if (Number(it.nxBonus ?? it.nx) > 0) pills.push(badge(`+${Number(it.nxBonus ?? it.nx)} NX`, "rgba(192,132,252,0.16)", "#d8b4fe"));
          return `<div style="padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.22);margin-bottom:7px;">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;"><b style="color:#f8fafc;">${it.icon || "🎒"} ${it.name}</b><span style="font-size:10px;padding:1px 6px;border-radius:6px;background:rgba(250,204,21,0.16);color:#fde68a;">${it.rarity || it.rank || "B"}</span></div>
            ${pills.length ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">${pills.join("")}</div>` : ""}
            ${it.effectText ? `<div style="font-size:11px;color:#7dd3fc;margin-top:4px;line-height:1.4;">✨ ${it.effectText}</div>` : (it.desc ? `<div style="font-size:11px;color:#94a3b8;margin-top:4px;line-height:1.4;">${it.desc}</div>` : "")}
          </div>`;
        }).join("")
      : '<div style="font-size:12px;color:#64748b;">Nenhum item equipado ainda.</div>';

    const activesHtml = actives.length
      ? actives.map((sk) => `<div style="padding:7px 9px;border-radius:8px;background:rgba(15,23,42,0.68);border:1px solid rgba(56,189,248,0.28);margin-bottom:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;"><b style="color:#7dd3fc;">⚡ ${sk.name}</b><span style="font-size:10.5px;color:#fde68a;">${sk.rank || sk.rarity || "B"} • ${getNxCost(sk)} NX</span></div>
          ${sk.desc ? `<div style="font-size:11px;color:#94a3b8;margin-top:3px;line-height:1.4;">${sk.desc}</div>` : ""}
        </div>`).join("")
      : '<div style="font-size:12px;color:#64748b;">Nenhuma habilidade ativa aprendida.</div>';

    const passivesHtml = passives.length
      ? passives.map((sk) => `<div style="padding:7px 9px;border-radius:8px;background:rgba(15,23,42,0.68);border:1px solid rgba(192,132,252,0.28);margin-bottom:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;"><b style="color:#d8b4fe;">✨ ${sk.name}</b><span style="font-size:10.5px;color:#cbd5e1;">${sk.rank || sk.rarity || "B"}</span></div>
          ${sk.desc ? `<div style="font-size:11px;color:#94a3b8;margin-top:3px;line-height:1.4;">${sk.desc}</div>` : ""}
        </div>`).join("")
      : '<div style="font-size:12px;color:#64748b;">Nenhuma passiva registrada.</div>';

    // Conteúdo da Aba Diário (Full Interpretativo)
    const diaryInnerHtml = window.MVLife?.LivingWorld?.buildDiaryInnerHtml
      ? window.MVLife.LivingWorld.buildDiaryInnerHtml(state)
      : '<p style="color:#94a3b8;">Diário indisponível.</p>';

    // Painel inline de Level Up quando houver pontos pendentes
    const upgradableSkills = [...actives, ...passives].filter((sk) => sk && sk.id && String(sk.rank || sk.rarity || "B").toUpperCase() !== "MV");
    const lvlUpPanelHtml = pendLvl > 0 ? `
      <div id="cs-lvlup-panel" style="display:none;margin:12px 0;padding:14px;border-radius:12px;background:linear-gradient(135deg,rgba(234,179,8,0.16),rgba(15,23,42,0.92));border:1px solid rgba(250,204,21,0.55);">
        <div style="font-weight:700;color:#fde68a;font-size:13.5px;margin-bottom:8px;">🌟 Evolução de Nível Disponível (${pendLvl} ponto${pendLvl > 1 ? "s" : ""})</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:10px;">
          <label style="font-size:12px;color:#e2e8f0;">1. Foco do Treino (+6 Atributo)
            <select id="cs-lvl-stat" style="width:100%;margin-top:4px;padding:6px 8px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;">
              <option value="arcanismo">✨ Arcanismo (+6)</option>
              <option value="atletismo">⚔️ Atletismo (+6)</option>
              <option value="experiencia">🧠 Experiência (+6)</option>
              <option value="vontade" selected>🛡️ Vontade (+6)</option>
              <option value="amizade">💬 Amizade (+6)</option>
            </select>
          </label>
          <label style="font-size:12px;color:#e2e8f0;">2. Evoluir Técnica (+1 Rank até MV)
            <select id="cs-lvl-skill" style="width:100%;margin-top:4px;padding:6px 8px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;">
              <option value="">(Opcional — focar nos atributos)</option>
              ${upgradableSkills.map((sk) => `<option value="${sk.id}">${sk.name} (${sk.rank || sk.rarity || "B"})</option>`).join("")}
            </select>
          </label>
        </div>
        <button type="button" id="cs-confirm-lvlup" class="btn btn-green" style="width:100%;">✔ Confirmar Evolução (+18 HP, +8 NX, +4 PG)</button>
      </div>` : "";

    const modal = document.createElement("div");
    modal.id = "mv-char-sheet-modal";
    modal.style.cssText = "position:fixed;inset:0;z-index:10080;background:rgba(5,8,16,0.92);display:flex;align-items:center;justify-content:center;padding:14px;backdrop-filter:blur(4px);";
    modal.innerHTML = `
      <div style="max-width:1060px;width:100%;max-height:92vh;overflow:auto;background:linear-gradient(180deg,#0f172a,#090d1a);border:1px solid rgba(148,163,184,0.28);border-radius:16px;padding:20px 22px;color:#f8fafc;box-shadow:0 24px 60px rgba(0,0,0,0.65);">
        <!-- TOPO ESTILO JOGO: IDENTIDADE + BARRAS HP / MANA / XP -->
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:14px;border-bottom:1px solid rgba(148,163,184,0.18);">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 style="margin:0;font-family:Orbitron,sans-serif;font-size:20px;color:#fef3c7;">${state.name || "Viajante"}</h2>
              <span style="font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.4);color:#7dd3fc;font-weight:700;">NV. ${lvl}</span>
              <span style="font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(148,163,184,0.14);color:#cbd5e1;">${String(state.originId || "humano").toUpperCase()} • ${String(state.classId || "estrategista").toUpperCase()} • POT ${state.potential || "B"}</span>
              ${ep ? `<span style="font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(250,204,21,0.16);border:1px solid rgba(250,204,21,0.4);color:#fde68a;">${ep.icon} ${ep.title}</span>` : ""}
            </div>
            ${bgTitle ? `<div style="font-size:12px;color:#94a3b8;margin-top:4px;">${bgTitle} • ${state.age || state.cycle || 1} anos • 💰 ${Math.round(s.unidades || 0)} Uni</div>` : `<div style="font-size:12px;color:#94a3b8;margin-top:4px;">${state.age || state.cycle || 1} anos • 💰 ${Math.round(s.unidades || 0)} Uni</div>`}
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            ${pendLvl > 0 ? `<button type="button" id="cs-toggle-lvlup" class="btn btn-green" style="font-weight:700;">🌟 Subir Nível (${pendLvl})</button>` : ""}
            <button type="button" id="cs-tab-sheet" class="btn ${initialTab === "sheet" ? "btn-cyan" : ""}" style="padding:7px 13px;">⚔️ Ficha</button>
            <button type="button" id="cs-tab-diary" class="btn ${initialTab === "diary" ? "btn-cyan" : ""}" style="padding:7px 13px;">📖 Diário</button>
            <button type="button" id="cs-close" class="btn" style="padding:7px 12px;">✕</button>
          </div>
        </div>

        <!-- BARRAS DE VIDA, MANA (NX) E XP -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:14px 0;">
          <div style="background:rgba(15,23,42,0.75);border:1px solid rgba(34,197,94,0.3);border-radius:10px;padding:9px 12px;">
            <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:5px;"><span style="color:#86efac;font-weight:700;">❤️ VIDA ${f ? "(COMBATE)" : "(SAÚDE)"}</span><b>${hpCur} / ${hpMax}</b></div>
            <div style="height:8px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;"><div style="width:${hpPct}%;height:100%;background:linear-gradient(90deg,#16a34a,#4ade80);"></div></div>
          </div>
          <div style="background:rgba(15,23,42,0.75);border:1px solid rgba(56,189,248,0.3);border-radius:10px;padding:9px 12px;">
            <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:5px;"><span style="color:#7dd3fc;font-weight:700;">⚡ MANA / NEXUS</span><b>${nxCur} / ${nxMax} NX</b></div>
            <div style="height:8px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;"><div style="width:${nxPct}%;height:100%;background:linear-gradient(90deg,#0284c7,#38bdf8);"></div></div>
          </div>
          <div style="background:rgba(15,23,42,0.75);border:1px solid rgba(250,204,21,0.3);border-radius:10px;padding:9px 12px;">
            <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:5px;"><span style="color:#fde68a;font-weight:700;">🌟 EXPERIÊNCIA • NV.${lvl}</span><b>${xpCur} / ${xpNeed} XP</b></div>
            <div style="height:8px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;"><div style="width:${xpPct}%;height:100%;background:linear-gradient(90deg,#eab308,#fde047);"></div></div>
          </div>
        </div>

        ${lvlUpPanelHtml}

        <!-- ABA 1: FICHA 3 COLUNAS -->
        <div id="cs-pane-sheet" style="display:${initialTab === "sheet" ? "grid" : "none"};grid-template-columns:minmax(220px,260px) minmax(240px,1fr) minmax(260px,1.15fr);gap:16px;align-items:start;">
          <!-- COLUNA 1: FOTO CORPO INTEIRO -->
          <div style="background:rgba(15,23,42,0.68);border:1px solid rgba(148,163,184,0.2);border-radius:12px;padding:12px;text-align:center;">
            <div style="width:100%;aspect-ratio:3/4;border-radius:10px;overflow:hidden;background:radial-gradient(circle at top,#1e293b,#0b1120);border:1px solid rgba(250,204,21,0.3);display:flex;align-items:center;justify-content:center;margin-bottom:10px;">
              ${portraitUrl
                ? `<img id="cs-portrait-img" src="${portraitUrl}" style="width:100%;height:100%;object-fit:cover;object-position:top center;" onerror="this.style.display='none'" />`
                : '<div style="padding:18px;color:#64748b;font-size:12px;">Sem imagem de corpo inteiro.<br/>Adicione uma foto abaixo!</div>'}
            </div>
            <div style="display:flex;gap:6px;justify-content:center;">
              <button type="button" id="cs-btn-photo-url" class="btn" style="font-size:11px;padding:5px 8px;flex:1;">🔗 URL</button>
              <label class="btn" style="font-size:11px;padding:5px 8px;flex:1;cursor:pointer;text-align:center;">📁 Enviar<input id="cs-input-photo-file" type="file" accept="image/*" style="display:none;" /></label>
            </div>
            <div style="display:flex;justify-content:space-around;margin-top:12px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.14);font-size:12px;">
              <div><small style="color:#94a3b8;display:block;">PG EST.</small><b style="color:#fde68a;font-size:15px;">${estPg}</b></div>
              <div><small style="color:#94a3b8;display:block;">DEFESA</small><b style="color:#7dd3fc;font-size:15px;">${estDef}</b></div>
              <div><small style="color:#94a3b8;display:block;">CARTAZ</small><b style="color:#fda4af;font-size:13px;">${Math.round((state.endgame?.bounty || 0) / 1000)}K</b></div>
            </div>
          </div>

          <!-- COLUNA 2: ATRIBUTOS & TEMPERAMENTOS -->
          <div style="background:rgba(15,23,42,0.68);border:1px solid rgba(148,163,184,0.2);border-radius:12px;padding:14px;">
            <div style="font-size:11.5px;letter-spacing:.08em;color:#7dd3fc;font-weight:700;margin-bottom:10px;">📊 ATRIBUTOS DO PERSONAGEM</div>
            ${statBar("✨ Arcanismo", s.arcanismo, "#c084fc")}
            ${statBar("⚔️ Atletismo", s.atletismo, "#f87171")}
            ${statBar("🧠 Experiência", s.experiencia, "#38bdf8")}
            ${statBar("🛡️ Vontade", s.vontade, "#facc15")}
            ${statBar("💬 Amizade", s.amizade, "#f472b6")}

            <div style="font-size:11.5px;letter-spacing:.08em;color:#fde68a;font-weight:700;margin:14px 0 8px;">🧭 TEMPERAMENTO &amp; ÍNDOLE</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              ${tempPill("🔥", "Obsessão", temps.obsessao, "#f87171")}
              ${tempPill("👑", "Ambição", temps.ambicao, "#facc15")}
              ${tempPill("⚖️", "Justiça", temps.justica, "#38bdf8")}
              ${tempPill("🕊️", "Compaixão", temps.compaixao, "#4ade80")}
            </div>
          </div>

          <!-- COLUNA 3: ITENS, ATIVAS E PASSIVAS -->
          <div style="background:rgba(15,23,42,0.68);border:1px solid rgba(148,163,184,0.2);border-radius:12px;padding:14px;max-height:540px;overflow:auto;">
            <div style="font-size:11.5px;letter-spacing:.08em;color:#fde68a;font-weight:700;margin-bottom:8px;">🎒 ITENS EQUIPADOS (${items.length})</div>
            ${itemsHtml}
            <div style="font-size:11.5px;letter-spacing:.08em;color:#7dd3fc;font-weight:700;margin:12px 0 8px;">⚡ HABILIDADES ATIVAS (${actives.length})</div>
            ${activesHtml}
            <div style="font-size:11.5px;letter-spacing:.08em;color:#d8b4fe;font-weight:700;margin:12px 0 8px;">✨ PASSIVAS (${passives.length})</div>
            ${passivesHtml}
          </div>
        </div>

        <!-- ABA 2: DIÁRIO FULL INTERPRETATIVO -->
        <div id="cs-pane-diary" style="display:${initialTab === "diary" ? "block" : "none"};padding:4px 2px;">
          ${diaryInnerHtml}
        </div>
      </div>`;

    document.body.appendChild(modal);

    modal.querySelector("#cs-close")?.addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (ev) => { if (ev.target === modal) modal.remove(); });

    const paneSheet = modal.querySelector("#cs-pane-sheet");
    const paneDiary = modal.querySelector("#cs-pane-diary");
    const tabSheet = modal.querySelector("#cs-tab-sheet");
    const tabDiary = modal.querySelector("#cs-tab-diary");

    tabSheet?.addEventListener("click", () => {
      paneSheet.style.display = "grid"; paneDiary.style.display = "none";
      tabSheet.classList.add("btn-cyan"); tabDiary.classList.remove("btn-cyan");
    });
    tabDiary?.addEventListener("click", () => {
      paneSheet.style.display = "none"; paneDiary.style.display = "block";
      tabDiary.classList.add("btn-cyan"); tabSheet.classList.remove("btn-cyan");
    });

    modal.querySelector("#cs-toggle-lvlup")?.addEventListener("click", () => {
      const officialBtn = document.getElementById("btn-open-levelup") || document.getElementById("btn-open-lvlup");
      if (state.phase !== "cycles" && officialBtn) {
        modal.remove();
        officialBtn.click();
        return;
      }
      const box = modal.querySelector("#cs-lvlup-panel");
      if (box) box.style.display = box.style.display === "none" ? "block" : "none";
    });

    modal.querySelector("#cs-confirm-lvlup")?.addEventListener("click", () => {
      const stKey = modal.querySelector("#cs-lvl-stat")?.value || "vontade";
      const skId = modal.querySelector("#cs-lvl-skill")?.value || "";
      const res = applyQuickLevelUp(state, stKey, skId);
      window.MVLife?.Epilogue?.showToast?.(res.msg, Boolean(res.ok));
      modal.remove();
      openSheetModal(state, "sheet");
      window.MVLife?.LivingWorld?.syncDiaryButton?.(state);
    });

    modal.querySelector("#cs-btn-photo-url")?.addEventListener("click", () => {
      const url = window.prompt("Cole a URL da imagem de corpo inteiro do personagem:", state.fullBodyUrl || state.avatarUrl || "");
      if (url === null) return;
      state.fullBodyUrl = url.trim();
      try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
      modal.remove();
      openSheetModal(state, "sheet");
    });

    modal.querySelector("#cs-input-photo-file")?.addEventListener("change", (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      resizeImageFileToDataUrl(file, (dataUrl) => {
        state.fullBodyUrl = dataUrl;
        try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
        modal.remove();
        openSheetModal(state, "sheet");
      });
    });
  }

  return { xpNeededForLevel, ensureProgression, awardRunXp, recoverBetweenCycles, applyQuickLevelUp, openSheetModal };
})();
