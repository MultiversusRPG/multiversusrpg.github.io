#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const BASE = path.resolve(__dirname, "..");
const results = [];
let failed = 0;

function check(group, name, fn) {
  try {
    fn();
    results.push({ ok: true, group, name });
  } catch (err) {
    failed++;
    results.push({ ok: false, group, name, error: (err.stack || err.message || String(err)).split("\n").slice(0, 4).join(" | ") });
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function loadSandbox() {
  const store = new Map();
  const noop = {
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, appendChild() {}, remove() {},
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    querySelector: () => null, querySelectorAll: () => []
  };
  const sb = {
    console: { log() {}, warn() {}, error() {} },
    Math, Date, Number, String, Array, Object, Boolean, JSON, Set, Map, RegExp,
    Error, TypeError, RangeError, parseInt, parseFloat, isNaN, isFinite,
    setTimeout: (fn) => { if (typeof fn === "function") { try { fn(); } catch (_) {} } return 0; },
    clearTimeout: () => {},
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); }
    },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    navigator: { userAgent: "V3Audit/3.0" },
    location: { href: "http://localhost/audit" },
    alert: () => {}, confirm: () => true, prompt: () => null,
    document: {
      body: noop, head: noop, documentElement: noop,
      getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
      addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
      createElement: () => ({ ...noop })
    },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    window: null
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);

  const html = fs.readFileSync(path.join(BASE, "index.html"), "utf8");
  const scripts = [];
  for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) {
    const raw = m[1].split("?")[0];
    if (/^https?:\/\//i.test(raw) || raw.startsWith("../../")) continue;
    const rel = raw.replace(/^\.\//, "");
    if (rel !== "app.js" && fs.existsSync(path.join(BASE, rel)) && !scripts.includes(rel)) {
      scripts.push(rel);
    }
  }
  for (const rel of scripts) {
    vm.runInContext(fs.readFileSync(path.join(BASE, rel), "utf8"), sb, { filename: rel });
  }
  return { sb, scripts };
}

const { sb, scripts } = loadSandbox();
const MV = sb.MVLife || {};
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(BASE, "data", f), "utf8"));
const rules = readJson("rules.json");
const eventsData = readJson("events.json");
const namesData = readJson("names.json");
const expData = fs.existsSync(path.join(BASE, "data/expansion-pack.json")) ? readJson("expansion-pack.json") : null;
if (expData) MV._EXPANSION = expData;

// ==================== BLOCO 1: SANEAMENTO (FASE 1) ====================
check("Fase 1", "Quest Teia abortada não vaza para Lobby nem Epílogo", () => {
  const st = {
    name: "Audit", phase: "adventure_day", day: 1,
    questState: { completed: { q1_viego: { route: "aborted", aborted: true, label: "Encerrada", endingId: null } } }
  };
  const affairs = MV.PendingAffairs.getPendingList(st);
  assert(!affairs.some((a) => a.id === "webquest_echo"), "Quest abortada apareceu em PendingAffairs");
  const ep = MV.Epilogue.ensureState({ ...st, phase: "ended", ended: true, alive: true, lobbyWon: true });
  assert(ep.maxChapters <= 4, "Quest abortada inflou capítulos do Epílogo");
});

check("Fase 1", "Nêmesis derrotado não ressuscita ao re-registrar", () => {
  const st = { cycle: 10, nemeses: [{ id: "nem_cpjaur_warden", name: "Comandante Kaelor (Nave CPJAUR)", alive: false }] };
  const res = MV.Nemesis.registerNemesis(st, { id: "nem_cpjaur_warden", name: "Comandante Kaelor (Nave CPJAUR)" });
  assert(res.alive === false, "Nêmesis derrotado voltou com alive=true");
});

check("Fase 1", "Level Up funciona nos Ciclos e passa do teto 59", () => {
  const st = { phase: "cycles", pendingLevelUps: 1, lobbyLevel: 2, stats: { arcanismo: 59, vontade: 50 } };
  const r = MV.PvE.applyLevelUpChoice(st, "arcanismo", null);
  assert(r.ok && st.stats.arcanismo > 59, "Level Up nos ciclos falhou ou travou em 59");
});

