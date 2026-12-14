(async () => {
  const SUPABASE_URL = "https://tstoocikjggnkutjghex.supabase.co";
  const SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRzdG9vY2lramdnbmt1dGpnaGV4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMTc0NTAsImV4cCI6MjExMjc5MzQ1MH0.JtruRfnOISDsFq_nHxAM60dCmYR0EqSDWJGAVEi7oLE";

  if (!window.supabase?.createClient) return;
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);
  window.mvSupabase = sb;

  const esc = (s = "") => String(s).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));

  const accModal = document.getElementById("acc-modal");
  const accCard = accModal?.querySelector(".acc-card");
  const linkBtn = document.getElementById("open-link-btn");

  // Controle próprio do modal (não depende de central.js)
  linkBtn?.addEventListener("click", () => {
    renderAuthModal();
    accModal?.classList.add("open");
  });
  accModal?.addEventListener("click", (e) => {
    if (e.target.dataset.closeAcc) accModal.classList.remove("open");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") accModal?.classList.remove("open");
  });

  let currentUser = null;
  let currentProfile = null;
  let lastRequest = null;

  async function loadUserState() {
    const { data: { session } } = await sb.auth.getSession();
    currentUser = session?.user || null;
    currentProfile = null;
    lastRequest = null;

    if (currentUser) {
      const { data: prof } = await sb.from("profiles").select("*").eq("id", currentUser.id).maybeSingle();
      currentProfile = prof || null;

      const { data: reqs } = await sb
        .from("foundry_requests")
        .select("id, request_type, desired_username, status, notes, created_at")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false })
        .limit(1);
      lastRequest = reqs?.[0] || null;

      window.mvApplyLinkedUsername?.(currentProfile?.foundry_username || "");
      await refreshLiveWallet();
    } else {
      window.mvApplyLinkedUsername?.("");
    }

    updateTopButton();
    renderAuthModal();

    // Se veio da página principal com ?login=1 e ainda não está logado, abre o modal automaticamente
    const q = new URLSearchParams(window.location.search);
    if (q.has("login") && !currentUser) {
      accModal?.classList.add("open");
    }
  }

  function updateTopButton() {
    if (!linkBtn) return;
    if (!currentUser) {
      linkBtn.innerHTML = `💬 Entrar com Discord`;
      return;
    }
    const name = currentProfile?.foundry_username || currentProfile?.discord_username || "Conta Discord";
    const badge = currentProfile?.foundry_username ? "✔" : "⏳";
    linkBtn.innerHTML = `${badge} ${esc(name)}`;
  }

  function renderAuthModal() {
    if (!accCard) return;

    if (!currentUser) {
      accCard.innerHTML = `
        <button type="button" class="c-modal-close" data-close-acc="1">✕</button>
        <span class="kicker">AUTENTICAÇÃO REAL • MULTIVERSUS RPG</span>
        <h3>Entrar com Discord</h3>
        <p>Faça login com sua conta do Discord para criar sua conta no Foundry, vincular seu saldo em <strong>NX</strong>, ver sua <strong>Loja Exclusiva</strong> e acompanhar seu <strong>Passe de Batalha</strong>.</p>
        <button type="button" id="btn-discord-oauth" class="btn-discord-full">💬 Continuar com Discord</button>
      `;
      accCard.querySelector("#btn-discord-oauth").addEventListener("click", async () => {
        await sb.auth.signInWithOAuth({
          provider: "discord",
          options: { redirectTo: "https://multiversusrpg.github.io/central/" }
        });
      });
      return;
    }

    const dName = currentProfile?.discord_username || currentUser.user_metadata?.full_name || "Jogador";
    const dAvatar = currentProfile?.discord_avatar || currentUser.user_metadata?.avatar_url || "";
    const linked = currentProfile?.foundry_username || "";

    let statusHtml = "";
    if (linked) {
      statusHtml = `
        <div class="auth-status ok">
          <strong>✔ Conta Foundry vinculada:</strong> ${esc(linked)}<br/>
          <small>Seu saldo em NX, Loja Exclusiva, Local Storage e Passe já estão ativos.</small>
        </div>
      `;
    } else if (lastRequest?.status === "pending") {
      statusHtml = `
        <div class="auth-status warn">
          <strong>⏳ Pedido em fila (${lastRequest.request_type === "create" ? "Criar Conta" : "Vincular Conta"}):</strong> ${esc(lastRequest.desired_username)}<br/>
          <small>Assim que a Staff estiver com o Foundry online, sua conta será ativada automaticamente.</small>
        </div>
      `;
    } else if (lastRequest?.status === "rejected") {
      statusHtml = `
        <div class="auth-status err">
          <strong>✕ Último pedido recusado:</strong> ${esc(lastRequest.notes || "Verifique o nome de usuário e tente novamente.")}
        </div>
      `;
    }

    accCard.innerHTML = `
      <button type="button" class="c-modal-close" data-close-acc="1">✕</button>
      <div class="auth-user-row">
        ${dAvatar ? `<img src="${esc(dAvatar)}" class="auth-avatar" />` : ""}
        <div>
          <span class="kicker">LOGADO VIA DISCORD</span>
          <h3 style="margin:0;">${esc(dName)}</h3>
        </div>
        <button type="button" id="btn-logout-sb" class="btn-dark" style="margin-left:auto;">Sair</button>
      </div>
      ${statusHtml}
      ${!linked ? `
        <div class="auth-mode-tabs">
          <button type="button" class="am-tab active" data-am="create">🆕 Criar Conta no Foundry</button>
          <button type="button" class="am-tab" data-am="link">🔗 Já Tenho Conta</button>
        </div>
        <form id="req-form-create" class="acc-form">
          <p style="margin:0;font-size:12.5px;color:#94a3b8;">Para novos jogadores: escolha seu nome de usuário e senha para jogar no Foundry.</p>
          <input type="text" id="req-c-user" class="search-input" placeholder="Usuário desejado no Foundry (ex: Hicaro)" minlength="3" maxlength="28" required />
          <input type="password" id="req-c-pass" class="search-input" placeholder="Senha para o Foundry (mín. 4 caracteres)" minlength="4" maxlength="40" required />
          <button type="submit" class="btn-cyan">Enviar Cadastro para o Foundry</button>
        </form>
        <form id="req-form-link" class="acc-form" style="display:none;">
          <p style="margin:0;font-size:12.5px;color:#94a3b8;">Para veteranos que já jogam ou compraram NX/Passe: digite seu usuário exato do Foundry para a Staff aprovar o vínculo com segurança.</p>
          <input type="text" id="req-l-user" class="search-input" placeholder="Seu usuário exato no Foundry" list="players-datalist" required />
          <button type="submit" class="btn-cyan">Solicitar Vínculo de Conta</button>
        </form>
        <p id="req-feedback" class="acc-msg"></p>
      ` : ""}
    `;

    accCard.querySelector("#btn-logout-sb").addEventListener("click", async () => {
      await sb.auth.signOut();
      localStorage.removeItem("mv_linked_foundry_user");
      await loadUserState();
    });

    if (!linked) {
      const fCreate = accCard.querySelector("#req-form-create");
      const fLink = accCard.querySelector("#req-form-link");
      const fb = accCard.querySelector("#req-feedback");

      accCard.querySelectorAll(".am-tab").forEach((t) => {
        t.addEventListener("click", () => {
          accCard.querySelectorAll(".am-tab").forEach((x) => x.classList.toggle("active", x === t));
          fCreate.style.display = t.dataset.am === "create" ? "flex" : "none";
          fLink.style.display = t.dataset.am === "link" ? "flex" : "none";
          fb.textContent = "";
        });
      });

      const submitReq = async (type, desired_username, desired_password = null) => {
        fb.style.color = "#38bdf8";
        fb.textContent = "Enviando solicitação...";
        const { error } = await sb.from("foundry_requests").insert({
          user_id: currentUser.id,
          discord_username: dName,
          request_type: type,
          desired_username: desired_username.trim(),
          desired_password: desired_password ? desired_password.trim() : null
        });
        if (error) {
          fb.style.color = "#f43f5e";
          fb.textContent = "Erro ao enviar: " + error.message;
          return;
        }
        window.mvSendDiscordWebhook?.({
          username: "Central Multiversus // Contas",
          content: `<@252832834593488896> ${type === "create" ? "🆕 Pedido de NOVA CONTA" : "🔗 Pedido de VÍNCULO"}!`,
          embeds: [{
            title: type === "create" ? "🆕 Solicitação de Criação de Conta" : "🔗 Solicitação de Vínculo de Conta",
            description: `**Discord:** ${dName}\n**Usuário Foundry:** \`${desired_username.trim()}\`\n${type === "create" ? "*Será criada automaticamente assim que o Foundry estiver aberto.*" : "*Abra a macro Ponte Supabase no Foundry para aprovar o vínculo.*"}`,
            color: type === "create" ? 0x22c55e : 0xf59e0b,
            timestamp: new Date().toISOString()
          }]
        }).catch(() => {});
        fb.style.color = "#22c55e";
        fb.textContent = "✔ Solicitação enviada! Assim que o Foundry processar, sua conta será vinculada.";
        await loadUserState();
      };

      fCreate.addEventListener("submit", (e) => {
        e.preventDefault();
        submitReq("create", accCard.querySelector("#req-c-user").value, accCard.querySelector("#req-c-pass").value);
      });
      fLink.addEventListener("submit", (e) => {
        e.preventDefault();
        submitReq("link", accCard.querySelector("#req-l-user").value, null);
      });
    }
  }


  async function refreshLiveWallet() {
    if (!currentUser) { window.mvApplyLiveWallet?.(null); return; }
    try {
      const [{ data: prof }, { data: pend }] = await Promise.all([
        sb.from("profiles").select("coins, storage_items").eq("id", currentUser.id).maybeSingle(),
        sb.from("web_transactions").select("id, item_id, item_name, item_img, item_tag, item_rarity, nx_amount").eq("user_id", currentUser.id).eq("tx_type", "item_buy")
      ]);
      window.mvApplyLiveWallet?.({
        coins: prof?.coins ?? null,
        storageItems: Array.isArray(prof?.storage_items) ? prof.storage_items : null,
        pendingBuys: Array.isArray(pend) ? pend : []
      });
    } catch (_) {}
  }
  window.mvRefreshLiveWallet = refreshLiveWallet;
  setInterval(() => { if (!document.hidden && currentUser) refreshLiveWallet(); }, 10000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && currentUser) refreshLiveWallet(); });

  sb.auth.onAuthStateChange(() => { loadUserState(); });
  setTimeout(loadUserState, 180);
})();
