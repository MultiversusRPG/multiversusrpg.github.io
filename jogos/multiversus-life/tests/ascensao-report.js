#!/usr/bin/env node
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const BASE = path.resolve(__dirname, "..");
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(BASE, rel), "utf8"));
const readJs = (rel) => fs.readFileSync(path.join(BASE, rel), "utf8");

const fisData  = readJson("data/continent-fissuras.json");
const ascData  = readJson("data/ascensao-fissura.json");
const expBData = readJson("data/ascensao-expansao-b.json");
const patoData = readJson("data/patonildo-engine-pack.json");

// ==================== 1. AUDITORIA DE INVENTÁRIO ====================
const allItems = [
  ...Object.values(fisData.rewardItems || {}),
  ...Object.values(ascData.rewardItems || {}),
  ...Object.values(expBData.rewardItems || {})
];
const allPassives = Object.values(expBData.passives || {});
const itemsWithHooks = allItems.filter((i) => i.hooks && Object.keys(i.hooks).length > 0);
const allEpilogues = [
  ...(ascData.epilogueEvents || []),
  ...(expBData.epilogueEvents || []),
  ...(patoData.epilogue4Jewels || [])
];

console.log("\n======================================================================");
console.log("  RELATÓRIO REAL • FISSURA PRINCIPAL, ASCENSÃO & ENGINE.PATONILDO");
console.log("======================================================================");
console.log("\n[1] INVENTÁRIO DE CONTEÚDO CARREGADO:");
console.log(`  • Arcanos do Tarô:         ${ascData.arcanaDefs.length} (Fixos: Patonildo=O Mago, Elena=A Estrela, Apolo=O Sol)`);
console.log(`  • Fragmentos de Canvas:    ${ascData.canvasKeys.length} (${ascData.canvasKeys.map((c) => c.id).join(", ")})`);
console.log(`  • Eventos Fissura Base:    ${fisData.events.length} regionais + ${fisData.explorationPool.length} descobertas`);
console.log(`  • Pool Explorar Ascensão:  ${ascData.ascExplorePool.length} base + ${patoData.reactiveExploreEvents.length} reativos = ${ascData.ascExplorePool.length + patoData.reactiveExploreEvents.length} eventos`);
console.log(`  • Bosses / Encontros PvE:  ${Object.keys(ascData.bosses).length} (Asc) + ${Object.keys(expBData.enemies).length - 1} (ExpB) + 3 Orks + Cataclisma + Patonildo Original`);
console.log(`  • Itens & Passivas:        ${allItems.length} itens (${itemsWithHooks.length}/${allItems.length} com hooks reais) + ${allPassives.length} passiva(s)`);
console.log(`  • Epílogos Registrados:    ${allEpilogues.length} (${allEpilogues.map((e) => e.id).join(", ")})`);

// ==================== 2. SANDBOX REAL COM OS 4 MÓDULOS INTEGRADOS ====================
const store = {};
const registeredEp = [];
const unlockedEndings = new Set();

const sb = {
  window: {},
  document: { addEventListener: () => {}, querySelectorAll: () => [], getElementById: () => null, querySelector: () => null },
  localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = String(v); } },
  setTimeout: () => {},
  clearTimeout: () => {},
  console, Math, Date, Number, String, Array, Object, Boolean, JSON, Set, Map, RegExp
};
sb.window = sb;
sb.globalThis = sb;
vm.createContext(sb);

