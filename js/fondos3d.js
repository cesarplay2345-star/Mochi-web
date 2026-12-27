/*
  Fondos 3D del catálogo, movidos por el scroll:
  - Ramen: un plato que se arma por pasos (caldo, fideos, huevo, algas y cebollín).
  - Snacks: dos botellas de soju que se acercan y brindan.
  Three.js se descarga solo cuando la sección está por aparecer.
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

  function lienzoTextura(T, w, h, pintar) {
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    pintar(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function unir(T, geos) {
    const pos = [], nor = [], ind = [];
    for (const g of geos) {
      const b = pos.length / 3;
      for (const v of g.attributes.position.array) pos.push(v);
      for (const v of g.attributes.normal.array) nor.push(v);
      for (const i of g.index.array) ind.push(i + b);
      g.dispose();
    }
    const r = new T.BufferGeometry();
    r.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    r.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    r.setIndex(ind);
    return r;
  }

  /* ---------- Plato de ramen ---------- */
  function ramen(T, scene, camera) {
    const R = azar(77);
    const malla = (geo, mat, padre = scene) => {
      const m = new T.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      padre.add(m);
      return m;
    };
    const plato = new T.Group();
    scene.add(plato);

    /* Bol: perfil exterior e interior */
    const fuera = [[.02, 0], [.92, 0], [.95, .05], [.93, .2], [1.02, .27], [1.45, .5], [1.85, .92], [2.08, 1.42], [2.16, 1.78]];
    const dentro = [[2.16, 1.78], [2.13, 1.83], [2.08, 1.8], [2, 1.42], [1.77, .98], [1.38, .6], [.9, .42], [.02, .38]];
    const curva = (ps, n) => new T.SplineCurve(ps.map(([x, y]) => new T.Vector2(x, y))).getPoints(n);
    const esmalte = (color) => new T.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: .7, clearcoatRoughness: .12, side: T.DoubleSide });
    malla(new T.LatheGeometry(curva(fuera, 40), 96), esmalte("#cc3f5f"), plato);
    malla(new T.LatheGeometry(curva(dentro, 40), 96), esmalte("#fff3e4"), plato);
    const aro = malla(new T.TorusGeometry(2.145, .035, 12, 120), esmalte("#ffdf94"), plato);
    aro.rotation.x = Math.PI / 2;
    aro.position.y = 1.8;
    const banda = malla(new T.TorusGeometry(1.875, .022, 10, 120), esmalte("#ffdf94"), plato);
    banda.rotation.x = Math.PI / 2;
    banda.position.y = .92;

    /* Caldo */
    const NIVEL = 1.36;
    const radioEn = (y) => {
      for (let i = 0; i < dentro.length - 1; i++) {
        const [x1, y1] = dentro[i], [x2, y2] = dentro[i + 1];
        if (y <= y1 && y >= y2) return mezcla(x2, x1, (y - y2) / (y1 - y2));
      }
      return .02;
    };
    const aceite = lienzoTextura(T, 1024, 1024, (x, w) => {
      const g = x.createRadialGradient(w / 2, w / 2, 60, w / 2, w / 2, w / 2);
      g.addColorStop(0, "#cf6a1c"); g.addColorStop(.75, "#d8781f"); g.addColorStop(1, "#eba24a");
      x.fillStyle = g; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 260; i++) {
        const a = R() * 6.28, d = Math.sqrt(R()) * w * .49, r = 3 + R() ** 3 * 26;
        x.beginPath(); x.arc(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, r, 0, 6.28);
        x.fillStyle = "rgba(236,132,30,.45)"; x.fill();
        x.lineWidth = 2; x.strokeStyle = "rgba(255,214,130,.6)"; x.stroke();
      }
    });
    const caldo = malla(new T.CircleGeometry(1, 96), new T.MeshPhysicalMaterial({ map: aceite, roughness: .12, clearcoat: 1, clearcoatRoughness: .04 }), plato);
    caldo.rotation.x = -Math.PI / 2;
    caldo.castShadow = false;

    /* Fideos: madejas onduladas sobre un montículo */
    const monte = (r) => NIVEL + .3 * (1 - Math.min(r / 1.7, 1) ** 2);
    const matFideo = [["#f5c95c"], ["#efbb48"], ["#f9d67a"]].map(([color]) => new T.MeshPhysicalMaterial({ color, roughness: .38, clearcoat: .35, clearcoatRoughness: .3 }));
    const madejas = [];
    for (let g = 0; g < 7; g++) {
      const hebras = [];
      const cx = (R() - .5) * .9, cz = (R() - .5) * .9, giro = R() * 6.28;
      for (let h = 0; h < 9; h++) {
        const pts = [], r0 = .28 + h * .095 + R() * .04, vueltas = 3.6 + R() * 2.2, ini = giro + R() * .7, fase = R() * 6.28;
        const n = 64, capa = R() * .12;
        for (let i = 0; i <= n; i++) {
          const t = i / n, a = ini + t * vueltas;
          const r = r0 + .055 * Math.sin(t * 58 + fase) + .1 * Math.sin(t * 5 + fase);
          let x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * .92;
          const d = Math.hypot(x, z);
          if (d > 1.62) { x *= 1.62 / d; z *= 1.62 / d; }
          const punta = Math.min(t, 1 - t) * 9;
          pts.push(new T.Vector3(x, monte(Math.min(d, 1.62)) - .1 + capa + .03 * Math.cos(t * 58 + fase) - .3 * Math.max(0, 1 - punta), z));
        }
        hebras.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 190, .05, 7));
      }
      madejas.push(malla(unir(T, hebras), matFideo[g % 3], plato));
    }

    /* Huevo sancochado, en dos mitades */
    const clara = new T.MeshPhysicalMaterial({ color: "#fffaf0", roughness: .34, clearcoat: .4, clearcoatRoughness: .25, side: T.DoubleSide });
    const yema = new T.MeshPhysicalMaterial({ color: "#f8981d", roughness: .3, clearcoat: .8, clearcoatRoughness: .15 });
    const perfilHuevo = (a) => { const c = Math.cos(a); return [c * .62, Math.sin(a) * .46 * (1 - .13 * c)]; };
    function mitad() {
      const g = new T.Group();
      const caras = 48, anillos = 14, pos = [], ind = [];
      for (let j = 0; j <= anillos; j++) {
        const f = j / anillos * Math.PI / 2;
        for (let i = 0; i <= caras; i++) {
          const [x, z] = perfilHuevo(i / caras * Math.PI * 2);
          pos.push(x * Math.cos(f), -Math.sin(f) * .42, z * Math.cos(f));
        }
      }
      for (let j = 0; j < anillos; j++) for (let i = 0; i < caras; i++) {
        const a = j * (caras + 1) + i, b = a + caras + 1;
        ind.push(a, a + 1, b, b, a + 1, b + 1);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      geo.setIndex(ind);
      geo.computeVertexNormals();
      malla(geo, clara, g);
      const forma = new T.Shape(Array.from({ length: 64 }, (_, i) => new T.Vector2(...perfilHuevo(i / 64 * Math.PI * 2)).multiplyScalar(.965)));
      const corte = malla(new T.ExtrudeGeometry(forma, { depth: .001, bevelThickness: .022, bevelSize: .022, bevelSegments: 4, curveSegments: 48 }), clara, g);
      corte.rotation.x = -Math.PI / 2;
      corte.position.y = -.012;
      const y = malla(new T.SphereGeometry(.29, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), yema, g);
      y.scale.set(1, .2, .96);
      y.position.set(-.05, .008, 0);
      plato.add(g);
      return g;
    }
    const huevos = [
      { g: mitad(), fin: [.62, NIVEL + .47, .72], rot: [.34, .5, -.16], de: .47 },
      { g: mitad(), fin: [1.02, NIVEL + .45, -.18], rot: [.1, -.35, -.3], de: .52 }
    ];

    /* Algas nori */
    const texNori = lienzoTextura(T, 256, 256, (x, w) => {
      x.fillStyle = "#1c2f22"; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 2600; i++) {
        x.fillStyle = ["rgba(58,92,58,.35)", "rgba(8,16,12,.4)", "rgba(90,120,70,.18)"][i % 3];
        x.fillRect(R() * w, R() * w, 2 + R() * 9, 1 + R() * 2);
      }
    });
    const matNori = new T.MeshStandardMaterial({ map: texNori, bumpMap: texNori, bumpScale: 1.5, roughness: .55, side: T.DoubleSide });
    const algas = [-.42, 0, .42].map((d, i) => {
      const geo = new T.BoxGeometry(.98, 1.5, .018, 12, 12, 1), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) - .16 * p.getX(k) ** 2 + .05 * Math.sin(p.getY(k) * 3 + i));
      geo.computeVertexNormals();
      const m = malla(geo, matNori, plato);
      const a = -Math.PI / 2 - .42 + d * 1.35; /* al fondo, un poco a la izquierda */
      return { m, fin: [Math.cos(a) * 1.5, NIVEL + .62 + i * .03, Math.sin(a) * 1.5 + i * .03], giro: -a - Math.PI / 2, de: .62 + i * .035 };
    });

    /* Cebollín en ruedas */
    const N = 64;
    const perfil = [[.055, -.035], [.092, -.035], [.1, -.02], [.1, .02], [.092, .035], [.055, .035], [.05, 0], [.055, -.035]].map(([x, y]) => new T.Vector2(x, y));
    const geoRueda = new T.LatheGeometry(perfil, 18);
    const cebollin = new T.InstancedMesh(geoRueda, new T.MeshPhysicalMaterial({ roughness: .4, clearcoat: .4, side: T.DoubleSide }), N);
    cebollin.castShadow = cebollin.receiveShadow = true;
    cebollin.frustumCulled = false;
    plato.add(cebollin);
    const verdes = ["#5fae3a", "#8fcb55", "#3f8f34", "#b9de84"];
    const ruedas = Array.from({ length: N }, (_, i) => {
      const junto = i < 42, a = R() * 6.28, d = junto ? Math.sqrt(R()) * .5 : Math.sqrt(R()) * 1.45;
      const x = (junto ? -.62 : 0) + Math.cos(a) * d, z = (junto ? .62 : .1) + Math.sin(a) * d;
      const sube = junto ? .16 * (1 - d / .5) + R() * .07 : 0;
      cebollin.setColorAt(i, new T.Color(verdes[Math.floor(R() * 4)]));
      return { x, z, y: monte(Math.hypot(x, z)) + .1 + sube, rx: (R() - .5) * 1.1, rz: (R() - .5) * 1.1, de: .75 + R() * .13, tam: .85 + R() * .5 };
    });

    const suelo = new T.Mesh(new T.CircleGeometry(6, 48), new T.ShadowMaterial({ color: "#6b1f1a", opacity: .17 }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    scene.add(suelo);

    const O = new T.Object3D();
    return (p, aspecto) => {
      const llega = frena(tramo(p, 0, .14));
      plato.position.y = (1 - llega) * -2.6;
      plato.rotation.y = mezcla(-1.5, 0, suave(p));
      plato.rotation.z = (1 - llega) * .35;

      const c = suave(tramo(p, .12, .3)), y = mezcla(.44, NIVEL, c);
      caldo.visible = c > 0;
      caldo.position.y = y;
      caldo.scale.setScalar(radioEn(y) + .02);

      madejas.forEach((m, i) => {
        const t = tramo(p, .24 + i * .027, .36 + i * .027), k = frena(t);
        m.visible = t > 0;
        m.position.y = (1 - k) * 4.6;
        m.rotation.y = (1 - k) * 2.4;
        m.scale.set(mezcla(.45, 1, k), mezcla(2.2, 1, k) , mezcla(.45, 1, k));
        m.position.y -= (m.scale.y - 1) * NIVEL;
      });
      huevos.forEach(({ g, fin, rot, de }, i) => {
        const t = tramo(p, de, de + .12), k = frena(t);
        g.visible = t > 0;
        g.position.set(fin[0] + (1 - k) * 1.6, fin[1] + (1 - k) * 3.6, fin[2] + (1 - k) * .8);
        g.rotation.set(rot[0] + (1 - k) * 4, rot[1], rot[2] - (1 - k) * (3 + i));
      });
      algas.forEach(({ m, fin, giro, de }) => {
        const t = tramo(p, de, de + .12), k = frena(t);
        m.visible = t > 0;
        m.position.set(fin[0] * (1 + (1 - k) * .4), fin[1] + (1 - k) * 3.4, fin[2] * (1 + (1 - k) * .4));
        m.rotation.set(-.3 + (1 - k) * 1.6, giro + (1 - k) * 1.8, 0, "YXZ");
      });
      ruedas.forEach((r, i) => {
        const t = tramo(p, r.de, r.de + .1), k = 1 - (1 - t) ** 2;
        O.position.set(r.x, r.y + (1 - k) * 4.2, r.z);
        O.rotation.set(r.rx + (1 - k) * 7, 0, r.rz + (1 - k) * 5);
        O.scale.setScalar(t > 0 ? r.tam : 0);
        O.updateMatrix();
        cebollin.setMatrixAt(i, O.matrix);
      });
      cebollin.instanceMatrix.needsUpdate = true;

      const e = mezcla(.34, .8, suave(tramo(p, .1, .95)));
      const dist = aspecto < 1 ? 5.3 / (Math.tan(camera.fov * Math.PI / 360) * 2 * aspecto) : 10.6;
      camera.position.set(0, 1.1 + Math.sin(e) * dist, Math.cos(e) * dist);
      camera.lookAt(0, 1.1, 0);
    };
  }

  /* ---------- Brindis de soju ---------- */
  function soju(T, scene, camera) {
    const R = azar(31);
    const perfil = new T.SplineCurve([[.02, 0], [.44, 0], [.52, .06], [.54, .2], [.54, 1.1], [.54, 1.85], [.5, 2.15], [.36, 2.5], [.23, 2.8], [.185, 3.1], [.18, 3.35]].map(([x, y]) => new T.Vector2(x, y))).getPoints(70);
    const boca = [[.18, 3.35], [.215, 3.37], [.22, 3.47], [.2, 3.51], [.15, 3.51], [.14, 3.45], [.14, 3.1]].map(([x, y]) => new T.Vector2(x, y));
    const vidrio = new T.MeshPhysicalMaterial({ color: "#1d9a4b", roughness: .06, clearcoat: 1, clearcoatRoughness: .03, transparent: true, opacity: .9, emissive: "#0a5f2a", emissiveIntensity: .35, envMapIntensity: 1.5 });
    const etiqueta = lienzoTextura(T, 1024, 640, (x, w, h) => {
      x.fillStyle = "#fffaf3"; x.fillRect(0, 0, w, h);
      x.fillStyle = "#cc4461"; x.fillRect(0, 0, w, 54); x.fillRect(0, h - 96, w, 96);
      x.fillStyle = "#ffdf94"; x.fillRect(0, 54, w, 12); x.fillRect(0, h - 108, w, 12);
      x.textAlign = "center"; x.textBaseline = "middle";
      x.fillStyle = "#a92f4a"; x.font = '250px "Bagel Fat One", sans-serif'; x.fillText("SOJU", w / 2, 300);
      x.fillStyle = "#fffaf3"; x.font = '56px "Bagel Fat One", sans-serif'; x.fillText("Mochi Express", w / 2, h - 44);
    });
    const papel = new T.MeshPhysicalMaterial({ map: etiqueta, roughness: .5, clearcoat: .2 });

    function botella() {
      const g = new T.Group();
      const poner = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
      const interior = poner(new T.LatheGeometry(perfil.map((v) => new T.Vector2(v.x * .9, v.y * .86 + .06)), 48), new T.MeshPhysicalMaterial({ color: "#7fdc98", roughness: .15, emissive: "#2fa657", emissiveIntensity: .35 }));
      interior.renderOrder = 0;
      poner(new T.LatheGeometry(perfil, 72), vidrio).renderOrder = 1;
      poner(new T.LatheGeometry(boca, 48), vidrio).renderOrder = 1;
      const arco = 2.7;
      const et = poner(new T.CylinderGeometry(.553, .553, 1.05, 60, 1, true, -arco / 2, arco), papel);
      et.position.y = 1.18;
      et.renderOrder = 2;
      scene.add(g);
      return g;
    }
    const izq = botella(), der = botella();

    /* Salpicadura en el choque */
    const N = 54;
    const gotas = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.MeshPhysicalMaterial({ roughness: .05, clearcoat: 1, envMapIntensity: 1.6 }), N);
    gotas.frustumCulled = false;
    scene.add(gotas);
    const tonos = ["#ffffff", "#ffc3cf", "#ffdf94", "#c9f3d6"];
    const datos = Array.from({ length: N }, (_, i) => {
      gotas.setColorAt(i, new T.Color(tonos[i % 4]));
      const a = -.25 + R() * (Math.PI + .5), v = 1.4 + R() * 2.6;
      return { vx: Math.cos(a) * v * .75, vy: Math.abs(Math.sin(a)) * v + .6, vz: (R() - .3) * 1.8, r: .025 + R() ** 2 * .07, lado: i % 2 ? 1 : -1 };
    });

    const O = new T.Object3D();
    const CHOQUE = .8, INCLINA = .4;
    /* Con esta inclinación los hombros se tocan justo en el centro */
    return (p, aspecto) => {
      const t = tramo(p, 0, CHOQUE), k = suave(t);
      const rebote = Math.sin(tramo(p, CHOQUE, 1) * Math.PI * 2.5) * (1 - tramo(p, CHOQUE, 1)) * .07;
      const lejos = aspecto < 1 ? 1.5 : 3.4;
      [[izq, -1], [der, 1]].forEach(([g, s]) => {
        const amaga = Math.sin(Math.PI * tramo(p, .45, CHOQUE)) * .22; /* toma impulso antes de chocar */
        g.position.set(s * (1.54 + (1 - k) * lejos + amaga + Math.abs(rebote)), mezcla(-3.2, 0, frena(tramo(p, 0, .6))), 0);
        g.rotation.set(0, 0, s * (mezcla(-.35, INCLINA, k) - amaga * .5 - Math.abs(rebote) * .6));
        g.children.forEach((m) => { m.rotation.y = s * ((1 - k) * -4.2 - .12); });
      });
      const q = tramo(p, CHOQUE - .005, 1) * 1.15;
      datos.forEach((d, i) => {
        O.position.set(d.lado * .1 + d.vx * q, 3.25 + d.vy * q - 2.3 * q * q, .1 + d.vz * q);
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

    let renderer, scene, camera, mover, W = 0, H = 0, visible = false, cuadro = 0, p = -1, antes = 0, sucio = true;

    function medir() {
      if (!lienzo.clientWidth) return;
      W = lienzo.clientWidth; H = lienzo.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 760 ? 1.75 : 1.5));
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      /* La escena queda centrada en el espacio libre del final, bajo el buscador */
      camera.setViewOffset(W, H, 0, -H * (W < H ? .14 : .1), W, H);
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
      if (sucio && W) {
        mover(p, W / H);
        renderer.render(scene, camera);
        const libre = suave(tope((H * 1.6 - r.bottom) / (H * .5)));
        lienzo.style.opacity = tope(p * 14) * mezcla(.42, 1, libre);
        sucio = false;
      }
      cuadro = requestAnimationFrame(paso);
    }

    async function cargar() {
      const T = await import(`${base}three/three.module.min.js`);
      await document.fonts.load('40px "Bagel Fat One"');
      renderer = new T.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true });
      renderer.toneMapping = T.NeutralToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      scene = new T.Scene();
      camera = new T.PerspectiveCamera(30, 1, .5, 60);
      estudio(T, renderer, scene);
      mover = crear(T, scene, camera);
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
  montar("snacks", soju);
})();
