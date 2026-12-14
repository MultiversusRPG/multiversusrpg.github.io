window.initMvGlobe3D = function ({ containerId, mapImage, locations, onSelectLocation }) {
  const wrap = document.getElementById(containerId);
  if (!wrap || !window.THREE) return null;

  wrap.innerHTML = `
    <div class="g3d-canvas-host" id="g3d-canvas-host"></div>
    <div class="g3d-pins" id="g3d-pins"></div>
    <div class="g3d-hud">
      <button type="button" id="g3d-zin" title="Aproximar">+</button>
      <button type="button" id="g3d-zout" title="Afastar">−</button>
      <button type="button" id="g3d-spin" class="active" title="Girar automaticamente">⟳</button>
    </div>
  `;

  const host = wrap.querySelector("#g3d-canvas-host");
  const pinsHost = wrap.querySelector("#g3d-pins");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, host.clientWidth / (host.clientHeight || 420), 0.1, 100);
  camera.position.set(0, 0.25, 3.15);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(host.clientWidth || 640, host.clientHeight || 460);
  host.appendChild(renderer.domElement);

  // Iluminação limpa para destacar o mapa
  scene.add(new THREE.AmbientLight(0xffffff, 0.92));
  const dirLight = new THREE.DirectionalLight(0x88e5ff, 0.55);
  dirLight.position.set(4, 3, 5);
  scene.add(dirLight);

  // Estrelas discretas ao fundo
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(450 * 3);
  for (let i = 0; i < 450; i++) {
    const r = 12 + Math.random() * 14;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = r * Math.cos(ph);
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.08, transparent: true, opacity: 0.65 })));

  // Grupo do Globo (começa virado para Fissura Principal em x=50%, y=50%)
  const R = 1.05;
  const globeGroup = new THREE.Group();
  globeGroup.rotation.y = -Math.PI / 2;
  scene.add(globeGroup);

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  const tex = loader.load(mapImage);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(R, 64, 48),
    new THREE.MeshPhongMaterial({ map: tex, shininess: 14, specular: new THREE.Color(0x1e3a5f) })
  );
  globeGroup.add(sphere);

  // Halo atmosférico holográfico
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.035, 48, 36),
    new THREE.MeshBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.11, side: THREE.BackSide })
  );
  globeGroup.add(halo);

  // Converte % (0..100) do Atlas para coordenadas 3D na esfera
  function pctToVec3(xPct, yPct, radius = R * 1.012) {
    const phi = (xPct / 100) * Math.PI * 2;
    const theta = (yPct / 100) * Math.PI;
    return new THREE.Vector3(
      -radius * Math.cos(phi) * Math.sin(theta),
      radius * Math.cos(theta),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  // Fronteiras 3D + Pins HTML projetados
  const pinRecords = [];
  (locations || []).forEach((loc) => {
    if (Array.isArray(loc.border) && loc.border.length >= 3) {
      const pts = loc.border.map((pt) => {
        const bx = Array.isArray(pt) ? pt[0] : pt.x;
        const by = Array.isArray(pt) ? pt[1] : pt.y;
        return pctToVec3(Number(bx) || 50, Number(by) || 50, R * 1.008);
      });
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.72 });
      globeGroup.add(new THREE.LineLoop(lineGeo, lineMat));
    }

    const el = document.createElement("button");
    el.type = "button";
    el.className = `g3d-pin${loc.parentId ? " is-sub" : ""}`;
    el.textContent = loc.name;
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectLocation?.(loc);
    });
    pinsHost.appendChild(el);
    pinRecords.push({ el, loc, localPos: pctToVec3(loc.x, loc.y, R * 1.02) });
  });

  // Controles de rotação (mouse + toque no celular)
  let dragging = false;
  let lastX = 0, lastY = 0;
  let autoSpin = true;
  let targetZ = 3.15;

  const dom = renderer.domElement;
  dom.addEventListener("pointerdown", (e) => {
    dragging = true;
    autoSpin = false;
    wrap.querySelector("#g3d-spin").classList.remove("active");
    lastX = e.clientX;
    lastY = e.clientY;
    dom.setPointerCapture?.(e.pointerId);
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    globeGroup.rotation.y += dx * 0.0065;
    globeGroup.rotation.x = Math.max(-1.15, Math.min(1.15, globeGroup.rotation.x + dy * 0.0055));
  });
  window.addEventListener("pointerup", () => { dragging = false; });

  dom.addEventListener("wheel", (e) => {
    e.preventDefault();
    targetZ = Math.max(1.85, Math.min(4.6, targetZ + e.deltaY * 0.0018));
  }, { passive: false });

  wrap.querySelector("#g3d-zin").addEventListener("click", () => { targetZ = Math.max(1.85, targetZ - 0.35); });
  wrap.querySelector("#g3d-zout").addEventListener("click", () => { targetZ = Math.min(4.6, targetZ + 0.35); });
  wrap.querySelector("#g3d-spin").addEventListener("click", (e) => {
    autoSpin = !autoSpin;
    e.currentTarget.classList.toggle("active", autoSpin);
  });

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", resize);

  const worldVec = new THREE.Vector3();
  const camDir = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    if (wrap.offsetParent === null) return; // pausa se aba 2D estiver ativa

    if (autoSpin && !dragging) globeGroup.rotation.y += 0.0022;
    camera.position.z += (targetZ - camera.position.z) * 0.1;

    renderer.render(scene, camera);

    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;

    globeGroup.updateMatrixWorld();
    const showSub = camera.position.z < 2.65;

    for (const rec of pinRecords) {
      if (rec.loc.parentId && !showSub) {
        rec.el.style.display = "none";
        continue;
      }
      worldVec.copy(rec.localPos).applyMatrix4(globeGroup.matrixWorld);
      camDir.copy(camera.position).sub(worldVec).normalize();
      const normal = worldVec.clone().normalize();
      if (normal.dot(camDir) < 0.12) {
        rec.el.style.display = "none";
        continue;
      }
      const proj = worldVec.clone().project(camera);
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      rec.el.style.display = "inline-flex";
      rec.el.style.left = `${sx}px`;
      rec.el.style.top = `${sy}px`;
    }
  }
  animate();

  return { resize };
};
