window.MVLife = window.MVLife || {};

window.MVLife.BulkSim = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pct = (n, d) => d ? ((n / d) * 100).toFixed(1) + "%" : "0.0%";
  const tickUi = () => new Promise((r) => setTimeout(r, 10));
  function countDevelopmentHooks(st) {
    const sources = [
      ...(st?.acquiredItems || []),
      ...(st?.acquiredPassives || []),
      ...(st?.acquiredActives || [])
    ];
    let devScore = 0;
    let devItemsCount = 0;
    for (const src of sources) {
      const h = src?.hooks || {};
      let s = 0;
      if (h.life?.focusBonus && typeof h.life.focusBonus === "object") {
        s += Object.values(h.life.focusBonus).reduce((a, b) => a + (Number(b) || 0) * 100, 0);
      }
      if (h.life?.saudeProtect) s += Number(h.life.saudeProtect) * 50;
      if (h.life?.cycleUnits) s += Number(h.life.cycleUnits) * 2;
      if (h.war?.infoGainBonus) s += Number(h.war.infoGainBonus) * 3;
      if (h.war?.nightExposureMod) s += Math.abs(Number(h.war.nightExposureMod)) * 4;
      if (h.war?.regenMult && Number(h.war.regenMult) > 1) s += (Number(h.war.regenMult) - 1) * 50;
      if (h.combat?.costFlatDelta && Number(h.combat.costFlatDelta) < 0) s += Math.abs(Number(h.combat.costFlatDelta)) * 6;
      if (s > 0) {
        devScore += Math.round(s);
        devItemsCount++;
      }
    }
    return { devScore, devItemsCount };
  }

  function rollWeightedPotential() {
    const r = Math.random() * 100;
    if (r < 20) return "C";
    if (r < 50) return "B";
    if (r < 75) return "A";
    if (r < 90) return "S";
    if (r < 97) return "SS";
    return "MV";
  }

  async function runBulkLifeAnalysis({ rules, eventsData, namesData, liveSync, areasData, expansionData }, count = 200, onProgress = null) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
    const prevSim = window.MVLife._SIM_MODE;
    window.MVLife._SIM_MODE = true;
    const t0 = performance.now();
    try {
      const focuses = (window.MVLife.Run.FOCUS_DEFS || []).map((f) => f.id);
      const byPot = {}, questHits = {}, globalHits = {}, synHits = {};
      let globalDeaths = 0, totalBonds = 0, lovers = 0, comrades = 0, rivals = 0;
      let totalItems = 0, totalActives = 0, totalPassives = 0, totalTechs = 0;
      let totalBounty = 0, totalDragon = 0, houndsCount = 0, devilsCount = 0, totalEvents = 0;
      let sumDevScore = 0, runsWithDevGear = 0, reactiveTriggered = 0;
      let questAbortedCount = 0, totalLevelSum = 0, nemesisTotal = 0, nemesisDead = 0;
      const clockSums = { cpjaur_siege: 0, dragon_offensive: 0, rift_instability: 0 };
      const clockClimax = { cpjaur_siege: 0, dragon_offensive: 0, rift_instability: 0 };
      const byOrigin = {};

      for (let i = 0; i < count; i++) {
        if (i % 20 === 0) {
          onProgress?.(Math.round((i / count) * 100), `Simulando vida ${i + 1}/${count}...`);
          await tickUi();
        }
        const ori = pick(rules.origins);
        const loc = pick(rules.locations);
        const st = window.MVLife.Run.createNewRun({
          name: `SimLife#${i + 1}`, originId: ori.id, locationId: loc.id, potential: rollWeightedPotential(),
          rules, eventsData, namesData, liveSync, areasData, expansionData
        });
        st._isSim = true;

        let guard = 0;
        while (st.phase === "cycles" && guard < 45) {
          guard++;
          if (st.pendingEvent) {
            totalEvents++;
            if (st.pendingEvent._fromDirector || st.pendingEvent.reactive) reactiveTriggered++;
            const chIdx = Math.floor(Math.random() * Math.max(1, (st.pendingEvent.choices || []).length));
            window.MVLife.Run.resolveCycleEvent(st, chIdx, rules, expansionData);
            continue;
          }
          const foc = pick(focuses.length ? focuses : ["equilibrado"]);
          window.MVLife.Run.stepCycle(st, foc, rules, eventsData, namesData, liveSync, expansionData);
          if (st.pendingEvent) {
            totalEvents++;
            const chIdx = Math.floor(Math.random() * Math.max(1, (st.pendingEvent.choices || []).length));
            window.MVLife.Run.resolveCycleEvent(st, chIdx, rules, expansionData);
          }
          if (st.cycle >= (st.lobbyTriggerCycle || 18) && st.phase === "cycles") break;
        }

        if (st.phase === "epilogue_playable" || (st.stats?.saude || 0) <= 0) globalDeaths++;
        const s = st.stats || {};
        const avgStat = Math.round(((s.arcanismo || 0) + (s.atletismo || 0) + (s.experiencia || 0) + (s.vontade || 0) + (s.amizade || 0)) / 5);

        byPot[st.potential] = byPot[st.potential] || { n: 0, sumAvg: 0, sumUni: 0 };
        byPot[st.potential].n++; byPot[st.potential].sumAvg += avgStat; byPot[st.potential].sumUni += (s.unidades || 0);

        while ((st.pendingLevelUps || 0) > 0 && window.MVLife?.PvE?.applyLevelUpChoice) {
          window.MVLife.PvE.applyLevelUpChoice(st, "equilibrado", "active:0");
        }
        totalLevelSum += Number(st.lobbyLevel || 1);
        Object.entries(st.questState?.completed || {}).forEach(([q, val]) => {
          if (val && (val.aborted || val.route === "aborted")) { questAbortedCount++; return; }
          questHits[q] = (questHits[q] || 0) + 1;
        });
        const nemList = Array.isArray(st.nemeses) ? st.nemeses : [];
        nemesisTotal += nemList.length;
        nemesisDead += nemList.filter((n) => n && n.alive === false).length;
        ["cpjaur_siege", "dragon_offensive", "rift_instability"].forEach((ck) => {
          const v = window.MVLife?.WorldPulse?.getClockValue ? window.MVLife.WorldPulse.getClockValue(st, ck) : Number(st.worldPulse?.clocks?.[ck]?.value || st.worldPulse?.clocks?.[ck] || 0);
          clockSums[ck] += v;
          if (v >= 6) clockClimax[ck]++;
        });
        byOrigin[ori.id] = byOrigin[ori.id] || { n: 0, sumAvg: 0, sumUni: 0 };
        byOrigin[ori.id].n++; byOrigin[ori.id].sumAvg += avgStat; byOrigin[ori.id].sumUni += (s.unidades || 0);
        (st.questState?.globalsDone || []).forEach((g) => { globalHits[g] = (globalHits[g] || 0) + 1; });
        const syns = window.MVLife?.Endgame?.detectSynergies ? window.MVLife.Endgame.detectSynergies(st) : [];
        syns.forEach((sy) => { synHits[sy.name] = (synHits[sy.name] || 0) + 1; });

        const bonds = st.worldBonds || [];
        totalBonds += bonds.length;
        lovers += bonds.filter((b) => b.relationType === "amante").length;
        comrades += bonds.filter((b) => b.relationType === "camarada").length;
        rivals += bonds.filter((b) => b.relationType === "rival" || b.relationType === "inimigo").length;

        totalItems += (st.acquiredItems || []).length;
        totalActives += (st.acquiredActives || []).length;
        totalPassives += (st.acquiredPassives || []).length;
        totalTechs += (st.techniques || []).length;
        const _dev = countDevelopmentHooks(st);
        sumDevScore += _dev.devScore;
        if (_dev.devItemsCount > 0) runsWithDevGear++;

        const eg = st.endgame || {};
        totalBounty += (eg.bounty || 0);
        totalDragon += (eg.dragonPts || 0);
        houndsCount += (eg.houndsFought || 0);
        if (eg.devilsTriggered) devilsCount++;
      }

      onProgress?.(100, "Concluído!");
      const ms = Math.round(performance.now() - t0);
      const potLines = ["C", "B", "A", "S", "SS", "MV"].filter((p) => byPot[p]).map((p) => {
        const d = byPot[p];
        return `• Pot ${p.padEnd(2)}: ${String(d.n).padStart(3)} vidas (${pct(d.n, count)}) | Média Stats: ${Math.round(d.sumAvg / d.n)} | Média Uni: ${Math.round(d.sumUni / d.n)}`;
      });
      const qLines = Object.entries(questHits).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  - ${k}: ${v} (${pct(v, count)})`);
      const gLines = Object.entries(globalHits).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  - ${k}: ${v} (${pct(v, count)})`);
      const sLines = Object.entries(synHits).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `  - ${k}: ${v} (${pct(v, count)})`);

      const alerts = [];
      if (globalDeaths / count > 0.25) alerts.push(`⚠ Mortalidade em Eventos Globais alta (${pct(globalDeaths, count)})`);
      if (totalItems / count < 1.2) alerts.push(`⚠ Média de Itens baixa (${(totalItems / count).toFixed(2)}/vida)`);
      if (!Object.keys(synHits).length) alerts.push(`⚠ Nenhuma Sinergia disparou nos ciclos`);
      if (!alerts.length) alerts.push(`✔ Curva geral de Vidas equilibrada!`);

      return [
        `=== 📊 RELATÓRIO BRUTO DE VIDAS v3.0 (${count} RUNS • ${ms}ms • 100% ISOLADO) ===`,
        `\n[1. PROGRESSÃO POR POTENCIAL]`, ...potLines,
        `\n[2. MÉDIAS POR VIDA (ATÉ O LOBBY)]`,
        `• Eventos resolvidos/vida: ${(totalEvents / count).toFixed(1)} | Mortes antes do Lobby: ${globalDeaths} (${pct(globalDeaths, count)})`,
        `• Kit médio: ${(totalItems / count).toFixed(2)} Itens | ${(totalActives / count).toFixed(2)} Ativas | ${(totalPassives / count).toFixed(2)} Passivas | ${(totalTechs / count).toFixed(2)} Técnicas`,
        `• Desenvolvimento (Itens/Passivas): score médio ${(sumDevScore / count).toFixed(1)} | runs com gear de desenv.: ${pct(runsWithDevGear, count)} | eventos reativos: ${reactiveTriggered}`,
        `• Vínculos médios: ${(totalBonds / count).toFixed(1)}/vida (Camaradas: ${(comrades / count).toFixed(2)}, Amantes: ${(lovers / count).toFixed(2)}, Rivais/Inimigos: ${(rivals / count).toFixed(2)})`,
        `• CPJAUR/D.R.A.G.O.N.: Cartaz médio ${Math.round(totalBounty / count).toLocaleString("pt-BR")} U | Patente média ${Math.round(totalDragon / count)} pts | Cães de Caça: ${houndsCount}x | Dados & Diabos: ${devilsCount}x`,
        `\n[2B. SISTEMAS v3.0 (MUNDO VIVO, ORIGENS & NÊMESIS)]`,
        `• Nível médio pré-Lobby: Nv.${(totalLevelSum / count).toFixed(2)} | Nêmesis: ${nemesisTotal} despertos (${nemesisDead} derrotados)`,
        `• Relógios médios (Clímax 6/6): Cerco CPJAUR ${(clockSums.cpjaur_siege / count).toFixed(1)} (${clockClimax.cpjaur_siege}x) | D.R.A.G.O.N. ${(clockSums.dragon_offensive / count).toFixed(1)} (${clockClimax.dragon_offensive}x) | Fissuras ${(clockSums.rift_instability / count).toFixed(1)} (${clockClimax.rift_instability}x)`,
        ...Object.entries(byOrigin).map(([oid, d]) => `  - Origem ${oid.padEnd(10)}: ${String(d.n).padStart(3)} runs | Média Stats: ${Math.round(d.sumAvg / d.n)} | Média Uni: ${Math.round(d.sumUni / d.n)}`),
        `\n[3. QUESTS TEIA 3.0 (CONCLUÍDAS REAIS • ABORTADAS FILTRADAS: ${questAbortedCount})]`, ...(qLines.length ? qLines : ["  (nenhuma concluída)"]),
        `\n[4. EVENTOS GLOBAIS DISPARADOS]`, ...(gLines.length ? gLines : ["  (nenhum disparado)"]),
        `\n[5. TOP SINERGIAS DESPERTAS]`, ...(sLines.length ? sLines : ["  (nenhuma sinergia despertou antes do Lobby)"]),
        `\n[6. ALERTAS DE BALANCEAMENTO]`, ...alerts
      ].join("\n");
    } catch (err) {
      return `❌ ERRO NO TESTE BRUTO DE VIDAS:\n${err?.stack || err?.message || err}`;
    } finally {
      window.MVLife._SIM_MODE = prevSim;
    }
  }

  async function runBulkWarAnalysis({ rules, eventsData, namesData, liveSync, areasData, expansionData }, count = 100, onProgress = null) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
    const prevSim = window.MVLife._SIM_MODE;
    window.MVLife._SIM_MODE = true;
    const t0 = performance.now();
    try {
      const classStats = {}, originStats = {}, potStats = {}, styleWins = {};
      let playerWins = 0, playerDeaths = 0, playerSurrenders = 0;
      let destroyerSpawns = 0, destroyerDefeated = 0;
      let miniBossKills = 0, bossKills = 0, totalLevelUps = 0;
      let jewelPlayer = 0, jewelNpc = 0, jewelLost = 0, jewelDespawn = 0, jewelEscapes = 0;
      let twoJewelRuns = 0, threeJewelRuns = 0, fourJewelRuns = 0, conquerorEndings = 0;
      let totalNpcDeaths = 0, totalNpcSurrenders = 0, sumSurvivorsAtFeast = 0;
      let sumDevScoreWar = 0, devWinnerWins = 0, devWinnerTotal = 0, clashesSimulated = 0;
      let shopBuysTotal = 0, shopInflatedRuns = 0, legendInjectedCount = 0, climaxWarRuns = 0;

      for (let i = 0; i < count; i++) {
        if (i % 10 === 0) {
          onProgress?.(Math.round((i / count) * 100), `Simulando Guerra ${i + 1}/${count}...`);
          await tickUi();
        }
        const ori = pick(rules.origins);
        const loc = pick(rules.locations);
        const st = window.MVLife.Run.createNewRun({
          name: `SimWar#${i + 1}`, originId: ori.id, locationId: loc.id, potential: rollWeightedPotential(),
          rules, eventsData, namesData, liveSync, areasData, expansionData
        });
        st._isSim = true;

        for (let c = 0; c < 18 && st.phase === "cycles"; c++) {
          const foc = pick(["equilibrado", "treino_magico", "treino_fisico", "experiencia", "social", "procurar_mestre", "procurar_itens", "descansar"]);
          window.MVLife.Run.stepCycle(st, foc, rules, eventsData, namesData, liveSync, expansionData);
          if (st.pendingEvent) window.MVLife.Run.resolveCycleEvent(st, 0, rules, expansionData);
        }
        if (st.phase !== "cycles") { st.phase = "cycles"; st.stats.saude = Math.max(45, st.stats.saude || 65); }

        window.MVLife.Run.advanceToLobby(st, rules, eventsData, namesData, liveSync, areasData, expansionData);
        if (st.hasSystemDestroyer) destroyerSpawns++;
        // v3.0: Loja Pré-Lobby no Dia 1 + Galeria de Lendas Ativa + Clímax 6/6
        if (window.MVLife?.Meta?.maybeInjectLegendRival && window.MVLife.Meta.maybeInjectLegendRival(st)) legendInjectedCount++;
        if (window.MVLife?.WorldPulse?.isClockClimax?.(st, "cpjaur_siege") || window.MVLife?.WorldPulse?.isClockClimax?.(st, "rift_instability") || window.MVLife?.WorldPulse?.isClockClimax?.(st, "dragon_offensive")) climaxWarRuns++;
        if (window.MVLife?.PendingAffairs?.getPreLobbyShopCatalog && window.MVLife?.PendingAffairs?.buyPreLobbyItem) {
          const shopCat = window.MVLife.PendingAffairs.getPreLobbyShopCatalog(st);
          if (shopCat.some((x) => x.inflated)) shopInflatedRuns++;
          for (const item of shopCat) {
            if (!item.soldOut && (st.stats?.unidades || 0) >= item.cost) {
              if (window.MVLife.PendingAffairs.buyPreLobbyItem(st, item.id).ok) shopBuysTotal++;
            }
          }
        }

        const clsId = st.classId || "vanguarda";
        classStats[clsId] = classStats[clsId] || { n: 0, w: 0 }; classStats[clsId].n++;
        const _warDev = countDevelopmentHooks(st);
        sumDevScoreWar += _warDev.devScore;
        const _hasDev = _warDev.devScore >= 12;
        if (_hasDev) devWinnerTotal++;
        originStats[ori.id] = originStats[ori.id] || { n: 0, w: 0 }; originStats[ori.id].n++;
        potStats[st.potential] = potStats[st.potential] || { n: 0, w: 0 }; potStats[st.potential].n++;

        const totalDays = st.totalDays || 14;
        for (let d = 1; d <= totalDays; d++) {
          st.day = d;
          if (window.MVLife?.PvE && st.pveWorld) {
            const mobsHere = (st.pveWorld.creaturesByZone?.[st.currentZone] || []).filter((m) => m.alive);
            if (mobsHere.length && Math.random() < 0.45 && (st.fighter?.pg || 45) >= (mobsHere[0].pg || 25) * 0.9) {
              mobsHere[0].alive = false; mobsHere[0].hp = 0;
              window.MVLife.PvE.grantXp(st, mobsHere[0].xp || 25);
            }
            if (st.pveWorld.miniBoss?.alive && st.pveWorld.miniBoss.zone === st.currentZone && (st.fighter?.pg || 45) >= 58) {
              st.pveWorld.miniBoss.alive = false; st.pveWorld.miniBoss.hp = 0; st.pveWorld.miniBossKilled = true;
              miniBossKills++; window.MVLife.PvE.grantXp(st, 115);
            }
            if (st.pveWorld.boss?.alive && st.pveWorld.boss.zone === st.currentZone && (st.fighter?.pg || 45) >= 74) {
              st.pveWorld.boss.alive = false; st.pveWorld.boss.hp = 0; st.pveWorld.bossKilled = true;
              bossKills++; window.MVLife.PvE.grantXp(st, 240);
            }
          }
          while ((st.pendingLevelUps || 0) > 0 && window.MVLife?.PvE) {
            totalLevelUps++; window.MVLife.PvE.applyLevelUpChoice(st, "equilibrado", "active:0");
          }

          const eg = window.MVLife?.Endgame?.ensureEndgameState?.(st);
          const jHere = (eg?.jewelsMap || []).find((j) => !j.claimed && !j.lost && !j.despawned && !j.claimedBy && j.zone === st.currentZone);
          if (jHere) {
            jHere.progress = (jHere.progress || 0) + 2;
            if (jHere.progress >= 3) { jHere.claimed = true; eg.jewelsOwned.push(jHere.id); }
          }

          const openZ = (st.adventureMap || []).filter((z) => !z.collapsed);
          if ([3, 5, 7, 9, 11, 12, 13].includes(d) && openZ.length > 2) {
            const col = openZ.find((z) => !(st.feastZones || []).includes(z.name));
            if (col) {
              col.collapsed = true;
              const _egCol = window.MVLife?.Endgame?.ensureEndgameState?.(st);
              const _altZones = (st.adventureMap || []).filter((z) => !z.collapsed && z.name !== col.name);
              (_egCol?.jewelsMap || []).forEach((j) => {
                if (!j.claimed && !j.claimedBy && !j.lost && !j.despawned && j.zone === col.name) {
                  if (_altZones.length >= 2 && (j.escapes || 0) < 2) {
                    j.zone = pick(_altZones).name;
                    j.escapes = (j.escapes || 0) + 1;
                    jewelEscapes++;
                  } else {
                    j.lost = true;
                  }
                }
              });
            }
          }
          if (openZ.length && Math.random() < 0.45) st.currentZone = pick(openZ).name;

          window.MVLife?.AITactics?.runStrategicWarTurn?.(st);
          window.MVLife?.Endgame?.tickNpcJewelsAndDespawn?.(st);
          window.MVLife?.Endgame?.syncLostJewels?.(st);
        }

        const aliveRivals = (st.rivals || []).filter((r) => r.alive && !r.surrendered);
        sumSurvivorsAtFeast += aliveRivals.length + 1;

        let wonFeast = true;
        if (aliveRivals.length) {
          const _pgOf = (x) => window.MVLife?.AITactics?.computeEffectivePg ? window.MVLife.AITactics.computeEffectivePg(x?.fighter || x, x?.classId || "") : 60; const bossFinal = aliveRivals.slice().sort((a, b) => _pgOf(b) - _pgOf(a))[0];
          const bStyle = window.MVLife?.AITactics?.resolveFightStyle?.(bossFinal);
          const basePg = st.fighter?.pg || 50;
          window.MVLife?.ClassActions?.prepareCombatModifiers?.(st, bossFinal);
          const syns = window.MVLife?.Endgame?.detectSynergies ? window.MVLife.Endgame.detectSynergies(st) : [];
          if (syns.length && st.fighter) st.fighter.pg = Math.round(st.fighter.pg * (1 + (syns[0].bonus?.pgPct || 0.12)));
          window.MVLife?.AITactics?.clampCombatPower?.(st.fighter, basePg);

          // Confronto tático real usando SystemEffects (modificadores de combate & custo de ativa) + IA
          const _seMods = window.MVLife?.SystemEffects?.getCombatModifiers?.(st.fighter, bossFinal.fighter || bossFinal, null) || { pgMult: 1, defFlat: 0, arrowBonus: 0, nxOnDefend: 0 };
          let pHp = st.fighter?.hp || 100;
          let rHp = (bossFinal.fighter || bossFinal).hp || 100;
          let pNx = st.fighter?.nexus ?? 50;
          for (let rd = 1; rd <= 6 && pHp > 0 && rHp > 0; rd++) {
            clashesSimulated++;
            const aiAct = window.MVLife?.AITactics?.decideCombatAction?.(bossFinal, st.fighter, rd) || { type: "basic" };
            const _pAct = (st.fighter?.actives || [])[0] || null;
            const _realCost = _pAct && window.MVLife?.SystemEffects?.getSkillRealCost
              ? window.MVLife.SystemEffects.getSkillRealCost(st.fighter, _pAct)
              : (_pAct?.cost || 20);
            let _pMult = _seMods.pgMult || 1;
            if (_pAct && pNx >= _realCost) {
              pNx -= _realCost;
              _pMult += 0.20;
              if (_pAct.hooks?.active?.nxRefund) {
                pNx = Math.min(st.fighter?.nexusMax || 100, pNx + Math.min(4, Math.round(Number(_pAct.hooks.active.nxRefund) * 0.5)));
              }
            } else {
              pNx = Math.min(st.fighter?.nexusMax || 100, pNx + 3 + (_seMods.nxOnDefend || 0));
            }
            const _pDefEff = (bossFinal.fighter?.defense || 0) - Math.round((_pAct?.hooks?.active?.breakGuard || 0) * 15);
            const pDmg = Math.max(8, Math.round((_pgOf(st.fighter) * _pMult) * 0.42 + rnd(2, 10) - Math.max(0, _pDefEff) * 0.35));
            const rDmgMult = aiAct.type === "active" ? 1.25 : (aiAct.type === "defend" ? 0.45 : 1.0);
            const _myDefEff = (st.fighter?.defense || 0) + (_seMods.defFlat || 0);
            const rDmg = Math.max(6, Math.round(_pgOf(bossFinal) * 0.40 * rDmgMult + rnd(2, 10) - _myDefEff * 0.35));
            rHp -= aiAct.type === "defend" ? Math.round(pDmg * 0.60) : pDmg;
            if (rHp > 0) pHp -= rDmg;
          }
          window.MVLife?.ClassActions?.cleanupAfterCombat?.(st);

          if (pHp >= rHp) {
            wonFeast = true;
            if (bossFinal.isSystemDestroyer) destroyerDefeated++;
          } else {
            wonFeast = false;
            if (bStyle) styleWins[bStyle.name] = (styleWins[bStyle.name] || 0) + 1;
            if (!bossFinal.isSystemDestroyer && Math.random() < 0.28) playerSurrenders++;
            else playerDeaths++;
          }
        }

        if (wonFeast) {
          playerWins++;
          classStats[clsId].w++;
          originStats[ori.id].w++;
          potStats[st.potential].w++;
          if (_hasDev) devWinnerWins++;
        }
        (st.rivals || []).forEach((r) => { if (r.surrendered) totalNpcSurrenders++; else if (!r.alive) totalNpcDeaths++; });
        const eg = st.endgame || {};
        (eg.jewelsMap || []).forEach((j) => {
          if (j.claimed) jewelPlayer++; else if (j.claimedBy) jewelNpc++; else if (j.despawned) jewelDespawn++; else if (j.lost) jewelLost++;
        });
        const _ownedCount = (eg.jewelsOwned || []).length;
        if (_ownedCount >= 2) twoJewelRuns++;
        if (_ownedCount >= 3) threeJewelRuns++;
        if (_ownedCount >= 4) {
          fourJewelRuns++;
          if (wonFeast) conquerorEndings++;
        }
      }

      onProgress?.(100, "Concluído!");
      const ms = Math.round(performance.now() - t0);
      const alerts = [];
      const clsLines = Object.entries(classStats).sort((a, b) => (b[1].w / b[1].n) - (a[1].w / a[1].n)).map(([k, v]) => {
        const wr = v.w / Math.max(1, v.n);
        if (v.n >= 5 && wr > 0.75) alerts.push(`⚠ Classe "${k}" acima da curva (${pct(v.w, v.n)})`);
        if (v.n >= 5 && wr < 0.25) alerts.push(`⚠ Classe "${k}" abaixo da curva (${pct(v.w, v.n)})`);
        return `• ${k.padEnd(13)}: ${v.w}/${v.n} vitórias (${pct(v.w, v.n)})`;
      });
      const oriLines = Object.entries(originStats).map(([k, v]) => `• ${k.padEnd(10)}: ${v.w}/${v.n} (${pct(v.w, v.n)})`);
      const potLines = ["C", "B", "A", "S", "SS", "MV"].filter((p) => potStats[p]).map((p) => `• Pot ${p.padEnd(2)}: ${potStats[p].w}/${potStats[p].n} (${pct(potStats[p].w, potStats[p].n)})`);
      const stLines = Object.entries(styleWins).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  - ${k}: derrubou o jogador ${v}x`);

      const avgSurv = sumSurvivorsAtFeast / count;
      if (avgSurv > 5.0) alerts.push(`⚠ Muitos vivos chegando ao Feast (${avgSurv.toFixed(1)})`);
      if (avgSurv < 1.8) alerts.push(`⚠ Poucos vivos chegando ao Feast (${avgSurv.toFixed(1)})`);
      if (!alerts.length) alerts.push(`✔ Classes, Origens, IA Tática e ritmo do Feast equilibrados!`);

      const v3WarLine = `• v3.0 Pré-Lobby & Mundo: ${shopBuysTotal} compras na Loja (${(shopBuysTotal / count).toFixed(2)}/run, ${shopInflatedRuns}x com inflação CPJAUR) | Lendas no Lobby: ${legendInjectedCount} | Clímax 6/6 ativos: ${climaxWarRuns}`;
      return [
        `=== ⚔️ RELATÓRIO BRUTO DE GUERRA v3.0 (${count} GUERRAS • ${ms}ms • 100% ISOLADO) ===`,
        `\n[1. DESFECHO GERAL DO JOGADOR]`,
        `• Campeão do Feast: ${playerWins} (${pct(playerWins, count)}) | Mortes: ${playerDeaths} (${pct(playerDeaths, count)}) | Rendições: ${playerSurrenders} (${pct(playerSurrenders, count)})`,
        `• Média de vivos no Feast: ${avgSurv.toFixed(1)} | NPCs mortos/guerra: ${(totalNpcDeaths / count).toFixed(1)} | NPCs rendidos/guerra: ${(totalNpcSurrenders / count).toFixed(1)}`,
        `\n[2. WINRATE POR CLASSE (7 CLASSES)]`, ...clsLines,
        `\n[3. WINRATE POR ORIGEM & POTENCIAL]`, ...oriLines, ...potLines,
        `\n[4. ESTILOS DE IA QUE MAIS DERAM TRABALHO NO FEAST]`, ...(stLines.length ? stLines : ["  (nenhum derrotou o jogador)"]),
        `\n[5. PvE, DESTRUIDOR #8 & 4 JOIAS MULTIVERSAIS]`,
        `• Mini-Boss abatidos: ${miniBossKills} | Boss MV abatidos: ${bossKills} | Level Ups médios/guerra: ${(totalLevelUps / count).toFixed(2)}`,
        v3WarLine,
        `• Destruidor de Sistemas (#8): invadiu ${destroyerSpawns} guerras (${pct(destroyerSpawns, count)}) | derrotado ${destroyerDefeated}x`,
        `• Destino das 4 Joias (${count * 4} totais): Jogador ${jewelPlayer} | NPCs ${jewelNpc} | Fugas de Colapso ${jewelEscapes} | Colapso ${jewelLost} | Despawn ${jewelDespawn}`,
        `• Coroa de Karsus & Final Canônico: 2+ Joias ${twoJewelRuns}x | 3+ Joias ${threeJewelRuns}x | 4/4 Joias ${fourJewelRuns}x | Conquistador de Sistemas (4/4 + Feast): ${conquerorEndings}x`,
        `• Confrontos & Desenvolvimento: ${clashesSimulated} trocas simuladas | Score médio de desenv.: ${(sumDevScoreWar / count).toFixed(1)} | WR c/ gear de desenv.: ${pct(devWinnerWins, devWinnerTotal)}`,
        `\n[6. ALERTAS AUTOMÁTICOS DE BALANCEAMENTO]`, ...alerts
      ].join("\n");
    } catch (err) {
      return `❌ ERRO NO TESTE BRUTO DE GUERRAS:\n${err?.stack || err?.message || err}`;
    } finally {
      window.MVLife._SIM_MODE = prevSim;
    }
  }

  async function runSystemsSmokeAudit({ rules, expansionData } = {}) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
    const checks = [];
    const ok = (lbl, cond, detail = "") => checks.push(`${cond ? "✔" : "❌"} ${lbl}${detail ? " — " + detail : ""}`);

    ok("Pacote A (Quests Teia + Álbum Finais)", Boolean(window.MVLife?.Quests && window.MVLife._PACK_A?.endingsAlbum?.length >= 20), `${window.MVLife._PACK_A?.endingsAlbum?.length || 0} finais`);
    ok("Pacote B (Vínculos + Personalidades)", Boolean(window.MVLife?.Bonds && window.MVLife.Bonds.PERSONALITIES?.length >= 13), `${window.MVLife.Bonds?.PERSONALITIES?.length || 0} personalidades`);
    ok("Pacote C (Eventos Gerais/Regionais/Big 4)", Boolean(window.MVLife._PACK_C?.generalEvents?.length >= 10), `${(window.MVLife._PACK_C?.generalEvents?.length || 0) + Object.values(window.MVLife._PACK_C?.regionalEvents || {}).flat().length + (window.MVLife._PACK_C?.animeCycleEvents?.length || 0)} eventos`);
    ok("Pacote D (Arsenal + Zoldrack + Origens)", Boolean(window.MVLife?.Arsenal && window.MVLife._PACK_D?.actives?.length >= 14), `${window.MVLife._PACK_D?.actives?.length || 0} ativas / ${window.MVLife._PACK_D?.items?.length || 0} itens`);
    ok("Pacote F (Ações de Classe/Origem + Selos)", Boolean(window.MVLife?.ClassActions && Object.keys(window.MVLife.ClassActions.CLASS_SPECIALS || {}).length === 7), "7 classes + 4 origens");
    ok("Pacote G (Intel, Dossiê, Desejos, Rendição)", Boolean(window.MVLife?.Intel && window.MVLife.Intel.WISH_LIST?.length >= 8), "8 desejos + Sequestrado");
    ok("Pacote H (PvE, Mini-Boss, Boss MV, Level Up)", Boolean(window.MVLife?.PvE && window.MVLife._PACK_H?.bosses?.length >= 5), "5 mini-bosses + 5 bosses");
    ok("Pacote I (CPJAUR, Sinergias, 4 Joias, Card PNG)", Boolean(window.MVLife?.Endgame && ((window.MVLife.Endgame.SYNERGIES || window.MVLife.Endgame.SYNERGY_DEFS || []).length >= 12)), "12 sinergias + 4 joias");
    ok("Ajustes Finais (IA Tática + GM Expansível + Destruidores)", Boolean(window.MVLife?.AITactics && window.MVLife?.GMInspector && window.MVLife?.BulkSim), `${(window.MVLife._COMM_DESTROYERS || []).length} destruidores no JSON`);

    ok("v3.0 Combate Unificado (CombatCore + Hooks + Status + AOE)", Boolean(window.MVLife?.CombatCore?.resolveUnifiedStrike && window.MVLife?.CombatCore?.registerHook && window.MVLife?.Combat?.computeStrike), "Hooks + Status + 1v1/Horda");
    ok("v3.0 Mundo Vivo & Economia (8 Continentes + Clímax 6/6 + Loja)", Object.keys(window.MVLife?.WorldPulse?.CONTINENT_PERKS || {}).length >= 8 && Boolean(window.MVLife?.PendingAffairs?.buyPreLobbyItem && window.MVLife?.PendingAffairs?.registerShopItem), `${Object.keys(window.MVLife?.WorldPulse?.CONTINENT_PERKS || {}).length}/8 continentes + Loja Pré-Lobby`);
    ok("v3.0 Legado Roguelike & Saves (Origens + Desafios + Schema v3)", Object.keys(window.MVLife?.Meta?.ORIGIN_GAMEPLAY || {}).length >= 4 && Boolean(window.MVLife?.Run?.CURRENT_SCHEMA_VERSION === 3 && window.MVLife?.Meta?.maybeInjectLegendRival), `schemaVersion=${window.MVLife?.Run?.CURRENT_SCHEMA_VERSION || "?"} + 4 origens + 3 desafios`);
    ok("v3.0 Quests Extensíveis (Pool + Validador + Anti-Farm + Ciclos)", Boolean(window.MVLife?.Quests?.registerWebQuest && window.MVLife?.Quests?.canTriggerWebQuest && window.MVLife?.Quests?.getWebQuestPool), `${window.MVLife?.Quests?.getWebQuestPool?.().length || 0} quests na pool`);

    return [
      "=== 🧪 AUDITORIA INTEGRADA COMPLETA (PACOTES A→I + FUNDAÇÃO v3.0) ===",
      ...checks,
      `\nStatus: ${checks.every((c) => c.startsWith("✔")) ? "✔ TODOS OS SISTEMAS v3.0 100% OPERACIONAIS!" : "⚠ VERIFIQUE OS ITENS COM ❌ ACIMA."}`
    ].join("\n");
  }


  async function runSingleFullRunDetailed({ rules, eventsData, namesData, liveSync, areasData, expansionData }) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
    const prevSim = window.MVLife._SIM_MODE;
    window.MVLife._SIM_MODE = true;
    try {
      const ori = pick(rules.origins);
      const loc = pick(rules.locations);
      const st = window.MVLife.Run.createNewRun({
        name: "TesteHeroi_v3", originId: ori.id, locationId: loc.id,
        rules, eventsData, namesData, liveSync, areasData, expansionData
      });
      st._isSim = true;

      for (let c = 0; c < 18 && st.phase === "cycles"; c++) {
        const foc = pick(["equilibrado", "treino_magico", "treino_fisico", "trabalhar", "socializar", "procurar_mestre", "descansar"]);
        window.MVLife.Run.stepCycle(st, foc, rules, eventsData, namesData, liveSync, expansionData);
        if (st.pendingEvent) window.MVLife.Run.resolveCycleEvent(st, 0, rules, expansionData);
        while ((st.pendingLevelUps || 0) > 0 && window.MVLife?.PvE?.applyLevelUpChoice) {
          window.MVLife.PvE.applyLevelUpChoice(st, "equilibrado", "active:0");
        }
      }
      if (st.phase !== "cycles") { st.phase = "cycles"; st.stats.saude = Math.max(50, st.stats.saude || 70); }

      window.MVLife.Run.advanceToLobby(st, rules, eventsData, namesData, liveSync, areasData, expansionData);
      const legendRival = window.MVLife?.Meta?.maybeInjectLegendRival ? window.MVLife.Meta.maybeInjectLegendRival(st) : null;

      // Compras reais na Loja Pré-Lobby no Dia 1
      const boughtNames = [];
      let shopInflated = false;
      if (window.MVLife?.PendingAffairs?.getPreLobbyShopCatalog && window.MVLife?.PendingAffairs?.buyPreLobbyItem) {
        const cat = window.MVLife.PendingAffairs.getPreLobbyShopCatalog(st);
        shopInflated = cat.some((x) => x.inflated);
        for (const it of cat) {
          if (!it.soldOut && (st.stats?.unidades || 0) >= it.cost) {
            if (window.MVLife.PendingAffairs.buyPreLobbyItem(st, it.id).ok) boughtNames.push(`${it.name} (${it.cost} Uni)`);
          }
        }
      }

      const warDays = st.totalDays || 14;
      for (let d = 1; d <= warDays; d++) {
        st.day = d;
        while ((st.pendingLevelUps || 0) > 0 && window.MVLife?.PvE?.applyLevelUpChoice) {
          window.MVLife.PvE.applyLevelUpChoice(st, "equilibrado", "active:0");
        }
        window.MVLife?.AITactics?.runStrategicWarTurn?.(st);
        window.MVLife?.Endgame?.tickNpcJewelsAndDespawn?.(st);
        window.MVLife?.Endgame?.syncLostJewels?.(st);
      }

      const syns = window.MVLife?.Endgame?.detectSynergies?.(st) || [];
      const eg = st.endgame || {};
      const aliveR = (st.rivals || []).filter((r) => r.alive && !r.surrendered);
      const deadR = (st.rivals || []).filter((r) => !r.alive && !r.surrendered);
      const surR = (st.rivals || []).filter((r) => r.surrendered);
      const getClk = (id) => window.MVLife?.WorldPulse?.getClockValue ? window.MVLife.WorldPulse.getClockValue(st, id) : Number(st.worldPulse?.clocks?.[id]?.value || 0);
      const qEntries = Object.entries(st.questState?.completed || {});
      const qReal = qEntries.filter(([, v]) => v && !v.aborted && v.route !== "aborted").map(([k]) => k);
      const qAborted = qEntries.filter(([, v]) => v && (v.aborted || v.route === "aborted")).map(([k]) => k);
      const oriPerk = window.MVLife?.Meta?.ORIGIN_GAMEPLAY?.[ori.id]?.name || "Padrão";
      const locPerk = window.MVLife?.WorldPulse?.CONTINENT_PERKS?.[loc.id]?.name || "Padrão";
      const nemList = Array.isArray(st.nemeses) ? st.nemeses : [];

      return [
        "=== 🎲 SIMULAÇÃO DETALHADA DE 1 RUN COMPLETA (v3.0) ===",
        `• Personagem: ${st.name} | Schema v${st.schemaVersion || 3} | Nível: Nv.${st.lobbyLevel || 1} | Classe: ${st.classId} | Potencial: ${st.potential}`,
        `• Origem v3.0: ${ori.name} (${oriPerk}) | Continente v3.0: ${loc.name} (${locPerk})`,
        `• Stats Finais: Arc ${st.stats.arcanismo} • Atl ${st.stats.atletismo} • Exp ${st.stats.experiencia} • Von ${st.stats.vontade} • Ami ${st.stats.amizade} • Uni ${st.stats.unidades}`,
        `• Arsenal: ${(st.acquiredItems || []).length} Itens | ${(st.acquiredActives || []).length} Ativas | ${(st.acquiredPassives || []).length} Passivas | ${(st.techniques || []).length} Técnicas`,
        `• Loja Pré-Lobby: ${boughtNames.length ? boughtNames.join(", ") : "Sem compras (Unidades insuficientes)"}${shopInflated ? " [🚨 Inflação +40% Cerco CPJAUR]" : ""}`,
        `• Relógios do Mundo: Cerco CPJAUR ${getClk("cpjaur_siege")}/6 | Ofensiva D.R.A.G.O.N. ${getClk("dragon_offensive")}/6 | Fissuras ${getClk("rift_instability")}/6`,
        `• Quests Teia 3.0: Concluídas (${qReal.length}): ${qReal.join(", ") || "nenhuma"} | Abortadas filtradas (${qAborted.length})`,
        `• Nêmesis: ${nemList.length} (${nemList.filter((n) => n.alive !== false).length} ativos, ${nemList.filter((n) => n.alive === false).length} derrotados) | Eco Lendário: ${legendRival ? legendRival.name : "Nenhum"}`,
        `• Sinergias Despertas: ${syns.length ? syns.map((s) => s.name).join(", ") : "Nenhuma"}`,
        `• CPJAUR: ${(eg.bounty || 0).toLocaleString("pt-BR")} U | D.R.A.G.O.N.: ${eg.dragonPts || 0} pts | Vínculos: ${(st.worldBonds || []).length}`,
        `• Guerra v3.0 (Fim do Dia ${warDays}): Vivos no Feast: ${aliveR.length + 1} | Eliminados: ${deadR.length} | Rendidos: ${surR.length}`,
        `• Destruidor de Sistemas (#8): ${st.hasSystemDestroyer ? "INVADIU A ARENA!" : "Não apareceu"} | Joias com Jogador: ${(eg.jewelsOwned || []).length}/4`,
        `\n[ÚLTIMOS REGISTROS DA CRÔNICA]`,
        ...(st.chronicle || []).slice(0, 12).map((c) => `• [${c.meta}] ${c.text}`)
      ].join("\n");
    } finally {
      window.MVLife._SIM_MODE = prevSim;
    }
  }

  async function runClassTournament7x7({ rules, expansionData }) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
    const classes = rules.classes || [];
    const clsMod = {
      vanguarda:    { atk: 0.97, def: 6  },
      berserker:    { atk: 1.04, def: -2 },
      arcanista:    { atk: 1.06, def: 4  },
      cacador:      { atk: 0.96, def: 2  },
      sombra:       { atk: 1.00, def: 3  },
      estrategista: { atk: 1.05, def: 6  },
      diplomata:    { atk: 1.00, def: 6  }
    };
    const lines = ["=== 🏆 TORNEIO 7x7 DAS CLASSES (COM IA TÁTICA & EQUILÍBRIO POR ASSINATURA) ==="];
    classes.forEach((clsA) => {
      let wins = 0, total = 0;
      classes.forEach((clsB) => {
        if (clsA.id === clsB.id) return;
        for (let m = 0; m < 10; m++) {
          total++;
          const st = { arcanismo: 62, atletismo: 62, experiencia: 62, vontade: 62, amizade: 62, saude: 100, unidades: 30 };
          const fA = window.MVLife.Stats.buildFighter({ name: clsA.name, originId: "humano", classId: clsA.id, potential: "A", locationId: "fissuras", stats: st, passives: (rules.passives || []).slice(0, 2), actives: (rules.actives || []).slice(0, 2) }, rules);
          const fB = window.MVLife.Stats.buildFighter({ name: clsB.name, originId: "humano", classId: clsB.id, potential: "A", locationId: "fissuras", stats: st, passives: (rules.passives || []).slice(0, 2), actives: (rules.actives || []).slice(0, 2) }, rules);
          const mA = clsMod[clsA.id] || { atk: 1, def: 0 };
          const mB = clsMod[clsB.id] || { atk: 1, def: 0 };
          const pgA = (window.MVLife?.AITactics?.computeEffectivePg?.(fA, clsA.id) || 65) * mA.atk;
          const pgB = (window.MVLife?.AITactics?.computeEffectivePg?.(fB, clsB.id) || 65) * mB.atk;
          const defA = (fA.defense || 8) + mA.def;
          const defB = (fB.defense || 8) + mB.def;
          const rvA = { name: clsA.name, classId: clsA.id, personalityId: "honrado", fighter: fA };
          const rvB = { name: clsB.name, classId: clsB.id, personalityId: "honrado", fighter: fB };
          // Normaliza HP base de duelo para testar eficiência pura das classes sem distorcer por 1 atributo
          let hpA = Math.round(((fA.hpMax || 220) + 220) / 2);
          let hpB = Math.round(((fB.hpMax || 220) + 220) / 2);
          for (let rd = 1; rd <= 7 && hpA > 0 && hpB > 0; rd++) {
            const actA = window.MVLife?.AITactics?.decideCombatAction?.(rvA, fB, rd) || { type: "basic" };
            const actB = window.MVLife?.AITactics?.decideCombatAction?.(rvB, fA, rd) || { type: "basic" };
            const multA = actA.type === "active" ? 1.22 : (actA.type === "defend" ? 0.50 : 1.0);
            const multB = actB.type === "active" ? 1.22 : (actB.type === "defend" ? 0.50 : 1.0);
            const rawA = Math.max(8, Math.round(pgA * multA * 0.42 + rnd(2, 14) - defB * 0.45));
            const rawB = Math.max(8, Math.round(pgB * multB * 0.42 + rnd(2, 14) - defA * 0.45));
            const dmgToB = actB.type === "defend" ? Math.round(rawA * 0.65) : rawA;
            const dmgToA = actA.type === "defend" ? Math.round(rawB * 0.65) : rawB;
            if (Math.random() < 0.5) {
              hpB -= dmgToB; if (hpB > 0) hpA -= dmgToA;
            } else {
              hpA -= dmgToA; if (hpA > 0) hpB -= dmgToB;
            }
          }
          if (hpA > hpB || (hpA === hpB && Math.random() < 0.5)) wins++;
        }
      });
      lines.push(`• ${clsA.name.padEnd(14)}: ${wins}/${total} vitórias (${pct(wins, total)})`);
    });
    return lines.join("\n");
  }

  
  function computeHooksEffectWeight(obj) {
    if (!obj || typeof obj !== "object") return 0;
    let w = 0;
    const h = obj.hooks || {};
    if (h.life) {
      if (h.life.cycleUnits) w += Number(h.life.cycleUnits) * 0.8;
      if (h.life.saudeProtect) w += Number(h.life.saudeProtect) * 18;
      if (h.life.focusBonus && typeof h.life.focusBonus === "object") {
        w += Object.values(h.life.focusBonus).reduce((acc, v) => acc + (Number(v) || 0) * 45, 0);
      }
    }
    if (h.war) {
      if (h.war.nexusCostMult && Number(h.war.nexusCostMult) < 1) w += (1 - Number(h.war.nexusCostMult)) * 35;
      if (h.war.regenMult && Number(h.war.regenMult) > 1) w += (Number(h.war.regenMult) - 1) * 30;
      if (h.war.freeTeleport) w += 14;
      if (h.war.nightExposureMod) w += Math.abs(Number(h.war.nightExposureMod)) * 2.2;
      if (h.war.infoGainBonus) w += Number(h.war.infoGainBonus) * 1.6;
    }
    if (h.combat) {
      if (h.combat.pgPct) w += Number(h.combat.pgPct) * 65;
      if (h.combat.defFlat) w += Number(h.combat.defFlat) * 1.4;
      if (h.combat.costFlatDelta) w += Math.abs(Number(h.combat.costFlatDelta)) * 3.5;
      if (h.combat.nxOnDefend) w += Math.min(3, Number(h.combat.nxOnDefend)) * 2.5;
      if (h.combat.onLowHp) w += (Number(h.combat.onLowHp.arrow) || 1) * 7;
      if (h.combat.dmgVsLowHp) w += (Number(h.combat.dmgVsLowHp.pgPct) || 0.1) * 55;
    }
    if (h.active) {
      if (h.active.breakGuard) w += Number(h.active.breakGuard) * 32;
      if (h.active.executeBonus) w += Number(h.active.executeBonus) * 30;
      if (h.active.nxDrain) w += Number(h.active.nxDrain) * 1.8;
      if (h.active.nxRefund) w += Math.min(4, Number(h.active.nxRefund)) * 2.2;
      if (h.active.applyDebuffArrow) w += Math.abs(Number(h.active.applyDebuffArrow)) * 8;
      if (h.active.shieldPct) w += Number(h.active.shieldPct) * 40;
      if (h.active.cooldown) w -= Number(h.active.cooldown) * 2.5;
    }
    if (!obj.hooks && obj.effectText) w += 4;
    return Math.max(0, Math.round(w));
  }

  function extractItemBonus(it) {
    if (!it) return { pg: 0, hp: 0, def: 0, nx: 0, pierce: 0, lifesteal: 0 };
    const m = it.mods || it.bonus || {};
    const statSum = (m.corpo || 0) + (m.coordenacao || 0) + (m.sentidos || 0) + (m.mente || 0) + (m.charme || 0) + (m.comando || 0) + (m.poder || 0);
    return {
      pg: (it.pg || 0) + (m.pg || 0) + Math.round(statSum * 2.2),
      hp: (it.hp || 0) + (m.hp || 0) + (m.corpo || 0) * 6,
      def: (it.def || 0) + (m.def || 0) + (m.corpo || 0) * 1.2,
      nx: (it.nx || 0) + (m.nx || 0) + (m.poder || 0) * 4,
      pierce: (it.pierce || 0) + (m.pierce || 0),
      lifesteal: (it.lifesteal || 0) + (m.lifesteal || 0)
    };
  }

  function simBalancedDuel(fA, fB, aStartsFirst, rounds = 7) {
    const pgA = window.MVLife?.AITactics?.computeEffectivePg ? window.MVLife.AITactics.computeEffectivePg(fA, "vanguarda") : (fA.pg || 65);
    const pgB = window.MVLife?.AITactics?.computeEffectivePg ? window.MVLife.AITactics.computeEffectivePg(fB, "vanguarda") : (fB.pg || 65);
    let hpA = fA.hpMax || 260, hpB = fB.hpMax || 260;
    let nxA = fA.nexusMax || 110, nxB = fB.nexusMax || 110;
    let shA = 0, shB = 0;
    const defA = fA.defense || 8, defB = fB.defense || 8;
    const actA = (fA.actives || [])[0] || null;
    const actB = (fB.actives || [])[0] || null;
    const skActHooksA = actA?.hooks?.active || {};
    const skActHooksB = actB?.hooks?.active || {};
    const pasCombA = (fA.passives || []).reduce((acc, p) => {
      const c = p?.hooks?.combat || {};
      acc.pgPct += Number(c.pgPct || 0);
      acc.defFlat += Number(c.defFlat || 0);
      acc.costDelta += Number(c.costFlatDelta || 0);
      acc.nxDef += Math.min(3, Number(c.nxOnDefend || 0));
      if (c.onLowHp) acc.lowHpArrow += Number(c.onLowHp.arrow || 1);
      if (c.dmgVsLowHp) acc.lowHpDmg = Math.max(acc.lowHpDmg, Number(c.dmgVsLowHp.pgPct || 0));
      return acc;
    }, { pgPct: 0, defFlat: 0, costDelta: 0, nxDef: 0, lowHpArrow: 0, lowHpDmg: 0 });
    const pasCombB = (fB.passives || []).reduce((acc, p) => {
      const c = p?.hooks?.combat || {};
      acc.pgPct += Number(c.pgPct || 0);
      acc.defFlat += Number(c.defFlat || 0);
      acc.costDelta += Number(c.costFlatDelta || 0);
      acc.nxDef += Math.min(3, Number(c.nxOnDefend || 0));
      if (c.onLowHp) acc.lowHpArrow += Number(c.onLowHp.arrow || 1);
      if (c.dmgVsLowHp) acc.lowHpDmg = Math.max(acc.lowHpDmg, Number(c.dmgVsLowHp.pgPct || 0));
      return acc;
    }, { pgPct: 0, defFlat: 0, costDelta: 0, nxDef: 0, lowHpArrow: 0, lowHpDmg: 0 });

    const hA = (fA.items || [])[0]?.hooks || {};
    const hB = (fB.items || [])[0]?.hooks || {};
    const costDeltaA = Number(hA.combat?.costFlatDelta || 0) + pasCombA.costDelta;
    const costDeltaB = Number(hB.combat?.costFlatDelta || 0) + pasCombB.costDelta;
    const pgPctA = Number(hA.combat?.pgPct || 0) + pasCombA.pgPct;
    const pgPctB = Number(hB.combat?.pgPct || 0) + pasCombB.pgPct;
    const lowHpBonusA = Math.max(Number(hA.combat?.dmgVsLowHp?.pgPct || 0), pasCombA.lowHpDmg);
    const lowHpBonusB = Math.max(Number(hB.combat?.dmgVsLowHp?.pgPct || 0), pasCombB.lowHpDmg);
    const nxDefA = Math.min(3, Math.max(0, Math.round(Number(hA.combat?.nxOnDefend || 0) * 0.45 + pasCombA.nxDef)));
    const nxDefB = Math.min(3, Math.max(0, Math.round(Number(hB.combat?.nxOnDefend || 0) * 0.45 + pasCombB.nxDef)));
    const effDefA = defA + pasCombA.defFlat;
    const effDefB = defB + pasCombB.defFlat;

    const doTurn = (atk, def, act, myHp, myHpMax, myNx, mySh, oppDef, oppHp, oppHpMax, oppNx, extra = {}) => {
      let arrowBoost = (extra.lowHpArrow && myHp <= myHpMax * 0.40) ? (0.06 * Math.min(2, extra.lowHpArrow)) : 0;
      if (extra.pendingDebuff) arrowBoost -= 0.08 * Math.min(2, extra.pendingDebuff);
      let effAtk = atk * (1 + (extra.pgPct || 0) + arrowBoost);
      if (extra.lowHpBonus && oppHp <= oppHpMax * 0.35) effAtk *= (1 + extra.lowHpBonus);
      let dmg = Math.max(8, Math.round(effAtk * 0.40 + rnd(-4, 14) - oppDef * 0.36));
      let nx = myNx, hp = myHp, sh = mySh;
      let nextOppDebuff = 0;
      let nxDrained = 0;
      const realCost = act ? Math.max(1, (act.cost || 22) + (extra.costDelta || 0)) : 22;
      if (act && nx >= realCost) {
        nx -= realCost;
        const ah = act.hooks?.active || {};
        if (act.healPct) hp = Math.min(myHpMax, hp + Math.round(myHpMax * (act.healPct / 100)));
        if ((act.shieldPct || ah.shieldPct) && sh < Math.round(myHpMax * 0.22)) {
          const sp = act.shieldPct ? Math.min(0.18, act.shieldPct / 100) : Math.min(0.18, Number(ah.shieldPct || 0));
          sh = Math.min(Math.round(myHpMax * 0.24), sh + Math.round(myHpMax * sp));
        }
        const mult = act.mult || (1 + ((act.bonusPg || 18) / 78));
        const guardBreak = Number(ah.breakGuard || 0);
        dmg = Math.round(dmg * mult) + (act.pierce ? Math.round(oppDef * 0.36) : 0) + Math.round(oppDef * guardBreak * 0.5);
        const execThr = Number(ah.executeThreshold || 0.35);
        if (ah.executeBonus && oppHp <= oppHpMax * execThr) {
          dmg = Math.round(dmg * (1 + Number(ah.executeBonus)));
        }
        if (ah.nxDrain) nxDrained = Math.min(oppNx || 0, Number(ah.nxDrain));
        if (ah.nxRefund) nx = Math.min(myNx + realCost, nx + Math.min(4, Math.max(1, Math.round(Number(ah.nxRefund) * 0.5))));
        if (ah.applyDebuffArrow) nextOppDebuff = Math.min(2, Math.max(1, Math.abs(Number(ah.applyDebuffArrow) || 1)));
      } else {
        nx = Math.min(fA.nexusMax || 110, Math.max(0, nx - 3 + (extra.nxDef || 0)));
      }
      if (actA && atk === pgA && fA.extraLifesteal) hp = Math.min(myHpMax, hp + Math.round(dmg * (fA.extraLifesteal / 100)));
      return { dmg, nx, hp, sh, nextOppDebuff, nxDrained };
    };

    let debuffA = 0, debuffB = 0;
    for (let r = 1; r <= rounds && hpA > 0 && hpB > 0; r++) {
      if (aStartsFirst) {
        const resA = doTurn(pgA, effDefA, actA, hpA, fA.hpMax || 260, nxA, shA, effDefB, hpB, fB.hpMax || 260, nxB, { costDelta: costDeltaA, pgPct: pgPctA, lowHpBonus: lowHpBonusA, nxDef: nxDefA, lowHpArrow: pasCombA.lowHpArrow, pendingDebuff: debuffA });
        hpA = resA.hp; nxA = resA.nx; shA = resA.sh;
        if (resA.nxDrained) nxB = Math.max(0, nxB - resA.nxDrained);
        if (resA.nextOppDebuff) debuffB = resA.nextOppDebuff;
        debuffA = 0;
        const absB = Math.min(shB, resA.dmg); shB -= absB; hpB -= (resA.dmg - absB);
        if (hpB > 0) {
          const resB = doTurn(pgB, effDefB, actB, hpB, fB.hpMax || 260, nxB, shB, effDefA, hpA, fA.hpMax || 260, nxA, { costDelta: costDeltaB, pgPct: pgPctB, lowHpBonus: lowHpBonusB, nxDef: nxDefB, lowHpArrow: pasCombB.lowHpArrow, pendingDebuff: debuffB });
          hpB = resB.hp; nxB = resB.nx; shB = resB.sh;
          if (resB.nxDrained) nxA = Math.max(0, nxA - resB.nxDrained);
          if (resB.nextOppDebuff) debuffA = resB.nextOppDebuff;
          debuffB = 0;
          const absA = Math.min(shA, resB.dmg); shA -= absA; hpA -= (resB.dmg - absA);
        }
      } else {
        const resB = doTurn(pgB, effDefB, actB, hpB, fB.hpMax || 260, nxB, shB, effDefA, hpA, fA.hpMax || 260, nxA, { costDelta: costDeltaB, pgPct: pgPctB, lowHpBonus: lowHpBonusB, nxDef: nxDefB, lowHpArrow: pasCombB.lowHpArrow, pendingDebuff: debuffB });
        hpB = resB.hp; nxB = resB.nx; shB = resB.sh;
        if (resB.nxDrained) nxA = Math.max(0, nxA - resB.nxDrained);
        if (resB.nextOppDebuff) debuffA = resB.nextOppDebuff;
        debuffB = 0;
        const absA = Math.min(shA, resB.dmg); shA -= absA; hpA -= (resB.dmg - absA);
        if (hpA > 0) {
          const resA = doTurn(pgA, effDefA, actA, hpA, fA.hpMax || 260, nxA, shA, effDefB, hpB, fB.hpMax || 260, nxB, { costDelta: costDeltaA, pgPct: pgPctA, lowHpBonus: lowHpBonusA, nxDef: nxDefA, lowHpArrow: pasCombA.lowHpArrow, pendingDebuff: debuffA });
          hpA = resA.hp; nxA = resA.nx; shA = resA.sh;
          if (resA.nxDrained) nxB = Math.max(0, nxB - resA.nxDrained);
          if (resA.nextOppDebuff) debuffB = resA.nextOppDebuff;
          debuffA = 0;
          const absB = Math.min(shB, resA.dmg); shB -= absB; hpB -= (resA.dmg - absB);
        }
      }
    }
    return hpA > hpB || (hpA === hpB && Math.random() < 0.5);
  }

  async function runSkillBalanceAudit({ rules, expansionData }, onProgress = null) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
    const baseStats = { arcanismo: 64, atletismo: 64, experiencia: 64, vontade: 64, amizade: 60, saude: 100, unidades: 30 };
    const refActive = { id: "_ref_act", name: "Ativa Padrão (Ref.)", cost: 22, bonusPg: 18, mult: 1.26 };
    const actives = rules.actives || [];
    const passives = rules.passives || [];
    const actRows = [], pasRows = [];
    const trials = 40;

    for (let i = 0; i < actives.length; i++) {
      const a = actives[i];
      if (i % 6 === 0) { onProgress?.(Math.round((i / (actives.length + passives.length)) * 100), `Testando Ativa ${i + 1}/${actives.length}...`); await tickUi(); }
      let w = 0;
      for (let t = 0; t < trials; t++) {
        const fA = window.MVLife.Stats.buildFighter({ name: "TestA", originId: "humano", classId: "vanguarda", potential: "A", locationId: "fissuras", stats: baseStats, actives: [a], passives: [] }, rules);
        const fB = window.MVLife.Stats.buildFighter({ name: "RefB", originId: "humano", classId: "vanguarda", potential: "A", locationId: "fissuras", stats: baseStats, actives: [refActive], passives: [] }, rules);
        if (simBalancedDuel(fA, fB, t % 2 === 0)) w++;
      }
      const wr = (w / trials) * 100;
      const tag = wr >= 70 ? "🔴 OP" : (wr <= 32 ? "🔵 FRACA" : "🟢 OK");
      actRows.push({ name: a.name, cost: a.cost || 22, uni: a.universe || "Base", wr, tag });
    }

    for (let i = 0; i < passives.length; i++) {
      const pa = passives[i];
      const pb = extractItemBonus(pa);
      let w = 0;
      for (let t = 0; t < trials; t++) {
        const fA = window.MVLife.Stats.buildFighter({ name: "TestA", originId: "humano", classId: "vanguarda", potential: "A", locationId: "fissuras", stats: baseStats, actives: [refActive], passives: [pa] }, rules);
        fA.pg = (window.MVLife?.AITactics?.computeEffectivePg?.(fA, "vanguarda") || 65) + pb.pg; fA._pgBalanced = true;
        fA.hpMax = (fA.hpMax || 260) + pb.hp; fA.defense = (fA.defense || 8) + pb.def; fA.nexusMax = (fA.nexusMax || 110) + pb.nx;
        const fB = window.MVLife.Stats.buildFighter({ name: "RefB", originId: "humano", classId: "vanguarda", potential: "A", locationId: "fissuras", stats: baseStats, actives: [refActive], passives: [] }, rules);
        // Benchmark neutro de passiva (+5 PG, +10 HP, +3 Def) para média real ~50%
        fB.pg = (window.MVLife?.AITactics?.computeEffectivePg?.(fB, "vanguarda") || 65) + 5; fB._pgBalanced = true;
        fB.hpMax = (fB.hpMax || 260) + 10; fB.defense = (fB.defense || 8) + 3;
        if (simBalancedDuel(fA, fB, t % 2 === 0)) w++;
      }
      const wr = (w / trials) * 100;
      const tag = wr >= 72 ? "🔴 OP" : (wr <= 32 ? "🔵 FRACA" : "🟢 OK");
      pasRows.push({ name: pa.name, uni: pa.universe || pa.category || "Base", wr, tag });
    }

    onProgress?.(100, "Concluído!");
    actRows.sort((a, b) => b.wr - a.wr);
    pasRows.sort((a, b) => b.wr - a.wr);

    return [
      `=== ⚡ BALANCEADOR DE HABILIDADES (${actives.length} ATIVAS + ${passives.length} PASSIVAS • vs BENCHMARK PADRÃO • 50/50 INICIATIVA) ===`,
      `
[1. RANKING DE ATIVAS (vs Ativa Padrão 22 NX • Média ideal: 40%–65%)]`,
      ...actRows.map((r) => `• ${r.tag} | ${r.wr.toFixed(1).padStart(5)}% WR | ${String(r.cost).padStart(2)} NX | ${r.name} (${r.uni})`),
      `
[2. RANKING DE PASSIVAS (vs Passiva Padrão • Média ideal: 35%–68%)]`,
      ...pasRows.map((r) => `• ${r.tag} | ${r.wr.toFixed(1).padStart(5)}% WR | ${r.name} (${r.uni})`),
      `
[RESUMO]`,
      `• Ativas OP (>=70%): ${actRows.filter((x) => x.wr >= 70).length} | Fracas (<=32%): ${actRows.filter((x) => x.wr <= 32).length}`,
      `• Passivas OP (>=72%): ${pasRows.filter((x) => x.wr >= 72).length} | Fracas (<=32%): ${pasRows.filter((x) => x.wr <= 32).length}`
    ].join("\n");
  }

  async function runItemBalanceAudit({ rules, expansionData }, onProgress = null) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
    const baseStats = { arcanismo: 64, atletismo: 64, experiencia: 64, vontade: 64, amizade: 60, saude: 100, unidades: 30 };
    const refActive = { id: "_ref_act", name: "Ativa Padrão", cost: 22, bonusPg: 18, mult: 1.26 };
    const bossDrops = [
      ...(window.MVLife._PACK_H?.miniBosses || []).map((b) => b.dropItem).filter(Boolean),
      ...(window.MVLife._PACK_H?.bosses || []).map((b) => b.dropItem).filter(Boolean)
    ];
    const items = [...(expansionData?.items || []), ...bossDrops];
    const rows = [];
    const trials = 40;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (i % 6 === 0) { onProgress?.(Math.round((i / Math.max(1, items.length)) * 100), `Testando Item ${i + 1}/${items.length}...`); await tickUi(); }
      const ib = extractItemBonus(it);
      let w = 0;
      for (let t = 0; t < trials; t++) {
        const fA = window.MVLife.Stats.buildFighter({ name: "ItemA", originId: "humano", classId: "vanguarda", potential: "A", locationId: "fissuras", stats: baseStats, actives: [refActive], items: [it] }, rules);
        fA.pg = (window.MVLife?.AITactics?.computeEffectivePg?.(fA, "vanguarda") || 65) + ib.pg; fA._pgBalanced = true;
        fA.hpMax = (fA.hpMax || 260) + ib.hp; fA.defense = (fA.defense || 8) + ib.def; fA.nexusMax = (fA.nexusMax || 110) + ib.nx;
        // Oponente com Item Padrão Rank A de referência (+10 PG, +16 HP, +4 Def) para medir força relativa real!
        const fB = window.MVLife.Stats.buildFighter({ name: "RefB", originId: "humano", classId: "vanguarda", potential: "A", locationId: "fissuras", stats: baseStats, actives: [refActive], items: [] }, rules);
        fB.pg = (window.MVLife?.AITactics?.computeEffectivePg?.(fB, "vanguarda") || 65) + 10; fB._pgBalanced = true;
        fB.hpMax = (fB.hpMax || 260) + 16; fB.defense = (fB.defense || 8) + 4;
        if (simBalancedDuel(fA, fB, t % 2 === 0)) w++;
      }
      const wr = (w / trials) * 100;
      const pScore = Math.round((Math.round(ib.pg * 2 + ib.hp * 0.4 + ib.def * 1.5 + ib.nx * 0.5 + ib.pierce * 10)) + computeHooksEffectWeight(it));
      const rar = String(it.rarity || "B");
      const isUtilityItem = pScore <= 22 && !ib.pg && !ib.pierce;
      const tag = (rar.startsWith("B") && wr >= 72 && !isUtilityItem)
        ? "🔴 FORTE P/ RANK B"
        : ((rar === "S" || rar === "SS" || rar === "MV") && wr < 45 ? "🔵 FRACO P/ RANK" : "🟢 OK");
      rows.push({ name: it.name, rar, uni: it.universe || "Base", pScore, wr, tag });
    }

    onProgress?.(100, "Concluído!");
    rows.sort((a, b) => b.wr - a.wr);
    return [
      `=== 🎒 BALANCEADOR DE ITENS NO ESTOQUE (${items.length} ITENS • vs ITEM PADRÃO RANK A • 50/50 INICIATIVA) ===`,
      ...rows.map((r) => `• ${r.tag.padEnd(17)} | ${r.wr.toFixed(1).padStart(5)}% WR | Poder ${String(r.pScore).padStart(3)} | Rank ${r.rar.padEnd(2)} | ${r.name} (${r.uni})`),
      `
[RESUMO]`,
      `• Top 3 Mais Fortes: ${rows.slice(0, 3).map((x) => x.name + " (" + x.wr.toFixed(0) + "%)").join(", ")}`,
      `• Top 3 Mais Modestos: ${rows.slice(-3).map((x) => x.name + " (" + x.wr.toFixed(0) + "%)").join(", ")}`
    ].join("\n");
  }

  async function runQuestBalanceAudit({ rules, expansionData } = {}) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) await window.MVLife.PacksLoader.ensureLoaded(rules, expansionData);
    const dummy = { stats: { atletismo: 55, arcanismo: 55, experiencia: 55, vontade: 55, amizade: 55, saude: 100, unidades: 40 }, temperament: {} };
    const qList = [
      ["q1_viego", "Quest Teia", "A Redenção de Viego"],
      ["q2_dragon", "Quest Teia", "O Dragão Selvagem"],
      ["q3_fenrir", "Quest Teia", "Os Fenrir & Delfos"],
      ["q4_maestro", "Quest Teia", "A Ilusão do Maestro"],
      ["q5_infernalis", "Quest Teia", "Anomalias da Rua de Trás"],
      ["q6_kidnapped", "Quest Teia", "Meu Sequestrado (2ª Ficha)"]
    ];
    const gList = [
      ["g_baki", "Evento Global", "Torneio do Baki"],
      ["g_ruin", "Evento Global", "A Ruína de Viego"],
      ["g_shadows", "Evento Global", "Invasão à Terra das Sombras"]
    ];

    const evalStages = (stages) => {
      let maxStat = 0, maxUni = 0, maxRisk = 0, combats = 0, drops = 0;
      (stages || []).forEach((st) => {
        let bestStageStat = 0, bestStageUni = 0, worstRisk = 0;
        (st?.choices || []).forEach((c) => {
          const eff = c.effects || c.questCombat?.onWin?.effects || {};
          const sumSt = (eff.arcanismo || 0) + (eff.atletismo || 0) + (eff.experiencia || 0) + (eff.vontade || 0) + (eff.amizade || 0);
          if (sumSt > bestStageStat) bestStageStat = sumSt;
          if ((eff.unidades || 0) > bestStageUni) bestStageUni = eff.unidades;
          if ((eff.saude || 0) < worstRisk) worstRisk = eff.saude;
          if (c.questCombat) combats++;
          if (c.questCombat?.enemy?.dropItem) drops++;
        });
        maxStat += bestStageStat;
        maxUni += bestStageUni;
        maxRisk += Math.abs(worstRisk);
      });
      const score = maxStat + Math.round(maxUni * 0.5) + drops * 20;
      return { maxStat, maxUni, maxRisk, combats, drops, score };
    };

    const rows = [];
    qList.forEach(([id, kind, name]) => {
      const stages = window.MVLife?.Quests?.inspectWebQuestStages ? window.MVLife.Quests.inspectWebQuestStages(id, dummy) : [];
      rows.push({ kind, name, ...evalStages(stages) });
    });
    gList.forEach(([id, kind, name]) => {
      const stages = window.MVLife?.Quests?.buildGlobalStepEvent ? [1, 2, 3].map((s) => window.MVLife.Quests.buildGlobalStepEvent(dummy, id, s)) : [];
      rows.push({ kind, name, ...evalStages(stages) });
    });

    rows.sort((a, b) => b.score - a.score);
    const avgScore = Math.round(rows.reduce((acc, r) => acc + r.score, 0) / Math.max(1, rows.length));

    const _efData = (typeof window !== "undefined" ? window.MVLife?._EVENTOS_FINAL : null) || await loadJsonFallback("./data/eventos-final.json") || { events: [] };
    return [
`=== 🕸️ BALANCEADOR DE QUESTS TEIA & EVENTOS GLOBAIS (RECOMPENSA × RISCO) ===`,
      `Média Geral de Recompensa: ${avgScore} pts`,
      "",
      ...rows.map((r) => {
        const tag = r.score > avgScore * 1.35 ? "🔴 ALTA RECOMP." : (r.score < avgScore * 0.65 ? "🔵 BAIXA RECOMP." : "🟢 EQUILIBRADA");
        return `• ${tag.padEnd(16)} | Score ${String(r.score).padStart(3)} | +Stats:${String(r.maxStat).padStart(2)} | +Uni:${String(r.maxUni).padStart(2)} | Risco Saúde:-${String(r.maxRisk).padStart(2)} | Lutas:${r.combats} | Drops:${r.drops} | [${r.kind}] ${r.name}`;
      }),
      ...auditReactiveEventsSuite(_efData)
    ].join("\n");
  }


  async function loadJsonFallback(url) {
    if (typeof fetch !== "function") return null;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  function auditReactiveEventsSuite(eventsFinal) {
    const evList = Array.isArray(eventsFinal?.events) ? eventsFinal.events : [];
    const ED = typeof window !== "undefined" ? window.MVLife?.EventDirector : null;
    if (!evList.length) {
      return ["", "[EVENTOS REATIVOS / EVENT DIRECTOR]", "• Nenhum evento encontrado em eventos-final.json."];
    }
    const ids = new Set(evList.map((e) => e?.id).filter(Boolean));
    let withWhen = 0;
    let withSchedule = 0;
    let brokenTarget = 0;
    const sampleState = {
      phase: "cycles",
      cycle: 3,
      day: 2,
      stats: { atletismo: 50, arcanismo: 50, experiencia: 50, vontade: 50, amizade: 50, saude: 85, unidades: 30 },
      _flags: {}
    };
    if (ED?.ensureState) ED.ensureState(sampleState);
    let condChecked = 0;
    let condPassed = 0;

    for (const ev of evList) {
      if (ev.when) withWhen++;
      if (ED?.checkConditions) {
        condChecked++;
        if (ED.checkConditions(ev.when, sampleState)) condPassed++;
      }
      const choices = Array.isArray(ev.choices) ? ev.choices : (Array.isArray(ev.options) ? ev.options : []);
      for (const ch of choices) {
        const snList = ch?.scheduleNext ? (Array.isArray(ch.scheduleNext) ? ch.scheduleNext : [ch.scheduleNext]) : [];
        if (snList.length) withSchedule++;
        for (const sc of snList) {
          if (sc?.eventId && !ids.has(sc.eventId)) brokenTarget++;
        }
      }
    }

    let outcomeCheck = "n/a";
    if (ED?.applyChoiceOutcome) {
      const testEv = evList[0];
      const testCh = (Array.isArray(testEv.choices) ? testEv.choices[0] : null) || { setFlags: { _audit_ok: true } };
      ED.applyChoiceOutcome(sampleState, testEv, testCh);
      outcomeCheck = "ok";
    }

    return [
      "",
      "[EVENTOS REATIVOS / EVENT DIRECTOR]",
      `• Catálogo reativo: ${evList.length} eventos | Com condição (when): ${withWhen} | Com continuação (scheduleNext): ${withSchedule}`,
      `• Teste de condições em estado base: ${condPassed}/${condChecked} elegíveis | Alvos órfãos em scheduleNext: ${brokenTarget} | Outcome engine: ${outcomeCheck}`
    ];
  }

  function scoreEventChoices(ev) {
    const choices = Array.isArray(ev?.choices) ? ev.choices : (Array.isArray(ev?.options) ? ev.options : []);
    let bestGain = 0, bestUni = 0, maxRisk = 0, bonusFlags = 0;
    const statKeys = ["arcanismo", "atletismo", "experiencia", "vontade", "amizade", "saude"];
    const scanEffects = (obj) => {
      if (!obj || typeof obj !== "object") return { gain: 0, uni: 0, risk: 0, extra: 0 };
      let gain = 0, uni = 0, risk = 0, extra = 0;
      const fx = obj.effects || obj.fx || obj.delta || obj.stats || obj;
      for (const k of statKeys) {
        const v = Number(fx?.[k] || 0);
        if (v > 0) gain += v;
        else if (v < 0) risk += Math.abs(v);
      }
      const u = Number(fx?.unidades || fx?.uni || 0);
      if (u > 0) uni += u;
      else if (u < 0) risk += Math.round(Math.abs(u) * 0.4);
      const hpPct = Number(obj.healHpPct || 0);
      const nxPct = Number(obj.healNxPct || 0);
      const infoG = Number(obj.infoGain || 0);
      const expMod = Number(obj.exposureAdd || 0);
      const dragonG = Number(obj.endgameHook?.dragonAdd || obj.questRewards?.dragonAdd || 0);
      if (hpPct > 0) gain += Math.round(hpPct * 0.6);
      if (nxPct > 0) gain += Math.round(nxPct * 0.5);
      if (infoG > 0) gain += Math.round(infoG * 0.7);
      if (dragonG > 0) gain += Math.round(dragonG * 0.9);
      if (expMod > 0) risk += Math.round(expMod * 0.8);
      else if (expMod < 0) gain += Math.round(Math.abs(expMod) * 0.6);
      if (obj.scheduleNext) extra += 6;
      if (obj.item || obj.dropItem || obj.grantItem || obj.activeSkill || obj.passiveSkill || obj.skill) extra += 18;
      if (obj.combat || obj.enemy || obj.startCombat) risk += 12;
      return { gain, uni, risk, extra };
    };
    for (const ch of choices) {
      const a = scanEffects(ch);
      const b = scanEffects(ch?.onSuccess || ch?.success || ch?.reward);
      const c = scanEffects(ch?.onFail || ch?.fail);
      const g = Math.max(a.gain, b.gain);
      const u = Math.max(a.uni, b.uni);
      const r = Math.max(a.risk, c.risk);
      const ex = Math.max(a.extra, b.extra);
      if (g > bestGain) bestGain = g;
      if (u > bestUni) bestUni = u;
      if (r > maxRisk) maxRisk = r;
      if (ex > bonusFlags) bonusFlags = ex;
    }
    const score = Math.round(bestGain * 2 + bestUni * 0.6 + bonusFlags - maxRisk * 0.45);
    return { score, bestGain, bestUni, maxRisk, choicesCount: choices.length };
  }

  async function runEventBalanceAudit(deps = {}) {
    const eventsData = deps.eventsData || await loadJsonFallback("./data/events.json") || {};
    const packC = deps.packC || (typeof window !== "undefined" ? window.MVLife?._PACK_C : null) || await loadJsonFallback("./data/events-pack-c.json") || {};
    const expData = deps.expansionData || await loadJsonFallback("./data/expansion-pack.json") || {};
    const eventosFinal = deps.eventosFinal || (typeof window !== "undefined" ? window.MVLife?._EVENTOS_FINAL : null) || await loadJsonFallback("./data/eventos-final.json") || { events: [] };

    const buckets = [
      ["Ciclo", eventsData.cycleEvents],
      ["Dia", eventsData.dayEvents],
      ["Local", eventsData.locationEvents],
      ["Origem", eventsData.originEvents],
      ["PacoteC-Geral", packC.generalEvents],
      ["PacoteC-Reg", packC.regionalEvents],
      ["PacoteC-Anime", packC.animeCycleEvents],
      ["Expansão-Ciclo", expData.cycleEvents],
      ["Expansão-Reg", expData.regionalEvents],
      ["Eventos-Final (Reativo)", eventosFinal.events]
    ];

    const rows = [];
    const collect = (group, node) => {
      if (!node) return;
      if (Array.isArray(node)) {
        for (const ev of node) {
          if (!ev || typeof ev !== "object") continue;
          const m = scoreEventChoices(ev);
          rows.push({
            group,
            id: ev.id || "sem_id",
            title: ev.title || ev.name || ev.id || "Evento",
            ...m
          });
        }
        return;
      }
      if (typeof node === "object") {
        if (Array.isArray(node.choices) || Array.isArray(node.options)) {
          const m = scoreEventChoices(node);
          rows.push({
            group,
            id: node.id || "sem_id",
            title: node.title || node.name || node.id || "Evento",
            ...m
          });
          return;
        }
        for (const [subKey, val] of Object.entries(node)) {
          collect(`${group}/${subKey}`, val);
        }
      }
    };
    for (const [group, list] of buckets) collect(group, list);

    rows.sort((a, b) => b.score - a.score);
    const avg = Math.round(rows.reduce((acc, r) => acc + r.score, 0) / Math.max(1, rows.length));
    const high = rows.filter((r) => r.score > Math.max(25, avg * 1.45));
    const low = rows.filter((r) => r.score < Math.max(4, avg * 0.45));

    return [
"=== 📜 BALANCEADOR DE EVENTOS NORMAIS (ANTI-POWER-CREEP) ===",
      `Total Auditado: ${rows.length} eventos | Média de Impacto: ${avg} pts | Acima: ${high.length} | Abaixo: ${low.length}`,
      "",
      ...rows.map((r) => {
        const tag = r.score > Math.max(25, avg * 1.45)
          ? "🔴 POWER CREEP"
          : (r.score < Math.max(4, avg * 0.45) ? "🔵 FRACO" : "🟢 EQUILIBRADO");
        return `• ${tag.padEnd(15)} | Score ${String(r.score).padStart(3)} | +Stats:${String(r.bestGain).padStart(2)} | +Uni:${String(r.bestUni).padStart(3)} | Risco:-${String(r.maxRisk).padStart(2)} | [${r.group}] ${r.title}`;
      }),
      ...auditReactiveEventsSuite(eventosFinal)
    ].join("\n");
  }

  async function runPveBalanceAudit(deps = {}) {
    const packH = deps.packH || (typeof window !== "undefined" ? window.MVLife?._PACK_H : null) || await loadJsonFallback("./data/pve-pack-h.json") || {};
    const rows = [];
    const pushEntry = (tier, item, extra = "") => {
      if (!item || typeof item !== "object") return;
      const hp = Number(item.hp || item.maxHp || 0);
      const pg = Number(item.pg || item.atk || 0);
      const def = Number(item.def || item.red || 0);
      const xp = Number(item.xp || 0);
      const drops = Array.isArray(item.drops) ? item.drops.length : (item.drop || item.dropItem ? 1 : 0);
      const threat = Math.round(hp / 10 + pg * 2 + def * 1.5);
      const reward = Math.round(xp + drops * 35);
      const ratio = threat > 0 ? Number((reward / threat).toFixed(2)) : 0;
      rows.push({ tier, name: item.name || item.id || "Criatura", extra, hp, pg, def, xp, drops, threat, reward, ratio });
    };

    const byUni = packH.minionsByUniverse || {};
    for (const [uni, arr] of Object.entries(byUni)) {
      if (Array.isArray(arr)) arr.forEach((m) => pushEntry("Minion", m, uni));
    }
    (packH.miniBosses || []).forEach((m) => pushEntry("Mini-Boss", m));
    (packH.bosses || []).forEach((m) => pushEntry("Boss MV", m));

    const tierAvg = {};
    for (const tier of ["Minion", "Mini-Boss", "Boss MV"]) {
      const sub = rows.filter((r) => r.tier === tier);
      tierAvg[tier] = sub.length ? Number((sub.reduce((a, r) => a + r.ratio, 0) / sub.length).toFixed(2)) : 1;
    }
    rows.sort((a, b) => b.threat - a.threat);

    return [
      "=== 👾 BALANCEADOR PvE (MINIONS, MINI-BOSSES & BOSSES MV) ===",
      `Total Auditado: ${rows.length} inimigos | Médias por Tier — Minion: x${tierAvg["Minion"]} | Mini-Boss: x${tierAvg["Mini-Boss"]} | Boss MV: x${tierAvg["Boss MV"]}`,
      "",
      ...rows.map((r) => {
        const refAvg = tierAvg[r.tier] || 1;
        const tag = r.ratio > refAvg * 1.35
          ? "🔴 RECOMP. ALTA"
          : (r.ratio < refAvg * 0.65 ? "🔵 RECOMP. BAIXA" : "🟢 EQUILIBRADO");
        return `• ${tag.padEnd(15)} | Ameaça:${String(r.threat).padStart(3)} | Recomp:${String(r.reward).padStart(3)} (x${r.ratio.toFixed(2)}) | HP:${r.hp} PG:${r.pg} XP:${r.xp} | [${r.tier}${r.extra ? "/" + r.extra : ""}] ${r.name}`;
      })
    ].join("\n");
  }

  async function runAntiPowerCreepSummary(deps = {}, onProgress = null) {
    if (window.MVLife?.PacksLoader?.ensureLoaded) {
      await window.MVLife.PacksLoader.ensureLoaded(deps.rules || window.MVLife?._RULES || {}, deps.expansionData || window.MVLife?._EXPANSION || {});
    }
    const t0 = performance.now();
    const extractAlerts = (txt, regex) => String(txt || "").split("\n").filter((l) => regex.test(l));

    onProgress?.(10, "Auditando Eventos...");
    const evTxt = await runEventBalanceAudit(deps);
    const evOp = extractAlerts(evTxt, /🔴/);
    const evWeak = extractAlerts(evTxt, /🔵/);

    onProgress?.(28, "Auditando Habilidades (Ativas & Passivas c/ Hooks)...");
    const skTxt = await runSkillBalanceAudit({ rules: deps.rules || window.MVLife?._RULES || {}, expansionData: deps.expansionData || window.MVLife?._EXPANSION || {} });
    const skOp = extractAlerts(skTxt, /🔴/);
    const skWeak = extractAlerts(skTxt, /🔵/);

    onProgress?.(48, "Auditando Itens (Rank & Efeitos)...");
    const itTxt = await runItemBalanceAudit({ rules: deps.rules || window.MVLife?._RULES || {}, expansionData: deps.expansionData || window.MVLife?._EXPANSION || {} });
    const itOp = extractAlerts(itTxt, /🔴/);
    const itWeak = extractAlerts(itTxt, /🔵/);

    onProgress?.(64, "Auditando Quests & PvE...");
    const qTxt = await runQuestBalanceAudit(deps);
    const qAlerts = extractAlerts(qTxt, /🔴|🔵|⚠/);
    const pveTxt = await runPveBalanceAudit(deps);
    const pveAlerts = extractAlerts(pveTxt, /🔴|🔵|⚠/);

    onProgress?.(80, "Rodando Termômetro Real de Guerra (30 Guerras v3.0)...");
    let warSummaryLine = "• Simulação de Guerra indisponível (dependências incompletas).";
    let warAlerts = [];
    try {
      const warDeps = {
        rules: deps.rules || window.MVLife?._RULES || {},
        eventsData: deps.eventsData || window.MVLife?._EVENTS || {},
        namesData: deps.namesData || window.MVLife?._NAMES || {},
        liveSync: deps.liveSync || null,
        areasData: deps.areasData || window.MVLife?._AREAS || {},
        expansionData: deps.expansionData || window.MVLife?._EXPANSION || {}
      };
      if ((warDeps.rules.origins || []).length && (warDeps.rules.locations || []).length) {
        const warTxt = await runBulkWarAnalysis(warDeps, 30);
        const champLine = String(warTxt || "").split("\n").find((l) => l.includes("Campeão do Feast:"));
        if (champLine) warSummaryLine = champLine.trim();
        warAlerts = extractAlerts(warTxt, /^⚠/);
      }
    } catch (e) {
      warSummaryLine = `• Termômetro de Guerra falhou: ${e.message}`;
    }

    onProgress?.(100, "Radar Unificado concluído!");
    const ms = Math.round(performance.now() - t0);

    return [
      `=== ⚖️ RADAR ANTI-POWER-CREEP UNIFICADO v3.0 (${ms}ms) ===`,
      `Resumo de Alertas: Eventos (${evOp.length} OP / ${evWeak.length} Fracos) | Habilidades (${skOp.length} OP / ${skWeak.length} Fracas) | Itens (${itOp.length} OP / ${itWeak.length} Fracos) | Quests (${qAlerts.length}) | PvE (${pveAlerts.length}) | Guerra (${warAlerts.length})`,
      "",
      "--- 1. TERMÔMETRO REAL DE GUERRA (30 GUERRAS v3.0) ---",
      warSummaryLine,
      ...(warAlerts.length ? warAlerts : ["• ✔ Todas as Classes e Origens dentro da curva na amostra."]),
      "",
      "--- 2. HABILIDADES FORA DA CURVA (ATIVAS & PASSIVAS c/ HOOKS) ---",
      ...(skOp.length || skWeak.length ? [...skOp.slice(0, 14), ...skWeak.slice(0, 8)] : ["• ✔ Todas as Habilidades dentro da faixa equilibrada."]),
      ...(skOp.length > 14 ? [`  ... e mais ${skOp.length - 14} habilidade(s) OP (abra 'Balancear Habilidades' para lista completa).`] : []),
      "",
      "--- 3. ITENS FORA DA CURVA (RANK & EFEITOS) ---",
      ...(itOp.length || itWeak.length ? [...itOp, ...itWeak] : ["• ✔ Todos os Itens dentro da faixa esperada para seu Rank."]),
      "",
      "--- 4. EVENTOS FORA DA CURVA (TOP POWER CREEP) ---",
      ...(evOp.length ? evOp.slice(0, 12) : ["• ✔ Nenhum Evento com Power Creep detectado."]),
      ...(evOp.length > 12 ? [`  ... e mais ${evOp.length - 12} evento(s) OP (abra 'Balancear Eventos' para lista completa).`] : []),
      "",
      "--- 5. QUESTS & PvE FORA DA CURVA ---",
      ...(qAlerts.length ? qAlerts : ["• ✔ Todas as Quests dentro da faixa equilibrada."]),
      ...(pveAlerts.length ? pveAlerts : ["• ✔ Todos os encontros PvE / Bosses dentro da faixa equilibrada."])
    ].join("\n");
  }

  function wireUnifiedSimUi() {
    if (typeof document === "undefined") return;
    const bind = () => {
      const out = document.getElementById("sim-report");
      const bindBtn = (id, msg, fn) => {
        const el = document.getElementById(id);
        if (!el || el.dataset.mvSimBound) return;
        el.dataset.mvSimBound = "1";
        el.addEventListener("click", async () => {
          if (out) out.value = msg;
          const res = await fn();
          if (out) out.value = res;
        });
      };
      bindBtn("btn-sim-bal-events", "⏳ Auditando todos os eventos normais...", () => runEventBalanceAudit());
      bindBtn("btn-sim-bal-pve", "⏳ Auditando minions, mini-bosses e bosses PvE...", () => runPveBalanceAudit());
      bindBtn("btn-sim-power-creep", "⏳ Gerando Radar Anti-Power-Creep...", () => runAntiPowerCreepSummary());

      const sbBtn = document.getElementById("btn-open-gm-sandbox");
      if (sbBtn && !sbBtn.dataset.mvSimBound) {
        sbBtn.dataset.mvSimBound = "1";
        sbBtn.addEventListener("click", () => {
          document.querySelector('.tab-btn[data-tab="gm"]')?.click();
          setTimeout(() => {
            const gmTabs = document.querySelectorAll('#pane-gm button, #gm-content button');
            for (const b of gmTabs) {
              if (/sandbox/i.test(b.textContent || "")) { b.click(); break; }
            }
          }, 120);
        });
      }
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind, { once: true });
    else bind();
  }

  wireUnifiedSimUi();

  return { runBulkLifeAnalysis, runBulkWarAnalysis, runSystemsSmokeAudit, runSingleFullRunDetailed, runClassTournament7x7, runSkillBalanceAudit, runItemBalanceAudit, runQuestBalanceAudit, runEventBalanceAudit, runPveBalanceAudit, runAntiPowerCreepSummary };
})();
