window.MVLife = window.MVLife || {};

window.MVLife.AI = (() => {
  const PAST_LIVES_KEY = "mv_life_past_lives_v1";
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const ARCHETYPES = [
    {
      id: "predador", name: "Predador", alignment: "Caótico / Agressivo",
      desc: "Caça ativamente à noite, prioriza ataques pesados e usa Selo Vencer para finalizar.",
      weights: { ataque: 0.56, contra: 0.28, defesa: 0.16 },
      activeChance: 0.42, freeChance: 0.35, fleeHpPct: 0,
      preferFree: "buff_self", talkMod: -3,
      taunts: ["Não adianta correr. Seus Selos já são meus.", "Mostre tudo o que você tem antes de cair!"]
    },
    {
      id: "estrategista", name: "Estrategista", alignment: "Leal / Calculista",
      desc: "Lê padrões, usa Contra-Ataque e Quebra de Guarda (▼) antes de punir e recua se a matemática desfavorecer.",
      weights: { ataque: 0.28, contra: 0.40, defesa: 0.32 },
      activeChance: 0.32, freeChance: 0.45, fleeHpPct: 22,
      preferFree: "debuff_player", talkMod: 0,
      taunts: ["Já calculei sua próxima jogada.", "Você está desperdiçando Energia Nexus à toa."]
    },
    {
      id: "oportunista", name: "Oportunista", alignment: "Caótico / Pragmático",
      desc: "Explora brechas, ataca alvos enfraquecidos e aceita tréguas temporárias se estiver em desvantagem.",
      weights: { ataque: 0.40, contra: 0.36, defesa: 0.24 },
      activeChance: 0.38, freeChance: 0.38, fleeHpPct: 28,
      preferFree: "debuff_player", talkMod: 1,
      taunts: ["Por que sangrar hoje se podemos lucrar primeiro?", "Bela guarda... pena que abriu o flanco."]
    },
    {
      id: "honrado", name: "Honrado", alignment: "Leal / Nobre",
      desc: "Valoriza duelos limpos, usa Defesa e cura tática com Selos, e respeita alianças até o Feast.",
      weights: { ataque: 0.38, contra: 0.26, defesa: 0.36 },
      activeChance: 0.30, freeChance: 0.30, fleeHpPct: 0,
      preferFree: "buff_self", talkMod: 3,
      taunts: ["Lute com honra, e eu respeitarei seu desejo.", "Se quiser trégua, baixe a guarda agora."]
    },
    {
      id: "sobrevivente", name: "Sobrevivente", alignment: "Neutro / Cauteloso",
      desc: "Evita confrontos desnecessários, prioriza Defesa e fugas táticas para chegar inteiro ao Feast.",
      weights: { ataque: 0.22, contra: 0.30, defesa: 0.48 },
      activeChance: 0.26, freeChance: 0.35, fleeHpPct: 35,
      preferFree: "debuff_player", talkMod: 2,
      taunts: ["Não tenho interesse em morrer hoje.", "Me deixe passar e ninguém precisa perder tudo."]
    },
    {
      id: "fanatico", name: "Fanático", alignment: "Caótico / Obsessivo",
      desc: "Obsessivo por vitória: gasta Ativas sem hesitar e arrisca tudo quando o HP cai.",
      weights: { ataque: 0.62, contra: 0.24, defesa: 0.14 },
      activeChance: 0.48, freeChance: 0.40, fleeHpPct: 0,
      preferFree: "buff_self", talkMod: -4,
      taunts: ["O Desejo pertence a quem sangra mais fundo!", "Mesmo sem Nexus eu vou te levar comigo!"]
    },
    {
      id: "pirata", name: "Pirata (One Piece)", alignment: "Caótico / Livre",
      desc: "Aposta alto em golpes diretos e Haki, valoriza liberdade e aceita alianças de tripulação para chegar ao Feast.",
      weights: { ataque: 0.50, contra: 0.28, defesa: 0.22 },
      activeChance: 0.40, freeChance: 0.36, fleeHpPct: 32,
      preferFree: "buff_self", talkMod: 2,
      taunts: ["Se você aguenta o tranco, talvez sirva pra minha tripulação!", "Vou virar o rei desta arena no Feast!"]
    },
    {
      id: "ninja", name: "Ninja (Naruto)", alignment: "Neutro / Furtivo",
      desc: "Prioriza Informação, Contra-Ataque e recuo tático se o HP cair; evita lutas sem vantagem antes do Feast.",
      weights: { ataque: 0.24, contra: 0.46, defesa: 0.30 },
      activeChance: 0.34, freeChance: 0.48, fleeHpPct: 45,
      preferFree: "debuff_player", talkMod: 1,
      taunts: ["Você atacou apenas uma ilusão.", "Um shinobi só luta até o fim quando a vitória é certa."]
    },
    {
      id: "guerreiro_z", name: "Guerreiro Z (DBZ)", alignment: "Leal / Desafiante",
      desc: "Busca testar os limites contra rivais fortes, acumula energia/buffs e aguenta firme até o duelo decisivo do Feast.",
      weights: { ataque: 0.52, contra: 0.26, defesa: 0.22 },
      activeChance: 0.45, freeChance: 0.42, fleeHpPct: 24,
      preferFree: "buff_self", talkMod: 2,
      taunts: ["Mostre seu poder total! Quero enfrentar você no seu auge no Feast!", "Isso está ficando interessante!"]
    },
    {
      id: "hollow", name: "Hollow (Bleach)", alignment: "Caótico / Predatório",
      desc: "Caça alvos enfraquecidos à noite com Pressão Espiritual implacável, recusa negociações e busca devorar Selos.",
      weights: { ataque: 0.58, contra: 0.28, defesa: 0.14 },
      activeChance: 0.48, freeChance: 0.40, fleeHpPct: 20,
      preferFree: "debuff_player", talkMod: -5,
      taunts: ["Sua energia espiritual cheira a medo...", "Não há trégua. Apenas predador e presa."]
    }
  ];

  function assignArchetype(fighter) {
    const clsId = fighter?.cls?.id || "";
    const bias = {
      berserker: ["guerreiro_z", "predador", "pirata", "hollow"],
      vanguarda: ["honrado", "guerreiro_z", "sobrevivente", "pirata"],
      arcanista: ["estrategista", "hollow", "fanatico", "ninja"],
      estrategista: ["ninja", "estrategista", "oportunista", "sobrevivente"],
      diplomata: ["pirata", "honrado", "oportunista", "sobrevivente"],
      cacador: ["ninja", "predador", "guerreiro_z", "hollow"],
      sombra: ["ninja", "hollow", "oportunista", "sobrevivente"]
    };
    const poolIds = bias[clsId] || ARCHETYPES.map((a) => a.id);
    const chosenId = Math.random() < 0.54 ? pick(poolIds) : pick(ARCHETYPES).id;
    const arch = ARCHETYPES.find((a) => a.id === chosenId) || ARCHETYPES[0];
    fighter.archetype = { ...arch };
    return fighter.archetype;
  }

  /* IA_V3_SMART_COMBAT */
  function decideAiCombatTurn(ai, opp, preferredSkillId = "") {
    const arch = ai.archetype || ARCHETYPES[0];
    const hpPct = (ai.hp / Math.max(1, ai.hpMax)) * 100;
    const oppHpPct = ((opp?.hp ?? 100) / Math.max(1, opp?.hpMax || 100)) * 100;
    const nxPct = (ai.nexus / Math.max(1, ai.nexusMax)) * 100;
    const oppHasGuardBreak = Array.isArray(opp?.statuses) && opp.statuses.some((s) => s.id === "guard_break");
    const aiHasBarrier = Array.isArray(ai?.statuses) && ai.statuses.some((s) => s.id === "barrier");

    // 1. Decisão tática de Selo de Comando
    let spMode = "";
    if ((ai.systemPoints || 0) > 0) {
      if (hpPct <= 34 && oppHpPct > 22 && Math.random() < 0.72) spMode = "cura_hp";
      else if (oppHpPct <= 30 && hpPct > 25 && Math.random() < 0.55) spMode = "vencer";
      else if (nxPct <= 14 && (ai.actives?.length || 0) > 0 && Math.random() < 0.45) spMode = "cura_nx";
    }

    // 2. Ação Bônus inteligente (pressiona se oponente vulnerável, se protege se ferido)
    let freeAction = "";
    if (!spMode && Math.random() < Math.min(0.60, (arch.freeChance || 0.34) + (oppHasGuardBreak ? 0.15 : 0))) {
      freeAction = hpPct < 45 ? "buff_self" : (oppHasGuardBreak ? "buff_self" : (arch.preferFree || "debuff_player"));
    }

    // 3. Fuga tática real para arquétipos cautelosos
    if (arch.fleeHpPct > 0 && hpPct <= arch.fleeHpPct && oppHpPct > hpPct + 18 && (ai.systemPoints || 0) === 0 && Math.random() < 0.45) {
      return { action: "fuga", activeSkill: null, freeAction, spMode };
    }

    // 4. Seleção inteligente de Habilidade Ativa (cura > escudo > execução/maior dano)
    if ((ai.nexus || 0) > 0 && ai.actives?.length) {
      const SE = window.MVLife?.SystemEffects;
      const canPay = (sk) => {
        if (!sk) return false;
        if (sk.kind === "duration" && (ai.buffs || []).some((b) => b.name === sk.name)) return false;
        if (SE?.canUseActiveSkill) return SE.canUseActiveSkill(ai, sk, ai._combatTurn || 1).ok;
        const cost = Number(sk.cost ?? sk.nexusCost ?? 14);
        return Number(ai.nexus || 0) >= cost;
      };
      const usable = ai.actives.filter(canPay);
      if (usable.length) {
        // Prioridade A: Cura quando abaixo de 48% HP
        const healSk = usable.find((s) => s.healPct || /cura|reversa|regenera/i.test(s.name || ""));
        if (healSk && hpPct <= 48 && Math.random() < 0.80) {
          return { action: "ataque", activeSkill: healSk, freeAction, spMode };
        }
        // Prioridade B: Escudo/Barreira quando abaixo de 58% HP e sem barreira
        const shieldSk = usable.find((s) => s.shieldPct || /barreira|susanoo|égide|escudo/i.test(s.name || ""));
        if (shieldSk && hpPct <= 58 && !aiHasBarrier && Math.random() < 0.65) {
          return { action: "ataque", activeSkill: shieldSk, freeAction, spMode };
        }
        // Prioridade C: Finalização (<35% HP do alvo ou alvo com Quebra-Guarda) ou bias do arquétipo
        const triggerChance = Math.min(0.88, (arch.activeChance || 0.36) + (oppHpPct <= 35 ? 0.32 : 0) + (oppHasGuardBreak ? 0.22 : 0));
        if (Math.random() < triggerChance) {
          const ranked = usable.slice().sort((a, b) => (Number(b.bonusPg || b.power || 15)) - (Number(a.bonusPg || a.power || 15)));
          const skill = (preferredSkillId && usable.find((x) => x.id === preferredSkillId)) || ranked[0];
          if (skill) return { action: "ataque", activeSkill: skill, freeAction, spMode };
        }
      }
    }

    // 5. Triângulo adaptativo (lê HP, Quebra-Guarda e Nexus em vez de peso estático)
    const w = { ...(arch.weights || { ataque: 0.34, contra: 0.33, defesa: 0.33 }) };
    if (oppHpPct <= 35 || oppHasGuardBreak) {
      w.ataque += 0.28; w.defesa = Math.max(0.05, w.defesa - 0.18);
    } else if (hpPct <= 35 && !aiHasBarrier) {
      w.defesa += 0.20; w.contra += 0.10;
    } else if (nxPct <= 18) {
      w.defesa += 0.15; // recupera fôlego/Nexus
    }
    const total = w.ataque + w.contra + w.defesa;
    const r = Math.random() * total;
    let action = "ataque";
    if (r < w.ataque) action = "ataque";
    else if (r < w.ataque + w.contra) action = "contra";
    else action = "defesa";

    return { action, activeSkill: null, freeAction, spMode };
  }

  // Eventos dinâmicos no meio do combate (para o confronto parecer vivo e imprevisível)
  function maybeRollCombatEvent(combatState) {
    if (!combatState || combatState.ended || combatState.combatEvent) return null;
    if (combatState.turn < 2) return null;
    if ((combatState._lastEvTurn || 0) >= combatState.turn - 1) return null;
    if (Math.random() > 0.38) return null;

    combatState._lastEvTurn = combatState.turn;
    const e = combatState.enemy;
    const arch = e.archetype || ARCHETYPES[0];
    const taunt = pick(arch.taunts || ["Vamos acabar com isso!"]);
    const eLabel = (combatState.player.infoKnown || 0) >= 25 ? e.name : "O rival";

    const pool = [
      {
        id: "cev_terreno",
        title: "⚡ BRECHA NO TERRENO",
        text: `O chão cede com o choque de Energia Nexus! Uma cobertura elevada surge ao seu lado enquanto ${eLabel} ajusta a postura.`,
        choices: [
          { label: "Tomar terreno elevado (+▲ nesta rodada)", effect: "p_arrow" },
          { label: "Usar cobertura para respirar (+18% Nexus)", effect: "p_nx" }
        ]
      },
      {
        id: "cev_dialogo",
        title: `💬 ${arch.name.toUpperCase()} — MOMENTO DE TENSÃO`,
        text: `${eLabel} encara você entre os golpes: "${taunt}"`,
        choices: arch.id === "honrado" || arch.id === "oportunista" || arch.id === "sobrevivente"
          ? [
              { label: "Responder com respeito (+1 Afinidade, +10% Info)", effect: "bond_info" },
              { label: "Aproveitar a fala para pressionar (+▲ próprio, -1 Afinidade)", effect: "press_hard" }
            ]
          : [
              { label: "Encarar a provocação de frente (+▲ próprio, rival também ganha ▲)", effect: "all_in" },
              { label: "Manter a frieza e observar a guarda (+18% Info, rival sofre ▼)", effect: "cold_read" }
            ]
      },
      {
        id: "cev_pulso",
        title: "🌀 SOBRECARGA DA ZONA",
        text: "Um pulso instável do Lobby atravessa o campo de batalha, carregando o ar de Energia Nexus.",
        choices: [
          { label: "Absorver o pulso (+28% Nexus, sofre -6% HP)", effect: "absorb_pulse" },
          { label: "Desviar e manter integridade (+8% HP estabilizado)", effect: "dodge_pulse" }
        ]
      }
    ];

    combatState.combatEvent = pick(pool);
    return combatState.combatEvent;
  }

  function resolveCombatEvent(combatState, choiceIdx) {
    const ev = combatState?.combatEvent;
    if (!ev) return;
    const ch = ev.choices[choiceIdx] || ev.choices[0];
    const p = combatState.player;
    const e = combatState.enemy;
    let msg = "";
    const recordPendingEffect = (side, name, effectType, context) => {
      const key = side === "player" ? "pendingPlayerEffects" : "pendingEnemyEffects";
      if (!Array.isArray(combatState[key])) combatState[key] = [];
      combatState[key].push({
        name,
        effectType,
        turns: 1,
        source: `Evento de Combate • ${combatState.combatEvent.title || "Evento"}`,
        context
      });
    };

    if (ch.effect === "p_arrow") {
      combatState.pendingPlayerArrow = (combatState.pendingPlayerArrow || 0) + 1;
      recordPendingEffect("player", "Terreno elevado", "buff", "Bônus na próxima resolução");
      msg = `⚡ [Evento de Combate] Você tomou o terreno elevado (+▲ nesta rodada)!`;
    } else if (ch.effect === "p_nx") {
      const g = Math.round(p.nexusMax * 0.18);
      p.nexus = Math.min(p.nexusMax, p.nexus + g);
      msg = `⚡ [Evento de Combate] Você usou a cobertura e recuperou +18% Nexus (+${g}).`;
    } else if (ch.effect === "bond_info") {
      e.affinity = Math.min(5, (e.affinity || 0) + 1);
      p.infoKnown = Math.min(100, (p.infoKnown || 0) + 10);
      e.infoKnown = p.infoKnown;
      msg = `💬 [Evento de Combate] Troca de palavras rendeu +1 Afinidade e +10% Info.`;
    } else if (ch.effect === "press_hard") {
      combatState.pendingPlayerArrow = (combatState.pendingPlayerArrow || 0) + 1;
      recordPendingEffect("player", "Pressão ofensiva", "buff", "Bônus na próxima resolução");
      e.affinity = Math.max(-5, (e.affinity || 0) - 1);
      msg = `🔥 [Evento de Combate] Você cortou o diálogo e pressionou (+▲, -1 Afinidade).`;
    } else if (ch.effect === "all_in") {
      combatState.pendingPlayerArrow = (combatState.pendingPlayerArrow || 0) + 1;
      combatState.pendingEnemyArrow = (combatState.pendingEnemyArrow || 0) + 1;
      recordPendingEffect("player", "Postura elevada", "buff", "Bônus na próxima resolução");
      recordPendingEffect("enemy", "Postura elevada", "buff", "Bônus na próxima resolução");
      msg = `🔥 [Evento de Combate] Ambos elevaram a postura ao máximo (▲ vs ▲)!`;
    } else if (ch.effect === "cold_read") {
      p.infoKnown = Math.min(100, (p.infoKnown || 0) + 18);
      e.infoKnown = p.infoKnown;
      combatState.pendingEnemyArrow = (combatState.pendingEnemyArrow || 0) - 1;
      recordPendingEffect("enemy", "Leitura fria", "debuff", "Interferência na próxima resolução");
      msg = `🧠 [Evento de Combate] Você leu a provocação friamente (+18% Info e ▼ no rival)!`;
    } else if (ch.effect === "absorb_pulse") {
      const nx = Math.round(p.nexusMax * 0.28);
      const dmg = Math.round(p.hpMax * 0.06);
      p.nexus = Math.min(p.nexusMax, p.nexus + nx);
      p.hp = Math.max(1, p.hp - dmg);
      msg = `🌀 [Evento de Combate] Pulso absorvido (+28% Nexus, -6% HP).`;
    } else if (ch.effect === "dodge_pulse") {
      const h = Math.round(p.hpMax * 0.08);
      p.hp = Math.min(p.hpMax, p.hp + h);
      msg = `🛡️ [Evento de Combate] Você desviou do pulso e estabilizou +8% HP.`;
    }

    combatState.history.push(msg);
    combatState.combatEvent = null;
  }

  // Simulação viva dos 6 NPCs entre os dias/noites da Aventura
  function simulateNpcWorldTurn(state) {
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    if (alive.length < 2) return [];
    const reports = [];
    const MapMod = window.MVLife?.Map;

    // 0. Movimento dos NPCs pela linha de 9 áreas
    if (state.mapAreas?.length && MapMod) {
      alive.forEach((r) => {
        if (Math.random() < 0.45) {
          const adj = MapMod.getAdjacentAreas(state.mapAreas, r.areaId);
          if (adj.all.length) {
            const dest = pick(adj.all);
            r.areaId = dest.id;
            r.zone = dest.name;
          }
        }
      });
    }

    // 1. Um NPC agressivo/calculista só caça outro NPC se estiver ADJACENTE na linha!
    const hunters = alive.filter((r) => ["predador", "fanatico", "hollow", "guerreiro_z"].includes(r.archetype?.id));
    const feastCaution = alive.length <= 3 ? 0.18 : 0.36;
    if (hunters.length && Math.random() < feastCaution) {
      const att = pick(hunters);
      const preyPool = alive.filter((r) => r !== att && (!state.mapAreas?.length || !MapMod || MapMod.areAdjacent(state.mapAreas, att.areaId, r.areaId)));
      if (preyPool.length) {
        const def = pick(preyPool);
        const sim = { player: att, enemy: def, scenario: "1v1", turn: 0, ended: false, winner: null, initiator: "player", history: [] };
        let guard = 0;
        while (!sim.ended && guard++ < 14) {
          // Objetivo global da IA: sobreviver até o Feast — recua se cair abaixo de 45% HP!
          if (guard >= 2 && (att.hp < att.hpMax * 0.45 || def.hp < def.hpMax * 0.45) && Math.random() < 0.72) {
            sim.ended = true; sim.winner = "fuga"; break;
          }
          const cA = decideAiCombatTurn(att, def);
          const cB = decideAiCombatTurn(def, att);
          window.MVLife.Combat.resolveTurn(sim, cA, cB);
        }
        const aName = (att.infoKnown || 0) >= 25 ? att.name : "Um Ser desconhecido";
        const dName = (def.infoKnown || 0) >= 25 ? def.name : "outro participante";
        const fightArea = MapMod?.getAreaById?.(state.mapAreas, def.areaId);
        if (fightArea?.specialRule === "no_death") {
          def.hp = Math.max(Math.round(def.hpMax * 0.25), def.hp);
          att.hp = Math.max(Math.round(att.hpMax * 0.25), att.hp);
          reports.push({
            text: `😈 [Shamium] ${aName} e ${dName} se destruíram em Shamium, mas ninguém morre sob o olhar do Diabo!`,
            chips: ["Imortalidade de Shamium"]
          });
        } else if (sim.winner === "player") {
          def.alive = false;
          def.eliminatedBy = att.name;
          att.systemPoints = (att.systemPoints || 2) + 1;
          reports.push({
            text: `📡 [Guerra Viva] Explosões ecoaram em ${def.zone}: ${aName} eliminou ${dName} durante a noite!`,
            chips: ["Eliminação NPC", `${alive.length - 1} rivais restantes`]
          });
        } else if (sim.winner === "enemy") {
          att.alive = false;
          att.eliminatedBy = def.name;
          def.systemPoints = (def.systemPoints || 2) + 1;
          reports.push({
            text: `📡 [Guerra Viva] ${dName} repeliu uma invasão em ${def.zone} e eliminou ${aName}!`,
            chips: ["Eliminação NPC", `${alive.length - 1} rivais restantes`]
          });
        } else {
          reports.push({
            text: `📡 [Guerra Viva] Dois Seres trocaram golpes em ${def.zone} e recuaram antes do amanhecer.`,
            chips: ["Confronto NPC"]
          });
        }
      }
    }

    // 2. Um NPC investigativo pode rastrear o jogador (aumentando a tensão)
    const scouts = alive.filter((r) => r.alive && ["estrategista", "oportunista", "predador"].includes(r.archetype?.id));
    if (scouts.length && Math.random() < 0.35) {
      const sc = pick(scouts);
      state.playerExposure = Math.min(100, (state.playerExposure || 0) + 15);
      if (state.playerExposure >= 45) {
        reports.push({
          text: `👁️ [Alerta] Você sentiu olhares rondando seu esconderijo em ${state.currentZone}. Sua exposição subiu para ${state.playerExposure}%.`,
          chips: [`Exposição ${state.playerExposure}%`]
        });
      }
    }

    return reports;
  }

  // Finais Reais + Legado (Vidas Passadas)
  function buildFullEpilogue(state, outcomeMode) {
    const allies = (state.rivals || []).filter((r) => r.alive && (r.affinity || 0) >= 4);
    const defeated = (state.rivals || []).filter((r) => !r.alive && !r.eliminatedBy);
    const sortedTemp = Object.entries(state.temperament || {}).sort((a, b) => b[1] - a[1]);
    const topTemp = sortedTemp[0]?.[0] || "justica";

    const tempEndings = {
      justica: "Guiado por Justiça, você usou a força do experimento para expor falhas da CPJAUR e proteger os inocentes da Dimensão X.",
      obsessao: "Consumido por Obsessão, você dobrou as leis do Lobby à sua vontade — alcançando o limite absoluto do próprio ser, mas pagando o preço da solidão.",
      compaixao: "Guiado por Compaixão, você recusou o ciclo de crueldade e reescreveu o destino de quem lutou ao seu lado.",
      ambicao: "Movido por Ambição, você transformou a vitória no Lobby em um império de influência sobre as facções da Dimensão X."
    };

    let title = "👑 LENDA DO FEAST";
    let legacyTag = "Soberano do Lobby";
    let mainText = "";

    if (outcomeMode === "dead") {
      title = "💀 QUEDA NA ARENA DO LOBBY";
      legacyTag = "Eco Interrompido";
      mainText = `Sua jornada se encerrou no Dia ${Math.min(state.day, state.totalDays)} aos ${state.age} anos. Os dados da sua vida foram arquivados pela CPJAUR enquanto a guerra continuava sem você.`;
    } else if (outcomeMode === "split" && allies.length) {
      title = "🤝 O DESEJO DIVIDIDO";
      legacyTag = "Pacto da Metade";
      mainText = `Ao lado de ${allies[0].name}, você recusou a traição final e dividiu o Desejo ao meio. ${tempEndings[topTemp]}`;
    } else if (outcomeMode === "retire") {
      title = "🚪 SOBREVIVENTE DA DIMENSÃO X";
      legacyTag = "Sobrevivente Frio";
      mainText = `Você abriu mão do Desejo no Feast para voltar vivo à Dimensão X, levando consigo técnicas, memórias e segredos de facções que poucos conhecem.`;
    } else {
      title = `👑 DESEJO REALIZADO — ${topTemp.toUpperCase()}`;
      legacyTag = defeated.length >= 4 ? "Flagelo do Lobby" : (topTemp === "justica" ? "Guardião da Fenda" : "Campeão do Feast");
      mainText = `Reunindo ${state.fighter?.systemPoints ?? state.systemPoints} Selos após ${state.cycle - 1} ciclos de vida e ${Math.min(state.day, state.totalDays)} dias de guerra, você impôs seu Desejo no Feast. ${tempEndings[topTemp]}`;
    }

    const rivalsFate = (state.rivals || []).map((r) => ({
      name: r.name,
      arch: r.archetype?.name || "—",
      status: !r.alive
        ? (r.eliminatedBy ? `Eliminado por ${r.eliminatedBy}` : "Derrotado por você")
        : ((r.affinity || 0) >= 4 ? "🤝 Sobreviveu como Aliado" : "Sobreviveu à margem")
    }));

    const ep = {
      title,
      legacyTag,
      topTemp,
      text: mainText,
      rivalsFate,
      statsLine: `${state.name} • ${state.originId.toUpperCase()} / ${(state.classId || "Sem Classe").toUpperCase()} • Potencial ${state.potential} • ${state.age} anos • ${defeated.length} abate(s)`
    };

    savePastLife({
      date: new Date().toLocaleDateString("pt-BR"),
      name: state.name,
      title: ep.title,
      legacyTag: ep.legacyTag,
      origin: state.originId,
      cls: state.classId || "—",
      potential: state.potential,
      age: state.age
    });

    return ep;
  }

  function savePastLife(entry) {
    if (window.MVLife._SIM_MODE) return;
    try {
      const list = JSON.parse(localStorage.getItem(PAST_LIVES_KEY) || "[]");
      list.unshift(entry);
      localStorage.setItem(PAST_LIVES_KEY, JSON.stringify(list.slice(0, 20)));
    } catch (_) {}
  }

  function loadPastLives() {
    try { return JSON.parse(localStorage.getItem(PAST_LIVES_KEY) || "[]"); }
    catch { return []; }
  }

  return {
    ARCHETYPES, assignArchetype, decideAiCombatTurn,
    maybeRollCombatEvent, resolveCombatEvent,
    simulateNpcWorldTurn, buildFullEpilogue, loadPastLives
  };
})();
