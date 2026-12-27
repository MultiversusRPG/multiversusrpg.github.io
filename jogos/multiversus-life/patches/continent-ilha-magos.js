(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._PACK_IM_LOADED) return;
  window.MVLife._PACK_IM_LOADED = true;

  let PACK = window.MVLife._PACK_ILHA_MAGOS || null;
  const LOC_ID = "eltoriel";

  const isEltRegion = (st) => String(st?.locationId || "").toLowerCase() === LOC_ID;
  const isPostPrologue = (st) => Boolean(st && (st.prologue?.done || Number(st.cycle || 0) >= 11));

  function detectMagoHouseFromFlags(state) {
    const f = { ...(state?._flags || {}), ...(state?.eventDirector?.flags || {}) };
    if (f.mag_casa_targerian) return "targerian";
    if (f.mag_casa_stark) return "stark";
    if (f.mag_casa_lennister) return "lennister";
    if (f.mag_casa_baratheon) return "baratheon";
    return null;
  }

  function ensureImState(state) {
    if (!state) return null;
    state.eltState = state.eltState || {
      side: null,           // null (escolhe pós-prólogo) | "ilha_dos_magos" | "eltoriel"
      house: null,          // "targerian" | "stark" | "lennister" | "baratheon"
      houseInherited: false,
      manaTide: 20,         // 0..100 (Mar de Mana Dissolvida)
      patoApproval: 15,     // 0..100 (Rota Aprendiz Único de Patonildo)
      lillyWisdom: 15,      // 0..100 (Rota Desafio de Sabedoria da Lilly)
      regencyOutcome: null, // null | "aprendiz_patonildo" | "reforma_lilly"
      warTension: 10,       // -100 (Paz) .. +100 (Guerra Aberta) — compartilhado com Eltoriel
      warOutcome: null,     // null | "paz" | "ilha_venceu" | "eltoriel_venceu"
      questStage: 0,
      questDone: false,
      manaBoostCount: 0
    };
    // Herda automaticamente a Casa se o jogador for Mago
    if (!state.eltState.house) {
      const inherited = detectMagoHouseFromFlags(state);
      if (inherited) {
        state.eltState.house = inherited;
        state.eltState.houseInherited = true;
      }
    }
    return state.eltState;
  }

  const isIlhaActive = (st) => isEltRegion(st) && ensureImState(st)?.side === "ilha_dos_magos";

  function getActiveRun() {
    if (window.MVLife?._ACTIVE_RUN) return window.MVLife._ACTIVE_RUN;
    try {
      if (typeof window.MVLife?.Run?.loadRun === "function") return window.MVLife.Run.loadRun();
    } catch (_) {}
    return null;
  }

  function applyFlags(state, flags) {
    if (!state || !Array.isArray(flags)) return;
    state._flags = state._flags || {};
    state.eventDirector = state.eventDirector || { flags: {} };
    state.eventDirector.flags = state.eventDirector.flags || {};
    flags.forEach((f) => {
      if (!f) return;
      const k = String(f).toLowerCase();
      state._flags[k] = true;
      state.eventDirector.flags[k] = true;
    });
  }

  // Zero Flicker: altera Run.FOCUS_DEFS in-place apenas quando o jogador está na Ilha dos Magos
  function syncFocusDefs(state) {
    const Run = window.MVLife?.Run;
    if (!Run || !Array.isArray(Run.FOCUS_DEFS)) return;
    if (!Run._BASE_FOCUS_DEFS) {
      Run._BASE_FOCUS_DEFS = Run.FOCUS_DEFS.map((f) => ({ ...f }));
    }
    if (!state || !isIlhaActive(state) || !PACK?.focusOverrides) return;
    Run.FOCUS_DEFS.forEach((f, idx) => {
      const base = Run._BASE_FOCUS_DEFS[idx];
      if (!base) return;
      if (PACK.focusOverrides[f.id]) Object.assign(f, base, PACK.focusOverrides[f.id]);
    });
  }

  // 1) Evento de Escolha de Lado Pós-Prólogo (Ilha dos Magos vs Eltoriel)
  function buildSideChoiceEvent(state) {
    const ori = String(state?.originId || "humano").toLowerCase();
    const inherited = detectMagoHouseFromFlags(state);
    const magoNote = inherited
      ? ` Como Mago formado na Academia, sua Casa (${PACK?.houses?.[inherited]?.name || inherited}) já aguarda seu retorno.`
      : " Mesmo não sendo Mago, você poderá ingressar na Antiga Academia e escolher sua própria Casa.";

    return {
      id: "ev_elt_spawn_side_choice",
      category: "regional",
      _isEltSideChoice: true,
      npcName: "🌊 FRONTEIRA DO MAR DE MANA • ESCOLHA SEU LADO",
      renderedText: `Eltoriel e a Ilha dos Magos vivem uma disputa interna irreconciliável — ninguém pode permanecer nos dois territórios ao mesmo tempo.${magoNote} De qual lado do oceano você firma sua base?`,
      choices: [
        {
          label: "🏝️ Ilha dos Magos — Antiga Academia, 4 Casas, Mar de Mana, Patonildo & Lilly (Modo Completo)",
          effects: { arcanismo: ori === "mago" ? 6 : 4, vontade: 4 },
          imMod: { setSide: "ilha_dos_magos", mana: 20, routeFlag: "elt_side_ilha_magos" },
          log: "Você cruzou a neblina luminosa do Mar de Mana Dissolvida e pisou na Ilha dos Magos!"
        },
        {
          label: "🏰 Eltoriel — Fortaleza Humana & Tecnologia Militar (Modo Completo: Cerco de Gales, Red & Madara)",
          effects: { experiencia: 5, unidades: 24 },
          imMod: { setSide: "eltoriel", routeFlag: "elt_side_eltoriel" },
          log: "Você atravessou os portões murados de Eltoriel — a tensão contra a Ilha dos Magos já ecoa nos muros."
        }
      ]
    };
  }

  // 2) Ações Diretas da HUD: Escolher Casa, Absorver Maré de Mana, Audiência (Patonildo / Desafio de Sabedoria Lilly)
  function joinHouse(state, houseId) {
    if (!isIlhaActive(state) || !PACK?.houses?.[houseId]) return { ok: false, msg: "Casa inválida." };
    const es = ensureImState(state);
    if (es.house) return { ok: false, msg: `Você já pertence à ${PACK.houses[es.house]?.name || es.house}.` };
    es.house = houseId;
    const h = PACK.houses[houseId];
    applyFlags(state, [`im_casa_${houseId}`]);
    state.stats = state.stats || {};
    if (houseId === "targerian") state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + 5);
    if (houseId === "stark") state.stats.vontade = Math.min(140, (state.stats.vontade || 0) + 5);
    if (houseId === "lennister") state.stats.unidades = (state.stats.unidades || 0) + 22;
    if (houseId === "baratheon") state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + 5);
    const msg = `${h.icon} Você ingressou na ${h.name}! (${h.perk})`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🏫 [Academia] ${msg}`, chips: ["Ilha dos Magos", h.name] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function absorbManaTide(state) {
    if (!isIlhaActive(state)) return { ok: false, msg: "Disponível apenas na Ilha dos Magos." };
    const es = ensureImState(state);
    if (es.manaTide < 35) return { ok: false, msg: "Precisa de 35 de Maré de Mana Dissolvida." };
    es.manaTide -= 35;
    es.manaBoostCount += 1;
    state.stats = state.stats || {};
    const arcGain = es.house === "targerian" || String(state.originId || "").toLowerCase() === "mago" ? 7 : 5;
    state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + arcGain);

    // Acelera proficiência de Técnica Mágica (se existir)
    let techNote = "";
    const magTech = (state.techniques || []).find((t) => t && t.stat === "arcanismo");
    if (magTech) {
      magTech.prof = Math.min(magTech.profMax || 4, Number(magTech.prof || 0) + 1);
      techNote = ` • +1 Prof em ${magTech.name}`;
    }
    if (es.manaBoostCount === 1 && state.fighter) {
      state.fighter.pg = Number(state.fighter.pg || 55) + 5;
      techNote += " • +5 PG permanente";
    }
    const msg = `🌊 Maré de Mana absorvida (-35 Mana → +${arcGain} Arcanismo${techNote})!`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🌊 [Mar de Mana] ${msg}`, chips: ["Ilha dos Magos"] });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  // Evento de Audiência: Virar o Único Aprendiz de Patonildo OU Desafio de Sabedoria com Lilly
  function buildRegencyAudienceEvent(state) {
    const es = ensureImState(state);
    if (es.regencyOutcome) return null;

    const canApprentice = es.patoApproval >= 40 || Number(state.stats?.arcanismo || 0) >= 48;
    const canWisdomTrial = es.lillyWisdom >= 35 || Number(state.stats?.experiencia || 0) >= 42 || Number(state.stats?.vontade || 0) >= 42;

    const choices = [];
    if (canApprentice) {
      choices.push({
        label: "👑 Reivindicar a vaga de Único Aprendiz do Arquimago Patonildo (+10 PG, +25 HP, +8 Arc)",
        effects: { arcanismo: 8, vontade: 6 },
        imMod: { regencyOutcome: "aprendiz_patonildo", pgBonus: 10, hpBonus: 25, routeFlag: "im_aprendiz_patonildo" },
        log: "Patonildo apagou os fogos-fátuos com um estalo e declarou você seu ÚNICO aprendiz na Ilha dos Magos!"
      });
    } else {
      choices.push({
        label: "🔥 Submeter-se ao teste preparatório de Patonildo (+18 Aprovação • +4 Arc)",
        effects: { arcanismo: 4, saude: -5 },
        imMod: { patoApproval: 18, mana: 12 },
        log: "Você ainda não provou ser digno da vaga única, mas chamou a atenção do Arquimago."
      });
    }

    if (canWisdomTrial) {
      choices.push({
        label: "📖 [Com Lilly] Iniciar o Desafio de Sabedoria contra Patonildo (Derrubar a Regência sem combate!)",
        imStartWisdomTrial: true,
        log: "Você e a Diretora Lilly convocaram o Tribunal das 4 Casas para o Desafio de Sabedoria!"
      });
    } else {
      choices.push({
        label: "📖 Estudar doutrina arcana com a Diretora Lilly (+18 Sabedoria • +4 Exp)",
        effects: { experiencia: 4, amizade: 4 },
        imMod: { wisdom: 18 },
        log: "Lilly preparou argumentos decisivos para você enfrentar a mente de Patonildo."
      });
    }

    choices.push({ label: "Adiar a audiência política", effects: { vontade: 2 }, log: "Você decidiu observar a política da Ilha por mais um ciclo." });

    return {
      id: `ev_im_regency_${state.cycle || 12}`,
      category: "regional",
      _isImRegency: true,
      npcName: "🏛️ AUDIÊNCIA DA ILHA: PATONILDO × LILLY",
      renderedText: `A regência da Ilha dos Magos está em disputa silenciosa. Patonildo (Aprovação ${es.patoApproval}/40) busca um único aprendiz e não pode ser vencido na força bruta. Lilly (Sabedoria ${es.lillyWisdom}/35) propõe derrubá-lo em um Desafio de Sabedoria diante das 4 Casas.`,
      choices
    };
  }

  // Desafio de Sabedoria (Enigma Arcano & Político contra Patonildo — sem combate físico)
  function buildWisdomTrialEvent(state) {
    const exp = Number(state.stats?.experiencia || 0);
    const arc = Number(state.stats?.arcanismo || 0);
    const highMind = (exp + arc) >= 85 || ensureImState(state).lillyWisdom >= 50;

    return {
      id: `ev_im_wisdom_trial_${state.cycle || 14}`,
      category: "regional",
      _isImWisdomTrial: true,
      npcName: "⚖️ DESAFIO DE SABEDORIA • TRIBUNAL DAS 4 CASAS",
      renderedText: "Diante das 4 Casas e da Diretora Lilly, Patonildo cruza os braços e lança a pergunta que derrubou todos os rivais anteriores: \"A Ilha nasceu da fenda do Nexus, despencou dos céus e só não afundou pela força da magia. Por que um Arquimago deveria dividir autoridade com tratados e comércio?\"",
      choices: [
        {
          label: "⚖️ Responder com a Doutrina do Equilíbrio: \"Poder sem raiz se isola e cai como a Ilha caiu dos céus; só alianças e a Academia sustentam o futuro.\"",
          effects: { experiencia: 9, amizade: 8, vontade: 7 },
          imMod: highMind
            ? { regencyOutcome: "reforma_lilly", pgBonus: 8, hpBonus: 24, warShift: -25, routeFlag: "im_reforma_lilly_venceu" }
            : { wisdom: 20, warShift: -15, routeFlag: "im_desafio_empate" },
          log: highMind
            ? "Silêncio absoluto no salão. Até Patonildo reconheceu a derrota no argumento e recuou para sua torre — Lilly assumiu a Reforma da Academia com você como Chanceler!"
            : "Seu argumento abalou o Conselho e enfraqueceu Patonildo, mas ele segurou a votação por um fio — acumule mais Sabedoria para o golpe final!"
        },
        {
          label: "🌀 Responder com a Lei do Mar de Mana: \"A mana dissolvida flui para o oceano inteiro — prender a Ilha no isolamento sufoca a própria fonte que nos mantém vivos.\"",
          effects: { arcanismo: 9, experiencia: 7, vontade: 6 },
          imMod: { regencyOutcome: "reforma_lilly", pgBonus: 9, hpBonus: 22, mana: 25, warShift: -20, routeFlag: "im_reforma_lilly_venceu" },
          log: "As 4 Casas ergueram seus estandartes em uníssono! Sem disparar um único feitiço, você venceu Patonildo no Desafio de Sabedoria e coroou a Reforma da Diretora Lilly!"
        },
        {
          label: "🔥 Tentar intimidar Patonildo no tribunal com ameaça direta",
          effects: { saude: -15, vontade: 4 },
          imMod: { patoApproval: -20, wisdom: -10 },
          log: "Patonildo apenas riu enquanto fogos-fátuos mentais silenciaram sua voz — ninguém vence o Arquimago na força bruta."
        }
      ]
    };
  }

  // 3) Quest de Continente (3 Etapas Ramificadas — Paz, Destruição ou Perda para Eltoriel)
  function buildContinentQuestStage(state, stageNum) {
    const q = PACK?.continentQuest;
    if (!q || !Array.isArray(q.stages)) return null;
    const raw = q.stages.find((s) => s.stage === stageNum);
    if (!raw) return null;
    const ev = JSON.parse(JSON.stringify(raw));
    ev.renderedText = ev.text;
    ev._isImQuest = true;

    const es = ensureImState(state);
    ev.choices.forEach((ch) => {
      if (ch.imBossFight && PACK?.eltorielBoss) {
        const b = PACK.eltorielBoss;
        ch.questCombat = {
          enemy: { name: b.name, icon: b.icon, hp: b.hp, pg: b.pg, def: b.def, xp: b.xp, uni: b.uni, skills: b.skills },
          onWin: {
            effects: { arcanismo: 10, vontade: 8 },
            imMod: { ...(ch.imMod || {}), pgBonus: 12, hpBonus: 30 },
            log: "🔥 A Nau Capitânia de Eltoriel caiu em chamas no Mar de Mana! A Ilha dos Magos provou sua supremacia!"
          }
        };
      }
    });

    if (stageNum === 2 && es.regencyOutcome === "aprendiz_patonildo") {
      ev.choices.push({
        label: "👑 [Aprendiz de Patonildo] Assumir o comando das defesas com o selo do Arquimago",
        effects: { arcanismo: 9, vontade: 7 },
        imMod: { nextStage: 3, mana: 25, warShift: 15, routeFlag: "im_q_selo_patonildo" },
        log: "Com o selo do único aprendiz de Patonildo, todas as 4 Casas acataram suas ordens."
      });
    } else if (stageNum === 2 && es.regencyOutcome === "reforma_lilly") {
      ev.choices.push({
        label: "📖 [Chanceler de Lilly] Convocar a liga das 4 Casas para um pacto de abertura",
        effects: { amizade: 9, experiencia: 7, unidades: 30 },
        imMod: { nextStage: 3, warShift: -30, routeFlag: "im_q_pacto_lilly" },
        log: "Sob a reforma de Lilly, a Ilha apresentou uma frente diplomática impecável."
      });
    }

    return ev;
  }

  function applyImMod(state, mod) {
    if (!state || !mod) return;
    const es = ensureImState(state);
    if (mod.setSide) {
      es.side = mod.setSide;
      syncFocusDefs(state);
    }
    if (mod.mana) es.manaTide = Math.max(0, Math.min(100, Number(es.manaTide || 0) + Number(mod.mana)));
    if (mod.patoApproval) es.patoApproval = Math.max(0, Math.min(100, Number(es.patoApproval || 0) + Number(mod.patoApproval)));
    if (mod.wisdom) es.lillyWisdom = Math.max(0, Math.min(100, Number(es.lillyWisdom || 0) + Number(mod.wisdom)));
    if (mod.warShift) es.warTension = Math.max(-100, Math.min(100, Number(es.warTension || 0) + Number(mod.warShift)));
    if (mod.regencyOutcome) es.regencyOutcome = mod.regencyOutcome;
    if (mod.warOutcome) es.warOutcome = mod.warOutcome;
    if (mod.nextStage) es.questStage = Number(mod.nextStage);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }
    if (mod.finishQuest) {
      es.questStage = 4;
      es.questDone = true;
      if (mod.endingFlag) applyFlags(state, [mod.endingFlag]);
      if (mod.mood && state.livingWorld?.continents?.[LOC_ID]) {
        state.livingWorld.continents[LOC_ID].mood = mod.mood;
      }
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `🏆 [Crise do Mar de Mana Concluída] ${mod.endingLabel || "Destino Selado"}!`,
        chips: ["Ilha dos Magos", "Quest Concluída"]
      });
    }
  }

  // 4) Wrappers (WorldPulse + Run + PvE)
  function installWrappers() {
    const WP = window.MVLife?.WorldPulse;
    if (WP && !WP._imWrapped && typeof WP.applyCycleMechanics === "function") {
      WP._imWrapped = true;
      const origApply = WP.applyCycleMechanics;
      WP.applyCycleMechanics = function (state, focus) {
        window.MVLife._ACTIVE_RUN = state;
        syncFocusDefs(state);
        const prevLen = Array.isArray(state?.chronicle) ? state.chronicle.length : 0;
        const logs = origApply.apply(this, arguments) || [];
        if (!isIlhaActive(state) || !isPostPrologue(state)) return logs;

        if (Array.isArray(state.chronicle) && state.chronicle.length > prevLen) {
          const added = state.chronicle.length - prevLen;
          for (let i = added - 1; i >= 0; i--) {
            const it = state.chronicle[i];
            if (it && Array.isArray(it.chips) && ((it.chips.includes("Mundo Vivo v3.0") || it.chips.includes("Crônica do Mundo")) || it.chips.includes("Crônica do Mundo")) && String(it.text || "").includes("[Eltoriel")) {
              state.chronicle.splice(i, 1);
            }
          }
        }

        const es = ensureImState(state);
        const ori = String(state.originId || "humano").toLowerCase();
        const f = String(focus || state.currentFocus || "equilibrado").toLowerCase();
        state.stats = state.stats || {};

        let manaGain = 10;
        let note = "🏝️ [Ilha dos Magos] Rotina acadêmica concluída na costa do Mar de Mana.";

        if (f === "treino_magico") {
          const a = (ori === "mago" || es.house === "targerian") ? 6 : 4;
          state.stats.arcanismo = Math.min(140, (state.stats.arcanismo || 0) + a);
          manaGain = 18;
          const magTech = (state.techniques || []).find((t) => t && t.stat === "arcanismo");
          if (magTech && Math.random() < 0.5) {
            magTech.prof = Math.min(magTech.profMax || 4, Number(magTech.prof || 0) + 1);
          }
          note = `🌊 [Mar de Mana] Treino intensivo rendeu +${a} Arcanismo e +${manaGain} Mana.`;
        } else if (f === "experiencia") {
          state.stats.experiencia = Math.min(140, (state.stats.experiencia || 0) + 4);
          es.lillyWisdom = Math.min(100, es.lillyWisdom + 12);
          note = "📜 [Grimórios da Academia] Estudou tratados antigos (+4 Exp • +12 Sabedoria).";
        } else if (f === "trabalho" || f === "trabalhar") {
          const uGain = 16 + (es.house === "lennister" ? 10 : 0) + (ori === "humano" ? 6 : 0);
          state.stats.unidades = (state.stats.unidades || 0) + uGain;
          es.warTension = Math.max(-100, es.warTension - 5);
          note = `⛵ [Porto Aberto] Comércio de cristais de mana rendeu +${uGain} Uni.`;
        } else if (f === "social" || f === "amizade" || f === "socializar") {
          state.stats.amizade = Math.min(140, (state.stats.amizade || 0) + 4);
          es.lillyWisdom = Math.min(100, es.lillyWisdom + 8);
          es.patoApproval = Math.min(100, es.patoApproval + 8);
          note = "🏛️ [Conselho da Ilha] Ganhou prestígio junto às 4 Casas (+4 Ami).";
        } else if (f === "treino_fisico") {
          const at = es.house === "baratheon" ? 5 : 3;
          state.stats.atletismo = Math.min(140, (state.stats.atletismo || 0) + at);
          es.patoApproval = Math.min(100, es.patoApproval + 8);
          note = `⚔️ [Bestas da Costa] Protegeu o píer (+${at} Atl • +8 Aprovação Patonildo).`;
        } else if (f === "descansar") {
          state.stats.saude = Math.min(100, (state.stats.saude || 60) + 10);
          manaGain = 8;
          note = "☁️ [Torre Calma] Recuperou +10 Saúde extra na Academia.";
        }

        es.manaTide = Math.min(100, Number(es.manaTide || 0) + manaGain);
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Ano ${state.cycle || 1}`,
          text: note,
          chips: ["Ilha dos Magos", `Mana ${es.manaTide}`]
        });
        return logs;
      };
    }

    const Run = window.MVLife?.Run;
    if (Run && !Run._imWrapped) {
      Run._imWrapped = true;

      ["saveRun", "setRunFocus", "createRun"].forEach((fn) => {
        if (typeof Run[fn] === "function") {
          const orig = Run[fn];
          Run[fn] = function (state) {
            const res = orig.apply(this, arguments);
            const target = fn === "createRun" ? res : state;
            if (target && typeof target === "object") {
              window.MVLife._ACTIVE_RUN = target;
              syncFocusDefs(target);
            }
            return res;
          };
        }
      });

      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          window.MVLife._ACTIVE_RUN = state;
          if (state && isEltRegion(state) && isPostPrologue(state) && !state.pendingEvent) {
            const es = ensureImState(state);
            const cyc = Number(state.cycle || 11);

            // 1) Escolha de Lado obrigatória logo após o prólogo
            if (!es.side) {
              state.pendingEvent = buildSideChoiceEvent(state);
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }

            syncFocusDefs(state);

            // 2) Quest de Continente da Ilha dos Magos (Ciclos 13 / 16 / 19)
            if (es.side === "ilha_dos_magos" && !es.questDone) {
              if (es.questStage === 0 && cyc >= 13) {
                es.questStage = 1;
                state.pendingEvent = buildContinentQuestStage(state, 1);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (es.questStage === 2 && cyc >= 16) {
                state.pendingEvent = buildContinentQuestStage(state, 2);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
              if (es.questStage === 3 && cyc >= 19) {
                state.pendingEvent = buildContinentQuestStage(state, 3);
                if (typeof Run.saveRun === "function") Run.saveRun(state);
                return state;
              }
            }
          }
          return origStep.apply(this, arguments);
        };
      }

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          window.MVLife._ACTIVE_RUN = state;
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target && isEltRegion(target)) {
            if (picked?.imMod) applyImMod(target, picked.imMod);
            if (picked?.imStartWisdomTrial) {
              target.pendingEvent = buildWisdomTrialEvent(target);
            }
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._imWrapped) {
      PvE._imWrapped = true;
      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.imMod && !cb._imOnWinApplied) {
          cb._imOnWinApplied = true;
          applyImMod(state, cb.questOnWin.imMod);
          try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
        }
      };
      if (typeof PvE.stepPveTurn === "function") {
        const orig = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state) { const r = orig.apply(this, arguments); handleWin(state); return r; };
      }
      if (typeof PvE.finishPveAndReturn === "function") {
        const orig = PvE.finishPveAndReturn;
        PvE.finishPveAndReturn = function (state) { handleWin(state); return orig.apply(this, arguments); };
      }
    }
  }

  // 5) HUD Interativa da Ilha dos Magos (Casas + Mar de Mana + Regência Patonildo/Lilly + Tensão Eltoriel)
  function renderImHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    const existingHud = document.getElementById("mv-im-hud");
    if (!run || !isIlhaActive(run) || run.phase !== "cycles") {
      if (existingHud) existingHud.remove();
      return;
    }
    const focusCard = document.querySelector(".focus-btn-v2")?.closest(".side-card");
    if (!focusCard) return;

    const es = ensureImState(run);
    const hObj = es.house ? PACK?.houses?.[es.house] : null;
    const regStatus = es.regencyOutcome === "aprendiz_patonildo"
      ? "👑 Aprendiz de Patonildo"
      : es.regencyOutcome === "reforma_lilly"
        ? "📖 Chanceler de Lilly"
        : `Pato ${es.patoApproval} • Lilly ${es.lillyWisdom}`;
    const warPct = Math.round((es.warTension + 100) / 2);
    const warLabel = es.warTension <= -20 ? "🕊️ Rumo à Paz" : es.warTension >= 25 ? "🔥 Rumo à Guerra" : "⚖️ Tensão Instável";

    const houseBar = hObj
      ? `<div style="font-size:11px;color:#bfdbfe;margin-bottom:6px;">${hObj.icon} <b>${hObj.name}</b> ${es.houseInherited ? '<span style="color:#93c5fd;">(Herdada do Mago)</span>' : ""}</div>`
      : `<div style="display:flex;gap:3px;flex-wrap:wrap;margin-bottom:6px;">` +
        ["targerian", "stark", "lennister", "baratheon"].map((id) => {
          const h = PACK?.houses?.[id];
          return h ? `<button type="button" data-im-house="${id}" style="flex:1;padding:3px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(96,165,250,0.45);background:rgba(30,58,138,0.65);color:#dbeafe;cursor:pointer;">${h.icon} ${h.name.replace("Casa ", "")}</button>` : "";
        }).join("") + `</div>`;

    let hud = existingHud;
    if (!hud) {
      hud = document.createElement("div");
      hud.id = "mv-im-hud";
      hud.style.cssText = "margin-bottom:10px;padding:10px;border-radius:10px;background:linear-gradient(135deg,rgba(15,28,60,0.94),rgba(20,18,48,0.94));border:1px solid rgba(96,165,250,0.48);font-size:12px;";
      focusCard.insertBefore(hud, focusCard.firstChild);
    }

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:#bfdbfe;">🏝️ Ilha dos Magos</strong>
        <span style="font-size:10.5px;color:#93c5fd;font-weight:700;">${regStatus}</span>
      </div>
      ${houseBar}
      <div style="font-size:11px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:4px;">
        <span>🌊 Mana: <b style="color:#38bdf8;">${es.manaTide}/100</b></span>
        <span>Eltoriel: ${warLabel}</span>
      </div>
      <div style="height:6px;background:linear-gradient(90deg,#10b981 0%,#ef4444 100%);border-radius:999px;position:relative;margin-bottom:7px;">
        <div style="position:absolute;top:-2px;left:calc(${warPct}% - 4px);width:8px;height:10px;background:#fff;border-radius:3px;"></div>
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        <button type="button" data-im-act="mana" ${es.manaTide < 35 ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(56,189,248,0.55);background:rgba(12,74,110,0.75);color:#e0f2fe;cursor:pointer;opacity:${es.manaTide < 35 ? "0.5" : "1"};">🌊 Absorver (35)</button>
        <button type="button" data-im-act="audience" ${es.regencyOutcome ? "disabled" : ""} style="flex:1;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(168,85,247,0.55);background:rgba(88,28,135,0.75);color:#f3e8ff;cursor:pointer;opacity:${es.regencyOutcome ? "0.5" : "1"};">🏛️ Patonildo/Lilly</button>
      </div>
      ${feedbackMsg ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(56,189,248,0.2);border:1px solid rgba(56,189,248,0.45);color:#e0f2fe;font-size:11px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._IM_DOM_BOUND) return;
    window.MVLife._IM_DOM_BOUND = true;

    document.addEventListener("click", (e) => {
      const hBtn = e.target.closest("[data-im-house]");
      if (hBtn) {
        const run = getActiveRun();
        if (!run) return;
        renderImHud(joinHouse(run, hBtn.dataset.imHouse).msg);
        return;
      }
      const actBtn = e.target.closest("[data-im-act]");
      if (!actBtn || actBtn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = actBtn.dataset.imAct;
      if (act === "mana") renderImHud(absorbManaTide(run).msg);
      else if (act === "audience") {
        const ev = buildRegencyAudienceEvent(run);
        if (ev) {
          run.pendingEvent = ev;
          try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
          renderImHud("🏛️ Audiência convocada! Clique em +1 ou aguarde o evento abrir.");
        }
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (!document.getElementById("mv-im-hud") && document.querySelector(".focus-btn-v2")) {
          renderImHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyPackData(data) {
    if (!data) return;
    PACK = data;
    window.MVLife._PACK_ILHA_MAGOS = data;
    syncFocusDefs(getActiveRun());
    if (typeof window.MVLife?.WorldRemember?.registerContinentPack === "function") {
      window.MVLife.WorldRemember.registerContinentPack("ilha_dos_magos", {
        name: data.meta?.name || "Ilha dos Magos",
        events: data.events || []
      });
    }
    renderImHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (PACK) {
      applyPackData(PACK);
    } else if (typeof fetch === "function") {
      fetch("./data/continent-ilha-magos.json?v=3.7.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyPackData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 440);
  }

  window.MVLife.ContinentIlhaMagos = {
    init,
    applyPackData,
    syncFocusDefs,
    buildSideChoiceEvent,
    joinHouse,
    absorbManaTide,
    buildRegencyAudienceEvent,
    buildWisdomTrialEvent,
    buildContinentQuestStage
  };
})();
