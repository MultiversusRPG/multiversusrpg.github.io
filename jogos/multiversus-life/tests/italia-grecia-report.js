#!/usr/bin/env node
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const BASE = path.resolve(__dirname, "..");
const itaPack = JSON.parse(fs.readFileSync(path.join(BASE, "data/continent-italia.json"), "utf8"));
const grePack = JSON.parse(fs.readFileSync(path.join(BASE, "data/continent-grecia.json"), "utf8"));

const regEp = [];
const sb = {
  window: {}, document: { addEventListener: () => {}, querySelectorAll: () => [], getElementById: () => null, querySelector: () => null },
  setTimeout: () => {}, clearTimeout: () => {},
  console, Math, Date, Number, String, Array, Object, Boolean, JSON, Set, Map, RegExp
};
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb);
sb.MVLife = {
  _PACK_ITALIA: itaPack,
  _PACK_GRECIA: grePack,
  Epilogue: { registerExternalEvents: (evs) => regEp.push(...evs) },
  Run: {
    FOCUS_DEFS: [
      { id: "equilibrado", icon: "⚖️", label: "Equilibrado", short: "", desc: "", gain: "" },
      { id: "treino_fisico", icon: "💪", label: "Treino Físico", short: "", desc: "", gain: "" },
      { id: "treino_magico", icon: "🔮", label: "Treino Mágico", short: "", desc: "", gain: "" }
    ],
    saveRun: () => {}, setRunFocus: () => true,
    stepCycle: (st) => { st.cycle += 1; return st; },
    resolveCycleEvent: (st) => { st.pendingEvent = null; return st; }
  },
  PvE: {
    stepPveTurn: (st) => { st.activePve.finished = true; st.activePve.outcome = "victory"; return st; }
  }
};

vm.runInContext(fs.readFileSync(path.join(BASE, "engine/world-pulse.js"), "utf8"), sb);
vm.runInContext(fs.readFileSync(path.join(BASE, "patches/continent-italia.js"), "utf8"), sb);
vm.runInContext(fs.readFileSync(path.join(BASE, "patches/continent-grecia.js"), "utf8"), sb);

const ITA = sb.MVLife.ContinentItalia;
const GRE = sb.MVLife.ContinentGrecia;

// ==================== SIMULAÇÃO 1: ITÁLIA (ROMA) ====================
const stIta = {
  originId: "humano", locationId: "italia", cycle: 12, phase: "cycles",
  stats: { atletismo: 40, vontade: 40, unidades: 80, saude: 90 },
  fighter: { pg: 75, hp: 230, hpMax: 230, defense: 12, nexus: 90, nexusMax: 90 },
  acquiredItems: [], chronicle: [], prologue: { done: true }
};
sb.MVLife.Run.saveRun(stIta);
const ippoLabel = sb.MVLife.Run.FOCUS_DEFS.find((f) => f.id === "treino_fisico").label;
if (ippoLabel !== "Ippo Boxing") throw new Error("Dojo Ippo Boxing não substituiu treino_fisico!");

// Coliseu 1 -> 2 -> 3 (Gladiador -> Guerreiro Dragão -> Sentinela Ômega)
for (let s = 0; s < 3; s++) {
  const ev = ITA.buildColiseuEvent(stIta);
  stIta.activePve = { finished: false, outcome: null, questOnWin: ev.choices[0].questCombat.onWin };
  sb.MVLife.PvE.stepPveTurn(stIta, "basic");
}
// Julgamento por Combate + Expedição Terras das Sombras
const trEv = ITA.buildTrialByCombatEvent(stIta);
if (!trEv.renderedText.includes("OBRIGADO a aceitar o Local")) throw new Error("Regra de Local do Julgamento ausente!");
stIta.activePve = { finished: false, outcome: null, questOnWin: trEv.choices[0].questCombat.onWin };
sb.MVLife.PvE.stepPveTurn(stIta, "basic");

const somIta = ITA.buildShadowLandsEvent(stIta);
stIta.activePve = { finished: false, outcome: null, questOnWin: somIta.choices[0].questCombat.onWin };
sb.MVLife.PvE.stepPveTurn(stIta, "basic");

// ==================== SIMULAÇÃO 2: GRÉCIA (OLIMPO) ====================
const stGre = {
  originId: "mago", locationId: "grecia", cycle: 12, phase: "cycles",
  stats: { arcanismo: 45, atletismo: 40, vontade: 45, unidades: 80, saude: 90 },
  fighter: { pg: 80, hp: 240, hpMax: 240, defense: 12, nexus: 90, nexusMax: 90 },
  acquiredItems: [], chronicle: [], prologue: { done: true }
};
sb.MVLife.Run.saveRun(stGre);
// Torneio do Grande Olimpo 1 -> 2 -> 3 (Revelação de Apolo/Ares/Treze -> 12º Deus do Olimpo)
for (let s = 0; s < 2; s++) {
  const ev = GRE.buildOlimpoTournamentEvent(stGre);
  stGre.activePve = { finished: false, outcome: null, questOnWin: ev.choices[0].questCombat.onWin };
  sb.MVLife.PvE.stepPveTurn(stGre, "basic");
}
const oliFinal = GRE.buildOlimpoTournamentEvent(stGre);
if (!oliFinal.renderedText.includes("APOLO MORREU") || !oliFinal.renderedText.includes("ARES")) {
  throw new Error("Revelação canônica de Apolo/Ares/Treze ausente!");
}
// Testa rota 12º Deus do Olimpo + rota Boss Ares (em clone)
stGre.pendingEvent = oliFinal;
sb.MVLife.Run.resolveCycleEvent(stGre, 0);
const somGre = GRE.buildShadowLandsEvent(stGre);
stGre.activePve = { finished: false, outcome: null, questOnWin: somGre.choices[0].questCombat.onWin };
sb.MVLife.PvE.stepPveTurn(stGre, "basic");

console.log("=============================================================");
console.log("  RELATÓRIO RÁPIDO • ITÁLIA (ROMA) & GRÉCIA (GRANDE OLIMPO)");
console.log("=============================================================");
console.log("✅ [ITÁLIA] Dojo Físico:", ippoLabel, "| Campeão Coliseu:", stIta.itaState.coliseuChamp, "| Julgamentos:", stIta.itaState.trialsWon, "| Sombras:", stIta.itaState.shadowControl + "%");
console.log("   Relíquias Roma:", stIta.acquiredItems.map((i) => `${i.name} (${i.rarity})`).join(" | "));
console.log("✅ [GRÉCIA] Desfecho Olimpo:", stGre.greState.olimpoOutcome, "| Votos:", stGre.greState.votes, "| Sombras:", stGre.greState.shadowControl + "%");
console.log("   Relíquias Grécia:", stGre.acquiredItems.map((i) => `${i.name} (${i.rarity})`).join(" | "));
console.log("✅ [EPÍLOGOS REGISTRADOS]:", regEp.map((e) => e.id).join(", "));
console.log("=============================================================");
