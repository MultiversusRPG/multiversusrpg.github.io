window.MVLife = window.MVLife || {};

window.MVLife.WarNarrative = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  function healthTag(hp, hpMax) {
    const r = (hp || 0) / Math.max(1, hpMax || 100);
    if (r >= 0.85) return "Ileso";
    if (r >= 0.55) return "Escoriado";
    if (r >= 0.30) return "Ferido";
    return "Crítico";
  }

  function aliveCompetitorsCount(state) {
    return 1 + (state.rivals || []).filter((r) => r.alive && !r.surrendered).length;
  }

  function pushPeriodEntry(state, periodLabel, text, chips = [], extra = {}) {
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta: `Dia ${state.day || 1} · ${periodLabel}`,
      text,
      chips,
      kind: extra.kind || "period",
      clash: extra.clash || null,
      prompt: extra.prompt || "",
      choiceLabel: extra.choiceLabel || ""
    });
    if (state.chronicle.length > 280) state.chronicle.length = 280;
  }

  // -------------------- 1. ABERTURAS ATMOSFÉRICAS DE PERÍODO --------------------
  function logPeriodOpening(state, period) {
    const alive = aliveCompetitorsCount(state);
    const f = state.fighter || { hp: 100, hpMax: 100, systemPoints: 0 };
    const status = healthTag(f.hp, f.hpMax);
    const sp = f.systemPoints ?? state.systemPoints ?? 0;
    const z = state.currentZone || "Lobby";

    if (period === "manha") {
      const openers = [
        `O sol nasceu sobre ${z}. Por regra não escrita do Lobby, poucos ousam lutar à luz do dia.`,
        `A névoa da manhã cobre ${z}. A arena parece calma, mas os sensores da CPJAUR nunca desligam.`,
        `Luz fria corta os telhados de ${z}. Cada decisão de hoje cobra preço à noite.`
      ];
      pushPeriodEntry(
        state,
        "De dia",
        `${pick(openers)} Competidores ativos: ${alive}. Seu estado: ${status}. Selos de Comando: ${sp}.`,
        [`☀️ Dia ${state.day}/${state.totalDays || 14}`, `Estado: ${status}`, `Selos: ${sp}`],
        { kind: "period_day" }
      );
    } else if (period === "noite") {
      const openers = [
        `A noite caiu sobre ${z}. Daqui em diante, é a hora da caçada.`,
        `As sombras tomaram as ruas de ${z}. Quem sair sem plano vira presa fácil.`,
        `O céu escureceu sobre ${z}. Energia Nexus pulsa ao longe — rivais estão em movimento.`
      ];
      pushPeriodEntry(
        state,
        "Noite",
        `${pick(openers)} Competidores ativos: ${alive}. Seu estado: ${status}. Selos de Comando: ${sp}.`,
        [`🌙 Noite ${state.day}/${state.totalDays || 14}`, `Estado: ${status}`],
        { kind: "period_night" }
      );
    }
  }

  // -------------------- 2. ENCRUZILHADAS DA TARDE (DILEMAS DRAMÁTICOS) --------------------
  function buildWarCrossroadsEvent(state) {
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    const rv = alive.length ? pick(alive) : null;
    const rvLbl = rv ? ((rv.infoKnown || rv.info || 0) >= 25 ? rv.name : `Competidor #${rv.compNum || "?"}`) : "um rival";
    const allyName = state.kidnappedAlly?.name || (state.worldBonds || [])[0]?.name || null;
    const z = state.currentZone || "Lobby";

    const pool = [
      {
        id: "cw_rubble",
        title: "Encruzilhada · Sob os Escombros",
        text: `Debaixo de um prédio comercial em ${z} que desabou após um confronto da noite passada, você ouve uma voz humana pedindo socorro. A assinatura de energia de outro competidor ainda paira por perto.`,
        choices: [
          {
            label: "🤝 Erguer os escombros e resgatar a vítima (+Justiça, +Compaixão | HP -6%, Exposição +6%)",
            effects: { saude: -6, vontade: 4, amizade: 5 },
            temp: { justica: 2, compaixao: 2 },
            exposureAdd: 6,
            log: "Você levantou a pilha de concreto. As câmeras da CPJAUR piscaram — salvou uma vida, mas expôs sua assinatura."
          },
          {
            label: "👁️ Usar o clamor como isca e vigiar quem se aproxima (+Ambição | +14% Info de rival)",
            effects: { experiencia: 5 },
            temp: { ambicao: 2 },
            infoGain: 14,
            log: `Você manteve silêncio absoluto nos telhados e observou rastros deixados por ${rvLbl} (+14% Info).`
          },
          {
            label: "🚶 Afastar-se em silêncio sem deixar rastro (-5% Exposição)",
            exposureAdd: -5,
            effects: { vontade: 3 },
            log: "Você engoliu o impulso de intervir e preservou seu sigilo na arena."
          }
        ]
      },
      {
        id: "cw_hospital",
        title: "Encruzilhada · Apagão no Setor",
        text: `As luzes de um abrigo médico próximo a ${z} se apagaram de repente. O território arcano de algum competidor está drenando a rede elétrica inteira da região.`,
        choices: [
          {
            label: "🔷 Canalizar sua própria Energia Nexus no gerador (+Justiça | NX -14%, +Vontade, +Patente)",
            effects: { vontade: 6, amizade: 4 },
            nxPctDelta: -14,
            temp: { justica: 3 },
            endgameHook: { dragonAdd: 8 },
            log: "Você sustentou o gerador até estabilizar. Seus dedos ficaram dormentes, mas a ala médica nunca escureceu."
          },
          {
            label: "⚡ Rastrear o fluxo de drenagem até o esconderijo inimigo (+Obsessão | Descobre esconderijo +12% Info)",
            effects: { arcanismo: 4, experiencia: 4 },
            temp: { obsessao: 2 },
            infoGain: 12,
            findHideout: true,
            log: `Seguindo os cabos carregados de éter, você localizou o rastro do esconderijo de ${rvLbl}!`
          },
          {
            label: "🔋 Absorver a sobra de energia residual da rede (+Ambição | +10% NX, Exposição +4%)",
            healNxPct: 10,
            temp: { ambicao: 2 },
            exposureAdd: 4,
            log: "Você drenou parte do excedente arcano da rede antes que ela colapsasse (+10% NX)."
          }
        ]
      },
      {
        id: "cw_informant",
        title: "Encruzilhada · O Informante Clandestino",
        text: `Um corretor encapuzado se aproxima num beco de ${z} afirmando conhecer a identidade e hábitos de ${rvLbl}. O preço não é baixo.`,
        choices: [
          {
            label: "💰 Pagar 18 Unidades pelo dossiê completo (-18 Uni | +18% Info + Esconderijo)",
            effects: { unidades: -18, experiencia: 4 },
            infoGain: 18,
            findHideout: true,
            log: `O corretor deslizou um cartão criptografado com dados precisos de ${rvLbl} (+18% Info, esconderijo revelado).`
          },
          {
            label: "🔥 Arrancar a informação sob ameaça (+Ambição, +Obsessão | +14% Info, mas Exposição +8%)",
            effects: { vontade: 5 },
            temp: { ambicao: 2, obsessao: 1 },
            infoGain: 14,
            exposureAdd: 8,
            log: "O informante contou tudo tremendo — mas, à noite, vendeu seu rastro para outra equipe (+14% Info, Exposição +8%)."
          },
          {
            label: "🛡️ Recusar e despistar o corretor (Seguro | -4% Exposição)",
            exposureAdd: -4,
            effects: { experiencia: 3 },
            log: "Informação barata demais costuma ser armadilha. Você desapareceu pela saída lateral."
          }
        ]
      },
      {
        id: "cw_ruined_shop",
        title: "Encruzilhada · A Loja Destruída",
        text: `Numa travessa de ${z} marcada por crateras da noite anterior, um comerciante local está sentado diante de uma porta de aço retorcida. Ele olha para você e pergunta se sabe quem destruiu tudo.`,
        choices: [
          {
            label: "🦅 Repassar o canal de indenização da D.R.A.G.O.N. (+Compaixão, +Amizade | +8 Patente)",
            effects: { amizade: 6 },
            temp: { compaixao: 2, justica: 1 },
            endgameHook: { dragonAdd: 8 },
            log: "O dono guardou o bilhete com alívio. A reconstrução demoraria, mas não ficaria desamparado."
          },
          {
            label: "🔍 Examinar os resíduos mágicos nas crateras (+12% Info sobre rival)",
            effects: { arcanismo: 4, experiencia: 4 },
            infoGain: 12,
            log: `As marcas de impacto revelaram a assinatura de combate de ${rvLbl} (+12% Info).`
          },
          {
            label: "🎒 Vasculhar suprimentos intactos nos fundos (+14 Uni, +6% HP | +Ambição)",
            effects: { unidades: 14 },
            healHpPct: 6,
            temp: { ambicao: 2 },
            log: "Você recolheu suprimentos abandonados entre os destroços (+14 Uni, +6% HP)."
          }
        ]
      },
      {
        id: "cw_signal",
        title: allyName ? `Contato Encriptado · Sinal de ${allyName}` : "Contato Encriptado · Frequência da Oficina",
        text: allyName
          ? `Seu comunicador vibra com uma chamada curta de ${allyName}. A linha chia com interferência do Lobby, mas traz um relato rápido sobre movimentações na arena.`
          : `Um terminal abandonado em ${z} capta uma transmissão curta de seus contatos externos relatando movimentações anômalas do experimento.`,
        choices: [
          {
            label: "📡 Relatar seu progresso e trocar coordenadas (+15% Info + Esconderijo revelado)",
            effects: { experiencia: 5, amizade: 4 },
            infoGain: 15,
            findHideout: true,
            log: `O contato cruzou os dados e apontou a região do esconderijo de ${rvLbl}. Logo antes de desligar, perguntou se você estava inteiro.`
          },
          {
            label: "💚 Pedir apoio logístico rápido (+10% HP, +8% NX)",
            healHpPct: 10,
            healNxPct: 8,
            temp: { compaixao: 1 },
            log: "Um pacote de emergência com estimulantes e selos básicos foi sinalizado num beco próximo (+10% HP, +8% NX)."
          },
          {
            label: "🔇 Encerrar o sinal imediatamente para não ser rastreado (-6% Exposição)",
            exposureAdd: -6,
            effects: { vontade: 4 },
            log: "Você cortou a frequência antes que os sensores da CPJAUR triangulassem sua posição (-6% Exposição)."
          }
        ]
      },
      {
        id: "cw_quiet_moment",
        title: "Encruzilhada · O Peso da Guerra",
        text: `Durante uma breve trégua sob uma marquise em ${z}, o silêncio pesa mais do que o combate. Você olha para as próprias mãos e se pergunta até onde vai para conquistar o Desejo.`,
        choices: [
          {
            label: "🔥 Reafirmar sua determinação absoluta (+Obsessão | +6% HP, +10% NX)",
            effects: { vontade: 6 },
            healHpPct: 6,
            healNxPct: 10,
            temp: { obsessao: 2 },
            log: "Sua respiração firmou. Nenhum obstáculo no Lobby vai fazer você recuar (+6% HP, +10% NX)."
          },
          {
            label: "⚖️ Prometer vencer sem perder quem você é (+Justiça, +Compaixão | +10% HP)",
            effects: { vontade: 5, amizade: 4 },
            healHpPct: 10,
            temp: { justica: 2, compaixao: 1 },
            log: "Você ancorou a mente no que importa e recuperou o fôlego (+10% HP)."
          },
          {
            label: "🧠 Revisar friamente as fraquezas dos rivais (+Ambição | +10% Info, -3% Exposição)",
            effects: { experiencia: 6 },
            infoGain: 10,
            exposureAdd: -3,
            temp: { ambicao: 2 },
            log: "Reorganizando suas anotações, você conectou peças soltas sobre os oponentes (+10% Info)."
          }
        ]
      }
    ];

    if (rv) {
      const rvAff = Number(rv.affinity || 0);
      const rvMood = rv.allied || rvAff >= 3 ? "aliado cauteloso" : (rvAff <= -2 ? "hostil e tenso" : "desconfiado");
      const npcEncounters = [
        {
          id: "cw_npc_truce",
          title: `Encontro no Lobby · Conversa com ${rvLbl}`,
          text: `Em um corredor silencioso de ${z}, você dá de frente com ${rvLbl} (${rvMood}). Nenhuma arma foi sacada ainda — o olhar mede se vale negociar antes que a noite caia.`,
          choices: [
            {
              label: "🤝 Propor troca franca de pistas e rotas (+Afinidade, +Info)",
              effects: { amizade: 4, experiencia: 4 },
              affinity: 2,
              infoGain: 14,
              temp: { compaixao: 1, justica: 1 },
              log: `Você e ${rvLbl} trocaram rotas seguras e sinais da arena (+2 Afinidade, +14% Info).`
            },
            {
              label: "👁️ Sustentar o olhar e blefar sobre sua força (+Info, -Afinidade)",
              effects: { vontade: 5, experiencia: 4 },
              affinity: -1,
              infoGain: 16,
              temp: { ambicao: 2 },
              log: `Seu blefe fez ${rvLbl} revelar parte da própria postura defensiva (+16% Info, -1 Afinidade).`
            },
            {
              label: "🎒 Dividir suprimentos básicos para ganhar confiança (+Afinidade, +HP)",
              effects: { unidades: -8, amizade: 5 },
              affinity: 2,
              healHpPct: 8,
              temp: { compaixao: 2 },
              log: `${rvLbl} aceitou o gesto sem baixar a guarda, mas guardou o favor (+2 Afinidade, +8% HP).`
            }
          ]
        },
        {
          id: "cw_npc_wounded",
          title: `Encontro no Lobby · ${rvLbl} sem Guarda`,
          text: `Atrás de uma barricada em ${z}, você encontra ${rvLbl} recuperando o fôlego após escapar de um confronto recente. O competidor ainda não notou sua aproximação.`,
          choices: [
            {
              label: "🩺 Ajudar a estabilizar o ferimento e firmar respeito (+Afinidade, +Justiça)",
              effects: { amizade: 5, vontade: 4 },
              affinity: 2,
              infoGain: 10,
              temp: { compaixao: 2, justica: 1 },
              log: `${rvLbl} se surpreendeu com sua ajuda e prometeu lembrar disso antes do Feast (+2 Afinidade, +10% Info).`
            },
            {
              label: "🔍 Observar em silêncio como ele cura seu Nexus (+Info, +Obsessão)",
              effects: { experiencia: 6 },
              infoGain: 18,
              exposureAdd: -3,
              temp: { obsessao: 2 },
              log: `Sem se revelar, você mapeou os tempos de recuperação de ${rvLbl} (+18% Info, -3% Exposição).`
            },
            {
              label: "💰 Exigir parte dos suprimentos para deixá-lo em paz (+Unidades, -Afinidade)",
              effects: { unidades: 14, vontade: 4 },
              affinity: -2,
              temp: { ambicao: 2 },
              log: `${rvLbl} entregou suprimentos sob pressão, mas jurou revanche (+14 Unidades, -2 Afinidade).`
            }
          ]
        },
        {
          id: "cw_npc_signal",
          title: `Encontro no Lobby · Sinal Cifrado de ${rvLbl}`,
          text: `Um transmissor deixado próximo a ${z} pulsa com uma frequência curta atribuída a ${rvLbl}: um aviso sobre movimentação da CPJAUR e uma proposta velada de encontro.`,
          choices: [
            {
              label: "📡 Responder na mesma frequência e alinhar abrigo (+Afinidade, -Exposição)",
              effects: { amizade: 4, vontade: 4 },
              affinity: 1,
              infoGain: 12,
              exposureAdd: -4,
              temp: { justica: 1 },
              log: `O sinal de retorno confirmou rotas limpas longe dos drones da CPJAUR (+1 Afinidade, +12% Info).`
            },
            {
              label: "🛰️ Triangular a origem do transmissor (+Info, Descobre Esconderijo)",
              effects: { experiencia: 5, arcanismo: 3 },
              infoGain: 15,
              findHideout: true,
              temp: { obsessao: 2 },
              log: `Você rastreou o eco do transmissor até o ponto de apoio de ${rvLbl} (+15% Info).`
            },
            {
              label: "🛡️ Ignorar a isca e canalizar Nexus em silêncio (+NX, -Exposição)",
              healNxPct: 10,
              exposureAdd: -4,
              effects: { vontade: 4 },
              log: "Você não mordeu a isca, recuperou Energia Nexus e apagou sua trilha (+10% NX)."
            }
          ]
        }
      ];
      pool.push(...npcEncounters);
      if (Math.abs(rvAff) >= 2 || rv.allied || rv.relationType) {
        pool.push(pick(npcEncounters));
      }
    }

    const chosen = pick(pool);
    return {
      id: `${chosen.id}_d${state.day || 1}`,
      npcName: chosen.title,
      rivalRef: rv?.name || "Desconhecido",
      isCrossroads: true,
      renderedText: chosen.text,
      choices: chosen.choices
    };
  }

  // -------------------- 3. ECOS DA NOITE & CENA DA MADRUGADA --------------------
  function appendNightEchoesAndDawn(state, { hpRec = 0, nxRec = 0, inBase = false, channelExposureTargets = 0, channelExposureGain = 0 } = {}) {
    const alive = (state.rivals || []).filter((r) => r.alive && !r.surrendered);
    const z = state.currentZone || "Lobby";
    const posture = ["sombra", "vigilancia", "canalizacao"].includes(state.nightPosture)
      ? state.nightPosture
      : "sombra";
    const fortifiedTonight = inBase && state.nightFortifiedDay === state.day;
    const falseTrailTonight = state.nightFalseTrailDay === state.day;
    // Ecos da Noite (rumor de outro competidor + chance de espionagem na base!)
    if (alive.length) {
      const mover = pick(alive);
      const clsName = mover.cls?.name || mover.classId || "Competidor";
      const echoes = [
        `A noite toda você ouviu ondas de choque distantes vindas de ${mover.zone}. Um competidor de classe ${clsName} está varrendo o setor.`,
        `Clarões de Energia Nexus iluminaram o horizonte perto de ${mover.zone} antes de se apagarem de súbito.`,
        `Drones silenciosos da CPJAUR sobrevoaram ${z} registrando resíduos de combate da noite.`
      ];
      pushPeriodEntry(state, "Noite", pick(echoes), ["Eco da Arena"], { kind: "night_echo" });

      const allies = alive.filter((r) => r.allied || Number(r.affinity || 0) >= 4);
      const nemeses = alive.filter((r) => !r.allied && (r.betrayed || Number(r.affinity || 0) <= -3));
      const activeAlly = allies.length ? pick(allies) : null;
      const activeNemesis = nemeses.length ? pick(nemeses) : null;
      const labelOf = (r) => ((Number(r.infoKnown || r.info || 0) >= 25 || r.allied) ? r.name : `Competidor #${r.compNum || "?"}`);

      if (activeAlly) {
        const allyLbl = labelOf(activeAlly);
        const giftUni = 8;
        if (state.stats) state.stats.unidades = (Number(state.stats.unidades) || 0) + giftUni;
        alive.forEach((r) => {
          if (r !== activeAlly && (r.exposureOnPlayer || 0) > 0) r.exposureOnPlayer = Math.max(0, r.exposureOnPlayer - 3);
        });
        pushPeriodEntry(
          state,
          "Noite",
          `${allyLbl} (Aliado) cobriu seus rastros no perímetro e deixou um pacote de apoio antes de sumir na neblina.`,
          ["🤝 Apoio de Aliado", `Unidades +${giftUni}`, "Exposição -3%"],
          { kind: "night_ally" }
        );
      }

      let spyChance = activeNemesis ? 0.62 : 0.42;
      if (fortifiedTonight) spyChance *= 0.35;
      if (falseTrailTonight) spyChance *= 0.35;
      if (activeAlly) spyChance *= 0.72;
      if (Math.random() < spyChance) {
        const spy = activeNemesis || pick(alive);
        const isNemesisHunt = Boolean(activeNemesis && spy === activeNemesis);
        let exposureGain = (posture === "sombra" ? 3 : 6) + (isNemesisHunt ? 3 : 0);
        if (fortifiedTonight) exposureGain = Math.max(1, Math.round(exposureGain / 2));
        if (falseTrailTonight) exposureGain = Math.max(1, Math.round(exposureGain / 2));
        spy.exposureOnPlayer = Math.min(100, (Number(spy.exposureOnPlayer) || 0) + exposureGain);
        const spyMsg = isNemesisHunt
          ? `${labelOf(spy)} (Nêmesis) caçou seu rastro durante a noite e fechou o cerco sobre sua posição (+${exposureGain}% Exposição).`
          : `Uma tentativa de leitura do seu perímetro foi percebida durante a noite; sua Exposição aumentou ${exposureGain}%.`;
        pushPeriodEntry(
          state,
          "Noite",
          spyMsg,
          [isNemesisHunt ? "💀 Caçada de Nêmesis" : "👁️ Tentativa de rastreamento", `Exposição +${exposureGain}%`],
          { kind: "night_warn" }
        );
      }
    }

    // Cena da Madrugada (atmosfera + interação de aliado + números claros!)
    const allyName = state.kidnappedAlly?.name || (state.worldBonds || [])[0]?.name || null;
    const dawnScenes = [
      `Corvos se enfileiravam nos fios de energia em ${z}. O ar da madrugada está gelado.`,
      `Você lavou os rastros da noite numa bica improvisada em ${z}. O silêncio antes do amanhecer parece suspenso no tempo.`,
      `Neblina baixa desliza pelas ruas vazias de ${z}. Por alguns minutos, quase dá para esquecer que é uma guerra.`,
      allyName
        ? `${allyName} estendeu um cantil quente em silêncio e vigiou a primeira metade da madrugada por você.`
        : `Você checou cada saída de emergência de ${z} enquanto recuperava o fôlego antes do nascer do sol.`
    ];

    const chips = [];
    if (hpRec > 0) chips.push(`💚 HP +${hpRec}`);
    if (nxRec > 0) chips.push(`🔷 NX +${nxRec}`);
    if (inBase) chips.push("🏕️ Bônus da Base");
    if (posture === "canalizacao" && !inBase && channelExposureTargets) {
      chips.push(`Exposição +${channelExposureGain}% fora da Base`);
    }
    // Madrugada reduz ligeiramente a exposição geral (-2%)
    (state.rivals || []).forEach((r) => {
      if (r.alive && (r.exposureOnPlayer || 0) > 0) r.exposureOnPlayer = Math.max(0, r.exposureOnPlayer - 2);
    });
    chips.push("🌫️ Exposição -2%");

    pushPeriodEntry(state, "Madrugada", pick(dawnScenes), chips, { kind: "dawn" });
  }

  // -------------------- 4. DICA DE POSTURA & CARD DE CHOQUE DO COMBATE --------------------
  function getCombatPostureDisplay(combat) {
    const intent = combat?._lockedAiIntent || combat?.nextAiIntent || combat?.enemyIntent || null;
    if (!intent) return { key: "unknown", label: "Leitura pendente" };
    const raw = typeof intent === "object"
      ? (intent.activeSkill ? "ativa" : (intent.action ?? intent.id ?? intent.type ?? ""))
      : intent;
    const value = String(raw).toLowerCase();
    if (value.includes("ativa") || value.includes("skill") || value.startsWith("act_") || value.startsWith("active:")) {
      return { key: "ativa", label: "Preparando técnica" };
    }
    if (value.includes("contra") || value.includes("counter")) return { key: "contra", label: "Contra-ataque" };
    if (value.includes("def")) return { key: "defesa", label: "Defensiva" };
    if (value.includes("ataque") || value.includes("attack") || value.startsWith("atk_")) {
      return { key: "ataque", label: "Ofensiva" };
    }
    if (value.includes("fuga") || value.includes("flee")) return { key: "fuga", label: "Recuo" };
    return { key: "unknown", label: "Postura não catalogada" };
  }

  function getPostureHint(combat) {
    if (!combat) return "";
    const hints = {
      ataque: [
        "O olhar do rival percorre seus pés — pronto para avançar com tudo.",
        "O rival tensiona os ombros e acumula Energia Nexus para um golpe frontal."
      ],
      contra: [
        "A postura do rival se abaixa. Ele espera sem se mover, medindo seu avanço.",
        "O rival mede a distância com calma fria, pronto para punir qualquer abertura."
      ],
      defesa: [
        "O rival recupera o fôlego e ergue uma guarda fechada.",
        "Um brilho protetor envolve o rival — ele se prepara para absorver impacto."
      ],
      ativa: [
        "O ar ao redor do rival distorce! Energia Nexus densa se concentra para uma Habilidade Ativa!",
        "Runas e faíscas surgem sob os pés do rival — uma técnica pesada está prestes a disparar!"
      ]
    };
    const key = getCombatPostureDisplay(combat).key;
    if (!hints[key]) return "";
    const list = hints[key];
    return list[(combat.turn || 0) % list.length];
  }

  function readableActionText(value, fallback = "", depth = 0) {
    if (typeof value === "string" && value.trim()) {
      const clean = value.trim().replace(/\[object Object\]/g, "").trim();
      return clean || fallback;
    }
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (!value || typeof value !== "object" || depth >= 3) return fallback;
    for (const key of ["name", "label", "title", "displayName", "text", "id", "code", "action", "type"]) {
      const text = readableActionText(value[key], "", depth + 1);
      if (text) return text;
    }
    return fallback;
  }

  function escapeHtmlText(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    })[char]);
  }

  function getActionActiveSkill(action) {
    return action && typeof action === "object" && action.activeSkill
      ? action.activeSkill
      : null;
  }

  function prettyActionLabel(actId, combat, actor = "player") {
    const activeSkill = getActionActiveSkill(actId);
    if (activeSkill) return `⚡ ${readableActionText(activeSkill, "Habilidade Ativa")}`;

    const action = actId && typeof actId === "object" ? actId : null;
    const id = readableActionText(
      action ? (action.action ?? action.id ?? action.type ?? action.freeAction ?? action.label ?? action.name) : actId,
      "ataque"
    );
    if (action?.attackMode) {
      const attackMode = readableActionText(action.attackMode, "").toLowerCase();
      const attackLabels = { fisico: "Ataque físico", magico: "Ataque mágico", disparos: "Disparos" };
      if (attackLabels[attackMode]) return attackLabels[attackMode];
    }
    const normalized = id.toLowerCase();
    if (normalized === "atk_corpo") return "Avançar · Corpo";
    if (normalized === "atk_poder") return "Avançar · Poder";
    if (normalized === "atk_sentidos") return "Avançar · Sentidos";
    if (normalized === "contra" || normalized === "contra_atacar") return "Contra-atacar";
    if (normalized === "defesa" || normalized === "defender") return "Defender / Sondar";
    if (normalized === "ataque") return "Ataque";
    if (normalized === "fuga") return "Fuga";
    if (normalized === "conversar") return "Conversar";
    if (normalized === "vital") return "Ponto Vital";
    if (normalized.startsWith("active:") || normalized.startsWith("act_")) {
      const idx = Number(normalized.split(":")[1]);
      const skill = combat?.[actor]?.actives?.[idx];
      return skill ? `⚡ ${readableActionText(skill, "Habilidade Ativa")}` : "⚡ Habilidade Ativa";
    }
    const byId = (combat?.[actor]?.actives || []).find((skill) => skill.id === id);
    if (byId) return `⚡ ${readableActionText(byId, "Habilidade Ativa")}`;
    return id.replace(/_/g, " ");
  }

  function enrichTurnResult(combat, playerActionId, beforeSnap) {
    if (!combat) return;
    const p = combat.player || {};
    const e = combat.enemy || {};
    const playerName = readableActionText(p.name, "Você");
    const rivalName = readableActionText(e.name, "o rival");
    beforeSnap = beforeSnap || {};
    const pDmgTaken = Math.max(0, (beforeSnap.pHp || 0) - (p.hp || 0));
    const pHealed   = Math.max(0, (p.hp || 0) - (beforeSnap.pHp || 0));
    const pNxSpent  = Math.max(0, (beforeSnap.pNx || 0) - (p.nexus || 0));
    const eDmgTaken = Math.max(0, (beforeSnap.eHp || 0) - (e.hp || 0));
    const eNxSpent  = Math.max(0, (beforeSnap.eNx || 0) - (e.nexus || 0));

    const enemyAction = combat.lastEnemyActionId || combat.enemyIntent || "ataque";
    const pActLbl = prettyActionLabel(playerActionId, combat);
    const eActLbl = prettyActionLabel(enemyAction, combat, "enemy");
    const playerSkill = getActionActiveSkill(playerActionId);
    const enemySkill = getActionActiveSkill(enemyAction);
    const playerHasActiveSkill = Boolean(playerSkill) || pActLbl.startsWith("⚡");
    const enemyHasActiveSkill = Boolean(enemySkill) || eActLbl.startsWith("⚡");
    const activeSkillSide = playerHasActiveSkill && enemyHasActiveSkill
      ? "both"
      : (playerHasActiveSkill ? "player" : (enemyHasActiveSkill ? "enemy" : ""));
    const activeSkillName = activeSkillSide === "both" ? "Habilidades Ativas"
      : (playerSkill
        ? readableActionText(playerSkill, pActLbl.replace(/^⚡\s*/, ""))
        : (enemySkill ? readableActionText(enemySkill, eActLbl.replace(/^⚡\s*/, "")) : ""));

    // Determina desfecho dramático do Choque (Vitória / Empate / Derrota / Virada)
    let clashType = "tie";
    let clashBadge = "⚡ EMPATE • ONDA DE CHOQUE";
    let clashScene = `${playerName} e ${rivalName} se chocaram de frente! A onda de choque estilhaçou o ambiente ao redor.`;

    if (eDmgTaken >= pDmgTaken + 14) {
      clashType = "win";
      clashBadge = "🏆 VITÓRIA NO CHOQUE";
      clashScene = pick([
        `Você leu a brecha com precisão! O impacto fez ${rivalName} recuar sob a pressão.`,
        `Seu golpe superou a técnica inimiga e atravessou a guarda de ${rivalName} com força total!`
      ]);
    } else if (pDmgTaken >= eDmgTaken + 14) {
      clashType = "lose";
      clashBadge = "💥 DESVANTAGEM NA TROCA";
      clashScene = pick([
        `A investida de ${rivalName} envolveu sua posição — você cambaleou tentando conter o impacto!`,
        `${rivalName} puniu sua abertura com um contra-golpe seco que abalou sua guarda.`
      ]);
    } else if (pDmgTaken > 0 && eDmgTaken > 0 && Math.abs(eDmgTaken - pDmgTaken) <= 8) {
      clashType = "tie";
      clashBadge = "⚡ EMPATE • CHOQUE DIRETO";
      clashScene = pick([
        `As duas técnicas colidiram no centro da arena — faíscas de Energia Nexus rasgaram o chão e ambos recuaram feridos!`,
        `Troca equilibrada no fio da navalha: nem você nem ${rivalName} cederam um único passo.`
      ]);
    } else if (eDmgTaken > pDmgTaken) {
      clashType = "comeback";
      clashBadge = "✦ LEVE VANTAGEM";
      clashScene = `Sob pressão, você girou para fora da linha de ataque e acertou um golpe limpo em ${rivalName}.`;
    }
    if (activeSkillSide) {
      const actor = activeSkillSide === "enemy" ? rivalName : (activeSkillSide === "player" ? playerName : "Ambos");
      clashBadge = `⚡ HABILIDADE ATIVA • ${actor}`;
      clashScene = activeSkillSide === "both"
        ? "Os dois combatentes acionaram uma Habilidade Ativa nesta troca."
        : `${actor} acionou ${activeSkillName || "uma Habilidade Ativa"} durante a troca.`;
    }

    // Fala dinâmica do rival (vínculo, ativa, estado de HP, classe/arquétipo e personalidade)
    const pHpPct = Math.round(((p.hp || 0) / Math.max(1, p.hpMax || 100)) * 100);
    const eHpPct = Math.round(((e.hp || 0) / Math.max(1, e.hpMax || 100)) * 100);
    const barkMoment = activeSkillSide === "enemy" || activeSkillSide === "both"
      ? "active_enemy"
      : (activeSkillSide === "player"
        ? "active_player"
        : (eHpPct <= 35
          ? "low"
          : (pHpPct <= 35
            ? "player_low"
            : (clashType === "win" || clashType === "comeback"
              ? "hit"
              : (clashType === "lose" ? "win" : "start")))));
    const bark = window.MVLife?.Bonds?.getCombatBark
      ? window.MVLife.Bonds.getCombatBark(e, barkMoment, {
          clashType,
          activeSkillSide,
          activeSkillName,
          round: combat.turn || 1,
          playerHpPct: pHpPct,
          enemyHpPct: eHpPct,
          rivalClass: e.cls?.id || e.cls?.name || e.archetype || "",
          lastQuote: e._lastBark || ""
        })
      : "";
    const rivalQuote = bark || pick([
      "“Mostre do que realmente é feito.”",
      "“Previsível. Vamos acabar com isso rápido.”",
      "“Esse nível de Energia Nexus não vai bastar!”"
    ]);

    // Revelação orgânica de Info pelo combate (+6% a +10% Info por rodada!)
    let revealMsg = "";
    const prevInfo = Number(p.infoKnown || e.infoKnown || e.info || 0);
    const newInfo = Math.min(100, prevInfo + rnd(6, 10));
    p.infoKnown = newInfo;
    e.infoKnown = newInfo;
    e.info = newInfo;
    if (prevInfo < 25 && newInfo >= 25) {
      revealMsg = `🔍 Pista decifrada em combate! Identidade revelada: ${rivalName}.`;
    } else if (prevInfo < 75 && newInfo >= 75) {
      const sk = (e.actives || []).slice(0, 2).map((a) => a.name).join(", ") || "Técnica oculta";
      revealMsg = `🔍 Leitura completa alcançada (${newInfo}% Info)! Habilidades catalogadas: ${sk}.`;
    }

    // Exposição gerada pelo choque
    const expGain = (pActLbl.includes("⚡") || eActLbl.includes("⚡")) ? 4 : 2;
    e.exposureOnPlayer = Math.min(100, (e.exposureOnPlayer || 0) + expGain);

    // Tensão de equipe de sigilo da CPJAUR em lutas prolongadas (Rodada 5+ com ambos feridos)
    let cpjaurInterrupt = "";
    if (!combat.ended && (combat.turn || 0) >= 5 && !e.isSystemDestroyer) {
      const pR = (p.hp || 0) / Math.max(1, p.hpMax || 100);
      const eR = (e.hp || 0) / Math.max(1, e.hpMax || 100);
      if (pR < 0.65 && eR < 0.65 && Math.random() < 0.30) {
        combat.ended = true;
        combat.winner = "enemy_retreat";
        cpjaurInterrupt = "🚨 Sentindo a aproximação da equipe de contenção da CPJAUR, os dois lados romperam contato e recuaram nas sombras!";
        (combat.history = combat.history || []).unshift(cpjaurInterrupt);
      }
    }

    const readingText = clashType === "win" ? "Leitura: Vantagem (+10%)"
      : (clashType === "lose" ? "Leitura: Desvantagem (-8%)" : "Leitura: Empate (±0)");

    const clashCard = {
      cardType: activeSkillSide ? "active-skill" : "clash",
      activeSkillSide,
      activeSkillName,
      round: combat.turn || 1,
      pStatus: healthTag(p.hp, p.hpMax),
      eStatus: healthTag(e.hp, e.hpMax),
      pActLbl,
      eActLbl,
      clashType,
      clashBadge,
      clashScene,
      rivalName: newInfo >= 25 ? rivalName : "Competidor Desconhecido",
      rivalQuote,
      readingText,
      revealMsg,
      cpjaurInterrupt,
      us: { hpDelta: pHealed > 0 ? `+${pHealed}` : (pDmgTaken > 0 ? `-${pDmgTaken}` : "0"), nxDelta: pNxSpent > 0 ? `-${pNxSpent}` : "0", expGain },
      them: { hpDelta: eDmgTaken > 0 ? `-${eDmgTaken}` : "0", nxDelta: eNxSpent > 0 ? `-${eNxSpent}` : "0" }
    };

    combat.lastClashCard = clashCard;
    combat.richLog = combat.richLog || [];
    combat.richLog.unshift(clashCard);
    if (combat.richLog.length > 30) combat.richLog.length = 30;
  }

  // -------------------- 5. RENDERIZAÇÃO HTML DO CARD DE CHOQUE (COMBATE & CRÔNICA) --------------------
  function resolveActiveJuice(skill = null, fallbackLabel = "") {
    const raw = [
      skill?.id || "",
      skill?.name || "",
      skill?.kind || "",
      skill?.type || "",
      skill?.category || "",
      skill?.desc || "",
      fallbackLabel || ""
    ].join(" ").toLowerCase();

    if (/barreira|guarda|escudo|egide|égide|susanoo|dominio|domínio|defesa|reversa|cura|regenera/.test(raw)) {
      return { family: "barrier", label: "Barreira / Aura" };
    }
    if (/sombra|penumbra|fantasma|ocult|furtiv|vazio|fenda|dimensional|espacial|kokusen/.test(raw)) {
      return { family: "shadow", label: "Fenda / Sombra" };
    }
    if (/selo|invoca|ritual|pacto|bankai|genki/.test(raw)) {
      return { family: "seal", label: "Selo / Manifestação" };
    }
    if (/feixe|raio|relampago|relâmpago|sopro|chama|fogo|canhao|canhão|tempestade|kamehameha|overload|energia|ki/.test(raw)) {
      return { family: "beam", label: "Descarga / Energia" };
    }
    if (/corte|estocada|lamina|lâmina|getsuga|haki|perfura|rasga|machado/.test(raw)) {
      return { family: "blade", label: "Corte / Perfuração" };
    }
    return { family: "strike", label: "Impacto / Técnica" };
  }

  function buildClashCardHtml(cc, compact = false) {
    if (!cc) return "";
    const safeText = (value, fallback = "") => escapeHtmlText(readableActionText(value, fallback));
    const clashClass = safeText(cc.clashType, "tie").replace(/[^a-z0-9_-]/gi, "") || "tie";
    const playerHasActive = typeof cc.pActLbl === "string" && cc.pActLbl.startsWith("⚡");
    const enemyHasActive = typeof cc.eActLbl === "string" && cc.eActLbl.startsWith("⚡");
    const activeSkillCard = cc.cardType === "active-skill" || Boolean(cc.activeSkillSide) || playerHasActive || enemyHasActive;
    const activeSideLabel = cc.activeSkillSide === "enemy" || (!cc.activeSkillSide && enemyHasActive && !playerHasActive) ? "Rival"
      : (cc.activeSkillSide === "player" || (!cc.activeSkillSide && playerHasActive && !enemyHasActive) ? "Você" : "Ambos");
    const activeSkillObj = cc.activeSkill && typeof cc.activeSkill === "object" ? cc.activeSkill : null;
    const activeJuice = resolveActiveJuice(activeSkillObj, cc.activeSkillName || cc.pActLbl || cc.eActLbl || "");
    const activeSkillName = cc.activeSkillName
      || (playerHasActive ? cc.pActLbl.replace(/^⚡\s*/, "") : (enemyHasActive ? cc.eActLbl.replace(/^⚡\s*/, "") : ""));
    return `
      <div class="clash-card ${clashClass} ${compact ? "compact" : ""} ${activeSkillCard ? `active-skill-card active-juice-${activeJuice.family}` : ""}">
        <div class="cc-top">
          <span class="cc-badge ${clashClass}">${safeText(cc.clashBadge)}</span>
          <small class="cc-meta">Rodada ${safeText(cc.round, "1")} · Você: <b>${safeText(cc.pStatus, "—")}</b> · Rival: <b>${safeText(cc.eStatus, "—")}</b></small>
        </div>
        <div class="cc-versus">
          <div class="cc-side me"><small>VOCÊ</small><strong>${safeText(cc.pActLbl, "Ação")}</strong></div>
          ${activeSkillCard
            ? `<div class="cc-active-mark" aria-label="Habilidade Ativa">⚡<small>${activeSideLabel}</small></div>`
            : '<div class="cc-arrow">↔</div>'}
          <div class="cc-side foe"><small>${safeText(cc.rivalName, "Rival")}</small><strong>${safeText(cc.eActLbl, "Ação")}</strong></div>
        </div>
        ${activeSkillCard ? `<div class="cc-active-highlight"><strong>Habilidade Ativa</strong><span>${safeText(activeSkillName, "Técnica identificada")}</span></div>` : ""}
        <div class="cc-quote"><b>${safeText(cc.rivalName, "Rival")}:</b> ${safeText(cc.rivalQuote)}</div>
        <div class="cc-scene">${safeText(cc.clashScene)}</div>
        ${cc.cpjaurInterrupt ? `<div class="cc-alert">${safeText(cc.cpjaurInterrupt)}</div>` : ""}
        ${cc.revealMsg ? `<div class="cc-reveal">${safeText(cc.revealMsg)}</div>` : ""}
        <div class="cc-reading">${safeText(cc.readingText)}</div>
        <div class="cc-stats-split">
          <div class="cc-st-col">
            <span class="cc-st-lbl">NÓS</span>
            <span class="rp-chip ${String(cc.us?.hpDelta || "").startsWith("+") ? "heal" : "dmg"}">HP ${safeText(cc.us?.hpDelta, "0")}</span>
            <span class="rp-chip nx">NX ${safeText(cc.us?.nxDelta, "0")}</span>
            <span class="rp-chip warn">Exp. +${safeText(cc.us?.expGain, "0")}%</span>
          </div>
          <div class="cc-st-col">
            <span class="cc-st-lbl">ELES</span>
            <span class="rp-chip dmg">HP ${safeText(cc.them?.hpDelta, "0")}</span>
            ${cc.them?.nxDelta !== "0" ? `<span class="rp-chip nx">NX ${safeText(cc.them?.nxDelta, "0")}</span>` : ""}
          </div>
        </div>
      </div>`;
  }

  function getWarActAndObjective(state) {
    const day = Number(state?.day || 1);
    const total = Number(state?.totalDays || 14);
    const alive = (state?.rivals || []).filter((r) => r.alive && !r.surrendered);
    const allies = alive.filter((r) => r.allied || Number(r.affinity || 0) >= 4);
    const nemeses = alive.filter((r) => !r.allied && (r.betrayed || Number(r.affinity || 0) <= -3));
    const hasDestroyer = alive.some((r) => r.isSystemDestroyer);
    const maxExp = alive.reduce((m, r) => Math.max(m, Number(r.exposureOnPlayer || 0)), 0);
    const knownCount = alive.filter((r) => Number(r.infoKnown || r.info || 0) >= 25).length;

    let actNum = 1, actTitle = "ATO I · RECONHECIMENTO", tone = "cyan";
    if (day >= total) {
      actNum = 4; actTitle = "CLÍMAX · O FEAST"; tone = "gold";
    } else if (day >= 10) {
      actNum = 3; actTitle = "ATO III · CERCO FINAL"; tone = "crimson";
    } else if (day >= 5) {
      actNum = 2; actTitle = "ATO II · CAÇADA & CRISE"; tone = "amber";
    }

    let objective = "";
    if (actNum === 4) {
      objective = "Sobreviva ao confronto decisivo do Feast e reivindique o topo do Lobby.";
    } else if (maxExp >= 65) {
      objective = "Exposição crítica: use Sombra ou Falso Rastro à noite para evitar emboscadas.";
    } else if (hasDestroyer) {
      objective = "Anomalia #8 ativa: evite confrontos despreparado, acumule Info e recursos.";
    } else if (actNum === 1) {
      if (!state?.playerBase) objective = "Monte sua Base em uma área segura para garantir recuperação e defesa.";
      else if (knownCount < Math.min(2, alive.length)) objective = "Investigue rivais para revelar identidades (25%+ Info) e evitar lutas às cegas.";
      else if (!allies.length) objective = "Aproveite encontros no Lobby para firmar 1 aliança antes do Ato II.";
      else objective = "Fortaleça sua ficha e mapeie esconderijos antes da escalada do Dia 5.";
    } else if (actNum === 2) {
      if (nemeses.length) objective = `Um Nêmesis está caçando você — reforce sua Base ou neutralize a ameaça antes do Ato III.`;
      else objective = "Dispute Joias/PvE para ganhar poder real e prepare-se para os colapsos de área.";
    } else {
      const inFeastZone = Array.isArray(state?.feastZones) && state.feastZones.includes(state?.currentZone);
      if (Array.isArray(state?.feastZones) && state.feastZones.length && !state?.feastDominated) {
        objective = inFeastZone
          ? "Domine a área atual do Feast para entrar no Dia 14 com vantagem tática."
          : `Desloque-se para uma área do Feast (${state.feastZones.join(" ou ")}) e preserve HP/Nexus.`;
      } else {
        objective = "Preserve HP, Energia Nexus e Selos de Comando para o Feast do Dia 14.";
      }
    }

    return {
      actNum,
      actTitle,
      tone,
      objective,
      alliesCount: allies.length,
      nemesesCount: nemeses.length,
      maxExposure: maxExp
    };
  }

  return {
    resolveActiveJuice,
    getWarActAndObjective,
    healthTag, logPeriodOpening, buildWarCrossroadsEvent,
    appendNightEchoesAndDawn, getPostureHint, getCombatPostureDisplay,
    prettyActionLabel, enrichTurnResult, buildClashCardHtml
  };
})();
