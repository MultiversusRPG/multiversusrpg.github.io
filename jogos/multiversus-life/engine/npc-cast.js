window.MVLife = window.MVLife || {};

window.MVLife.NpcCast = (() => {
  const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

  const PERSONALITIES = [
    {
      id: "estoico", name: "Estóico", icon: "🪨", likes: "justica",
      introLine: "observa você em silêncio por alguns segundos antes de falar com voz firme.",
      romanceLine: "admite, com rara vulnerabilidade, que sua presença é a única calma em meio ao caos da Dimensão X.",
      rivalLine: "cruza os braços e diz que só respeita quem prova sua força sem reclamar."
    },
    {
      id: "ambicioso", name: "Ambicioso", icon: "👑", likes: "ambicao",
      introLine: "avalia você de cima a baixo com um sorriso calculista, medindo seu potencial.",
      romanceLine: "sussurra que conquistar a Dimensão X só teria graça se vocês dividissem o topo.",
      rivalLine: "avisa que não há espaço para dois nomes grandes na mesma região."
    },
    {
      id: "leal", name: "Leal", icon: "🔰", likes: "compaixao",
      introLine: "estende a mão sem hesitar e pergunta se você está precisando de cobertura.",
      romanceLine: "segura sua mão com firmeza e promete que, aconteça o que acontecer no Lobby, você não enfrentará isso só.",
      rivalLine: "diz que esperava mais honra de você, mas ainda aceita resolver tudo de frente."
    },
    {
      id: "ironico", name: "Irônico", icon: "😏", likes: "ambicao",
      introLine: "solta uma risada curta e comenta que você tem cara de quem sobreviveu à Colmeia na pura teimosia.",
      romanceLine: "abandona o sarcasmo por um instante e confessa que, contra todas as probabilidades, se apegou a você.",
      rivalLine: "provoca dizendo que adoraria ver quanto tempo você dura num duelo sério."
    },
    {
      id: "visionario", name: "Visionário", icon: "🌌", likes: "obsessao",
      introLine: "encara você como se enxergasse fios invisíveis ligando seu passado ao futuro da Dimensão X.",
      romanceLine: "diz que entre todos os futuros possíveis, o único que vale a pena é aquele ao seu lado.",
      rivalLine: "afirma que seus caminhos foram feitos para colidir antes do fim."
    },
    {
      id: "orgulhoso", name: "Orgulhoso", icon: "🦁", likes: "obsessao",
      introLine: "ergue o queixo e pergunta se você é digno da fama que começa a cercar seu nome.",
      romanceLine: "engole o próprio orgulho e admite que ninguém jamais conseguiu acompanhar seu ritmo como você.",
      rivalLine: "declara que só reconhecerá você depois que cruzarem golpes de verdade."
    },
    {
      id: "caotico", name: "Caótico", icon: "🃏", likes: "ambicao",
      introLine: "aparece de surpresa rindo do perigo e sugere quebrar algumas regras juntos.",
      romanceLine: "sorri de canto e diz que você é a única pessoa capaz de acompanhar sua loucura.",
      rivalLine: "ri alto e promete transformar sua vida num jogo muito mais perigoso."
    },
    {
      id: "protetor", name: "Protetor", icon: "🛡️", likes: "compaixao",
      introLine: "mantém os olhos atentos aos arredores, garantindo que nenhuma patrulha da CPJAUR se aproxime.",
      romanceLine: "confessa que proteger você deixou de ser dever e virou a coisa mais importante da sua vida.",
      rivalLine: "alerta que, se você cruzar a linha contra inocentes, ele mesmo vai parar você."
    }
  ];

  const FALLBACK_NAMES = [
    "Kaelen Vance", "Lyra Solis", "Ren Takahashi", "Soraia Voss",
    "Dante Kurosawa", "Mira Ashford", "Vex Calder", "Yuna Hayashi"
  ];

  function isRealCharacterName(name) {
    const s = norm(name);
    if (!s || s.length < 2) return false;
    return !/(colmeia|nave|prologo|setor|portal|fenda|horizonte|ecos|triagem|contencao|fissuras|cidade do progresso|continente negro)/.test(s);
  }

  function ensureCast(state, liveSync, namesData, loc) {
    if (!state) return [];
    if (Array.isArray(state.npcCast) && state.npcCast.length >= 3) return state.npcCast;

    state.npcCast = Array.isArray(state.npcCast) ? state.npcCast : [];
    const allNpcs = Array.isArray(liveSync?.atlas?.npcs) ? liveSync.atlas.npcs : [];
    const used = new Set([norm(state.name), ...state.npcCast.map((x) => norm(x.name))]);
    const locNorm = norm(loc?.name || state.locationName || "");

    // Priorizar NPCs com foto e da região (depois qualquer NPC com foto, depois qualquer NPC real)
    const withImgLocal = allNpcs.filter((n) => n && (n.img || n.iconImg) && isRealCharacterName(n.name) && !used.has(norm(n.name)) && locNorm && norm(n.locationName || "").includes(locNorm));
    const withImgAny = allNpcs.filter((n) => n && (n.img || n.iconImg) && isRealCharacterName(n.name) && !used.has(norm(n.name)));
    const anyReal = allNpcs.filter((n) => n && isRealCharacterName(n.name) && !used.has(norm(n.name)));

    const usedPers = new Set(state.npcCast.map((x) => x.personality?.id));
    while (state.npcCast.length < 3) {
      let pickedNpc = null;
      const pools = [withImgLocal, withImgAny, anyReal];
      for (const pl of pools) {
        const avail = pl.filter((n) => !used.has(norm(n.name)));
        if (avail.length) { pickedNpc = pick(avail); break; }
      }
      const fallbackName = FALLBACK_NAMES.find((n) => !used.has(norm(n))) || ("Viajante " + (state.npcCast.length + 1));
      const npcName = pickedNpc?.name || fallbackName;
      used.add(norm(npcName));

      const availPers = PERSONALITIES.filter((p) => !usedPers.has(p.id));
      const pers = pick(availPers.length ? availPers : PERSONALITIES);
      usedPers.add(pers.id);

      state.npcCast.push({
        id: "cast_" + (state.npcCast.length + 1) + "_" + norm(npcName).replace(/[^a-z0-9]+/g, "_"),
        name: npcName,
        img: pickedNpc?.img || pickedNpc?.iconImg || "",
        originHint: pickedNpc?.locationName || loc?.name || "Dimensão X",
        personality: { id: pers.id, name: pers.name, icon: pers.icon, likes: pers.likes },
        stage: 0,           // 0 = não conheceu, 1 = conheceu, 2 = aprofundou, 3 = clímax fechado
        affinity: 0,        // -5 a +10
        relation: "desconhecido", // conhecido | amigo | romance | rival | inimigo
        canJoinLobby: false,
        joinedLobby: false,
        lastCycle: 0
      });
    }
    return state.npcCast;
  }

  function syncWorldBond(state, member) {
    if (!state || !member) return;
    state.worldBonds = Array.isArray(state.worldBonds) ? state.worldBonds : [];
    let b = state.worldBonds.find((x) => norm(x.name) === norm(member.name));
    if (!b) {
      b = {
        name: member.name,
        img: member.img || "",
        affinity: member.affinity,
        status: member.relation,
        personality: member.personality?.name || "",
        isNpcCast: true
      };
      state.worldBonds.push(b);
    } else {
      b.img = member.img || b.img || "";
      b.affinity = member.affinity;
      b.status = member.relation;
      b.personality = member.personality?.name || b.personality || "";
      b.isNpcCast = true;
    }
  }

  function getPersObj(member) {
    return PERSONALITIES.find((p) => p.id === member?.personality?.id) || PERSONALITIES[0];
  }

  function pickCastEvent(state, liveSync, namesData, loc) {
    const cast = ensureCast(state, liveSync, namesData, loc);
    if (!cast.length) return null;

    // Escolhe um membro do elenco que ainda tenha estágios para evoluir e não apareceu no ciclo anterior
    const eligible = cast.filter((m) => m.stage < 3 && (state.cycle - (m.lastCycle || 0)) >= 2);
    if (!eligible.length) return null;

    // Prioriza quem já começou (stage 1 ou 2) para criar continuidade, ou apresenta um novo
    const member = pick(eligible);
    const pers = getPersObj(member);
    const locName = loc?.name || state.locationName || "Dimensão X";
    const flags = { ...(state._flags || {}), ...(state.eventDirector?.flags || {}) };
    const badge = `${pers.icon} ${pers.name}`;

    // ESTÁGIO 1 — PRIMEIRO ENCONTRO
    if (member.stage === 0) {
      const bgEcho = flags.bg_rebelde_cpjaur
        ? "Ele(a) comenta em voz baixa que ouviu boatos de alguém que peitou a CPJAUR ainda na nave."
        : flags.bg_salvador_colmeia
          ? "Ele(a) reconhece seu jeito atento — alguém que não abandona aliados para trás."
          : `O encontro acontece em um ponto movimentado de <b>${locName}</b>.`;

      return {
        id: `npc_cast_s1_${member.id}`,
        npcName: `${member.name} (${badge})`,
        npcImg: member.img || "",
        isNpcCastEvent: true,
        renderedText: `<b>[Vínculo • Encontro] ${member.name}</b> <small style="color:#94a3b8;">(${badge})</small><br/><br/>${member.name} ${pers.introLine} ${bgEcho} Como você responde à aproximação?`,
        choices: [
          {
            label: `🤝 Abrir diálogo sincero e buscar amizade (+Afinidade • +Amizade)`,
            effects: { amizade: 6, vontade: 3 }, temp: { compaixao: 1 },
            npcCastAction: { memberId: member.id, nextStage: 1, affDelta: 2, relation: "amigo" },
            log: `Você e ${member.name} criaram uma primeira impressão forte de amizade.`
          },
          {
            label: `💘 Flertar e demonstrar interesse genuíno (+Afinidade • Caminho de Romance)`,
            effects: { amizade: 5, vontade: 4 }, temp: { compaixao: 1, ambicao: 1 },
            npcCastAction: { memberId: member.id, nextStage: 1, affDelta: 3, relation: "romance" },
            log: `Houve uma faísca imediata entre você e ${member.name}.`
          },
          {
            label: `⚔️ Encarar de igual para igual e propor rivalidade saudável (+Atletismo • Rivalidade)`,
            effects: { atletismo: 5, experiencia: 4 }, temp: { obsessao: 1 },
            npcCastAction: { memberId: member.id, nextStage: 1, affDelta: 1, relation: "rival" },
            log: `${member.name} aceitou o desafio — uma rivalidade nasceu ali.`
          },
          {
            label: `💢 Cortar o assunto com frieza e manter distância (-Afinidade • Hostilidade)`,
            effects: { vontade: 5 }, temp: { ambicao: 1 },
            npcCastAction: { memberId: member.id, nextStage: 1, affDelta: -2, relation: "inimigo" },
            log: `O clima pesou na hora. ${member.name} gravou seu rosto com desconfiança.`
          }
        ]
      };
    }

    // ESTÁGIO 2 — DESENVOLVIMENTO & CRISE
    if (member.stage === 1) {
      const relText = member.relation === "romance"
        ? `Desde o último encontro, a tensão entre vocês só cresceu. ${member.name} ${pers.romanceLine}`
        : member.relation === "rival" || member.relation === "inimigo"
          ? `${member.name} cruza seu caminho novamente e ${pers.rivalLine}`
          : `${member.name} procura você em <b>${locName}</b> trazendo informações úteis e pedindo um momento a sós.`;

      return {
        id: `npc_cast_s2_${member.id}`,
        npcName: `${member.name} (${badge})`,
        npcImg: member.img || "",
        isNpcCastEvent: true,
        renderedText: `<b>[Vínculo • Aprofundamento] ${member.name}</b> <small style="color:#94a3b8;">(${badge} • ${member.relation.toUpperCase()})</small><br/><br/>${relText}`,
        choices: [
          {
            label: `💖 Corresponder e aprofundar o romance com ${member.name} (++Afinidade)`,
            effects: { amizade: 7, saude: 6 }, temp: { compaixao: 2 },
            npcCastAction: { memberId: member.id, nextStage: 2, affDelta: 3, relation: "romance", allowLobby: false },
            log: `Você e ${member.name} se aproximaram de vez — um laço difícil de quebrar.`
          },
          {
            label: `🛡️ Selar pacto de lealdade e treinar juntos (+Experiência/+Atletismo • Pode ir ao Lobby!)`,
            effects: { experiencia: 6, atletismo: 5, amizade: 5 }, temp: { justica: 1, compaixao: 1 },
            npcCastAction: { memberId: member.id, nextStage: 2, affDelta: 3, relation: "amigo", allowLobby: false },
            log: `${member.name} jurou cobrir suas costas — até na Guerra do Lobby se precisar.`
          },
          {
            label: `🔥 Aceitar o duelo de rivalidade para testar seus limites (+Atletismo/+Vontade)`,
            effects: { atletismo: 8, vontade: 6, saude: -4 }, temp: { obsessao: 2 },
            npcCastAction: { memberId: member.id, nextStage: 2, affDelta: 1, relation: "rival" },
            log: `O confronto com ${member.name} elevou o nível dos dois!`
          },
          {
            label: `🗡️ Romper de vez e transformar ${member.name} em inimigo declarado (+Vontade)`,
            effects: { vontade: 7, arcanismo: 4 }, temp: { ambicao: 2 },
            npcCastAction: { memberId: member.id, nextStage: 2, affDelta: -3, relation: "inimigo" },
            log: `Não há mais volta: ${member.name} agora é seu inimigo declarado.`
          }
        ]
      };
    }

    // ESTÁGIO 3 — CLÍMAX DO VÍNCULO
    return {
      id: `npc_cast_s3_${member.id}`,
      npcName: `${member.name} (${badge})`,
      npcImg: member.img || "",
      isNpcCastEvent: true,
      renderedText: `<b>[Vínculo • Clímax] ${member.name}</b> <small style="color:#94a3b8;">(${badge})</small><br/><br/>Com a sombra da Guerra do Lobby se aproximando, <b>${member.name}</b> pede uma definição clara sobre o que vocês são um para o outro antes que o destino os separe.`,
      choices: [
        {
          label: `💍 Prometer um futuro juntos após a Guerra (Parceiro Romântico • Garante Aliado no Lobby)`,
          effects: { amizade: 10, vontade: 8, saude: 8 }, temp: { compaixao: 2 },
          setFlags: ["npc_cast_has_romance"],
          npcCastAction: { memberId: member.id, nextStage: 3, affDelta: 4, relation: "romance", allowLobby: false },
          log: `Você e ${member.name} selaram uma promessa de futuro — vocês lutarão para sobreviver juntos.`
        },
        {
          label: `🤝 Firmar irmandade de armas para a Guerra do Lobby (Melhor Amigo • Alta chance no Lobby)`,
          effects: { amizade: 8, experiencia: 7, atletismo: 5 }, temp: { justica: 2 },
          setFlags: ["npc_cast_has_bestfriend"],
          npcCastAction: { memberId: member.id, nextStage: 3, affDelta: 3, relation: "amigo", allowLobby: false },
          log: `${member.name} tornou-se seu irmão de armas na Dimensão X.`
        },
        {
          label: `⚡ Prometer o acerto de contas final no topo da Dimensão X (Arqui-Rival)`,
          effects: { atletismo: 8, arcanismo: 6, vontade: 6 }, temp: { obsessao: 2 },
          npcCastAction: { memberId: member.id, nextStage: 3, affDelta: 1, relation: "rival" },
          log: `Você e ${member.name} consolidaram uma rivalidade lendária.`
        }
      ]
    };
  }

  function applyChoice(state, choice) {
    if (!state || !choice?.npcCastAction) return;
    const act = choice.npcCastAction;
    const cast = Array.isArray(state.npcCast) ? state.npcCast : [];
    const member = cast.find((m) => m.id === act.memberId);
    if (!member) return;

    member.stage = Math.max(member.stage || 0, Number(act.nextStage || 1));
    member.affinity = Math.max(-5, Math.min(10, Number(member.affinity || 0) + Number(act.affDelta || 0)));
    if (act.relation) member.relation = act.relation;
    if (act.allowLobby || member.affinity >= 4) member.canJoinLobby = true;
    member.lastCycle = Number(state.cycle || 0);

    syncWorldBond(state, member);
  }

  // Ao iniciar a Guerra do Lobby, traz 1 NPC aliado elegível do elenco para o Lobby!
  function maybeBringToLobby(state, forceFromChoice = false) {
    if (!state || !Array.isArray(state.npcCast) || !Array.isArray(state.rivals) || !state.rivals.length) return;
    if (state._castAllyDeclined && !forceFromChoice) return;
    if (!forceFromChoice && window.MVLife?.PendingAffairs) return;
    if (state._npcCastLobbyInjected && !forceFromChoice) return;
    state._npcCastLobbyInjected = true;

    const candidates = state.npcCast
      .filter((m) => m && !m.joinedLobby && (m.canJoinLobby || m.affinity >= 4) && (m.relation === "romance" || m.relation === "amigo"))
      .sort((a, b) => (b.relation === "romance" ? 1 : 0) - (a.relation === "romance" ? 1 : 0) || (b.affinity || 0) - (a.affinity || 0));

    const chosen = candidates[0];
    if (!chosen) return;
    const chance = chosen.relation === "romance" ? 1.0 : 0.65;
    if (Math.random() > chance) return;

    // Se o NPC já existir nos rivais (ex: mesma pessoa), atualiza o existente em vez de duplicar!
    const existingSlot = state.rivals.find((r) => r && norm(r.name) === norm(chosen.name));
    const slot = existingSlot || state.rivals[state.rivals.length - 1];
    if (!slot) return;
    slot.name = chosen.name;
    if (chosen.img) slot.img = chosen.img;
    slot.affinity = Math.max(4, Math.min(5, chosen.affinity || 4));
    slot.infoKnown = 100;
    slot.personality = chosen.personality?.name || slot.personality;
    slot.fromNpcCast = true;
    slot.allied = true;
    if (slot.fighter) { slot.fighter.hpMax = Math.round((slot.fighter.hpMax || 150) * 1.15); slot.fighter.hp = slot.fighter.hpMax; }
    slot.castRelation = chosen.relation;
    chosen.joinedLobby = true;

    state.chronicle = state.chronicle || [];
    state.chronicle.push({
      cycle: state.cycle || 0,
      text: `🤝 [Vínculo no Lobby] ${chosen.name} (${chosen.personality?.icon || "✨"} ${chosen.personality?.name || "Aliado"}) também foi convocado para a Guerra do Lobby — e começa ao seu lado!`,
      chips: ["Aliado do Elenco", chosen.relation === "romance" ? "Romance" : "Irmão de Armas"]
    });
  }

  function buildCastEpilogueHtml(state) {
    const cast = Array.isArray(state?.npcCast) ? state.npcCast.filter((m) => m.stage > 0) : [];
    if (!cast.length) return "";
    const isDead = Boolean(state?.epilogueV3?.posthumous || state?.dead || state?.deathCause || (state?.stats?.saude <= 0));
    const rows = cast.map((m) => {
      let fate = "seguiu o próprio caminho na Dimensão X.";
      const pid = m.personality?.id || "leal";
      const persFlavor = {
        estoico: { romance: "construiu ao seu lado uma paz silenciosa e inabalável.", amigo: "tornou-se o pilar mais firme da sua retaguarda.", rival: "manteve uma disciplina implacável esperando a revanche.", inimigo: "guardou um rancor frio e paciente contra seu nome." },
        ambicioso: { romance: "dividiu o trono e a influência com você na Dimensão X.", amigo: "expandiu seus negócios e influência usando sua aliança.", rival: "jurou tomar o topo que você conquistou.", inimigo: "conspirou nos bastidores para derrubar seu legado." },
        leal: { romance: "nunca soltou sua mão, mesmo quando o mundo desabou.", amigo: "defendeu seu nome em cada continente por onde passou.", rival: "respeitou sua força como um verdadeiro guerreiro.", inimigo: "rompeu todos os juramentos antigos por causa da rixa." },
        ironico: { romance: "continuou fazendo piada do perigo, mas sempre ao seu lado.", amigo: "virou seu parceiro favorito para quebrar as regras do sistema.", rival: "transformou a rivalidade de vocês na história mais comentada dos bares.", inimigo: "espalhou boatos ácidos sobre você pela Dimensão X." },
        visionario: { romance: "disse que você era o único futuro que realmente valia a pena.", amigo: "ajudou a mapear as fendas e segredos da nova era.", rival: "estudou cada movimento seu para prever o próximo encontro.", inimigo: "passou a ver você como a maior anomalia a ser corrigida." },
        orgulhoso: { romance: "admitiu ao mundo que só você esteve à sua altura.", amigo: "carregou seu brasão com orgulho nas batalhas seguintes.", rival: "recusou-se a aceitar a derrota e treinou até o limite.", inimigo: "jurou lavar a própria honra num acerto de contas definitivo." },
        caotico: { romance: "viveu ao seu lado uma vida imprevisível e lendária.", amigo: "causou o dobro de confusão contra a CPJAUR em seu nome.", rival: "apareceu nos momentos mais improváveis só para testar você.", inimigo: "virou um agente do caos dedicado a sabotar seus planos." },
        protetor: { romance: "transformou o refúgio de vocês no lugar mais seguro da Dimensão X.", amigo: "protegeu os territórios que você deixou para trás.", rival: "vigiou seus passos para garantir que você não cruzasse a linha.", inimigo: "jurou proteger os inocentes contra a sua sombra." }
      };
      const pf = persFlavor[pid] || persFlavor.leal;
      if (isDead) {
        if (m.relation === "romance") fate = "guardou sua memória como o grande amor que a guerra levou.";
        else if (m.relation === "amigo") fate = "honrou sua amizade contando seus feitos pelos continentes.";
        else if (m.relation === "rival") fate = "lamentou nunca ter tido o duelo final contra você.";
        else fate = "continuou citando seu nome mesmo após a sua queda.";
      } else {
        fate = pf[m.relation] || "seguiu o próprio caminho na Dimensão X.";
      }
      return `<div style="font-size:12px;color:#e2e8f0;padding:5px 0;border-bottom:1px solid rgba(148,163,184,0.12);">
        ${m.personality?.icon || "👤"} <b>${m.name}</b> <span style="color:#94a3b8;">(${m.personality?.name || "NPC"} • ${m.relation})</span> — <span style="color:#cbd5e1;">${fate}</span>
      </div>`;
    }).join("");
    return `<div class="ca-box" style="margin:12px 0;">
      <div class="ca-title">👥 DESTINO DO ELENCO &amp; VÍNCULOS DA RUN</div>
      ${rows}
    </div>`;
  }

  return { ensureCast, pickCastEvent, applyChoice, maybeBringToLobby, buildCastEpilogueHtml, isRealCharacterName, PERSONALITIES };
})();