// ==================== BLOCO 2: COMBATE 3.0 (FASE 2) ====================
check("Fase 2", "1v1 sem travamento de HP/45 turnos + alias de reação 'defender'", () => {
  let caps = 0;
  for (let i = 0; i < 15; i++) {
    const c = {
      turn: 0, ended: false, winner: null, scenario: "aberto",
      player: { name: "Herói", hp: 360, hpMax: 360, nexus: 90, nexusMax: 90, pg: 60, attrs: { corpo: 24, coordenacao: 22, sentidos: 20, mente: 20, poder: 24 }, actives: [{ name: "Corte", cost: 12, bonusPg: 18, attr: "poder", scale: "anti-unidade" }], passives: [], items: [], buffs: [] },
      enemy: { name: "Rival", hp: 350, hpMax: 350, nexus: 80, nexusMax: 80, pg: 58, attrs: { corpo: 22, coordenacao: 22, sentidos: 20, mente: 18, poder: 22 }, actives: [{ name: "Pulso", cost: 12, bonusPg: 16, attr: "poder", scale: "anti-unidade" }], passives: [], items: [], buffs: [] }
    };
    let g = 0;
    while (!c.ended && g < 35) {
      g++;
      const prep = MV.Combat.preparePlayerTurn(c, { action: "ataque", attackMode: "fisico" });
      if (prep.requiresReaction) {
        const rr = MV.Combat.resolveActiveSkillReaction(c, "defender");
        assert(rr.ok, "Alias 'defender' falhou na reação");
      }
    }
    if (!c.ended) caps++;
  }
  assert(caps === 0, `${caps} lutas bateram o teto de 35 turnos`);
});

check("Fase 2", "Combate Unificado em Equipe vs Horda (AOE em 3 alvos)", () => {
  const st = {
    name: "Herói", day: 2, phase: "pve_combat", currentZone: "Fissuras", stats: { unidades: 0 }, chronicle: [],
    fighter: { name: "Herói", hp: 300, hpMax: 300, nexus: 100, nexusMax: 100, pg: 64, defense: 10, attrs: { corpo: 24, coordenacao: 22, sentidos: 20, mente: 20, poder: 24 }, passives: [], items: [], buffs: [] },
    acquiredActives: [{ name: "Tempestade", cost: 14, bonusPg: 20, attr: "poder", scale: "anti-exercito", aoe: true }],
    activePve: {
      kind: "minions", title: "Horda", round: 1, targetIdx: 0, finished: false, logs: [],
      allies: [{ name: "Shira", hp: 180, hpMax: 180, pg: 50 }],
      enemies: [
        { name: "C1", hp: 90, hpMax: 90, pg: 30, def: 4, alive: true, xp: 20, uni: 10 },
        { name: "C2", hp: 90, hpMax: 90, pg: 30, def: 4, alive: true, xp: 20, uni: 10 },
        { name: "C3", hp: 90, hpMax: 90, pg: 30, def: 4, alive: true, xp: 20, uni: 10 }
      ]
    }
  };
  MV.PvE.stepPveTurn(st, "active", 0, 0);
  const hit = st.activePve.enemies.filter((e) => e.hp < e.hpMax).length;
  assert(hit === 3, `AOE atingiu apenas ${hit}/3 alvos`);
});

