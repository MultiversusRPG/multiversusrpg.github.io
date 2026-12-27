#!/usr/bin/env node
/**
 * DEFINITIVE FUZZER • MULTIVERSUS LIFE
 * Uso:
 *   ./jogos/multiversus-life/fuzz.sh
 *   ./jogos/multiversus-life/fuzz.sh --quick
 *   node jogos/multiversus-life/tests/definitive-fuzzer.js --runs=60 --trials=8
 */
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const BASE = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const isQuick = args.includes("--quick");
const getArgNum = (name, def) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? Math.max(1, Number(hit.split("=")[1]) || def) : def;
};
const RUNS_COUNT = isQuick ? 16 : getArgNum("runs", 40);
const BOSS_TRIALS = isQuick ? 4 : getArgNum("trials", 8);

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(BASE, rel), "utf8"));

function makeMockElement(tag = "div") {
  const el = {
    tagName: String(tag).toUpperCase(),
    style: {},
    dataset: {},
    children: [],
    innerHTML: "",
    textContent: "",
    value: "",
    disabled: false,
    className: "",
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    addEventListener: () => {},
    removeEventListener: () => {},
    appendChild: (c) => { el.children.push(c); return c; },
    insertBefore: (c) => { el.children.unshift(c); return c; },
    remove: () => {},
    after: () => {},
    closest: () => null,
    querySelector: () => null,
    querySelectorAll: () => []
  };
  return el;
}

