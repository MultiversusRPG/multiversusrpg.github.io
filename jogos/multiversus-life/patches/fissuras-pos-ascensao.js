(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._FISSURAS_POS_ASC_LOADED) return;
  window.MVLife._FISSURAS_POS_ASC_LOADED = true;

  let DATA = window.MVLife._FISSURAS_POS_ASC_DATA || null;
  let EP_REG = false;

  const isFIS = (st) => String(st?.locationId || "").toLowerCase() === "fissuras";
  const isPostAscension = (st) => Boolean(st && isFIS(st) && st.ascState?.done && !st.ascState?.active);
  const ORK_REGEX = /\b(ork|orks|uruk|uruks|warboss|boyz|nobz|waaagh|waaaagh)\b/i;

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

  function awardXp(state, amt, label = "Fissuras Pós-Ascensão") {
    if (!state || !amt) return;
    try {
      if (typeof window.MVLife?.CharacterSheet?.awardRunXp === "function") {
        window.MVLife.CharacterSheet.awardRunXp(state, amt, label);
      } else {
        state.runXp = Number(state.runXp || 0) + Number(amt);
      }
    } catch (_) {}
  }

  function ensurePostState(state) {
    if (!state) return null;
    const fs = window.MVLife?.ContinentFissuras?.ensureFisState?.(state) || (state.fisState = state.fisState || {});
    if (!fs.postAsc) {
      fs.postAsc = {
        activeFissure: "principal", // "principal" | "sd1" | "ne1"
        orkDomination: 15,          // 0..100% — sobe +10% todo ciclo na Fissura Principal após a Ascensão
        orkEscalation: 0,           // +1 a cada combate Ork (anti-farm infinito)
        // SD-1: D.R.A.G.O.N. & Hades
        sd1DragonStage: 0,          // 0..3
        sd1HadesStage: 0,           // 0..2
        // NE-1: Battle Royale, Academia Wo & Raccoon City
        ne1BrRound: 0,              // 0..3 (3 = campeão)
        ne1WoCount: 0,
        ne1RaccoonDone: false
      };
    }
    return fs.postAsc;
  }

  function grantItem(state, itemKey) {
    const raw = DATA?.rewardItems?.[itemKey];
    if (!state || !raw) return null;
    state.acquiredItems = state.acquiredItems || [];
    if (state.acquiredItems.some((x) => x && x.id === raw.id)) return raw;
    const it = JSON.parse(JSON.stringify(raw));
    it.rpText = it.rpText || it.rpDesc || it.desc || "";
    it.effectText = it.effectText || it.desc || "";
    state.acquiredItems.push(it);
    if (state.fighter) {
      if (it.pg) state.fighter.pg = Number(state.fighter.pg || 55) + Number(it.pg);
      if (it.hp) { state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(it.hp); state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(it.hp)); }
      if (it.def) state.fighter.defense = Number(state.fighter.defense || 8) + Number(it.def);
      if (it.nx) { state.fighter.nexusMax = Number(state.fighter.nexusMax || 90) + Number(it.nx); state.fighter.nexus = Math.min(state.fighter.nexusMax, Number(state.fighter.nexus || 90) + Number(it.nx)); }
    }
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🎁 [Fissuras] Recebeu ${it.icon} ${it.name} (${it.rarity}) — ${it.effectText}`, chips: ["As Fissuras", `Rank ${it.rarity}`] });
    return it;
  }

  // ==================== 1) ESCALADA ANTI-FARM DOS ORKS + SEM FUGA ====================
  function scaleOrkEnemy(enemy, escalation) {
    const esc = Math.max(0, Number(escalation || 0));
    const hpMult = 1 + esc * 0.18;
    const pgMult = 1 + esc * 0.14;
    const defAdd = esc * 2;
    return {
      ...enemy,
      name: esc > 0 ? `${enemy.name} [WAAAAGH! +${esc}]` : enemy.name,
      hp: Math.round(Number(enemy.hp || 200) * hpMult),
      hpMax: Math.round(Number(enemy.hpMax || enemy.hp || 200) * hpMult),
      pg: Math.round(Number(enemy.pg || 60) * pgMult),
      def: Number(enemy.def || 10) + defAdd
    };
  }

  function isOrkCombat(cb) {
    if (!cb) return false;
    if (cb._isOrkNoFlee) return true;
    const enemies = Array.isArray(cb.enemies) ? cb.enemies : [];
    return enemies.some((e) => ORK_REGEX.test(String(e?.name || "")));
  }

  // ==================== 2) MARCOS RESTANTES DA FISSURA PRINCIPAL (PÓS-ASCENSÃO) ====================
  function buildRemainingLandmarksEvent(state) {
    const ps = ensurePostState(state);
    const asc = state.ascState || {};
    const ext = asc.extB || {};
    const choices = [];

    // Se Domínio Ork >= 70%, Orks interceptam o caminho antes!
    if (ps.orkDomination >= 70) {
      const ork = scaleOrkEnemy(DATA.enemies.ork_interceptador, ps.orkEscalation);
      return {
        id: `ev_fis_ork_intercept_${state.cycle}`,
        category: "regional",
        _isPostFis: true,
        npcName: `🪓 CERCO ORK (${ps.orkDomination}% DOMÍNIO) • CAMINHO BLOQUEADO!`,
        renderedText: `Os Orks dominaram ${ps.orkDomination}% da Fissura Principal após a Ascensão! Uma horda escalada bloqueou seu acesso aos marcos antigos — e o WAAAAGH! não fecha com fujões!`,
        choices: [
          {
            label: `⚔️ Esmagar ${ork.name} (HP ${ork.hp} • PG ${ork.pg} • SEM FUGA! Reduz -30% Domínio Ork)`,
            questCombat: {
              enemy: ork,
              _isOrkNoFlee: true,
              onWin: {
                effects: { atletismo: 7, unidades: 75 },
                postMod: { orkDomDelta: -30, bumpOrkEsc: true, xp: 200 },
                log: "🪓 Você rompeu o bloqueio Ork (-30% Domínio) — mas o próximo bando virá ainda mais forte!"
              }
            },
            log: "Você encarou a horda Ork no meio da Fissura Principal!"
          }
        ]
      };
    }

    if (!ext.dragonEggClaimed && window.MVLife?.AscensaoExpansaoB?.buildDragonNestEvent) {
      choices.push({ label: "🐉 Ir ao Ninho do Dragão (Ovo → Passiva Companheiro Dragão)", openLandmark: "ninho", log: "Rumo ao Monte Gélido!" });
    }
    if (!ext.winterfellDone && window.MVLife?.AscensaoExpansaoB?.buildWinterfellEvent) {
      choices.push({ label: "❄️ Ir a Winterfell (Rei Gelado & Coroa da Loucura)", openLandmark: "winterfell", log: "Rumo a Winterfell!" });
    }
    if (!asc.simonDefeated && window.MVLife?.AscensaoFissura?.buildSimonEvent) {
      choices.push({ label: "🌟 Ir ao Caminho de Estrelas (Simon → Lâmina Simoso)", openLandmark: "simon", log: "Rumo ao Caminho de Estrelas!" });
    }
    if (Number(asc.duelistStage || 0) < 2 && window.MVLife?.AscensaoFissura?.buildDuelistaEvent) {
      choices.push({ label: `🔥 Ir ao encontro d'O Duelista (${asc.duelistStage || 0}/2 → Chamas/Dualiso)`, openLandmark: "duelista", log: "Rumo ao Duelista!" });
    }
    if (!choices.length) {
      choices.push({
        label: "🪓 Fazer Varredura contra Bando Ork na Serra do Granizo (-25% Domínio • +1 Cristal • SEM FUGA!)",
        questCombat: {
          enemy: scaleOrkEnemy(DATA.enemies.ork_interceptador, ps.orkEscalation),
          _isOrkNoFlee: true,
          onWin: { effects: { unidades: 70 }, postMod: { orkDomDelta: -25, bumpOrkEsc: true, crystals: 1, xp: 170 }, log: "🪓 Varredura concluída (-25% Domínio Ork)!" }
        },
        log: "Você marchou contra os Orks na Serra do Granizo!"
      });
    }
    choices.push({ label: "Voltar para New Tokyo", effects: { vontade: 2 }, log: "Você retornou à Estação 9 3/4." });

    return {
      id: `ev_fis_landmarks_${state.cycle}`,
      category: "regional",
      _isPostFis: true,
      npcName: `🧭 MARCOS DA FISSURA PRINCIPAL (Domínio Ork: ${ps.orkDomination}%)`,
      renderedText: "Mesmo após o fim da Ascensão, os marcos da Fissura Principal continuam acessíveis — mas a cada ciclo os Orks tomam mais território e ficam mais fortes a cada confronto.",
      choices: choices.slice(0, 5)
    };
  }

  // ==================== 3) FISSURA SD-1: D.R.A.G.O.N. (3 ETAPAS) & HADES (2 ETAPAS) ====================
  function buildSd1DragonEvent(state) {
    const ps = ensurePostState(state);
    if (ps.sd1DragonStage === 0) {
      return {
        id: `ev_sd1_dragon_1_${state.cycle}`,
        category: "regional",
        _isPostFis: true,
        npcName: "🐉 [SD-1] D.R.A.G.O.N. (1/3) • THE FIRST ROCK",
        renderedText: "Cruzando o portal para a Fissura SD-1, você encontra a clareira da Nova Central da D.R.A.G.O.N. em coexistência com o brilho azulado do Reino de Hades. Na divisão The First Rock, agentes recém-chegados organizam suprimentos contra a CPJAUR.",
        choices: [
          { label: "🐉 Ajudar na logística da Divisão Human e registrar acesso à Central (+75 Uni • +120 XP • +D.R.A.G.O.N.)", effects: { unidades: 75, amizade: 6 }, postMod: { sd1DragonStage: 1, xp: 120, dragonAdd: 12 }, log: "Você ganhou passe livre na Nova Central da D.R.A.G.O.N. em SD-1!" }
        ]
      };
    }
    if (ps.sd1DragonStage === 1) {
      return {
        id: `ev_sd1_dragon_2_${state.cycle}`,
        category: "regional",
        _isPostFis: true,
        npcName: "🐉 [SD-1] D.R.A.G.O.N. (2/3) • THE ARCHIVES & THE CENTER",
        renderedText: "Na Sala de Reunião de 6 cadeiras temáticas, Data & Hell (Divisão Dice) e Kaiba (Divisão Robot / The Center) oferecem acesso a tecnologia secreta fora do radar da CPJAUR.",
        choices: [
          { label: "🤖 Treinar nos laboratórios de The Center com Kaiba (+8 Arc • +7 Exp • +150 XP)", effects: { arcanismo: 8, experiencia: 7 }, postMod: { sd1DragonStage: 2, xp: 150, dragonAdd: 14 }, log: "Kaiba aprovou sua eficiência técnica nos simuladores do Segundo Nexus!" },
          { label: "🕵️ Cruzar relatórios com Data & Hell na Divisão Dice (+9 Exp • +85 Uni • +140 XP)", effects: { experiencia: 9, unidades: 85 }, postMod: { sd1DragonStage: 2, xp: 140, dragonAdd: 14 }, log: "Você saiu com inteligência estratégica valiosa para o Lobby." }
        ]
      };
    }
    const b = DATA.enemies.pesadelo_hellania_sd1;
    return {
      id: `ev_sd1_dragon_3_${state.cycle}`,
      category: "arc",
      _isPostFis: true,
      npcName: "👁️ [SD-1] D.R.A.G.O.N. (3/3) • OPERAÇÃO DIVISÃO DEVIL (HX)",
      renderedText: "Alarme vermelho na Nova Central! Um Pesadelo escapado de Hellânia rompeu a borda de SD-1 — HX convoca você para conter a criatura ao lado da Divisão Devil!",
      choices: [
        {
          label: "⚔️ Enfrentar o Pesadelo de Hellânia (Boss PvE • Insígnia D.R.A.G.O.N. SS + 340 XP!)",
          questCombat: {
            enemy: { ...b },
            onWin: {
              effects: { vontade: 9, arcanismo: 7 },
              postMod: { sd1DragonStage: 3, grantItemKey: "insignia_dragon_sd1", xp: 340, uni: 140, dragonAdd: 25, routeFlag: "fis_sd1_dragon_done" },
              log: "🏆 PESADELO CONTIDO! HX entregou a você a Insígnia da Nova Central D.R.A.G.O.N.!"
            }
          },
          log: "Você avançou ao lado dos Devils contra o Pesadelo de Hellânia!"
        }
      ]
    };
  }

  function buildSd1HadesEvent(state) {
    const ps = ensurePostState(state);
    const isMonster = String(state?.originId || "").toLowerCase() === "monstro";
    if (ps.sd1HadesStage === 0) {
      return {
        id: `ev_sd1_hades_1_${state.cycle}`,
        category: "regional",
        _isPostFis: true,
        npcName: "🔥 [SD-1] REINO DE HADES (1/2) • A CIDADE DAS MALDIÇÕES",
        renderedText: `Na fronteira azulada de SD-1 ergue-se o novo domínio corporativo de Hades (transferido de Atlântida e guardado por Cérbero). Aqui maldições vivem e trabalham em ordem sob a lei do Submundo.${isMonster ? " Como Monstro, você é recebido sem qualquer preconceito pelos cidadãos de Hades!" : ""}`,
        choices: [
          { label: "🔥 Firmar contrato na corte de Hades e inspecionar a barreira com Cérbero (+75 Uni • +130 XP • +6 Von)", effects: { unidades: 75, vontade: 6, amizade: isMonster ? 8 : 5 }, postMod: { sd1HadesStage: 1, xp: 130 }, log: "Cérbero rosnou em aprovação — Hades convocou você para a defesa do perímetro." }
        ]
      };
    }
    const b = DATA.enemies.invasor_barreira_hades;
    return {
      id: `ev_sd1_hades_2_${state.cycle}`,
      category: "arc",
      _isPostFis: true,
      npcName: "🔥 [SD-1] REINO DE HADES (2/2) • DEFESA DA BARREIRA DE CÉRBERO",
      renderedText: "Um Caçador de Almas atacou os operários do Submundo tentando romper a barreira erguida ao redor do território de Hades!",
      choices: [
        {
          label: "⚔️ Proteger a cidade de Hades ao lado de Cérbero (Boss PvE • Selo do Submundo SS + 260 XP!)",
          questCombat: {
            enemy: { ...b },
            onWin: {
              effects: { vontade: 8, amizade: 7 },
              postMod: { sd1HadesStage: 2, grantItemKey: "selo_hades_sd1", xp: 260, uni: 120, routeFlag: "fis_sd1_hades_done" },
              log: "🔥 Hades agradeceu sua lealdade concedendo o Selo do Submundo!"
            }
          },
          log: "Você e Cérbero cercaram o invasor diante dos portões de Hades!"
        }
      ]
    };
  }

  // ==================== 4) FISSURA NE-1: BATTLE ROYALE (3 RODADAS), ACADEMIA WO & RACCOON CITY ====================
  function buildNe1BattleRoyaleEvent(state) {
    const ps = ensurePostState(state);
    if (ps.ne1BrRound === 0) {
      const b = DATA.enemies.br_r1_rivais;
      return {
        id: `ev_ne1_br_1_${state.cycle}`,
        category: "arc",
        _isPostFis: true,
        npcName: "🏆 [NE-1] BATTLE ROYALE (RODADA 1/3) • PERÍMETRO",
        renderedText: "As sirenes da Fissura NE-1 disparam: começou o Battle Royale! O anel dimensional fecha sobre a zona de saque enquanto caçadores armados avançam para o centro.",
        choices: [
          {
            label: "⚔️ Enfrentar a Dupla de Caçadores pelo drop inicial (PvE • +85 Uni • +150 XP)",
            questCombat: {
              enemy: { ...b },
              onWin: { effects: { atletismo: 6 }, postMod: { ne1BrRound: 1, xp: 150, uni: 85 }, log: "🏆 Rodada 1/3 vencida! Você avançou para o anel intermediário da NE-1!" }
            },
            log: "Você saltou para o confronto inicial do Battle Royale!"
          }
        ]
      };
    }
    if (ps.ne1BrRound === 1) {
      const b = DATA.enemies.br_r2_troognar;
      return {
        id: `ev_ne1_br_2_${state.cycle}`,
        category: "arc",
        _isPostFis: true,
        npcName: "🦖 [NE-1] BATTLE ROYALE (RODADA 2/3) • TROOGNAR SÍSMICO!",
        renderedText: "O chão da arena treme violentamente: o lendário Troognar — variante Tiranossauro dos Rognnars — invadiu o círculo intermediário devorando os competidores restantes!",
        choices: [
          {
            label: "⚔️ Derrubar o Troognar na arena da NE-1 (Boss PvE • +120 Uni • +240 XP)",
            questCombat: {
              enemy: { ...b },
              onWin: { effects: { atletismo: 8, vontade: 6 }, postMod: { ne1BrRound: 2, xp: 240, uni: 120 }, log: "🦖 Você derrubou o Troognar! Resta apenas o duelo final da Zona Segura!" }
            },
            log: "Você encarou a mandíbula blindada do Troognar!"
          }
        ]
      };
    }
    const b = DATA.enemies.br_r3_campeao;
    return {
      id: `ev_ne1_br_3_${state.cycle}`,
      category: "arc",
      _isPostFis: true,
      npcName: "🏆 [NE-1] BATTLE ROYALE (FINAL 3/3) • ZONA SEGURA",
      renderedText: "Apenas dois sobreviventes restam no círculo final da NE-1. O atual Campeão ergue a arma diante das câmeras dimensionais: vencer aqui consagra você Campeão da NE-1!",
      choices: [
        {
          label: "⚔️ Vencer o Campeão da NE-1 (Boss Final • Coroa do Campeão SS + 180 Uni + 320 XP!)",
          questCombat: {
            enemy: { ...b },
            onWin: {
              effects: { atletismo: 9, vontade: 8 },
              postMod: { ne1BrRound: 3, grantItemKey: "coroa_br_ne1", xp: 320, uni: 180, routeFlag: "fis_ne1_br_campeao" },
              log: "🏆 CAMPEÃO DO BATTLE ROYALE DA NE-1! Você ergueu a Coroa da NE-1!"
            }
          },
          log: "Tudo ou nada no círculo final da NE-1!"
        }
      ]
    };
  }

  function buildNe1AcademiaWoEvent(state) {
    return {
      id: `ev_ne1_academia_wo_${state.cycle}`,
      category: "regional",
      _isPostFis: true,
      npcName: "🏫 [NE-1] ACADEMIA WO • TREINO CAÓTICO",
      renderedText: "Nos pátios imprevisíveis da Academia Wo na Fissura NE-1, instrutores excêntricos misturam artes marciais, magia de fenda e duelos relâmpago.",
      choices: [
        { label: "🔮 Seminário de Fenda da Academia Wo (+8 Arc • +6 Exp • +1 Prof em Técnica • +140 XP)", effects: { arcanismo: 8, experiencia: 6 }, postMod: { woBumpTech: true, xp: 140 }, log: "A Academia Wo acelerou drasticamente o domínio da sua técnica!" },
        { label: "🥊 Sparring caótico no pátio principal (+8 Atl • +55 Uni • +130 XP)", effects: { atletismo: 8, unidades: 55, saude: -5 }, postMod: { xp: 130 }, log: "Você venceu o sparring da Academia Wo e levou o prêmio da turma!" }
      ]
    };
  }

  function buildNe1RaccoonCityEvent(state) {
    const b = DATA.enemies.raccoon_tyrant;
    return {
      id: `ev_ne1_raccoon_${state.cycle}`,
      category: "regional",
      _isPostFis: true,
      npcName: "🧟 [NE-1] RUÍNAS DE RACCOON CITY • ZONA DE QUARENTENA",
      renderedText: "Sirenes quebradas ecoam entre carros abandonados em Raccoon City (NE-1). Um Tyrant Anômalo acompanhado de Hounds guarda um laboratório intacto com suprimentos médicos e fortunas em Unidades.",
      choices: [
        {
          label: "⚔️ Enfrentar o Tyrant Anômalo e saquear o laboratório (Boss PvE • +145 Uni • +260 XP • +2 Cristais)",
          questCombat: {
            enemy: { ...b },
            onWin: {
              effects: { atletismo: 7, experiencia: 6 },
              postMod: { ne1RaccoonDone: true, crystals: 2, xp: 260, uni: 145, routeFlag: "fis_ne1_raccoon_limpa" },
              log: "🧟 Raccoon City saqueada! Você recuperou suprimentos raros e 2 Cristais Nexus!"
            }
          },
          log: "Você entrou na delegacia em ruínas de Raccoon City!"
        },
        { label: "🏃 Coletar kits médicos na borda e recuar (+15 Saúde • +55 Uni • +90 XP)", effects: { saude: 15, unidades: 55 }, postMod: { xp: 90 }, log: "Extração silenciosa nas ruas de Raccoon City." }
      ]
    };
  }

  function applyPostMod(state, mod) {
    if (!state || !mod) return;
    const ps = ensurePostState(state);
    if (mod.xp) awardXp(state, mod.xp);
    if (mod.uni) { state.stats = state.stats || {}; state.stats.unidades = Number(state.stats.unidades || 0) + Number(mod.uni); }
    if (mod.crystals && state.fisState) state.fisState.crystals = Number(state.fisState.crystals || 0) + Number(mod.crystals);
    if (mod.orkDomDelta) ps.orkDomination = Math.max(0, Math.min(100, Number(ps.orkDomination || 0) + Number(mod.orkDomDelta)));
    if (mod.bumpOrkEsc) ps.orkEscalation = Number(ps.orkEscalation || 0) + 1;
    if (mod.sd1DragonStage) ps.sd1DragonStage = Math.max(ps.sd1DragonStage, Number(mod.sd1DragonStage));
    if (mod.sd1HadesStage) ps.sd1HadesStage = Math.max(ps.sd1HadesStage, Number(mod.sd1HadesStage));
    if (mod.ne1BrRound) ps.ne1BrRound = Math.max(ps.ne1BrRound, Number(mod.ne1BrRound));
    if (mod.ne1RaccoonDone) ps.ne1RaccoonDone = true;
    if (mod.dragonAdd && state.endgame) state.endgame.dragonRep = Number(state.endgame.dragonRep || 0) + Number(mod.dragonAdd);
    if (mod.woBumpTech) {
      ps.ne1WoCount = Number(ps.ne1WoCount || 0) + 1;
      const tech = (state.techniques || [])[0];
      if (tech) tech.prof = Math.min(tech.profMax || 4, Number(tech.prof || 0) + 1);
    }
    if (mod.grantItemKey) grantItem(state, mod.grantItemKey);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
  }

  function registerEpilogues() {
    const EP = window.MVLife?.Epilogue;
    if (!EP_REG && EP && typeof EP.registerExternalEvents === "function" && Array.isArray(DATA?.epilogueEvents)) {
      EP_REG = true;
      EP.registerExternalEvents(DATA.epilogueEvents);
    }
  }

  // ==================== 5) WRAPPERS (BLOQUEIO DE FUGA DE ORKS + ESCALADA + DOMÍNIO POR CICLO) ====================
  function installWrappers() {
    // 5a) Escala qualquer Raid Ork do continent-fissuras.js e marca _isOrkNoFlee
    const FIS = window.MVLife?.ContinentFissuras;
    if (FIS && !FIS._posAscOrkWrapped && typeof FIS.buildOrkRaidEvent === "function") {
      FIS._posAscOrkWrapped = true;
      const origOrk = FIS.buildOrkRaidEvent;
      FIS.buildOrkRaidEvent = function (state) {
        const ev = origOrk.apply(this, arguments);
        if (ev && Array.isArray(ev.choices)) {
          const ps = ensurePostState(state);
          ev.choices.forEach((ch) => {
            if (ch.questCombat?.enemy) {
              ch.questCombat.enemy = scaleOrkEnemy(ch.questCombat.enemy, ps.orkEscalation);
              ch.questCombat._isOrkNoFlee = true;
              ch.questCombat.onWin = ch.questCombat.onWin || {};
              ch.questCombat.onWin.postMod = { ...(ch.questCombat.onWin.postMod || {}), bumpOrkEsc: true, orkDomDelta: -22 };
            }
          });
        }
        return ev;
      };
    }

    // 5b) PvE: Bloqueia fuga contra Orks ("O WAAAAGH! não fecha com fujões!") + aplica postMod na vitória
    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._posAscWrapped) {
      PvE._posAscWrapped = true;

      if (typeof PvE.startQuestCombat === "function") {
        const origStart = PvE.startQuestCombat;
        PvE.startQuestCombat = function (state, cfg) {
          const res = origStart.apply(this, arguments);
          if (state?.activePve && (cfg?._isOrkNoFlee || isOrkCombat(state.activePve))) {
            state.activePve._isOrkNoFlee = true;
            state.activePve.canFlee = false;
          }
          return res;
        };
      }

      if (typeof PvE.fleePve === "function") {
        const origFlee = PvE.fleePve;
        PvE.fleePve = function (state) {
          if (isOrkCombat(state?.activePve)) {
            state.activePve.logs = state.activePve.logs || [];
            state.activePve.logs.unshift("🪓 O WAAAAGH! não fecha com fujões! Os Orks trancaram a saída com sucata e gritos de guerra!");
            return { ok: false, blocked: true, reason: "O WAAAAGH! não fecha com fujões!" };
          }
          return origFlee.apply(this, arguments);
        };
      }

      if (typeof PvE.stepPveTurn === "function") {
        const origStep = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state, action) {
          const act = String(action || "").toLowerCase();
          if (isOrkCombat(state?.activePve) && ["flee", "fugir", "retreat", "escape", "correr"].includes(act)) {
            state.activePve.logs = state.activePve.logs || [];
            state.activePve.logs.unshift("🪓 O WAAAAGH! não fecha com fujões! Os Orks trancaram a saída com sucata e gritos de guerra!");
            return state;
          }
          const res = origStep.apply(this, arguments);
          const cb = state?.activePve;
          if (cb && cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.postMod && !cb._postAscApplied) {
            cb._postAscApplied = true;
            applyPostMod(state, cb.questOnWin.postMod);
            try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
          }
          return res;
        };
      }
    }

    // 5c) Domínio Ork sobe +10% por ciclo após a Ascensão + handlers de resolução
    const Run = window.MVLife?.Run;
    if (Run && !Run._posAscWrapped) {
      Run._posAscWrapped = true;

      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          registerEpilogues();
          const res = origStep.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (isPostAscension(target)) {
            const ps = ensurePostState(target);
            ps.orkDomination = Math.min(100, Number(ps.orkDomination || 0) + 10);
            if (ps.orkDomination >= 80 && target.stats) {
              target.stats.saude = Math.max(10, Number(target.stats.saude || 60) - 5);
              target.chronicle = target.chronicle || [];
              target.chronicle.unshift({
                meta: `Ano ${target.cycle || 1}`,
                text: `🪓 [Domínio Ork ${ps.orkDomination}%] O WAAAAGH! aperta o cerco sobre a Fissura Principal (-5 Saúde)!`,
                chips: ["As Fissuras", "Orks"]
              });
            }
          }
          return res;
        };
      }

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target) {
            if (picked?.postMod) applyPostMod(target, picked.postMod);
            if (picked?.openLandmark) {
              const l = picked.openLandmark;
              if (l === "ninho") target.pendingEvent = window.MVLife?.AscensaoExpansaoB?.buildDragonNestEvent?.(target);
              else if (l === "winterfell") target.pendingEvent = window.MVLife?.AscensaoExpansaoB?.buildWinterfellEvent?.(target);
              else if (l === "simon") target.pendingEvent = window.MVLife?.AscensaoFissura?.buildSimonEvent?.(target);
              else if (l === "duelista") target.pendingEvent = window.MVLife?.AscensaoFissura?.buildDuelistaEvent?.(target);
            }
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }
  }

  // ==================== 6) PAINEL ADITIVO NA HUD DA FISSURA (PÓS-ASCENSÃO: SD-1, NE-1 & DOMÍNIO ORK) ====================
  function injectPostAscHud(feedbackMsg = "") {
    if (typeof document === "undefined") return;
    const fisHud = document.getElementById("mv-fis-hud");
    const run = getActiveRun();
    if (!fisHud || !run || !isFIS(run) || run.ascState?.active) return;

    const ps = ensurePostState(run);
    let box = document.getElementById("mv-fis-postasc-box");
    if (!box) {
      box = document.createElement("div");
      box.id = "mv-fis-postasc-box";
      box.style.cssText = "margin-top:7px;padding-top:7px;border-top:1px dashed rgba(168,85,247,0.4);";
      fisHud.appendChild(box);
    }

    const tabs = ["principal", "sd1", "ne1"].map((id) => {
      const s = DATA?.subFissures?.[id] || { icon: "🌀", name: id };
      const act = ps.activeFissure === id;
      return `<button type="button" data-fis-sub="${id}" style="flex:1;padding:3px 5px;font-size:10px;border-radius:6px;border:1px solid ${act ? "#38bdf8" : "rgba(148,163,184,0.3)"};background:${act ? "rgba(12,74,110,0.88)" : "rgba(15,23,42,0.75)"};color:${act ? "#e0f2fe" : "#cbd5e1"};cursor:pointer;">${s.icon} ${s.name}</button>`;
    }).join("");

    let actionsHtml = "";
    if (ps.activeFissure === "principal") {
      actionsHtml = `
        <button type="button" data-fis-pa="landmarks" style="grid-column:span 2;padding:5px 6px;font-size:10.5px;border-radius:6px;border:1px solid rgba(245,158,11,0.55);background:rgba(120,53,15,0.75);color:#fef3c7;cursor:pointer;">🧭 Marcos Restantes / Conter Orks (Domínio ${ps.orkDomination}%)</button>
      `;
    } else if (ps.activeFissure === "sd1") {
      actionsHtml = `
        <button type="button" data-fis-pa="sd1_dragon" ${ps.sd1DragonStage >= 3 ? "disabled" : ""} style="padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(56,189,248,0.55);background:rgba(12,74,110,0.75);color:#e0f2fe;cursor:pointer;opacity:${ps.sd1DragonStage >= 3 ? "0.45" : "1"};">🐉 D.R.A.G.O.N. (${ps.sd1DragonStage}/3)</button>
        <button type="button" data-fis-pa="sd1_hades" ${ps.sd1HadesStage >= 2 ? "disabled" : ""} style="padding:5px 6px;font-size:10px;border-radius:6px;border:1px solid rgba(168,85,247,0.55);background:rgba(88,28,135,0.75);color:#f3e8ff;cursor:pointer;opacity:${ps.sd1HadesStage >= 2 ? "0.45" : "1"};">🔥 Hades (${ps.sd1HadesStage}/2)</button>
      `;
    } else {
      actionsHtml = `
        <button type="button" data-fis-pa="ne1_br" ${ps.ne1BrRound >= 3 ? "disabled" : ""} style="grid-column:span 2;padding:5px 6px;font-size:10.5px;font-weight:700;border-radius:6px;border:1px solid rgba(244,63,94,0.65);background:rgba(136,19,55,0.8);color:#ffe4e6;cursor:pointer;opacity:${ps.ne1BrRound >= 3 ? "0.45" : "1"};">🏆 Battle Royale NE-1 (Rodada ${ps.ne1BrRound}/3)</button>
        <button type="button" data-fis-pa="ne1_wo" style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(56,189,248,0.5);background:rgba(12,74,110,0.72);color:#e0f2fe;cursor:pointer;">🏫 Academia Wo</button>
        <button type="button" data-fis-pa="ne1_raccoon" ${ps.ne1RaccoonDone ? "disabled" : ""} style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(239,68,68,0.5);background:rgba(127,29,29,0.72);color:#fee2e2;cursor:pointer;opacity:${ps.ne1RaccoonDone ? "0.45" : "1"};">🧟 Raccoon City</button>
      `;
    }

    box.innerHTML = `
      <div style="font-size:10.5px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:4px;">
        <span>🌌 Rede de Fissuras</span>
        <span>🪓 Orks: <b style="color:${ps.orkDomination >= 70 ? "#ef4444" : "#f59e0b"};">${ps.orkDomination}% (Esc.+${ps.orkEscalation})</b></span>
      </div>
      <div style="display:flex;gap:4px;margin-bottom:5px;">${tabs}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">${actionsHtml}</div>
      ${feedbackMsg ? `<div style="margin-top:5px;padding:3px 6px;border-radius:5px;background:rgba(56,189,248,0.2);color:#e0f2fe;font-size:10.5px;">${feedbackMsg}</div>` : ""}
    `;
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._POS_ASC_DOM) return;
    window.MVLife._POS_ASC_DOM = true;

    document.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-fis-sub]");
      if (tab) {
        const run = getActiveRun();
        if (!run) return;
        ensurePostState(run).activeFissure = tab.dataset.fisSub;
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        injectPostAscHud(`🌌 Sintonizado em ${DATA?.subFissures?.[tab.dataset.fisSub]?.name || tab.dataset.fisSub}.`);
        return;
      }
      const btn = e.target.closest("[data-fis-pa]");
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = btn.dataset.fisPa;
      let ev = null;
      if (act === "landmarks") ev = buildRemainingLandmarksEvent(run);
      else if (act === "sd1_dragon") ev = buildSd1DragonEvent(run);
      else if (act === "sd1_hades") ev = buildSd1HadesEvent(run);
      else if (act === "ne1_br") ev = buildNe1BattleRoyaleEvent(run);
      else if (act === "ne1_wo") ev = buildNe1AcademiaWoEvent(run);
      else if (act === "ne1_raccoon") ev = buildNe1RaccoonCityEvent(run);
      if (ev) {
        run.pendingEvent = ev;
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        try { window.MVLife?.UI?.renderRunStage?.(); } catch (_) {}
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => {
        if (document.getElementById("mv-fis-hud") && !document.getElementById("mv-fis-postasc-box")) {
          injectPostAscHud();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._FISSURAS_POS_ASC_DATA = data;
    registerEpilogues();
    injectPostAscHud();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (DATA) {
      applyData(DATA);
    } else if (typeof fetch === "function") {
      fetch("./data/fissuras-pos-ascensao.json?v=3.15.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 560);
  }

  window.MVLife.FissurasPosAscensao = {
    init,
    applyData,
    ensurePostState,
    scaleOrkEnemy,
    buildRemainingLandmarksEvent,
    buildSd1DragonEvent,
    buildSd1HadesEvent,
    buildNe1BattleRoyaleEvent,
    buildNe1AcademiaWoEvent,
    buildNe1RaccoonCityEvent
  };
})();
