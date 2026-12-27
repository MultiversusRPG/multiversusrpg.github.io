#!/usr/bin/env node
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const BASE = path.resolve(__dirname, "..");
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(BASE, rel), "utf8"));
const readJs = (rel) => fs.readFileSync(path.join(BASE, rel), "utf8");

// ==================== 1) AUDITORIA DE TODOS OS JSONs ====================
const dataDir = path.join(BASE, "data");
const jsonFiles = fs.readdirSync(dataDir).filter((f) => f.endsWith(".json"));
const jsonErrors = [];
for (const f of jsonFiles) {
  try { JSON.parse(fs.readFileSync(path.join(dataDir, f), "utf8")); }
  catch (e) { jsonErrors.push(`${f}: ${e.message}`); }
}

// ==================== 2) DETECTOR DE TEXTOS QUEBRADOS / IA-ISMS NO CÓDIGO ====================
const FORBIDDEN_UI_PATTERNS = [
  { name: "Rótulo técnico 'Mundo Vivo v3.0' no world-pulse", file: "engine/world-pulse.js", rx: /chips:\s*\["Mundo Vivo v3\.0"\]/ },
  { name: "Rótulo técnico '(World Remember)' na UI", file: "patches/world-remember.js", rx: /\(World Remember\)/ },
  { name: "Frase duplicada 'dividindo os meses'", file: "engine/living-world.js", rx: /dividindo os meses/ }
];
const uiHygieneFails = [];
for (const chk of FORBIDDEN_UI_PATTERNS) {
  const txt = readJs(chk.file);
  if (chk.rx.test(txt)) uiHygieneFails.push(chk.name);
}

// ==================== 3) SANDBOX COMPLETO PARA 200 RUNS DE FUZZING + CONQUISTAS ====================
const store = {};
const sb = {
  window: {},
  document: { addEventListener: () => {}, querySelectorAll: () => [], getElementById: () => null, querySelector: () => null, body: { appendChild: () => {} }, createElement: () => ({ style: {}, remove: () => {}, appendChild: () => {} }) },
  localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = String(v); } },
  setTimeout: () => {}, clearTimeout: () => {},
  console, Math, Date, Number, String, Array, Object, Boolean, JSON, Set, Map, RegExp
};
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb);

const achData = readJson("data/achievements-v2.json");
const itaData = readJson("data/continent-italia.json");
const greData = readJson("data/continent-grecia.json");
const fisData = readJson("data/continent-fissuras.json");
const ascData = readJson("data/ascensao-fissura.json");

sb.MVLife = {
  _ACHIEVEMENTS_V2_DATA: achData,
  _PACK_ITALIA: itaData,
  _PACK_GRECIA: greData,
  _PACK_FISSURAS: fisData,
  _ASCENSAO_DATA: ascData,
  Meta: { ACHIEVEMENTS: [], unlockAchievement: () => {} },
  Run: {
    FOCUS_DEFS: [
      { id: "equilibrado", icon: "⚖️", label: "Equilibrado", short: "", desc: "", gain: "" },
      { id: "treino_magico", icon: "🔮", label: "Treino Mágico", short: "", desc: "", gain: "" },
      { id: "treino_fisico", icon: "💪", label: "Treino Físico", short: "", desc: "", gain: "" },
      { id: "trabalho", icon: "💰", label: "Trabalhar", short: "", desc: "", gain: "" }
    ],
    saveRun: (st) => st,
    setRunFocus: () => true,
    stepCycle: (st) => {
      st.cycle += 1;
      st.stats.arcanismo += 4;
      st.stats.atletismo += 4;
      st.stats.vontade += 3;
      st.stats.unidades += 22;
      if (st.cycle >= 16) st.level = 5;
      return st;
    },
    resolveCycleEvent: (st) => { st.pendingEvent = null; return st; }
  },
  PvE: {
    stepPveTurn: (st) => { if (st.activePve) { st.activePve.finished = true; st.activePve.outcome = "victory"; } return st; },
    finishPveAndReturn: (st) => st
  },
  Epilogue: {
    registerExternalEvents: () => {},
    startEpilogue: (st) => { st.phase = "epilogue"; return { ok: true }; },
    resolveEpilogueChoice: (st) => st
  }
};

vm.runInContext(readJs("engine/world-pulse.js"), sb);
vm.runInContext(readJs("patches/continent-fissuras.js"), sb);
vm.runInContext(readJs("patches/continent-italia.js"), sb);
vm.runInContext(readJs("patches/continent-grecia.js"), sb);
vm.runInContext(readJs("patches/achievements-v2.js"), sb);

const ACH = sb.MVLife.AchievementsV2;
const CONTINENTS = ["eltoriel", "cidade_progresso", "continente_negro", "kurushimu", "inglaterra", "fissuras", "italia", "grecia"];
const ORIGINS = ["humano", "mago", "monstro", "divindade"];
const FOCUSES = ["equilibrado", "treino_magico", "treino_fisico", "trabalho"];

const TOTAL_RUNS = 200;
let runtimeErrors = 0;
let nanDetected = 0;
let badTextDetected = 0;
const unlockedGlobal = new Set();

// Testa formatador de labels com casos reais dos prints
const labelSamples = [
  "🕵️ Furtar suprimentos da traseira sem ser visto (+65 Uni • +90 XP • +5 Exp)",
  "🕵️ Furtar suprimentos (recursos adicionais • recursos adicionaisXP • avanço de personagem)",
  "⚔️ Enfrentar Simon (Boss PvE • Drop: Simoso • +200 XP)"
];
let labelFormatterOk = true;
for (const sample of labelSamples) {
  const out = ACH.buildCleanChoiceDisplay(sample);
  if (/\+\d+|recursos adicionaisXP/i.test(out.cleanText) || out.tags.length === 0) {
    labelFormatterOk = false;
  }
}

