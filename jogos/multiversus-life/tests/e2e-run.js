"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const BASE_DIR = path.resolve(__dirname, "..");
const RUNS_COUNT = Math.max(1, Number(process.argv[2] || 25));

function readJsonSafe(relPath, fallback = {}) {
  const full = path.join(BASE_DIR, relPath);
  if (!fs.existsSync(full)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (err) {
    console.warn(`[E2E] Aviso ao ler JSON ${relPath}: ${err.message}`);
    return fallback;
  }
}

function getOrderedScriptsFromIndex() {
  const htmlPath = path.join(BASE_DIR, "index.html");
  if (!fs.existsSync(htmlPath)) return [];
  const html = fs.readFileSync(htmlPath, "utf8");
  const scripts = [];
  for (const match of html.matchAll(/<script[^>]+src="([^"]+)"/g)) {
    const rawSrc = match[1].split("?")[0];
    if (/^https?:\/\//i.test(rawSrc) || rawSrc.startsWith("../../")) continue;
    const cleanRel = rawSrc.replace(/^\.\//, "");
    const full = path.join(BASE_DIR, cleanRel);
    if (fs.existsSync(full) && !scripts.includes(cleanRel)) {
      scripts.push(cleanRel);
    }
  }
  return scripts;
}

function createGameSandbox() {
  const storage = new Map();
  const noopEl = {
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {},
    getAttribute: () => null,
    appendChild() {},
    remove() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    querySelector: () => null,
    querySelectorAll: () => []
  };

  const sandbox = {
    console: {
      log: () => {},
      warn: () => {},
      error: (msg) => {
        sandbox._consoleErrors.push(String(msg));
      }
    },
    _consoleErrors: [],
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Boolean,
    JSON,
    Set,
    Map,
    RegExp,
    Error,
    TypeError,
    RangeError,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    setTimeout: (fn) => {
      if (typeof fn === "function") {
        try { fn(); } catch (_) {}
      }
      return 0;
    },
    clearTimeout: () => {},
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); },
      removeItem: (k) => { storage.delete(k); }
    },
    sessionStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); },
      removeItem: (k) => { storage.delete(k); }
    },
    navigator: { userAgent: "NodeE2ERunner/3.0" },
    location: { href: "http://localhost/e2e" },
    alert: () => {},
    confirm: () => true,
    prompt: () => null,
    document: {
      body: noopEl,
      head: noopEl,
      documentElement: noopEl,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() { return true; },
      createElement: () => ({ ...noopEl })
    },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    window: null
  };

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const scriptList = getOrderedScriptsFromIndex();
  const loaded = [];
  for (const rel of scriptList) {
    if (rel === "app.js") continue;
    const code = fs.readFileSync(path.join(BASE_DIR, rel), "utf8");
    vm.runInContext(code, sandbox, { filename: rel });
    loaded.push(rel);
  }

  return { sandbox, loaded };
}

function loadAllDataPacks() {
  const dataDir = path.join(BASE_DIR, "data");
  const packs = {};
  if (fs.existsSync(dataDir)) {
    for (const file of fs.readdirSync(dataDir).filter((f) => f.endsWith(".json"))) {
      packs[file] = readJsonSafe(path.join("data", file), {});
    }
  }
  return packs;
}

function hasInvalidNumbers(obj, pathLabel = "state", depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 5) return null;
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "number" && Number.isNaN(v)) {
      return `${pathLabel}.${k} is NaN`;
    }
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const nested = hasInvalidNumbers(v, `${pathLabel}.${k}`, depth + 1);
      if (nested) return nested;
    }
  }
  return null;
}

function buildFullRules(packs) {
  const base = packs["rules.json"] || {};
  const exp = packs["expansion-pack.json"] || {};
  return {
    ...base,
    origins: Array.isArray(base.origins) && base.origins.length ? base.origins : (exp.origins || [{ id: "humano", name: "Humano", mods: {} }]),
    locations: Array.isArray(base.locations) && base.locations.length ? base.locations : (exp.locations || [{ id: "fissuras", name: "As Fissuras" }]),
    potentials: Array.isArray(base.potentials) && base.potentials.length ? base.potentials : [{ code: "A", maxPct: 140 }],
    classes: Array.isArray(base.classes) && base.classes.length ? base.classes : (exp.classes || [{ id: "estrategista", name: "Estrategista", focus: "mente" }])
  };
}