check("Fase 2", "Pipeline de Hooks + Status (Barreira, Sangramento, Quebra-Guarda, Zona, Execução)", () => {
  const ctx = {
    attacker: { name: "A", statuses: [{ id: "zone", turns: 2, value: 1 }] },
    defender: { name: "B", hp: 30, hpMax: 100, statuses: [{ id: "guard_break", turns: 2, value: 1 }], trait: { id: "anti_arc" } },
    activeSkill: { name: "Raio" }, pgMult: 1, defMult: 1, extraPen: 0, notes: []
  };
  MV.CombatCore.runHooks("onBeforeStrike", ctx);
  assert(ctx.pgMult > 1.35, "Execução + Zona não multiplicaram pgMult");
  assert(ctx.extraPen >= 0.20, "Zona não concedeu penetração");

  const dummy = { name: "D", hp: 100, hpMax: 100, statuses: [] };
  MV.CombatCore.applyStatus(dummy, { id: "barrier", turns: 2, value: 25 });
  const rem = MV.CombatCore.absorbWithBarrier(dummy, 40, []);
  assert(rem === 15, "Barreira não absorveu corretamente");
  MV.CombatCore.applyStatus(dummy, { id: "bleed", turns: 2, value: 0.10 });
  MV.CombatCore.tickStatuses(dummy, []);
  assert(dummy.hp === 90, "Sangramento não descontou HP no tick");
});

// ==================== BLOCO 3: MUNDO VIVO & LOJA (FASE 3) ====================
check("Fase 3", "Todos os 8 Continentes registrados e ativos", () => {
  const expected = ["fissuras", "italia", "cidade_progresso", "grecia", "kurushimu", "continente_negro", "inglaterra", "eltoriel"];
  expected.forEach((id) => assert(Boolean(MV.WorldPulse.CONTINENT_PERKS[id]), `Continente faltando: ${id}`));
});

check("Fase 3", "Clímax 6/6 + Loja Pré-Lobby + Inflação CPJAUR +40%", () => {
  const st = {
    cycle: 8, locationId: "cidade_progresso", exposure: 10, log: [], chronicle: [],
    stats: { unidades: 500, saude: 80, experiencia: 20, atletismo: 20, arcanismo: 20, vontade: 20, amizade: 20 },
    fighter: { pg: 50, hp: 180, hpMax: 180, nexus: 60, nexusMax: 60, defense: 8, systemPoints: 1, items: [] },
    worldPulse: { clocks: { cpjaur_siege: { value: 6, triggered: true }, rift_instability: { value: 6, triggered: true } } }
  };
  const logs = MV.WorldPulse.applyCycleMechanics(st, "trabalhar");
  assert(logs.length >= 2, "Continente + Clímax CPJAUR não dispararam");
  const seal = MV.PendingAffairs.getPreLobbyShopCatalog(st).find((x) => x.id === "shop_seal");
  assert(seal && seal.cost === 168, "Inflação +40% da Loja falhou");
  const buy = MV.PendingAffairs.buyPreLobbyItem(st, "shop_seal");
  assert(buy.ok && st.fighter.systemPoints === 2, "Compra na Loja Pré-Lobby falhou");
});

check("Fase 3", "Política Real de Traição no Lobby penaliza outros rivais", () => {
  const st = {
    day: 2, log: [], chronicle: [], temperament: {},
    rivals: [
      { id: "r1", name: "Alvo", alive: true, affinity: 5, relationType: "aliado", personalityId: "leal" },
      { id: "r2", name: "Honrado", alive: true, affinity: 4, personalityId: "honrado" },
      { id: "r3", name: "Neutro", alive: true, affinity: 4, personalityId: "ironico" }
    ]
  };
  MV.Run.betrayWarAlliance(st, "r1");
  assert(st.rivals[1].affinity === 0 && st.rivals[1].distrustsPlayer, "Honrado não penalizou -4/desconfiança");
  assert(st.rivals[2].affinity === 2, "Neutro não penalizou -2");
});

// ==================== BLOCO 4: LEGADO & SAVES v3 (FASE 4) ====================
check("Fase 4", "Migração segura de save antigo -> schemaVersion: 3", () => {
  const mig = MV.Run.migrateRunState({ name: "Old", questState: { completed: { q1_viego: { route: "aborted" } } } });
  assert(mig.schemaVersion === 3 && mig.questState.completed.q1_viego.aborted === true, "Migração falhou");
});