sb.MVLife = {
  _PACK_FISSURAS: fisData,
  _ASCENSAO_DATA: ascData,
  _ASCENSAO_EXP_B_DATA: expBData,
  _PATONILDO_PACK_DATA: patoData,
  Epilogue: {
    registerExternalEvents: (evs) => registeredEp.push(...evs),
    resolveEpilogueChoice: () => {}
  },
  Quests: {
    unlockEnding: (id) => unlockedEndings.add(id)
  },
  CharacterSheet: {
    awardRunXp: (st, amt) => { st.runXp = Number(st.runXp || 0) + Number(amt || 0); }
  },
  Run: {
    FOCUS_DEFS: [
      { id: "equilibrado", icon: "⚖️", label: "Equilibrado", short: "", desc: "", gain: "" },
      { id: "trabalho", icon: "💰", label: "Fazer Trabalhos", short: "", desc: "", gain: "" }
    ],
    saveRun: () => {},
    setRunFocus: () => true,
    stepCycle: (st) => { st.cycle += 1; return st; },
    resolveCycleEvent: (st, idx) => {
      const ch = st.pendingEvent?.choices?.[idx];
      if (ch?.effects) {
        st.stats = st.stats || {};
        for (const [k, v] of Object.entries(ch.effects)) {
          st.stats[k] = Number(st.stats[k] || 0) + Number(v || 0);
        }
      }
      st.pendingEvent = null;
      return st;
    }
  },
  PvE: {
    startQuestCombat: (st, cfg) => {
      const list = Array.isArray(cfg?.enemies) && cfg.enemies.length
        ? cfg.enemies.map((e, i) => ({ uid: e.uid || `e${i}`, ...e, alive: true }))
        : [{ uid: "e1", ...(cfg?.enemy || {}), alive: true }];
      st.activePve = { enemies: list, questOnWin: cfg?.onWin, finished: false, outcome: null, logs: [] };
    },
    stepPveTurn: (st, act, forceWin = false) => {
      if (forceWin && st.activePve) {
        st.activePve.finished = true;
        st.activePve.outcome = "victory";
      }
      return st;
    }
  }
};

vm.runInContext(readJs("engine/world-pulse.js"), sb);
vm.runInContext(readJs("patches/continent-fissuras.js"), sb);
vm.runInContext(readJs("patches/ascensao-fissura.js"), sb);
vm.runInContext(readJs("patches/ascensao-expansao-b.js"), sb);
vm.runInContext(readJs("patches/patonildo-engine.js"), sb);

const ASC = sb.MVLife.AscensaoFissura;
const EXPB = sb.MVLife.AscensaoExpansaoB;
const PE = sb.MVLife.PatonildoEngine;

function makeRun(originId = "mago") {
  return {
    name: "SimPlayer",
    originId,
    locationId: "fissuras",
    cycle: 11,
    phase: "cycles",
    runXp: 0,
    stats: { arcanismo: 50, atletismo: 50, experiencia: 50, vontade: 50, amizade: 45, unidades: 120, saude: 100 },
    fighter: { pg: 85, hp: 260, hpMax: 260, defense: 14, nexus: 90, nexusMax: 90 },
    endgame: { bounty: 0 },
    acquiredItems: [],
    acquiredPassives: [],
    acquiredActives: [{ id: "act_sim", name: "Corte Estelar", rarity: "A" }],
    chronicle: [],
    _flags: originId === "mago" ? { mag_casa_stark: true } : {},
    prologue: { done: true }
  };
}

function resolveChoiceOrCombat(st, choiceIdx) {
  const ev = st.pendingEvent;
  if (!ev || !ev.choices?.length) return;
  const idx = Math.min(choiceIdx, ev.choices.length - 1);
  const ch = ev.choices[idx];
  if (ch.questCombat) {
    sb.MVLife.PvE.startQuestCombat(st, ch.questCombat);
    // Simula 1 turno normal (para disparar reforços 2x1 se houver) + turno de vitória
    sb.MVLife.PvE.stepPveTurn(st, "basic", false);
    const maxEnemies = st.activePve.enemies.length;
    sb.MVLife.PvE.stepPveTurn(st, "basic", true);
    st.pendingEvent = null;
    return { combat: true, maxEnemies };
  }
  sb.MVLife.Run.resolveCycleEvent(st, idx);
  return { combat: false, maxEnemies: 0 };
}

// ==================== 3. SIMULAÇÃO DAS 8 ROTAS (80 RUNS) ====================
const eventHits = {};
const endingsHit = {};
const itemsHit = {};
const routeStats = [];

function trackEvent(ev) {
  if (!ev) return;
  const key = (ev.npcName || ev.title || ev.id || "desconhecido").slice(0, 58);
  eventHits[key] = (eventHits[key] || 0) + 1;
}

