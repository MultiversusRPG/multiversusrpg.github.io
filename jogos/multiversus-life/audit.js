const fs = require("fs");
const rules = JSON.parse(fs.readFileSync("./jogos/multiversus-life/data/rules.json", "utf8"));
const events = JSON.parse(fs.readFileSync("./jogos/multiversus-life/data/events.json", "utf8"));
const names = JSON.parse(fs.readFileSync("./jogos/multiversus-life/data/names.json", "utf8"));

console.log("=== AUDITORIA DE REGRAS & BALANCEAMENTO — MULTIVERSUS LIFE ===");
console.log(`Origens (${rules.origins.length}):`, rules.origins.map(o => `${o.name}(${JSON.stringify(o.mods)})`).join(" | "));
console.log(`Classes (${rules.classes.length}):`, rules.classes.map(c => `${c.name}[${c.focus}]`).join(" | "));
console.log(`Passivas (${rules.passives.length}) | Ativas (${rules.actives.length}) | Locais (${rules.locations.length})`);
console.log(`Eventos: ${events.cycleEvents.length} gerais, ${Object.values(events.locationEvents||{}).flat().length} locais, ${Object.values(events.originEvents||{}).flat().length} origens`);
console.log(`Nomes culturais: ${Object.keys(names).length} regiões`);
console.log("Fórmulas ativas:");
console.log("  HP_Max    = 130 + (Corpo * 8) + (Saúde * 2) + Bônus_Potencial + Origem");
console.log("  Nexus_Max = 60 + (Poder * 4) + (floor(Arcanismo/25) * 10) + Origem");
console.log("  Def_Atrib = max(Corpo, Coordenação, Mente) * 0.45 + Poder * 0.25");
