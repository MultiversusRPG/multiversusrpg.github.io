(() => {
  window.MVLife = window.MVLife || {};
  if (window.MVLife._QUEST_G3R_LOADED) return;
  window.MVLife._QUEST_G3R_LOADED = true;

  let DATA = window.MVLife._QUEST_G3R_DATA || null;

  const isEltRegion = (st) => String(st?.locationId || "").toLowerCase() === "eltoriel";

  function ensureG3rState(state) {
    if (!state) return null;
    state.g3rState = state.g3rState || {
      armed: false,
      act: 0,           // 0 = não iniciou, 1..5 = em curso, 6 = concluída
      done: false,
      route: null,      // "paz" | "guerra" | "inglaterra" | "dragoes" | "traicao"
      peaceScore: 0,
      warScore: 0,
      endingId: null,
      endingTitle: null
    };
    return state.g3rState;
  }

  function getContext(state) {
    const es = state?.eltState || {};
    const side = es.side || "ilha_dos_magos";
    const ruler = es.regencyOutcome === "reforma_lilly"
      ? "lilly"
      : es.regencyOutcome === "aprendiz_patonildo"
        ? "patonildo_aprendiz"
        : "patonildo";
    const isApprentice = ruler === "patonildo_aprendiz" || Boolean(state?._flags?.im_aprendiz_patonildo);
    const isLilly = ruler === "lilly" || Boolean(state?._flags?.im_reforma_lilly_venceu);
    const prevIlha = es.warOutcome || null;       // "paz" | "ilha_venceu" | "eltoriel_venceu"
    const prevElt = es.siegeOutcome || null;      // "vitoria_total" | "dissuasao" | "recuo_perda"
    const ori = String(state?.originId || "humano").toLowerCase();
    return { side, ruler, isApprentice, isLilly, prevIlha, prevElt, ori };
  }

  function isContinentQuestFinished(state) {
    if (!state || !isEltRegion(state)) return false;
    const es = state.eltState || {};
    return Boolean(es.questDone || es.eltQuestDone);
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

  function registerOfficialEpilogues() {
    const Q = window.MVLife?.Quests;
    if (!Q || !DATA?.endings) return;
    if (Q.QUEST_EXTRA_EPILOGUES && typeof Q.QUEST_EXTRA_EPILOGUES === "object") {
      Object.values(DATA.endings).forEach((e) => {
        Q.QUEST_EXTRA_EPILOGUES[e.id] = { title: `⚔️ Guerra das Três Raças — ${e.title}`, text: e.epilogue };
      });
    }
  }

  function buildMultiEnemyCombat(encKey, onWinMod = {}, winLog = "Vitória épica na Guerra das Três Raças!") {
    const enc = DATA?.encounters?.[encKey];
    if (!enc || !Array.isArray(enc.enemies) || !enc.enemies.length) return null;
    const first = enc.enemies[0];
    return {
      enemy: { ...first, name: enc.enemies.length > 1 ? enc.title : first.name },
      enemies: enc.enemies.map((e, i) => ({ uid: `g3r_en_${i + 1}`, ...e, hpMax: e.hp, alive: true })),
      customTitle: `⚔️ GUERRA DAS TRÊS RAÇAS • ${enc.title}`,
      onWin: {
        effects: { vontade: 8, experiencia: 8 },
        g3rMod: onWinMod,
        log: winLog
      }
    };
  }

  // ==================== CONSTRUTOR DOS 5 ATOS ULTRA-RAMIFICADOS ====================
  function buildActEvent(state, actNum) {
    const ctx = getContext(state);
    const g = ensureG3rState(state);

    // ----- ATO 1/5: O RETORNO DOS DRAGÕES -----
    if (actNum === 1) {
      if (ctx.side === "ilha_dos_magos") {
        const prevNote = ctx.prevIlha === "paz"
          ? "Mesmo com o Tratado de Paz recém-assinado com Eltoriel, o retorno dos Dragões reacendeu o pânico geopolítico."
          : ctx.prevIlha === "eltoriel_venceu"
            ? "Ainda ferida pela derrota costeira para Eltoriel, a Ilha enxerga os Dragões como chance de virada."
            : "Após vencer a frota de Eltoriel, a Ilha sente o céu escurecer com asas colossais.";

        const rulerText = ctx.isLilly
          ? "A Diretora Lilly convoca uma sessão de emergência: emissários secretos da Inglaterra acabam de desembarcar oferecendo ouro e apoio naval para a Ilha dos Magos usar os Dragões e destruir Eltoriel. Lilly quer rasgar o contrato e buscar Red antes que uma nova Biblioteca de Sangue comece."
          : ctx.isApprentice
            ? "Patonildo gargalha na sacada da Torre enquanto o Dragão Branco pousa nos recifes. Um emissário inglês entrega o contrato de guerra contra Eltoriel — e Patonildo passa o comando da vanguarda diretamente para você, seu Único Aprendiz."
            : "O Arquimago Patonildo recebe os Dragões como um comando divino para estabelecer supremacia. A Inglaterra oferece um contrato milionário para a Ilha esmagar Eltoriel de uma vez por todas.";

        const choices = [];
        if (ctx.isLilly) {
          choices.push({
            label: "🕊️ [Conselho de Lilly] Rasgar o contrato inglês e abrir negociação direta com Red & os Dragões",
            effects: { amizade: 7, experiencia: 6 },
            g3rMod: { nextAct: 2, route: "paz", peace: 30, routeFlag: "g3r_lilly_rasgou_contrato" },
            log: "Você e Lilly rejeitaram o ouro de Birmingham e enviaram um emissário de paz ao Mar de Mana."
          });
        }
        if (ctx.isApprentice) {
          choices.push({
            label: "👑 [Aprendiz de Patonildo] Assumir a liderança da invasão com os Dragões contra Eltoriel",
            effects: { arcanismo: 8, vontade: 6 },
            g3rMod: { nextAct: 2, route: "guerra", war: 30, routeFlag: "g3r_aprendiz_comandante" },
            log: "Os Dragões e as 4 Casas responderam ao seu estandarte como Herdeiro da Torre."
          });
        }
        choices.push(
          {
            label: "🔥 Aceitar o Contrato da Inglaterra e marchar com os Dragões sobre Eltoriel",
            effects: { unidades: 40, arcanismo: 6 },
            g3rMod: { nextAct: 2, route: "guerra", war: 25, routeFlag: "g3r_aceitou_inglaterra" },
            log: "O pacto com Birmingham foi selado: a frota arcana e os Dragões rumam para Gales."
          },
          {
            label: "🐉 Falar diretamente com o Dragão Branco evocando o antigo aviso de Dumbledore sobre a Guerra",
            effects: { vontade: 7, experiencia: 6 },
            g3rMod: { nextAct: 2, route: "paz", peace: 22, routeFlag: "g3r_dialogo_dragoes" },
            log: "O Dragão Branco escutou em silêncio — o sangue antigo lembra o preço da Biblioteca de Sangue."
          }
        );

        return {
          id: "g3r_act1_ilha",
          category: "arc",
          _isG3r: true,
          npcName: "🐉 GUERRA DAS TRÊS RAÇAS (1/5) • O Retorno dos Dragões",
          renderedText: `${prevNote} ${rulerText}`,
          choices
        };
      } else {
        // LADO ELTORIEL
        const prevNote = ctx.prevElt === "recuo_perda"
          ? "Com Eltoriel ainda enfraquecida pelo cerco inglês, o pior pesadelo acaba de se concretizar."
          : "Mal a poeira do cerco de Gales baixou e os radares de Eltoriel entram em colapso total.";

        const choices = [
          {
            label: "🛡️ Ficar ao lado de Red (Mewtwo) para defender os civis e testar se ainda há espaço para diálogo",
            effects: { amizade: 6, vontade: 7 },
            g3rMod: { nextAct: 2, route: "paz", peace: 25, routeFlag: "g3r_elt_lado_red" },
            log: "Red manteve a barreira psíquica sobre a cidade enquanto tentava localizar os líderes dos Dragões."
          },
          {
            label: "🔥 Seguir o plano de extermínio de Madara Uchiha Reencarnado e contra-atacar Patonildo",
            effects: { atletismo: 8, vontade: 6 },
            g3rMod: { nextAct: 2, route: "guerra", war: 30, routeFlag: "g3r_elt_lado_madara" },
            log: "Madara sorriu diante da revoada de Dragões: 'Finalmente uma guerra digna.'"
          },
          {
            label: "🕵️ Interceptar as transmissões entre Patonildo e a Inglaterra para quebrar a aliança deles",
            effects: { experiencia: 8, unidades: 28 },
            g3rMod: { nextAct: 2, route: "paz", peace: 20, routeFlag: "g3r_elt_quebrou_comunicacao" },
            log: "Você descobriu que Birmingham está usando os Magos e os Dragões como bucha de canhão!"
          }
        ];

        return {
          id: "g3r_act1_eltoriel",
          category: "arc",
          _isG3r: true,
          npcName: "🐉 GUERRA DAS TRÊS RAÇAS (1/5) • A Invasão de Patonildo",
          renderedText: `${prevNote} O céu de Gales rasga em chamas azuis: o Arquimago Patonildo invade Eltoriel liderando uma revoada de Dragões Ancestrais sob contrato da Inglaterra! No alto da muralha, Red (Mewtwo) e seus 6 Pokémon preparam a defesa enquanto Madara Uchiha Reencarnado exige guerra total.`,
          choices
        };
      }
    }

    // ----- ATO 2/5: A ENCRUZILHADA DAS FACÇÕES -----
    if (actNum === 2) {
      const text = g.route === "paz"
        ? "Sua tentativa de conter o massacre chegou aos ouvidos de todas as facções. O Conselho dos Magos hesita, Red concorda em ouvir uma proposta sob vigilância de Mewtwo, mas agentes da Inglaterra e radicais de Madara e Patonildo tentam incendiar o cessar-fogo."
        : "Os exércitos já estão em posição sobre a costa de Gales. Os 6 Pokémon de Red protegem os portões de Eltoriel enquanto os Dragões Ancestrais cercam as torres. Antes do choque decisivo, sua manobra estratégica define o campo de batalha.";

      const choices = [
        {
          label: "🕊️ Convocar a Cúpula Secreta entre Red, o Conselho dos Magos e o Dragão Branco (Empurra para Paz)",
          effects: { amizade: 8, experiencia: 6 },
          g3rMod: { nextAct: 3, route: "paz", peace: 30, routeFlag: "g3r_cupula_convocada" },
          log: "Apesar da desconfiança mortal, as três raças aceitaram enviar representantes ao encontro."
        },
        {
          label: "⚔️ Mobilizar ofensiva total na linha de frente (Prepara Batalha da Fronteira)",
          effects: { atletismo: 7, arcanismo: 7 },
          g3rMod: { nextAct: 3, route: "guerra", war: 30, routeFlag: "g3r_ofensiva_total" },
          log: "Os tambores ecoaram no Mar de Mana — não há mais volta para a linha de frente."
        },
        {
          label: "💼 Negociar nos bastidores com o enviado de Birmingham para lucrar com a guerra",
          effects: { unidades: 55, experiencia: 7 },
          g3rMod: { nextAct: 3, route: "inglaterra", war: 20, routeFlag: "g3r_pacto_birmingham" },
          log: "O enviado inglês abriu um crédito gigantesco em seu nome."
        }
      ];

      if (ctx.isApprentice) {
        choices.push({
          label: "🗝️ [Aprendiz de Patonildo] Ouvir o segredo de Lilly em segredo — planejar deter Patonildo por dentro",
          effects: { vontade: 8, experiencia: 6 },
          g3rMod: { nextAct: 3, route: "traicao", peace: 25, routeFlag: "g3r_aprendiz_duvida" },
          log: "Você descobriu que Patonildo pretende sacrificar até parte das 4 Casas para esmagar Red."
        });
      }

      return {
        id: "g3r_act2",
        category: "arc",
        _isG3r: true,
        npcName: "⚖️ GUERRA DAS TRÊS RAÇAS (2/5) • O Tabuleiro das Facções",
        renderedText: text,
        choices
      };
    }

    // ----- ATO 3/5: A BATALHA DA FRONTEIRA (BOSS FIGHT #1 — 1 VS 3!) -----
    if (actNum === 3) {
      if (g.route === "paz" || g.route === "traicao") {
        const highDip = g.peaceScore >= 45 || Number(state.stats?.amizade || 0) >= 50 || ctx.isLilly;
        const choices = [
          {
            label: "⚔️ Interceptar o Esquadrão de Sabotadores da Inglaterra antes que explodam a Cúpula (Combate 1v2!)",
            questCombat: buildMultiEnemyCombat(
              "england_saboteurs",
              { nextAct: 4, peace: 30, pgBonus: 6, hpBonus: 20, routeFlag: "g3r_salvou_cupula" },
              "Você derrubou os sabotadores de Birmingham diante dos representantes das Três Raças!"
            ),
            log: "Você saltou diante da bomba inglesa para proteger a Cúpula de Paz!"
          }
        ];
        if (highDip) {
          choices.push({
            label: "🕊️ Expor as provas da conspiração inglesa diante de Red, Lilly e os Dragões (Sem derramamento de sangue)",
            effects: { amizade: 8, experiencia: 8, vontade: 6 },
            g3rMod: { nextAct: 4, peace: 35, routeFlag: "g3r_exposicao_limpa" },
            log: "As provas calaram até os falcões de guerra — os olhos se voltaram para o clímax final!"
          });
        }
        return {
          id: "g3r_act3_paz",
          category: "arc",
          _isG3r: true,
          npcName: "🕊️ GUERRA DAS TRÊS RAÇAS (3/5) • Sabotagem na Cúpula",
          renderedText: "No instante em que Red, o Conselho dos Magos e o Dragão Branco sentam-se à mesa, franco-atiradores e sabotadores da Coroa Inglesa invadem o perímetro para forçar a guerra a qualquer custo!",
          choices
        };
      }

      // Rota de Guerra: Ilha enfrenta 3 Pokémon do Red | Eltoriel enfrenta 3 Dragões Ancestrais
      if (ctx.side === "ilha_dos_magos") {
        const trioKey = (Number(state.cycle || 1) % 2 === 0) ? "red_trio_a" : "red_trio_b";
        const trioTitle = DATA?.encounters?.[trioKey]?.title || "3 Pokémon de Elite do Red";
        return {
          id: "g3r_act3_ilha_vs_poke",
          category: "arc",
          _isG3r: true,
          npcName: "⚔️ GUERRA DAS TRÊS RAÇAS (3/5) • A Barreira dos Pokémon de Red",
          renderedText: `Nos portões estilhaçados de Eltoriel, Red libera metade de sua equipe lendária para barrar o avanço da Ilha dos Magos! ${trioTitle} avançam em sincronia perfeita!`,
          choices: [
            {
              label: `⚔️ Enfrentar os 3 Pokémon do Red simultaneamente (${trioTitle} — Boss Fight 1v3!)`,
              questCombat: buildMultiEnemyCombat(
                trioKey,
                { nextAct: 4, war: 25, pgBonus: 8, hpBonus: 25, routeFlag: "g3r_venceu_trio_red" },
                "Você superou 3 dos 6 Pokémon lendários de Red em batalha real — o próprio Red (Mewtwo) desce dos céus!"
              ),
              log: "Você encarou o trio de elite de Red de frente!"
            },
            {
              label: "🌀 Abrir brecha tática sacrificando parte da sua energia para atravessar direto até Red (-15 Saúde)",
              effects: { saude: -15, experiencia: 6, arcanismo: 5 },
              g3rMod: { nextAct: 4, war: 15, routeFlag: "g3r_flanqueou_trio" },
              log: "Ferido, você rompeu o cerco dos Pokémon e chegou diante da cidadela interna."
            }
          ]
        };
      } else {
        return {
          id: "g3r_act3_elt_vs_dragons",
          category: "arc",
          _isG3r: true,
          npcName: "🐉 GUERRA DAS TRÊS RAÇAS (3/5) • A Revoada dos Três Dragões",
          renderedText: "Os escudos de Gales tremem quando três colossos alados descem das nuvens sob o comando de Patonildo: o Dragão Branco de Olhos Azuis, o Dragão do Mar de Mana e o Dragão das Cinzas Antigas!",
          choices: [
            {
              label: "🐉 Enfrentar os 3 Dragões Ancestrais simultaneamente (Boss Fight 1v3 Lendária!)",
              questCombat: buildMultiEnemyCombat(
                "dragon_trio",
                { nextAct: 4, war: 25, pgBonus: 9, hpBonus: 28, routeFlag: "g3r_venceu_trio_dragoes" },
                "Você abateu os Três Dragões sobre as muralhas de Eltoriel — agora apenas Patonildo resta no céu!"
              ),
              log: "Você saltou sobre as muralhas de Gales para enfrentar os Três Dragões!"
            },
            {
              label: "🔥 Recuar para a formação conjunta de Madara e reagrupar com Red (-14 Saúde)",
              effects: { saude: -14, atletismo: 5, vontade: 6 },
              g3rMod: { nextAct: 4, war: 15, routeFlag: "g3r_reagrupou_madara" },
              log: "Madara e Red seguraram as asas dos Dragões abrindo passagem até o Arquimago."
            }
          ]
        };
      }
    }

    // ----- ATO 4/5: O CLÍMAX DOS TITÃS (BOSS FIGHT #2 — RED/MEWTWO OU PATONILDO OU CÚPULA) -----
    if (actNum === 4) {
      const choices = [];

      if (g.route === "paz" || ctx.isLilly) {
        choices.push({
          label: ctx.isLilly
            ? "🕊️ [Reforma de Lilly] Assinar a Aliança Histórica entre Lilly, Red e os Dragões (Final Exclusivo Lilly!)"
            : "🕊️ Proclamar o Tratado das Três Raças e encerrar a guerra para sempre",
          effects: { amizade: 12, vontade: 10, experiencia: 8 },
          g3rMod: {
            nextAct: 5,
            endingId: ctx.isLilly ? "g3r_reforma_lilly_alianca" : "g3r_paz_tres_racas",
            pgBonus: 10,
            hpBonus: 30
          },
          log: "As armas baixaram nos dois lados do oceano — a Guerra das Três Raças terminou em paz!"
        });
      }

      if (ctx.side === "ilha_dos_magos") {
        choices.push({
          label: ctx.isApprentice
            ? "🟣 [Aprendiz de Patonildo] Enfrentar RED (MEWTWO) e reivindicar o manto de Herdeiro da Torre (Boss Lendário!)"
            : "🟣 Enfrentar RED (MEWTWO), o Guardião de Eltoriel, pelo triunfo da Ilha (Boss Lendário!)",
          questCombat: buildMultiEnemyCombat(
            "boss_red_mewtwo",
            {
              nextAct: 5,
              endingId: ctx.isApprentice ? "g3r_herdeiro_arquimago" : "g3r_supremacia_patonildo",
              pgBonus: 16,
              hpBonus: 45
            },
            "🏆 FEITO LENDÁRIO! Você derrotou Red (Mewtwo) nos portões de Eltoriel!"
          ),
          log: "Você encarou o poder psíquico absoluto de Red (Mewtwo)!"
        });
      }

      if (ctx.side === "eltoriel" || ctx.isApprentice || g.route === "traicao") {
        const isBetrayal = ctx.side === "ilha_dos_magos";
        choices.push({
          label: isBetrayal
            ? "👑 [Traição Salvadora] Voltar-se contra o próprio Arquimago Patonildo para salvar as 3 Raças (Boss Lendário!)"
            : "👑 Enfrentar o ARQUIMAGO PATONILDO (Mão de Sunna) ao lado de Red & Madara (Boss Lendário!)",
          questCombat: buildMultiEnemyCombat(
            "boss_patonildo",
            {
              nextAct: 5,
              endingId: isBetrayal ? "g3r_traicao_salvadora" : "g3r_bastiao_red_madara",
              pgBonus: 16,
              hpBonus: 45
            },
            "🏆 FEITO LENDÁRIO! Você derrotou o Arquimago Patonildo nos céus do Mar de Mana!"
          ),
          log: "Você atravessou a chuva de fogos-fátuos mentais para enfrentar Patonildo!"
        });
      }

      if (g.route === "inglaterra") {
        choices.push({
          label: "💼 Acionar o Contrato de Sangue de Birmingham e entregar o controle estratégico à Inglaterra (+110 Uni)",
          effects: { unidades: 110, experiencia: 10 },
          g3rMod: { nextAct: 5, endingId: "g3r_pacto_inglaterra", pgBonus: 8, hpBonus: 20 },
          log: "A bandeira inglesa subiu sobre as ruínas do impasse — e você saiu rico da guerra."
        });
      }

      choices.push({
        label: "🐉 Reconhecer a Soberania do Dragão Branco sobre o Mar de Mana acima de Humanos e Magos",
        effects: { arcanismo: 10, vontade: 10 },
        g3rMod: { nextAct: 5, endingId: "g3r_soberania_dragoes", pgBonus: 10, hpBonus: 28 },
        log: "O rugido dos Dragões selou a nova ordem sobre o oceano."
      });

      return {
        id: "g3r_act4_climax",
        category: "arc",
        _isG3r: true,
        npcName: "🔥 GUERRA DAS TRÊS RAÇAS (4/5) • O Clímax dos Titãs",
        renderedText: "O Mar de Mana ferve sob relâmpagos psíquicos e fogos-fátuos mentais. Red (Mewtwo), Madara Uchiha Reencarnado, Patonildo, Lilly e o Dragão Branco convergem no mesmo horizonte — sua escolha agora sela o destino definitivo da Guerra das Três Raças!",
        choices: choices.slice(0, 5)
      };
    }

    // ----- ATO 5/5: EPÍLOGO OFICIAL & VANTAGEM DO LOBBY -----
    if (actNum === 5) {
      const endObj = DATA?.endings?.[g.endingId] || DATA?.endings?.g3r_paz_tres_racas;
      return {
        id: "g3r_act5_epilogue",
        category: "arc",
        _isG3r: true,
        npcName: `🏆 EPÍLOGO OFICIAL • ${endObj.title}`,
        renderedText: `${endObj.epilogue}\n\n✨ [Legado da Guerra das Três Raças] Como prometido no antigo livro de Dumbledore, encerrar a Guerra das Três Raças gravou sua marca na Dimensão X e concedeu uma Vantagem contra os Guardiões do Lobby!`,
        choices: [
          {
            label: `🏆 Consolidar Final Oficial: ${endObj.title} (+Vantagem no Lobby & Registro no Álbum)`,
            effects: { vontade: 8, experiencia: 8 },
            g3rMod: { finishG3r: true, endingId: endObj.id, endingTitle: endObj.title },
            log: `Final Oficial da Guerra das Três Raças desbloqueado: ${endObj.title}!`
          }
        ]
      };
    }

    return null;
  }

  function applyG3rMod(state, mod) {
    if (!state || !mod) return;
    const g = ensureG3rState(state);
    if (mod.route) g.route = mod.route;
    if (mod.peace) g.peaceScore += Number(mod.peace);
    if (mod.war) g.warScore += Number(mod.war);
    if (mod.nextAct) g.act = Number(mod.nextAct);
    if (mod.endingId) g.endingId = mod.endingId;
    if (mod.routeFlag) applyFlags(state, [mod.routeFlag]);
    if (state.fighter) {
      if (mod.pgBonus) state.fighter.pg = Number(state.fighter.pg || 55) + Number(mod.pgBonus);
      if (mod.hpBonus) {
        state.fighter.hpMax = Number(state.fighter.hpMax || 180) + Number(mod.hpBonus);
        state.fighter.hp = Math.min(state.fighter.hpMax, Number(state.fighter.hp || 180) + Number(mod.hpBonus));
      }
    }
    if (mod.finishG3r) {
      g.done = true;
      g.act = 6;
      g.endingTitle = mod.endingTitle || g.endingId;
      applyFlags(state, ["g3r_concluida", mod.endingId]);
      // Registra no Álbum Oficial de Finais e concede vantagem de Lobby
      try {
        window.MVLife?.Quests?.unlockEnding?.(mod.endingId);
        state.quests = state.quests || { completed: [] };
        state.quests.completed = state.quests.completed || [];
        if (!state.quests.completed.includes("q_guerra_tres_racas")) {
          state.quests.completed.push("q_guerra_tres_racas");
        }
        state.quests.endings = state.quests.endings || {};
        state.quests.endings.q_guerra_tres_racas = mod.endingId;
      } catch (_) {}
      if (state.fighter) {
        state.fighter.systemPoints = Number(state.fighter.systemPoints || 0) + 1;
      }
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({
        meta: `Ano ${state.cycle || 1}`,
        text: `🏆 [GUERRA DAS TRÊS RAÇAS CONCLUÍDA] Final Oficial: ${g.endingTitle} (+1 Selo de Comando para o Lobby)!`,
        chips: ["Guerra das 3 Raças", "Epílogo Oficial"]
      });
    }
  }

  // ==================== WRAPPERS (PvE Multi-Inimigo + Gatilho Garantido) ====================
  function installWrappers() {
    // 1) Suporte nativo a questCombat.enemies (array de 2 ou 3 inimigos simultâneos no PvE!)
    const PvE = window.MVLife?.PvE;
    if (PvE && !PvE._g3rWrapped) {
      PvE._g3rWrapped = true;
      if (typeof PvE.startQuestCombat === "function") {
        const origStart = PvE.startQuestCombat;
        PvE.startQuestCombat = function (state, questCombatCfg) {
          const res = origStart.apply(this, arguments);
          if (state?.activePve && Array.isArray(questCombatCfg?.enemies) && questCombatCfg.enemies.length > 1) {
            state.activePve.enemies = questCombatCfg.enemies.map((e, i) => ({
              uid: e.uid || `g3r_en_${i + 1}`,
              ...e,
              hpMax: e.hpMax || e.hp,
              alive: true
            }));
            if (questCombatCfg.customTitle) state.activePve.title = questCombatCfg.customTitle;
            state.activePve.logs = [
              `⚔️ Batalha Lendária iniciada contra ${state.activePve.enemies.map((e) => e.name).join(" + ")}!`
            ];
          }
          return res;
        };
      }

      const handleWin = (state) => {
        const cb = state?.activePve;
        if (cb && cb.finished && cb.outcome === "victory" && cb.questOnWin?.g3rMod && !cb._g3rOnWinApplied) {
          cb._g3rOnWinApplied = true;
          applyG3rMod(state, cb.questOnWin.g3rMod);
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

    // 2) Gatilho Garantido Pós-Quest da Ilha dos Magos ou Eltoriel
    const Run = window.MVLife?.Run;
    if (Run && !Run._g3rWrapped) {
      Run._g3rWrapped = true;
      if (typeof Run.stepCycle === "function") {
        const origStep = Run.stepCycle;
        Run.stepCycle = function (state) {
          if (state && isEltRegion(state) && !state.pendingEvent && isContinentQuestFinished(state)) {
            const g = ensureG3rState(state);
            if (!g.done) {
              if (!g.armed) {
                g.armed = true;
                g.act = 1;
              }
              if (g.act >= 1 && g.act <= 5) {
                const ev = buildActEvent(state, g.act);
                if (ev) {
                  state.pendingEvent = ev;
                  if (typeof Run.saveRun === "function") Run.saveRun(state);
                  return state;
                }
              }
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
          if (target && picked?.g3rMod) {
            applyG3rMod(target, picked.g3rMod);
            if (typeof Run.saveRun === "function") Run.saveRun(target);
          }
          return res;
        };
      }
    }
  }

  function applyData(data) {
    if (!data) return;
    DATA = data;
    window.MVLife._QUEST_G3R_DATA = data;
    registerOfficialEpilogues();
  }

  function init() {
    installWrappers();
    if (DATA) {
      applyData(DATA);
    } else if (typeof fetch === "function") {
      fetch("./data/quest-guerra-tres-racas.json?v=3.9.0")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) applyData(d); })
        .catch(() => {});
    }
  }

  init();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
    setTimeout(init, 500);
  }

  window.MVLife.QuestGuerraTresRacas = {
    init,
    applyData,
    getContext,
    buildActEvent,
    applyG3rMod
  };
})();
