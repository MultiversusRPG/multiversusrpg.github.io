window.MVLife = window.MVLife || {};

window.MVLife.Combat = (() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Triângulo: ataque > contra > defesa > ataque
  function getTriangleMult(actA, actB) {
    if (actA === actB) return 1.0;
    if (
      (actA === "ataque" && actB === "contra") ||
      (actA === "contra" && actB === "defesa") ||
      (actA === "defesa" && actB === "ataque")
    ) return 1.22;
    if (
      (actB === "ataque" && actA === "contra") ||
      (actB === "contra" && actA === "defesa") ||
      (actB === "defesa" && actA === "ataque")
    ) return 0.82;
    return 1.0;
  }

  // Escala vs Cenário
  function getScaleMult(scale, scenario) {
    if (scenario === "1v1") {
      if (scale === "anti-unidade") return 1.15;
      if (scale === "anti-exercito") return 0.85;
      return 1.0;
    }
    if (scenario === "fortaleza") {
      if (scale === "anti-fortaleza") return 1.25;
      if (scale === "anti-unidade") return 0.80;
      return 1.0;
    }
    if (scenario === "exercito") {
      if (scale === "anti-exercito") return 1.15;
      if (scale === "anti-unidade") return 0.85;
      return 1.0;
    }
    return 1.0;
  }

  // 1d20 -> Sorte_Roll (0.85 a 1.15)
  function rollLuck() {
    const d20 = Math.floor(Math.random() * 20) + 1;
    let mult = 1.0, label = "Fluxo Normal";
    if (d20 <= 3) { mult = 0.85 + (d20 - 1) * 0.02; label = "Tropeço / Azar"; }
    else if (d20 <= 16) { mult = 0.90 + ((d20 - 4) / 12) * 0.17; label = "Fluxo Normal"; }
    else if (d20 <= 19) { mult = 1.08 + (d20 - 17) * 0.02; label = "Golpe Limpo"; }
    else { mult = 1.15; label = "Crítico de Sorte!"; }
    return { d20, mult: Number(mult.toFixed(2)), label };
  }

  // Sorteio de até 2 passivas com peso pela ação
  function drawPassives(fighter, focusTag) {
    const pool = fighter.passives || [];
    if (!pool.length) return [];
    const weighted = pool.map((p) => ({ p, w: p.tag === focusTag ? 3 : 1 }));
    const picked = [];
    for (let k = 0; k < Math.min(2, weighted.length); k++) {
      const total = weighted.reduce((a, x) => a + x.w, 0);
      let r = Math.random() * total;
      let idx = 0;
      for (let i = 0; i < weighted.length; i++) {
        r -= weighted[i].w;
        if (r <= 0) { idx = i; break; }
      }
      picked.push(weighted[idx].p);
      weighted.splice(idx, 1);
    }
    return picked;
  }

  function tickDurations(fighter, target, log) {
    const keep = [];
    for (const b of fighter.buffs || []) {
      if (b.effectType === "buff_def") {
        const heal = Math.round(fighter.hpMax * 0.04);
        fighter.hp = Math.min(fighter.hpMax, fighter.hp + heal);
        log.push(`✨ [${fighter.name}] ${b.name} regenera +4% HP (${b.turns}t).`);
      } else if (b.effectType === "dot") {
        const dmg = Math.round(target.hpMax * (b.value / 100));
        target.hp = Math.max(0, target.hp - dmg);
        log.push(`🔥 [${target.name}] sofre ${b.value}% HP de ${b.name} (${b.turns}t).`);
      }
      b.turns -= 1;
      if (b.turns > 0) keep.push(b);
    }
    fighter.buffs = keep;
  }

  function resolveStrike({ attacker, defender, action, oppAction, activeSkill, reactionMode, scenario, useWeakpoint, useSp }) {
    const notes = [];
    const nexusCost = activeSkill ? activeSkill.nexusCost : 3;
    let exhausted = false;

    if (attacker.nexus < nexusCost) {
      attacker.nexus = 0;
      exhausted = true;
      const strain = Math.round(attacker.hpMax * 0.03);
      attacker.hp = Math.max(1, attacker.hp - strain);
      notes.push(`Exaustão (0 Nexus: -20% PG e -3% HP)`);
    } else {
      attacker.nexus -= nexusCost;
    }

    // Habilidade Duradoura
    if (activeSkill && activeSkill.kind === "duration") {
      attacker.buffs.push({
        name: activeSkill.name,
        effectType: activeSkill.effectType,
        value: activeSkill.value,
        turns: activeSkill.duration
      });
      return {
        dmgReal: 0, dmgPct: 0, exhausted, pg: 0,
        summary: `🌀 ${attacker.name} ativou ${activeSkill.name} (-${nexusCost} Nexus). ${notes.join(" ")}`
      };
    }

    // Atributo da ação
    const attrKey = activeSkill ? activeSkill.attr : (action === "contra" ? "coordenacao" : "corpo");
    const reactKey = oppAction === "defesa" ? "corpo" : "coordenacao";
    const atribAtac = attacker.attrs[attrKey] || 10;
    const atribReat = defender.attrs[reactKey] || 10;

    // Sorteio de até 2 passivas + 1d20
    const focusTag = activeSkill ? "magica" : (action === "contra" ? "evasiva" : "fisica");
    const drawn = drawPassives(attacker, focusTag);
    const passivePg = drawn.reduce((a, p) => a + (p.pgBonus || 0), 0);
    const luck = rollLuck();

    // Destaque de Característica (+15% se atacante domina o atributo da jogada)
    const featMult = atribAtac >= atribReat + 2 ? 1.15 : 1.0;
    if (featMult > 1) notes.push(`Destaque ${attrKey} (+15%)`);

    // Afinidade Negativa (Vingança/Rancor: +5% por ponto negativo)
    const rancorMult = attacker.affinity < 0 ? (1 + Math.abs(attacker.affinity) * 0.05) : 1.0;

    // Triângulo + Bônus de Rank + System Point
    let triMult = activeSkill ? 1.08 : getTriangleMult(action, oppAction);
    if (useSp && attacker.systemPoints > 0) {
      attacker.systemPoints -= 1;
      triMult = Math.max(triMult, 1.25);
      notes.push(`System Point (-1 SP)`);
    }

    // Bônus de Informação + Mirar no Ponto Fraco
    const infoMult = 1 + (attacker.infoKnown / 100) * 0.12;
    const wpReq = attacker.cls.id === "estrategista" ? 55 : 70;
    const wpActive = Boolean(useWeakpoint && (attacker.infoKnown >= wpReq || useSp));
    let pen = activeSkill?.penetration || 0;
    if (wpActive) {
      pen += 0.35;
      notes.push(`🎯 Ponto Fraco!`);
    }

    // Fórmula Base -> Fator_Atrib -> PG
    const base = 20 + (atribAtac * 3) + (activeSkill?.bonusPg || 0) + passivePg;
    const fatorAtrib = clamp(1 + (atribAtac - atribReat) / 20, 0.65, 1.60);
    const rankMult = 1 + (attacker.rank.bonusPct || 0) * 0.35; // escala controlada para não virar one-shot
    const multSituacao = featMult * rancorMult * rankMult * (exhausted ? 0.80 : 1.0);
    const pg = base * fatorAtrib * triMult * multSituacao * luck.mult;

    // Escala e Dano Bruto
    const scale = activeSkill ? activeSkill.scale : "anti-unidade";
    const multEscala = getScaleMult(scale, scenario);
    const danoBruto = pg * multEscala * infoMult;

    // Redução Real do Defensor
    const defBuff = (defender.buffs || []).filter((b) => b.effectType === "buff_def").reduce((a, b) => a + b.value, 0);
    const defPostura = (oppAction === "defesa" ? 18 : 6) + (reactionMode === "recuar" ? 20 : 0);
    const defAtrib = (defender.attrs.corpo + defender.attrs.poder * 0.35);
    const fatorPen = clamp(1 - pen, 0.30, 1.0);
    const reducaoReal = (defPostura + defAtrib * 0.5 + defBuff) * fatorPen;

    // Dano Final Real e conversão em % com teto de 44%
    const danoMin = Math.round(defender.hpMax * 0.03);
    const danoRealRaw = Math.max(danoMin, danoBruto - reducaoReal);
    const maxCapReal = defender.hpMax * 0.44;
    const danoReal = Math.round(Math.min(maxCapReal, danoRealRaw));
    const dmgPct = Number(((danoReal / defender.hpMax) * 100).toFixed(1));

    defender.hp = Math.max(0, defender.hp - danoReal);

    const passTxt = drawn.map((p) => p.name).join(", ") || "Nenhuma";
    return {
      dmgReal: danoReal, dmgPct, exhausted, pg: Math.round(pg), d20: luck.d20,
      summary:
        `⚔️ ${attacker.name} (${activeSkill ? activeSkill.name : action.toUpperCase()}) → ` +
        `-${dmgPct}% HP (${danoReal} real) em ${defender.name} | ` +
        `PG ${Math.round(pg)} • d20:${luck.d20} (${luck.label}) • Passivas: ${passTxt}` +
        (notes.length ? ` • [${notes.join(" | ")}]` : "")
    };
  }

  function resolveTurn(state, playerChoice, aiChoiceOverride = null) {
    const p = state.player;
    const e = state.enemy;
    const log = [];
    state.turn += 1;

    // IA escolhe ação se não foi passada
    const aiChoice = aiChoiceOverride || pickAiAction(e, p);

    // 1. Fuga
    if (playerChoice.action === "fuga") {
      const pScore = p.attrs.coordenacao + p.attrs.sentidos + Math.random() * 10;
      const eScore = e.attrs.sentidos + e.attrs.coordenacao + Math.random() * 10;
      if (pScore >= eScore || playerChoice.useSp) {
        if (playerChoice.useSp && p.systemPoints > 0) p.systemPoints -= 1;
        state.ended = true;
        state.winner = "fuga";
        log.push(`💨 ${p.name} conseguiu fugir do confronto! (Afinidade com ${e.name} caiu -1; vingança registrada).`);
        e.affinity = clamp(e.affinity - 1, -5, 5);
        return { log, aiChoice };
      } else {
        log.push(`⚠️ ${p.name} tentou fugir, mas ${e.name} bloqueou a saída!`);
        playerChoice.action = "defesa";
      }
    }

    // 2. Conversar (Charme -> Afinidade)
    if (playerChoice.action === "conversar") {
      const bonus = p.cls.id === "diplomata" ? 4 : 0;
      const roll = p.attrs.charme + bonus + Math.random() * 12;
      const diff = 12 + Math.max(0, -e.affinity * 3);
      if (roll >= diff) {
        e.affinity = clamp(e.affinity + (p.cls.id === "diplomata" ? 2 : 1), -5, 5);
        log.push(`💬 ${p.name} usou Charme e pausou a hostilidade! Afinidade com ${e.name}: ${e.affinity > 0 ? "+" : ""}${e.affinity}.`);
        if (e.affinity >= 3) {
          state.ended = true;
          state.winner = "alianca";
          log.push(`🤝 Trégua/Aliança fechada com ${e.name}!`);
        }
        return { log, aiChoice };
      } else {
        log.push(`💢 ${e.name} recusou conversa e partiu para cima!`);
        playerChoice.action = "defesa";
      }
    }

    // 3. Ação de Apoio rápida (Estabilizar)
    if (playerChoice.support === "estabilizar" && p.systemPoints > 0) {
      p.systemPoints -= 1;
      p.hp = Math.min(p.hpMax, p.hp + Math.round(p.hpMax * 0.18));
      p.nexus = Math.min(p.nexusMax, p.nexus + 15);
      log.push(`🩺 [Apoio / SP] ${p.name} estabilizou +18% HP e +15 Nexus.`);
    }

    // 4. Resolução das trocas
    const pReact = playerChoice.reactionMode || "frente";
    const pSkipAttack = pReact === "recuar";

    if (!pSkipAttack) {
      const r1 = resolveStrike({
        attacker: p, defender: e,
        action: playerChoice.action, oppAction: aiChoice.action,
        activeSkill: playerChoice.activeSkill || null,
        reactionMode: "frente",
        scenario: state.scenario,
        useWeakpoint: playerChoice.useWeakpoint,
        useSp: playerChoice.useSp
      });
      log.push(r1.summary);
    } else {
      log.push(`🛡️ ${p.name} recuou para reduzir o impacto da habilidade inimiga!`);
    }

    if (e.hp > 0) {
      const r2 = resolveStrike({
        attacker: e, defender: p,
        action: aiChoice.action, oppAction: playerChoice.action,
        activeSkill: aiChoice.activeSkill || null,
        reactionMode: pReact,
        scenario: state.scenario,
        useWeakpoint: false,
        useSp: false
      });
      log.push(r2.summary);
    }

    // 5. Efeitos duradouros (Buff/DoT)
    if (p.hp > 0 && e.hp > 0) {
      tickDurations(p, e, log);
      tickDurations(e, p, log);
    }

    // Ganho de Informação por observar o combate
    p.infoKnown = clamp(p.infoKnown + 8, 0, 100);

    // 6. Checagem de fim de luta
    if (e.hp <= 0 || p.hp <= 0) {
      state.ended = true;
      state.winner = e.hp <= 0 && p.hp > 0 ? "player" : (p.hp <= 0 && e.hp > 0 ? "enemy" : "empate");
      log.push(`🏁 FIM DO CONFRONTO (Turno ${state.turn}): Vencedor = ${state.winner === "player" ? p.name : state.winner === "enemy" ? e.name : "Empate"}.`);
    }

    return { log, aiChoice };
  }

  function pickAiAction(ai, opp) {
    const r = Math.random();
    if (ai.nexus >= 10 && r < 0.32 && ai.actives?.length) {
      const skill = ai.actives[Math.floor(Math.random() * ai.actives.length)];
      return { action: "ataque", activeSkill: skill };
    }
    const opts = ["ataque", "defesa", "contra"];
    return { action: opts[Math.floor(Math.random() * opts.length)], activeSkill: null };
  }

  function runBatchSimulation(cfgA, cfgB, scenario, count, rules) {
    let winsA = 0, winsB = 0, draws = 0;
    let totalTurns = 0, maxDmgPct = 0, sumDmgA = 0, hitsA = 0, exhaustions = 0;

    for (let i = 0; i < count; i++) {
      const a = window.MVLife.Stats.buildFighter(cfgA, rules);
      const b = window.MVLife.Stats.buildFighter(cfgB, rules);
      const st = { player: a, enemy: b, scenario, turn: 0, ended: false, winner: null };

      while (!st.ended && st.turn < 30) {
        const chA = pickAiAction(a, b);
        const chB = pickAiAction(b, a);
        const prevB = b.hp;
        const prevNexA = a.nexus;
        resolveTurn(st, {
          action: chA.action,
          activeSkill: chA.activeSkill,
          useWeakpoint: a.infoKnown >= 70 && Math.random() < 0.45,
          useSp: a.hp < a.hpMax * 0.45 && a.systemPoints > 0
        }, chB);
        const pct = ((prevB - b.hp) / b.hpMax) * 100;
        if (pct > 0) { sumDmgA += pct; hitsA += 1; if (pct > maxDmgPct) maxDmgPct = pct; }
        if (prevNexA === 0 || a.nexus === 0) exhaustions += 1;
      }

      totalTurns += st.turn;
      if (st.winner === "player") winsA += 1;
      else if (st.winner === "enemy") winsB += 1;
      else draws += 1;
    }

    const avgTurns = (totalTurns / count).toFixed(1);
    const avgHitA = hitsA ? (sumDmgA / hitsA).toFixed(1) : "0.0";
    const sampleA = window.MVLife.Stats.buildFighter(cfgA, rules);
    const sampleB = window.MVLife.Stats.buildFighter(cfgB, rules);

    const reportText = [
      `=== RELATÓRIO DE BALANCEAMENTO — MULTIVERSUS LIFE (BETA FASE 1) ===`,
      `Simulações: ${count} lutas | Cenário: ${scenario}`,
      `Lutador A: ${sampleA.name} (${sampleA.origin.name} / ${sampleA.cls.name} / Pot ${sampleA.potential.code} / Rank ${sampleA.rank.code}) — HP ${sampleA.hpMax} | Nexus ${sampleA.nexusMax}`,
      `Lutador B: ${sampleB.name} (${sampleB.origin.name} / ${sampleB.cls.name} / Pot ${sampleB.potential.code} / Rank ${sampleB.rank.code}) — HP ${sampleB.hpMax} | Nexus ${sampleB.nexusMax}`,
      `--------------------------------------------------`,
      `Vitórias A: ${winsA} (${((winsA / count) * 100).toFixed(1)}%)`,
      `Vitórias B: ${winsB} (${((winsB / count) * 100).toFixed(1)}%)`,
      `Empates/Limite 30t: ${draws}`,
      `Média de turnos por luta: ${avgTurns} turnos`,
      `Dano médio por golpe (A): ${avgHitA}% HP | Maior golpe: ${maxDmgPct.toFixed(1)}% HP (Teto 44%)`,
      `Turnos em Exaustão (0 Nexus): ${exhaustions}`
    ].join("\n");

    return { winsA, winsB, draws, avgTurns, avgHitA, maxDmgPct: maxDmgPct.toFixed(1), exhaustions, reportText, sampleA, sampleB };
  }

  
  async function runFullDiagnosticSuite(rules, onProgress) {
    const yieldUI = () => new Promise((r) => setTimeout(r, 15));
    const lvl = { C: 25, B: 55, A: 95, S: 135, SS: 170, MV: 210 };
    const mk = (name, pot, cls, ori = "humano") => ({
      name, originId: ori, classId: cls, potential: pot, locationId: "cidade_progresso",
      stats: { arcanismo: lvl[pot], atletismo: lvl[pot], experiencia: lvl[pot], vontade: lvl[pot], amizade: lvl[pot], saude: 75, unidades: 50 },
      systemPoints: 2, infoKnown: 55
    });

    const lines = [];
    lines.push("=== RELATÓRIO DE TESTES GERAIS — MULTIVERSUS LIFE (BETA FASE 1) ===");

    // 1) Torneio 7x7 de Classes (Potencial A, 30 lutas por confronto)
    const clsStats = {};
    rules.classes.forEach((c) => { clsStats[c.id] = { name: c.name, w: 0, l: 0, d: 0, turns: 0, fights: 0, mirrorW: 0, mirrorF: 0 }; });
    const totalClassPairs = rules.classes.length * rules.classes.length;
    let done = 0;

    for (const cA of rules.classes) {
      for (const cB of rules.classes) {
        const res = runBatchSimulation(mk(cA.name, "A", cA.id), mk(cB.name, "A", cB.id), "1v1", 30, rules);
        if (cA.id === cB.id) {
          clsStats[cA.id].mirrorW += res.winsA;
          clsStats[cA.id].mirrorF += 30;
        } else {
          clsStats[cA.id].w += res.winsA;
          clsStats[cA.id].l += res.winsB;
          clsStats[cA.id].d += res.draws;
          clsStats[cA.id].turns += Number(res.avgTurns) * 30;
          clsStats[cA.id].fights += 30;
        }
        done++;
        if (done % 5 === 0) {
          onProgress?.(Math.round((done / (totalClassPairs + 18)) * 100), `Torneio de Classes (${done}/${totalClassPairs})...`);
          await yieldUI();
        }
      }
    }

    lines.push("\n[1. TORNEIO DE CLASSES 7x7 — Potencial A | 1v1]");
    const rankedCls = Object.values(clsStats).sort((a, b) => (b.w / b.fights) - (a.w / a.fights));
    rankedCls.forEach((st) => {
      const wr = ((st.w / st.fights) * 100).toFixed(1);
      const avgT = (st.turns / st.fights).toFixed(1);
      const flag = Number(wr) >= 60 ? " ⚠ OVER" : (Number(wr) <= 40 ? " ⚠ FRACA" : " ✔ OK");
      lines.push(`• ${st.name.padEnd(13)} | WR: ${wr.padStart(5)}% (${st.w}V/${st.l}D) | Méd: ${avgT}t | Espelho: ${Math.round((st.mirrorW/st.mirrorF)*100)}%${flag}`);
    });

    // 2) Torneio das 4 Origens (Classe Vanguarda, Potencial A, 40 lutas por par)
    onProgress?.(72, "Testando Origens (Humano / Mago / Monstro / Divindade)...");
    await yieldUI();
    const oriStats = {};
    rules.origins.forEach((o) => { oriStats[o.id] = { name: o.name, w: 0, f: 0 }; });
    for (const oA of rules.origins) {
      for (const oB of rules.origins) {
        if (oA.id === oB.id) continue;
        const r = runBatchSimulation(mk(oA.name, "A", "vanguarda", oA.id), mk(oB.name, "A", "vanguarda", oB.id), "1v1", 40, rules);
        oriStats[oA.id].w += r.winsA;
        oriStats[oA.id].f += 40;
      }
    }
    lines.push("\n[2. ORIGENS 4x4 — Mesma Classe (Vanguarda) / Potencial A]");
    Object.values(oriStats).sort((a, b) => (b.w / b.f) - (a.w / a.f)).forEach((o) => {
      const wr = ((o.w / o.f) * 100).toFixed(1);
      const flag = Number(wr) >= 62 ? " ⚠ OVER" : (Number(wr) <= 38 ? " ⚠ FRACA" : " ✔ OK");
      lines.push(`• ${o.name.padEnd(11)} | WR: ${wr.padStart(5)}% (${o.w}/${o.f})${flag}`);
    });

    // 3) Escada de Potenciais (C..MV)
    onProgress?.(85, "Testando Escada de Potenciais (C até MV)...");
    await yieldUI();
    const ladders = [["C","B"], ["B","A"], ["A","S"], ["S","SS"], ["SS","MV"], ["B","S"], ["A","MV"]];
    lines.push("\n[3. ESCADA DE POTENCIAIS — Menor (A) vs Maior (B) | 60 lutas cada]");
    for (const [p1, p2] of ladders) {
      const r = runBatchSimulation(mk(p1, p1, "vanguarda"), mk(p2, p2, "vanguarda"), "1v1", 60, rules);
      lines.push(`• ${p1.padEnd(2)} vs ${p2.padEnd(2)} | Menor venceu: ${((r.winsA/60)*100).toFixed(1)}% | Maior: ${((r.winsB/60)*100).toFixed(1)}% | Méd: ${r.avgTurns}t | HitMéd: ${r.avgHitA}% | Máx: ${r.maxDmgPct}% | Exaustões: ${r.exhaustions}`);
    }

    // 4) Teste de Cenários / Escalas (1v1 vs Fortaleza vs Exército)
    onProgress?.(95, "Testando Cenários (1v1 / Fortaleza / Exército)...");
    await yieldUI();
    lines.push("\n[4. CENÁRIOS & RITMO — Arcanista vs Vanguarda (Potencial A | 60 lutas)]");
    for (const sc of ["1v1", "fortaleza", "exercito"]) {
      const r = runBatchSimulation(mk("Arcanista", "A", "arcanista"), mk("Vanguarda", "A", "vanguarda"), sc, 60, rules);
      lines.push(`• Cenário ${sc.padEnd(9)} | Arcanista: ${((r.winsA/60)*100).toFixed(1)}% | Vanguarda: ${((r.winsB/60)*100).toFixed(1)}% | Méd: ${r.avgTurns}t | MáxHit: ${r.maxDmgPct}% | Exaustões: ${r.exhaustions}`);
    }

    lines.push("\n[5. DIAGNÓSTICO AUTOMÁTICO]");
    const topC = rankedCls[0], botC = rankedCls[rankedCls.length - 1];
    const gapC = (((topC.w / topC.fights) - (botC.w / botC.fights)) * 100).toFixed(1);
    lines.push(`• Diferença entre classe mais forte (${topC.name}) e mais fraca (${botC.name}): ${gapC}%.`);
    lines.push("• Copie este relatório e cole no chat para calibrarmos os pesos!");

    onProgress?.(100, "Concluído!");
    return lines.join("\n");
  }

  return { resolveTurn, pickAiAction, runBatchSimulation, runFullDiagnosticSuite };
})();