for (let i = 0; i < TOTAL_RUNS; i++) {
  const loc = CONTINENTS[i % CONTINENTS.length];
  const ori = ORIGINS[Math.floor(i / CONTINENTS.length) % ORIGINS.length];
  const st = {
    name: `Fuzz_${i}`,
    originId: ori,
    locationId: loc,
    cycle: 11,
    level: 1,
    phase: "cycles",
    stats: { arcanismo: 42, atletismo: 42, experiencia: 40, vontade: 42, amizade: 40, unidades: 140, saude: 90 },
    fighter: { pg: 75, hp: 220, hpMax: 220, defense: 12, nexus: 90, nexusMax: 90 },
    acquiredItems: [],
    worldBonds: [],
    chronicle: [],
    _flags: {},
    prologue: { done: true }
  };

  try {
    // Simula 7 ciclos em cada continente
    for (let c = 0; c < 7; c++) {
      const foc = FOCUSES[(i + c) % FOCUSES.length];
      sb.MVLife.WorldPulse.applyCycleMechanics(st, foc);
      sb.MVLife.Run.stepCycle(st);
    }

    // Simula marcos específicos para testar desbloqueio real de conquistas
    if (loc === "italia" && i % 2 === 0) { st._flags.ita_campeao_coliseu = true; st._flags.ita_atacou_olimpo = true; }
    if (loc === "grecia" && Math.floor(i / CONTINENTS.length) % 2 === 0) { st._flags.gre_12_olimpiano = true; st._flags.atl_quebrou_caixao_cronos = true; st._flags.atl_venceu_jogo_tunel = true; }
    if (loc === "grecia" && Math.floor(i / CONTINENTS.length) % 2 === 1) { st._flags.gre_derrotou_ares = true; st._flags.gre_traiu_olimpo = true; }
    if (loc === "fissuras") {
      st._flags.asc_final_arcano = true;
      st._flags.asc_elena_ascendeu = true;
      st._flags.asc_venceu_simon = true;
      st._flags.asc_duelista_imaterial = true;
      st._flags.asc_treze_dragon = true;
      st._flags.asc_aniquilou_bastardos = true;
      st._flags.asc_roubou_ovo_dragao = true;
      st._flags.fis_ne1_br_campeao = true;
      st._flags.fis_sd1_dragon_done = true;
      st._flags.fis_sd1_hades_done = true;
      st._flags.ep_patonildo_4joias_fugiu = true;
      if (i % 3 === 0) { st._flags.asc_roubou_estrela = true; st._flags.asc_final_secreto_filho_mae_amorfa = true; }
    }
    if (ori === "mago") st._flags.mag_casa_stark = true;
    if (i % 5 === 0) {
      st.acquiredItems.push({ id: "mv_test", name: "Relíquia MV", rarity: "MV" });
      st.worldBonds.push({ name: "Aliado", isRomance: true, relation: "romance" });
      sb.MVLife.Epilogue.startEpilogue(st);
    }

    ACH.evaluateAchievements(st);
    (st.achievementsUnlocked || []).forEach((id) => unlockedGlobal.add(id));

    // Checa NaN nos stats e textos proibidos na crônica
    for (const v of Object.values(st.stats)) {
      if (Number.isNaN(v) || v === undefined) nanDetected++;
    }
    for (const entry of st.chronicle) {
      const t = String(entry?.text || "");
      const ch = (entry?.chips || []).join(" ");
      if (/NaN|undefined|\[object Object\]|Mundo Vivo v3\.0/i.test(t + " " + ch)) badTextDetected++;
    }
  } catch (err) {
    runtimeErrors++;
  }
}

const totalCatalog = achData.achievements.length;
const legacyPts = ACH.getLegacyPoints();

console.log("\n======================================================================");
console.log("  MASTER FUZZER • MULTIVERSUS LIFE (200 RUNS • 8 CONTINENTES × 4 RAÇAS)");
console.log("======================================================================");
console.log(`  • JSONs válidos:              ${jsonFiles.length - jsonErrors.length}/${jsonFiles.length} ${jsonErrors.length ? "❌ " + jsonErrors.join(", ") : "✅"}`);
console.log(`  • Higiene de UI (Zero IA):    ${uiHygieneFails.length === 0 ? "✅ 100% limpo" : "❌ " + uiHygieneFails.join(" | ")}`);
console.log(`  • Formatador de Labels→Tags:  ${labelFormatterOk ? "✅ OK (zero +XX cru)" : "❌ Falhou"}`);
console.log(`  • Exceções em 200 runs:       ${runtimeErrors === 0 ? "✅ 0" : "❌ " + runtimeErrors}`);
console.log(`  • NaN / undefined em stats:   ${nanDetected === 0 ? "✅ 0" : "❌ " + nanDetected}`);
console.log(`  • Texto quebrado na crônica:  ${badTextDetected === 0 ? "✅ 0" : "❌ " + badTextDetected}`);
console.log(`  • Conquistas disparadas:      ${unlockedGlobal.size}/${totalCatalog} (${Math.round((unlockedGlobal.size / totalCatalog) * 100)}%) | Pontos de Legado: ${legacyPts}`);
console.log("======================================================================\n");

if (jsonErrors.length || uiHygieneFails.length || !labelFormatterOk || runtimeErrors || nanDetected || badTextDetected || unlockedGlobal.size < totalCatalog) {
  const missing = achData.achievements.filter((a) => !unlockedGlobal.has(a.id)).map((a) => a.id);
  if (missing.length) console.log("  ⚠️ Conquistas não atingidas:", missing.join(", "));
  process.exit(1);
}
