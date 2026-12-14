(async () => {
  const res = await fetch("./data/site.json?v=" + Date.now(), { cache: "no-store" });
  const data = await res.json();

  // Menu mobile + botão topo
  const nav = document.getElementById("nav-links");
  const toggle = document.getElementById("menu-toggle");
  toggle?.addEventListener("click", () => nav.classList.toggle("open"));
  nav?.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("open")));

  const floatTop = document.getElementById("float-top");
  window.addEventListener("scroll", () => {
    floatTop?.classList.toggle("show", window.scrollY > 450);
  });

  // Hero
  document.getElementById("hero-bg").style.backgroundImage = `url("${data.brand.heroImage}")`;
  document.getElementById("hero-title").textContent = data.brand.name;
  document.getElementById("hero-tagline").textContent = data.brand.tagline;
  document.getElementById("cta-discord").href = data.brand.discordUrl;
  document.getElementById("cta-foundry").href = data.brand.foundryUrl;

  // Modal / Lightbox
  const modal = document.getElementById("mv-modal");
  const openModal = ({ img, tag, title, desc }) => {
    document.getElementById("modal-img").src = img;
    document.getElementById("modal-tag").textContent = tag || "";
    document.getElementById("modal-title").textContent = title || "";
    document.getElementById("modal-desc").textContent = desc || "";
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  };
  const closeModal = () => {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  };
  modal.addEventListener("click", (e) => { if (e.target.dataset.close) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  // 1. West Marches
  const wm = data.westMarches;
  document.getElementById("wm-kicker").textContent = wm.kicker;
  document.getElementById("wm-title").textContent = wm.title;
  document.getElementById("wm-intro").textContent = wm.intro;
  document.getElementById("wm-grid").innerHTML = wm.cards.map((c) => `
    <article class="pillar-card">
      <div class="pillar-icon">${c.icon}</div>
      <h3>${c.title}</h3>
      <p>${c.desc}</p>
    </article>
  `).join("");

  // 2. Lore & Camadas
  const lore = data.lore;
  document.getElementById("lore-kicker").textContent = lore.kicker;
  document.getElementById("lore-title").textContent = lore.title;
  document.getElementById("lore-lead").textContent = lore.lead;
  document.getElementById("lore-layers").innerHTML = lore.layers.map((l, i) => `
    <div class="layer-node${l.name === "Dimensão X" ? " is-highlight" : ""}">
      <span class="layer-idx">CAMADA 0${i + 1}</span>
      <h3>${l.name}</h3>
      <p>${l.desc}</p>
    </div>
  `).join("");
  document.getElementById("lore-pillars").innerHTML = lore.pillars.map((p) => `
    <article class="lore-box">
      <h3>${p.title}</h3>
      <p>${p.desc}</p>
    </article>
  `).join("");

  // 3. Experiência Audiovisual (Com Imagens + Lightbox)
  const exp = data.experience;
  document.getElementById("exp-kicker").textContent = exp.kicker;
  document.getElementById("exp-title").textContent = exp.title;
  document.getElementById("exp-intro").textContent = exp.intro;
  const expRoot = document.getElementById("exp-grid");
  exp.cards.forEach((c) => {
    const isChar = /personagem|token/i.test(c.title);
    const el = document.createElement("article");
    el.className = "exp-media-card";
    el.innerHTML = `
      <div class="exp-thumb${isChar ? " is-contain" : ""}">
        <img src="${c.img}" alt="${c.title}" loading="lazy" />
      </div>
      <div class="exp-body">
        <span class="shot-tag">${c.tag}</span>
        <h3>${c.title}</h3>
        <p>${c.desc}</p>
      </div>
    `;
    el.addEventListener("click", () => openModal(c));
    expRoot.appendChild(el);
  });
  const ab = exp.audioBanner;
  document.getElementById("exp-audio-bar").innerHTML = `
    <div class="exp-audio-ico">${ab.icon}</div>
    <div>
      <h3>${ab.title}</h3>
      <p>${ab.desc}</p>
    </div>
  `;

  // 4. Comparador de Temas
  const tc = data.themeCompare;
  let activeTheme = "A";
  const tcRoot = document.getElementById("theme-compare-card");
  tcRoot.innerHTML = `
    <div class="tc-info">
      <span class="kicker">COMPARADOR INTERATIVO</span>
      <h3>${tc.title}</h3>
      <p>${tc.desc}</p>
      <div class="tc-switch">
        <button class="tc-btn active" data-t="A">${tc.themeA.label}</button>
        <button class="tc-btn" data-t="B">${tc.themeB.label}</button>
      </div>
    </div>
    <div class="tc-stage" id="tc-stage">
      <img id="tc-img" src="${tc.themeA.img}" alt="${tc.title}" />
      <span class="tc-badge" id="tc-badge">🔍 Ampliar • ${tc.themeA.label}</span>
    </div>
  `;
  tcRoot.querySelectorAll(".tc-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTheme = btn.dataset.t;
      tcRoot.querySelectorAll(".tc-btn").forEach((b) => b.classList.toggle("active", b === btn));
      const cur = activeTheme === "A" ? tc.themeA : tc.themeB;
      document.getElementById("tc-img").src = cur.img;
      document.getElementById("tc-badge").textContent = `🔍 Ampliar • ${cur.label}`;
    });
  });
  document.getElementById("tc-stage").addEventListener("click", () => {
    const cur = activeTheme === "A" ? tc.themeA : tc.themeB;
    openModal({ img: cur.img, tag: `TEMA GLOBAL • ${cur.label}`, title: tc.title, desc: tc.desc });
  });

  // Vitrine de Prints
  const showRoot = document.getElementById("showcase-grid");
  data.showcase.forEach((item) => {
    const el = document.createElement("article");
    el.className = "shot-card";
    el.innerHTML = `
      <div class="shot-thumb"><img src="${item.img}" alt="${item.title}" loading="lazy" /></div>
      <div class="shot-body">
        <span class="shot-tag">${item.tag}</span>
        <h3>${item.title}</h3>
        <p>${item.desc}</p>
      </div>
    `;
    el.addEventListener("click", () => openModal(item));
    showRoot.appendChild(el);
  });

  // 5. Mundos
  const worldsRoot = document.getElementById("worlds-grid");
  data.worlds.forEach((w) => {
    const el = document.createElement("article");
    el.className = "world-card";
    el.innerHTML = `
      <img src="${w.img}" alt="${w.name}" loading="lazy" />
      <div class="world-info">
        <span class="world-genre">${w.genre}</span>
        <h3>${w.name}</h3>
        <span class="world-more">Clique para abrir o dossiê →</span>
      </div>
    `;
    el.addEventListener("click", () => openModal({ img: w.img, tag: w.genre, title: w.name, desc: w.summary }));
    worldsRoot.appendChild(el);
  });

  // 6. Staff
  const st = data.staff;
  document.getElementById("staff-kicker").textContent = st.kicker;
  document.getElementById("staff-title").textContent = st.title;
  document.getElementById("staff-body").innerHTML = st.paragraphs.map((p) => `<p>${p}</p>`).join("");
  document.getElementById("staff-stats").innerHTML = st.stats.map((s) => `
    <div class="stat-card">
      <div class="stat-val">${s.val}</div>
      <div class="stat-lbl">${s.label}</div>
    </div>
  `).join("");

  // 7. Loja, Passes & Termos
  const store = data.store;
  document.getElementById("store-kicker").textContent = store.kicker;
  document.getElementById("store-title").textContent = store.title;
  document.getElementById("store-lead").textContent = store.lead;
  document.getElementById("store-badge").textContent = store.badge;

  const storeRoot = document.getElementById("store-grid");
  store.cards.forEach((c) => {
    const el = document.createElement("article");
    el.className = "shot-card";
    el.innerHTML = `
      <div class="shot-thumb"><img src="${c.img}" alt="${c.title}" loading="lazy" /></div>
      <div class="shot-body">
        <span class="shot-tag">${c.tag}</span>
        <h3>${c.title}</h3>
        <p>${c.desc}</p>
      </div>
    `;
    el.addEventListener("click", () => openModal(c));
    storeRoot.appendChild(el);
  });

  const terms = data.terms;
  const termsBox = document.getElementById("termos");
  document.getElementById("terms-title").textContent = terms.title;
  document.getElementById("terms-body").innerHTML = terms.paragraphs.map((p) => `<p>${p}</p>`).join("");
  document.getElementById("terms-toggle").addEventListener("click", () => termsBox.classList.toggle("open"));
  document.getElementById("footer-terms-link")?.addEventListener("click", () => termsBox.classList.add("open"));
  if (window.location.hash === "#termos") termsBox.classList.add("open");

  // 8. Passos
  document.getElementById("steps-grid").innerHTML = data.steps.map((s) => `
    <article class="step-card">
      <div class="step-num">${s.num}</div>
      <h3>${s.title}</h3>
      <p>${s.desc}</p>
    </article>
  `).join("");

  // 9. FAQ
  const faqRoot = document.getElementById("faq-list");
  data.faq.forEach((f, idx) => {
    const item = document.createElement("div");
    item.className = `faq-item${idx === 0 ? " open" : ""}`;
    item.innerHTML = `
      <button class="faq-q"><span>${f.q}</span><span class="faq-plus">+</span></button>
      <div class="faq-a">${f.a}</div>
    `;
    item.querySelector(".faq-q").addEventListener("click", () => item.classList.toggle("open"));
    faqRoot.appendChild(item);
  });

  // 1.5 Sistema Wild Talents (ORE)
  if (data.system) {
    const sys = data.system;
    document.getElementById("sys-kicker").textContent = sys.kicker;
    document.getElementById("sys-title").textContent = sys.title;
    document.getElementById("sys-intro").textContent = sys.intro;
    document.getElementById("sys-dice-grid").innerHTML = sys.dice.map((d) => `
      <article class="sys-die-card">
        <span class="sys-die-badge">${d.badge}</span>
        <h3>${d.title}</h3>
        <p>${d.desc}</p>
      </article>
    `).join("");
    document.getElementById("sys-sets-note").textContent = sys.setsNote;
    const cb = sys.combat;
    document.getElementById("sys-combat-box").innerHTML = `
      <div class="sys-combat-head">
        <span class="kicker">${cb.kicker}</span>
        <h3>${cb.title}</h3>
        <p>${cb.desc}</p>
      </div>
      <div class="sys-phases">
        ${cb.phases.map((p) => `
          <div class="sys-phase">
            <span class="sys-phase-num">${p.num}</span>
            <h4>${p.title}</h4>
            <p>${p.desc}</p>
          </div>
        `).join("")}
      </div>
      <div class="sys-example">
        <strong>⚡ ${cb.exampleTitle}</strong>
        ${cb.exampleText}
      </div>
    `;
  }

  window.initMvOstPlayer?.(data.experience?.audioBanner?.tracks);
})();