check("Fase 4", "4 Origens distintas + Modos de Desafio + Galeria de Lendas Ativa", () => {
  ["humano", "mago", "monstro", "divindade"].forEach((o) => assert(Boolean(MV.Meta.ORIGIN_GAMEPLAY[o]), `Origem faltando: ${o}`));
  const st = { name: "Novo", originId: "divindade", challengeMode: "hunted", stats: { unidades: 0 }, fighter: { name: "Novo", hp: 180, hpMax: 180, nexus: 60, nexusMax: 60, systemPoints: 1 }, chronicle: [] };
  MV.Meta.applyRunStartModifiers(st);
  assert(st.fighter.systemPoints === 2 && st.endgame.bounty >= 120000, "Origem Divindade + Modo Caçado falhou");
  MV.Meta.saveRunMemory({ name: "LendaAntiga", potential: "SS", ending: "Trono", stats: { unidades: 100 } });
  const lobby = { name: "Novo", day: 1, forceLegendInLobby: true, chronicle: [], rivals: [{ id: "r1", name: "Gen", alive: true, fighter: { name: "Gen", pg: 50, hp: 200, hpMax: 200 } }] };
  assert(MV.Meta.maybeInjectLegendRival(lobby)?.isLegendEcho === true, "Lenda Ativa não entrou no Lobby");
});

// ==================== BLOCO 5: QUESTS 3.0 & CICLO REAL ====================
check("Quests 3.0", "Pool extensível, validador, anti-farm e respeito aos ciclos", () => {
  const reg = MV.Quests.registerWebQuest({
    id: "q_audit_mod", title: "Audit Quest", preferredLocations: ["kurushimu"], weight: 999999,
    stages: [{ id: "s1", npcName: "Q", renderedText: "T", choices: [{ label: "Ok", effects: { unidades: 999, arcanismo: 80 } }] }]
  });
  assert(reg.ok, "registerWebQuest falhou");
  const stQ = { cycle: 10, locationId: "kurushimu", questState: { activeId: null, stage: 0, completed: {} } };
  const ev = MV.Quests.getNextWebQuestEvent(stQ);
  assert(ev && ev._questId === "q_audit_mod", "Quest registrada não entrou na pool");
  assert(ev.choices[0].effects.unidades <= 55 && ev.choices[0].effects.arcanismo <= 16, "Teto de recompensa não foi aplicado");
  assert(MV.Quests.getNextWebQuestEvent(stQ) === null, "Anti-farm paidStages não bloqueou repetição");
  assert(MV.Quests.canTriggerWebQuest({ cycle: 17, questState: { activeId: null, completed: {} } }) === false, "Janela de ciclos não bloqueou após ciclo 16");
});

check("Integração", "Simulação real de 10 ciclos seguidos sem exceção (stepCycle)", () => {
  let st = MV.Run.createNewRun({ name: "SimV3", originId: "humano", locationId: "kurushimu", potential: "A", rules, eventsData, namesData, expansionData: expData });
  for (let c = 0; c < 10; c++) {
    if (st.phase !== "cycles") break;
    MV.Run.stepCycle(st, "treino_fisico", rules, eventsData, namesData, null, expData);
    if (st.pendingEvent?.choices?.length) MV.Run.resolveCycleEvent(st, 0, rules, expData);
  }
  assert(st.cycle >= 5, `Ciclos não avançaram (cycle=${st.cycle})`);
  assert(st.schemaVersion === 3, "Run criada sem schemaVersion: 3");
});

console.log(`\n=== AUDITORIA MASTER v3.0 • MULTIVERSUS LIFE (${scripts.length} scripts) ===`);
for (const r of results) {
  console.log(`  ${r.ok ? "✅" : "❌"} [${r.group}] ${r.name}${r.ok ? "" : " -> " + r.error}`);
}
console.log(`\nResumo: ${results.length - failed}/${results.length} aprovados.`);
if (failed > 0) process.exit(1);