function tryStartCombatInLobby(Run, Combat, state) {
  if (!state || state.activeCombat) return state;
  try {
    if (typeof Run.startFeastFight === "function" && Array.isArray(state.rivals) && state.rivals.length > 0) {
      const idx = state.rivals.findIndex((r) => r && r.alive !== false && !r.surrendered);
      if (idx >= 0) {
        const next = Run.startFeastFight(state, idx);
        if (next && typeof next === "object") return next;
      }
    }
  } catch (_) {}

  try {
    if (Combat && typeof Combat.createCombat === "function" && Array.isArray(state.rivals) && state.rivals.length > 0) {
      const target = state.rivals.find((r) => r && r.alive !== false && !r.surrendered) || state.rivals[0];
      const enemy = target.fighter || {
        name: target.name || "Competidor",
        hp: 140,
        hpMax: 140,
        nexus: 60,
        nexusMax: 60,
        pg: 48,
        def: 8
      };
      const player = state.fighter || {
        name: state.name || "Viajante",
        hp: 200,
        hpMax: 200,
        nexus: 80,
        nexusMax: 80,
        pg: 55,
        def: 10
      };
      state.activeCombat = Combat.createCombat({
        player,
        enemy,
        scenario: state.currentZone || "aberto"
      });
    }
  } catch (_) {}
  return state;
}