/* MVLIFE_NPCCAST_FRICTION_V3 */
(() => {
  const NC = window.MVLife && window.MVLife.NpcCast;
  if (!NC) return;

  const origApply = NC.applyCastAction || NC.handleCastAction || NC.resolveCastAction;
  const fnName = NC.applyCastAction ? "applyCastAction" : (NC.handleCastAction ? "handleCastAction" : (NC.resolveCastAction ? "resolveCastAction" : null));
  if (fnName && typeof origApply === "function") {
    NC[fnName] = function(state, action) {
      const res = origApply.apply(this, arguments);
      if (state && action && action.memberId && Array.isArray(state.npcCast)) {
        const m = state.npcCast.find((x) => x.id === action.memberId);
        if (m) {
          const temp = state.temperament || {};
          const likes = m.personality?.likes || "";
          // Atrito real: se o jogador tem temperamento oposto ao que o NPC valoriza, reduz afinidade
          const clash = (likes === "compaixao" && (temp.ambicao || 0) >= (temp.compaixao || 0) + 3)
            || (likes === "ambicao" && (temp.compaixao || 0) >= (temp.ambicao || 0) + 4);
          if (clash && (action.affDelta || 0) > 0) {
            m.affinity = Math.max(-5, (m.affinity || 0) - 2);
            if (m.affinity <= 0) m.relation = "rival";
          }
          m.canJoinLobby = Boolean(m.affinity >= 6 && (m.stage || 0) >= 2 && (m.relation === "amigo" || m.relation === "romance") && !clash);
        }
      }
      return res;
    };
  }
})();
