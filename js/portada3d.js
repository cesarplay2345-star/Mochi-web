/*
  Portada 3D: los empaques se abren y giran al bajar y terminan parados en una repisa.
  Cada foto se infla a partir de su silueta para darle volumen (WebGL2, sin librerías).
  Las posiciones de inicio y de llegada se leen del CSS, así que el diseño se ajusta en estilos.css.
*/
(() => {
  const raiz = document.documentElement;
  const calma = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (id) => document.getElementById(id);
  const portada = $("portada"), fija = $("fija"), lienzo = $("lienzo");
  const texto = $("portada-texto"), llegada = $("llegada"), repisa = $("repisa");
  const botones = [...$("pila").children];
  if (calma.matches || !botones.length) return;

  const gl = lienzo.getContext("webgl2", { alpha: false, antialias: true });
  if (!gl) return;
  raiz.classList.add("con3d");

  /* grosor y borde: relativos al ancho. medio: punto más cercano a la cámara (ancho, alto, px). giro: hacia dónde se inclina primero. Nunca pasa de lado, para no mostrar un dorso que no tenemos en foto */
  const FORMAS = {
    "shin-ramyun": { grosor: .12, borde: .42, medio: [.29, -.15, 300], giro: -1, retraso: .06 },
    "leche-banana": { grosor: .2, borde: .2, medio: [-.29, -.06, 340], giro: 1, retraso: .06 },
    "buldak-original": { grosor: .12, borde: .34, medio: [.2, .16, 60], giro: 1, retraso: .1 },
    "buldak-carbonara": { grosor: .12, borde: .34, medio: [-.07, -.05, 600], giro: -1, retraso: 0 }
  };
  const CAMARA = 1500;
  const MARGEN = .16; /* aire alrededor de la foto, para la sombra */
  const FONDO = [204 / 255, 68 / 255, 97 / 255]; /* --rosa */

  const productos = new Map(window.CATALOGO.flatMap((c) => c.productos).map((p) => [p.id, p]));
  const paquetes = botones.map((boton, i) => {
    const id = boton.classList[1];
    const p = productos.get(id);
    const puesto = Object.assign(document.createElement("span"), { className: "puesto" });
    const b = Object.assign(document.createElement("button"), { type: "button", className: "producto" });
    const nuevo = Object.assign(document.createElement("span"), { className: "sello", textContent: "New" });
    puesto.append(nuevo);
    b.append(puesto,
      Object.assign(document.createElement("span"), { className: "etiqueta", textContent: p.precio }),
      Object.assign(document.createElement("span"), { className: "nombre", textContent: p.nombre }));
    b.addEventListener("click", () => boton.click());
    const li = document.createElement("li");
    li.append(b);
    repisa.append(li);
    return { boton, puesto, nuevo, i, foto: `img/productos/${id}.webp`, forma: FORMAS[id] || { grosor: .12, borde: .35, medio: [0, 0, 300], giro: 1, retraso: 0 } };
  });
  /* En la repisa van de izquierda a derecha, como estaban en la pila, para no cruzarse */
  paquetes.map((p) => [parseFloat(getComputedStyle(p.boton).left), p.puesto.closest("li")]).sort((a, b) => a[0] - b[0]).forEach(([, li]) => repisa.append(li));
  llegada.inert = true;

  function rendirse() {
    raiz.classList.remove("con3d");
    texto.style.cssText = "";
    texto.inert = false;
  }

  /* ---------- Sombreadores ---------- */
  const VERTICE = `#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 uv;
  uniform mat3 giro; uniform vec3 centro; uniform vec3 escala; uniform vec2 pantalla; uniform float camara;
  out vec3 vN; out vec2 vUv; out vec3 vP; out float vDorso;
  void main(){
    vec3 p = giro * (pos * escala) + centro;
    vN = giro * nor; vUv = uv; vP = p; vDorso = nor.z < 0. ? 1. : 0.;
    float w = camara - p.z, n = 100., f = 4000.;
    gl_Position = vec4(p.xy * camara * 2. / pantalla, (f+n)/(f-n)*w - 2.*f*n/(f-n), w);
  }`;
  const PAQUETE = `#version 300 es
  precision highp float;
  in vec3 vN; in vec2 vUv; in vec3 vP; in float vDorso;
  uniform sampler2D foto; uniform float camara; out vec4 color;
  void main(){
    vec4 t = texture(foto, vUv);
    if (t.a < .04) discard;
    vec3 c = t.rgb / t.a;
    vec3 N = normalize(vN);
    if (vDorso > .5) { /* canto trasero: solo el color del empaque */
      vec4 b = textureLod(foto, vUv, 6.);
      c = b.rgb / max(b.a, .01);
    }
    vec3 L = normalize(vec3(-.38, .5, .78)), V = normalize(vec3(0., 0., camara) - vP);
    float d = dot(N, L);
    c *= clamp(.58 + .54 * d, .34, 1.12);
    c += .3 * pow(max(dot(N, normalize(L + V)), 0.), 46.) * (1. - smoothstep(.985, 1., N.z));
    color = vec4(c, t.a);
  }`;
  const SOMBRA = `#version 300 es
  precision highp float;
  in vec2 vUv; uniform sampler2D foto; uniform float fuerza; out vec4 color;
  void main(){
    float a = (textureLod(foto, vUv, 4.).a + textureLod(foto, vUv, 5.).a) * .5;
    color = vec4(.32, .06, .1, a * a * fuerza);
  }`;

  function programa(fs) {
    const pr = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || "WebGL");
    const u = {};
    for (const n of ["giro", "centro", "escala", "pantalla", "camara", "foto", "fuerza"]) u[n] = gl.getUniformLocation(pr, n);
    return { pr, u };
  }

  function malla(vertices, indices) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    [[3, 0], [3, 12], [2, 24]].forEach(([n, o], k) => {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, n, gl.FLOAT, false, 32, o);
    });
    gl.bindVertexArray(null);
    return { vao, n: indices.length };
  }

  /* Infla la silueta: la altura crece con la distancia al borde del empaque */
  function inflar(img, { grosor, borde }) {
    const N = 72, asp = img.height / img.width;
    const nx = asp > 1 ? Math.round(N / asp) : N, ny = asp > 1 ? N : Math.round(N * asp);
    const w = nx + 1, h = ny + 1, paso = 1 / nx;
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const cx = c.getContext("2d", { willReadFrequently: true });
    cx.drawImage(img, 0, 0, w, h);
    const px = cx.getImageData(0, 0, w, h).data;
    const D = new Float32Array(w * h);
    const en = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[y * w + x]);
    for (let i = 0; i < D.length; i++) D[i] = px[i * 4 + 3] > 127 ? 1e3 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (D[y * w + x])
      D[y * w + x] = Math.min(D[y * w + x], en(x - 1, y) + 1, en(x, y - 1) + 1, en(x - 1, y - 1) + 1.41, en(x + 1, y - 1) + 1.41);
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (D[y * w + x])
      D[y * w + x] = Math.min(D[y * w + x], en(x + 1, y) + 1, en(x, y + 1) + 1, en(x + 1, y + 1) + 1.41, en(x - 1, y + 1) + 1.41);
    let Z = D.map((d) => {
      const t = Math.min(Math.max(d - 1, 0) * paso / borde, 1);
      return grosor * (1 - (1 - t) ** 2.4);
    });
    for (let k = 0; k < 4; k++) { /* suaviza las aristas */
      const S = Z.slice();
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (D[y * w + x] > 1) {
        const i = y * w + x;
        S[i] = (Z[i] * 4 + Z[i - 1] + Z[i + 1] + Z[i - w] + Z[i + w]) / 8;
      }
      Z = S;
    }
    const alto = (x, y) => Z[Math.min(Math.max(y, 0), ny) * w + Math.min(Math.max(x, 0), nx)];
    const v = [], ind = [];
    for (const lado of [1, -1]) {
      const base = v.length / 8;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const gx = (alto(x + 1, y) - alto(x - 1, y)) / (2 * paso), gy = (alto(x, y + 1) - alto(x, y - 1)) / (2 * paso);
        const l = Math.hypot(gx, gy, 1);
        v.push(x / nx - .5, (.5 - y / ny) * asp, lado * alto(x, y), -gx / l, gy / l, lado / l,
          (x / nx + MARGEN) / (1 + 2 * MARGEN), (y / ny + MARGEN) / (1 + 2 * MARGEN));
      }
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const a = base + y * w + x;
        ind.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    }
    return malla(v, ind);
  }

  function textura(img) {
    const mx = Math.round(img.width * MARGEN), my = Math.round(img.height * MARGEN);
    const c = Object.assign(document.createElement("canvas"), { width: img.width + 2 * mx, height: img.height + 2 * my });
    c.getContext("2d").drawImage(img, mx, my);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const af = gl.getExtension("EXT_texture_filter_anisotropic");
    if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }

  async function cargar(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url);
    const enlace = URL.createObjectURL(await r.blob());
    const img = new Image();
    img.src = enlace;
    await img.decode();
    URL.revokeObjectURL(enlace);
    return img;
  }

  /* ---------- Posiciones ---------- */
  let W = 0, H = 0;
  function lugar(el) {
    let x = 0, y = 0;
    for (let e = el; e && e !== fija; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }
  function medir() {
    W = fija.clientWidth; H = fija.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    lienzo.width = Math.round(W * dpr);
    lienzo.height = Math.round(H * dpr);
    for (const p of paquetes) {
      const s = lugar(p.boton), e = lugar(p.puesto);
      const alto = s.w * p.asp;
      const z = p.i * 75, k = (CAMARA - z) / CAMARA;
      p.ini = { x: (s.x + s.w / 2 - W / 2) * k, y: (H / 2 - s.y - alto / 2) * k, z, w: s.w * k, r: -parseFloat(getComputedStyle(p.boton).rotate) * Math.PI / 180 || 0 };
      const w = Math.min(e.w * .86, (e.h - 12) / p.asp);
      p.fin = { x: e.x + e.w / 2 - W / 2, y: H / 2 - (e.y + e.h) + w * p.asp / 2, z: 0, w };
      /* El sello va en la esquina superior derecha del empaque ya parado */
      p.nuevo.style.left = `${e.w / 2 + w / 2}px`;
      p.nuevo.style.top = `${e.h - w * p.asp}px`;
    }
  }

  const tope = (v) => Math.min(Math.max(v, 0), 1);
  const suave = (a, b, v) => { const t = tope((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const bezier = (a, m, b, t) => { const c = 2 * m - (a + b) / 2; return (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b; };

  function pose(p, avance, ms) {
    const { medio, giro, retraso } = p.forma;
    const t = suave(retraso, retraso + .68, avance);
    const cae = 1 - tope((ms - p.i * 80) / 850), c = cae ** 4;
    const estrecho = Math.min(W / 1100, 1);
    const q = {
      x: bezier(p.ini.x, medio[0] * W, p.fin.x, t),
      y: bezier(p.ini.y, medio[1] * H, p.fin.y, t) + c * H * .9,
      z: bezier(p.ini.z, medio[2], p.fin.z, t),
      w: bezier(p.ini.w, (p.ini.w + p.fin.w) / 2 * (.8 + .2 * estrecho), p.fin.w, t),
      rx: Math.sin(Math.PI * t) * .3 * giro + c * 1.1,
      ry: giro * .95 * Math.sin(2 * Math.PI * t),
      rz: p.ini.r * (1 - t) + c * .3,
      sombra: .5 * (1 - .85 * suave(.75, 1, t))
    };
    return q;
  }

  function matriz(rx, ry, rz) { /* Rz * Rx * Ry, por columnas */
    const [a, b] = [Math.cos(rx), Math.sin(rx)], [c, d] = [Math.cos(ry), Math.sin(ry)], [e, f] = [Math.cos(rz), Math.sin(rz)];
    return [e * c - f * b * d, f * c + e * b * d, -a * d, -f * a, e * a, b, e * d + f * b * c, f * d - e * b * c, a * c];
  }

  /* ---------- Dibujo ---------- */
  let pPaquete, pSombra, cuadro;
  function dibujar(avance, ms) {
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.clearColor(...FONDO, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    for (const p of paquetes) p.q = pose(p, avance, ms);
    for (const p of [...paquetes].sort((a, b) => a.q.z - b.q.z)) {
      const q = p.q;
      gl.bindTexture(gl.TEXTURE_2D, p.tex);

      gl.useProgram(pSombra.pr);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      const plano = Math.max(Math.abs(Math.cos(q.ry)), .3);
      gl.uniformMatrix3fv(pSombra.u.giro, false, matriz(0, 0, q.rz));
      gl.uniform3f(pSombra.u.centro, q.x + q.w * .03, q.y - q.w * .07, q.z - 45);
      gl.uniform3f(pSombra.u.escala, q.w * plano * (1 + 2 * MARGEN), q.w * p.asp * Math.cos(q.rx) * (1 + 2 * MARGEN), 1);
      gl.uniform2f(pSombra.u.pantalla, W, H);
      gl.uniform1f(pSombra.u.camara, CAMARA);
      gl.uniform1f(pSombra.u.fuerza, q.sombra);
      gl.bindVertexArray(cuadro.vao);
      gl.drawElements(gl.TRIANGLES, cuadro.n, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      gl.useProgram(pPaquete.pr);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.uniformMatrix3fv(pPaquete.u.giro, false, matriz(q.rx, q.ry, q.rz));
      gl.uniform3f(pPaquete.u.centro, q.x, q.y, q.z);
      gl.uniform3f(pPaquete.u.escala, q.w, q.w, q.w);
      gl.uniform2f(pPaquete.u.pantalla, W, H);
      gl.uniform1f(pPaquete.u.camara, CAMARA);
      gl.bindVertexArray(p.malla.vao);
      gl.drawElements(gl.TRIANGLES, p.malla.n, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }

    const sale = suave(.03, .24, avance), entra = suave(.72, .86, avance);
    texto.style.opacity = 1 - sale;
    texto.style.transform = `translateY(${-28 * sale}px)`;
    texto.inert = sale > .6;
    llegada.style.opacity = entra;
    llegada.inert = entra < .6;
    llegada.classList.toggle("lista", avance > .84);
  }

  /* ---------- Bucle: solo corre con la portada a la vista ---------- */
  let visible = false, cuadroId = 0, actual = 0, antes = 0, inicio = 0, sucio = true, activo = true;
  const meta = () => tope(-portada.getBoundingClientRect().top / Math.max(portada.offsetHeight - fija.offsetHeight, 1));
  function paso(ahora) {
    cuadroId = 0;
    if (!visible || !activo) return;
    if (!inicio) { inicio = ahora; actual = meta(); }
    const dt = Math.min(ahora - antes, 50);
    antes = ahora;
    const m = meta(), ms = ahora - inicio;
    if (Math.abs(m - actual) > .0004) { actual += (m - actual) * (1 - Math.exp(-dt / 90)); sucio = true; }
    if (sucio || ms < 1400) { dibujar(actual, ms); sucio = false; }
    cuadroId = requestAnimationFrame(paso);
  }
  const arrancar = () => { if (!cuadroId) cuadroId = requestAnimationFrame(paso); };

  /* ---------- Tocar un empaque abre su ficha ---------- */
  function debajo(e) {
    if (!activo || !paquetes[0].q) return null;
    const r = fija.getBoundingClientRect();
    const x = e.clientX - r.left - W / 2, y = H / 2 - (e.clientY - r.top);
    return [...paquetes].sort((a, b) => b.q.z - a.q.z).find(({ q, asp }) => {
      const k = CAMARA / (CAMARA - q.z), dx = x - q.x * k, dy = y - q.y * k;
      const c = Math.cos(-q.rz), s = Math.sin(-q.rz);
      return Math.abs(dx * c - dy * s) < q.w * k * Math.max(Math.abs(Math.cos(q.ry)), .25) / 2 && Math.abs(dx * s + dy * c) < q.w * k * asp / 2;
    });
  }
  const libre = (e) => !e.target.closest("a, button, h1, p");
  fija.addEventListener("click", (e) => { if (libre(e)) debajo(e)?.boton.click(); });
  fija.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") fija.style.cursor = libre(e) && debajo(e) ? "pointer" : "";
  });

  async function empezar() {
    pPaquete = programa(PAQUETE);
    pSombra = programa(SOMBRA);
    cuadro = malla([-.5, .5, 0, 0, 0, 1, 0, 0, .5, .5, 0, 0, 0, 1, 1, 0, -.5, -.5, 0, 0, 0, 1, 0, 1, .5, -.5, 0, 0, 0, 1, 1, 1], [0, 2, 1, 1, 2, 3]);
    await Promise.all(paquetes.map(async (p) => {
      const img = await cargar(p.foto);
      p.asp = img.height / img.width;
      p.malla = inflar(img, p.forma);
      p.tex = textura(img);
    }));
    await document.fonts.ready;
    medir();
    new ResizeObserver(() => { medir(); sucio = true; if (visible && activo) dibujar(actual, performance.now() - inicio); }).observe(fija);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) arrancar(); }).observe(portada);
  }

  function apagar() { activo = false; rendirse(); }
  lienzo.addEventListener("webglcontextlost", apagar);
  calma.addEventListener("change", (e) => { if (e.matches) apagar(); });
  empezar().catch(apagar);
})();