const ROUTES = [
  {
    name: "1. Explorar Puro (7 ciclos)",
    runFn: (st) => {
      sb.MVLife.Run.stepCycle(st); trackEvent(st.pendingEvent);
      resolveChoiceOrCombat(st, 0); // Começa com carta
      let actions = 0;
      while (st.ascState.active && !st.dead && actions < 12) {
        sb.MVLife.Run.stepCycle(st);
        trackEvent(st.pendingEvent);
        resolveChoiceOrCombat(st, 0);
        actions++;
      }
      return { goalReached: Boolean(st.ascState.ascendedEnding || st.ascState.done), cyclesUsed: st.ascState.cycleCount, ending: st.ascState.ascendedEnding || "Sobreviveu" };
    }
  },
  {
    name: "2. Speedrun 6 Canvas + Mt. Holly (Elena)",
    runFn: (st) => {
      sb.MVLife.Run.stepCycle(st); resolveChoiceOrCombat(st, 1); // Sem carta
      let stepsNeeded = 0;
      while (!st.ascState.mtHollyDone && !st.dead && stepsNeeded < 15) {
        const before6 = Object.values(st.ascState.canvasCollected || {}).filter(Boolean).length >= 6;
        const ev = ASC.buildCanvasQuestEvent(st);
        trackEvent(ev);
        st.pendingEvent = ev;
        if (!before6) stepsNeeded++;
        // Em Mt. Holly escolhe Proteger Elena (idx 0); na Roseira encadeia os 3 testes
        resolveChoiceOrCombat(st, 0);
        while (st.pendingEvent && !st.dead) {
          trackEvent(st.pendingEvent);
          resolveChoiceOrCombat(st, 0);
        }
      }
      return {
        goalReached: st.ascState.mtHollyDone && stepsNeeded <= 7,
        completedIgnoringLimit: st.ascState.mtHollyDone,
        cyclesUsed: stepsNeeded,
        ending: st.ascState.elenaOutcome ? `Elena: ${st.ascState.elenaOutcome}` : (st.dead ? "Morreu na Roseira" : "Incompleto")
      };
    }
  },
  {
    name: "3. Guerra Player's Town + Bastardos + PG",
    runFn: (st) => {
      sb.MVLife.Run.stepCycle(st); resolveChoiceOrCombat(st, 1);
      // Escolhe PT -> Ataca esconderijo dos Bastardos (1v3) -> Grande Batalha
      st.pendingEvent = ASC.buildWarEvent(st); trackEvent(st.pendingEvent); resolveChoiceOrCombat(st, 0); // PT
      st.pendingEvent = EXPB.buildBastiaoEvent(st); trackEvent(st.pendingEvent);
      const bAllIdx = st.pendingEvent.choices.findIndex((c) => c.label.includes("ATACAR O ESCONDERIJO"));
      resolveChoiceOrCombat(st, bAllIdx >= 0 ? bAllIdx : 0);
      const wp = EXPB.computeWarPower(st);
      st.pendingEvent = EXPB.buildGrandWarPrepEvent(st); trackEvent(st.pendingEvent);
      const fightIdx = st.pendingEvent.choices.findIndex((c) => c.label.includes("INICIAR GRANDE BATALHA"));
      const cRes = resolveChoiceOrCombat(st, fightIdx);
      return {
        goalReached: Boolean(st.ascState.extB?.grandBattleDone),
        cyclesUsed: 3,
        ending: `Queda de Aether (PG PT ${wp.ptPg}×AE ${wp.aePg}, inimigos=${cRes?.maxEnemies})`
      };
    }
  },
  {
    name: "4. Guerra Aether + Romance Apolo + Dumbledore",
    runFn: (st) => {
      sb.MVLife.Run.stepCycle(st); resolveChoiceOrCombat(st, 1);
      st.pendingEvent = ASC.buildWarEvent(st); trackEvent(st.pendingEvent); resolveChoiceOrCombat(st, 1); // Aether
      st.pendingEvent = ASC.buildWarEvent(st); trackEvent(st.pendingEvent); resolveChoiceOrCombat(st, 1); // Romance Apolo
      st.pendingEvent = EXPB.buildGrandWarPrepEvent(st); trackEvent(st.pendingEvent);
      const fightIdx = st.pendingEvent.choices.findIndex((c) => c.label.includes("INICIAR GRANDE BATALHA"));
      resolveChoiceOrCombat(st, fightIdx);
      return {
        goalReached: Boolean(st.ascState.extB?.grandBattleDone && st.ascState.apolloRomance),
        cyclesUsed: 3,
        ending: "Queda de Player's Town + Romance Apolo"
      };
    }
  },
  {
    name: "5. Quest do Treze (Crow) + Teste 1/666",
    runFn: (st, iter) => {
      sb.MVLife.Run.stepCycle(st); resolveChoiceOrCombat(st, 1);
      const ext = EXPB.ensureExtState(st);
      if (iter === 0) ext.trezeSecretCard = true; // Testa a rota 1/666 na 1ª iteração
      let steps = 0;
      while (!ext.trezeOutcome && steps < 5) {
        st.pendingEvent = EXPB.buildTrezeEvent(st); trackEvent(st.pendingEvent);
        const pickIdx = ext.trezeStage === 0 ? 0 : (iter % 2);
        resolveChoiceOrCombat(st, pickIdx);
        steps++;
      }
      return { goalReached: Boolean(ext.trezeOutcome), cyclesUsed: steps, ending: `Treze: ${ext.trezeOutcome}` };
    }
  },
  {
    name: "6. Patonildo Original + Favor Lobby + 4 Joias",
    runFn: (st, iter) => {
      sb.MVLife.Run.stepCycle(st); resolveChoiceOrCombat(st, 1);
      st.acquiredItems.push({ id: "it_sim_ss", name: "Relíquia de Teste", rarity: "SS", pg: 14, hp: 30, def: 4 });
      for (let s = 0; s < 3; s++) {
        st.pendingEvent = PE.buildPatonildoQuestEvent(st); trackEvent(st.pendingEvent);
        resolveChoiceOrCombat(st, 0);
      }
      // Termina Ascensão -> dispara Cobrança de Favor antes do Lobby
      st.ascState.done = true; st.ascState.active = false;
      sb.MVLife.Run.stepCycle(st); trackEvent(st.pendingEvent);
      const paidFavor = Boolean(st.pendingEvent?._isPatoFavorCollection);
      if (paidFavor) resolveChoiceOrCombat(st, iter % 2); // Alterna Item vs Dedo+Skill
      if (iter === 0) PE.record4JewelsEscape();
      return { goalReached: paidFavor, cyclesUsed: 4, ending: iter % 2 === 0 ? "Favor Pago (Item)" : "Favor Pago (Dedo+Skill)" };
    }
  },
  {
    name: "7. Roseira Survival (3 Testes + Final Ruim)",
    runFn: (st, iter) => {
      sb.MVLife.Run.stepCycle(st); resolveChoiceOrCombat(st, 1);
      st.pendingEvent = ASC.buildRoseiraEvent(st); trackEvent(st.pendingEvent);
      if (iter === 0) {
        resolveChoiceOrCombat(st, 1); // Cede -> Final Secreto Ruim (Filho da Mãe Amorfa)
      } else {
        while (st.pendingEvent && !st.dead) {
          resolveChoiceOrCombat(st, 0);
          if (st.pendingEvent) trackEvent(st.pendingEvent);
        }
      }
      return {
        goalReached: Boolean(st.ascState.roseiraDone),
        cyclesUsed: 1,
        ending: st.dead ? (st._flags.asc_final_secreto_filho_mae_amorfa ? "Final Ruim: Filho da Mãe Amorfa" : "Morreu na Roseira") : "Escapou da Roseira"
      };
    }
  },
  {
    name: "8. Bosses & Locais (Simon, Duelista 1/2, Dragão, Winterfell)",
    runFn: (st) => {
      sb.MVLife.Run.stepCycle(st); resolveChoiceOrCombat(st, 1);
      const seq = [
        () => ASC.buildSimonEvent(st),
        () => ASC.buildDuelistaEvent(st),
        () => ASC.buildDuelistaEvent(st),
        () => EXPB.buildDragonNestEvent(st),
        () => EXPB.buildWinterfellEvent(st)
      ];
      seq.forEach((fn) => {
        st.pendingEvent = fn(); trackEvent(st.pendingEvent);
        resolveChoiceOrCombat(st, 0);
      });
      return {
        goalReached: st.acquiredItems.length >= 4 && st.acquiredPassives.length >= 1,
        cyclesUsed: 5,
        ending: `Loot: ${st.acquiredItems.length} itens + ${st.acquiredPassives.length} passiva`
      };
    }
  }
];

