window.MVLife = window.MVLife || {};

window.MVLife.Backdrop = (() => {
  let rafId = null;
  let canvas = null;
  let ctx = null;
  let stars = [];
  let meteors = [];
  let buildings = [];

  function initBuildings(w, h) {
    buildings = [];
    let x = 0;
    while (x < w + 40) {
      const bw = 18 + Math.random() * 44;
      const bh = 38 + Math.random() * (h * 0.24);
      const windows = [];
      for (let wy = 10; wy < bh - 12; wy += 12) {
        for (let wx = 5; wx < bw - 6; wx += 9) {
          if (Math.random() < 0.42) {
            windows.push({
              x: wx, y: wy,
              color: Math.random() < 0.72 ? "rgba(56,189,248," : "rgba(245,185,66,",
              phase: Math.random() * Math.PI * 2,
              speed: 0.4 + Math.random() * 1.4
            });
          }
        }
      }
      buildings.push({ x, w: bw, h: bh, windows, spire: Math.random() < 0.25 });
      x += bw - 2;
    }
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10) return;
    canvas.width = Math.floor(rect.width);
    canvas.height = Math.floor(rect.height);

    stars = Array.from({ length: 130 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height * 0.72,
      r: 0.5 + Math.random() * 1.6,
      a: 0.2 + Math.random() * 0.75,
      tw: 0.5 + Math.random() * 2
    }));

    meteors = Array.from({ length: 4 }, () => spawnMeteor(canvas.width, canvas.height, true));
    initBuildings(canvas.width, canvas.height);
  }

  function spawnMeteor(w, h, initial = false) {
    return {
      x: initial ? Math.random() * w : (w * 0.2 + Math.random() * w * 0.9),
      y: initial ? Math.random() * h * 0.35 : (-20 - Math.random() * 80),
      len: 90 + Math.random() * 140,
      speed: 2.2 + Math.random() * 2.8,
      alpha: 0.45 + Math.random() * 0.5,
      gold: Math.random() < 0.22
    };
  }

  function draw(ts) {
    if (!canvas || !ctx) return;
    if (!document.getElementById("pane-menu")?.classList.contains("active")) {
      rafId = requestAnimationFrame(draw);
      return;
    }
    const w = canvas.width;
    const h = canvas.height;
    const t = ts * 0.001;

    // Céu noturno profundo + brilho de horizonte cyberpunk
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#020612");
    sky.addColorStop(0.52, "#071530");
    sky.addColorStop(0.82, "#0d2142");
    sky.addColorStop(1, "#050914");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Névoa de Energia Nexus sutil
    const glow = ctx.createRadialGradient(w * 0.62, h * 0.48, 20, w * 0.62, h * 0.48, w * 0.55);
    glow.addColorStop(0, "rgba(56, 189, 248, 0.14)");
    glow.addColorStop(0.55, "rgba(99, 102, 241, 0.06)");
    glow.addColorStop(1, "rgba(2, 6, 18, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Estrelas cintilando
    for (const s of stars) {
      const a = Math.max(0.1, Math.min(1, s.a + Math.sin(t * s.tw + s.x) * 0.25));
      ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Meteoros / Rastros de Fenda cruzando o céu
    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i];
      m.x -= m.speed * 1.35;
      m.y += m.speed * 0.85;
      const g = ctx.createLinearGradient(m.x, m.y, m.x + m.len, m.y - m.len * 0.63);
      const col = m.gold ? "245, 185, 66" : "56, 189, 248";
      g.addColorStop(0, `rgba(255,255,255,${m.alpha})`);
      g.addColorStop(0.25, `rgba(${col},${m.alpha * 0.85})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x + m.len, m.y - m.len * 0.63);
      ctx.stroke();

      if (m.x < -150 || m.y > h * 0.78) {
        meteors[i] = spawnMeteor(w, h, false);
      }
    }

    // Silhueta de montanhas ao fundo
    ctx.fillStyle = "#060e20";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.72);
    ctx.quadraticCurveTo(w * 0.18, h * 0.56, w * 0.36, h * 0.69);
    ctx.quadraticCurveTo(w * 0.54, h * 0.54, w * 0.72, h * 0.67);
    ctx.quadraticCurveTo(w * 0.88, h * 0.58, w, h * 0.70);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Skyline Cyberpunk da Dimensão X
    const baseY = h;
    for (const b of buildings) {
      const topY = baseY - b.h;
      ctx.fillStyle = "#040814";
      ctx.fillRect(b.x, topY, b.w, b.h);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.strokeRect(b.x, topY, b.w, b.h);

      if (b.spire) {
        ctx.strokeStyle = "rgba(245, 185, 66, 0.35)";
        ctx.beginPath();
        ctx.moveTo(b.x + b.w / 2, topY);
        ctx.lineTo(b.x + b.w / 2, topY - 18);
        ctx.stroke();
      }
      for (const win of b.windows) {
        const pulse = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * win.speed + win.phase));
        ctx.fillStyle = win.color + pulse.toFixed(2) + ")";
        ctx.fillRect(b.x + win.x, topY + win.y, 4, 5);
      }
    }

    // Rio luminoso / avenida de dados cortando a cidade
    ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.45, h * 0.77);
    ctx.quadraticCurveTo(w * 0.62, h * 0.87, w * 0.82, h);
    ctx.stroke();

    rafId = requestAnimationFrame(draw);
  }

  function start(canvasId) {
    canvas = document.getElementById(canvasId);
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(draw);
  }

  return { start, resize };
})();
