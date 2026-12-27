(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PATONILDO_ENGINE_LOADED) return;
  window.MVLife._PATONILDO_ENGINE_LOADED = true;

  const STORAGE_KEY = "mvlife_patonildo_memory_v1";
  const RANK_SCORE = { MV: 6, SS: 5, S: 4, A: 3, B: 2, C: 1 };

  let DATA = window.MVLife._PATONILDO_PACK_DATA || null;
  let MEM_FALLBACK = null;
  let EP_REGISTERED = false;

  const isFIS = (st) => String(st?.locationId || "").toLowerCase() === "fissuras";

  function defaultMemory() {
    return {
      version: 1,
      stolenItems: [],      // [{ name, rarity, pg, hp, def, takenAt }]
      stolenSkills: [],     // [{ name, rarity, kind, takenAt }]
      fingersTaken: 0,
      defeats4Jewels: 0,
      favorsGranted: 0,
      choicesLog: []        // [{ tag, summary, at }] — listado por Patonildo em encontros futuros!
    };
  }

  function loadMemory() {
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return { ...defaultMemory(), ...parsed };
        }
      }
    } catch (_) {}
    if (!MEM_FALLBACK) MEM_FALLBACK = defaultMemory();
    return MEM_FALLBACK;
  }

  function saveMemory(mem) {
    MEM_FALLBACK = mem;
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(mem));
      }
    } catch (_) {}
    return mem;
  }

  function recordChoice(tag, summary) {
    const mem = loadMemory();
    if (!mem.choicesLog.some((c) => c.tag === tag && c.summary === summary)) {
      mem.choicesLog.unshift({ tag, summary, at: Date.now() });
      mem.choicesLog = mem.choicesLog.slice(0, 20);
      saveMemory(mem);
    }
    return mem;
  }

  function record4JewelsEscape() {
    const mem = loadMemory();
    mem.defeats4Jewels = Number(mem.defeats4Jewels || 0) + 1;
    recordChoice("4_joias_fuga", "Você me derrotou com as 4 Joias e me forçou a fugir — eu prometi que me lembraria.");
    return saveMemory(mem);
  }

  function getPermanentBuffs() {
    const mem = loadMemory();
    const itemPg = mem.stolenItems.reduce((acc, it) => acc + Math.max(8, Number(it.pg || 10)), 0);
    const itemHp = mem.stolenItems.reduce((acc, it) => acc + Math.max(30, Number(it.hp || 35)), 0);
    const skillPg = mem.stolenSkills.length * 10;
    const fingerHp = Number(mem.fingersTaken || 0) * 45;
    const grudgePg = Number(mem.defeats4Jewels || 0) * 18;
    const grudgeHp = Number(mem.defeats4Jewels || 0) * 90;
    return {
      pgBonus: itemPg + skillPg + grudgePg,
      hpBonus: itemHp + fingerHp + grudgeHp,
      defBonus: Math.min(18, mem.stolenItems.length * 2 + mem.fingersTaken * 2 + mem.defeats4Jewels * 3),
      mem
    };
  }

  function buildMemoryWarningBanner() {
    const { pgBonus, hpBonus, defBonus, mem } = getPermanentBuffs();
    const parts = [];
    if (mem.stolenItems.length) {
      parts.push(`Itens tomados (${mem.stolenItems.map((i) => i.name).slice(0, 3).join(", ")})`);
    }
    if (mem.stolenSkills.length || mem.fingersTaken) {
      parts.push(`${mem.fingersTaken} dedo(s) e habilidades (${mem.stolenSkills.map((s) => s.name).slice(0, 3).join(", ")})`);
    }
    if (mem.defeats4Jewels > 0) {
      parts.push(`Lembra da derrota com as 4 Joias (${mem.defeats4Jewels}x)`);
    }
    if (!parts.length && !mem.choicesLog.length) return "";
    const recentChoices = mem.choicesLog.slice(0, 3).map((c) => `• "${c.summary}"`).join("\n");
    return `⚠️ [PATONILDO É IMUNE AOS RESETS — MEMÓRIA ATIVA]\nBuffs Permanentes: +${pgBonus} PG, +${hpBonus} HP, +${defBonus} Def | ${parts.join(" • ") || "Observando você"}${recentChoices ? `\nPatonildo lista o que lembra de você:\n${recentChoices}` : ""}`;
  }

  function buildScaledPatonildoBoss() {
    const base = DATA?.patonildoBaseStats || {
      name: "Patonildo Original (O Mago)", icon: "👁️", hp: 980, pg: 158, def: 27, xp: 900, uni: 350, skills: []
    };
    const { pgBonus, hpBonus, defBonus, mem } = getPermanentBuffs();
    const tag = (mem.stolenItems.length || mem.fingersTaken || mem.defeats4Jewels) ? " [BUFFADO POR RESETS]" : "";
    return {
      ...base,
      name: `${base.name}${tag}`,
      hp: base.hp + hpBonus,
      pg: base.pg + pgBonus,
      def: base.def + defBonus
    };
  }

  function rankVal(obj) {
    const r = String(obj?.rarity || obj?.rank || "C").toUpperCase();
    return (RANK_SCORE[r] || 1) * 100 + Number(obj?.pg || 0) + Number(obj?.hp || 0) * 0.2;
  }

  function findStrongestItem(state) {
    const arr = Array.isArray(state?.acquiredItems) ? state.acquiredItems : [];
    if (!arr.length) return null;
    return arr.slice().sort((a, b) => rankVal(b) - rankVal(a))[0];
  }

  function findStrongestSkill(state) {
    const actives = (state?.acquiredActives || []).map((a) => ({ kind: "active", obj: a }));
    const passives = (state?.acquiredPassives || []).map((p) => ({ kind: "passive", obj: p }));
    const all = [...actives, ...passives];
    if (!all.length) return null;
    return all.sort((a, b) => rankVal(b.obj) - rankVal(a.obj))[0];
  }

  function collectFavorItem(state) {
    const best = findStrongestItem(state);
    const mem = loadMemory();
    if (best) {
      state.acquiredItems = (state.acquiredItems || []).filter((x) => x.id !== best.id);
      if (state.fighter) {
        if (best.pg) state.fighter.pg = Math.max(30, Number(state.fighter.pg || 55) - Number(best.pg));
        if (best.hp) {
          state.fighter.hpMax = Math.max(80, Number(state.fighter.hpMax || 180) - Number(best.hp));
          state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180));
        }
        if (best.def) state.fighter.defense = Math.max(0, Number(state.fighter.defense || 8) - Number(best.def));
      }
      mem.stolenItems.unshift({ name: best.name, rarity: best.rarity || "B", pg: best.pg || 10, hp: best.hp || 20, def: best.def || 2, takenAt: Date.now() });
      mem.stolenItems = mem.stolenItems.slice(0, 12);
      recordChoice("favor_item", `Me entregou ${best.name} (${best.rarity || "B"}) como pagamento na entrada do Lobby.`);
      saveMemory(mem);
      return `👁️ Patonildo tomou ${best.name} (${best.rarity || "B"}) e guardou em sua memória imune aos Resets!`;
    }
    // Se não tinha item, cobra Unidades pesadas
    state.stats = state.stats || {};
    state.stats.unidades = Math.max(0, Number(state.stats.unidades || 0) - 80);
    recordChoice("favor_uni", "Quitou o favor com o próprio tesouro na entrada do Lobby.");
    return "👁️ Sem relíquia digna, Patonildo drenou 80 Unidades como pagamento do favor.";
  }

  function collectFavorFingerAndSkill(state) {
    const best = findStrongestSkill(state);
    const mem = loadMemory();
    mem.fingersTaken = Number(mem.fingersTaken || 0) + 1;

    if (state.fighter) {
      const hpLoss = Math.max(25, Math.round(Number(state.fighter.hpMax || 200) * 0.25));
      state.fighter.hpMax = Math.max(60, Number(state.fighter.hpMax || 200) - hpLoss);
      state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180));
    }
    if (state.stats) {
      state.stats.saude = Math.max(10, Number(state.stats.saude || 80) - 20);
    }

    let skillName = "sua centelha vital";
    if (best) {
      skillName = best.obj.name;
      if (best.kind === "active") {
        state.acquiredActives = (state.acquiredActives || []).filter((x) => x.id !== best.obj.id);
      } else {
        state.acquiredPassives = (state.acquiredPassives || []).filter((x) => x.id !== best.obj.id);
      }
      mem.stolenSkills.unshift({ name: skillName, rarity: best.obj.rarity || best.obj.rank || "A", kind: best.kind, takenAt: Date.now() });
      mem.stolenSkills = mem.stolenSkills.slice(0, 12);
    }
    recordChoice("favor_dedo", `Sacrificou um dedo e a habilidade ${skillName} para pagar minha ajuda.`);
    saveMemory(mem);
    return `🩸 Você entregou um dedo (-25% HP Máx permanente) e ${skillName} a Patonildo — ele ficou permanentemente mais forte!`;
  }

  // ==================== 1) QUESTLINE DO PATONILDO ORIGINAL (SLIME AZUL + ELIZABETH OLSEN + FAVOR) ====================
  function ensurePatoState(state) {
    if (!state) return null;
    state.patoQuest = state.patoQuest || {
      stage: 0,           // 0..3
      favorOwed: false,
      favorPaid: false,
      helpedSide: null
    };
    return state.patoQuest;
  }

  function buildPatonildoQuestEvent(state) {
    const pq = ensurePatoState(state);
    const warn = buildMemoryWarningBanner();
    const memPrefix = warn ? `${warn}\n\n` : "";

    if (pq.stage === 0) {
      return {
        id: `ev_pato_q1_${state.cycle || 12}`,
        category: "arc",
        _isPatoQuest: true,
        npcName: "👁️ PATONILDO ORIGINAL (1/3) • O TROFÉU DO SLIME AZUL",
        renderedText: `${memPrefix}No alto da Torre de Merlin, Patonildo Original apoia a pata sobre um troféu macabro: o corpo inerte de um slime azul brilhante. Ele sorri mostrando a carta I — O Mago: "Finalmente concluí o meu plano. Em breve, todos na Dimensão X saberão o que eu fiz. Os outros lutam por migalhas enquanto eu me preparo para dobrar o próprio Reset."`,
        choices: [
          {
            label: "👁️ Escutar os segredos de Patonildo sobre a Dimensão X e o Reset (+10 Arc • +120 XP)",
            effects: { arcanismo: 10, experiencia: 6 },
            patoMod: { nextStage: 1, xp: 120, memTag: "escutou_slime", memText: "Viu meu troféu do slime azul e escutou sobre meu plano." },
            log: "Patonildo revelou fragmentos proibidos sobre quem realmente controla o plano da Dimensão X."
          },
          {
            label: "⚔️ Desafiar o Patonildo Original agora mesmo (Boss Extremo — Mais forte que Dumbledore!)",
            questCombat: {
              enemy: buildScaledPatonildoBoss(),
              customTitle: "👁️ CONFRONTO CONTRA O PATONILDO ORIGINAL",
              onWin: {
                effects: { vontade: 12, arcanismo: 12 },
                patoMod: { nextStage: 1, xp: 500, uni: 220, memTag: "enfrentou_torre", memText: "Ousou me desafiar na Torre de Merlin durante a Ascensão." },
                log: "Patonildo recuou sorrindo: 'Impressionante... guardarei essa luta na minha memória.'"
              }
            },
            log: "Você encarou a presença esmagadora do Patonildo Original!"
          }
        ]
      };
    }

    if (pq.stage === 1) {
      return {
        id: `ev_pato_q2_${state.cycle || 13}`,
        category: "arc",
        _isPatoQuest: true,
        npcName: "🔴 PATONILDO ORIGINAL (2/3) • ELIZABETH OLSEN & MAGIA DO CAOS",
        renderedText: `${memPrefix}Nos arredores do Vórtice de Prata, você encontra Patonildo Original ao lado de uma mulher de cabelos vermelhos intensos — Elizabeth Olsen, rindo enquanto os dois dobram fios de magia escarlate no ar como se a realidade fosse brinquedo. Ao notar sua presença, ela acena com um brilho rubro nos olhos enquanto Patonildo comenta que a Guerra de Aether e Player's Town é só um aquecimento.`,
        choices: [
          {
            label: "🔴 Participar do experimento de magia escarlate com Elizabeth Olsen e Patonildo (+9 Arc • +140 XP)",
            effects: { arcanismo: 9, vontade: 6, saude: -6 },
            patoMod: { nextStage: 2, xp: 140, memTag: "elizabeth_olsen", memText: "Brincou com magia escarlate ao meu lado e de Elizabeth Olsen." },
            log: "A magia vermelha de Elizabeth Olsen deixou uma centelha permanente nos seus circuitos arcanos!"
          },
          {
            label: "🕵️ Observar em silêncio e anotar a assinatura temporal de Patonildo (+9 Exp • +130 XP)",
            effects: { experiencia: 9, vontade: 5 },
            patoMod: { nextStage: 2, xp: 130, memTag: "observou_olsen", memText: "Nos espionou enquanto eu testava magia com Elizabeth Olsen." },
            log: "Você confirmou que Patonildo não sofre efeito algum dos Resets temporais."
          }
        ]
      };
    }

    // Etapa 3: O Pacto do Favor (+180 PG para o lado escolhido na Guerra, cobrado na entrada do Lobby!)
    return {
      id: `ev_pato_q3_${state.cycle || 14}`,
      category: "arc",
      _isPatoQuest: true,
      npcName: "⚖️ PATONILDO ORIGINAL (3/3) • O PACTO DO FAVOR",
      renderedText: `${memPrefix}Patonildo Original oferece inclinar a Guerra da Fissura Principal a seu favor com um peso descomunal (+180 PG para o lado escolhido) — porém avisa em tom gelado: "Tudo tem preço. Quando você cruzar as portas do Lobby, eu virei cobrar um Favor. Ou seu item mais forte, ou um dedo junto da sua habilidade mais poderosa."`,
      choices: [
        {
          label: "🏰 Aceitar o Pacto: Patonildo ajuda PLAYER'S TOWN (+180 PG • Favor cobrado no Lobby!)",
          effects: { vontade: 8 },
          patoMod: { nextStage: 3, favorOwed: true, helpedSide: "players_town", xp: 180, memTag: "pacto_pt", memText: "Me pediu ajuda para salvar Player's Town em troca de um favor." },
          log: "⚖️ Pacto selado! Patonildo entrou com força máxima em Player's Town — mas cobrará o favor no Lobby!"
        },
        {
          label: "☀️ Aceitar o Pacto: Patonildo ajuda AETHER (+180 PG • Favor cobrado no Lobby!)",
          effects: { unidades: 90 },
          patoMod: { nextStage: 3, favorOwed: true, helpedSide: "aether", xp: 180, memTag: "pacto_aether", memText: "Me pediu ajuda para esmagar Player's Town ao lado de Aether." },
          log: "⚖️ Pacto selado! Patonildo entrou pelo lado de Aether — e já marcou o que cobrará no Lobby!"
        },
        {
          label: "🚫 Recusar qualquer dívida com Patonildo Original (+8 Von • +100 XP)",
          effects: { vontade: 8, experiencia: 5 },
          patoMod: { nextStage: 3, favorOwed: false, xp: 100, memTag: "recusou_pacto", memText: "Recusou meu favor na Fissura Principal." },
          log: "Patonildo assentiu respeitosamente: 'Sábio... mas ainda nos veremos de novo.'"
        }
      ]
    };
  }

  // ==================== 2) COBRANÇA DO FAVOR NA ENTRADA DO LOBBY ====================
  function buildFavorCollectionEvent(state) {
    const bestItem = findStrongestItem(state);
    const bestSkill = findStrongestSkill(state);
    const warn = buildMemoryWarningBanner();

    return {
      id: `ev_pato_cobranca_favor_${state.cycle || 20}`,
      category: "consequence",
      _isPatoFavorCollection: true,
      npcName: "👁️ PATONILDO ORIGINAL • A COBRANÇA DO FAVOR",
      renderedText: `Antes que você dê o primeiro passo dentro da Guerra do Lobby, o ar congela. Patonildo Original surge diante de você estendendo a palma aberta: "Eu cumpri minha parte na Fissura Principal. Agora pague o Favor — e saiba que o que você me entregar ficará comigo para sempre, além de qualquer Reset."\n\n${warn || ""}`,
      choices: [
        {
          label: bestItem
            ? `🎁 Entregar seu Item mais forte: ${bestItem.name} (Rank ${bestItem.rarity || "B"}) — Buffa Patonildo permanentemente!`
            : "💰 Pagar com 80 Unidades (sem item na ficha)",
          patoCollect: "item",
          log: "Você entregou sua relíquia mais valiosa para quitar a dívida com o Arquimago."
        },
        {
          label: `🩸 Dar um Dedo (-25% HP Máx permanente) + Habilidade mais forte (${bestSkill ? bestSkill.obj.name : "centelha vital"}) — Buffa Patonildo!`,
          patoCollect: "finger_skill",
          log: "Com dor aguda, você sacrificou um dedo e sua técnica mais forte para selar o pagamento."
        }
      ]
    };
  }

  function applyPatoMod(state, mod) {
    if (!state || !mod) return;
    const pq = ensurePatoState(state);
    if (mod.nextStage) pq.stage = Math.max(pq.stage, Number(mod.nextStage));
    if (typeof mod.favorOwed === "boolean") pq.favorOwed = mod.favorOwed;
    if (mod.helpedSide) {
      pq.helpedSide = mod.helpedSide;
      if (state.ascState?.extB) state.ascState.extB.patonildoSide = mod.helpedSide;
    }
    if (mod.xp) {
      try { window.MVLife?.CharacterSheet?.awardRunXp?.(state, mod.xp, "Patonildo Original"); } catch (_) {}
    }
    if (mod.uni) { state.stats = state.stats || {}; state.stats.unidades = Number(state.stats.unidades || 0) + Number(mod.uni); }
    if (mod.memTag && mod.memText) recordChoice(mod.memTag, mod.memText);
    if (pq.stage >= 3) {
      state._flags = state._flags || {};
      state._flags.pato_quest_concluida = true;
      if (pq.favorOwed) state._flags.pato_favor_devido = true;
    }
  }

  function applyRxMod(state, mod) {
    if (!state || !mod) return;
    const ext = window.MVLife?.AscensaoExpansaoB?.ensureExtState?.(state);
    if (mod.xp) { try { window.MVLife?.CharacterSheet?.awardRunXp?.(state, mod.xp, "Exploração Ascensão"); } catch (_) {} }
    if (mod.uni) { state.stats = state.stats || {}; state.stats.unidades = Number(state.stats.unidades || 0) + Number(mod.uni); }
    if (ext) {
      if (mod.weakenBastardo && ext.bastardosAlive) ext.bastardosAlive[mod.weakenBastardo] = false;
      if (mod.d4Eliminated) ext.d4Mod = -65;
      if (mod.d4JoinedAether) ext.d4Mod = 65;
      if (mod.midnightDefeated) ext.midnightRemoved = true;
      if (mod.delta100Destroyed) ext.delta100Side = "neutral";
    }
    if (mod.routeFlag) {
      state._flags = state._flags || {};
      state._flags[mod.routeFlag] = true;
    }
  }

  // ==================== 3) WRAPPERS (INJETA NO EXPLORAR + PG GUERRA + COBRANÇA LOBBY + EPÍLOGO 4 JOIAS) ====================
  function installWrappers() {
    // 3a) Injeta os eventos reativos na pool do botão Explorar da Ascensão
    const ASC = window.MVLife?.AscensaoFissura;
    if (ASC && !ASC._patoRxWrapped && typeof ASC.buildExploreAscensionEvent === "function") {
      ASC._patoRxWrapped = true;
      const origExplore = ASC.buildExploreAscensionEvent;
      ASC.buildExploreAscensionEvent = function (state) {
        const list = DATA?.reactiveExploreEvents || [];
        state._patoRxCursor = Number(state._patoRxCursor || 0);
        if (list.length && state._patoRxCursor < list.length && state._patoRxCursor % 1 === 0) {
          // Intercala: 1 evento do novo pack reativo a cada 2 cliques de Explorar
          state._patoRxToggle = !state._patoRxToggle;
          if (state._patoRxToggle) {
            const raw = list[state._patoRxCursor++];
            const ev = JSON.parse(JSON.stringify(raw));
            ev.id = `${raw.id}_${state.cycle || 12}`;
            ev.npcName = raw.title;
            ev.renderedText = raw.text;
            ev._isPatoRx = true;
            ev.choices.forEach((ch) => {
              if (ch.enemy) {
                ch.questCombat = {
                  enemy: { ...ch.enemy },
                  onWin: { effects: { vontade: 6, experiencia: 6 }, rxMod: ch.rxMod || {}, log: ch.log }
                };
              }
            });
            return ev;
          }
        }
        return origExplore.apply(this, arguments);
      };
    }

    // 3b) Ajusta PG da Guerra (MidNight derrotada / D4 eliminada / Patonildo +180 PG!)
    const B = window.MVLife?.AscensaoExpansaoB;
    if (B && !B._patoPgWrapped && typeof B.computeWarPower === "function") {
      B._patoPgWrapped = true;
      const origPg = B.computeWarPower;
      B.computeWarPower = function (state) {
        const res = origPg.apply(this, arguments);
        const ext = state?.ascState?.extB;
        const pq = state?.patoQuest;
        if (ext?.midnightRemoved) {
          res.aePg = Math.max(50, res.aePg - 95);
          res.aeAllies.push("MidNight Fora (-95)");
        }
        if (ext?.d4Mod) {
          res.aePg = Math.max(50, res.aePg + ext.d4Mod);
          res.aeAllies.push(ext.d4Mod > 0 ? `Esquadrão D4 (+${ext.d4Mod})` : `D4 Eliminado (${ext.d4Mod})`);
        }
        if (pq?.helpedSide === "players_town") {
          res.ptPg += 60; // Soma +60 além dos +120 base -> total +180 PG!
          res.ptAllies.push("Pacto Patonildo Original (+60 extra)");
        } else if (pq?.helpedSide === "aether") {
          res.aePg += 60;
          res.aeAllies.push("Pacto Patonildo Original (+60 extra)");
        }
        return res;
      };
    }

    // 3c) Cobrança do Favor na transição para o Lobby (enterWarLobby ou fim da Ascensão) + aviso de memória em qualquer luta contra Patonildo
    const Run = window.MVLife?.Run;
    if (Run && !Run._patoWrapped) {
      Run._patoWrapped = true;

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target) {
            if (picked?.patoMod) applyPatoMod(target, picked.patoMod);
            if (picked?.rxMod) applyRxMod(target, picked.rxMod);
            if (picked?.patoCollect) {
              const pq = ensurePatoState(target);
              pq.favorPaid = true;
              pq.favorOwed = false;
              const msg = picked.patoCollect === "item"
                ? collectFavorItem(target)
                : collectFavorFingerAndSkill(target);
              target.chronicle = target.chronicle || [];
              target.chronicle.unshift({ meta: `Ano ${target.cycle || 1}`, text: msg, chips: ["Patonildo", "Favor Cobrado"] });
            }
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }

      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          register4JewelsEpilogue();
          // Se o jogador terminou a Ascensão devendo favor ao Patonildo, cobra antes de entrar no Lobby!
          if (state && !state.pendingEvent && state.patoQuest?.favorOwed && !state.patoQuest?.favorPaid && (state.ascState?.done || Number(state.cycle || 0) >= 19)) {
            state.pendingEvent = buildFavorCollectionEvent(state);
            if (typeof Run.saveRun === "function") Run.saveRun(state);
            return state;
          }
          return origStep.apply(this, arguments);
        };
      }
    }

    // 3d) Aplica permanentBuffs + aviso de memória em qualquer luta PvE contra Patonildo!
    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._patoWrapped) {
      PvE._patoWrapped = true;
      if (typeof PvE.startQuestCombat === "function") {
        const origStart = PvE.startQuestCombat;
        PvE.startQuestCombat = function (state, cfg) {
          const res = origStart.apply(this, arguments);
          const cb = state?.activePve;
          if (cb && Array.isArray(cb.enemies)) {
            const pato = cb.enemies.find((e) => /patonildo/i.test(String(e?.name || "")));
            if (pato) {
              const warn = buildMemoryWarningBanner();
              if (warn) {
                cb.logs = cb.logs || [];
                cb.logs.unshift(warn);
              }
            }
          }
          return res;
        };
      }
      if (typeof PvE.stepPveTurn === "function") {
        const origStep = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state) {
          const res = origStep.apply(this, arguments);
          const cb = state?.activePve;
          if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory")) {
            if (cb.questOnWin?.patoMod && !cb._patoWinApplied) {
              cb._patoWinApplied = true;
              applyPatoMod(state, cb.questOnWin.patoMod);
            }
            if (cb.questOnWin?.rxMod && !cb._rxWinApplied) {
              cb._rxWinApplied = true;
              applyRxMod(state, cb.questOnWin.rxMod);
            }
          }
          return res;
        };
      }
    }

    // 3e) Gancho no Epílogo para gravar fuga das 4 Joias no localStorage
    const EP = window.MVLife?.Epilogue;
    if (EP && !EP._patoWrapped && typeof EP.resolveEpilogueChoice === "function") {
      EP._patoWrapped = true;
      const origEpRes = EP.resolveEpilogueChoice;
      EP.resolveEpilogueChoice = function (state, idx) {
        const ev = state?.epilogueV3?.pendingEvent;
        const r = origEpRes.apply(this, arguments);
        if (ev?.id === "ep_patonildo_4_joias_fuga") {
          record4JewelsEscape();
        }
        return r;
      };
    }
  }

  function register4JewelsEpilogue() {
    const EP = window.MVLife?.Epilogue;
    if (!EP_REGISTERED && EP && typeof EP.registerExternalEvents === "function" && Array.isArray(DATA?.epilogue4Jewels)) {
      EP_REGISTERED = true;
      EP.registerExternalEvents(DATA.epilogue4Jewels);
    }
  }

  // ==================== 4) BOTÃO ADITIVO NA HUD DA ASCENSÃO (QUEST PATONILDO ORIGINAL) ====================
  function injectPatoButton() {
    return; // Integrado na aba Locais & NPCs de mv-asc-hud (v3.15.1)
    return; // Integrado na aba Locais & NPCs de mv-asc-hud (v3.15.1)
    if (typeof document === "undefined") return;
    const box = document.getElementById("mv-asc-expb-box") || document.getElementById("mv-asc-hud");
    const run = window.MVLife?._ACTIVE_RUN;
    if (!box || !run || !isFIS(run) || !run.ascState?.active) return;
    if (document.getElementById("mv-pato-quest-btn")) return;

    const pq = ensurePatoState(run);
    const btn = document.createElement("button");
    btn.id = "mv-pato-quest-btn";
    btn.type = "button";
    btn.style.cssText = "width:100%;margin-top:5px;padding:5px 6px;font-size:10.5px;font-weight:700;border-radius:6px;border:1px solid rgba(192,132,252,0.7);background:linear-gradient(90deg,rgba(59,7,100,0.9),rgba(30,27,75,0.9));color:#f3e8ff;cursor:pointer;";
    btn.textContent = pq.stage >= 3
      ? `👁️ Patonildo Original (${pq.favorOwed ? "Favor Pendente!" : "Concluído"})`
      : `👁️ Patonildo Original (${pq.stage}/3 • Imune aos Resets)`;
    if (pq.stage >= 3) { btn.disabled = true; btn.style.opacity = "0.5"; }
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const cur = window.MVLife?._ACTIVE_RUN;
      if (!cur) return;
      cur.pendingEvent = buildPatonildoQuestEvent(cur);
      try { window.MVLife?.Run?.saveRun?.(cur); } catch (_) {}
    });
    box.appendChild(btn);
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._PATONILDO_PACK_DATA = data;
    register4JewelsEpilogue();
    injectPatoButton();
  }

  function init() {
    installWrappers();
    if (DATA) {
      applyData(DATA);
    } else if (typeof fetch === "function") {
      fetch("./data/patonildo-engine-pack.json?v=3.14.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyData(d); })
        .catch(() => {});
    }
    if (typeof MutationObserver === "function" && typeof document !== "undefined") {
      const obs = new MutationObserver(() => injectPatoButton());
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 550);
  }

  window.MVLife.PatonildoEngine = {
    init,
    applyData,
    loadMemory,
    saveMemory,
    recordChoice,
    record4JewelsEscape,
    getPermanentBuffs,
    buildMemoryWarningBanner,
    buildScaledPatonildoBoss,
    buildPatonildoQuestEvent,
    buildFavorCollectionEvent,
    collectFavorItem,
    collectFavorFingerAndSkill,
    resetMemoryForDebug: () => saveMemory(defaultMemory())
  };
})();
