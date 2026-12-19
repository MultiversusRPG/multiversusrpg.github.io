(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_DIVINDADE_LOADED) return;
  window.MVLife._PACK_DIVINDADE_LOADED = true;

  let PACK = window.MVLife._PACK_DIVINDADE || null;

  const isDivine = (st) => String(st?.originId || "").toLowerCase() === "divindade";

  function resolveLocName(state) {
    const locId = state?.locationId || state?.prologue?.profile?.spawnId || "";
    const locObj = (window.MVLife?._RULES?.locations || []).find((l) => l && l.id === locId);
    return locObj?.name || state?.locationName || locId || "Dimensão X";
  }

  function addUniqueById(targetArr, items) {
    if (!Array.isArray(targetArr) || !Array.isArray(items)) return;
    const seen = new Set(targetArr.map((x) => x && x.id).filter(Boolean));
    for (const it of items) {
      if (it && it.id && !seen.has(it.id)) {
        targetArr.push(it);
        seen.add(it.id);
      }
    }
  }

  function ensureTechBattleLabels(run) {
    const fixArr = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((t) => {
        if (t && !t.battleLabel) {
          const ico = t.icon ? t.icon + " " : "✦ ";
          t.battleLabel = ico + (t.name || t.label || t.id || "Técnica");
        }
      });
    };
    fixArr(run?.techniques);
    fixArr(window.MVLife?._ARSENAL_FINAL?.freeActions);
    fixArr(window.MVLife?._EXPANSION?.animeTechniques);
  }

  function ensureDivineState(state) {
    if (!state) return null;
    state.divineState = state.divineState || {
      fe: 10,
      milestonesClaimed: [],
      clergyDoctrine: null, // "crusade" | "support" | "dominion"
      servants: [] // criaturas PvE dominadas (máx. 2)
    };
    state.divineState.milestonesClaimed = state.divineState.milestonesClaimed || [];
    state.divineState.servants = state.divineState.servants || [];
    return state.divineState;
  }

  function applyFlags(state, flags) {
    if (!state || !Array.isArray(flags) || !flags.length) return;
    state._flags = state._flags || {};
    state.eventDirector = state.eventDirector || { flags: {} };
    state.eventDirector.flags = state.eventDirector.flags || {};
    state.prologue = state.prologue || {};
    state.prologue.profile = state.prologue.profile || {};
    state.prologue.profile.tags = state.prologue.profile.tags || [];
    flags.forEach((fl) => {
      if (!fl) return;
      const key = String(fl).toLowerCase();
      state._flags[key] = true;
      state.eventDirector.flags[key] = true;
      if (!state.prologue.profile.tags.includes(fl)) state.prologue.profile.tags.push(fl);
    });
  }

  function addFaith(state, amount, reason = "") {
    if (!isDivine(state) || !amount) return;
    const ds = ensureDivineState(state);
    ds.fe = Math.max(0, Math.min(100, Number(ds.fe || 0) + Number(amount)));
    state.stats = state.stats || {};
    state.chronicle = state.chronicle || [];

    // Marcos automáticos de Fé (25 / 50 / 75)
    const milestones = [
      { req: 25, id: "fe_25", msg: "🙏 [Fé 25 • Bênção dos Primeiros Devotos] Oferendas chegaram (+20 Uni • +5 Saúde)!", apply: () => { state.stats.unidades = (state.stats.unidades || 0) + 20; state.stats.saude = Math.min(100, (state.stats.saude || 80) + 5); } },
      { req: 50, id: "fe_50", msg: "✨ [Fé 50 • Clero Consolidado] Seu Eco de Poder Divino agora aplica -1▼ no rival (+25 Uni • +4 Ami)!", apply: () => { state.stats.unidades = (state.stats.unidades || 0) + 25; state.stats.amizade = (state.stats.amizade || 0) + 4; } },
      { req: 75, id: "fe_75", msg: "👑 [Fé 75 • Panteão Vivo] Sua reputação divina precede você (+30 Uni • +5 Von • +1 Afinidade com rivais)!", apply: () => { state.stats.unidades = (state.stats.unidades || 0) + 30; state.stats.vontade = (state.stats.vontade || 0) + 5; (state.rivals || []).forEach((r) => { if (r) r.affinity = Math.min(5, Number(r.affinity || 0) + 1); }); } }
    ];
    for (const m of milestones) {
      if (ds.fe >= m.req && !ds.milestonesClaimed.includes(m.id)) {
        ds.milestonesClaimed.push(m.id);
        m.apply();
        state.chronicle.push({ cycle: state.cycle || 1, text: m.msg, chips: [`Fé ${m.req}`] });
      }
    }
    if (reason) {
      state.chronicle.push({ cycle: state.cycle || 1, text: `✨ [Fé +${amount} → ${ds.fe}] ${reason}`, chips: [`Fé ${ds.fe}`] });
    }
  }

  function captureStdSummary(state) {
    const prof = state?.prologue?.profile || {};
    const flags = Object.keys(state?._flags || {}).filter((k) => state._flags[k]);
    return {
      resetStance: prof.resetStance || null,
      portalStyle: prof.portalStyle || null,
      cpjaurStance: prof.cpjaurStance || null,
      hiveOutcome: prof.hiveOutcome || null,
      dimXArrival: prof.dimXArrival || null,
      localGoal: prof.localGoal || null,
      backgroundTitle: prof.backgroundTitle || null,
      universe: state?.prologue?.universe || null,
      tags: Array.isArray(prof.tags) ? prof.tags.slice() : [],
      flags,
      locationName: resolveLocName(state),
      bounty: Number(state?.endgame?.bounty || 0)
    };
  }

  function buildDivineBridge(sum, locName) {
    const s = sum || {};
    const parts = [];
    const bonus = { vontade: 0, amizade: 0, arcanismo: 0, fe: 0 };
    const notes = [];

    if (s.portalStyle === "absorveu") {
      parts.push("Dobrar as bordas do Portal Vermelho despertou a primeira centelha da sua memória antiga.");
      bonus.arcanismo += 4;
      notes.push("+4 Arc (Autoridade no Portal)");
    }
    if (s.cpjaurStance === "infiltrado") {
      parts.push("Você julgou a arrogância da CPJAUR em silêncio — como já havia visto outros impérios caírem antes.");
      bonus.vontade += 4;
      notes.push("+4 Von (Olhar sobre a CPJAUR)");
    }
    if (s.hiveOutcome === "salvador") {
      parts.push("O sobrevivente que recebeu sua bênção no Planeta Colmeia tornou-se o primeiro a pregar seu nome.");
      bonus.amizade += 4;
      bonus.fe += 8;
      notes.push("+4 Ami • +8 Fé (Primeiro Devoto)");
    }
    if (s.universe && s.universe !== "Dimensão X") {
      parts.push(`Mesmo distante do eco de ${s.universe}, sua essência imortal permanece intacta.`);
    }

    const prevTitle = s.backgroundTitle ? ` ("${s.backgroundTitle}")` : "";
    parts.push(`Ao estabelecer-se em ${locName}${prevTitle} após o Reset, os fragmentos da sua encarnação anterior enfim se alinham.`);

    return { text: parts.join(" "), bonus, notes };
  }

  function buildDivineExtEvent(state) {
    if (!PACK || !PACK.prologue || !isDivine(state)) return null;
    const cyc = Number(state.cycle || 0);
    const locName = resolveLocName(state);
    const fmt = (txt) => String(txt || "").replace(/\{LOCAL\}/g, locName);
    const meta = { isPrologue: true, originExt: "divindade", step: cyc };

    if (cyc === 7) {
      const node = PACK.prologue.cycle1;
      const sum = state.prologue?.stdSummary || captureStdSummary(state);
      const bridge = buildDivineBridge(sum, locName);
      const bridgeTag = bridge.notes.length ? `\n\n[Eco do Prólogo Padrão: ${bridge.notes.join(" • ")}]` : "";
      return {
        id: node.id,
        title: node.title,
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "divindade",
        prologueStep: 7,
        prologueTotal: 10,
        renderedText: bridge.text + "\n\n" + fmt(node.text) + bridgeTag,
        choices: node.choices.map((ch) => ({
          ...ch,
          label: fmt(ch.label),
          log: fmt(ch.log),
          _mwEventMeta: meta,
          prologueAction: { divNextNode: ch.nextNode, addTags: ch.setFlags || [], feAdd: ch.feAdd || 0, isExtBridge: true }
        }))
      };
    }

    const nextId = state?.prologue?.divNextNode;
    if (cyc === 8 && PACK.prologue.cycle2[nextId]) {
      const node = PACK.prologue.cycle2[nextId];
      return {
        id: node.id,
        title: node.title,
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "divindade",
        prologueStep: 8,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { divNextNode: ch.nextNode, addTags: ch.setFlags || [], feAdd: ch.feAdd || 0 }
        }))
      };
    }

    if (cyc === 9 && PACK.prologue.cycle3[nextId]) {
      const node = PACK.prologue.cycle3[nextId];
      return {
        id: node.id,
        title: node.title,
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "divindade",
        prologueStep: 9,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: node.choices.map((ch) => ({
          ...ch,
          _mwEventMeta: meta,
          prologueAction: { divNextNode: ch.nextNode, addTags: ch.setFlags || [], feAdd: ch.feAdd || 0 }
        }))
      };
    }

    if (cyc === 10) {
      const node = PACK.prologue.cycle4[nextId] || PACK.prologue.cycle4.div_pro_4_01;
      return {
        id: node.id,
        title: node.title,
        isPrologue: true,
        _isOriginExt: true,
        _originExtId: "divindade",
        prologueStep: 10,
        prologueTotal: 10,
        renderedText: fmt(node.text),
        choices: [
          {
            label: "✨ Assumir Título Divino: " + node.backgroundTitle,
            effects: node.effects || {},
            setFlags: node.setFlags || [],
            log: fmt(node.log),
            _mwEventMeta: meta,
            prologueAction: {
              finishExtPrologue: true,
              divBackgroundTitle: node.backgroundTitle,
              feAdd: node.feAdd || 0,
              addTags: node.setFlags || []
            }
          }
        ]
      };
    }

    return null;
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_DIVINDADE = data;

    const rules = window.MVLife._RULES;
    if (rules && data.originRework && Array.isArray(rules.origins)) {
      const div = rules.origins.find((o) => o && o.id === "divindade");
      if (div) {
        div.passive = data.originRework.passive || div.passive;
        div.effectText = data.originRework.effectText || div.effectText;
        div.hooks = data.originRework.hooks || div.hooks;
      }
    }

    if (Array.isArray(data.events)) {
      const normalized = data.events.map((ev) => ({
        ...ev,
        when: { ...(ev.when || {}), cycleMin: Math.max(11, Number(ev.when?.cycleMin || 11)) }
      }));
      if (Array.isArray(window.MVLife._EVENTOS_FINAL)) {
        addUniqueById(window.MVLife._EVENTOS_FINAL, normalized);
      } else if (window.MVLife._EVENTOS_FINAL && Array.isArray(window.MVLife._EVENTOS_FINAL.events)) {
        addUniqueById(window.MVLife._EVENTOS_FINAL.events, normalized);
      }
      if (typeof window.MVLife?.EventDirector?.registerEvents === "function") {
        window.MVLife.EventDirector.registerEvents(normalized);
      }
    }
  }

  // 1) Ação Bônus 1v1 Exclusiva da Divindade: "✨ Eco de Poder Divino"
  function registerDivineBonusAction() {
    const CC = window.MVLife?.CombatCore;
    if (!CC || typeof CC.registerBonusAction !== "function") return;

    CC.registerBonusAction({
      id: "div_eco_divino",
      icon: "✨",
      label: "Eco de Poder Divino",
      costMana: 15,
      cooldown: 2,
      desc: "Exclusivo Divindade: desperta a memória antiga (+2▲ postura, +12 NX e Barreira escalando com Fé; Fé ≥ 50 aplica -1▼ no rival).",
      isUnlocked: (run) => isDivine(run),
      execute: (combat, run) => {
        const st = run || window.MVLife?._ACTIVE_RUN;
        const ds = ensureDivineState(st);
        const fe = Number(ds?.fe || 10);
        const p = combat.player;
        const e = combat.enemy;

        p.nexus = Math.min(p.nexusMax || 120, (p.nexus || 0) + 12);
        combat.pendingPlayerArrow = Math.min(3, (Number(combat.pendingPlayerArrow) || 0) + 2);
        const barrier = Math.max(18, Math.round((p.hpMax || 180) * (0.1 + Math.min(0.12, fe * 0.0012))));
        p.barrier = (Number(p.barrier) || 0) + barrier;
        if (CC.applyStatus) {
          CC.applyStatus(p, { id: "barrier", name: "Eco Divino", turns: 2, value: barrier });
        }

        let extraTxt = "";
        if (fe >= 50 && e) {
          combat.pendingEnemyArrow = Math.max(-3, (Number(combat.pendingEnemyArrow) || 0) - 1);
          extraTxt = " + Aura de Fé (≥50) impôs -1▼ no rival!";
        }
        if (Array.isArray(combat.pendingPlayerEffects)) {
          combat.pendingPlayerEffects.push({
            name: "Eco de Poder Divino",
            effectType: "buff",
            source: `Fé ${fe}`,
            context: `+2▲ postura, +12 NX e Barreira (${barrier} HP)`
          });
        }
        return `✨ [Eco de Poder Divino • Fé ${fe}] +2▲ postura, +12 NX e Barreira de ${barrier} HP!${extraTxt}`;
      }
    });

    if (!CC._divineRenderWrapped && typeof CC.renderBonusActionsHtml === "function") {
      CC._divineRenderWrapped = true;
      const origRender = CC.renderBonusActionsHtml;
      CC.renderBonusActionsHtml = function (combat, run, player) {
        ensureTechBattleLabels(run);
        const html = origRender.apply(this, arguments);
        if (!combat || !isDivine(run)) return html;
        const cd = Number(combat.actionCooldowns?.div_eco_divino || 0);
        const usedTurn = Boolean(combat.usedFreeThisTurn || combat.bonusActionUsedTurn === combat.turn);
        const curMana = Number(combat.masterMana ?? player?.nexusMax ?? 100);
        const dis = usedTurn || cd > 0 || curMana < 15;
        const fe = Number(run?.divineState?.fe || 10);
        const statusTxt = cd > 0 ? `CD ${cd}t` : "15 Mana";
        const btn =
          `<button type="button" class="cb-act-btn" data-core-bonus="div_eco_divino" ${dis ? "disabled" : ""}>` +
          `<div class="cb-act-top"><strong>✨ Eco de Poder Divino (Fé ${fe})</strong><span class="cb-tag cost">${statusTxt}</span></div>` +
          `<div class="cb-act-desc">Exclusivo Divindade: +2▲ postura, +12 NX e Barreira escalando com Fé (Fé ≥ 50 também impõe -1▼ no rival).</div>` +
          `</button>`;
        if (html.includes('data-core-bonus="div_eco_divino"')) {
          return html.replace(/<button[^>]*data-core-bonus="div_eco_divino"[\s\S]*?<\/button>/, () => btn);
        }
        return btn + html;
      };
    }
  }

  // 2) Pré-Lobby: Convocação do Clero & Contatos (PendingAffairs)
  function buildClergyPreLobbyAffair(state) {
    const ds = ensureDivineState(state);
    const fe = Number(ds?.fe || 10);
    return {
      id: "div_clero_lobby",
      icon: "⛪",
      title: `Convocação do Clero & Contatos (Fé ${fe})`,
      desc: "Seus devotos, contatos das Altas Castas e seguidores alcançaram os portões do Lobby. Como você mobiliza sua influência divina para a Guerra?",
      choices: [
        {
          id: "clergy_crusade",
          label: "⚔️ Cruzada do Clero — Enviar devotos ao Lobby para hostilizar e desgastar rivais",
          apply: (st) => {
            const d = ensureDivineState(st);
            d.clergyDoctrine = "crusade";
            let hitCount = 0;
            const dmgPct = fe >= 50 ? 0.16 : 0.11;
            (st.rivals || []).forEach((r) => {
              if (!r || r.alive === false || r.allied || !r.fighter) return;
              const loss = Math.max(12, Math.round((r.fighter.hpMax || 180) * dmgPct));
              r.fighter.hp = Math.max(20, (r.fighter.hp || r.fighter.hpMax || 180) - loss);
              hitCount += 1;
            });
            return `Seu Clero marchou em Cruzada pelo Lobby e desgastou ${hitCount} rivais antes mesmo do primeiro confronto!`;
          }
        },
        {
          id: "clergy_support",
          label: "🕊️ Retaguarda & Oferendas — +1 Selo de Comando • +25% HP/NX • +35 Uni • +1 Afinidade com rivais",
          apply: (st) => {
            const d = ensureDivineState(st);
            d.clergyDoctrine = "support";
            if (st.fighter) {
              st.fighter.hp = Math.min(st.fighter.hpMax || 180, (st.fighter.hp || 180) + Math.round((st.fighter.hpMax || 180) * 0.25));
              st.fighter.nexus = Math.min(st.fighter.nexusMax || 100, (st.fighter.nexus || 80) + Math.round((st.fighter.nexusMax || 100) * 0.25));
              st.fighter.systemPoints = (st.fighter.systemPoints || 0) + 1;
            }
            st.stats = st.stats || {};
            st.stats.unidades = (st.stats.unidades || 0) + 35;
            (st.rivals || []).forEach((r) => {
              if (r && r.alive !== false) r.affinity = Math.min(5, Number(r.affinity || 0) + 1);
            });
            return "Seus contatos e devotos montaram santuários externos com suprimentos e abriram portas diplomáticas no Lobby!";
          }
        },
        {
          id: "clergy_dominion",
          label: "✨ Doutrina do Domínio — +25% chance de Dominar/Converter criaturas PvE para lutar ao seu lado",
          apply: (st) => {
            const d = ensureDivineState(st);
            d.clergyDoctrine = "dominion";
            addFaith(st, 10);
            return "Sua aura foi consagrada para subjugar criaturas menores no Lobby (Domínio PvE aprimorado +10 Fé)!";
          }
        }
      ]
    };
  }

  function wrapPendingAffairs() {
    const PA = window.MVLife?.PendingAffairs;
    if (!PA || PA._divineAffairsWrapped) return;
    PA._divineAffairsWrapped = true;

    if (typeof PA.getPendingList === "function") {
      const origGet = PA.getPendingList;
      PA.getPendingList = function (state) {
        const list = origGet.apply(this, arguments) || [];
        if (isDivine(state) && !state?.pendingAffairsResolved?.div_clero_lobby) {
          if (!list.some((a) => a && a.id === "div_clero_lobby")) {
            list.push(buildClergyPreLobbyAffair(state));
          }
        }
        return list;
      };
    }

    if (typeof PA.resolveAffair === "function") {
      const origResolve = PA.resolveAffair;
      PA.resolveAffair = function (state, affairId, choiceId) {
        if (affairId === "div_clero_lobby" && isDivine(state)) {
          state.pendingAffairsResolved = state.pendingAffairsResolved || {};
          if (state.pendingAffairsResolved.div_clero_lobby) {
            return { ok: false, msg: "Assunto já resolvido." };
          }
          const affair = buildClergyPreLobbyAffair(state);
          const ch = affair.choices.find((c) => c.id === choiceId);
          if (!ch) return { ok: false, msg: "Opção inválida." };
          const msg = ch.apply(state);
          state.pendingAffairsResolved.div_clero_lobby = choiceId;
          state.chronicle = state.chronicle || [];
          state.chronicle.push({
            cycle: state.cycle || 0,
            text: `📋 [Assunto Pendente • ${affair.title}] ${msg}`,
            chips: ["Clero no Lobby"]
          });
          try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
          return { ok: true, msg };
        }
        return origResolve.apply(this, arguments);
      };
    }
  }

  // 3) Mecânica PvE "Pokémon Divino": Dominar criaturas minions + Servos entram em activePve.allies
  function injectServantsIntoPve(state) {
    if (!isDivine(state) || !state?.activePve) return;
    const ds = ensureDivineState(state);
    if (!ds.servants.length) return;
    state.activePve.allies = Array.isArray(state.activePve.allies) ? state.activePve.allies : [];
    ds.servants.forEach((sv) => {
      if (!sv || state.activePve.allies.some((a) => a && a.uid === sv.uid)) return;
      state.activePve.allies.push({
        uid: sv.uid,
        name: `✨ ${sv.name} (Servo)`,
        hp: sv.hpMax,
        hpMax: sv.hpMax,
        pg: sv.pg,
        def: sv.def || 4
      });
    });
  }

  function wrapDivinePve() {
    const PvE = window.MVLife?.PvE;
    if (!PvE || PvE._divinePveWrapped) return;
    PvE._divinePveWrapped = true;

    ["startPveEncounter", "startQuestCombat"].forEach((fnName) => {
      if (typeof PvE[fnName] === "function") {
        const orig = PvE[fnName];
        PvE[fnName] = function (state) {
          const res = orig.apply(this, arguments);
          injectServantsIntoPve(state);
          return res;
        };
      }
    });

    if (typeof PvE.buildPveCombatHtml === "function") {
      const origHtml = PvE.buildPveCombatHtml;
      PvE.buildPveCombatHtml = function (state) {
        let html = origHtml.apply(this, arguments);
        if (html && isDivine(state) && state?.activePve && !state.activePve.finished) {
          const cb = state.activePve;
          const isBoss = cb.kind === "boss" || cb.kind === "quest_combat";
          const anchor = 'data-pve-act="basic">⚔️ Ataque Básico (Alvo)</button>';
          if (!isBoss && html.includes(anchor) && !html.includes('data-pve-act="div_dominate"')) {
            const count = (state.divineState?.servants || []).length;
            const btn = `<button type="button" class="btn btn-amber" data-pve-act="div_dominate" title="Tenta converter a criatura alvo para lutar ao seu lado no PvE (Servos: ${count}/2)!">✨ Dominar Criatura (${count}/2)</button>`;
            html = html.replace(anchor, anchor + "\n            " + btn);
          }
        }
        return html;
      };
    }

    if (typeof PvE.stepPveTurn === "function") {
      const origStep = PvE.stepPveTurn;
      PvE.stepPveTurn = function (state, action) {
        if (action === "div_dominate" && isDivine(state) && state?.activePve) {
          const cb = state.activePve;
          const targetIdx = arguments.length >= 4 && arguments[3] !== undefined && arguments[3] !== null
            ? Number(arguments[3])
            : Number(cb.targetIdx || 0);
          const live = (cb.enemies || []).filter((e) => e && e.alive && e.hp > 0);
          const target = cb.enemies?.[targetIdx]?.alive ? cb.enemies[targetIdx] : live[0];

          if (!target) return origStep.apply(this, [state, "basic", -1, targetIdx]);

          const ds = ensureDivineState(state);
          const hpRatio = (target.hp || 1) / Math.max(1, target.hpMax || target.hp || 100);
          const feBonus = Math.min(0.25, Number(ds.fe || 10) * 0.003);
          const docBonus = ds.clergyDoctrine === "dominion" ? 0.25 : 0;
          const lowHpBonus = hpRatio <= 0.6 ? 0.25 : 0;
          const chance = Math.min(0.92, 0.35 + feBonus + docBonus + lowHpBonus);

          cb.logs = Array.isArray(cb.logs) ? cb.logs : [];
          if (Math.random() <= chance) {
            target.hp = 0;
            target.alive = false;
            target.dominated = true;
            const servant = {
              uid: "sv_" + Date.now() + "_" + Math.floor(Math.random() * 999),
              name: target.name,
              hpMax: Math.max(60, Math.round((target.hpMax || 100) * 0.85)),
              pg: Math.max(25, Math.round((target.pg || 35) * 0.85)),
              def: target.def || 4
            };
            if (ds.servants.length >= 2) ds.servants.shift();
            ds.servants.push(servant);
            injectServantsIntoPve(state);
            cb.logs.unshift(`✨ [Domínio Divino] ${target.name} ajoelhou-se e tornou-se seu Servo Divino (${ds.servants.length}/2)!`);

            const stillAlive = (cb.enemies || []).some((e) => e && e.alive && e.hp > 0);
            if (!stillAlive) {
              cb.finished = true;
              cb.outcome = "victory";
              return state;
            }
            return origStep.apply(this, [state, "defend", -1, targetIdx]);
          } else {
            cb.logs.unshift(`⚠️ [Domínio Divino] ${target.name} resistiu à conversão (${Math.round(chance * 100)}% chance) — enfraqueça o alvo abaixo de 60% HP!`);
            return origStep.apply(this, [state, "defend", -1, targetIdx]);
          }
        }
        return origStep.apply(this, arguments);
      };
    }
  }

  // 4) Prólogo Estendido 10 Ciclos + Ganho de Fé em eventos
  function wrapDivineLifecycle() {
    const Pro = window.MVLife?.Prologue;
    if (Pro && !Pro._divinePrologueWrapped) {
      Pro._divinePrologueWrapped = true;
      const origBuild = Pro.buildEvent;
      Pro.buildEvent = function (state) {
        const ev = origBuild.apply(this, arguments);
        const cyc = Number(state?.cycle || 1);
        if (ev && isDivine(state) && cyc >= 1 && cyc <= 6) {
          ev.prologueTotal = 10;
          if (typeof ev.title === "string") {
            ev.title = ev.title.replace(/(\d+)\s*\/\s*6\b/, "$1/10");
          }
        }
        return ev;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._divineRunWrapped) {
      Run._divineRunWrapped = true;
      const origStep = Run.stepCycle;
      const origResolve = Run.resolveCycleEvent;

      if (typeof origStep === "function") {
        Run.stepCycle = function (state) {
          if (
            state &&
            isDivine(state) &&
            !state.pendingEvent &&
            !state.prologue?.extDone &&
            state.cycle >= 7 &&
            state.cycle <= 10 &&
            (state.prologue?.extPending || state.prologue?.divNextNode)
          ) {
            const ev = buildDivineExtEvent(state);
            if (ev) {
              state.pendingEvent = ev;
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }
          }
          return origStep.apply(this, arguments);
        };
      }

      if (typeof origResolve === "function") {
        Run.resolveCycleEvent = function (state, choiceIdx) {
          const prevPending = state?.pendingEvent;
          const prevCycle = Number(state?.cycle || 1);
          const picked = prevPending && Array.isArray(prevPending.choices) ? prevPending.choices[choiceIdx] : null;
          const isExtDiv = Boolean(prevPending?._isOriginExt && prevPending?._originExtId === "divindade");

          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (!target || !isDivine(target)) return res;

          // Ponte 6 -> 7
          if (prevCycle === 6 && !target.prologue?.extDone && Number(target.cycle || 0) >= 7) {
            target.prologue = target.prologue || {};
            target.prologue.stdSummary = captureStdSummary(target);
            target.prologue.stdBackgroundTitle = target.prologue.stdSummary.backgroundTitle || null;
            target.prologue.extPending = true;
            target.prologue.extDone = false;
            target.prologue.done = false;
            target.chronicle = target.chronicle || [];
            target.chronicle.push({
              cycle: 6,
              text: "🔗 [Transição de Origem] Seu prólogo padrão foi registrado — despertando as memórias de Roma (7/10 a 10/10).",
              chips: ["Prólogo 6/10", "Continua p/ Divindade"]
            });
            if (typeof Run.saveRun === "function") Run.saveRun(target);
            return res;
          }

          if (!isExtDiv && picked?.feAdd) {
            addFaith(target, picked.feAdd);
          }

          if (isExtDiv && picked) {
            const act = picked.prologueAction || {};
            target.prologue = target.prologue || {};
            target.prologue.profile = target.prologue.profile || {};
            target.stats = target.stats || {};

            if (act.divNextNode) target.prologue.divNextNode = act.divNextNode;
            if (Array.isArray(act.addTags) && act.addTags.length) applyFlags(target, act.addTags);
            if (Array.isArray(picked.setFlags) && picked.setFlags.length) applyFlags(target, picked.setFlags);
            if (act.feAdd) addFaith(target, act.feAdd);

            if (act.isExtBridge && !target.prologue.stdBonusApplied) {
              target.prologue.stdBonusApplied = true;
              const bridge = buildDivineBridge(target.prologue.stdSummary, resolveLocName(target));
              for (const [k, v] of Object.entries(bridge.bonus)) {
                if (!v) continue;
                if (k === "fe") addFaith(target, v);
                else target.stats[k] = (Number(target.stats[k]) || 0) + v;
              }
              if (bridge.notes.length) {
                target.chronicle = target.chronicle || [];
                target.chronicle.push({
                  cycle: prevCycle,
                  text: "🌉 [Eco do Prólogo Padrão] " + bridge.notes.join(" • "),
                  chips: ["Continuidade"]
                });
              }
            }

            if (act.finishExtPrologue) {
              if (!target.prologue.stdBackgroundTitle && target.prologue.profile.backgroundTitle) {
                target.prologue.stdBackgroundTitle = target.prologue.profile.backgroundTitle;
              }
              if (act.divBackgroundTitle) {
                target.prologue.profile.backgroundTitle = act.divBackgroundTitle;
              }
              target.prologue.extPending = false;
              target.prologue.extDone = true;
              target.prologue.done = true;
              const ds = ensureDivineState(target);
              target.chronicle = target.chronicle || [];
              target.chronicle.push({
                cycle: prevCycle,
                text: `🏁 [Prólogo 10/10 Concluído] Título Divino consolidado: ${act.divBackgroundTitle || "Divindade"} (Fé: ${ds.fe}).`,
                chips: ["Prólogo 10/10", `Fé ${ds.fe}`]
              });
            }

            if (target.pendingEvent?.id === prevPending.id) target.pendingEvent = null;
            if (Number(target.cycle || 0) === prevCycle) target.cycle = prevCycle + 1;
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }

          return res;
        };
      }
    }
  }

  function init() {
    registerDivineBonusAction();
    wrapPendingAffairs();
    wrapDivinePve();
    wrapDivineLifecycle();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/pack-divindade.json?v=3.1.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (data) applyPackData(data); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 600);
  }

  window.MVLife.PackDivindade = { init, applyPackData, addFaith, buildDivineExtEvent, buildClergyPreLobbyAffair };
})();
