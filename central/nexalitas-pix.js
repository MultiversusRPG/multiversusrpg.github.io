(() => {
  const PIX_KEY = "97c6b017-dadc-4098-9569-ad959664a453";
  const PIX_NAME = "Hicaro Mihail Sitis";
  const PIX_CITY = "MATINHOS";
  const NUBANK_LINK = "https://nubank.com.br/cobrar/ddmosa/679d4b40-9750-4467-b51f-d9af36367094";
  const NEXALITAS_IMG = "https://i.imgur.com/aT7MYAl.png";
  const DISCORD_WEBHOOK = "https://discord.com/api/webhooks/1467327269948227646/6JdnsP0OhLMJA4LU4VhoETQzyy9jRMtADAQBcIXWxfRJSK9beCLoZxnqqG-QBEh7vTjE";
  const OWNER_DISCORD_ID = "252832834593488896";

  const PACKAGES = [
    { id: "MV100NX",  name: "Punhado de Bits",       nx: 100,  bonus: "0% Bônus",    price: 12.90,  priceLabel: "R$ 12,90"  },
    { id: "MV275NX",  name: "Carteira de Acesso",    nx: 275,  bonus: "+10% Bônus",  price: 32.90,  priceLabel: "R$ 32,90"  },
    { id: "MV575NX",  name: "Saco de Créditos",      nx: 575,  bonus: "+15% Bônus",  price: 64.90,  priceLabel: "R$ 64,90"  },
    { id: "MV1200NX", name: "Maleta de Contrabando", nx: 1200, bonus: "+20% Bônus",  price: 129.90, priceLabel: "R$ 129,90" },
    { id: "MV1950NX", name: "Carga Tática",          nx: 1950, bonus: "+26% Bônus",  price: 199.90, priceLabel: "R$ 199,90" },
    { id: "MV3700NX", name: "Cofre do Mercenário",   nx: 3700, bonus: "+32% Bônus",  price: 359.90, priceLabel: "R$ 359,90" },
    { id: "MV6800NX", name: "Reserva da Facção",     nx: 6800, bonus: "+36% Bônus",  price: 599.90, priceLabel: "R$ 599,90" }
  ];

  const esc = (s = "") => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  // BR Code (Pix Estático com Valor Exato — padrão Banco Central)
  const tlv = (id, val) => id + String(val.length).padStart(2, "0") + val;
  function crc16(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
        crc &= 0xFFFF;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }
  function buildPixPayload(amount, txid) {
    const merchant = tlv("00", "br.gov.bcb.pix") + tlv("01", PIX_KEY);
    const additional = tlv("05", txid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 25) || "MVNX");
    const base =
      tlv("00", "01") +
      tlv("26", merchant) +
      tlv("52", "0000") +
      tlv("53", "986") +
      tlv("54", Number(amount).toFixed(2)) +
      tlv("58", "BR") +
      tlv("59", PIX_NAME.slice(0, 25)) +
      tlv("60", PIX_CITY.slice(0, 15)) +
      tlv("62", additional) +
      "6304";
    return base + crc16(base);
  }

  async function sendWebhook(payload) {
    await fetch(DISCORD_WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  }
  window.mvSendDiscordWebhook = sendWebhook;

  let selectedPkg = null;
  let lastNotifyAt = 0;

  const modal = document.createElement("div");
  modal.id = "nx-shop-modal";
  modal.className = "c-modal";
  modal.innerHTML = `
    <div class="c-modal-bg" data-close-nx="1"></div>
    <div class="c-modal-card nx-modal-card">
      <button type="button" class="c-modal-close" data-close-nx="1">✕</button>
      <div id="nx-modal-stage"></div>
    </div>
  `;
  document.body.appendChild(modal);

  modal.addEventListener("click", (e) => { if (e.target.dataset.closeNx) modal.classList.remove("open"); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") modal.classList.remove("open"); });

  function getPlayerLabel() {
    const linked = localStorage.getItem("mv_linked_foundry_user") || "";
    const topBtn = document.getElementById("open-link-btn")?.textContent?.replace(/^[✔⏳💬🔗]\s*/, "").trim() || "";
    return linked || (topBtn && !/entrar|vincular/i.test(topBtn) ? topBtn : "");
  }

  function renderPackagesView() {
    const stage = modal.querySelector("#nx-modal-stage");
    stage.innerHTML = `
      <span class="kicker">RECARGA DE NEXALITAS (NX) • APOIO 100% OPCIONAL</span>
      <h3 style="color:#fff;margin-bottom:6px;">Escolha Seu Pacote de Nexalitas</h3>
      <p style="color:#94a3b8;font-size:13px;margin-bottom:12px;">Clique diretamente em qualquer pacote na imagem (ou nos botões abaixo no celular) para gerar o Pix com o valor exato.</p>
      <div class="nx-img-stage">
        <img src="${NEXALITAS_IMG}" alt="Tabela de Pacotes Nexalitas" />
        <div class="nx-hotspots">
          ${PACKAGES.map((p, i) => `
            <button type="button" class="nx-hotspot" data-idx="${i}" title="${p.name} — ${p.nx} NX (${p.priceLabel})">
              <span class="nx-hs-tag">Selecionar • ${p.priceLabel}</span>
            </button>
          `).join("")}
        </div>
      </div>
      <div class="nx-mobile-grid">
        ${PACKAGES.map((p, i) => `
          <button type="button" class="nx-m-btn" data-idx="${i}">
            <strong>${p.nx.toLocaleString("pt-BR")} NX</strong>
            <span>${p.name}</span>
            <em>${p.priceLabel}</em>
          </button>
        `).join("")}
      </div>
    `;
    stage.querySelectorAll("[data-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedPkg = PACKAGES[Number(btn.dataset.idx)];
        renderCheckoutView();
      });
    });
  }

  function renderCheckoutView() {
    const p = selectedPkg;
    if (!p) return renderPackagesView();

    const brCode = buildPixPayload(p.price, p.id);
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(brCode)}`;
    const defaultUser = getPlayerLabel();

    const stage = modal.querySelector("#nx-modal-stage");
    stage.innerHTML = `
      <button type="button" class="mini-btn" id="nx-back-btn" style="margin-bottom:10px;">← Trocar Pacote</button>
      <div class="nx-pay-grid">
        <div class="nx-qr-col">
          <div class="nx-qr-frame"><img src="${qrUrl}" alt="QR Code Pix ${p.priceLabel}" /></div>
          <div class="nx-verify-box">
            <strong>Confira antes de confirmar no banco:</strong><br/>
            Favorecido: <b>Hícaro Mihail Sitis</b><br/>
            Banco: <b>Nu Pagamentos S.A. (Nubank)</b><br/>
            Valor exato: <b style="color:#00d4ff;">${p.priceLabel}</b>
          </div>
        </div>

        <div class="nx-info-col">
          <span class="kicker">PACOTE SELECIONADO</span>
          <h3 style="color:#fff;font-size:21px;margin-bottom:2px;">${p.name}</h3>
          <div class="nx-pkg-pill">🪙 ${p.nx.toLocaleString("pt-BR")} NX <small>(${p.bonus})</small> — <strong>${p.priceLabel}</strong></div>

          <label class="nx-lbl">Pix Copia e Cola (já com o valor de ${p.priceLabel}):</label>
          <div class="nx-copy-row">
            <input type="text" id="nx-brcode" class="search-input" value="${brCode}" readonly />
            <button type="button" id="nx-copy-br" class="btn-cyan" style="flex:0 0 auto;padding:0 14px;">📋 Copiar</button>
          </div>

          <div class="nx-alt-row">
            <button type="button" id="nx-copy-key" class="mini-btn">🔑 Copiar Chave Aleatória</button>
            <a href="${NUBANK_LINK}" target="_blank" rel="noopener" class="mini-btn nx-nu-link">💜 Abrir Link Nubank</a>
          </div>

          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:14px 0;" />

          <form id="nx-confirm-form" class="acc-form">
            <label class="nx-lbl">Após pagar o Pix, confirme seu usuário do Foundry para crédito em 1 clique:</label>
            <input type="text" id="nx-payer-name" class="search-input" value="${esc(defaultUser)}" placeholder="Seu usuário exato no Foundry" required />
            <button type="submit" id="nx-notify-btn" class="btn-nx-paid">✅ Já fiz o Pix — Enviar para Aprovação</button>
            <p id="nx-pay-msg" class="acc-msg" style="margin:0;"></p>
          </form>
        </div>
      </div>
    `;

    stage.querySelector("#nx-back-btn").addEventListener("click", renderPackagesView);
    const copyFeedback = (btn, text) => {
      navigator.clipboard?.writeText(text).then(() => {
        const old = btn.textContent;
        btn.textContent = "✔ Copiado!";
        setTimeout(() => { btn.textContent = old; }, 1800);
      });
    };
    stage.querySelector("#nx-copy-br").addEventListener("click", (e) => copyFeedback(e.currentTarget, brCode));
    stage.querySelector("#nx-copy-key").addEventListener("click", (e) => copyFeedback(e.currentTarget, PIX_KEY));

    stage.querySelector("#nx-confirm-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msgEl = stage.querySelector("#nx-pay-msg");
      const btn = stage.querySelector("#nx-notify-btn");
      const payer = stage.querySelector("#nx-payer-name").value.trim();

      if (Date.now() - lastNotifyAt < 15000) {
        msgEl.style.color = "#f59e0b";
        msgEl.textContent = "Aguarde alguns segundos antes de enviar outro aviso.";
        return;
      }

      btn.disabled = true;
      msgEl.style.color = "#38bdf8";
      msgEl.textContent = "Registrando pedido e avisando no Discord...";

      try {
        let txId = null;
        const sb = window.mvSupabase;
        const { data: { session } } = sb ? await sb.auth.getSession() : { data: { session: null } };

        if (sb && session?.user) {
          const dName = session.user.user_metadata?.full_name || payer;
          const { data: ins, error } = await sb.from("web_transactions").insert({
            user_id: session.user.id,
            discord_username: dName,
            foundry_username: payer,
            tx_type: "pix_topup",
            item_id: p.id,
            item_name: p.name,
            nx_amount: p.nx,
            price_brl: p.priceLabel,
            status: "pending"
          }).select("id").single();
          if (!error && ins?.id) txId = ins.id;
        }

        const approveUrl = txId
          ? `https://multiversusrpg.github.io/central/?aprovar_tx=${txId}`
          : null;

        await sendWebhook({
          username: "Central Multiversus // Pix NX",
          content: `<@${OWNER_DISCORD_ID}> 🪙 Novo Pix de **${payer}** (${p.priceLabel} → **+${p.nx} NX**)!`,
          embeds: [{
            title: `🪙 Recarga de Nexalitas — ${p.name}`,
            description:
              `**Conta Foundry:** \`${payer}\`\n` +
              `**Pacote:** ${p.name} (**+${p.nx.toLocaleString("pt-BR")} NX** — ${p.bonus})\n` +
              `**Valor esperado no Nubank:** **${p.priceLabel}**\n\n` +
              (approveUrl
                ? `### 👉 [✅ CLIQUE AQUI PARA APROVAR E CREDITAR +${p.nx} NX](${approveUrl})\n*(Abre no celular travado só para o seu Discord; o Foundry credita sozinho em seguida!)*`
                : `*Jogador não estava logado no Discord do site; credite manualmente ou peça para ele entrar com Discord.*`),
            color: 0x00d4ff,
            timestamp: new Date().toISOString(),
            footer: { text: "Multiversus RPG • Aprovação 1-Clique" }
          }]
        });

        lastNotifyAt = Date.now();
        msgEl.style.color = "#22c55e";
        msgEl.textContent = "✔ Pedido enviado! Assim que o Hícaro confirmar no Nubank, seus NX entram automaticamente no Foundry e no site.";
      } catch (err) {
        msgEl.style.color = "#f43f5e";
        msgEl.textContent = "Erro ao enviar: " + err.message;
      } finally {
        btn.disabled = false;
      }
    });
  }

  // ================= COMPRA DE ITEM NA LOJA PELO SITE =================
  window.mvBuyStoreItem = async function (item, sourceTab, feedbackEl, btnEl) {
    const sb = window.mvSupabase;
    if (!sb) return;
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user) {
      feedbackEl.style.color = "#f59e0b";
      feedbackEl.textContent = "Entre com o Discord no topo da tela para comprar itens.";
      return;
    }

    const linkedUser = localStorage.getItem("mv_linked_foundry_user") || "";
    if (!linkedUser) {
      feedbackEl.style.color = "#f59e0b";
      feedbackEl.textContent = "Vincule ou crie sua conta Foundry primeiro (clique no seu nome no topo).";
      return;
    }

    const price = Number(item.price) || 0;
    if (!confirm(`Confirmar compra de "${item.name}" por ${price} NX?`)) return;

    btnEl.disabled = true;
    feedbackEl.style.color = "#38bdf8";
    feedbackEl.textContent = "Enviando compra para o Foundry...";

    try {
      const { data: prof } = await sb.from("profiles").select("foundry_username, discord_username").eq("id", session.user.id).maybeSingle();
      const fUser = prof?.foundry_username || linkedUser;
      const dUser = prof?.discord_username || session.user.user_metadata?.full_name || fUser;

      const { error } = await sb.from("web_transactions").insert({
        user_id: session.user.id,
        discord_username: dUser,
        foundry_username: fUser,
        tx_type: "item_buy",
        item_id: item.id || "",
        item_name: item.name || "Item",
        item_img: item.img || "",
        item_tag: item.systemTag || "Item",
        item_rarity: item.rarity || "Comum",
        nx_amount: price,
        source_tab: sourceTab || "net",
        status: "approved"
      });
      if (error) throw error;

      await sendWebhook({
        username: "Central Multiversus // Loja Web",
        embeds: [{
          title: `🛒 Compra na Loja Web — ${item.name}`,
          description: `**Jogador:** \`${fUser}\` (${dUser})\n**Valor:** ${price} NX\n**Status:** Enviado para entrega automática no \`LOCAL_STORAGE\` do Foundry.`,
          color: 0xa855f7,
          timestamp: new Date().toISOString()
        }]
      });

      await window.mvRefreshLiveWallet?.();
      feedbackEl.style.color = "#22c55e";
      feedbackEl.textContent = `✔ Compra registrada! Em instantes "${item.name}" entrará no seu LOCAL_STORAGE e seu saldo será atualizado.`;
    } catch (err) {
      feedbackEl.style.color = "#f43f5e";
      feedbackEl.textContent = "Erro na compra: " + err.message;
      btnEl.disabled = false;
    }
  };

  // ================= TELA DE APROVAÇÃO PIX 1-CLIQUE (SÓ PRO DONO) =================
  async function checkApprovalLink() {
    const txId = new URLSearchParams(window.location.search).get("aprovar_tx");
    if (!txId) return;

    const sb = window.mvSupabase;
    if (!sb) return setTimeout(checkApprovalLink, 300);

    const stage = modal.querySelector("#nx-modal-stage");
    modal.classList.add("open");
    stage.innerHTML = `<span class="kicker">APROVAÇÃO RÁPIDA DE PIX</span><p style="color:#94a3b8;">Verificando sua permissão e carregando pedido...</p>`;

    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user) {
      stage.innerHTML = `
        <span class="kicker">ACESSO RESTRITO À STAFF</span>
        <h3 style="color:#fff;margin-bottom:8px;">Faça Login com seu Discord para Aprovar</h3>
        <p style="color:#94a3b8;font-size:13px;margin-bottom:14px;">Apenas o dono do RPG pode confirmar este Pix.</p>
        <button type="button" id="nx-login-approve" class="btn-discord-full">💬 Entrar com Discord</button>
      `;
      stage.querySelector("#nx-login-approve").addEventListener("click", () => {
        sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: window.location.href } });
      });
      return;
    }

    const { data: tx, error } = await sb.from("web_transactions").select("*").eq("id", txId).maybeSingle();
    if (error || !tx) {
      stage.innerHTML = `
        <span class="kicker">PEDIDO NÃO ENCONTRADO</span>
        <h3 style="color:#fff;margin-bottom:8px;">Já processado ou sem permissão</h3>
        <p style="color:#94a3b8;font-size:13px;">Este pedido de Pix já foi entregue e limpo do banco (ou sua conta Discord não é a do GM).</p>
      `;
      return;
    }

    stage.innerHTML = `
      <span class="kicker">CONFIRMAÇÃO DE PIX • 1 CLIQUE</span>
      <h3 style="color:#fff;margin-bottom:10px;">Creditar +${Number(tx.nx_amount).toLocaleString("pt-BR")} NX?</h3>
      <div class="nx-verify-box" style="margin-bottom:14px;font-size:13.5px;">
        <strong>Conta Foundry:</strong> ${esc(tx.foundry_username)}<br/>
        <strong>Discord:</strong> ${esc(tx.discord_username || "—")}<br/>
        <strong>Pacote:</strong> ${esc(tx.item_name)} (<b>${esc(tx.price_brl || "")}</b>)<br/>
        <strong>Status atual:</strong> <b>${esc(tx.status)}</b>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button type="button" id="btn-tx-ok" class="btn-nx-paid" style="flex:1;">✅ Confirmar & Creditar +${tx.nx_amount} NX</button>
        <button type="button" id="btn-tx-no" class="btn-dark" style="border-color:#f43f5e;color:#fda4af;">✕ Recusar</button>
      </div>
      <p id="tx-ap-msg" class="acc-msg"></p>
    `;

    stage.querySelector("#btn-tx-ok").addEventListener("click", async () => {
      const msg = stage.querySelector("#tx-ap-msg");
      const { error: uErr } = await sb.from("web_transactions").update({ status: "approved" }).eq("id", tx.id);
      if (uErr) { msg.style.color = "#f43f5e"; msg.textContent = "Erro: " + uErr.message; return; }
      msg.style.color = "#22c55e";
      msg.textContent = `✔ Aprovado! Assim que o Foundry checar a fila (~30s), os +${tx.nx_amount} NX serão creditados em "${tx.foundry_username}" e a transação será limpa.`;
      history.replaceState({}, "", window.location.pathname);
    });

    stage.querySelector("#btn-tx-no").addEventListener("click", async () => {
      const msg = stage.querySelector("#tx-ap-msg");
      const { error: uErr } = await sb.from("web_transactions").update({ status: "rejected" }).eq("id", tx.id);
      if (uErr) { msg.style.color = "#f43f5e"; msg.textContent = "Erro: " + uErr.message; return; }
      msg.style.color = "#f59e0b";
      msg.textContent = "Pedido recusado.";
      history.replaceState({}, "", window.location.pathname);
    });
  }

  window.openMvNexalitasShop = () => { renderPackagesView(); modal.classList.add("open"); };

  const nxPill = document.getElementById("nx-pill");
  if (nxPill) {
    nxPill.style.cursor = "pointer";
    nxPill.title = "Clique para adquirir Nexalitas (NX) via Pix";
    nxPill.addEventListener("click", () => window.openMvNexalitasShop());
    if (!nxPill.querySelector(".nx-plus")) {
      const plus = document.createElement("span");
      plus.className = "nx-plus";
      plus.textContent = "+";
      nxPill.appendChild(plus);
    }
  }

  const mHead = document.querySelector(".market-head");
  if (mHead && !document.getElementById("btn-buy-nx-market")) {
    const buyBtn = document.createElement("button");
    buyBtn.type = "button";
    buyBtn.id = "btn-buy-nx-market";
    buyBtn.className = "btn-buy-nx";
    buyBtn.innerHTML = "💎 Comprar Nexalitas (Pix)";
    buyBtn.addEventListener("click", () => window.openMvNexalitasShop());
    mHead.appendChild(buyBtn);
  }

  setTimeout(checkApprovalLink, 500);
})();
