const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");

function loadBrowserEngine(file) {
  const context = {
    window: { MVLife: {} },
    document: {
      getElementById() { return null; },
      createElement() { return { style: {}, appendChild() {}, remove() {}, querySelector() { return null; }, setAttribute() {} }; },
      addEventListener() {},
      body: { appendChild() {} }
    },
    fetch: () => Promise.resolve({ ok: false, json: () => Promise.resolve(null) }),
    console,
    setTimeout,
    clearTimeout,
    CustomEvent: function () {}
  };
  context.global = context;
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), vm.createContext(context), { filename: file });
  return context.window.MVLife;
}

const ep = loadBrowserEngine("engine/epilogue.js");
assert.strictEqual(ep.Epilogue.canEnterEpilogue({ phase: "cycles", day: 3, stats: { saude: 0 } }), false, "morte antes do Lobby");
assert.strictEqual(ep.Epilogue.canEnterEpilogue({ phase: "lobby", enteredLobby: true, rivals: [{}], dead: true }), false, "morte no Feast");
assert.strictEqual(ep.Epilogue.canEnterEpilogue({ phase: "lobby", enteredLobby: true, wonWar: true, acquiredItems: [{ id: "it_jewel_eternity" }], fighter: { hp: 80 } }), true, "sobrevivente com 1 Joia");
assert.strictEqual(ep.Epilogue.checkWhen({ jewelsMin: 4, wonWar: true }, {
  phase: "lobby", enteredLobby: true, wonWar: true,
  endgame: { jewelsOwned: ["jewel_eternity", "jewel_matter", "jewel_energy", "jewel_reality"] }
}), true, "campeão com 4 Joias");

const crownEvent = JSON.parse(fs.readFileSync(path.join(root, "data/epilogue-pack.json"), "utf8"))
  .events.find((ev) => ev.id === "ep_karsus_luz_verde");
assert.strictEqual(crownEvent.when.jewelsMin, 4);
assert.strictEqual(crownEvent.when.wonWar, true);
assert.strictEqual(ep.Epilogue.checkWhen(crownEvent.when, {
  phase: "lobby", enteredLobby: true, wonWar: false, playerSurrenderedWar: true,
  endgame: { jewelsOwned: ["jewel_eternity", "jewel_matter", "jewel_energy", "jewel_reality"] }
}), false, "rendição nunca desbloqueia Luz Verde");

const surrender = { phase: "lobby", enteredLobby: true, playerSurrenderedWar: true, fighter: { hp: 40 }, stats: { saude: 60 } };
assert.strictEqual(ep.Epilogue.canEnterEpilogue(surrender), true, "rendição tática permite Epílogo");

const endgame = loadBrowserEngine("engine/endgame.js");
const cMatter = { player: { items: [{ id: "it_jewel_matter" }] }, turn: 2, history: [] };
assert.strictEqual(endgame.Endgame.useMatterCombatForge(cMatter).ok, true);
assert.strictEqual(cMatter.pendingPlayerArrow, 1);
assert.strictEqual(cMatter.pendingPlayerPgMult >= 1.18, true);

const cReality = { player: { items: [{ id: "it_jewel_reality" }] }, turn: 2, history: [] };
assert.strictEqual(endgame.Endgame.useRealityShift(cReality).ok, true);
assert.strictEqual(cReality.pendingEnemyArrow, -1);
assert.strictEqual(cReality.pendingEnemyDefMult <= 0.82, true);

const arsenal = loadBrowserEngine("engine/arsenal.js");
const jewelRun = { acquiredItems: endgame.Endgame.JEWEL_DEFS.map((j) => ({ ...j.item })) };
const jewelsHtml = arsenal.Arsenal.buildItemsSectionHtml(jewelRun);
endgame.Endgame.JEWEL_DEFS.forEach((j) => {
  assert(jewelsHtml.includes(j.item.rpText), `Arsenal deveria renderizar rpText de ${j.name}`);
  assert(jewelsHtml.includes(j.item.effectText), `Arsenal deveria renderizar effectText de ${j.name}`);
});

console.log("epilogue-jewels.test.js: OK");