async function main() {
  const startedAt = Date.now();
  const reportLines = [];
  const log = (line = "") => { console.log(line); reportLines.push(line); };

  // ==================== BATERIA 1: JSONs, SINTAXE & HIGIENE DE UI ====================
  const dataDir = path.join(BASE, "data");
  const jsonFiles = fs.readdirSync(dataDir).filter((f) => f.endsWith(".json"));
  const jsonErrors = [];
  for (const f of jsonFiles) {
    try { JSON.parse(fs.readFileSync(path.join(dataDir, f), "utf8")); }
    catch (e) { jsonErrors.push(`${f}: ${e.message}`); }
  }

  const indexHtml = fs.readFileSync(path.join(BASE, "index.html"), "utf8");
  const scriptMatches = [...indexHtml.matchAll(/<script\s+src="\.\/([^"?]+)(?:\?[^"]*)?"/g)].map((m) => m[1]);
  const engineAndPatches = scriptMatches.filter((s) => (s.startsWith("engine/") || s.startsWith("patches/")) && s.endsWith(".js"));

  const hygieneChecks = [
    { name: "Rótulo 'Mundo Vivo v3.0' no world-pulse", file: "engine/world-pulse.js", rx: /chips:\s*\["Mundo Vivo v3\.0"\]/ },
    { name: "Rótulo '(World Remember)' na UI", file: "patches/world-remember.js", rx: /\(World Remember\)/ },
    { name: "Frase duplicada 'dividindo os meses'", file: "engine/living-world.js", rx: /dividindo os meses/ }
  ];
  const hygieneFails = hygieneChecks.filter((c) => c.rx.test(fs.readFileSync(path.join(BASE, c.file), "utf8"))).map((c) => c.name);

  // ==================== SANDBOX COMPLETO (63/63 SCRIPTS DO index.html + FETCH LOCAL) ====================
  const store = {};
  const bodyEl = makeMockElement("body");
  const sb = {
    window: {},
    addEventListener: () => {},
    removeEventListener: () => {},
    location: { href: "http://localhost/", pathname: "/", search: "", hash: "" },
    document: {
      body: bodyEl,
      head: makeMockElement("head"),
      addEventListener: () => {},
      removeEventListener: () => {},
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag) => makeMockElement(tag)
    },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      clear: () => { Object.keys(store).forEach((k) => delete store[k]); }
    },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    MutationObserver: class { observe() {} disconnect() {} },
    fetch: (url) => {
      const clean = String(url || "").replace(/^\.\//, "").split("?")[0];
      const full = path.join(BASE, clean);
      if (!fs.existsSync(full)) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve(null), text: () => Promise.resolve("") });
      const raw = fs.readFileSync(full, "utf8");
      return Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve(raw),
        json: () => Promise.resolve(JSON.parse(raw))
      });
    },
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    Buffer, console, Math, Date, Number, String, Array, Object, Boolean, JSON, Set, Map, RegExp, Promise, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, escape, unescape
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  sb.MVLife = { _SIM_MODE: true };

  const loadErrors = [];
  for (const rel of engineAndPatches) {
    const full = path.join(BASE, rel);
    if (!fs.existsSync(full)) { loadErrors.push(`Ausente: ${rel}`); continue; }
    try {
      vm.runInContext(fs.readFileSync(full, "utf8"), sb, { filename: rel });
    } catch (e) {
      loadErrors.push(`${rel}: ${e.message}`);
    }
  }
  await new Promise((r) => setTimeout(r, 60));

  const MV = sb.MVLife;
  const rules = readJson("data/rules.json");
  const eventsData = readJson("data/events.json");
  const namesData = readJson("data/names.json");
  const expData = fs.existsSync(path.join(BASE, "data/expansion-pack.json")) ? readJson("data/expansion-pack.json") : {};
  MV._RULES = rules;
  if (typeof MV.PacksLoader?.loadAll === "function") {
    try { await MV.PacksLoader.loadAll(); } catch (_) {}
  }

  // ==================== FUNÇÕES DE JOGADOR REAL ====================
  function spendAllLevelUps(st) {
    let spent = 0;
    while (Number(st.pendingLevelUps || 0) > 0 && spent < 20) {
      if (st.pendingEvent) break;
      const attrChoice = st.originId === "mago" ? "arcanismo" : (st.originId === "monstro" ? "atletismo" : "vontade");
      const skillTarget = (st.acquiredActives?.length) ? "active:0" : ((st.acquiredPassives?.length) ? "passive:0" : "");
      try {
        const res = MV.PvE?.applyLevelUpChoice?.(st, attrChoice, skillTarget);
        if (res && res.ok === false) break;
        spent++;
      } catch (_) {
        break;
      }
    }
    return spent;
  }

  function fightActivePve(st) {
    let turns = 0;
    const xpBefore = Number(st.lobbyXp || 0) + Number(st.lobbyLevel || 1) * 1000;
    while (st.activePve && !st.activePve.finished && turns < 35) {
      turns++;
      const f = st.fighter || {};
      const hpRatio = (f.hp || 0) / Math.max(1, f.hpMax || 180);
      const actives = st.acquiredActives || [];
      const usableIdx = actives.findIndex((a) => (f.nexus || 0) >= (a.cost || 10));
      let act = "basic";
      let aIdx = -1;
      if (hpRatio < 0.28 && usableIdx < 0) act = "defend";
      else if (usableIdx >= 0) { act = "active"; aIdx = usableIdx; }
      else if (turns % 3 === 0) act = "counter";
      MV.PvE.stepPveTurn(st, act, aIdx, 0);
    }
    const outcome = st.activePve?.outcome || "unknown";
    const builtFighter = st.fighter ? { pg: Math.round(st.fighter.pg || 0), hpMax: Math.round(st.fighter.hpMax || 0), def: Math.round(st.fighter.defense || 0), nxMax: Math.round(st.fighter.nexusMax || 0) } : null;
    try {
      if (typeof MV.PvE?.finishPveAndReturn === "function") MV.PvE.finishPveAndReturn(st);
    } catch (_) {
      st.activePve = null;
      st.phase = "cycles";
    }
    const xpAfter = Number(st.lobbyXp || 0) + Number(st.lobbyLevel || 1) * 1000;
    return { outcome, turns, xpGained: Math.max(0, xpAfter - xpBefore), builtFighter };
  }

  function measureFighterReal(st) {
    // Usa startQuestCombat num clone descartável para medir exatamente os stats de combate reais!
    const clone = JSON.parse(JSON.stringify(st));
    clone.phase = "cycles";
    clone.pendingEvent = null;
    clone.activePve = null;
    MV.PvE.startQuestCombat(clone, { enemy: { name: "Dummy", hp: 100, hpMax: 100, pg: 10, def: 5, alive: true } }, rules);
    const f = clone.fighter || {};
    return {
      level: Number(st.lobbyLevel || 1),
      pg: Math.round(f.pg || f.basePg || f.power || 55),
      hpMax: Math.round(f.hpMax || 180),
      def: Math.round(f.def ?? f.defense ?? 8),
      nxMax: Math.round(f.nexusMax || 90),
      uni: Math.round(st.stats?.unidades || 0),
      items: (st.acquiredItems || []).length,
      actives: (st.acquiredActives || []).length,
      passives: (st.acquiredPassives || []).length
    };
  }

  // ==================== BATERIA 2: SIMULAÇÃO DE RUNS REAIS ====================
  const CONTINENTS = ["eltoriel", "cidade_progresso", "continente_negro", "kurushimu", "inglaterra", "fissuras", "italia", "grecia"];
  const ORIGINS = ["humano", "mago", "monstro", "divindade"];
  const FOCUSES = ["treino_fisico", "procurar_itens", "treino_magico", "procurar_mestre", "equilibrado", "trabalho", "experiencia", "social"];

  const midStates = [];
  const lateStates = [];
  const midMetrics = [];
  const lateMetrics = [];

  let runExceptions = 0;
  let nanStats = 0;
  let badChronicleLines = 0;
  const badChronicleSamples = [];
  let totalQuestsHit = 0;
  let totalPveFought = 0;
  let totalPveWins = 0;
  let totalPveLosses = 0;
  let lossXpEvents = 0;
  let totalLevelUps = 0;
  let runDeaths = 0;
  const runtimeErrSamples = [];

  for (let i = 0; i < RUNS_COUNT; i++) {
    const loc = CONTINENTS[i % CONTINENTS.length];
    const ori = ORIGINS[Math.floor(i / CONTINENTS.length) % ORIGINS.length];
    const pot = ["C", "B", "A", "S"][i % 4];
    let st;
    try {
      st = MV.Run.createNewRun({
        name: `FuzzHero_${i}`, originId: ori, locationId: loc, potential: pot,
        rules, eventsData, namesData, expansionData: expData
      });
    } catch (e) {
      runExceptions++;
      runtimeErrSamples.push(`createNewRun(${loc}/${ori}): ${e.message}`);
      continue;
    }

    for (let step = 0; step < 24; step++) {
      if (st.dead || st.phase !== "cycles" || Number(st.cycle || 1) >= 19) break;
      try {
        const foc = (st.stats?.saude || 90) < 35 ? "descansar" : FOCUSES[(i + step) % FOCUSES.length];
        MV.Run.stepCycle(st, foc, rules, eventsData, namesData, null, expData);

        let chainGuard = 0;
        while (st.pendingEvent && st.pendingEvent.choices?.length && chainGuard < 4) {
          chainGuard++;
          if (st.pendingEvent._questId || /^q\d+_/.test(String(st.pendingEvent.id || ""))) totalQuestsHit++;
          const choices = st.pendingEvent.choices;
          let pickIdx = 0;
          if ((st.stats?.saude || 80) < 50) {
            const nonCombat = choices.findIndex((c) => !c.questCombat);
            if (nonCombat >= 0) pickIdx = nonCombat;
          } else {
            const combatIdx = choices.findIndex((c) => c.questCombat);
            if (combatIdx >= 0 && Math.random() < 0.7) pickIdx = combatIdx;
          }
          MV.Run.resolveCycleEvent(st, pickIdx, rules, expData);

          if (st.phase === "pve_combat" && st.activePve) {
            totalPveFought++;
            const res = fightActivePve(st);
            if ((res.outcome === "win" || res.outcome === "victory")) totalPveWins++;
            else {
              totalPveLosses++;
              if (res.xpGained > 0) lossXpEvents++;
            }
          }
        }

        // Simula também XP orgânico de exploração/quests se o ciclo avançou após o prólogo
        if (Number(st.cycle || 0) >= 11 && typeof MV.PvE?.grantXp === "function") {
          MV.PvE.grantXp(st, 55, "Ciclo");
        }
        totalLevelUps += spendAllLevelUps(st);

        if (Number(st.cycle || 0) >= 14 && !st._midSaved) {
          st._midSaved = true;
          midMetrics.push(measureFighterReal(st));
          midStates.push(JSON.parse(JSON.stringify(st)));
        }
        if (Number(st.cycle || 0) >= 18 && !st._lateSaved) {
          st._lateSaved = true;
          lateMetrics.push(measureFighterReal(st));
          lateStates.push(JSON.parse(JSON.stringify(st)));
        }
      } catch (e) {
        runExceptions++;
        if (runtimeErrSamples.length < 5) runtimeErrSamples.push(`Run ${i} (${loc} C${st.cycle}): ${e.message}`);
        break;
      }
    }

    if (st.dead) runDeaths++;
    for (const v of Object.values(st.stats || {})) {
      if (Number.isNaN(v) || v === undefined) nanStats++;
    }
    for (const entry of (st.chronicle || []).slice(0, 30)) {
      const txt = String(entry?.text || "") + " " + (entry?.chips || []).join(" ");
      if (/\bNaN\b|\bundefined\b|\[object Object\]|Mundo Vivo v3\.0|recursos adicionaisXP/.test(txt)) {
        badChronicleLines++;
        if (badChronicleSamples.length < 5) badChronicleSamples.push(txt.slice(0, 120));
      }
    }
  }

  const avg = (arr, k) => arr.length ? Math.round(arr.reduce((a, x) => a + Number(x[k] || 0), 0) / arr.length) : 0;
  const midAvg = { lvl: avg(midMetrics, "level"), pg: avg(midMetrics, "pg"), hpMax: avg(midMetrics, "hpMax"), def: avg(midMetrics, "def"), nxMax: avg(midMetrics, "nxMax"), uni: avg(midMetrics, "uni"), items: avg(midMetrics, "items"), actives: avg(midMetrics, "actives") };
  const lateAvg = { lvl: avg(lateMetrics, "level"), pg: avg(lateMetrics, "pg"), hpMax: avg(lateMetrics, "hpMax"), def: avg(lateMetrics, "def"), nxMax: avg(lateMetrics, "nxMax"), uni: avg(lateMetrics, "uni"), items: avg(lateMetrics, "items"), actives: avg(lateMetrics, "actives") };

  // ==================== BATERIA 3: BALANCEAMENTO DE TODOS OS COMBATES PvE (SOLO vs 2 vs 3 ALIADOS) ====================
  const allEnemies = [];
  function collectEnemies(obj, src) {
    if (!obj || typeof obj !== "object") return;
    if (Array.isArray(obj)) { obj.forEach((x) => collectEnemies(x, src)); return; }
    if (typeof obj.name === "string" && typeof obj.hp === "number" && typeof obj.pg === "number") {
      allEnemies.push({ source: src, name: obj.name, hp: obj.hp, pg: obj.pg, def: obj.def || 10, skills: Array.isArray(obj.skills) ? obj.skills : [] });
      return;
    }
    for (const v of Object.values(obj)) { if (v && typeof v === "object") collectEnemies(v, src); }
  }
  for (const f of jsonFiles) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(dataDir, f), "utf8"));
      if (parsed.enemies) collectEnemies(parsed.enemies, f);
      if (parsed.bosses) collectEnemies(parsed.bosses, f);
    } catch (_) {}
  }
  const uniqueEnemies = Array.from(new Map(allEnemies.map((e) => [e.name, e])).values());

  function simulateBoss(enemyDef, tplState, partySize) {
    const st = JSON.parse(JSON.stringify(tplState));
    st.phase = "cycles";
    st.pendingEvent = null;
    st.activePve = null;
    st.worldBonds = [];
    st.partyState = null;

    if (partySize > 0 && MV.PartySystem) {
      for (let k = 0; k < partySize; k++) {
        const id = `sim_ally_${k}`;
        st.worldBonds.push({ id, name: `Aliado_${k + 1}`, icon: "🛡️", affinity: 70, role: "Aliado", _scaled100: true });
        MV.PartySystem.recruitToParty(st, id);
      }
    }
    const enCopy = { ...JSON.parse(JSON.stringify(enemyDef)), hpMax: enemyDef.hp, alive: true };
    MV.PvE.startQuestCombat(st, { enemy: enCopy }, rules);
    const res = fightActivePve(st);
    return { win: (res.outcome === "win" || res.outcome === "victory"), turns: res.turns, xpOnLoss: (res.outcome !== "win" && res.outcome !== "victory") ? res.xpGained : null };
  }

  let bossDefeatXpWorks = false;
  const bossResults = uniqueEnemies.map((en) => {
    const isLate = en.hp >= 340;
    const tier = isLate ? "LATE(C18)" : "MID(C14) ";
    const pool = isLate ? (lateStates.length ? lateStates : midStates) : midStates;

    const runBatch = (pSize) => {
      if (!pool.length) return { wr: 0, avgTurns: "0.0" };
      let wins = 0, turnsSum = 0;
      for (let t = 0; t < BOSS_TRIALS; t++) {
        const r = simulateBoss(en, pool[t % pool.length], pSize);
        if (r.win) wins++;
        if (r.xpOnLoss && r.xpOnLoss > 0) bossDefeatXpWorks = true;
        turnsSum += r.turns;
      }
      return { wr: Math.round((wins / BOSS_TRIALS) * 100), avgTurns: (turnsSum / BOSS_TRIALS).toFixed(1) };
    };

    return {
      name: en.name.slice(0, 42),
      source: en.source.replace(".json", ""),
      tier,
      hp: en.hp,
      pg: en.pg,
      solo: runBatch(0),
      duo: runBatch(2),
      trio: runBatch(3)
    };
  });

  // ==================== BATERIA 4: SISTEMAS CORE ====================
  const checks = [];
  const check = (name, fn) => {
    try { fn(); checks.push({ name, ok: true }); }
    catch (e) { checks.push({ name, ok: false, err: e.message }); }
  };

  check("Mural Slay the Spire (injeta na Pool, 0 item grátis turno 1)", () => {
    MV.AchievementsV2?.unlockAchievement?.("pato_4_joias");
    MV.AchievementsV2?.unlockAchievement?.("asc_arcano_hellania");
    const buy = MV.LegacyArenaX1.unlockMuralItem("leg_anel_viajante");
    if (!buy.ok) throw new Error(buy.msg);
    const pools = MV.ArsenalGachaPity?.getUnifiedPools?.();
    if (!pools?.items?.some((i) => i.id === "it_leg_anel_viajante")) throw new Error("Item do Mural não entrou na Pool");
  });

  check("Arena X1 Offline (1v1 real sem fuga/conversa)", () => {
    const hall = MV.LegacyArenaX1.loadHall();
    const m = MV.LegacyArenaX1.createArenaMatch(hall[0], hall[1]);
    MV.LegacyArenaX1.stepArenaTurn(m, "flee");
    if (m.turn !== 0) throw new Error("Arena X1 permitiu fuga");
    const sim = MV.LegacyArenaX1.simulateArenaAuto(hall[0], hall[1]);
    if (!sim.finished || !sim.winner) throw new Error("Simulação X1 não finalizou");
  });

  check("Combate PvE Visual Unificado + 13 Personalidades + 8 Estilos de Vida", () => {
    const html = MV.PvE.buildPveCombatHtml({
      name: "Fuzz",
      fighter: { hp: 150, hpMax: 220, nexus: 60, nexusMax: 90, pg: 85, defense: 14, statuses: [] },
      acquiredActives: [], techniques: [],
      activePve: { round: 1, title: "Teste", targetIdx: 0, allies: [], enemies: [{ name: "Boss", hp: 200, hpMax: 200, pg: 70, def: 10, alive: true }], logs: [] }
    });
    if (!html.includes("mv-pve-unified")) throw new Error("Rework visual PvE não ativo");
    const pd = MV._PARTY_DIALOGUES_DATA;
    if (Object.keys(pd?.personalityDialogues || {}).length < 13) throw new Error("Menos de 13 personalidades");
    if (Object.keys(pd?.lifestyles || {}).length < 8) throw new Error("Menos de 8 estilos de vida");
  });

  // ==================== RELATÓRIO FINAL ====================
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
  log("\n===========================================================================================");
  log(`  DEFINITIVE FUZZER • MULTIVERSUS LIFE (${engineAndPatches.length} scripts reais | ${elapsed}s)`);
  log("===========================================================================================");
  log(`  [1. INTEGRIDADE & HIGIENE]`);
  log(`   • JSONs válidos:             ${jsonFiles.length - jsonErrors.length}/${jsonFiles.length} ${jsonErrors.length ? "❌ " + jsonErrors.join(", ") : "✅"}`);
  log(`   • Scripts carregados:        ${engineAndPatches.length - loadErrors.length}/${engineAndPatches.length} ${loadErrors.length ? "❌ " + loadErrors.join(" | ") : "✅"}`);
  log(`   • Higiene de UI (Zero IA):   ${hygieneFails.length === 0 ? "✅ 100% limpo" : "❌ " + hygieneFails.join(" | ")}`);

  log(`\n  [2. SIMULAÇÃO DE ${RUNS_COUNT} RUNS REAIS (COM QUESTS, COMBATES PvE & LEVEL UPS REAIS)]`);
  log(`   • Exceções em runtime:       ${runExceptions === 0 ? "✅ 0" : "❌ " + runExceptions + " (" + runtimeErrSamples.join(" ; ") + ")"}`);
  log(`   • NaN em stats / Crônica:    ${nanStats} NaN | ${badChronicleLines} linhas quebradas`);
  if (badChronicleSamples.length) {
    badChronicleSamples.forEach((s, idx) => log(`     ⚠️ Amostra #${idx + 1}: ${s}`));
  }
  log(`   • Quests encontradas:        ${totalQuestsHit} | Level Ups REAIS gastos: ${totalLevelUps} | Mortes nos ciclos: ${runDeaths}/${RUNS_COUNT}`);
  log(`   • Combates PvE nas runs:     ${totalPveFought} lutas (${totalPveWins} vitórias / ${totalPveLosses} derrotas)`);
  log(`   • XP em Derrota no PvE:      ${bossDefeatXpWorks || lossXpEvents > 0 ? "✅ SIM (concede XP ao perder)" : "⚠️ NÃO (derrota dá 0 XP)"}`);
  log(`   • Perfil REAL Mid (C14):     Nv.${midAvg.lvl} | PG ${midAvg.pg} | HP ${midAvg.hpMax} | Def ${midAvg.def} | NX ${midAvg.nxMax} | Uni ${midAvg.uni} | Itens ${midAvg.items} | Ativas ${midAvg.actives}`);
  log(`   • Perfil REAL Late (C18):    Nv.${lateAvg.lvl} | PG ${lateAvg.pg} | HP ${lateAvg.hpMax} | Def ${lateAvg.def} | NX ${lateAvg.nxMax} | Uni ${lateAvg.uni} | Itens ${lateAvg.items} | Ativas ${lateAvg.actives}`);

  log(`\n  [3. SISTEMAS CORE]`);
  checks.forEach((c) => log(`   • ${c.ok ? "✅" : "❌"} ${c.name}${c.err ? " -> " + c.err : ""}`));

  log(`\n  [4. BALANCEAMENTO REAL DE TODOS OS ${bossResults.length} CHEFES PvE (SOLO vs 2 vs 3 ALIADOS)]`);
  log("-------------------------------------------------------------------------------------------");
  log("  INIMIGO / BOSS                              | TIER      | SOLO WR (T) | 2-ALLY | 3-ALLY | DIAGNÓSTICO");
  log("-------------------------------------------------------------------------------------------");

  let balanced = 0, raid = 0, tooHard = 0, tooEasy = 0;
  bossResults.forEach((r) => {
    let diag = "✅ Equilibrado";
    if (r.solo.wr <= 15 && r.trio.wr <= 45) { diag = "💀 MUITO FORTE (Nerfar)"; tooHard++; }
    else if (r.solo.wr <= 35 && r.trio.wr >= 65) { diag = "🛡️ Boss de Grupo (Raid)"; raid++; }
    else if (r.solo.wr >= 95 && Number(r.solo.avgTurns) <= 3.5) { diag = "🪶 Muito Fácil (Buffar)"; tooEasy++; }
    else balanced++;

    log(
      `  ${r.name.padEnd(43)} | ${r.tier} | ${String(r.solo.wr + "%").padStart(4)} (${String(r.solo.avgTurns).padStart(4)}t) | ${String(r.duo.wr + "%").padStart(6)} | ${String(r.trio.wr + "%").padStart(6)} | ${diag}`
    );
  });

  log("-------------------------------------------------------------------------------------------");
  log(`  RESUMO PvE (${bossResults.length * BOSS_TRIALS * 3} lutas simuladas): Equilibrados: ${balanced} | Raid/Grupo: ${raid} | Muito Fortes: ${tooHard} | Muito Fáceis: ${tooEasy}`);
  log("===========================================================================================\n");

  fs.writeFileSync(path.join(__dirname, "last-fuzzer-report.txt"), reportLines.join("\n") + "\n", "utf8");
  const fatal = jsonErrors.length || loadErrors.length || hygieneFails.length || runExceptions || nanStats || badChronicleLines || checks.some((c) => !c.ok);
  if (fatal) process.exit(1);
}

main().catch((err) => { console.error(err); process.exit(1); });
