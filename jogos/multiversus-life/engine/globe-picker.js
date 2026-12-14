window.MVLife = window.MVLife || {};

window.MVLife.GlobePicker = (() => {
  function init({ containerId, mapImage, locations, onSelect }) {
    const el = document.getElementById(containerId);
    if (!el || !window.THREE) return null;
    el.innerHTML = "";

    const w = el.clientWidth || 380;
    const h = el.clientHeight || 320;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.z = 3.15;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    el.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    // Globo principal
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const tex = loader.load(mapImage || "https://i.imgur.com/QJdMd6b.png");
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 48, 36),
      new THREE.MeshPhongMaterial({ map: tex, shininess: 14, specular: new THREE.Color(0x00d4ff) })
    );
    group.add(sphere);

    // Halo atmosférico
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(1.22, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.12, side: THREE.BackSide })
    );
    group.add(halo);

    // Luzes
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dir = new THREE.DirectionalLight(0x88eeff, 0.9);
    dir.position.set(4, 3, 5);
    scene.add(dir);

    // Pins dos 8 Locais de Nascimento
    const pinMeshes = [];
    const pinCoords = {};
    const toVec3 = (xPct, yPct, r = 1.18) => {
      const phi = (yPct / 100) * Math.PI;
      const theta = (xPct / 100) * Math.PI * 2;
      return new THREE.Vector3(
        -r * Math.sin(phi) * Math.cos(theta),
         r * Math.cos(phi),
         r * Math.sin(phi) * Math.sin(theta)
      );
    };

    locations.forEach((loc) => {
      const pos = toVec3(loc.x, loc.y, 1.18);
      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(loc.restricted ? 0.052 : 0.042, 16, 16),
        new THREE.MeshBasicMaterial({ color: loc.restricted ? 0xf59e0b : 0x00d4ff })
      );
      pin.position.copy(pos);
      pin.userData = { loc };
      group.add(pin);
      pinMeshes.push(pin);

      // Rotação alvo para trazer o ponto para frente da câmera
      const targetRotY = Math.atan2(-pos.x, pos.z);
      const targetRotX = Math.asin(Math.max(-0.7, Math.min(0.7, pos.y / 1.18))) * 0.7;
      pinCoords[loc.id] = { targetRotY, targetRotX, pin };
    });

    let targetY = 0.4, targetX = 0.15, autoSpin = true;
    let dragging = false, prevX = 0, prevY = 0;

    const focusLocation = (locId) => {
      const info = pinCoords[locId];
      if (!info) return;
      autoSpin = false;
      targetY = info.targetRotY;
      targetX = info.targetRotX;
      pinMeshes.forEach((m) => {
        const isSel = m.userData.loc.id === locId;
        m.scale.setScalar(isSel ? 1.65 : 1.0);
        m.material.color.setHex(isSel ? 0x22c55e : (m.userData.loc.restricted ? 0xf59e0b : 0x00d4ff));
      });
    };

    // Clique nos pins (Raycaster)
    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    renderer.domElement.addEventListener("pointerdown", (e) => {
      dragging = true; autoSpin = false; prevX = e.clientX; prevY = e.clientY;
    });
    window.addEventListener("pointerup", () => { dragging = false; });
    renderer.domElement.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      targetY += (e.clientX - prevX) * 0.008;
      targetX = Math.max(-0.9, Math.min(0.9, targetX + (e.clientY - prevY) * 0.008));
      prevX = e.clientX; prevY = e.clientY;
    });
    renderer.domElement.addEventListener("click", (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(mouse, camera);
      const hits = ray.intersectObjects(pinMeshes);
      if (hits.length) {
        const loc = hits[0].object.userData.loc;
        focusLocation(loc.id);
        onSelect?.(loc);
      }
    });

    const animate = () => {
      requestAnimationFrame(animate);
      if (autoSpin) targetY += 0.003;
      group.rotation.y += (targetY - group.rotation.y) * 0.08;
      group.rotation.x += (targetX - group.rotation.x) * 0.08;
      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      const nw = el.clientWidth || 380;
      const nh = el.clientHeight || 320;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", resize);

    return { focusLocation, resize };
  }

  return { init };
})();
