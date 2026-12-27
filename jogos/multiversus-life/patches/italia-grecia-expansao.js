(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._ITA_GRE_EXP_LOADED) return;
  window.MVLife._ITA_GRE_EXP_LOADED = true;

  let DATA = window.MVLife._ITA_GRE_EXP_DATA || null;
  let EP_REG = false;

  const isITA = (st) => String(st?.locationId || "").toLowerCase() === "italia";
  const isGRE = (st) => String(st?.locationId || "").toLowerCase() === "grecia";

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

  function syncBond(state, id, name, icon, role, delta = 20) {
    if (!state) return;
    state.worldBonds = Array.isArray(state.worldBonds) ? state.worldBonds : [];
    let b = state.worldBonds.find((x) => x && x.name === name);
    if (!b) {
      b = { id, name, icon, role, affinity: 25, relation: "amigo" };
      state.worldBonds.push(b);
    }
    b.affinity = Math.max(0, Math.min(100, Number(b.affinity || 25) + Number(delta || 0)));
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
    state.chronicle.unshift({ meta: `Ano ${state.cycle || 1}`, text: `🎁 [Relíquia] Recebeu ${it.icon} ${it.name} (${it.rarity}) — ${it.effectText}`, chips: ["Relíquia", `Rank ${it.rarity}`] });
    return it;
  }

  function ensureExpState(state) {
    if (!state) return null;
    state.igExp = state.igExp || {
      // Itália
      destinyMet: false,
      prophecy: null,           // { id, targetCycle, triggered, spoiler, title, text, effects, log, pgBonus }
      freeColiseuWins: 0,
      attackedOlimpo: false,
      // Grécia
      joinedSparta: false,
      robzuumMet: false,
      hadesRumorKnown: false,
      betrayedOlimpo: false,
      // Atlântida
      coffinHp: 2500,
      coffinMaxHp: 2500,
      coffinBroken: false,
      coffinHits: 0,
      tunnelStep: 0,            // 0 = fora, 1..3 = travessia (sem gastar ciclo!), 4 = Boss Jogo
      jogoDefeated: false
    };
    return state.igExp;
  }

  // ==================== 1) ITÁLIA: O DESTINO (KAISER — 100% VOTOS), COLISEU LIVRE & ATACAR OLIMPO ====================
  function buildDestinyMeetingEvent(state) {
    const ex = ensureExpState(state);
    const hasProphecy = Boolean(ex.prophecy);
    const propInfo = ex.prophecy
      ? `\n\n⏳ [Profecia Ativa] Ciclo ${ex.prophecy.targetCycle}: "${ex.prophecy.spoiler}" (${ex.prophecy.triggered ? "Cumprida" : "Aguardando"})`
      : "";

    const choices = [];
    if (!hasProphecy) {
      choices.push({
        label: "🔮 Perguntar o seu Destino para O Destino (Spoila e FIXA um evento no Ciclo X antes do Lobby!)",
        effects: { experiencia: 6, vontade: 5 },
        igMod: { rollProphecy: true, bondDestiny: 25 },
        log: "O Destino (Imperador Kaiser) sorriu com olhos dourados e selou um ciclo futuro da sua run!"
      });
    }
    choices.push(
      {
        label: "🗳️ Questionar a 'democracia' de Roma (100% dos votos válidos para Kaiser)",
        effects: { experiencia: 7, amizade: 5 },
        igMod: { destinyMet: true, bondDestiny: 15, fame: 15 },
        log: "Kaiser riu baixo: 'A democracia de Roma é impecável — eu tive 100% dos votos válidos. É uma pena que todos os outros cidadãos faltaram no dia da eleição.'"
      },
      {
        label: "🦅 Propor parceria militar contra o Olimpo (+45 Uni • +Vínculo Kaiser)",
        effects: { unidades: 45, vontade: 5 },
        igMod: { destinyMet: true, bondDestiny: 20, fame: 20 },
        log: "O Imperador Amarelo anotou seu nome para a campanha contra a Grécia."
      }
    );

    return {
      id: `ev_ita_destino_kaiser_${state.cycle || 12}`,
      category: "arc",
      _isIgExp: true,
      npcName: "👑 O DESTINO • IMPERADOR KAISER DE ROMA",
      renderedText: `Nos salões dourados do Senado Romano, você fica frente a frente com O Destino — o Imperador Amarelo Kaiser. Oficialmente, Roma é uma democracia exemplar: Kaiser venceu com exatos 100% dos votos válidos, já que o restante inteiro da população misteriosamente "faltou" à votação.${propInfo}`,
      choices
    };
  }

  function buildFreeColiseuEvent(state) {
    const ex = ensureExpState(state);
    const list = DATA.enemies.coliseu_livre;
    const opp = list[ex.freeColiseuWins % list.length];
    return {
      id: `ev_ita_col_livre_${state.cycle || 12}_${ex.freeColiseuWins}`,
      category: "regional",
      _isIgExp: true,
      npcName: "⚔️ COLISEU DE ROMA • LUTA REAL NA ARENA",
      renderedText: `As arquibancadas do Coliseu rugem por sangue e glória! Hoje seu adversário oficial na areia é ${opp.name} (HP ${opp.hp} • PG ${opp.pg}).`,
      choices: [
        {
          label: `⚔️ Enfrentar ${opp.name} em combate real no Coliseu (+${opp.uni} Uni • +22 Fama • +3 PG!)`,
          questCombat: {
            enemy: { ...opp },
            onWin: {
              effects: { atletismo: 5, vontade: 4, unidades: opp.uni },
              igMod: { freeColiseuWin: true, fame: 22, pgBonus: 3 },
              log: `🏛️ Vitória ovacionada no Coliseu contra ${opp.name}!`
            }
          },
          log: `Você entrou na areia do Coliseu contra ${opp.name}!`
        },
        { label: "Sair da arena", effects: { vontade: 1 }, log: "Você observou as lutas das arquibancadas." }
      ]
    };
  }

  function buildAttackOlimpoFromRomeEvent(state) {
    const enc = DATA.enemies.guarda_olimpo_invasao;
    return {
      id: `ev_ita_atacar_olimpo_${state.cycle || 15}`,
      category: "arc",
      _isIgExp: true,
      npcName: "🦅 OFENSIVA DE ROMA • ATACAR O GRANDE OLIMPO!",
      renderedText: "Com apoio do Imperador Kaiser, dos Fuyenses e dos Sentinelas da Deusa Máquina, você pode marchar diretamente sobre as escadarias sagradas do Grande Olimpo enquanto o Sol de Apolo enfraquece!",
      choices: [
        {
          label: "⚔️ Invadir o Olimpo enfrentando a Guarda Olímpica & Frota de Tebas (Combate 1v2 • Estandarte SS!)",
          questCombat: {
            enemy: { ...enc.enemies[0], name: enc.title },
            enemies: enc.enemies.map((e, i) => ({ uid: `oli_inv_${i + 1}`, ...e, hpMax: e.hp, alive: true })),
            customTitle: `🦅 INVASÃO ROMANA AO OLIMPO`,
            onWin: {
              effects: { atletismo: 9, vontade: 9, unidades: 140 },
              igMod: { attackedOlimpo: true, grantItemKey: "estandarte_queda_olimpo", pgBonus: 8, routeFlag: "ita_atacou_olimpo", bondDestiny: 30 },
              log: "🦅 AS LEGIÕES DE ROMA ROMPERAM AS ESCADARIAS DO OLIMPO! O mundo inteiro tremeu!"
            }
          },
          log: "Você ergueu a águia imperial romana contra o Grande Olimpo!"
        },
        { label: "Recuar e manter a fronteira fria", effects: { experiencia: 3 }, log: "Você adiou a invasão ao Olimpo." }
      ]
    };
  }

  // ==================== 2) GRÉCIA: SPARTA, ROBZUUM (HADES SUMIDO) & TRAIR O OLIMPO ====================
  function buildSpartaRobzuumEvent(state) {
    const ex = ensureExpState(state);
    const choices = [];

    if (!ex.joinedSparta) {
      choices.push({
        label: "🛡️ Alistamento Oficial em Sparta — Virar Escudo do Sul (+8 Atl • +5 Def permanente • +Vínculo Sparta)",
        effects: { atletismo: 8, vontade: 6 },
        igMod: { joinedSparta: true, defBonus: 5, votes: 18, routeFlag: "gre_membro_sparta" },
        log: "🛡️ Você ergueu o escudo de bronze e tornou-se guerreiro oficial de Sparta!"
      });
    }

    choices.push({
      label: "🏴‍☠️ Visitar o Mercado Negro de Robzuum (Rumor de Hades & Carta de Corso S • Custa 35 Uni)",
      effects: { unidades: -35, experiencia: 8 },
      igMod: { robzuumMet: true, hadesRumorKnown: true, grantItemKey: "selo_contrabando_robzuum", routeFlag: "gre_conheceu_robzuum" },
      log: "🏴‍☠️ Robzuum cochichou no porto pirata: 'Hades sumiu do mapa — todo mundo em Sparta acredita que Viego matou o Senhor do Submundo. Se quiser respostas, olhe sob o gelo de Atlântida.'"
    });

    if (!ex.betrayedOlimpo) {
      choices.push({
        label: "🗡️ [TRAIR O OLIMPO] Vender as defesas de Athenas e Tebas para o Imperador Kaiser de Roma (+150 Uni • Epílogo Traidor!)",
        effects: { unidades: 150, experiencia: 8, amizade: -15 },
        igMod: { betrayedOlimpo: true, routeFlag: "gre_traiu_olimpo", bondDestiny: 35 },
        log: "🗡️ TRAIÇÃO CONSUMADA! Você quebrou a Lei dos Votos e entregou o mapa das defesas olímpicas a Roma!"
      });
    }

    choices.push({ label: "Voltar às ruas de Sparta", effects: { vontade: 2 }, log: "Você deixou o porto subterrâneo de Sparta." });

    return {
      id: `ev_gre_sparta_robzuum_${state.cycle || 12}`,
      category: "regional",
      _isIgExp: true,
      npcName: "🛡️ SPARTA & MERCADO NEGRO DE ROBZUUM",
      renderedText: `No interior fortificado de Sparta, a disciplina espartana divide espaço com o submundo pirata de Robzuum (o magnata que capturou Fenrir). Nos becos, sussurram que Hades desapareceu completamente — muitos acreditam que o Rei Destruído Viego o matou e esvaziou o Submundo sob Atlântida.`,
      choices
    };
  }

  // ==================== 3) ATLÂNTIDA: GELO/ESCOMBROS -> FENDA 1 KM (CAIXÃO CRONOS 2500 HP + LEVIATÃS) & TÚNEL DE JOGO ====================
  function buildAtlantidaHubEvent(state) {
    const ex = ensureExpState(state);
    const pct = Math.max(0, Math.round((ex.coffinHp / ex.coffinMaxHp) * 100));
    return {
      id: `ev_atl_hub_${state.cycle || 13}`,
      category: "arc",
      _isIgExp: true,
      npcName: "🧊 ATLÂNTIDA • GELO, ESCOMBROS & O ABISMO DE 1 KM",
      renderedText: `Recém-emersa do oceano, Atlântida é um cemitério de gelo e escombros antigos. Dois caminhos abrem-se sob as ruínas:\n• ⚰️ Fenda de 1 KM: leva ao Caixão Preto onde mora Cronos (Barra do Cofre: ${ex.coffinHp}/${ex.coffinMaxHp} HP • ${pct}%) — vigiado por Reaper Leviathans, Ghost Leviathans e Diabretes de Hades.\n• 🕳️ Túnel Infinito: passagem abissal longa que machuca HP e Energia Nexus ao longo de 3 etapas (sem gastar ciclo) até um confronto lendário no final.`,
      choices: [
        {
          label: ex.coffinBroken
            ? "⏳ Caixão Preto de Cronos já foi quebrado! (Concluído)"
            : `⚰️ Descer 1 KM e Golpear o Caixão Preto de Cronos (${ex.coffinHp}/${ex.coffinMaxHp} HP • Risco Leviatãs!)`,
          igAction: ex.coffinBroken ? null : "coffin_strike",
          log: "Você mergulhou 1 quilômetro na fenda negra de Atlântida!"
        },
        {
          label: ex.jogoDefeated
            ? "🌋 Túnel de Atlântida já foi vencido (Jogo derrotado!)"
            : "🕳️ Adentrar o Túnel Infinito de Atlântida (3 etapas de desgaste HP/NX sem gastar ciclo → Boss Jogo!)",
          igAction: ex.jogoDefeated ? null : "tunnel_start",
          log: "Você entrou no túnel interminável abaixo do gelo de Atlântida..."
        },
        { label: "Retornar para a costa da Grécia", effects: { vontade: 2 }, log: "Você deixou as ruínas congeladas de Atlântida." }
      ]
    };
  }

  function buildCoffinStrikeEvent(state) {
    const ex = ensureExpState(state);
    const quotes = DATA.diabreteQuotes || ["😈 Um Diabrete de Hades atrapalha seu golpe rindo no escuro!"];
    const diabreteQuote = quotes[ex.coffinHits % quotes.length];
    const myPg = Number(state.fighter?.pg || 70);
    const dmg = Math.max(260, Math.round(myPg * 4.5 + Number(state.stats?.atletismo || 30) * 3 + Number(state.stats?.arcanismo || 30) * 3));
    ex.coffinHits += 1;
    ex.coffinHp = Math.max(0, ex.coffinHp - dmg);

    // Quebrou o Caixão Preto de Cronos!
    if (ex.coffinHp <= 0) {
      ex.coffinBroken = true;
      grantItem(state, "ampulheta_cronos");
      applyFlags(state, ["atl_quebrou_caixao_cronos"]);
      return {
        id: `ev_atl_coffin_broken_${state.cycle || 14}`,
        category: "arc",
        _isIgExp: true,
        npcName: "⏳ CAIXÃO PRETO DE CRONOS QUEBRADO!",
        renderedText: `${diabreteQuote}\n\n💥 SEU GOLPE FINAL (-${dmg} HP) ESTILHAÇOU O CAIXÃO PRETO DE CRONOS (0/2500 HP)! Uma onda temporal negra varre o fundo da fenda de 1 km enquanto o eco do Titã do Tempo desperta — você agarra a relíquia MV Ampulheta Partida de Cronos antes que o abismo se feche!`,
        choices: [
          { label: "⏳ Recuar à superfície carregando a Ampulheta Partida de Cronos (+12 Arc • +12 Von • +160 Uni)", effects: { arcanismo: 12, vontade: 12, unidades: 160 }, log: "⏳ Você quebrou o cofre de Cronos nas profundezas de Atlântida!" }
        ]
      };
    }

    // A cada rodada batendo no cofre, pode ser engajado por Reaper Leviathan ou Ghost Leviathan!
    const leviathanEngaged = (ex.coffinHits % 2 === 1) ? DATA.enemies.reaper_leviathan : DATA.enemies.ghost_leviathan;
    return {
      id: `ev_atl_coffin_hit_${state.cycle || 13}_${ex.coffinHits}`,
      category: "arc",
      _isIgExp: true,
      npcName: `⚰️ CAIXÃO PRETO DE CRONOS • ${ex.coffinHp}/${ex.coffinMaxHp} HP`,
      renderedText: `💥 Você desferiu ${dmg} de dano no Caixão Preto de Cronos! (Restante: ${ex.coffinHp}/${ex.coffinMaxHp} HP)\n\n${diabreteQuote}\n\n⚠️ ALERTA ABISSAL: O impacto ecoou a 1 km de profundidade e atraiu ${leviathanEngaged.name}!`,
      choices: [
        {
          label: `⚔️ Enfrentar ${leviathanEngaged.name} e continuar no Caixão Preto (Combate PvE!)`,
          questCombat: {
            enemy: { ...leviathanEngaged },
            onWin: {
              effects: { atletismo: 5, vontade: 5, unidades: leviathanEngaged.uni },
              igMod: { chainCoffinAfterWin: true },
              log: `🦈 Você abateu ${leviathanEngaged.name} nas águas negras de Atlântida!`
            }
          },
          log: `Você encarou ${leviathanEngaged.name} diante do Caixão Preto de Cronos!`
        },
        {
          label: "💥 Ignorar o risco e dar mais um golpe direto no Caixão (-14 Saúde • sem luta)",
          effects: { saude: -14 },
          igAction: "coffin_strike",
          log: "Você absorveu o impacto da pressão abissal para bater novamente no cofre!"
        },
        { label: "⬆️ Subir de volta ao gelo de Atlântida (salva o dano causado no Caixão)", effects: { vontade: 2 }, log: `Você recuou deixando o Caixão Preto em ${ex.coffinHp}/${ex.coffinMaxHp} HP.` }
      ]
    };
  }

  // Túnel Infinito de Atlântida: 3 etapas encadeadas SEM consumir ciclo (perde HP e Nexus) -> 4ª etapa: Boss Jogo (Expansão de Domínio!)
  function buildTunnelStepEvent(state, step) {
    const ex = ensureExpState(state);
    ex.tunnelStep = step;

    if (step <= 3) {
      // Aplica desgaste real de HP e Energia Nexus pelo tempo no túnel (SEM consumir ciclo!)
      const hpLoss = Math.max(12, Math.round((state.fighter?.hpMax || 200) * 0.1));
      const nxLoss = Math.max(10, Math.round((state.fighter?.nexusMax || 90) * 0.16));
      if (state.fighter) {
        state.fighter.hp = Math.max(15, Number(state.fighter.hp || 180) - hpLoss);
        state.fighter.nexus = Math.max(0, Number(state.fighter.nexus || 90) - nxLoss);
      }
      if (state.stats) {
        state.stats.saude = Math.max(10, Number(state.stats.saude || 80) - 6);
      }

      const stageLore = [
        "O túnel desce em espiral sob toneladas de gelo. A pressão esmaga seus pulmões enquanto horas parecem passar sem mover o relógio da superfície.",
        "O ar começa a ferver. Cinzas flutuam na água negra e você ouve passos pesados ecoando quilômetros à frente — sua Energia Nexus drena a cada metro.",
        "As paredes do túnel brilham em lava viva! O calor é insuportável e o cheiro de enxofre anuncia uma Maldição de Grau Especial esperando na câmara final."
      ][step - 1];

      return {
        id: `ev_atl_tunel_step_${step}_${state.cycle || 13}`,
        category: "arc",
        _isIgExp: true,
        npcName: `🕳️ TÚNEL DE ATLÂNTIDA (${step}/3 • SEM GASTAR CICLO)`,
        renderedText: `${stageLore}\n\n⚠️ Desgaste da travessia: -${hpLoss} HP, -${nxLoss} Energia Nexus e -6 Saúde (HP atual: ${state.fighter?.hp || 0} | NX atual: ${state.fighter?.nexus || 0}).`,
        choices: [
          {
            label: step < 3 ? `➡️ Ir mais fundo no Túnel (${step + 1}/3 • mais desgaste, sem gastar ciclo)` : "🌋 Atravessar a porta de magma até a Câmara Final (4/4 • BOSS FIGHT!)",
            igAction: step < 3 ? `tunnel_${step + 1}` : "tunnel_boss",
            log: "Você cerrou os dentes e avançou mais fundo no túnel de Atlântida!"
          },
          { label: "⬆️ Recuar do Túnel antes de chegar ao fundo", effects: { vontade: 2 }, igMod: { resetTunnel: true }, log: "Você recuou para o gelo de Atlântida para se recuperar." }
        ]
      };
    }

    // Etapa 4: Boss Fight contra JOGO com Expansão de Domínio: Montanha do Caixão de Ferro!
    const jogo = DATA.enemies.jogo_atlantida;
    return {
      id: `ev_atl_tunel_boss_jogo_${state.cycle || 14}`,
      category: "arc",
      _isIgExp: true,
      npcName: "🌋 FIM DO TÚNEL DE ATLÂNTIDA • JOGO (EXPANSÃO DE DOMÍNIO!)",
      renderedText: "Na câmara vulcânica no fundo do túnel de Atlântida, um único olho incandescente se abre na escuridão: é JOGO, a Maldição do Vulcão! Ele junta as mãos imediatamente: \"Expansão de Domínio: Montanha do Caixão de Ferro!\" — o calor contínuo vai queimar você a cada turno do combate!",
      choices: [
        {
          label: "⚔️ Enfrentar JOGO dentro da Expansão de Domínio (Boss PvE Especial • Drop Núcleo Vulcânico SS!)",
          questCombat: {
            enemy: { ...jogo },
            customTitle: "🌋 EXPANSÃO DE DOMÍNIO • MONTANHA DO CAIXÃO DE FERRO (JOGO)",
            _jogoDomain: true,
            onWin: {
              effects: { arcanismo: 10, atletismo: 8, vontade: 10, unidades: 185 },
              igMod: { jogoDefeated: true, resetTunnel: true, grantItemKey: "nucleo_vulcanico_jogo", pgBonus: 10, routeFlag: "atl_venceu_jogo_tunel" },
              log: "🌋 DOMÍNIO ESTILHAÇADO! Você derrotou Jogo no fundo do túnel de Atlântida e conquistou o Núcleo Vulcânico!"
            }
          },
          log: "Você encarou a Montanha do Caixão de Ferro de Jogo no limite das suas forças!"
        }
      ]
    };
  }

  // ==================== 4) APLICAÇÃO DE MODS & PROFECIA DO DESTINO ====================
  function rollDestinyProphecy(state) {
    const ex = ensureExpState(state);
    const list = DATA?.destinyProphecies || [];
    if (!list.length) return null;
    const picked = list[Math.floor(Math.random() * list.length)];
    const cur = Number(state.cycle || 12);
    const lobbyLimit = Number(state.lobbyCycle || state.maxCycles || 20);
    // Garante que a profecia caia sempre ANTES do Lobby (entre cur+2 e lobbyLimit-1)
    const targetCycle = Math.min(Math.max(cur + 2, 13), Math.max(cur + 1, lobbyLimit - 1));
    ex.prophecy = { ...picked, targetCycle, triggered: false };
    applyFlags(state, ["ita_profecia_destino_ativa"]);
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Ano ${cur}`,
      text: `🔮 [O Destino Profetizou • Ciclo ${targetCycle}] "${picked.spoiler}"`,
      chips: ["O Destino", `Ciclo ${targetCycle}`]
    });
    return ex.prophecy;
  }

  function applyIgMod(state, mod) {
    if (!state || !mod) return;
    const ex = ensureExpState(state);
    if (mod.destinyMet) ex.destinyMet = true;
    if (mod.rollProphecy) { ex.destinyMet = true; rollDestinyProphecy(state); }
    if (mod.freeColiseuWin) ex.freeColiseuWins += 1;
    if (mod.attackedOlimpo) ex.attackedOlimpo = true;
    if (mod.joinedSparta) {
      ex.joinedSparta = true;
      syncBond(state, "bond_sparta_cmd", "Comandante de Sparta", "🛡️", "Escudo do Sul (Grécia)", 25);
    }
    if (mod.robzuumMet) {
      ex.robzuumMet = true;
      syncBond(state, "bond_robzuum", "Robzuum", "🏴‍☠️", "Magnata Pirata de Sparta", 20);
    }
    if (mod.hadesRumorKnown) ex.hadesRumorKnown = true;
    if (mod.betrayedOlimpo) ex.betrayedOlimpo = true;
    if (mod.resetTunnel) ex.tunnelStep = 0;
    if (mod.jogoDefeated) ex.jogoDefeated = true;
    if (mod.bondDestiny) syncBond(state, "bond_kaiser_destino", "Imperador Kaiser (O Destino)", "👑", "Imperador de Roma (100% Votos)", mod.bondDestiny);
    if (mod.fame && state.itaState) state.itaState.fame = Number(state.itaState.fame || 0) + Number(mod.fame);
    if (mod.votes && state.greState) state.greState.votes = Number(state.greState.votes || 0) + Number(mod.votes);
    if (mod.grantItemKey) grantItem(state, mod.grantItemKey);
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.defBonus) state.fighter.defense = Number(state.fighter.defense || 8) + Number(mod.defBonus);
    }
  }

  function registerEpilogues() {
    const EP = window.MVLife?.Epilogue;
    if (!EP_REG && EP && typeof EP.registerExternalEvents === "function" && Array.isArray(DATA?.epilogueEvents)) {
      EP_REG = true;
      EP.registerExternalEvents(DATA.epilogueEvents);
    }
  }

  // ==================== 5) WRAPPERS (PROFECIA NO CICLO X + EXPANSÃO DE DOMÍNIO DO JOGO NO PvE) ====================
  function installWrappers() {
    const Run = window.MVLife?.Run;
    if (Run && !Run._igExpWrapped) {
      Run._igExpWrapped = true;

      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          registerEpilogues();
          const ex = state?.igExp;
          // Se há profecia do Destino pendente para este ciclo (ou anterior), dispara ANTES do Lobby!
          if (state && ex?.prophecy && !ex.prophecy.triggered && !state.pendingEvent) {
            const nextCyc = Number(state.cycle || 11) + 1;
            if (nextCyc >= Number(ex.prophecy.targetCycle || 15)) {
              ex.prophecy.triggered = true;
              state.cycle = nextCyc;
              state.pendingEvent = {
                id: `ev_profecia_cumprida_${ex.prophecy.id}`,
                category: "arc",
                _isDestinyFulfilled: true,
                npcName: ex.prophecy.title,
                renderedText: ex.prophecy.text,
                choices: [{
                  label: "⏳ Aceitar o cumprimento da Profecia do Destino",
                  effects: ex.prophecy.effects || {},
                  igMod: ex.prophecy.pgBonus ? { pgBonus: ex.prophecy.pgBonus } : undefined,
                  log: ex.prophecy.log
                }]
              };
              if (typeof Run.saveRun === "function") Run.saveRun(state);
              return state;
            }
          }
          return origStep.apply(this, arguments);
        };
      }

      if (typeof Run.resolveCycleEvent === "function") {
        const origResolve = Run.resolveCycleEvent;
        Run.resolveCycleEvent = function (state, choiceIdx) {
          const picked = state?.pendingEvent?.choices?.[choiceIdx];
          const res = origResolve.apply(this, arguments);
          const target = (res && typeof res === "object") ? res : state;
          if (target) {
            if (picked?.igMod) applyIgMod(target, picked.igMod);
            if (picked?.igAction === "coffin_strike") target.pendingEvent = buildCoffinStrikeEvent(target);
            else if (picked?.igAction === "tunnel_start") target.pendingEvent = buildTunnelStepEvent(target, 1);
            else if (picked?.igAction === "tunnel_2") target.pendingEvent = buildTunnelStepEvent(target, 2);
            else if (picked?.igAction === "tunnel_3") target.pendingEvent = buildTunnelStepEvent(target, 3);
            else if (picked?.igAction === "tunnel_boss") target.pendingEvent = buildTunnelStepEvent(target, 4);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }

    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._igExpWrapped) {
      PvE._igExpWrapped = true;

      if (typeof PvE.startQuestCombat === "function") {
        const origStart = PvE.startQuestCombat;
        PvE.startQuestCombat = function (state, cfg) {
          const res = origStart.apply(this, arguments);
          if (state?.activePve && cfg?._jogoDomain) {
            state.activePve._jogoDomain = true;
            state.activePve._jogoDomainTurn = 0;
            state.activePve.logs = state.activePve.logs || [];
            state.activePve.logs.unshift("🌋 [EXPANSÃO DE DOMÍNIO ATIVA] Montanha do Caixão de Ferro! O calor absoluto queima você a cada turno!");
          }
          return res;
        };
      }

      if (typeof PvE.stepPveTurn === "function") {
        const origStep = PvE.stepPveTurn;
        PvE.stepPveTurn = function (state, action) {
          const res = origStep.apply(this, arguments);
          const cb = state?.activePve;
          if (!cb) return res;

          // Mecânica Especial de Expansão de Domínio do Jogo (calor contínuo por turno + pico vulcânico a cada 2 turnos)
          if (!cb.finished && cb._jogoDomain && state.fighter) {
            cb._jogoDomainTurn = Number(cb._jogoDomainTurn || 0) + 1;
            const isDefending = ["defend", "defender", "guard"].includes(String(action || "").toLowerCase());
            const burn = Math.max(8, Math.round((state.fighter.hpMax || 200) * (isDefending ? 0.03 : 0.07)));
            state.fighter.hp = Math.max(1, Number(state.fighter.hp || 100) - burn);
            cb.logs = cb.logs || [];
            cb.logs.unshift(`🌋 [Montanha do Caixão de Ferro • T${cb._jogoDomainTurn}] O domínio vulcânico de Jogo causou -${burn} HP de calor contínuo${isDefending ? " (amortecido pela guarda!)" : ""}!`);
          }

          if (cb.finished && (cb.outcome === "win" || cb.outcome === "victory") && cb.questOnWin?.igMod && !cb._igWinApplied) {
            cb._igWinApplied = true;
            applyIgMod(state, cb.questOnWin.igMod);
            try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
          }
          return res;
        };
      }
    }
  }

  // ==================== 6) BOTÕES ADITIVOS NAS HUDS DE ITÁLIA E GRÉCIA ====================
  function injectButtons() {
    if (typeof document === "undefined") return;
    const run = getActiveRun();
    if (!run || run.phase !== "cycles") return;
    const ex = ensureExpState(run);

    const itaHud = document.getElementById("mv-ita-hud");
    if (itaHud && isITA(run) && !document.getElementById("mv-ita-exp-box")) {
      const box = document.createElement("div");
      box.id = "mv-ita-exp-box";
      box.style.cssText = "margin-top:6px;padding-top:6px;border-top:1px dashed rgba(251,191,36,0.35);display:grid;grid-template-columns:1fr 1fr;gap:4px;";
      box.innerHTML = `
        <button type="button" data-ig-btn="destiny" style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(251,191,36,0.6);background:rgba(113,63,18,0.8);color:#fef9c3;cursor:pointer;">👑 O Destino (Kaiser)</button>
        <button type="button" data-ig-btn="col_livre" style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(239,68,68,0.55);background:rgba(127,29,29,0.78);color:#fee2e2;cursor:pointer;">⚔️ Luta Livre Coliseu</button>
        <button type="button" data-ig-btn="atk_olimpo" ${ex.attackedOlimpo ? "disabled" : ""} style="grid-column:span 2;padding:5px 6px;font-size:10px;font-weight:700;border-radius:6px;border:1px solid rgba(244,63,94,0.65);background:rgba(136,19,55,0.82);color:#ffe4e6;cursor:pointer;opacity:${ex.attackedOlimpo ? "0.45" : "1"};">🦅 Atacar o Grande Olimpo (Roma)</button>
      `;
      itaHud.appendChild(box);
    }

    const greHud = document.getElementById("mv-gre-hud");
    if (greHud && isGRE(run) && !document.getElementById("mv-gre-exp-box")) {
      const box = document.createElement("div");
      box.id = "mv-gre-exp-box";
      box.style.cssText = "margin-top:6px;padding-top:6px;border-top:1px dashed rgba(56,189,248,0.35);display:grid;grid-template-columns:1fr 1fr;gap:4px;";
      box.innerHTML = `
        <button type="button" data-ig-btn="sparta_rob" style="padding:4px 5px;font-size:10px;border-radius:6px;border:1px solid rgba(251,191,36,0.55);background:rgba(120,53,15,0.78);color:#fef3c7;cursor:pointer;">🛡️ Sparta & Robzuum</button>
        <button type="button" data-ig-btn="atlantida" style="padding:4px 5px;font-size:10px;font-weight:700;border-radius:6px;border:1px solid rgba(56,189,248,0.65);background:rgba(12,74,110,0.85);color:#e0f2fe;cursor:pointer;">🧊 Atlântida (Cronos/Jogo)</button>
      `;
      greHud.appendChild(box);
    }
  }

  function bindDomEvents() {
    if (typeof document === "undefined" || window.MVLife._IG_EXP_DOM) return;
    window.MVLife._IG_EXP_DOM = true;

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ig-btn]");
      if (!btn || btn.disabled) return;
      e.preventDefault(); e.stopPropagation();
      const run = getActiveRun();
      if (!run) return;
      const act = btn.dataset.igBtn;
      let ev = null;
      if (act === "destiny") ev = buildDestinyMeetingEvent(run);
      else if (act === "col_livre") ev = buildFreeColiseuEvent(run);
      else if (act === "atk_olimpo") ev = buildAttackOlimpoFromRomeEvent(run);
      else if (act === "sparta_rob") ev = buildSpartaRobzuumEvent(run);
      else if (act === "atlantida") ev = buildAtlantidaHubEvent(run);
      if (ev) {
        try { window.MVLife?.UI?.stopTimeline?.(); } catch (_) {}
        run.pendingEvent = ev;
        try { window.MVLife?.Run?.saveRun?.(run); } catch (_) {}
        try { window.MVLife?.UI?.renderRunStage?.(); } catch (_) {}
      }
    });

    if (typeof MutationObserver === "function") {
      const obs = new MutationObserver(() => injectButtons());
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._ITA_GRE_EXP_DATA = data;
    registerEpilogues();
    injectButtons();
  }

  function init() {
    installWrappers();
    bindDomEvents();
    if (DATA) applyData(DATA);
    else if (typeof fetch === "function") {
      fetch("./data/italia-grecia-expansao.json?v=3.17.0").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) applyData(d); }).catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") { document.addEventListener("DOMContentLoaded", init); setTimeout(init, 540); }

  window.MVLife.ItaliaGreciaExp = {
    init, applyData, ensureExpState,
    buildDestinyMeetingEvent, buildFreeColiseuEvent, buildAttackOlimpoFromRomeEvent,
    buildSpartaRobzuumEvent, buildAtlantidaHubEvent, buildCoffinStrikeEvent, buildTunnelStepEvent
  };
})();
