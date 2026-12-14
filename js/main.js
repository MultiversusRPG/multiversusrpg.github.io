(async () => {
  const res = await fetch("./data/site.json");
  const data = await res.json();

  // Hero
  document.getElementById("hero-bg").style.backgroundImage = `url("${data.brand.heroImage}")`;
  document.getElementById("hero-title").textContent = data.brand.name;
  document.getElementById("hero-tagline").textContent = data.brand.tagline;
  document.getElementById("cta-discord").href = data.brand.discordUrl;
  document.getElementById("cta-foundry").href = data.brand.foundryUrl;

  // Modal helper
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
  modal.addEventListener("click", (e) => {
    if (e.target.dataset.close) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  // Pilares
  document.getElementById("pillars-grid").innerHTML = data.pillars.map((p) => `
    <article class="pillar-card">
      <div class="pillar-icon">${p.icon}</div>
      <h3>${p.title}</h3>
      <p>${p.desc}</p>
    </article>
  `).join("");

  // Comparador de Temas
  const tc = data.themeCompare;
  let activeTheme = "A";
  const tcRoot = document.getElementById("theme-compare-card");
  tcRoot.innerHTML = `
    <div class="tc-top">
      <div>
        <span class="kicker">COMPARADOR INTERATIVO</span>
        <h3>${tc.title}</h3>
        <p>${tc.desc}</p>
      </div>
      <div class="tc-switch">
        <button class="tc-btn active" data-t="A">${tc.themeA.label}</button>
        <button class="tc-btn" data-t="B">${tc.themeB.label}</button>
      </div>
    </div>
    <div class="tc-stage" id="tc-stage">
      <img id="tc-img" src="${tc.themeA.img}" alt="${tc.title}" />
      <span class="tc-badge" id="tc-badge">🔍 Clique para ampliar • ${tc.themeA.label}</span>
    </div>
  `;
  tcRoot.querySelectorAll(".tc-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTheme = btn.dataset.t;
      tcRoot.querySelectorAll(".tc-btn").forEach((b) => b.classList.toggle("active", b === btn));
      const cur = activeTheme === "A" ? tc.themeA : tc.themeB;
      document.getElementById("tc-img").src = cur.img;
      document.getElementById("tc-badge").textContent = `🔍 Clique para ampliar • ${cur.label}`;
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

  // Mundos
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

  // Passos
  document.getElementById("steps-grid").innerHTML = data.steps.map((s) => `
    <article class="step-card">
      <div class="step-num">${s.num}</div>
      <h3>${s.title}</h3>
      <p>${s.desc}</p>
    </article>
  `).join("");

  // FAQ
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
})();
