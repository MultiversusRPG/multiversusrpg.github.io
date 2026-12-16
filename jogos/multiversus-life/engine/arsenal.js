window.MVLife = window.MVLife || {};

window.MVLife.Arsenal = (() => {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  let packD = null;

  function mergePackD(rules, expansionData, dataD) {
    packD = dataD || {};
    if (rules) {
      const addUnique = (arr, extra) => {
        if (!Array.isArray(arr) || !Array.isArray(extra)) return;
        extra.forEach((x) => {
          if (x?.id && !arr.some((y) => y.id === x.id)) arr.push(x);
        });
      };
      addUnique(rules.actives, packD.actives);
      addUnique(rules.passives, packD.passives);
      if (!Array.isArray(rules.items)) rules.items = [];
      addUnique(rules.items, packD.items);
    }
    if (expansionData) {
      if (!Array.isArray(expansionData.items)) expansionData.items = [];
      (packD.items || []).forEach((it) => {
        if (!expansionData.items.some((x) => x.id === it.id)) expansionData.items.push(it);
      });
      if (!Array.isArray(expansionData.animeTechniques)) expansionData.animeTechniques = [];
      Object.values(packD.regionalTechPools || {}).flat().forEach((t) => {
        if (!expansionData.animeTechniques.some((x) => x.id === t.id)) expansionData.animeTechniques.push(t);
      });
    }
    return packD;
  }

  function rollOriginTrait(originId) {
    const pool = packD?.originTraits?.[originId];
    if (Array.isArray(pool) && pool.length) return { ...pick(pool) };
    return null;
  }

  function rollRegionalTech(locationId, expansionData) {
    const pool = [];
    const baseReg = expansionData?.regionalStarters?.[locationId]?.technique;
    if (baseReg) pool.push(baseReg);
    const extraPool = packD?.regionalTechPools?.[locationId];
    if (Array.isArray(extraPool)) pool.push(...extraPool);
    return pool.length ? pick(pool) : null;
  }

  function rarityClass(rk) {
    const r = String(rk || "B").toUpperCase();
    if (r === "MV") return "rar-mv";
    if (r === "SS" || r === "S" || r === "S+") return "rar-s";
    if (r.startsWith("A")) return "rar-a";
    if (r.startsWith("B")) return "rar-b";
    return "rar-c";
  }

  function buildStatPills(obj) {
    const pills = [];
    if (obj.pg) pills.push(`<span class="ar-pill pg">+${obj.pg} PG</span>`);
    if (obj.bonusPg) pills.push(`<span class="ar-pill pg">+${obj.bonusPg} PG</span>`);
    if (obj.def) pills.push(`<span class="ar-pill def">+${obj.def} Def</span>`);
    if (obj.hp) pills.push(`<span class="ar-pill ${obj.hp > 0 ? "hp" : "neg"}">${obj.hp > 0 ? "+" : ""}${obj.hp} HP</span>`);
    if (obj.nx) pills.push(`<span class="ar-pill nx">+${obj.nx} NX</span>`);
    if (obj.pierce) pills.push(`<span class="ar-pill spec">Perfura ${Math.round(obj.pierce * 100)}%</span>`);
    if (obj.homing) pills.push(`<span class="ar-pill spec">🎯 Teleguiado</span>`);
    if (obj.healPct) pills.push(`<span class="ar-pill hp">💚 Cura ${Math.round(obj.healPct * 100)}%</span>`);
    if (obj.shieldPct) pills.push(`<span class="ar-pill def">🛡️ -${Math.round(obj.shieldPct * 100)}% Dano</span>`);
    if (obj.dotPct) pills.push(`<span class="ar-pill neg">🔥 DoT ${Math.round(obj.dotPct * 100)}%</span>`);
    if (obj.lifesteal) pills.push(`<span class="ar-pill neg">🩸 Roubo ${Math.round(obj.lifesteal * 100)}%</span>`);
    if (obj.nxRefund) pills.push(`<span class="ar-pill nx">+${obj.nxRefund} NX</span>`);
    if (obj.nxDrain) pills.push(`<span class="ar-pill spec">Drena ${obj.nxDrain} NX</span>`);
    return pills.length ? `<div class="ar-pills">${pills.join("")}</div>` : "";
  }

  function buildEffectLineHtml(obj) {
    if (!obj?.effectText) return "";
    return `<div class="ar-fx" style="margin-top:4px;font-size:10.5px;color:#7dd3fc;line-height:1.3;">✨ ${obj.effectText}</div>`;
  }
  function buildTipBodyHtml(obj, fallbackDesc) {
    const rp = obj?.rpDesc ? `<p style="font-style:italic;color:#cbd5e1;margin-bottom:4px;">"${obj.rpDesc}"</p>` : "";
    const fx = obj?.effectText ? `<p style="color:#7dd3fc;font-weight:600;margin-bottom:4px;">✨ ${obj.effectText}</p>` : "";
    return `${rp}${fx}<p>${obj?.desc || fallbackDesc}</p>`;
  }

  function buildItemsSectionHtml(run) {
    const items = run?.acquiredItems || [];
    if (!items.length) {
      return `<div class="ar-empty">Nenhum item equipado ainda. Complete o Prólogo ou use <b>🎒 Procurar Itens</b>.</div>`;
    }
    return `<div class="ar-grid">${items.map((it) => {
      const rc = rarityClass(it.rarity || it.rank || "B");
      return `<div class="ar-card ${rc}">
        <div class="ar-card-top">
          <div class="ar-title"><span class="ar-ico">${it.icon || "🎒"}</span><strong>${it.name}</strong></div>
          <span class="ar-rar">${it.rarity || it.rank || "B"}</span>
        </div>
        ${it.universe ? `<div class="ar-sub">${it.universe}</div>` : ""}
        ${buildStatPills(it)}
        ${buildEffectLineHtml(it)}
        <div class="ar-tip">
          <b>${it.icon || "🎒"} ${it.name} (${it.rarity || it.rank || "B"})</b>
          ${buildTipBodyHtml(it, "Relíquia equipada para a Guerra do Lobby.")}
        </div>
      </div>`;
    }).join("")}</div>`;
  }

  function buildActivesSectionHtml(run) {
    const acts = run?.acquiredActives || [];
    if (!acts.length) {
      return `<div class="ar-empty">Nenhuma habilidade ativa ainda. Complete o Prólogo ou use <b>🥋 Procurar Mestre</b>.</div>`;
    }
    return `<div class="ar-grid">${acts.map((a) => {
      const rc = rarityClass(a.rank || "B");
      return `<div class="ar-card ${rc}">
        <div class="ar-card-top">
          <div class="ar-title"><span class="ar-ico">${a.icon || "⚡"}</span><strong>${a.name}</strong></div>
          <span class="ar-rar">${a.rank || "B"} • ${a.cost || 10} NX</span>
        </div>
        <div class="ar-sub">${a.universe || "Dimensão X"}${a.scale ? " • " + a.scale : ""}</div>
        ${buildStatPills(a)}
        ${buildEffectLineHtml(a)}
        <div class="ar-tip">
          <b>${a.icon || "⚡"} ${a.name} (Rank ${a.rank || "B"})</b>
          ${buildTipBodyHtml(a, "Habilidade ativa de combate.")}
        </div>
      </div>`;
    }).join("")}</div>`;
  }

  function buildPassivesSectionHtml(run) {
    const pass = run?.acquiredPassives || [];
    if (!pass.length) return "";
    return `<div class="ar-grid" style="margin-top:8px;">${pass.map((p) => {
      const rc = rarityClass(p.rank || "B");
      return `<div class="ar-card ${rc}">
        <div class="ar-card-top">
          <div class="ar-title"><span class="ar-ico">${p.icon || "✨"}</span><strong>${p.name}</strong></div>
          <span class="ar-rar">${p.rank || "B"}</span>
        </div>
        <div class="ar-sub">${p.universe || p.category || "Passiva"}</div>
        ${buildStatPills(p)}
        <div class="ar-tip">
          <b>${p.icon || "✨"} ${p.name}</b>
          ${buildTipBodyHtml(p, "Habilidade passiva permanente.")}
        </div>
      </div>`;
    }).join("")}</div>`;
  }

  function buildOriginTraitHtml(run) {
    const tr = run?.originTrait;
    if (!tr) return "";
    return `<div class="ar-card rar-a" style="margin-bottom:8px;">
      <div class="ar-card-top">
        <div class="ar-title"><span class="ar-ico">${tr.icon || "🧬"}</span><strong>Traço de Origem: ${tr.name}</strong></div>
        <span class="ar-rar">ORIGEM</span>
      </div>
      ${buildStatPills(tr.bonus || {})}
      <div class="ar-tip"><b>${tr.icon || "🧬"} ${tr.name}</b><p>${tr.desc}</p></div>
    </div>`;
  }

  return {
    mergePackD, rollOriginTrait, rollRegionalTech,
    buildItemsSectionHtml, buildActivesSectionHtml, buildPassivesSectionHtml, buildOriginTraitHtml,
    getPackD: () => packD
  };
})();