function runSingleSimulation(sandbox, packs, rules, runIdx) {
  const telemetry = {
    runIdx,
    errors: [],
    diedInCycles: false,
    cyclesCompleted: 0,
    finalCycle: 0,
    lobbyEntered: false,
    daysSimulated: 0,
    finalDay: 0,
    combatsPlayed: 0,
    combatTurnsTotal: 0,
    combatWins: 0,
    combatLosses: 0,
    combatHitCap: 0,
    combatSurrenders: 0,
    epilogueStarted: false,
    epilogueChapters: 0,
    pveCombatsPlayed: 0,
    shopPurchases: 0,
    finalEndingTitle: null,
    nemesisCount: 0,
    biographyEntries: 0,
    clocksSnapshot: null
  };

  const Run = sandbox.MVLife?.Run;
  const Combat = sandbox.MVLife?.Combat;
  const Epilogue = sandbox.MVLife?.Epilogue;

  if (!Run || typeof Run.createNewRun !== "function") {
    telemetry.errors.push("MVLife.Run.createNewRun indisponível.");
    return telemetry;
  }

  const eventsData = packs["events.json"] || {};
  const namesData = packs["names.json"] || {};
  const areasData = packs["adventure-areas.json"] || null;
  const expansionData = packs["expansion-pack.json"] || null;
  if (expansionData) sandbox.MVLife._EXPANSION = expansionData;

  const oriObj = rules.origins[runIdx % rules.origins.length] || rules.origins[0];
  const locObj = rules.locations[runIdx % rules.locations.length] || rules.locations[0];
  const potObj = rules.potentials[runIdx % rules.potentials.length] || rules.potentials[0];

  let state;
  try {
    state = Run.createNewRun({
      name: `E2E_Viajante_${runIdx + 1}`,
      originId: oriObj.id || "humano",
      locationId: locObj.id || "fissuras",
      potential: potObj.code || "A",
      rules
    });
  } catch (err) {
    telemetry.errors.push(`createNewRun falhou: ${err.message}`);
    return telemetry;
  }

  const foci = ["equilibrado", "treino_magico", "treino_fisico", "procurar_mestre", "descansar"];


  function playActivePveIfAny() {
    const PvE = sandbox.MVLife?.PvE;
    if (!PvE || !state?.activePve) return;
    let guard = 0;
    while (state?.activePve && !state.activePve.finished && guard < 30) {
      guard++;
      try {
        const hasAct = Array.isArray(state.acquiredActives) && state.acquiredActives.length > 0 && (state.fighter?.nexus || 0) >= (state.acquiredActives[0]?.cost || 12);
        PvE.stepPveTurn(state, hasAct ? "active" : "basic", hasAct ? 0 : -1, 0);
      } catch (err) {
        telemetry.errors.push(`Turno PvE falhou: ${err.message}`);
        break;
      }
    }
    if (state?.activePve) {
      telemetry.pveCombatsPlayed++;
      const retP = state.activePve.returnPhase || (state.day ? "adventure_day" : "cycles");
      if (state.activePve.finished && state.activePve.outcome !== "loss") {
        state.activePve = null;
        if (state.phase === "pve_combat") state.phase = retP;
      } else if (!state.activePve.finished) {
        PvE.stepPveTurn(state, "retreat");
      }
    }
  }

  function playActiveCombatIfAny() {
    playActivePveIfAny();
    let guard = 0;
    while (state?.activeCombat && !state.activeCombat.ended && guard < 45) {
      guard++;
      telemetry.combatTurnsTotal++;
      try {
        const c = state.activeCombat;
        if (c.pendingEnemyActiveReaction && Combat?.resolveActiveSkillReaction) {
          Combat.resolveActiveSkillReaction(c, "defender");
          continue;
        }
        const sk = Array.isArray(c.player?.actives) && c.player.actives.length > 0 ? c.player.actives[0] : null;
        const choice = sk && (c.player?.nexus || 0) >= (sk.nexusCost || sk.cost || 8)
          ? { action: "ataque", activeSkill: sk, useWeakpoint: true }
          : { action: "ataque", attackMode: "fisico", useWeakpoint: false };

        if (Combat?.preparePlayerTurn) {
          const prep = Combat.preparePlayerTurn(c, choice);
          if (prep && prep.requiresReaction && Combat?.resolveActiveSkillReaction) {
            Combat.resolveActiveSkillReaction(c, "defender");
          }
        }
      } catch (err) {
        telemetry.errors.push(`Turno de combate falhou: ${err.message}`);
        break;
      }
    }

    if (state?.activeCombat) {
      const c = state.activeCombat;
      telemetry.combatsPlayed++;
      if (!c.ended && guard >= 45) telemetry.combatHitCap++;
      if (c.surrendered || c.winner === "surrender") telemetry.combatSurrenders++;
      if (c.winner === "player") telemetry.combatWins++;
      else telemetry.combatLosses++;

      if (typeof Run.finishCombatInRun === "function") {
        try {
          state = Run.finishCombatInRun(state);
        } catch (err) {
          telemetry.errors.push(`finishCombatInRun falhou: ${err.message}`);
        }
      } else {
        state.activeCombat = null;
      }
    }
  }

  // 1) Simular até 20 ciclos anuais
  for (let c = 0; c < 20; c++) {
    if (state.phase !== "cycles") break;
    const focus = foci[c % foci.length];
    try {
      if (typeof Run.setRunFocus === "function") Run.setRunFocus(state, focus);
      if (typeof Run.stepCycle === "function") {
        Run.stepCycle(state, focus, rules, eventsData, namesData, null, expansionData);
      }
      if (state.pendingEvent && Array.isArray(state.pendingEvent.choices) && state.pendingEvent.choices.length > 0) {
        if (typeof Run.resolveCycleEvent === "function") {
          Run.resolveCycleEvent(state, 0, rules, expansionData);
        }
      }
      playActiveCombatIfAny();
      telemetry.cyclesCompleted++;
      if (state.phase === "dead" || (state.stats && state.stats.saude <= 0)) {
        telemetry.diedInCycles = true;
        break;
      }
    } catch (err) {
      telemetry.errors.push(`Ciclo ${c + 1} falhou: ${err.message}`);
      break;
    }
  }
  telemetry.finalCycle = Number(state.cycle || telemetry.cyclesCompleted || 0);

  // 2) Forçar entrada no Lobby quando ainda estiver em ciclos e simular dias/noites
  try {
    if (state.phase === "cycles" && !telemetry.diedInCycles) {
      if (typeof Run.enterAdventure === "function") {
        Run.enterAdventure(state, rules, eventsData, namesData, null, null, areasData);
      } else if (typeof Run.advanceToLobby === "function") {
        Run.advanceToLobby(state, rules, eventsData, namesData, null, null, areasData);
      }
    }
    if (state.phase && state.phase.startsWith("adventure")) {
      telemetry.lobbyEntered = true;
      const PA = sandbox.MVLife?.PendingAffairs;
      if (PA?.getPreLobbyShopCatalog && PA?.buyPreLobbyItem) {
        const cat = PA.getPreLobbyShopCatalog(state);
        const affordable = cat.find((x) => !x.soldOut && (state.stats?.unidades || 0) >= x.cost);
        if (affordable && PA.buyPreLobbyItem(state, affordable.id).ok) telemetry.shopPurchases++;
      }
    }
  } catch (err) {
    telemetry.errors.push(`enterAdventure falhou: ${err.message}`);
  }

  const dayActions = ["investigar", "conversar", "procurar_base", "preparar"];
  for (let d = 0; d < 14; d++) {
    if (!state.phase || !state.phase.startsWith("adventure")) break;
    telemetry.daysSimulated++;
    try {
      if (state.pendingEvent && Array.isArray(state.pendingEvent.choices) && state.pendingEvent.choices.length > 0) {
        if (typeof Run.resolveDayEvent === "function") {
          Run.resolveDayEvent(state, 0);
        } else {
          state.pendingEvent = null;
        }
      }
      playActiveCombatIfAny();

      if (d % 3 === 1 && !state.activeCombat) {
        state = tryStartCombatInLobby(Run, Combat, state) || state;
        playActiveCombatIfAny();
      }

      if (state.phase === "adventure_day" && typeof Run.doDayAction === "function") {
        Run.doDayAction(state, dayActions[d % dayActions.length], eventsData);
        if (state.pendingEvent && Array.isArray(state.pendingEvent.choices) && state.pendingEvent.choices.length > 0 && typeof Run.resolveDayEvent === "function") {
          Run.resolveDayEvent(state, 0);
        }
        playActiveCombatIfAny();
      }

      if (state.phase === "adventure_night" && typeof Run.doNightAction === "function") {
        Run.doNightAction(state, "vigiar", eventsData);
        playActiveCombatIfAny();
      }
    } catch (err) {
      telemetry.errors.push(`Dia ${d + 1} falhou: ${(err.stack || err.message).split('\n').slice(0, 2).join(' @ ').trim()}`);
      break;
    }
  }
  telemetry.finalDay = Number(state.day || telemetry.daysSimulated || 0);

  // 3) Avaliar elegibilidade do Epílogo e testar fluxo completo quando possível
  if (Epilogue && typeof Epilogue.canEnterEpilogue === "function") {
    try {
      if (Epilogue.canEnterEpilogue(state)) {
        telemetry.epilogueStarted = true;
        Epilogue.startEpilogue(state);
        for (let step = 0; step < 8; step++) {
          const ep = Epilogue.ensureState(state);
          if (ep.done) break;
          const ev = ep.currentEvent || Epilogue.chooseFocus(state, "auto");
          if (ev && Array.isArray(ev.choices) && ev.choices.length > 0) {
            Epilogue.applyChoice(state, 0);
            telemetry.epilogueChapters++;
          } else {
            break;
          }
        }
        const epFinal = Epilogue.ensureState(state);
        if (!epFinal.done && typeof Epilogue.finalizeEpilogue === "function") {
          Epilogue.finalizeEpilogue(state);
        }
        telemetry.finalEndingTitle = epFinal.finalEnding?.title || null;
      }
    } catch (err) {
      telemetry.errors.push(`Epílogo falhou: ${err.message}`);
    }
  }

  telemetry.nemesisCount = Array.isArray(state.nemeses) ? state.nemeses.length : 0;
  telemetry.biographyEntries = Array.isArray(state.livingWorld?.biography) ? state.livingWorld.biography.length : 0;
  telemetry.clocksSnapshot = state.worldPulse?.clocks ? { ...state.worldPulse.clocks } : null;

  const nanCheck = hasInvalidNumbers(state.stats, "stats") || hasInvalidNumbers(state.fighter, "fighter");
  if (nanCheck) telemetry.errors.push(`Valor inválido detectado: ${nanCheck}`);

  return telemetry;
}

