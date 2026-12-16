window.MVLife = window.MVLife || {};

window.MVLife.ClassActions = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const CLASS_SPECIALS = {
    vanguarda: {
      archetype: "Saber",
      icon: "🛡️",
      actionLabel: "Treinar Estilo",
      short: "+Estilo & Res. Mágica",
      passiveDesc: "Recebe +8 de Defesa contra magia.",
      actionDesc: "Recebe +6 de Poder de Golpe (PG) pelo restante da guerra."
    },
    cacador: {
      archetype: "Archer / Rider",
      icon: "🏹",
      actionLabel: "Disparo à Distância",
      short: "Sniper + Recon Silencioso",
      passiveDesc: "Recebe vantagem de iniciativa nas 2 primeiras rodadas e facilita reconhecimento e fuga.",
      actionDesc: "Revela um rival (+20% de informação) e causa 16% do HP dele sem iniciar duelo."
    },
    sombra: {
      archetype: "Assassin",
      icon: "🗡️",
      actionLabel: "Infiltrar Base",
      short: "Assalto Furtivo",
      passiveDesc: "Recebe vantagem de iniciativa na 1ª rodada; técnicas de furtividade podem ampliá-la.",
      actionDesc: "Tenta invadir um esconderijo: o sucesso causa 22% do HP do rival; se falhar, você perde 8% do próprio HP."
    },
    diplomata: {
      archetype: "Ruler",
      icon: "📜",
      actionLabel: "Selo de Ordem",
      short: "Impor Ordem",
      passiveDesc: "Pode usar ordens para limitar as ações de rivais.",
      actionDesc: "Impede que um rival se mova ou embosque você no próximo ciclo (+15% de informação)."
    },
    berserker: {
      archetype: "Berserker / Avenger",
      icon: "🔥",
      actionLabel: "Selo de Loucura (Combate)",
      short: "+2 ▲▲ (3t) / 2x Mana",
      passiveDesc: "Causa +15% de PG quando seu HP fica abaixo de 50%.",
      actionDesc: "Ativa o Selo de Loucura no combate: +2 de iniciativa por 3 rodadas; seus ataques custam o dobro de Nexus."
    },
    estrategista: {
      archetype: "Núcleo do Lobby",
      icon: "💻",
      actionLabel: "Apagar Registros",
      short: "Limpar Rastro",
      passiveDesc: "Dificulta que a CPJAUR e os rivais rastreiem você.",
      actionDesc: "Oculta sua localização e concede +12% de informação sobre os rivais."
    },
    arcanista: {
      archetype: "Avenger / Ritual",
      icon: "🩸",
      actionLabel: "Ritual de Vingança",
      short: "+2 ▲▲ vs Alvo",
      passiveDesc: "Amplifica o dano com pouco HP e permite marcar um alvo.",
      actionDesc: "Marca um rival e concede +2 de iniciativa contra ele pelo restante da guerra."
    }
  };

  const ORIGIN_SPECIALS = {
    monstro:   { icon: "🐺", label: "Caçada Predatória", desc: "Revela o esconderijo de um rival (+28% de informação) e causa dano se ele estiver na sua zona." },
    humano:    { icon: "🛠️", label: "Forja de Potencial", desc: "Avança a Forja em até 50% por uso. Ao chegar a 100%, cria um item do seu potencial." },
    mago:      { icon: "🔮", label: "Território Mágico", desc: "Marca esta zona e recupera 35% do Nexus. Enquanto estiver ativa, descansar aqui recupera Nexus extra (+20% em descanso normal ou +35% no completo) e concede +10 de Defesa em combate." },
    divindade: { icon: "✨", label: "Milagre Manifesto (MV)", desc: "Uma vez por guerra, escolhe um efeito de nível MV. A Fadiga Divina permanece até completar 100% de descanso." }
  };

  function ensureWarSpecials(state) {
    if (!state.warSpecials) {
      state.warSpecials = {
        humanForgePct: 0,
        humanCrafted: false,
        magicTerritoryZone: null,
        miracleUsed: false,
        divineDebuff: false,
        divineRestPct: 100,
        saberTrainCount: 0,
        madnessSealReady: false,
        vengeanceTargetId: null,
        recordsErasedDay: 0,
        lastClassActDay: 0,
        lastOriginActDay: 0
      };
    }
    return state.warSpecials;
  }

  function getSelos(state) {
    if (state.fighter && typeof state.fighter.systemPoints === "number") return state.fighter.systemPoints;
    if (typeof state.systemPoints === "number") return state.systemPoints;
    return 0;
  }

  function spendSelo(state, reasonLabel) {
    const cur = getSelos(state);
    if (cur <= 0) return false;
    if (state.fighter && typeof state.fighter.systemPoints === "number") state.fighter.systemPoints = cur - 1;
    if (typeof state.systemPoints === "number") state.systemPoints = cur - 1;
    const meta = `Dia ${state.day || 1}`;
    state.chronicle = state.chronicle || [];
    state.chronicle.unshift({
      meta,
      text: `⚡ [ALERTA DE SELO • CPJAUR] Competidor #${state.playerCompNum || 1} (${state.name}) gastou 1 Selo de Comando: ${reasonLabel}! (Restantes: ${cur - 1})`,
      chips: ["Selo de Comando -1", reasonLabel]
    });
    return true;
  }

  function teleportWithSelo(state, targetZoneName) {
    const _freeTp = Boolean(window.MVLife?.SystemEffects?.getWarModifiers?.(state)?.freeTeleport);
    if (!targetZoneName || targetZoneName === state.currentZone) return { ok: false, msg: "Escolha um setor diferente do atual." };
    const zObj = (state.adventureMap || state.mapAreas || []).find((z) => z.name === targetZoneName && !z.collapsed);
    if (!zObj) return { ok: false, msg: "Setor indisponível ou colapsado." };
    if (!spendSelo(state, `Teleporte Instantâneo → ${targetZoneName}`)) {
      return { ok: false, msg: "Sem Selos de Comando disponíveis!" };
    }
    state.currentZone = targetZoneName;
    state.traveledToday = false;
    return { ok: true, msg: `⚡ Teleporte concluído para ${targetZoneName} sem gastar o dia!` };
  }

  function returnToBaseWithSelo(state) {
    if (!state.playerBase?.zone) return { ok: false, msg: "Você ainda não construiu uma Base." };
    const baseZone = state.playerBase.zone;
    if (baseZone === state.currentZone) return { ok: false, msg: "Você já está na sua Base." };
    const zObj = (state.adventureMap || state.mapAreas || []).find((z) => z.name === baseZone && !z.collapsed);
    if (!zObj) return { ok: false, msg: "Sua Base foi engolida pelo colapso da zona." };
    if (!spendSelo(state, `Retorno à Base (${baseZone})`)) {
      return { ok: false, msg: "Sem Selos de Comando disponíveis!" };
    }
    state.currentZone = baseZone;
    state.traveledToday = false;
    return { ok: true, msg: `🏠 Retorno instantâneo à Base em ${baseZone} concluído!` };
  }

  function executeOriginAction(state, miracleChoice = null) {
    const ws = ensureWarSpecials(state);
    const ori = state.originId || "humano";
    const meta = `Dia ${state.day || 1}`;
    const addLog = (text, chips = []) => {
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({ meta, text, chips });
    };

    if (ori === "monstro") {
      const alive = (state.rivals || []).filter((r) => r.alive);
      if (!alive.length) return { ok: false, msg: "Nenhum alvo vivo para caçar." };
      const sameZone = alive.find((r) => r.zone === state.currentZone);
      const target = sameZone || pick(alive);
      target.info = Math.min(100, Math.max(target.info || 0, target.infoKnown || 0) + 28); target.infoKnown = target.info;
      target.hideoutFound = true;
      let extra = "";
      if (sameZone) {
        const dmg = Math.max(8, Math.round((target.fighter || target).hpMax * 0.10));
        (target.fighter || target).hp = Math.max(5, (target.fighter || target).hp - dmg);
        extra = ` Você surpreendeu o rastro na mesma zona (-${dmg} HP no alvo)!`;
      }
      const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(target) : target.name;
      addLog(`🐺 [Caçada Predatória] Seus instintos rastrearam ${lbl} em ${target.zone} (+28% Info, Esconderijo revelado).${extra}`, ["Origem: Monstro", "Rastro Revelado"]);
      ws.lastOriginActDay = state.day || 1;
      return { ok: true };
    }

    if (ori === "humano") {
      if (ws.humanCrafted) return { ok: false, msg: "Você já forjou sua relíquia de Potencial nesta guerra." };
      const gain = Math.min(50, 32 + Math.floor((state.stats?.experiencia || 20) / 5));
      ws.humanForgePct = Math.min(100, (ws.humanForgePct || 0) + gain);
      if (ws.humanForgePct >= 100) {
        ws.humanCrafted = true;
        const pot = state.potential || "B";
        const scaleMap = { C: 7, B: 10, A: 14, S: 18, SS: 22, MV: 26 };
        const pVal = scaleMap[pot] || 10;
        const crafted = {
          id: "it_human_forged_" + Date.now(),
          name: `Artefato Forjado (${state.name} • ${pot})`,
          icon: "🛠️",
          rarity: pot,
          universe: "Engenharia Humana",
          pg: pVal,
          def: Math.round(pVal * 0.5),
          nx: pVal,
          desc: `Forjado em campo pelo talento humano equivalente ao Potencial ${pot} (+${pVal} PG, +${Math.round(pVal * 0.5)} Def, +${pVal} NX).`
        };
        state.acquiredItems = state.acquiredItems || [];
        state.acquiredItems.push(crafted);
        if (state.fighter) {
          state.fighter.pg = (state.fighter.pg || 0) + crafted.pg;
          state.fighter.defense = (state.fighter.defense || 0) + crafted.def;
          state.fighter.nexusMax = (state.fighter.nexusMax || 50) + crafted.nx;
          state.fighter.nexus = Math.min(state.fighter.nexusMax, (state.fighter.nexus || 0) + crafted.nx);
        }
        addLog(`🛠️ [Forja Humana — 100%] Você concluiu seu equipamento assinatura: ${crafted.name}!`, [`Item Rank ${pot}`, `+${pVal} PG`]);
      } else {
        addLog(`🛠️ [Forja de Potencial] Você trabalhou nos planos da sua relíquia (${ws.humanForgePct}% concluído).`, [`Forja ${ws.humanForgePct}%`]);
      }
      ws.lastOriginActDay = state.day || 1;
      return { ok: true };
    }

    if (ori === "mago") {
      ws.magicTerritoryZone = state.currentZone;
      if (state.fighter) {
        const rec = Math.round((state.fighter.nexusMax || 50) * 0.35);
        state.fighter.nexus = Math.min(state.fighter.nexusMax, (state.fighter.nexus || 0) + rec);
      }
      addLog(`🔮 [Território Mágico] Círculos arcanos foram gravados em ${state.currentZone}! Descansar aqui agora regenera +55% mais Nexus e concede +10 Def.`, ["Território Mágico", "Regen NX ▲▲"]);
      ws.lastOriginActDay = state.day || 1;
      return { ok: true };
    }

    if (ori === "divindade") {
      if (ws.miracleUsed) return { ok: false, msg: "Milagre Manifesto já foi usado nesta guerra." };
      if (!miracleChoice) return { ok: false, needMiracleModal: true };
      ws.miracleUsed = true;
      ws.divineDebuff = true;
      ws.divineRestPct = 0;

      if (miracleChoice === "restore" && state.fighter) {
        state.fighter.hp = state.fighter.hpMax;
        state.fighter.nexus = state.fighter.nexusMax;
        addLog(`✨ [MILAGRE MANIFESTO MV • Restauração] Luz primordial restaurou 100% HP e 100% Nexus! (Fadiga Divina ▼ ativa até descansar 100%).`, ["Milagre MV", "Fadiga ▼"]);
      } else if (miracleChoice === "smite") {
        const alive = (state.rivals || []).filter((r) => r.alive);
        const rv = alive.find((r) => r.zone === state.currentZone) || alive[0];
        if (rv) {
          const dmg = Math.max(20, Math.round((rv.fighter || rv).hpMax * 0.42));
          (rv.fighter || rv).hp = Math.max(5, (rv.fighter || rv).hp - dmg);
          const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
          addLog(`✨ [MILAGRE MANIFESTO MV • Julgamento] Um pilar divino atingiu ${lbl} (-${dmg} HP)! (Fadiga Divina ▼ até descansar 100%).`, ["Milagre MV", "Fadiga ▼"]);
        }
      } else if (miracleChoice === "feast") {
        ws.divineFeastBlessing = true;
        addLog(`✨ [MILAGRE MANIFESTO MV • Bênção Absoluta] +2 setinhas ▲▲ garantidas no próximo combate decisivo! (Fadiga Divina ▼ até descansar 100%).`, ["Milagre MV", "+2 ▲▲"]);
      } else {
        (state.rivals || []).filter((r) => r.alive).slice(0, 2).forEach((r) => { r.hideoutFound = true; r.info = Math.min(100, (r.info || 0) + 40); });
        addLog(`✨ [MILAGRE MANIFESTO MV • Onisciência] Sua centelha divina revelou esconderijos e segredos de 2 rivais! (Fadiga Divina ▼ até descansar 100%).`, ["Milagre MV", "Fadiga ▼"]);
      }
      ws.lastOriginActDay = state.day || 1;
      return { ok: true };
    }
    return { ok: false, msg: "Ação de origem indisponível." };
  }

  function onPlayerRestOrDawn(state, isFullRest = false) {
    const ws = ensureWarSpecials(state);
    if (ws.magicTerritoryZone && state.currentZone === ws.magicTerritoryZone && state.fighter) {
      const bonusNx = Math.round((state.fighter.nexusMax || 50) * (isFullRest ? 0.35 : 0.20));
      state.fighter.nexus = Math.min(state.fighter.nexusMax, (state.fighter.nexus || 0) + bonusNx);
    }
    if (ws.divineDebuff) {
      ws.divineRestPct = Math.min(100, (ws.divineRestPct || 0) + (isFullRest ? 50 : 34));
      if (ws.divineRestPct >= 100) {
        ws.divineDebuff = false;
        state.chronicle = state.chronicle || [];
        state.chronicle.unshift({
          meta: `Dia ${state.day || 1}`,
          text: "🌟 [Fadiga Divina Encerrada] Você completou 100% de descanso e recuperou toda sua autoridade divina!",
          chips: ["Fadiga Removida"]
        });
      }
    }
  }

  function executeClassAction(state, targetRivalId = null) {
    const ws = ensureWarSpecials(state);
    const cls = state.classId || "vanguarda";
    const meta = `Dia ${state.day || 1}`;
    const addLog = (text, chips = []) => {
      state.chronicle = state.chronicle || [];
      state.chronicle.unshift({ meta, text, chips });
    };
    const alive = (state.rivals || []).filter((r) => r.alive);
    const pickTarget = () => alive.find((r) => r.id === targetRivalId) || alive.find((r) => r.hideoutFound || (r.info || 0) >= 25) || alive[0];

    if (cls === "vanguarda") {
      ws.saberTrainCount = Math.min(4, (ws.saberTrainCount || 0) + 1);
      if (state.fighter) state.fighter.pg = (state.fighter.pg || 0) + 6;
      addLog(`🛡️ [Saber • Treinar Estilo] Você aprimorou sua esgrima e postura defensiva (+6 PG permanentes nesta guerra • Treino ${ws.saberTrainCount}/4).`, ["Estilo ▲", "+6 PG"]);
    } else if (cls === "cacador") {
      const rv = pickTarget();
      if (!rv) return { ok: false, msg: "Sem alvos vivos." };
      rv.info = Math.min(100, Math.max(rv.info || 0, rv.infoKnown || 0) + 20); rv.infoKnown = rv.info;
      rv.hideoutFound = true;
      let dmgTxt = "";
      if (rv.hpMax || rv.fighter) {
        const dmg = Math.max(10, Math.round((rv.fighter || rv).hpMax * 0.16));
        (rv.fighter || rv).hp = Math.max(5, (rv.fighter || rv).hp - dmg);
        dmgTxt = ` Disparo certeiro à distância causou -${dmg} HP antes mesmo do confronto!`;
      }
      const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
      addLog(`🏹 [Archer • Recon Silencioso & Disparo] Você observou ${lbl} sem fazer barulho (+20% Info).${dmgTxt}`, ["Sniper", "+Info Silenciosa"]);
    } else if (cls === "sombra") {
      const rv = pickTarget();
      if (!rv) return { ok: false, msg: "Sem alvos vivos." };
      const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
      const stealthChance = 0.62 + ((state.stats?.experiencia || 30) / 300);
      if (Math.random() <= stealthChance && rv.fighter) {
        const dmg = Math.max(14, Math.round((rv.fighter || rv).hpMax * 0.22));
        (rv.fighter || rv).hp = Math.max(5, (rv.fighter || rv).hp - dmg);
        addLog(`🗡️ [Assassin • Infiltração Bem-Sucedida!] Você invadiu o abrigo de ${lbl} nas sombras e acertou um golpe crítico (-${dmg} HP) antes de sumir!`, ["Infiltração ✔", `-${dmg} HP`]);
      } else {
        if (state.fighter) state.fighter.hp = Math.max(10, state.fighter.hp - Math.round(state.fighter.hpMax * 0.08));
        addLog(`🗡️ [Assassin • Infiltração Detectada] ${lbl} pressentiu sua presença — você escapou com arranhões leves (-8% HP).`, ["Recuo Furtivo"]);
      }
    } else if (cls === "diplomata") {
      const rv = pickTarget();
      if (!rv) return { ok: false, msg: "Sem alvos vivos." };
      rv.orderLockedDay = (state.day || 1) + 1;
      rv.info = Math.min(100, Math.max(rv.info || 0, rv.infoKnown || 0) + 15); rv.infoKnown = rv.info;
      const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
      addLog(`📜 [Ruler • Selo de Ordem] Você gravou um comando restritivo em ${lbl}: movimento e emboscada travados no próximo ciclo!`, ["Selo de Ordem", "Alvo Travado"]);
    } else if (cls === "berserker") {
      ws.madnessSealReady = true;
      addLog(`🔥 [Berserker • Selo de Loucura] Fúria liberada! Próximo combate com +2 setinhas ▲▲ por 3 rodadas (mas ataques custam 2x Nexus).`, ["Loucura ▲▲", "Custo NX 2x"]);
    } else if (cls === "estrategista") {
      ws.recordsErasedDay = state.day || 1;
      (state.rivals || []).filter((r) => r.alive).forEach((r) => { r.info = Math.min(100, (r.info || 0) + 12); });
      addLog(`💻 [Núcleo do Lobby • Apagar Registros] Você sobrescreveu os logs da CPJAUR: sua localização foi apagada dos sensores inimigos e o fluxo de dados da arena caiu!`, ["Rastro Apagado", "Núcleo do Lobby"]);
    } else if (cls === "arcanista") {
      const rv = pickTarget();
      if (!rv) return { ok: false, msg: "Sem alvos vivos." };
      ws.vengeanceTargetId = rv.id;
      const lbl = window.MVLife?.WarV2?.getCompetitorLabel ? window.MVLife.WarV2.getCompetitorLabel(rv) : rv.name;
      addLog(`🩸 [Avenger • Ritual de Vingança] Ação completa consumida! ${lbl} foi marcado: +2 setinhas ▲▲ garantidas contra esse alvo!`, ["Ritual ▲▲", lbl]);
    }

    ws.lastClassActDay = state.day || 1;
    return { ok: true };
  }

  function prepareCombatModifiers(state, rival) {
    const ws = ensureWarSpecials(state);
    const f = state.fighter;
    if (!f) return [];
    const logs = [];
    if (f._basePgSaved === undefined) { f._basePgSaved = f.pg; f._baseDefSaved = f.defense || 0; }
    let pgMult = 1.0;
    let extraDef = 0;

    if (state.classId === "vanguarda") {
      extraDef += 8;
      logs.push("🛡️ [Saber] Resistência Mágica ativa (+8 Def).");
    } else if (state.classId === "cacador") {
      pgMult += 0.10;
      logs.push("🏹 [Archer] Vantagem de Alcance: +1 setinha ▲ nas 2 primeiras rodadas!");
    } else if (state.classId === "sombra") {
      const hasStealth = [...(state.acquiredPassives || []), ...(state.techniques || [])].some((x) => /sombra|penumbra|shinobi|furtiv|ocult|invis/i.test((x.name || "") + (x.desc || "")));
      pgMult += hasStealth ? 0.20 : 0.10;
      logs.push(`🗡️ [Assassin] Emboscada de 1ª rodada: ${hasStealth ? "+2 setinhas ▲▲ (Ocultamento alto)" : "+1 setinha ▲"}!`);
    } else if (state.classId === "berserker") {
      if (ws.madnessSealReady) {
        pgMult += 0.22;
        f._doubleManaRounds = 3;
        ws.madnessSealReady = false;
        logs.push("🔥 [Selo de Loucura] +2 setinhas ▲▲ por 3 rodadas (ataques consomem 2x Nexus)!");
      }
      if (f.hp / Math.max(1, f.hpMax) < 0.55) {
        pgMult += 0.15;
        logs.push("💢 [Fúria de Vingança] HP baixo eleva seu poder ofensivo (+15% PG)!");
      }
    } else if (state.classId === "arcanista") {
      if (ws.vengeanceTargetId && rival?.id === ws.vengeanceTargetId) {
        pgMult += 0.22;
        logs.push("🩸 [Ritual de Vingança] Alvo marcado encontrado: +2 setinhas ▲▲ ativas!");
      }
      if (f.hp / Math.max(1, f.hpMax) < 0.50) {
        pgMult += 0.12;
        logs.push("🩸 [Vingança Arcana] Pouca vida amplifica sua saída mágica (+12% PG)!");
      }
    }

    if (ws.magicTerritoryZone && state.currentZone === ws.magicTerritoryZone) {
      extraDef += 10;
      logs.push("🔮 [Território Mágico] Lutando em casa (+10 Def mágica).");
    }
    if (ws.divineFeastBlessing) {
      pgMult += 0.22;
      ws.divineFeastBlessing = false;
      logs.push("✨ [Milagre Manifesto MV] +2 setinhas ▲▲ abençoando este combate!");
    }
    if (ws.divineDebuff) {
      pgMult -= 0.10;
      logs.push(`⚠️ [Fadiga Divina] -1 setinha ▼ ativa (Descanso: ${ws.divineRestPct || 0}%/100%).`);
    }

    const t = state.temperament || {};
    const topAlign = Object.entries(t).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0];
    if (topAlign && topAlign[1] >= 6) {
      if (topAlign[0] === "obsessao" && f.hp / Math.max(1, f.hpMax) < 0.6) { pgMult += 0.10; logs.push("🔥 [Alinhamento Obsessão] Determinação extrema (+10% PG)!"); }
      else if (topAlign[0] === "justica") { extraDef += 6; logs.push("⚖️ [Alinhamento Justiça] Postura firme (+6 Def)."); }
      else if (topAlign[0] === "compaixao") { f.hp = Math.min(f.hpMax, f.hp + Math.round(f.hpMax * 0.08)); logs.push("💚 [Alinhamento Compaixão] Fôlego renovado (+8% HP)."); }
      else if (topAlign[0] === "ambicao") { pgMult += 0.07; logs.push("👑 [Alinhamento Ambição] Pressão ofensiva (+7% PG)."); }
    }
    const strongBond = (state.worldBonds || []).find((b) => b.relationType === "amante" || b.relationType === "camarada");
    if (strongBond && state.feastAnnounced) {
      f.hp = Math.min(f.hpMax, f.hp + Math.round(f.hpMax * 0.10));
      logs.push(`💞 [Determinação por ${strongBond.name}] Vínculo fortaleceu sua vontade no Feast (+10% HP)!`);
    }

    f.pg = Math.max(10, Math.round(f._basePgSaved * pgMult));
    f.defense = (f._baseDefSaved || 0) + extraDef;
    return logs;
  }

  function cleanupAfterCombat(state) {
    const f = state.fighter;
    if (!f) return;
    if (f._basePgSaved !== undefined) {
      f.pg = f._basePgSaved;
      f.defense = f._baseDefSaved || 0;
    }
    f._doubleManaRounds = 0;
  }

  function buildWarSpecialsHtml(state) {
    if (!state || state.phase === "cycles" || (state.warPeriod === "dia0" && !state.warTutorialDone)) return "";
    const ws = ensureWarSpecials(state);
    const oriDef = ORIGIN_SPECIALS[state.originId] || ORIGIN_SPECIALS.humano;
    const clsDef = CLASS_SPECIALS[state.classId] || CLASS_SPECIALS.vanguarda;
    const selos = getSelos(state);
    const isNight = state.phase === "adventure_night";
    const openZones = (state.adventureMap || state.mapAreas || []).filter((z) => !z.collapsed && z.name !== state.currentZone);
    const zoneOpts = openZones.map((z) => `<option value="${z.name}">${z.name}</option>`).join("");

    const badges = [];
    if (state.originId === "humano") badges.push(`<span class="ca-pill">🛠️ Forja: ${ws.humanCrafted ? "Concluída ✔" : (ws.humanForgePct + "%")}</span>`);
    if (ws.magicTerritoryZone) badges.push(`<span class="ca-pill">🔮 Território: ${ws.magicTerritoryZone}</span>`);
    if (ws.divineDebuff) badges.push(`<span class="ca-pill neg">▼ Fadiga Divina (Descanso ${ws.divineRestPct}%)</span>`);
    if (ws.vengeanceTargetId) badges.push(`<span class="ca-pill hot">🩸 Alvo de Vingança Marcado (▲▲)</span>`);
    if (ws.saberTrainCount) badges.push(`<span class="ca-pill">🛡️ Estilo +${ws.saberTrainCount * 6} PG</span>`);

    const oriBtnDisabled = (state.originId === "divindade" && ws.miracleUsed) || (state.originId === "humano" && ws.humanCrafted);
    const isNightClassAct = state.classId === "sombra" || state.classId === "arcanista";
    const isCombatOnlyClassAct = state.classId === "berserker";

    const originBox = !isNight ? `
          <div class="ca-box">
            <div class="ca-title">${oriDef.icon} Origem (Consome Manhã): ${oriDef.label}</div>
            <p>${oriDef.desc}</p>
            <button type="button" class="btn btn-purple" id="btn-war-origin-act" ${oriBtnDisabled ? "disabled" : ""}>${oriDef.icon} Usar ${oriDef.label}</button>
          </div>` : `
          <div class="ca-box"><div class="ca-title">${oriDef.icon} Origem: ${oriDef.label}</div><p style="color:#64748b;">Ações de Origem (Forja, Território, Caçada, Milagre) só podem ser realizadas durante a <b>Manhã</b>.</p></div>`;

    const classBox = isCombatOnlyClassAct ? `
          <div class="ca-box">
            <div class="ca-title">🔥 Classe (Berserker): Selo de Loucura</div>
            <p>Ative o <b>Selo de Loucura</b> diretamente <b>dentro do Combate</b> (+2 setinhas ▲▲ por 3 rodadas, gastando 2× Nexus nos ataques).</p>
          </div>`
      : ((isNight && isNightClassAct) || (!isNight && !isNightClassAct)) ? `
          <div class="ca-box">
            <div class="ca-title">${clsDef.icon} Classe (${clsDef.archetype} • Consome ${isNight ? "Noite" : "Manhã"}): ${clsDef.actionLabel}</div>
            <p>${clsDef.passiveDesc}<br/><span style="color:#86efac;">Ação:</span> ${clsDef.actionDesc}</p>
            <button type="button" class="btn btn-cyan" id="btn-war-class-act">${clsDef.icon} ${clsDef.actionLabel}</button>
          </div>` : `
          <div class="ca-box"><div class="ca-title">${clsDef.icon} Classe: ${clsDef.actionLabel}</div><p style="color:#64748b;">Disponível apenas durante a <b>${isNightClassAct ? "Noite" : "Manhã"}</b>.</p></div>`;

    return `
      <div class="ca-panel">
        <div class="ca-head">
          <strong>⚡ AÇÕES DE ORIGEM, CLASSE &amp; SELOS DE COMANDO</strong>
          <small style="color:var(--gold);">Selos de Comando: <b>${selos}</b></small>
        </div>
        ${badges.length ? `<div class="ca-badges">${badges.join("")}</div>` : ""}
        <div class="ca-grid">${originBox}${classBox}</div>
        <div class="ca-selo-bar">
          <span style="font-size:11px;color:var(--gold);font-weight:700;">⚡ Movimento por Selo de Comando (Instantâneo • Avisa a arena):</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;">
            <select id="sel-selo-tp" class="ca-sel">${zoneOpts || '<option value="">Sem zonas</option>'}</select>
            <button type="button" class="btn" id="btn-selo-tp" ${selos <= 0 || !openZones.length ? "disabled" : ""}>⚡ Teleportar (1 Selo)</button>
            ${state.playerBase?.zone ? `<button type="button" class="btn btn-green" id="btn-selo-base" ${selos <= 0 || state.playerBase.zone === state.currentZone ? "disabled" : ""}>🏠 Voltar p/ Base em ${state.playerBase.zone} (1 Selo)</button>` : ""}
          </div>
        </div>
      </div>`;
  }

  return {
    CLASS_SPECIALS, ORIGIN_SPECIALS, ensureWarSpecials, getSelos, spendSelo,
    teleportWithSelo, returnToBaseWithSelo, executeOriginAction, executeClassAction,
    onPlayerRestOrDawn, prepareCombatModifiers, cleanupAfterCombat, buildWarSpecialsHtml
  };
})();
