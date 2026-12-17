window.MVLife = window.MVLife || {};

window.MVLife.Stats = (() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function displayText(value, fallback) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (value && typeof value === "object") {
      for (const key of ["name", "label", "code", "text", "id"]) {
        if (typeof value[key] === "string" && value[key].trim()) return value[key].trim();
      }
    }
    return fallback;
  }

  function getRankFromPct(pct, rules) {
    const rList = (rules?.ranks && rules.ranks.length) ? rules.ranks : (window.MVLife?._RULES?.ranks?.length ? window.MVLife._RULES.ranks : [
      { code: "E", minPct: 0 }, { code: "D", minPct: 18 }, { code: "C", minPct: 32 },
      { code: "C+", minPct: 44 }, { code: "B", minPct: 55 }, { code: "B+", minPct: 68 },
      { code: "A", minPct: 80 }, { code: "A+", minPct: 95 }, { code: "S", minPct: 110 },
      { code: "S+", minPct: 128 }, { code: "SS", minPct: 145 }, { code: "MV", minPct: 170 }
    ]);
    let cur = rList[0];
    for (const r of rList) {
      if (pct >= r.minPct) cur = r;
    }
    return cur;
  }

  function buildFighter(config, rules) {
    if (typeof rules === "undefined" || !rules) { rules = config?.rules || window.MVLife?._RULES || { origins: [], classes: [], potentials: [], locations: [], ranks: [] }; }
    const origin = (rules.origins || []).find((o) => o.id === config.originId) || (rules.origins || [])[0] || { id: "humano", name: "Humano", mods: {} };
    const cls = (rules.classes || []).find((c) => c.id === config.classId) || (rules.classes || [])[0] || { id: "vanguarda", name: "Vanguarda", base: { corpo: 10, coordenacao: 10, sentidos: 10, mente: 10, charme: 10, comando: 10, poder: 10 } };
    const pot = (rules.potentials || []).find((p) => p.code === config.potential) || (rules.potentials || [])[2] || { code: config.potential || "B", maxPct: 120 };
    const loc = (rules.locations || []).find((l) => l.id === config.locationId) || (rules.locations || [])[0] || { id: "fissuras", name: "Fissuras" };

    // 7 Estatísticas Contínuas (0 a 220, limitadas pelo teto do Potencial)
    const s = config.stats || {
      arcanismo: 50, atletismo: 50, experiencia: 50,
      vontade: 50, amizade: 50, saude: 65, unidades: 40
    };
    const cap = (v) => clamp(Number(v) || 0, 0, pot.maxPct);

    const cont = {
      arcanismo: cap(s.arcanismo),
      atletismo: cap(s.atletismo),
      experiencia: cap(s.experiencia),
      vontade: cap(s.vontade),
      amizade: cap(s.amizade),
      saude: clamp(Number(s.saude) || 60, 10, 100),
      unidades: Math.max(0, Number(s.unidades) || 0)
    };

    // Conversão das 7 Estatísticas Contínuas -> 6 Atributos de Combate + Poder
    const scaleAttr = (base, pct) => Math.round(base + (pct / 15));
    const m = origin.mods || {};

    const attrs = {
      corpo:       scaleAttr(cls.base.corpo,       cont.atletismo * 0.75 + cont.vontade * 0.25) + (m.corpo || 0),
      coordenacao: scaleAttr(cls.base.coordenacao, cont.saude * 0.6 + cont.atletismo * 0.4)     + (m.coordenacao || 0),
      sentidos:    scaleAttr(cls.base.sentidos,    cont.experiencia * 0.7 + cont.saude * 0.3)   + (m.sentidos || 0),
      mente:       scaleAttr(cls.base.mente,       cont.experiencia * 0.6 + cont.arcanismo * 0.4) + (m.mente || 0),
      charme:      scaleAttr(cls.base.charme,      cont.amizade * 0.8 + cont.experiencia * 0.2) + (m.charme || 0),
      comando:     scaleAttr(cls.base.comando,     cont.vontade * 0.65 + cont.amizade * 0.35)   + (m.comando || 0),
      poder:       scaleAttr(cls.base.poder,       cont.arcanismo * 0.8 + cont.vontade * 0.2)   + (m.poder || 0)
    };

    // Média percentual geral para Rank consolidado
    const avgPct = Math.round((cont.arcanismo + cont.atletismo + cont.experiencia + cont.vontade + cont.amizade) / 5);
    const rank = getRankFromPct(avgPct, rules);

    // Fórmulas oficiais do roteiro:
    // HP_Max = 100 + (Corpo * 12) + (Saúde * 2) + Bônus_Rank_Kit
    const itemsList = Array.isArray(config.items) ? config.items : [];
    const itemHpBonus = itemsList.reduce((a, it) => a + (Number(it.hpFlat ?? it.hp) || 0), 0);
    const itemNxBonus = itemsList.reduce((a, it) => a + (Number(it.nexusFlat ?? it.nx) || 0), 0);
    const hpMax = Math.max(0, Math.round(150 + (attrs.corpo * 6) + (cont.saude * 2) + (Number(pot.rankHpBonus) || 0) + (Number(m.hpFlat) || 0) + itemHpBonus));

    // Nexus_Max = 60 + (Poder * 4) + (Arcanismo_Mod * 10) + Bônus_Nexus
    const arcanismoMod = Math.floor(cont.arcanismo / 25);
    const nexusMax = Math.round(60 + (attrs.poder * 4) + (arcanismoMod * 10) + (m.nexusFlat || 0) + itemNxBonus);

    
    // Pacote D: bônus extras de Traço de Origem sorteado + novos Itens/Passivas (originTraitBonusApplied)
    let extraPierce = 0;
    let extraLifesteal = 0;
    const _dSources = [
      ...(typeof passives !== "undefined" && Array.isArray(passives) ? passives : []),
      ...(typeof items !== "undefined" && Array.isArray(items) ? items : []),
      ...(typeof originTrait !== "undefined" && originTrait?.bonus ? [originTrait.bonus] : [])
    ];
    _dSources.forEach((src) => {
      if (!src) return;
      if (src.pierce) extraPierce += Number(src.pierce) || 0;
      if (src.lifesteal) extraLifesteal += Number(src.lifesteal) || 0;
    });
    if (typeof originTrait !== "undefined" && originTrait?.bonus) {
      const ob = originTrait.bonus;
      if (typeof hpMax === "number" && ob.hp) hpMax = Math.max(40, hpMax + ob.hp);
      if (typeof nexusMax === "number" && ob.nx) nexusMax = Math.max(20, nexusMax + ob.nx);
      if (typeof pg === "number" && ob.pg) pg += ob.pg;
      if (typeof defense === "number" && ob.def) defense += ob.def;
    }

    return {
      extraPierce, extraLifesteal,
      name: config.name || "Ser Experimental",
      origin,
      cls,
      potential: pot,
      location: loc,
      cont,
      attrs,
      rank,
      avgPct,
      hpMax,
      hp: hpMax,
      nexusMax,
      nexus: nexusMax,
      systemPoints: Number(config.systemPoints ?? 2),
      infoKnown: clamp(Number(config.infoKnown ?? 45), 0, 100),
      affinity: clamp(Number(config.affinity ?? 0), -5, 5),
      passives: Array.isArray(config.passives) ? config.passives : rules.passives.slice(0, Math.min(rules.passives.length, pot.kitSlots)),
      actives: Array.isArray(config.actives) ? config.actives : rules.actives,
      items: itemsList,
      originBasePassive: origin?.hooks ? { id: 'ori_base_' + origin.id, name: origin.name, hooks: origin.hooks } : null,
      buffs: []
    };
  }

  function makePresetByPotential(name, potCode, classId, originId, rules) {
    const lvlMap = { C: 25, B: 55, A: 95, S: 135, SS: 170, MV: 210 };
    const v = lvlMap[potCode] || 60;
    return buildFighter({
      name,
      originId: originId || "humano",
      classId: classId || "vanguarda",
      potential: potCode,
      locationId: "cidade_progresso",
      stats: { arcanismo: v, atletismo: v, experiencia: v, vontade: v, amizade: v, saude: Math.min(95, 55 + Math.floor(v / 5)), unidades: 50 },
      systemPoints: 2,
      infoKnown: 45
    }, rules);
  }

  function getCombatHpDisplay(fighter) {
    const rawMax = fighter?.hpMax == null ? NaN : Number(fighter.hpMax);
    const hpMax = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 100;
    const rawHp = fighter?.hp == null ? NaN : Number(fighter.hp);
    const hp = Number.isFinite(rawHp) ? clamp(rawHp, 0, hpMax) : hpMax;
    return { hp, hpMax, percent: Math.round((hp / hpMax) * 100) };
  }

  function getCombatNexusDisplay(fighter) {
    const rawMax = fighter?.nexusMax == null ? NaN : Number(fighter.nexusMax);
    const nexusMax = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 110;
    const rawNexus = fighter?.nexus == null ? NaN : Number(fighter.nexus);
    const nexus = Number.isFinite(rawNexus) ? clamp(rawNexus, 0, nexusMax) : 0;
    return { nexus, nexusMax, percent: Math.round((nexus / nexusMax) * 100) };
  }

  function getCombatFighterDisplay(fighter, fallbackName = "Rival desconhecido") {
    const source = fighter && typeof fighter === "object" ? fighter : {};
    const originSource = source.origin && typeof source.origin === "object" ? source.origin : {};
    const classSource = source.cls && typeof source.cls === "object" ? source.cls : {};
    const potentialSource = source.potential && typeof source.potential === "object" ? source.potential : {};
    const archetypeSource = source.archetype && typeof source.archetype === "object" ? source.archetype : {};
    const attrsSource = source.attrs && typeof source.attrs === "object" ? source.attrs : {};
    const attrs = { ...attrsSource };
    ["corpo", "coordenacao", "sentidos", "mente", "charme", "comando", "poder"].forEach((key) => {
      const value = Number(attrs[key]);
      attrs[key] = Number.isFinite(value) ? value : 0;
    });
    const potentialValue = typeof source.potential === "string" || typeof source.potential === "number"
      ? source.potential
      : (potentialSource.code ?? potentialSource.label ?? potentialSource.name ?? source.potentialCode);
    const actives = Array.isArray(source.actives)
      ? source.actives.filter(Boolean).map((active) => ({
          ...(active && typeof active === "object" ? active : {}),
          name: displayText(active?.name ?? active?.label ?? active, "Habilidade Ativa")
        }))
      : [];
    const infoKnown = Number(source.infoKnown ?? source.info);
    const archetypeValue = source.archetype && typeof source.archetype !== "object"
      ? source.archetype
      : (archetypeSource.name ?? archetypeSource.label ?? archetypeSource.id ?? source.archetypeName ?? source.archetypeId);

    return {
      ...source,
      name: displayText(source.name, fallbackName),
      origin: {
        ...originSource,
        name: displayText(originSource.name ?? source.originName ?? source.originId, "Origem desconhecida"),
        passive: displayText(originSource.passive ?? source.originPassive, "Traço não catalogado")
      },
      cls: {
        ...classSource,
        name: displayText(classSource.name ?? source.className ?? source.classId, "Classe desconhecida"),
        fixedSkill: displayText(classSource.fixedSkill ?? source.fixedSkill, "Técnica não catalogada")
      },
      archetype: displayText(archetypeValue, ""),
      potential: {
        ...potentialSource,
        code: displayText(potentialValue, "?")
      },
      attrs,
      actives,
      infoKnown: Number.isFinite(infoKnown) ? clamp(infoKnown, 0, 100) : 0,
      affinity: Number.isFinite(Number(source.affinity)) ? Number(source.affinity) : 0,
      systemPoints: Number.isFinite(Number(source.systemPoints)) ? Number(source.systemPoints) : 0
    };
  }

  function getCombatEffectsDisplay(fighter, {
    pendingEffects = [],
    pendingArrow = 0,
    pendingSpMode = "",
    incomingEffects = [],
    incomingSource = ""
  } = {}) {
    const effects = [];
    let namedPendingCount = 0;
    const effectNameFallback = {
      buff_def: "Defesa regenerativa",
      dot: "Dano contínuo",
      buff: "Bônus de combate (origem não registrada)",
      debuff: "Penalidade de combate (origem não registrada)"
    };

    const addEffect = (effect, incoming = false, pending = false) => {
      if (!effect || typeof effect !== "object") return;
      const effectType = String(effect.effectType ?? effect.kind ?? "").toLowerCase();
      if (incoming && effectType !== "dot") return;
      if (!incoming && effectType === "dot") return;
      const tone = ["dot", "debuff", "penalty", "negative"].includes(effectType)
        ? "negative"
        : (["buff", "buff_def", "bonus", "positive"].includes(effectType) ? "positive" : "neutral");
      const name = displayText(effect.name ?? effect.label ?? effect.title, effectNameFallback[effectType] || "Efeito sem identificação");
      const remaining = Number(effect.turnsRemaining ?? effect.turns ?? effect.roundsLeft);
      const durationText = Number.isFinite(remaining) && remaining > 0
        ? `${remaining} ${remaining === 1 ? "rodada restante" : "rodadas restantes"}`
        : displayText(effect.durationText ?? effect.duration, "");
      const source = displayText(effect.source ?? effect.origin, incoming ? incomingSource : "");
      const context = displayText(effect.context ?? effect.scope ?? effect.target, "");
      const details = [durationText, source ? `Origem: ${source}` : "", context].filter(Boolean).join(" • ");
      effects.push({ name, tone, duration: durationText, detail: details });
      if (pending) namedPendingCount += 1;
    };

    (Array.isArray(fighter?.buffs) ? fighter.buffs : []).forEach((effect) => addEffect(effect));
    (Array.isArray(incomingEffects) ? incomingEffects : []).forEach((effect) => addEffect(effect, true));
    (Array.isArray(pendingEffects) ? pendingEffects : []).forEach((effect) => addEffect(effect, false, true));
    if (pendingSpMode === "vencer" &&
      !(Array.isArray(pendingEffects) && pendingEffects.some((effect) => effect?.name === "Selo Vencer"))) {
      addEffect({
        name: "Selo Vencer",
        effectType: "buff",
        turns: 1,
        source: "Selo de Comando",
        context: "+3 em atributos e bônus no próximo ataque desta rodada"
      }, false, true);
    }

    const pendingArrowValue = Number(pendingArrow);
    if (Number.isFinite(pendingArrowValue) && pendingArrowValue !== 0 && namedPendingCount === 0) {
      addEffect({
        name: pendingArrowValue > 0
          ? "Bônus tático (origem não registrada)"
          : "Penalidade tática (origem não registrada)",
        effectType: pendingArrowValue > 0 ? "buff" : "debuff",
        turns: 1,
        context: `${Math.abs(pendingArrowValue)} ${Math.abs(pendingArrowValue) === 1 ? "seta" : "setas"} até a próxima resolução`
      }, false, true);
    }

    if (fighter?._madnessActive && !effects.some((effect) => effect.name === "Selo de Loucura")) {
      const rounds = Number(fighter._doubleManaRounds);
      addEffect({
        name: "Selo de Loucura",
        effectType: "buff",
        turns: Number.isFinite(rounds) && rounds > 0 ? rounds : undefined,
        source: "Berserker",
        context: "Bônus ofensivo ativo; ataques consomem o dobro de Energia Nexus"
      });
    }

    return effects;
  }

  function getCombatKnowledgeDisplay(rival, infoValue = rival?.infoKnown ?? rival?.info) {
    const rawInfo = Number(infoValue);
    const info = Number.isFinite(rawInfo) ? clamp(rawInfo, 0, 100) : 0;
    const activeSkills = Array.isArray(rival?.actives)
      ? rival.actives.map((skill) => displayText(skill?.name ?? skill?.label ?? skill, "")).filter(Boolean)
      : [];
    const unlocked = info >= 75;
    const fixedSkill = displayText(rival?.cls?.fixedSkill ?? rival?.fixedSkill, "");
    const classSkillName = fixedSkill.split("(")[0].trim();
    const knownSkills = unlocked
      ? [
          ...(classSkillName && !/não catalogada|não informada/i.test(classSkillName)
            ? [{ name: classSkillName, category: "Técnica de classe" }]
            : []),
          ...activeSkills.slice(0, 2).map((name) => ({ name, category: "Habilidade ativa" }))
        ]
      : [];
    return {
      info,
      threshold: 75,
      unlocked,
      knownSkills,
      hiddenCount: unlocked ? Math.max(0, activeSkills.length - 2) : null
    };
  }

  return {
    buildFighter, makePresetByPotential, getRankFromPct, getCombatHpDisplay,
    getCombatNexusDisplay, getCombatFighterDisplay, getCombatEffectsDisplay,
    getCombatKnowledgeDisplay, clamp
  };
})();