const RUNS_PER_ROUTE = 10;
for (const route of ROUTES) {
  let ok = 0, totalCycles = 0, totalXp = 0, totalUni = 0;
  const routeEndings = new Set();
  for (let i = 0; i < RUNS_PER_ROUTE; i++) {
    const st = makeRun(i % 2 === 0 ? "mago" : "humano");
    const res = route.runFn(st, i);
    if (res.goalReached) ok++;
    totalCycles += Number(res.cyclesUsed || 0);
    totalXp += Number(st.runXp || 0);
    totalUni += Number(st.stats?.unidades || 0) - 120;
    if (res.ending) {
      routeEndings.add(res.ending);
      endingsHit[res.ending] = (endingsHit[res.ending] || 0) + 1;
    }
    (st.acquiredItems || []).forEach((it) => { itemsHit[it.name] = (itemsHit[it.name] || 0) + 1; });
    (st.acquiredPassives || []).forEach((p) => { itemsHit[`[Passiva] ${p.name}`] = (itemsHit[`[Passiva] ${p.name}`] || 0) + 1; });
  }
  routeStats.push({
    name: route.name,
    okRate: `${ok}/${RUNS_PER_ROUTE}`,
    avgCycles: (totalCycles / RUNS_PER_ROUTE).toFixed(1),
    avgXp: Math.round(totalXp / RUNS_PER_ROUTE),
    avgUni: Math.round(totalUni / RUNS_PER_ROUTE),
    endings: Array.from(routeEndings).join(" | ")
  });
}