function main() {
  const startMs = Date.now();
  const { sandbox, loaded } = createGameSandbox();
  const packs = loadAllDataPacks();
  const rules = buildFullRules(packs);

  const results = [];
  for (let i = 0; i < RUNS_COUNT; i++) {
    results.push(runSingleSimulation(sandbox, packs, rules, i));
  }

  const elapsedMs = Date.now() - startMs;
  const allErrors = results.flatMap((r) => r.errors.map((e) => `Run #${r.runIdx + 1}: ${e}`));
  const consoleErrs = sandbox._consoleErrors || [];

  const avg = (fn) => (results.reduce((acc, r) => acc + fn(r), 0) / Math.max(1, results.length)).toFixed(1);
  const sum = (fn) => results.reduce((acc, r) => acc + fn(r), 0);

  const endingCounts = {};
  for (const r of results) {
    if (r.finalEndingTitle) {
      endingCounts[r.finalEndingTitle] = (endingCounts[r.finalEndingTitle] || 0) + 1;
    }
  }

  const clockTotals = {};
  for (const r of results) {
    if (r.clocksSnapshot) {
      for (const [k, v] of Object.entries(r.clocksSnapshot)) {
        clockTotals[k] = (clockTotals[k] || 0) + Number(typeof v === 'object' && v !== null ? (v.value || 0) : (v || 0));
      }
    }
  }

  console.log("=== RELATÓRIO E2E EXPANDIDO • MULTIVERSUS LIFE ===");
  console.log(`Ambiente: ${loaded.length} scripts | ${Object.keys(packs).length} JSONs | ${RUNS_COUNT} runs | ${elapsedMs}ms`);
  console.log(`Ciclos: média ${avg((r) => r.cyclesCompleted)} | Mortes nos ciclos: ${sum((r) => r.diedInCycles ? 1 : 0)}/${RUNS_COUNT}`);
  console.log(`Lobby: entrou ${sum((r) => r.lobbyEntered ? 1 : 0)}/${RUNS_COUNT} | Dias simulados (média): ${avg((r) => r.daysSimulated)}`);
  console.log(`PvE Unificado (Hordas/Quests): ${sum((r) => r.pveCombatsPlayed)} | Compras Loja Pré-Lobby: ${sum((r) => r.shopPurchases)}`);
  console.log(`Combates: ${sum((r) => r.combatsPlayed)} | Vitórias: ${sum((r) => r.combatWins)} | Derrotas: ${sum((r) => r.combatLosses)} | Rendição: ${sum((r) => r.combatSurrenders)} | Atingiu teto 45 turnos: ${sum((r) => r.combatHitCap)}`);
  console.log(`Turnos médios/luta: ${sum((r) => r.combatsPlayed) ? (sum((r) => r.combatTurnsTotal) / sum((r) => r.combatsPlayed)).toFixed(1) : "0.0"}`);
  console.log(`Mundo & Narrativa: ${sum((r) => r.nemesisCount)} Nêmesis | Média ${avg((r) => r.biographyEntries)} entradas no Diário`);
  if (Object.keys(clockTotals).length > 0) {
    const clockAvg = Object.entries(clockTotals).map(([k, v]) => `${k}: ${(v / RUNS_COUNT).toFixed(1)}`).join(" | ");
    console.log(`Relógios médios: ${clockAvg}`);
  }
  console.log(`Epílogo: iniciados ${sum((r) => r.epilogueStarted ? 1 : 0)}/${RUNS_COUNT} | Capítulos jogados: ${sum((r) => r.epilogueChapters)}`);
  if (Object.keys(endingCounts).length > 0) {
    console.log("Finais obtidos na amostra:", endingCounts);
  }

  if (consoleErrs.length > 0) {
    console.log(`Erros de console (${consoleErrs.length}):`);
    consoleErrs.slice(0, 10).forEach((err) => console.log("  -", err));
  }

  if (allErrors.length > 0) {
    console.error(`FALHAS E2E (${allErrors.length}):`);
    allErrors.forEach((err) => console.error("  ✖", err));
    process.exitCode = 1;
    return;
  }

  console.log("✅ GATE E2E APROVADO SEM EXCEÇÕES OU NaN.");
}

main();
