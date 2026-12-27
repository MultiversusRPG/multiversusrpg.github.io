#!/usr/bin/env node
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const BASE = path.resolve(__dirname, "..");
const expData = JSON.parse(fs.readFileSync(path.join(BASE, "data/italia-grecia-expansao.json"), "utf8"));

const regEp = [];
const sb = {
  window: {}, document: { addEventListener: () => {}, getElementById: () => null },
  setTimeout: () => {}, console, Math, Date, Number, String, Array, Object, Boolean, JSON, Set, Map, RegExp
};
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb);
sb.MVLife = {
  _ITA_GRE_EXP_DATA: expData,
  Epilogue: { registerExternalEvents: (evs) => regEp.push(...evs) },
  Run: {
    saveRun: () => {},
    stepCycle: (st) => { st.cycle += 1; return st; },
    resolveCycleEvent: (st) => { st.pendingEvent = null; return st; }
  },
  PvE: {
    startQuestCombat: (st, cfg) => {
      st.activePve = { enemies: [{ uid: "e1", ...(cfg.enemy || {}), alive: true }], questOnWin: cfg.onWin, finished: false, outcome: null, logs: [] };
    },
    stepPveTurn: (st, act, forceWin = false) => {
      if (forceWin) { st.activePve.finished = true; st.activePve.outcome = "victory"; }
      return st;
    }
  }
};

vm.runInContext(fs.readFileSync(path.join(BASE, "patches/italia-grecia-expansao.js"), "utf8"), sb);
const IG = sb.MVLife.ItaliaGreciaExp;

// 1) ITÁLIA: O Destino (Profecia fixada no Ciclo X) + Luta Livre Coliseu + Atacar Olimpo
const stIta = {
  locationId: "italia", cycle: 12, lobbyCycle: 20, stats: { atletismo: 50, unidades: 100, saude: 90 },
  fighter: { pg: 85, hp: 250, hpMax: 250, defense: 12, nexus: 90, nexusMax: 90 },
  acquiredItems: [], worldBonds: [], chronicle: []
};
stIta.pendingEvent = IG.buildDestinyMeetingEvent(stIta);
sb.MVLife.Run.resolveCycleEvent(stIta, 0); // Pergunta o Destino pro Destino
const targetCyc = stIta.igExp.prophecy.targetCycle;
if (!targetCyc || targetCyc >= 20) throw new Error("Profecia do Destino não foi fixada antes do Lobby!");
stIta.cycle = targetCyc - 1;
sb.MVLife.Run.stepCycle(stIta);
if (!stIta.pendingEvent?._isDestinyFulfilled) throw new Error("Profecia do Destino não disparou no Ciclo X!");
sb.MVLife.Run.resolveCycleEvent(stIta, 0);

const atkEv = IG.buildAttackOlimpoFromRomeEvent(stIta);
sb.MVLife.PvE.startQuestCombat(stIta, atkEv.choices[0].questCombat);
sb.MVLife.PvE.stepPveTurn(stIta, "basic", true);

// 2) GRÉCIA: Sparta + Robzuum (Hades sumido) + Caixão Preto Cronos (2500 HP + Leviatãs) + Túnel 3 etapas (0 ciclos!) -> Boss Jogo (Expansão de Domínio!)
const stGre = {
  locationId: "grecia", cycle: 13, stats: { arcanismo: 60, atletismo: 55, unidades: 100, saude: 95 },
  fighter: { pg: 95, hp: 280, hpMax: 280, defense: 14, nexus: 100, nexusMax: 100 },
  acquiredItems: [], worldBonds: [], chronicle: []
};
stGre.pendingEvent = IG.buildSpartaRobzuumEvent(stGre);
sb.MVLife.Run.resolveCycleEvent(stGre, 0); // Entra em Sparta
stGre.pendingEvent = IG.buildSpartaRobzuumEvent(stGre);
sb.MVLife.Run.resolveCycleEvent(stGre, 0); // Robzuum + rumor de Hades

// Quebrar o Caixão Preto de Cronos (2500 HP)
let hits = 0;
while (!stGre.igExp.coffinBroken && hits < 10) {
  stGre.pendingEvent = IG.buildCoffinStrikeEvent(stGre);
  hits++;
}
if (!stGre.igExp.coffinBroken || !stGre.acquiredItems.some((i) => i.id === "it_atl_ampulheta_cronos")) {
  throw new Error("Quebrar o Caixão de Cronos falhou!");
}

// Túnel de Atlântida: 3 etapas SEM gastar ciclo + desgaste HP/NX -> Boss Jogo com Expansão de Domínio
const cycBeforeTunnel = stGre.cycle;
const hpBeforeTunnel = stGre.fighter.hp;
const nxBeforeTunnel = stGre.fighter.nexus;
stGre.pendingEvent = IG.buildTunnelStepEvent(stGre, 1);
sb.MVLife.Run.resolveCycleEvent(stGre, 0); // 1 -> 2
sb.MVLife.Run.resolveCycleEvent(stGre, 0); // 2 -> 3
sb.MVLife.Run.resolveCycleEvent(stGre, 0); // 3 -> Boss Jogo
if (stGre.cycle !== cycBeforeTunnel) throw new Error("Túnel de Atlântida consumiu ciclo indevidamente!");
if (stGre.fighter.hp >= hpBeforeTunnel || stGre.fighter.nexus >= nxBeforeTunnel) throw new Error("Túnel não drenou HP/Nexus!");

const jogoCombat = stGre.pendingEvent.choices[0].questCombat;
sb.MVLife.PvE.startQuestCombat(stGre, jogoCombat);
const hpBeforeDomain = stGre.fighter.hp;
sb.MVLife.PvE.stepPveTurn(stGre, "basic", false); // 1 turno sob Expansão de Domínio
if (stGre.fighter.hp >= hpBeforeDomain) throw new Error("Expansão de Domínio do Jogo não aplicou calor contínuo!");
sb.MVLife.PvE.stepPveTurn(stGre, "basic", true); // Vitória

console.log("=================================================================");
console.log("  RELATÓRIO EXPANSÃO • ITÁLIA, GRÉCIA & ATLÂNTIDA (v3.17.0)");
console.log("=================================================================");
console.log(`✅ [O DESTINO] Profecia fixada & cumprida no Ciclo ${targetCyc} | Vínculos: ${stIta.worldBonds.map((b) => b.name).join(", ")}`);
console.log(`✅ [ROMA → OLIMPO] Invadiu Olimpo: ${stIta.igExp.attackedOlimpo} | Item: ${stIta.acquiredItems.map((i) => i.name).join(", ")}`);
console.log(`✅ [SPARTA & ROBZUUM] Em Sparta: ${stGre.igExp.joinedSparta} | Rumor Hades: ${stGre.igExp.hadesRumorKnown}`);
console.log(`✅ [ATLÂNTIDA • CRONOS] Caixão 2500 HP quebrado em ${hits} golpes → Ampulheta Partida de Cronos (MV)`);
console.log(`✅ [ATLÂNTIDA • TÚNEL & JOGO] 0 ciclos gastos | HP ${hpBeforeTunnel}→${stGre.fighter.hp} | NX ${nxBeforeTunnel}→${stGre.fighter.nexus} | Domínio ativo + Jogo derrotado!`);
console.log(`✅ [EPÍLOGOS REGISTRADOS] ${regEp.map((e) => e.id).join(", ")}`);
console.log("=================================================================");