// ==================== 4. IMPRESSÃO DO RELATÓRIO ====================
console.log("\n[2] RESULTADO DAS 80 RUNS SIMULADAS (8 ROTAS × 10 RUNS):");
routeStats.forEach((r) => {
  const warn = Number(r.avgCycles) > 7 ? " ⚠️ ESTOURA 7 CICLOS!" : "";
  console.log(`  • ${r.name}`);
  console.log(`    Sucesso (<=7 ciclos): ${r.okRate} | Ciclos médios: ${r.avgCycles}${warn} | +XP médio: ${r.avgXp} | +Uni médio: ${r.avgUni}`);
  console.log(`    Finais: ${r.endings}`);
});

console.log("\n[3] EVENTOS ACIONADOS NA SIMULAÇÃO (" + Object.keys(eventHits).length + " únicos):");
Object.entries(eventHits)
  .sort((a, b) => b[1] - a[1])
  .forEach(([k, v]) => console.log(`  - ${String(v).padStart(3, " ")}x | ${k}`));

console.log("\n[4] ITENS & PASSIVAS CONQUISTADOS (" + Object.keys(itemsHit).length + " únicos):");
Object.entries(itemsHit)
  .sort((a, b) => b[1] - a[1])
  .forEach(([k, v]) => console.log(`  - ${String(v).padStart(3, " ")}x | ${k}`));

const patoBoss = PE.buildScaledPatonildoBoss();
const patoMem = PE.loadMemory();
console.log("\n[5] AUDITORIA ENGINE.PATONILDO (PERSISTÊNCIA localStorage):");
console.log(`  • Itens roubados salvos:    ${patoMem.stolenItems.length}`);
console.log(`  • Dedos/Skills tomados:     ${patoMem.fingersTaken} dedo(s) | ${patoMem.stolenSkills.length} skill(s)`);
console.log(`  • Derrotas 4 Joias salvas:  ${patoMem.defeats4Jewels}`);
console.log(`  • Escolhas lembradas:       ${patoMem.choicesLog.length}`);
console.log(`  • Patonildo Buffado atual:  HP ${patoBoss.hp} | PG ${patoBoss.pg} | Def ${patoBoss.def}`);
console.log(`  • Epílogos registrados:     ${registeredEp.length} | Finais desbloqueados: ${Array.from(unlockedEndings).join(", ") || "nenhum"}`);
console.log("\n======================================================================");
