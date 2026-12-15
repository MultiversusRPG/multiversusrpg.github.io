window.MVSpotify = (() => {
  const REPO_API = "https://api.github.com/repos/hicarositi-pixel/Musicas-MV/contents/OSTS";
  const LS_CACHE = "mv_spotify_tracks_cache_v1";
  const LS_FAVS = "mv_spotify_favs_v1";
  const LS_PLS = "mv_spotify_playlists_v1";
  const AUDIO_EXT = /\.(mp3|ogg|wav|m4a|flac)$/i;

  const audio = new Audio();
  audio.preload = "metadata";

  let tracks = [];
  let favs = [];
  let playlists = [];
  let activeFilter = "all"; // "all" | "favs" | "pl:<id>"
  let searchQuery = "";
  let currentIdx = -1;
  let shuffle = false;
  let repeatOne = false;
  let mountedContainers = [];

  const loadJSON = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? fb; } catch { return fb; } };
  const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

  favs = loadJSON(LS_FAVS, []);
  playlists = loadJSON(LS_PLS, []);

  function cleanTitle(filename) {
    return decodeURIComponent(filename).replace(AUDIO_EXT, "").replace(/[_-]+/g, " ").trim();
  }

  async function fetchFolderRecursive(apiUrl, folderLabel = "OSTS") {
    const res = await fetch(apiUrl);
    if (!res.ok) throw new Error("GitHub API " + res.status);
    const items = await res.json();
    let out = [];
    for (const it of items) {
      if (it.type === "file" && AUDIO_EXT.test(it.name)) {
        out.push({
          id: it.sha || it.path,
          title: cleanTitle(it.name),
          fileName: it.name,
          album: folderLabel,
          url: it.download_url
        });
      } else if (it.type === "dir") {
        const sub = await fetchFolderRecursive(it.url, it.name);
        out = out.concat(sub);
      }
    }
    return out;
  }

  async function loadTracks(forceRefresh = false) {
    const cached = loadJSON(LS_CACHE, null);
    if (!forceRefresh && cached && Array.isArray(cached.tracks) && cached.tracks.length && (Date.now() - cached.ts < 6 * 3600 * 1000)) {
      tracks = cached.tracks;
      renderAll();
      return tracks;
    }
    try {
      tracks = await fetchFolderRecursive(REPO_API, "OSTS");
      saveJSON(LS_CACHE, { ts: Date.now(), tracks });
    } catch (err) {
      if (cached?.tracks?.length) tracks = cached.tracks;
      console.warn("MVSpotify fallback:", err.message);
    }
    renderAll();
    return tracks;
  }

  function getFilteredTracks() {
    let list = tracks.slice();
    if (activeFilter === "favs") {
      list = list.filter((t) => favs.includes(t.id));
    } else if (activeFilter.startsWith("pl:")) {
      const plId = activeFilter.slice(3);
      const pl = playlists.find((p) => p.id === plId);
      list = pl ? list.filter((t) => pl.trackIds.includes(t.id)) : [];
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q) || t.album.toLowerCase().includes(q));
    }
    return list;
  }

  function updateMediaSession(tr) {
    if (!("mediaSession" in navigator) || !tr) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: tr.title,
        artist: "Multiversus RPG • Trilha Autoral",
        album: tr.album || "OSTS",
        artwork: [
          { src: "https://placehold.co/512x512/060d1e/e8b95a.png?text=MV+OST", sizes: "512x512", type: "image/png" }
        ]
      });
      navigator.mediaSession.setActionHandler("play", () => { audio.play(); renderAll(); });
      navigator.mediaSession.setActionHandler("pause", () => { audio.pause(); renderAll(); });
      navigator.mediaSession.setActionHandler("previoustrack", () => prevTrack());
      navigator.mediaSession.setActionHandler("nexttrack", () => nextTrack());
      navigator.mediaSession.setActionHandler("seekto", (d) => { if (d.seekTime != null) audio.currentTime = d.seekTime; });
    } catch (_) {}
  }

  function playTrackById(id) {
    const idx = tracks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    currentIdx = idx;
    const tr = tracks[currentIdx];
    audio.src = tr.url;
    audio.play().catch(() => {});
    updateMediaSession(tr);
    renderAll();
  }

  function togglePlay() {
    if (currentIdx === -1) {
      const list = getFilteredTracks();
      if (list.length) playTrackById(list[0].id);
      return;
    }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    renderAll();
  }

  function nextTrack() {
    const list = getFilteredTracks();
    const pool = list.length ? list : tracks;
    if (!pool.length) return;
    if (shuffle) {
      playTrackById(pool[Math.floor(Math.random() * pool.length)].id);
      return;
    }
    const curId = tracks[currentIdx]?.id;
    const pos = pool.findIndex((t) => t.id === curId);
    const next = pool[(pos + 1) % pool.length];
    playTrackById(next.id);
  }

  function prevTrack() {
    const list = getFilteredTracks();
    const pool = list.length ? list : tracks;
    if (!pool.length) return;
    const curId = tracks[currentIdx]?.id;
    const pos = pool.findIndex((t) => t.id === curId);
    const prev = pool[(pos - 1 + pool.length) % pool.length];
    playTrackById(prev.id);
  }

  function toggleFav(id) {
    if (favs.includes(id)) favs = favs.filter((x) => x !== id);
    else favs.push(id);
    saveJSON(LS_FAVS, favs);
    renderAll();
  }

  function createPlaylist() {
    const name = prompt("Nome da nova Playlist:");
    if (!name || !name.trim()) return;
    playlists.push({ id: "p_" + Date.now(), name: name.trim(), trackIds: [] });
    saveJSON(LS_PLS, playlists);
    renderAll();
  }

  function addTrackToPlaylist(trackId) {
    if (!playlists.length) {
      const name = prompt("Você ainda não tem playlists. Digite um nome para criar a primeira:");
      if (!name || !name.trim()) return;
      playlists.push({ id: "p_" + Date.now(), name: name.trim(), trackIds: [trackId] });
      saveJSON(LS_PLS, playlists);
      renderAll();
      return;
    }
    const names = playlists.map((p, i) => `${i + 1}. ${p.name}`).join("\n");
    const pick = prompt("Escolha o número da playlist:\n" + names);
    const idx = Number(pick) - 1;
    if (idx >= 0 && playlists[idx]) {
      if (!playlists[idx].trackIds.includes(trackId)) playlists[idx].trackIds.push(trackId);
      saveJSON(LS_PLS, playlists);
      renderAll();
    }
  }

  audio.addEventListener("ended", () => {
    if (repeatOne) { audio.currentTime = 0; audio.play(); }
    else nextTrack();
  });
  audio.addEventListener("timeupdate", () => {
    const pct = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
    document.querySelectorAll(".mvs-seek").forEach((el) => { el.value = pct; });
  });

  function buildFullPlayerHtml() {
    const list = getFilteredTracks();
    const cur = tracks[currentIdx] || null;
    const plButtons = playlists.map((p) =>
      `<button type="button" class="mvs-pl-btn ${activeFilter === "pl:" + p.id ? "active" : ""}" data-mvs-filter="pl:${p.id}"><span>📀 ${p.name}</span><small>${p.trackIds.length}</small></button>`
    ).join("");

    const rows = list.length ? list.map((t) => {
      const isFav = favs.includes(t.id);
      const isCur = cur && cur.id === t.id;
      return `<div class="mvs-track ${isCur ? "playing" : ""}">
        <div class="mvs-track-main" data-mvs-play="${t.id}">
          <span>${isCur && !audio.paused ? "🔊" : "▶"}</span>
          <div style="min-width:0;">
            <div class="mvs-track-title">${t.title}</div>
            <div class="mvs-track-sub">${t.album}</div>
          </div>
        </div>
        <div class="mvs-track-acts">
          <button type="button" class="mvs-ic ${isFav ? "fav" : ""}" data-mvs-fav="${t.id}" title="Favoritar">${isFav ? "❤️" : "🤍"}</button>
          <button type="button" class="mvs-ic" data-mvs-addpl="${t.id}" title="Adicionar à Playlist">➕</button>
          <a class="mvs-ic" href="${t.url}" download="${t.fileName}" target="_blank" rel="noopener" title="Baixar música">⬇</a>
        </div>
      </div>`;
    }).join("") : `<p style="color:#94a3b8;font-size:13px;padding:12px;">${tracks.length ? "Nenhuma faixa neste filtro." : "Carregando trilha sonora do GitHub..."}</p>`;

    return `
      <div class="mvs-head">
        <div>
          <h2>🎵 SPOTIFY MULTIVERSAL — TRILHA AUTORAL</h2>
          <small>${tracks.length} faixas importadas de hicarositi-pixel/Musicas-MV (OSTS) • Suporte a tela de bloqueio no celular</small>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="mvs-btn" data-mvs-refresh="1">🔄 Atualizar GitHub</button>
          <button type="button" class="mvs-btn gold" data-mvs-newpl="1">➕ Nova Playlist</button>
        </div>
      </div>
      <div class="mvs-grid">
        <div class="mvs-side">
          <button type="button" class="mvs-pl-btn ${activeFilter === "all" ? "active" : ""}" data-mvs-filter="all"><span>🎼 Todas as OSTs</span><small>${tracks.length}</small></button>
          <button type="button" class="mvs-pl-btn ${activeFilter === "favs" ? "active" : ""}" data-mvs-filter="favs"><span>❤️ Favoritas</span><small>${favs.length}</small></button>
          ${plButtons}
        </div>
        <div>
          <div class="mvs-toolbar">
            <input type="text" class="mvs-input" data-mvs-search="1" value="${searchQuery.replace(/"/g, "&quot;")}" placeholder="Buscar música ou pasta..." />
            <button type="button" class="mvs-btn ${shuffle ? "gold" : ""}" data-mvs-shuffle="1">🔀 Aleatório</button>
            <button type="button" class="mvs-btn ${repeatOne ? "gold" : ""}" data-mvs-repeat="1">🔂 Repetir</button>
          </div>
          <div class="mvs-track-list">${rows}</div>
          <div class="mvs-nowbar">
            <div class="mvs-now-top">
              <div><strong style="color:#fef3c7;font-size:13.5px;">${cur ? cur.title : "Selecione uma faixa"}</strong><br/><small style="color:#94a3b8;">${cur ? cur.album : "Pronto para tocar"}</small></div>
              <div style="display:flex;gap:6px;align-items:center;">
                <button type="button" class="mvs-btn" data-mvs-prev="1">⏮</button>
                <button type="button" class="mvs-btn gold" data-mvs-toggle="1">${audio.paused ? "▶ Tocar" : "⏸ Pausar"}</button>
                <button type="button" class="mvs-btn" data-mvs-next="1">⏭</button>
              </div>
            </div>
            <input type="range" class="mvs-seek" min="0" max="100" value="${audio.duration ? (audio.currentTime / audio.duration) * 100 : 0}" />
          </div>
        </div>
      </div>`;
  }

  function renderMiniTracker() {
    const mini = document.getElementById("mvs-mini-tracker");
    if (!mini) return;
    const cur = tracks[currentIdx] || null;
    const plOpts = [
      `<option value="all" ${activeFilter === "all" ? "selected" : ""}>Todas (${tracks.length})</option>`,
      `<option value="favs" ${activeFilter === "favs" ? "selected" : ""}>❤️ Favoritas (${favs.length})</option>`,
      ...playlists.map((p) => `<option value="pl:${p.id}" ${activeFilter === "pl:" + p.id ? "selected" : ""}>📀 ${p.name}</option>`)
    ].join("");
    mini.innerHTML = `
      <span class="mvs-mini-title" title="${cur ? cur.title : "Spotify Multiversal"}">🎵 ${cur ? cur.title : "Trilha Multiversal"}</span>
      <div style="display:flex;align-items:center;gap:4px;">
        <button type="button" class="mvs-ic" data-mvs-prev="1" title="Anterior">⏮</button>
        <button type="button" class="mvs-ic" data-mvs-toggle="1" title="Play/Pause">${audio.paused ? "▶" : "⏸"}</button>
        <button type="button" class="mvs-ic" data-mvs-next="1" title="Próxima">⏭</button>
        <select data-mvs-plsel="1" title="Escolher Playlist">${plOpts}</select>
        <button type="button" class="mvs-ic" data-mvs-openmodal="1" title="Abrir lista completa">☰</button>
      </div>`;
  }

  function renderAll() {
    mountedContainers.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = buildFullPlayerHtml();
    });
    const modalBody = document.getElementById("mvs-modal-body");
    if (modalBody && !document.getElementById("mvs-modal-bg")?.classList.contains("hidden")) {
      modalBody.innerHTML = buildFullPlayerHtml();
    }
    renderMiniTracker();
  }

  function bindGlobalEvents() {
    if (window._mvsBound) return;
    window._mvsBound = true;
    document.addEventListener("click", (e) => {
      const playEl = e.target.closest("[data-mvs-play]");
      if (playEl) { playTrackById(playEl.dataset.mvsPlay); return; }
      const favEl = e.target.closest("[data-mvs-fav]");
      if (favEl) { toggleFav(favEl.dataset.mvsFav); return; }
      const addPl = e.target.closest("[data-mvs-addpl]");
      if (addPl) { addTrackToPlaylist(addPl.dataset.mvsAddpl); return; }
      const flt = e.target.closest("[data-mvs-filter]");
      if (flt) { activeFilter = flt.dataset.mvsFilter; renderAll(); return; }
      if (e.target.closest("[data-mvs-toggle]")) { togglePlay(); return; }
      if (e.target.closest("[data-mvs-next]")) { nextTrack(); return; }
      if (e.target.closest("[data-mvs-prev]")) { prevTrack(); return; }
      if (e.target.closest("[data-mvs-shuffle]")) { shuffle = !shuffle; renderAll(); return; }
      if (e.target.closest("[data-mvs-repeat]")) { repeatOne = !repeatOne; renderAll(); return; }
      if (e.target.closest("[data-mvs-newpl]")) { createPlaylist(); return; }
      if (e.target.closest("[data-mvs-refresh]")) { loadTracks(true); return; }
      if (e.target.closest("[data-mvs-openmodal]")) {
        const bg = document.getElementById("mvs-modal-bg");
        if (bg) { bg.classList.remove("hidden"); renderAll(); }
        return;
      }
      if (e.target.closest("[data-mvs-closemodal]")) {
        document.getElementById("mvs-modal-bg")?.classList.add("hidden");
        return;
      }
    });
    document.addEventListener("input", (e) => {
      if (e.target.matches("[data-mvs-search]")) { searchQuery = e.target.value; renderAll(); }
      if (e.target.matches(".mvs-seek") && audio.duration) {
        audio.currentTime = (Number(e.target.value) / 100) * audio.duration;
      }
    });
    document.addEventListener("change", (e) => {
      if (e.target.matches("[data-mvs-plsel]")) { activeFilter = e.target.value; renderAll(); }
    });
  }

  function mountFull(containerId) {
    bindGlobalEvents();
    if (!mountedContainers.includes(containerId)) mountedContainers.push(containerId);
    loadTracks(false);
  }

  function mountMiniTracker() {
    bindGlobalEvents();
    document.body.classList.add("has-mvs-mini");
    if (!document.getElementById("mvs-mini-tracker")) {
      const d = document.createElement("div");
      d.id = "mvs-mini-tracker";
      d.className = "mvs-mini";
      document.body.appendChild(d);
    }
    if (!document.getElementById("mvs-modal-bg")) {
      const m = document.createElement("div");
      m.id = "mvs-modal-bg";
      m.className = "mvs-modal-bg hidden";
      m.innerHTML = `<div class="mvs-modal-box">
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:8px;">
          <button type="button" class="mvs-btn" data-mvs-closemodal="1">Minimizar / Fechar ✕</button>
        </div>
        <div id="mvs-modal-body"></div>
      </div>`;
      document.body.appendChild(m);
    }
    loadTracks(false);
  }

  return { mountFull, mountMiniTracker, loadTracks };
})();
