window.initMvOstPlayer = function (tracks) {
  if (!Array.isArray(tracks) || !tracks.length) return;
  const bar = document.getElementById("exp-audio-bar");
  if (!bar || bar.dataset.ostReady) return;
  bar.dataset.ostReady = "1";
  bar.classList.add("has-ost");

  // Agrupa o cabeçalho atual (ícone + texto) em uma linha limpa
  const head = document.createElement("div");
  head.className = "exp-audio-head";
  while (bar.firstChild) head.appendChild(bar.firstChild);
  bar.appendChild(head);

  // Botões das 3 faixas
  const btnWrap = document.createElement("div");
  btnWrap.className = "ost-buttons";
  tracks.forEach((t, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ost-btn";
    btn.style.setProperty("--tc", t.color || "#00d4ff");
    btn.dataset.idx = idx;
    btn.innerHTML = `<span class="ost-btn-play">▶</span><span><strong>${t.title}</strong><small>${t.sub}</small></span>`;
    btnWrap.appendChild(btn);
  });
  bar.appendChild(btnWrap);

  // Player expansível com visualizador de onda sonora
  const player = document.createElement("div");
  player.className = "ost-player";
  player.innerHTML = `
    <div class="ost-player-top">
      <div>
        <span class="ost-now-tag">TRILHA ORIGINAL • TOCANDO AGORA</span>
        <div class="ost-now-title" id="ost-now-title">—</div>
      </div>
      <button type="button" class="ost-close" id="ost-close" title="Fechar player">✕</button>
    </div>
    <canvas class="ost-canvas" id="ost-canvas" width="720" height="86"></canvas>
    <div class="ost-controls">
      <button type="button" class="ost-ctrl-play" id="ost-ctrl-play" aria-label="Tocar/Pausar">▶</button>
      <span class="ost-time" id="ost-cur">0:00</span>
      <input type="range" class="ost-seek" id="ost-seek" min="0" max="100" value="0" step="0.1" />
      <span class="ost-time" id="ost-dur">0:00</span>
      <div class="ost-vol-wrap">
        <span>🔊</span>
        <input type="range" class="ost-vol" id="ost-vol" min="0" max="1" value="0.7" step="0.02" />
      </div>
    </div>
  `;
  bar.appendChild(player);

  const audio = new Audio();
  audio.crossOrigin = "anonymous";
  audio.preload = "metadata";
  audio.volume = 0.7;

  const canvas = player.querySelector("#ost-canvas");
  const ctx = canvas.getContext("2d");
  const titleEl = player.querySelector("#ost-now-title");
  const playBtn = player.querySelector("#ost-ctrl-play");
  const seekEl = player.querySelector("#ost-seek");
  const curEl = player.querySelector("#ost-cur");
  const durEl = player.querySelector("#ost-dur");
  const volEl = player.querySelector("#ost-vol");
  const closeBtn = player.querySelector("#ost-close");

  let activeIdx = -1;
  let audioCtx = null;
  let analyser = null;
  let freqData = null;
  let rafId = null;
  let activeColor = "#00d4ff";

  const fmtTime = (s) => {
    if (!Number.isFinite(s)) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec < 10 ? "0" : ""}${sec}`;
  };

  function setupAnalyser() {
    if (audioCtx) {
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      const src = audioCtx.createMediaElementSource(audio);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    } catch (_) {
      analyser = null;
    }
  }

  function drawWave() {
    rafId = requestAnimationFrame(drawWave);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bars = 48;
    const gap = 4;
    const barW = (w - gap * (bars - 1)) / bars;
    let hasSignal = false;

    if (analyser && freqData && !audio.paused) {
      analyser.getByteFrequencyData(freqData);
      for (let i = 0; i < freqData.length; i++) {
        if (freqData[i] > 2) { hasSignal = true; break; }
      }
    }

    const t = performance.now() * 0.004;
    ctx.fillStyle = activeColor;
    ctx.shadowColor = activeColor;
    ctx.shadowBlur = audio.paused ? 0 : 10;

    for (let i = 0; i < bars; i++) {
      let amp = 0.08;
      if (!audio.paused) {
        if (hasSignal) {
          const bin = Math.floor((i / bars) * (freqData.length * 0.78));
          amp = Math.max(0.08, freqData[bin] / 255);
        } else {
          // Fallback suave caso o navegador bloqueie CORS do analisador
          amp = 0.18 + Math.abs(Math.sin(t + i * 0.35) * Math.cos(t * 0.7 - i * 0.18)) * 0.62;
        }
      }
      const bh = Math.max(4, amp * (h - 14));
      const x = i * (barW + gap);
      const y = (h - bh) / 2;
      ctx.globalAlpha = audio.paused ? 0.3 : 0.92;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, barW, bh, 3) : ctx.rect(x, y, barW, bh);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function syncUI() {
    playBtn.textContent = audio.paused ? "▶" : "⏸";
    btnWrap.querySelectorAll(".ost-btn").forEach((b, i) => {
      const isCur = i === activeIdx;
      b.classList.toggle("active", isCur);
      b.querySelector(".ost-btn-play").textContent = isCur && !audio.paused ? "⏸" : "▶";
    });
  }

  function loadAndPlay(idx) {
    const track = tracks[idx];
    if (!track) return;

    if (activeIdx === idx && player.classList.contains("open")) {
      if (audio.paused) {
        setupAnalyser();
        audio.play().catch(() => {});
      } else {
        audio.pause();
      }
      syncUI();
      return;
    }

    activeIdx = idx;
    activeColor = track.color || "#00d4ff";
    player.style.setProperty("--tc", activeColor);
    player.classList.add("open");
    titleEl.textContent = `${track.title} — ${track.sub}`;
    seekEl.value = 0;
    curEl.textContent = "0:00";
    durEl.textContent = "0:00";

    audio.src = track.url;
    setupAnalyser();
    audio.play().catch(() => {});
    if (!rafId) drawWave();
    syncUI();
  }

  btnWrap.querySelectorAll(".ost-btn").forEach((btn) => {
    btn.addEventListener("click", () => loadAndPlay(Number(btn.dataset.idx)));
  });

  playBtn.addEventListener("click", () => {
    if (activeIdx < 0) return;
    if (audio.paused) { setupAnalyser(); audio.play().catch(() => {}); }
    else audio.pause();
    syncUI();
  });

  closeBtn.addEventListener("click", () => {
    audio.pause();
    player.classList.remove("open");
    syncUI();
  });

  volEl.addEventListener("input", () => { audio.volume = Number(volEl.value); });

  audio.addEventListener("loadedmetadata", () => {
    durEl.textContent = fmtTime(audio.duration);
  });
  audio.addEventListener("timeupdate", () => {
    curEl.textContent = fmtTime(audio.currentTime);
    if (audio.duration) seekEl.value = (audio.currentTime / audio.duration) * 100;
  });
  audio.addEventListener("ended", () => syncUI());
  audio.addEventListener("play", () => syncUI());
  audio.addEventListener("pause", () => syncUI());

  seekEl.addEventListener("input", () => {
    if (audio.duration) audio.currentTime = (Number(seekEl.value) / 100) * audio.duration;
  });
};
