// ============================================================================
// MULTIVERSUS LIFE — ENGINE DE EPÍLOGO JOGÁVEL (v3.0-C)
// Pós-guerra jogável na Dimensão X: Coroa de Karsus, Quests Teia, Eventos Reativos,
// vínculos, casamento, filhos/herdeiros e suporte declarativo a Pacotes de Expansão.
// ============================================================================
(function () {
  window.MVLife = window.MVLife || {};

  const CHILD_NAMES = [
    "Kael", "Lyra", "Soren", "Mira", "Talen", "Nyx", "Rowan", "Ayla",
    "Dante", "Elara", "Caelum", "Vesper", "Orion", "Sera", "Zane", "Lina"
  ];
  const PARTNER_FALLBACKS = [
    "Elenna de Shamium", "Kairo da Fenda", "Selene de Eltoriel", "Dorian de Athenas"
  ];

  const externalEvents = [];
  let packLoaded = false;

  function loadDefaultPack() {
    if (packLoaded || typeof fetch !== "function") return;
    packLoaded = true;
    fetch("./data/epilogue-pack.json?v=2.10.31")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.events)) {
          registerExternalEvents(data.events);
        }
      })
      .catch(() => {});
  }
  loadDefaultPack();

  function pick(arr) {
    return arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  }

  function hasFlag(state, flag) {
    return Boolean(
      state?._flags?.[flag] ||
      state?.eventDirector?.flags?.[flag] ||
      state?.epilogueV3?.flags?.[flag]
    );
  }

  function getCompletedQuestsMap(state) {
    const map = {};
    const comp = state?.quests?.completed || state?.questState?.completed;
    if (Array.isArray(comp)) {
      comp.forEach((id) => { if (id) map[id] = { endingId: id, label: id }; });
    } else if (comp && typeof comp === "object") {
      Object.entries(comp).forEach(([k, v]) => {
        if (!v || v.aborted || v.route === "aborted") return;
        map[k] = v;
      });
    }
    const states = state?.quests?.states || state?.questState?.states;
    if (states && typeof states === "object") {
      Object.entries(states).forEach(([k, v]) => {
        if (v === "done" || v === "completed" || v?.completed) {
          map[k] = map[k] || (typeof v === "object" ? v : { endingId: k, label: k });
        }
      });
    }
    return map;
  }

  function getJewelsCount(state) {
    const jewelIds = new Set();
    const itemMap = {
      it_jewel_eternity: "jewel_eternity",
      it_jewel_matter: "jewel_matter",
      it_jewel_energy: "jewel_energy",
      it_jewel_reality: "jewel_reality"
    };
    (state?.endgame?.jewelsOwned || []).forEach((id) => {
      if (typeof id === "string" && id.startsWith("jewel_")) jewelIds.add(id);
    });
    const items = [
      ...(Array.isArray(state?.acquiredItems) ? state.acquiredItems : []),
      ...(Array.isArray(state?.items) ? state.items : []),
      ...(Array.isArray(state?.fighter?.items) ? state.fighter.items : [])
    ];
    items.forEach((it) => {
      const id = String(it?.id || "");
      if (itemMap[id]) jewelIds.add(itemMap[id]);
      else if (id.startsWith("jewel_")) jewelIds.add(id);
      else if (String(it?.universe || "").includes("Coroa de Karsus") && it?.name) {
        const name = String(it.name).toLowerCase();
        if (name.includes("eternidade")) jewelIds.add("jewel_eternity");
        else if (name.includes("matéria") || name.includes("materia")) jewelIds.add("jewel_matter");
        else if (name.includes("energia") || name.includes("hōgyoku") || name.includes("hoggyoku")) jewelIds.add("jewel_energy");
        else if (name.includes("realidade") || name.includes("desejo")) jewelIds.add("jewel_reality");
      }
    });
    return jewelIds.size;
  }

  function hasWonLobby(state) {
    if (!state || state.playerSurrenderedWar) return false;
    if (state.wonWar === true || state.defeatedSystemDestroyer === true) return true;
    const outcome = String(state.warOutcome || state.endingType || state.result || "").toLowerCase();
    return ["campeao", "campeão", "vencedor", "victory", "win", "conquistador", "claim", "split"].some((v) => outcome.includes(v));
  }

  function hasEnteredLobby(state) {
    if (!state) return false;
    if (state.enteredLobby === true) return true;
    if (Array.isArray(state.rivals) && state.rivals.length > 0) return true;
    if (Number(state.day || 0) >= 1 && ["lobby", "feast", "wish_climax", "epilogue", "ended"].includes(String(state.phase || "").toLowerCase())) return true;
    return false;
  }

  function canEnterEpilogue(state) {
    if (!state || typeof state !== "object") return false;
    if (state.epilogueV3?.done) return false;
    if (!hasEnteredLobby(state)) return false;
    const outcome = String(state.warOutcome || state.endingType || state.result || "").toLowerCase();
    const died = Boolean(
      state.dead ||
      state.isDead ||
      (state.fighter && Number(state.fighter.hp ?? 1) <= 0 && !state.playerSurrenderedWar) ||
      (state.stats && Number(state.stats.saude ?? 1) <= 0 && !state.playerSurrenderedWar) ||
      outcome.includes("death") ||
      outcome.includes("morto") ||
      outcome.includes("morreu") ||
      outcome.includes("derrota fatal") ||
      outcome.includes("derrota no feast")
    );
    if (died) return false;
    return Boolean(state.playerSurrenderedWar || hasWonLobby(state) || getJewelsCount(state) >= 4);
  }

  function buildWorldSnapshot(state) {
    const outcome = state.playerSurrenderedWar
      ? "rendicao_tatica"
      : String(state.warOutcome || state.endingType || "sobrevivente").toLowerCase();
    const jewels = getJewelsCount(state);
    const bounty = Number(state.endgame?.bounty || 0);
    const dragonRank = Number(state.endgame?.dragonPts || state.endgame?.dragonPoints || state.dragonPoints || 0);
    const qMap = getCompletedQuestsMap(state);
    const quests = Object.keys(qMap);
    const notes = [];

    if (outcome.includes("conquistador") || jewels >= 4) {
      notes.push("A Coroa de Karsus convergiu em suas mãos — mas o Imperador ainda rege 3 Joias do Desejo no Trono de Ouro.");
    } else if (outcome.includes("campe") || outcome.includes("win") || outcome.includes("vitor")) {
      notes.push("Sua vitória no Feast ecoou pelos distritos enquanto as 4 Joias voltaram a se dissipar pela Dimensão X.");
    } else if (outcome.includes("rend") || outcome.includes("recu") || outcome.includes("surrender")) {
      notes.push("Você recuou vivo da Guerra. Longe do holofote mortal, reconstruir sua vida na Dimensão X agora é possível.");
    } else {
      notes.push("A poeira da Guerra baixa sobre a Dimensão X enquanto as Joias se dissipam e o Imperador vigia do Trono de Ouro.");
    }

    if (bounty >= 200000) notes.push("A CPJAUR mantém seu cartaz ativo nas fronteiras.");
    if (dragonRank >= 40) notes.push("A D.R.A.G.O.N. reconhece sua patente e oferece abrigo tático.");
    if (quests.length) notes.push("Consequências das suas Quests Teia (" + quests.length + ") moldam o pós-guerra.");

    return {
      outcome,
      jewels,
      bounty,
      dragonRank,
      quests,
      questsMap: qMap,
      summary: notes.join(" ")
    };
  }

  function getTopBond(state) {
    const isReal = window.MVLife?.NpcCast?.isRealCharacterName || (() => true);
    const castRom = (Array.isArray(state.npcCast) ? state.npcCast : [])
      .filter((m) => m && m.stage > 0 && (m.relation === "romance" || m.affinity >= 3))
      .sort((a, b) => (b.relation === "romance" ? 1 : 0) - (a.relation === "romance" ? 1 : 0) || (b.affinity || 0) - (a.affinity || 0));
    if (castRom[0]) return castRom[0];
    const bonds = (Array.isArray(state.worldBonds) ? state.worldBonds : []).filter((b) => b && isReal(b.name));
    bonds.sort((a, b) => (b.affinity || 0) - (a.affinity || 0));
    return bonds[0] || null;
  }

  function ensureState(state) {
    if (!state.epilogueV3) {
      const top = getTopBond(state);
      state.epilogueV3 = {
        active: false,
        done: false,
        chapter: 1,
        maxChapters: Math.min(10, Math.max(4, 3 + Object.keys(getCompletedQuestsMap(state)).length + ((state?.endgame?.bounty || 0) >= 250000 ? 1 : 0) + ((state?.endgame?.dragonPts || 0) >= 30 ? 1 : 0))),
      unlockedEndings: [],
        world: buildWorldSnapshot(state),
        family: {
          partner: top ? top.name : null,
          partnerAffinity: top ? Number(top.affinity || 1) : 0,
          married: false,
          children: []
        },
        scores: { familia: 0, ordem: 0, fenda: 0, legado: 0 },
        flags: {},
        usedEventIds: [],
        specialEndingOverride: null,
        history: [],
        currentEvent: null,
        finalEnding: null
      };
    }
    state.epilogueV3.flags = state.epilogueV3.flags || {};
    state.epilogueV3.usedEventIds = state.epilogueV3.usedEventIds || [];
    return state.epilogueV3;
  }

  function checkWhen(when, state) {
    if (!when || typeof when !== "object") return true;
    const ep = ensureState(state);
    const qMap = getCompletedQuestsMap(state);
    const jewels = getJewelsCount(state);

    if (when.condenser && window.MVLife?.Condenser?.match && !window.MVLife.Condenser.match(when.condenser, state)) return false;
    if (when.jewelsMin != null && jewels < when.jewelsMin) return false;
    const curBounty = Number(state?.endgame?.bounty || 0);
    if (when.bountyMin != null && curBounty < when.bountyMin) return false;
    if (when.bountyMax != null && curBounty > when.bountyMax) return false;
    if (when.jewelsMax != null && jewels > when.jewelsMax) return false;
    if (when.married === true && !ep.family.married) return false;
    if (when.notMarried === true && ep.family.married) return false;
    if (when.surrendered === true && !state.playerSurrenderedWar) return false;
    if (when.wonWar === true && !hasWonLobby(state)) return false;
    if (when.hasQuest && !qMap[when.hasQuest]) return false;
    if (when.hasQuestEnding) {
      const matched = Object.values(qMap).some((v) => v?.endingId === when.hasQuestEnding);
      if (!matched) return false;
    }
    if (Array.isArray(when.hasFlags) && when.hasFlags.some((f) => !hasFlag(state, f))) return false;
    if (Array.isArray(when.hasAnyFlag) && !when.hasAnyFlag.some((f) => hasFlag(state, f))) return false;
    if (Array.isArray(when.notFlags) && when.notFlags.some((f) => hasFlag(state, f))) return false;
    return true;
  }

  function isRunDead(state) {
    if (!state) return false;
    const hpDead = state.fighter && Number(state.fighter.hp) <= 0;
    const healthDead = state.stats && Number(state.stats.saude) <= 0;
    return Boolean(state.dead || state.isDead || state.died || state.deathCause || hpDead || healthDead || state.phase === "dead");
  }

  function buildPosthumousEnding(state) {
    const qDone = Object.values(getCompletedQuestsMap(state));
    const qNames = qDone.map((q) => q.label || q.route || "Arco Concluído").filter(Boolean);
    const cond = window.MVLife?.EventDirector?.evaluateCondenser?.(state)?.cpjaur_vs_dragon;
    const cause = state?.deathCause || "caiu antes do fim da jornada na Dimensão X";
    const baseTitle = state?.epilogueV3?.finalEnding?.title || (qNames[0] ? `Legado Póstumo: ${qNames[0]}` : "Ecos de uma Vida Interrompida");
    const descParts = [`Você ${cause}. Mesmo após sua morte, as escolhas feitas em vida continuaram moldando a Dimensão X.`];
    if (qNames.length) descParts.push(`Arcos deixados em legado: ${qNames.join(" • ")}.`);
    if (cond?.outcome && cond.outcome !== "equilibrio") descParts.push(`Reflexo na guerra CPJAUR × D.R.A.G.O.N.: ${cond.outcome.replace(/_/g, " ")}.`);
    return { title: baseTitle, desc: descParts.join(" "), posthumous: true };
  }

  function startEpilogue(state) {
    if (isRunDead(state)) {
      const post = buildPosthumousEnding(state);
      state.epilogueV3 = state.epilogueV3 || {};
      state.epilogueV3.completed = true;
      state.epilogueV3.posthumous = true;
      state.epilogueV3.finalEnding = post;
      state.epilogueV3.unlockedEndings = Object.values(state?.questState?.completed || {}).map((q) => ({ title: q.label || q.route, desc: "Concluída em vida." }));
      state.phase = "ended";
      return state;
    }
    if (!canEnterEpilogue(state)) return { ok: false, reason: "dead" };
    const ep = ensureState(state);
    ep.active = true;
    ep.done = false;
    ep.world = buildWorldSnapshot(state);
    state.phase = "epilogue";
    if (Array.isArray(state.chronicle)) {
      state.chronicle.unshift({
        text: "🌅 [Epílogo] A Guerra terminou e você sobreviveu. " + ep.world.summary,
        chips: ["Epílogo Jogável", "Capítulo 1/" + ep.maxChapters]
      });
    }
    return { ok: true, epilogue: ep };
  }

  function getEligibleSpecialEvents(state, focus) {
    if (hasFlag(state, "dragon_preso_bad_ending")) {
      const ep0 = ensureState(state);
      const used0 = new Set(ep0.usedEventIds || []);
      const all0 = [...externalEvents, ...(Array.isArray(window.MVLife?._EPILOGUE_EVENTS) ? window.MVLife._EPILOGUE_EVENTS : [])];
      const prisonEv = all0.find((ev) => ev && ev.id === "ep_dragon_prisao_bad" && !used0.has(ev.id));
      return prisonEv ? [prisonEv] : [];
    }
    const ep = ensureState(state);
    const used = new Set(ep.usedEventIds || []);
    const all = [
      ...externalEvents,
      ...(Array.isArray(window.MVLife?._EPILOGUE_EVENTS) ? window.MVLife._EPILOGUE_EVENTS : [])
    ];
    return all
      .filter((ev) => ev && !used.has(ev.id) && checkWhen(ev.when, state))
      .map((ev) => {
        const sameFocus = !ev.focus || !focus || ev.focus === focus;
        const tag = ev.focus && focus && ev.focus !== focus ? " [" + String(ev.focus).toUpperCase() + "]" : "";
        return {
          ...ev,
          title: tag && !String(ev.title || "").includes(tag.trim()) ? (ev.title || ev.id) + tag : ev.title,
          _rankScore: (Number(ev.priority) || 0) + (sameFocus ? 50 : 0)
        };
      })
      .sort((a, b) => (b._rankScore || 0) - (a._rankScore || 0));
  }

  function getBaseEvents(state, focus) {
    const ep = ensureState(state);
    const partnerName = ep.family.partner || pick(PARTNER_FALLBACKS);
    const list = [];

    if (focus === "familia") {
      if (!ep.family.married) {
        list.push({
          id: "ep_base_casamento",
          title: "Laços Após a Tempestade",
          text: "Em um refúgio tranquilo da Dimensão X, você reencontra " + partnerName + ". Longe da contagem regressiva da Guerra, o silêncio entre vocês pede uma decisão.",
          choices: [
            {
              label: "💍 Pedir " + partnerName + " em casamento e construir um lar",
              scoreDelta: { familia: 3 },
              marryPartner: partnerName,
              log: "Vocês selaram votos simples sob o céu da Dimensão X. " + partnerName + " agora é seu cônjuge."
            },
            {
              label: "Manter uma parceria livre de viajantes e aliados",
              scoreDelta: { familia: 1, legado: 1 },
              log: "Vocês prometeram cuidar um do outro sem amarras fixas."
            }
          ]
        });
      } else {
        list.push({
          id: "ep_base_filhos",
          title: "A Próxima Geração",
          text: "A vida ao lado de " + ep.family.partner + " trouxe paz rara após tantos ciclos de batalha. Vocês conversam sobre deixar uma nova geração na Dimensão X.",
          choices: [
            {
              label: "👶 Ter um filho e passar seus ensinamentos adiante",
              scoreDelta: { familia: 3, legado: 1 },
              addChild: { trait: state.originId || "desperto" },
              log: "Uma nova vida nasceu, carregando a centelha da sua linhagem na Dimensão X."
            },
            {
              label: "🛡️ Adotar e treinar um órfão da Guerra como herdeiro",
              scoreDelta: { familia: 2, ordem: 1 },
              addChild: { trait: "adotado" },
              log: "Vocês acolheram um jovem sobrevivente, transformando cicatrizes da Guerra em futuro."
            }
          ]
        });
      }
    }

    if (focus === "ordem") {
      list.push({
        id: "ep_base_ordem_mundo",
        title: "O Novo Equilíbrio da Dimensão X",
        text: "Com o fim do ciclo de Guerra, representantes da D.R.A.G.O.N. e intermediários da CPJAUR procuram sobreviventes influentes para redesenhar as fronteiras.",
        choices: [
          {
            label: "Apoiar a reconstrução e mediar a paz entre os distritos",
            scoreDelta: { ordem: 3 },
            log: "Sua reputação ajudou a estabilizar rotas comerciais e reduzir abusos nos distritos."
          },
          {
            label: "Consolidar sua própria rede independente de poder",
            scoreDelta: { ordem: 2, legado: 1 },
            log: "Sem jurar bandeira a ninguém, seu nome passou a valer mais que decretos oficiais."
          }
        ]
      });
    }

    if (focus === "fenda") {
      list.push({
        id: "ep_base_fenda_karsus",
        title: "Ecos da Coroa de Karsus",
        text: "Mesmo com as Joias dissipadas pelo Multiverso, anomalias próximas à Fissura Principal e ao Vazio exigem vigilância constante.",
        choices: [
          {
            label: "Investigar as fissuras e selar anomalias perigosas",
            scoreDelta: { fenda: 3 },
            log: "Você mapeou fendas instáveis e impediu um colapso silencioso nos arredores."
          },
          {
            label: "Registrar os segredos da Coroa para a próxima era",
            scoreDelta: { fenda: 2, legado: 1 },
            log: "Seus manuscritos sobre a Coroa de Karsus se tornaram referência oculta."
          }
        ]
      });
    }

    if (focus === "legado") {
      list.push({
        id: "ep_base_legado_descanso",
        title: "O Peso das Cicatrizes",
        text: "Pela primeira vez em muito tempo, ninguém tenta caçar você ao amanhecer. Resta decidir como a Dimensão X lembrará do seu nome.",
        choices: [
          {
            label: "Fundar uma escola discreta para novos despertos",
            scoreDelta: { legado: 3 },
            log: "Jovens de vários setores passaram a treinar sob seus princípios."
          },
          {
            label: "Desaparecer do mapa e viver em paz anônima",
            scoreDelta: { legado: 2, familia: 1 },
            log: "Você deixou as armas de lado e conquistou o luxo raro do anonimato."
          }
        ]
      });
    }

    return list;
  }

  function buildReactiveEpilogueChoice(state, ev) {
    if (!state || !ev) return null;
    const flags = { ...(state._flags || {}), ...(state.eventDirector?.flags || {}) };
    const epTag = state?.worldPulse?.activeEpithet;
    const clocks = state?.worldPulse?.clocks || {};
    const jewels = getJewelsCount(state);
    const t = state?.temperament || {};
    const topTemp = Object.entries(t).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0];

    // Prioridade 1: Joias Multiversais ou Relógios do Mundo no limite
    if (jewels >= 2 && Math.random() < 0.45) {
      return {
        label: `💎 [Portador de ${jewels} Joias] Reescrever este desfecho com o peso da Coroa de Karsus`,
        scoreDelta: { poder: 3, legado: 2 },
        _isReactiveEpChoice: true,
        log: "O brilho das Joias Multiversais silenciou qualquer objeção — o mundo se dobrou à sua vontade neste capítulo."
      };
    }
    if (((typeof clocks.dragon_offensive === 'object' ? clocks.dragon_offensive?.value : clocks.dragon_offensive) || 0) >= 5 && flags.bg_rebelde_cpjaur) {
      return {
        label: "🦅 [Eco: Rebelde da D.R.A.G.O.N.] Convocar a resistência para selar uma nova ordem",
        scoreDelta: { legado: 3, poder: 1 },
        _isReactiveEpChoice: true,
        log: "Desde a nave da CPJAUR no Prólogo até aqui, a resistência marchou ao seu chamado e mudou o destino do continente."
      };
    }
    if (((typeof clocks.cpjaur_siege === 'object' ? clocks.cpjaur_siege?.value : (clocks.cpjaur_siege || clocks.cpjaur_clamp)) || 0) >= 5) {
      return {
        label: "🚨 [Sob o Cerco da CPJAUR] Usar sua fama como escudo e impor respeito pela força",
        scoreDelta: { poder: 2, legado: 2 },
        _isReactiveEpChoice: true,
        log: "Nem mesmo o cerco total da CPJAUR ousou cruzar seu caminho — seu nome bastou para encerrar a disputa."
      };
    }

    // Prioridade 2: Epíteto (Lenda)
    if (epTag?.title) {
      return {
        label: `${epTag.icon || "✨"} [Lenda: ${epTag.title}] Impor o peso do seu nome sobre este desfecho`,
        scoreDelta: { poder: 2, legado: 2 },
        _isReactiveEpChoice: true,
        log: `Como ${epTag.title}, você moldou este capítulo nos seus próprios termos, deixando sua marca definitiva na Dimensão X.`
      };
    }

    // Prioridade 3: Temperamento Dominante
    if (topTemp && (topTemp[1] || 0) >= 4) {
      const map = {
        obsessao: { label: "🔥 [Obsessão] Recusar meias-medidas e levar essa decisão ao extremo", scoreDelta: { poder: 2 }, _isReactiveEpChoice: true, log: "Sua obsessão falou mais alto — você não aceitou menos do que o controle total desse desfecho." },
        ambicao:  { label: "👑 [Ambição] Transformar este momento em influência duradoura", scoreDelta: { poder: 1, legado: 2 }, _isReactiveEpChoice: true, log: "Você leu o tabuleiro adiante e converteu o momento em prestígio duradouro." },
        justica:  { label: "⚖️ [Justiça] Firmar um compromisso justo que proteja quem vem depois", scoreDelta: { paz: 1, legado: 2 }, _isReactiveEpChoice: true, log: "Você escolheu o caminho mais difícil, porém justo, garantindo respeito nas gerações seguintes." },
        compaixao:{ label: "🕊️ [Compaixão] Priorizar as pessoas acima de títulos ou fronteiras", scoreDelta: { paz: 2, familia: 1 }, _isReactiveEpChoice: true, log: "Você colocou quem importa acima de qualquer ambição, encontrando paz verdadeira." }
      };
      if (map[topTemp[0]]) return map[topTemp[0]];
    }

    return {
      label: "🧭 [Instinto Próprio] Seguir um terceiro caminho longe das expectativas alheias",
      scoreDelta: { legado: 1, paz: 1 },
      _isReactiveEpChoice: true,
      log: "Você recusou os caminhos prontos e escreveu o capítulo à sua própria maneira."
    };
  }

  // Middleware narrativo para o Epílogo: Eco da Run + Sussurro Único (Elenco ou Voz Interna)
  function enrichEpilogueEvent(state, ev) {
    if (!state || !ev) return ev;
    const cm = window.MVLife?.LivingWorld?.getContinentMoodLabel?.(state);
    const rumors = state?.livingWorld?.rumors || [];
    const nems = (Array.isArray(state.nemeses) ? state.nemeses : []);
    const cast = (Array.isArray(state.npcCast) ? state.npcCast : []).filter((m) => m && m.stage >= 1 && m.relation !== "inimigo");
    const flags = { ...(state._flags || {}), ...(state.eventDirector?.flags || {}) };

    // 1) Eco da Jornada (1 linha limpa conectando passado -> presente)
    const echoes = [];
    if (cm?.locName && cm?.moodLabel) {
      echoes.push(`Em <b>${cm.locName}</b>, o mundo ainda respira sob <i>${cm.moodLabel}</i> após tudo o que você provocou.`);
    }
    if (rumors[0]?.text) {
      echoes.push(`Pelas estradas ainda corre o eco de que <i>"${rumors[0].text}"</i>.`);
    }
    if (flags.bg_rebelde_cpjaur) {
      echoes.push("A marca de quem desafiou a nave da CPJAUR no Prólogo ainda precede cada passo seu.");
    } else if (flags.bg_salvador_colmeia) {
      echoes.push("Quem escapou com você do Planeta Colmeia nunca esqueceu a mão que você estendeu.");
    }
    if (nems.length) {
      const n = nems[0];
      echoes.push(n.alive
        ? `Mesmo após o Lobby, a sombra de <b>${n.name}</b> ainda paira sobre suas escolhas.`
        : `O peso de ter encerrado a dívida de sangue com <b>${n.name}</b> ainda molda o respeito ao seu redor.`);
    }
    ev._epEchoLine = echoes.length ? echoes[(Number(state.epilogue?.chapter || 1) - 1) % echoes.length] : "";

    // 2) Sussurro Único (Aliado sobrevivente ou Voz Interna)
    const ally = cast.sort((a, b) => (b.affinity || 0) - (a.affinity || 0))[0];
    if (ally && Math.random() < 0.55) {
      const allyLines = {
        romance: `"Depois de tudo o que atravessamos juntos, eu confio no caminho que você escolher agora."`,
        amigo: `"Você chegou longe demais para duvidar de si agora. Feche essa história do seu jeito."`,
        rival: `"Quero ver que tipo de lenda você vai deixar gravada quando a poeira baixar."`
      };
      ev._epWhisper = {
        speaker: `${ally.personality?.icon || "💬"} ${ally.name}`,
        text: allyLines[ally.relation] || `"O mundo inteiro está olhando para o seu próximo passo."`,
        color: "#67e8f9",
        bg: "rgba(8,51,68,0.28)",
        border: "rgba(34,211,238,0.32)"
      };
    } else {
      const t = state?.temperament || {};
      const top = Object.entries(t).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0];
      const vMap = {
        obsessao:  { sp: "🔥 Obsessão",  tx: "Tudo o que você sacrificou nos ciclos e no Lobby foi para ter o controle deste instante." },
        ambicao:   { sp: "👑 Ambição",   tx: "A guerra acabou, mas o verdadeiro legado se decide em como o mundo vai lembrar do seu nome." },
        justica:   { sp: "⚖️ Justiça",   tx: "Olhe para trás sem arrependimento: cada escolha agora define a paz de quem ficou." },
        compaixao: { sp: "🕊️ Compaixão", tx: "Depois de tantas batalhas, talvez a maior vitória seja finalmente proteger o que restou." }
      };
      const picked = top && vMap[top[0]] ? vMap[top[0]] : { sp: "🧭 Memória da Jornada", tx: "Cada ciclo, cada cicatriz e cada rosto no caminho trouxeram você até esta decisão." };
      ev._epWhisper = {
        speaker: picked.sp,
        text: picked.tx,
        color: "#c4b5fd",
        bg: "rgba(88,28,135,0.22)",
        border: "rgba(167,139,250,0.32)"
      };
    }
    return ev;
  }

  function buildWorldMemoryStripHtml(state) {
    const epTag = state?.worldPulse?.activeEpithet;
    const cm = window.MVLife?.LivingWorld?.getContinentMoodLabel?.(state);
    const cast = (Array.isArray(state.npcCast) ? state.npcCast : []).filter((m) => m && m.stage >= 1);
    const topBond = cast.sort((a, b) => (b.affinity || 0) - (a.affinity || 0))[0];
    const rumor = (state?.livingWorld?.rumors || [])[0];
    const pills = [];
    if (epTag?.title) pills.push(`<span style="padding:3px 9px;border-radius:999px;background:rgba(250,204,21,0.14);border:1px solid rgba(250,204,21,0.38);color:#fde68a;font-size:11px;">${epTag.icon || "✨"} ${epTag.title}</span>`);
    if (cm?.locName) pills.push(`<span style="padding:3px 9px;border-radius:999px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.32);color:#bae6fd;font-size:11px;">🌍 ${cm.locName}: ${cm.moodLabel}</span>`);
    if (topBond) pills.push(`<span style="padding:3px 9px;border-radius:999px;background:rgba(34,211,238,0.12);border:1px solid rgba(34,211,238,0.32);color:#67e8f9;font-size:11px;">🤝 ${topBond.name} (${topBond.relation})</span>`);
    if (rumor?.short) pills.push(`<span style="padding:3px 9px;border-radius:999px;background:rgba(192,132,252,0.14);border:1px solid rgba(192,132,252,0.32);color:#e9d5ff;font-size:11px;">🗣️ Rumor: ${rumor.short}</span>`);
    if (!pills.length) return "";
    return `<div style="margin:10px 0;padding:10px 12px;border-radius:10px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.18);">
      <div style="font-size:10.5px;letter-spacing:.09em;color:#94a3b8;font-weight:700;margin-bottom:6px;">O MUNDO LEMBRA DE VOCÊ</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">${pills.join("")}</div>
    </div>`;
  }

  function buildStepperHtml(chapter, maxChapters) {
    const dots = [];
    for (let i = 1; i <= maxChapters; i++) {
      const done = i < chapter;
      const cur = i === chapter;
      const bg = cur ? "#facc15" : (done ? "#4ade80" : "rgba(148,163,184,0.28)");
      dots.push(`<span style="display:inline-block;width:${cur ? 22 : 9}px;height:9px;border-radius:999px;background:${bg};transition:all .2s;"></span>`);
    }
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
      <span class="beta-badge">EPÍLOGO JOGÁVEL • CAPÍTULO ${chapter} DE ${maxChapters}</span>
      <div style="display:flex;align-items:center;gap:5px;">${dots.join("")}</div>
    </div>`;
  }

  function chooseFocus(state, focus) {
    const ep = ensureState(state);
    if (!ep.active || ep.done) return null;
    let resolvedFocus = focus;
    let specials = [];
    if (focus === "auto") {
      const themes = ["familia", "ordem", "fenda", "legado"];
      for (const th of themes) {
        const list = getEligibleSpecialEvents(state, th).filter((ev) => ev.when && Object.keys(ev.when).length > 0);
        if (list.length) { resolvedFocus = th; specials = list; break; }
      }
      if (!specials.length) {
        resolvedFocus = pick(themes);
        specials = getEligibleSpecialEvents(state, resolvedFocus);
      }
    } else {
      specials = getEligibleSpecialEvents(state, focus);
    }
    const chosen = specials.length ? specials[0] : pick(getBaseEvents(state, resolvedFocus));
    if (chosen) {
      const validChoices = (chosen.choices || []).filter((ch) => checkWhen(ch.when, state));
      const finalChoices = (validChoices.length ? validChoices : (chosen.choices || [])).slice();
      if (finalChoices.length < 3) {
        const reactiveCh = buildReactiveEpilogueChoice(state, chosen);
        if (reactiveCh) finalChoices.push(reactiveCh);
      }
      ep.currentEvent = enrichEpilogueEvent(state, { ...chosen, choices: finalChoices });
    }
    return ep.currentEvent;
  }

  function applyChoice(state, choiceIndex) {
    const ep = ensureState(state);
    const ev = ep.currentEvent;
    if (!ev || !ev.choices || !ev.choices[choiceIndex]) return null;
    const ch = ev.choices[choiceIndex];
    let log = ch.log || "Você tomou sua decisão neste capítulo.";

    if (ev.id && !ep.usedEventIds.includes(ev.id)) ep.usedEventIds.push(ev.id);

    if (ch.scoreDelta && typeof ch.scoreDelta === "object") {
      Object.entries(ch.scoreDelta).forEach(([k, v]) => {
        ep.scores[k] = (ep.scores[k] || 0) + Number(v || 0);
      });
    }

    if (Array.isArray(ch.setFlags)) {
      ch.setFlags.forEach((f) => {
        ep.flags[f] = true;
        state._flags = state._flags || {};
        state._flags[f] = true;
      });
    }

    if (ch.marryPartner) {
      let partnerName = ch.marryPartner;
      if (partnerName === "__KIDNAPPED__") partnerName = state.kidnappedAlly?.name || ep.family.partner || pick(PARTNER_FALLBACKS);
      if (partnerName === "__TOP_BOND__") partnerName = ep.family.partner || pick(PARTNER_FALLBACKS);
      ep.family.partner = partnerName;
      ep.family.married = true;
      ep.family.partnerAffinity = Math.min(10, (ep.family.partnerAffinity || 4) + 4);
    }

    if (ch.addChild) {
      const used = new Set(ep.family.children.map((c) => c.name));
      const name = CHILD_NAMES.find((n) => !used.has(n)) || ("Herdeiro " + (ep.family.children.length + 1));
      ep.family.children.push({ name, trait: ch.addChild.trait || state.originId || "desperto" });
      log = log + " (Herdeiro: " + name + ")";
    }

    if (ch.specialEnding && ch.specialEnding.title) {
      ep.specialEndingOverride = ch.specialEnding;
    }

    if (typeof ch.onSelect === "function") {
      log = ch.onSelect(state) || log;
    }

    ep.history.push({ chapter: ep.chapter, title: ev.title, choice: ch.label, log });
    ep.currentEvent = null;
    ep.chapter += 1;

    if (ep.chapter > ep.maxChapters) {
      return finalizeEpilogue(state);
    }
    return { done: false, log, epilogue: ep };
  }

  function finalizeEpilogue(state) {
    const ep = ensureState(state);
    ep.active = false;
    ep.done = true;

    const s = ep.scores;
    let title = "Sobrevivente da Dimensão X";
    let desc = "Você atravessou a Guerra e escreveu seu próprio caminho após a dissipação das Joias.";

    if (hasFlag(state, "dragon_preso_bad_ending")) {
      title = "Prisioneiro da D.R.A.G.O.N. (Bad Ending)";
      desc = "Seus atos psicóticos durante as missões obrigaram a própria D.R.A.G.O.N. a neutralizar e trancar você em uma cela de contenção absoluta no Segundo Nexus — cancelando qualquer futuro livre na Dimensão X.";
    } else if (ep.specialEndingOverride) {
      title = ep.specialEndingOverride.title;
      desc = ep.specialEndingOverride.desc;
    } else if (ep.world.jewels >= 4 || ep.world.outcome.includes("conquistador")) {
      title = "Soberano da Coroa de Karsus";
      desc = "Com a Coroa de Karsus e a sobrevivência absoluta, seu nome redefiniu as leis da Dimensão X diante do Trono de Ouro.";
    } else if (ep.family.married && ep.family.children.length > 0 && s.familia >= s.ordem && s.familia >= s.fenda) {
      title = "Patriarca / Matriarca de Uma Nova Era";
      desc = "Ao lado de " + ep.family.partner + " e de " + ep.family.children.map((c) => c.name).join(", ") + ", você provou que sobreviver vale mais do que qualquer glória sangrenta.";
    } else if (ep.family.married && s.familia >= 4) {
      title = "Refúgio Além da Guerra";
      desc = "Você e " + ep.family.partner + " construíram um lar sólido na Dimensão X, longe das ambições do Imperador.";
    } else if (s.fenda >= s.ordem && s.fenda >= s.legado && s.fenda >= 3) {
      title = "Guardião das Fendas";
      desc = "Você dedicou seus anos pós-guerra a decifrar a Coroa de Karsus, os fragmentos de Dumbledore e as fissuras da realidade.";
    } else if (s.ordem >= s.legado && s.ordem >= 3) {
      title = "Arquiteto da Nova Ordem";
      desc = "Entre a D.R.A.G.O.N., a CPJAUR e os distritos livres, sua influência moldou a política da Dimensão X.";
    } else if (s.legado >= 3) {
      title = "Lenda Viva da Dimensão X";
      desc = "Seus ensinamentos e escolhas ecoaram por gerações, inspirando novos despertos.";
    }

    ep.finalEnding = {
      title,
      desc,
      family: ep.family,
      worldSummary: ep.world.summary,
      chaptersPlayed: ep.history.length,
      questsCompleted: ep.world.quests
    };

    state.finalEndingTitle = title;
    state.phase = "ended";
    return { done: true, finalEnding: ep.finalEnding, epilogue: ep };
  }

  function registerExternalEvents(arr) {
    if (!Array.isArray(arr)) return;
    const existing = new Set(externalEvents.map((e) => e.id));
    arr.forEach((ev) => {
      if (ev && ev.id && !existing.has(ev.id)) {
        externalEvents.push(ev);
        existing.add(ev.id);
      }
    });
  }

  function openUI(state, onFinish) {
    if (typeof document === "undefined") return;
    const ep = ensureState(state);
    if (!ep.active && !ep.done) startEpilogue(state);

    let modal = document.getElementById("mv-epilogue-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "mv-epilogue-modal";
      modal.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(8,10,18,0.92);color:#eef2ff;display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;overflow:auto;";
      document.body.appendChild(modal);
    }

    const render = () => {
      if (ep.done && ep.finalEnding) {
        const kids = ep.family.children.length
          ? ep.family.children.map((c) => c.name + " (" + c.trait + ")").join(", ")
          : "Nenhum";
        const questHtml = window.MVLife?.Quests?.buildQuestEpiloguesHtml
          ? window.MVLife.Quests.buildQuestEpiloguesHtml(state)
          : "";
        modal.innerHTML =
          '<div style="max-width:680px;width:100%;max-height:90vh;overflow:auto;background:#131829;border:1px solid #3b4a7a;border-radius:14px;padding:22px;">' +
          '<div style="font-size:12px;opacity:.75;text-transform:uppercase;letter-spacing:1px;">Final Canônico da Run</div>' +
          '<h2 style="margin:6px 0 10px;color:#fcd34d;">✨ ' + ep.finalEnding.title + '</h2>' +
          '<p style="line-height:1.5;margin-bottom:14px;">' + ep.finalEnding.desc + '</p>' +
          '<div style="background:#0d111f;padding:12px;border-radius:10px;font-size:13px;margin-bottom:14px;">' +
          '<div><strong>Estado do Mundo:</strong> ' + ep.world.summary + '</div>' +
          '<div style="margin-top:6px;"><strong>Cônjuge:</strong> ' + (ep.family.married ? ep.family.partner : "Solteiro(a)") + ' | <strong>Filhos/Herdeiros:</strong> ' + kids + '</div>' +
          '</div>' +
          (questHtml ? '<div style="margin-bottom:14px;">' + questHtml + '</div>' : '') +
          '<button id="mv-ep-close" style="width:100%;padding:10px 14px;border:0;border-radius:8px;background:#4f46e5;color:#fff;font-weight:700;cursor:pointer;">Encerrar Run e Salvar Legado</button>' +
          '</div>';
        modal.querySelector("#mv-ep-close").onclick = () => {
          modal.remove();
          if (typeof onFinish === "function") onFinish(ep.finalEnding);
        };
        return;
      }

      if (ep.currentEvent) {
        const ev = ep.currentEvent;
        modal.innerHTML =
          '<div style="max-width:640px;width:100%;background:#131829;border:1px solid #3b4a7a;border-radius:14px;padding:22px;">' +
          '<div style="font-size:12px;opacity:.75;">Epílogo • Capítulo ' + ep.chapter + '/' + ep.maxChapters + '</div>' +
          '<h3 style="margin:6px 0 10px;color:#93c5fd;">' + ev.title + '</h3>' +
          '<p style="line-height:1.5;margin-bottom:16px;">' + ev.text + '</p>' +
          '<div id="mv-ep-choices" style="display:flex;flex-direction:column;gap:8px;"></div>' +
          '</div>';
        const box = modal.querySelector("#mv-ep-choices");
        ev.choices.forEach((ch, idx) => {
          const btn = document.createElement("button");
          btn.textContent = ch.label;
          btn.style.cssText = "text-align:left;padding:10px 12px;border:1px solid #334155;border-radius:8px;background:#1e293b;color:#f8fafc;cursor:pointer;";
          btn.onclick = () => {
            applyChoice(state, idx);
            render();
          };
          box.appendChild(btn);
        });
        return;
      }

      const lastLog = ep.history.length ? ep.history[ep.history.length - 1].log : ep.world.summary;
      const badge = (f) => {
        const n = getEligibleSpecialEvents(state, f).length;
        return n > 0 ? ' <span style="font-size:11px;color:#fcd34d;">(✨ ' + n + ')</span>' : '';
      };
      modal.innerHTML =
        '<div style="max-width:640px;width:100%;background:#131829;border:1px solid #3b4a7a;border-radius:14px;padding:22px;">' +
        '<div style="font-size:12px;opacity:.75;">Epílogo na Dimensão X • Capítulo ' + ep.chapter + '/' + ep.maxChapters + '</div>' +
        '<h2 style="margin:6px 0 10px;color:#fcd34d;">🌅 Vida Após a Guerra</h2>' +
        '<p style="line-height:1.5;background:#0d111f;padding:12px;border-radius:10px;font-size:14px;">' + lastLog + '</p>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;">' +
        '<button data-focus="familia" style="padding:12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">❤️ Vínculos & Família' + badge("familia") + '</button>' +
        '<button data-focus="ordem" style="padding:12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">⚖️ Ordem & Poder' + badge("ordem") + '</button>' +
        '<button data-focus="fenda" style="padding:12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">🌀 Coroa & Fenda' + badge("fenda") + '</button>' +
        '<button data-focus="legado" style="padding:12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">🏛️ Legado & Descanso' + badge("legado") + '</button>' +
        '</div>' +
        '<button id="mv-ep-finish-now" style="margin-top:12px;width:100%;padding:8px;border:0;border-radius:8px;background:transparent;color:#94a3b8;cursor:pointer;font-size:12px;">Concluir Epílogo agora</button>' +
        '</div>';

      modal.querySelectorAll("button[data-focus]").forEach((btn) => {
        btn.onclick = () => {
          chooseFocus(state, btn.getAttribute("data-focus"));
          render();
        };
      });
      modal.querySelector("#mv-ep-finish-now").onclick = () => {
        finalizeEpilogue(state);
        render();
      };
    };

    render();
  }

  function syncEpilogueButton() {
    if (typeof document === "undefined") return;
    const bar = document.getElementById("mv-epilogue-banner");
    if (bar) bar.remove();
  }


  function showToast(msg, ok = true) {
    if (typeof document === "undefined" || !msg) return;
    let wrap = document.getElementById("mv-live-toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "mv-live-toast-wrap";
      wrap.style.cssText = "position:fixed;top:18px;right:18px;z-index:10050;display:flex;flex-direction:column;gap:8px;max-width:360px;pointer-events:none;font-family:system-ui,sans-serif;";
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.style.cssText = "background:" + (ok ? "#111827" : "#2a1215") + ";color:#f8fafc;border:1px solid " + (ok ? "#f59e0b" : "#ef4444") + ";border-radius:10px;padding:10px 14px;font-size:13px;line-height:1.4;box-shadow:0 8px 24px rgba(0,0,0,.55);";
    el.innerHTML = (ok ? "✨ " : "⚠️ ") + String(msg);
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; setTimeout(() => el.remove(), 320); }, 3600);
  }

  function buildInlineEpilogueHtml(state) {
    if (!canEnterEpilogue(state)) return "";
    const ep = ensureState(state);
    if (!ep.active) startEpilogue(state);

    if (ep.done && ep.finalEnding) {
      const kids = ep.family.children.length
        ? ep.family.children.map((c) => c.name + " (" + c.trait + ")").join(", ")
        : "Nenhum";
      const histHtml = (ep.history || []).length
        ? `<div style="margin-top:12px;padding:12px 14px;border-radius:10px;background:rgba(4,8,20,0.85);border:1px solid rgba(148,163,184,0.18);">
            <div style="font-size:11px;letter-spacing:.08em;color:#fde68a;font-weight:700;margin-bottom:8px;">📖 CRÔNICA DOS SEUS ÚLTIMOS CAPÍTULOS</div>
            ${ep.history.map((h) => `<div style="padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.12);font-family:Georgia,serif;font-size:13.5px;line-height:1.6;color:#e2e8f0;"><b style="color:#93c5fd;">Cap. ${h.chapter} • ${h.title}:</b> ${h.log}</div>`).join("")}
          </div>`
        : "";
      return `
        <div class="side-card" style="border-color:#f59e0b;background:linear-gradient(180deg,rgba(245,158,11,.12),#060c1b);">
          <span class="beta-badge">EPÍLOGO COMPLETO • LEGADO</span>
          <h3 style="font-family:Orbitron,sans-serif;color:#fde68a;margin:10px 0 6px;">✨ ${ep.finalEnding.title}</h3>
          <p style="color:#e2e8f0;line-height:1.7;font-family:Georgia,serif;font-size:14.5px;">${ep.finalEnding.desc}</p>
          ${buildWorldMemoryStripHtml(state)}
          ${histHtml}
          <div style="margin-top:10px;padding:10px 12px;border:1px solid rgba(56,189,248,.25);border-radius:9px;background:#040814;font-size:12.5px;">
            <b>Família &amp; Vínculos:</b> Cônjuge: ${ep.family.married ? ep.family.partner : "Solteiro(a)"} • Filhos/Herdeiros: ${kids}
          </div>
        </div>`;
    }

    if (ep.currentEvent) {
      const ev = ep.currentEvent._epEchoLine !== undefined ? ep.currentEvent : enrichEpilogueEvent(state, ep.currentEvent);
      const w = ev._epWhisper;
      return `
        <div class="side-card" style="border-color:#f59e0b;background:linear-gradient(155deg,rgba(15,23,42,.98),rgba(5,9,20,.98));box-shadow:0 0 24px rgba(250,204,21,0.12);">
          ${buildStepperHtml(ep.chapter, ep.maxChapters)}
          <h3 style="font-family:Orbitron,sans-serif;color:#fde68a;margin:6px 0 10px;font-size:18px;">${ev.title}</h3>
          ${ev._epEchoLine ? `<div style="margin-bottom:10px;padding:8px 11px;border-left:3px solid #38bdf8;border-radius:6px;background:rgba(15,23,42,0.8);font-size:12.5px;color:#bae6fd;line-height:1.5;">${ev._epEchoLine}</div>` : ""}
          <div style="padding:14px 16px;border:1px solid rgba(148,163,184,.18);border-radius:10px;background:#060a14;color:#f1f5f9;line-height:1.75;font-family:Georgia,serif;font-size:14.5px;">${ev.text}</div>
          ${w ? `<div style="margin-top:10px;padding:8px 11px;border-radius:8px;background:${w.bg};border:1px solid ${w.border};font-size:12.5px;color:#e2e8f0;"><b style="color:${w.color};">${w.speaker}:</b> <i>${w.text}</i></div>` : ""}
          <div style="display:flex;flex-direction:column;gap:9px;margin-top:14px;">
            ${(ev.choices || []).map((ch, idx) => {
              const isReact = Boolean(ch._isReactiveEpChoice);
              const borderCol = isReact ? "rgba(250,204,21,0.65)" : "#334155";
              const bgCol = isReact ? "linear-gradient(90deg,rgba(234,179,8,0.14),rgba(17,24,39,0.96))" : "#111827";
              return `<button type="button" class="btn" data-mv-ep-choice="${idx}" style="text-align:left;border:1px solid ${borderCol};background:${bgCol};color:#f8fafc;padding:12px 14px;border-radius:10px;line-height:1.45;">
                <span style="display:inline-block;width:20px;color:${isReact ? "#fde047" : "#94a3b8"};font-weight:700;">${idx + 1}.</span> ${ch.label}
              </button>`;
            }).join("")}
          </div>
        </div>`;
    }

    const badge = (focus) => {
      const eligible = getEligibleSpecialEvents(state, focus).filter((ev) => ev.when && Object.keys(ev.when).length > 0);
      return eligible.length ? ` <span style="color:#fcd34d;font-size:11px;">(✨ ${eligible.length})</span>` : "";
    };
    const lastLog = ep.history.length ? ep.history[ep.history.length - 1].log : ep.world.summary;
    return `
      <div class="side-card" style="border-color:#f59e0b;background:linear-gradient(155deg,rgba(15,23,42,.98),rgba(5,9,20,.98));">
        ${buildStepperHtml(ep.chapter, ep.maxChapters)}
        <h3 style="font-family:Orbitron,sans-serif;color:#fde68a;margin:6px 0 8px;">🌅 Vida Após a Guerra</h3>
        <div style="padding:13px 15px;border:1px solid rgba(148,163,184,.18);border-radius:10px;background:#060a14;color:#e2e8f0;line-height:1.7;font-family:Georgia,serif;font-size:14px;">${lastLog}</div>
        ${buildWorldMemoryStripHtml(state)}
        <button type="button" class="btn btn-green" data-mv-ep-focus="auto" style="width:100%;margin-top:8px;padding:11px;font-weight:700;font-size:13.5px;">✨ Continuar Epílogo (Capítulo ${ep.chapter} de ${ep.maxChapters})</button>
        <div style="font-size:11px;color:#94a3b8;margin-top:10px;margin-bottom:5px;">Ou direcione o foco deste capítulo:</div>
        <div class="action-grid" style="margin-top:2px;">
          <button type="button" class="btn" data-mv-ep-focus="familia">❤️ Vínculos &amp; Família${badge("familia")}</button>
          <button type="button" class="btn" data-mv-ep-focus="ordem">⚖️ Ordem &amp; Poder${badge("ordem")}</button>
          <button type="button" class="btn" data-mv-ep-focus="fenda">🌀 Mistérios da Fenda${badge("fenda")}</button>
          <button type="button" class="btn" data-mv-ep-focus="legado">🏛️ Legado &amp; Descanso${badge("legado")}</button>
        </div>
        <button type="button" id="mv-ep-finish-now" class="btn" style="width:100%;margin-top:10px;color:#94a3b8;">Concluir Epílogo Agora</button>
      </div>`;
  }

  window.MVLife.Epilogue = {
    canEnterEpilogue,
    getJewelsCount,
    hasWonLobby,
    buildWorldSnapshot,
    ensureState,
    checkWhen,
    startEpilogue,
    chooseFocus,
    applyChoice,
    finalizeEpilogue,
    buildInlineEpilogueHtml,
    registerExternalEvents,
    getEligibleSpecialEvents,
    openUI,
    syncEpilogueButton,
    showToast
  };
})();
