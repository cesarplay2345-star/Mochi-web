/*
  Fondos 3D del catálogo, movidos por el scroll:
  - Ramen: un plato que se arma por pasos. Son 80 imágenes renderizadas de antemano (img/ramen3d).
  - Bebidas: dos botellas que brindan, hechas con la foto del Soju de Fresa del catálogo.
  Todo se descarga solo cuando la sección está por aparecer.
*/
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!document.createElement("canvas").getContext("webgl2")) return;
  const base = new URL(".", document.currentScript.src).href;

  const tope = (v) => Math.min(Math.max(v, 0), 1);
  const tramo = (p, a, b) => tope((p - a) / (b - a));
  const suave = (t) => t * t * (3 - 2 * t);
  const frena = (t) => 1 - (1 - t) ** 3;
  const mezcla = (a, b, t) => a + (b - a) * t;
  function azar(semilla) { /* siempre el mismo plato */
    let s = semilla;
    return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  }

  /* ---------- Piezas compartidas ---------- */
  function estudio(T, renderer, scene) {
    const cuarto = new T.Scene();
    cuarto.background = new T.Color("#b98f86");
    const panel = (color, fuerza, x, y, z, w, h) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(fuerza), side: T.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      cuarto.add(m);
    };
    panel("#ffffff", 7, -3, 7, 3, 6, 5);
    panel("#fff1e6", 4, 7, 3, 3, 2.2, 7);
    panel("#ffd9de", 2.5, -8, 1, 0, 3, 7);
    panel("#ffffff", 2, 0, 2, -8, 8, 2);
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(cuarto, .03).texture;
    pm.dispose();
    const sol = new T.DirectionalLight("#fff4e8", 2.4);
    sol.position.set(-3.5, 8, 4);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 });
    sol.shadow.radius = 9;
    sol.shadow.normalBias = .03;
    scene.add(sol);
  }

  async function traer(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url);
    const img = new Image();
    img.src = URL.createObjectURL(await r.blob());
    await img.decode();
    return img;
  }

  /* ---------- Plato de ramen: secuencia de imágenes ---------- */
  async function ramen(lienzo) {
    const N = 80, x = lienzo.getContext("2d");
    const fotos = [], url = (i) => `${base}../img/ramen3d/${String(i).padStart(3, "0")}.webp`;
    /* Primero unas pocas repartidas y luego las de en medio: siempre hay algo que mostrar */
    const orden = [N - 1];
    for (let salto = 16; salto >= 1; salto /= 2) for (let i = 0; i < N; i += salto) if (!orden.includes(i)) orden.push(i);
    const escena = { nuevo: false };
    const bajar = async (i) => { fotos[i] = await traer(url(i)); escena.nuevo = true; };
    await Promise.all(orden.splice(0, 6).map(bajar));
    const cola = async () => { while (orden.length) await bajar(orden.shift()).catch(() => {}); };
    for (let k = 0; k < 4; k++) cola();

    let W, H, d;
    escena.medir = (w, h) => {
      W = w; H = h;
      d = Math.min(devicePixelRatio || 1, 2);
      lienzo.width = Math.round(W * d); lienzo.height = Math.round(H * d);
    };
    escena.pintar = (p) => {
      const q = p * (N - 1);
      let i = Math.round(q);
      for (let r = 0; r < N && !fotos[i]; r++) i = fotos[Math.round(q) - r] ? Math.round(q) - r : Math.round(q) + r;
      const foto = fotos[i];
      const ancho = Math.min(W * (W < H ? 1.04 : .62), H * .98), alto = ancho * foto.height / foto.width;
      /* El bol ocupa la parte baja de la imagen; su centro va al 56% de la pantalla */
      const cx = W / 2, cy = H * .56 - alto * .56;
      x.setTransform(d, 0, 0, d, 0, 0);
      x.clearRect(0, 0, W, H);
      const s = tramo(p, 0, .12), sy = cy + alto * .81, g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgb(107 31 26 / ${.34 * s})`); g.addColorStop(.45, `rgb(107 31 26 / ${.2 * s})`); g.addColorStop(1, "rgb(107 31 26 / 0)");
      x.save(); x.translate(cx + ancho * .02, sy); x.scale(ancho * .44, ancho * .13); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 6.3); x.fill(); x.restore();
      x.imageSmoothingQuality = "high";
      x.drawImage(foto, cx - ancho / 2, cy, ancho, alto);
    };
    return escena;
  }

  /* ---------- Brindis de soju ---------- */
  /* La silueta de la foto da el perfil del cuerpo redondo; la foto se proyecta de frente */
  function botellaDeFoto(T, foto) {
    const w = foto.naturalWidth, h = foto.naturalHeight, ALTO = 3.6;
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(foto, 0, 0);
    const px = x.getImageData(0, 0, w, h).data, filas = [];
    for (let y = 0; y < h; y++) {
      let a = -1, b = -1;
      for (let i = 0; i < w; i++) if (px[(y * w + i) * 4 + 3] > 128) { if (a < 0) a = i; b = i; }
      if (a >= 0) filas.push({ y, a, b: b + 1 });
    }
    const medio = filas.reduce((s, f) => s + (f.a + f.b) / 2, 0) / filas.length;
    const y0 = filas[0].y, n = filas.length, esc = ALTO / n;
    const media = (i) => { let s = 0, k = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { s += filas[j].b - filas[j].a; k++; } return s / k / 2; };
    const PASOS = 150, CARAS = 72, perfil = [];
    for (let j = 0; j <= PASOS; j++) { const i = Math.round(j / PASOS * (n - 1)); perfil.push([media(i) * .985 * esc, (n - 1 - i) * esc, y0 + i]); }
    const pos = [], uv = [], ind = [];
    const punto = (r, y, fila, a) => {
      pos.push(r * Math.sin(a), y, r * Math.cos(a));
      uv.push((medio + r * Math.sin(a) / esc * .965) / w, 1 - (fila + .5) / h);
    };
    for (const [r, y, fila] of perfil) for (let k = 0; k <= CARAS; k++) punto(r, y, fila, k / CARAS * Math.PI * 2);
    for (let j = 0; j < PASOS; j++) for (let k = 0; k < CARAS; k++) {
      const a = j * (CARAS + 1) + k, b = a + CARAS + 1;
      ind.push(a, b, a + 1, b, b + 1, a + 1);
    }
    /* Tapas de arriba y abajo */
    for (const [j, arriba] of [[0, true], [PASOS, false]]) {
      const m = pos.length / 3, [, y, fila] = perfil[j];
      punto(0, y, fila + (arriba ? 3 : -3), 0);
      for (let k = 0; k < CARAS; k++) { const a = j * (CARAS + 1) + k; arriba ? ind.push(m, a, a + 1) : ind.push(m, a + 1, a); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(ind);
    geo.computeVertexNormals();
    const tex = new T.Texture(foto);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    /* La foto ya trae su luz: casi todo va como color propio y el barniz añade reflejos que se mueven */
    const mat = new T.MeshPhysicalMaterial({ map: tex, color: "#3a3a3a", emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: .9, roughness: .6, clearcoat: .4, clearcoatRoughness: .06, envMapIntensity: .55 });
    return { geo, mat, perfil };
  }

  async function soju(lienzo) {
    const [T, foto] = await Promise.all([import(`${base}three/three.module.min.js`), traer(`${base}../img/productos/soju.webp`)]);
    const renderer = new T.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true });
    renderer.toneMapping = T.NoToneMapping;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .5, 60);
    estudio(T, renderer, scene);
    const R = azar(31);
    const { geo, mat, perfil } = botellaDeFoto(T, foto);
    const botella = () => { const g = new T.Group(), m = new T.Mesh(geo, mat); g.add(m); scene.add(g); return g; };
    const izq = botella(), der = botella();

    /* Salpicadura en el choque */
    const N = 54;
    const gotas = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.MeshPhysicalMaterial({ roughness: .05, clearcoat: 1, envMapIntensity: 1.6 }), N);
    gotas.frustumCulled = false;
    scene.add(gotas);
    const tonos = ["#ffffff", "#ffd3dc", "#ffb3c3", "#fff1f3"];
    const datos = Array.from({ length: N }, (_, i) => {
      gotas.setColorAt(i, new T.Color(tonos[i % 4]));
      const a = -.25 + R() * (Math.PI + .5), v = 1.4 + R() * 2.6;
      return { vx: Math.cos(a) * v * .75, vy: Math.abs(Math.sin(a)) * v + .6, vz: (R() - .3) * 1.8, r: .025 + R() ** 2 * .07, lado: i % 2 ? 1 : -1 };
    });

    const O = new T.Object3D();
    const CHOQUE = .8, INCLINA = .4;
    /* Separación con la que las dos botellas, ya inclinadas, se tocan justo en el centro */
    let TOCA = 0, yToca = 0;
    for (const [r, y] of perfil) {
      const x = r * Math.cos(INCLINA) + y * Math.sin(INCLINA);
      if (x > TOCA) { TOCA = x; yToca = y * Math.cos(INCLINA) - r * Math.sin(INCLINA); }
    }
    const mover = (p, aspecto) => {
      const t = tramo(p, 0, CHOQUE), k = suave(t);
      const rebote = Math.sin(tramo(p, CHOQUE, 1) * Math.PI * 2.5) * (1 - tramo(p, CHOQUE, 1)) * .07;
      const lejos = aspecto < 1 ? 1.5 : 3.4;
      [[izq, -1], [der, 1]].forEach(([g, s]) => {
        const amaga = Math.sin(Math.PI * tramo(p, .45, CHOQUE)) * .22; /* toma impulso antes de chocar */
        g.position.set(s * (TOCA + (1 - k) * lejos + amaga + Math.abs(rebote)), mezcla(-3.2, 0, frena(tramo(p, 0, .6))), 0);
        g.rotation.set(0, 0, s * (mezcla(-.35, INCLINA, k) - amaga * .5 - Math.abs(rebote) * .6));
        g.children.forEach((m) => { m.rotation.y = s * ((1 - k) * -.62 - .1); });
      });
      const q = tramo(p, CHOQUE - .005, 1) * 1.15;
      datos.forEach((d, i) => {
        O.position.set(d.lado * .1 + d.vx * q, yToca + d.vy * q - 2.3 * q * q, .1 + d.vz * q);
        const s = q > 0 ? d.r * Math.min(q * 12, 1) : 0;
        O.scale.setScalar(s);
        O.updateMatrix();
        gotas.setMatrixAt(i, O.matrix);
      });
      gotas.instanceMatrix.needsUpdate = true;

      const e = mezcla(.02, .14, k);
      const dist = aspecto < 1 ? 4.7 / (Math.tan(camera.fov * Math.PI / 360) * 2 * aspecto) : 10.8;
      camera.position.set(mezcla(-1.6, 0, k), 2 + Math.sin(e) * dist, Math.cos(e) * dist);
      camera.lookAt(0, 2, 0);
    };
    return {
      medir(W, H) {
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 760 ? 2 : 1.5));
        renderer.setSize(W, H, false);
        camera.aspect = W / H;
        /* La escena queda centrada en el espacio libre del final, bajo el buscador */
        camera.setViewOffset(W, H, 0, -H * (W < H ? .14 : .1), W, H);
      },
      pintar(p, aspecto) { mover(p, aspecto); renderer.render(scene, camera); }
    };
  }

  /* ---------- Montaje: una escena por sección ---------- */
  function montar(id, crear) {
    const seccion = document.getElementById(id);
    if (!seccion) return;
    const capa = Object.assign(document.createElement("div"), { className: "fondo3d" });
    const lienzo = document.createElement("canvas");
    capa.setAttribute("aria-hidden", "true");
    capa.append(lienzo);
    seccion.prepend(capa);
    seccion.classList.add("con-fondo");
    const quitar = () => { capa.remove(); seccion.classList.remove("con-fondo"); };

    let escena, W = 0, H = 0, visible = false, cuadro = 0, p = -1, antes = 0, sucio = true;

    function medir() {
      if (!lienzo.clientWidth) return;
      W = lienzo.clientWidth; H = lienzo.clientHeight;
      escena.medir(W, H);
      sucio = true;
    }
    function paso(ahora) {
      cuadro = 0;
      if (!visible) return;
      const r = seccion.getBoundingClientRect();
      const meta = tope((H * .6 - r.top) / (r.height - H * .45));
      const dt = Math.min(ahora - antes, 50);
      antes = ahora;
      if (p < 0) p = meta;
      if (Math.abs(meta - p) > .0003) { p += (meta - p) * (1 - Math.exp(-dt / 110)); sucio = true; }
      if ((sucio || escena.nuevo) && W) {
        escena.nuevo = false;
        escena.pintar(p, W / H);
        const libre = suave(tope((H * 1.6 - r.bottom) / (H * .5)));
        lienzo.style.opacity = tope(p * 14) * mezcla(.42, 1, libre);
        sucio = false;
      }
      cuadro = requestAnimationFrame(paso);
    }

    async function cargar() {
      escena = await crear(lienzo);
      medir();
      lienzo.addEventListener("webglcontextlost", () => { visible = false; quitar(); });
      new ResizeObserver(medir).observe(lienzo);
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !cuadro) cuadro = requestAnimationFrame(paso);
      }).observe(seccion);
    }
    const cerca = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      cerca.disconnect();
      cargar().catch(quitar);
    }, { rootMargin: "120% 0px" });
    cerca.observe(seccion);
  }

  montar("ramen", ramen);
  montar("bebidas", soju);
})();
