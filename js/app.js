(() => {
  const $ = (id) => document.getElementById(id);
  const catalogo = window.CATALOGO;
  const todos = catalogo.flatMap((c) => c.productos);
  const porId = new Map(todos.map((p) => [p.id, p]));
  const foto = (p) => `img/productos/${p.id}.webp`;
  const limpio = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const whatsapp = (texto) => `https://wa.me/${window.WHATSAPP}?text=${encodeURIComponent(texto)}`;

  function crear(tag, props = {}, ...hijos) {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...hijos);
    return el;
  }

  function imagen(p, alt, carga = "lazy") {
    const img = crear("img", { alt, loading: carga, decoding: "async" });
    img.addEventListener("error", () => img.replaceWith(crear("span", { className: "sin-foto", textContent: "Foto pendiente" })));
    img.src = foto(p);
    return img;
  }

  function botonFicha(p, clase, ...hijos) {
    const b = crear("button", { type: "button", className: clase }, ...hijos);
    b.addEventListener("click", () => abrir(p));
    return b;
  }

  $("pedir-general").href = whatsapp("Hola, Mochi Express. Quiero hacer un pedido.");

  /* Portada */
  ["shin-ramyun", "leche-banana", "buldak-original", "buldak-carbonara"].forEach((id) => {
    const p = porId.get(id);
    if (!p) return;
    const b = botonFicha(p, `paquete ${id}`, imagen(p, "", "eager"));
    b.setAttribute("aria-label", `Ver ${p.nombre}`);
    $("pila").append(b);
  });

  /* Recién llegados */
  todos.filter((p) => p.nuevo).forEach((p) => {
    $("nuevos").append(crear("li", {}, botonFicha(p, "nuevo", imagen(p, ""),
      crear("span", { className: "nombre", textContent: p.nombre }),
      crear("span", { className: "precio", textContent: p.precio }))));
  });
  if (!$("nuevos").children.length) document.querySelector(".nuevos").hidden = true;

  /* Estantes */
  const estantes = catalogo.map((c) => {
    const lista = crear("ul", { className: "estante" });
    const items = c.productos.map((p) => {
      const boton = botonFicha(p, "producto",
        crear("span", { className: "puesto" }, imagen(p, "")),
        crear("span", { className: "etiqueta", textContent: p.precio }),
        crear("span", { className: "nombre", textContent: p.nombre }));
      if (p.unidad) boton.append(crear("span", { className: "unidad", textContent: p.unidad }));
      const li = crear("li", {}, boton);
      if (p.agotado) {
        li.className = "agotado";
        boton.append(crear("span", { className: "aviso", textContent: "Agotado" }));
      }
      lista.append(li);
      return { li, clave: limpio(`${p.nombre} ${p.marca} ${c.nombre}`) };
    });
    const titulo = crear("h2", { id: `t-${c.id}`, textContent: c.nombre });
    const seccion = crear("section", { id: c.id }, crear("div", { className: "titulo" }, titulo, crear("p", { textContent: c.texto })), lista);
    seccion.setAttribute("aria-labelledby", titulo.id);
    $("estantes").append(seccion);
    const enlace = crear("a", { href: `#${c.id}`, textContent: c.nombre });
    $("pestanas").append(enlace);
    return { seccion, items, enlace };
  });

  /* Categoría visible */
  const observador = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      const { enlace } = estantes.find((s) => s.seccion === e.target);
      if (e.isIntersecting) enlace.setAttribute("aria-current", "true");
      else enlace.removeAttribute("aria-current");
    }
  }, { rootMargin: "-30% 0px -69% 0px" });
  estantes.forEach((s) => observador.observe(s.seccion));

  /* Búsqueda */
  function filtrar() {
    const palabras = limpio($("q").value).split(/\s+/).filter(Boolean);
    let total = 0;
    for (const s of estantes) {
      let n = 0;
      for (const it of s.items) {
        const ok = palabras.every((w) => it.clave.includes(w));
        it.li.hidden = !ok;
        if (ok) n++;
      }
      s.seccion.hidden = s.enlace.hidden = n === 0;
      total += n;
    }
    $("catalogo").classList.toggle("buscando", palabras.length > 0);
    $("vacio").hidden = total > 0;
    $("estado").textContent = palabras.length ? (total === 1 ? "1 producto" : `${total} productos`) : "";
  }
  $("q").addEventListener("input", () => {
    filtrar();
    const top = $("catalogo").getBoundingClientRect().top;
    if (top < 0) $("catalogo").scrollIntoView({ behavior: "instant" });
  });
  $("limpiar").addEventListener("click", () => { $("q").value = ""; filtrar(); $("q").focus(); });

  /* Ficha: cada producto tiene su enlace, por ejemplo #producto/shin-ramyun */
  const ficha = $("ficha");
  function abrir(p) {
    const img = imagen(p, p.nombre, "eager");
    img.id = "f-foto";
    ficha.querySelector(".f-foto").replaceChildren(img);
    $("f-marca").textContent = p.marca === p.nombre.slice(0, p.marca.length) ? "" : p.marca;
    $("f-nombre").textContent = p.nombre;
    $("f-precio").textContent = p.precio;
    $("f-unidad").textContent = p.unidad || "";
    $("f-nota").textContent = [p.agotado && "Agotado por ahora.", p.nota].filter(Boolean).join(" ");
    $("f-accion").textContent = p.agotado ? "Preguntar cuándo llega" : "Pedir por WhatsApp";
    $("f-pedir").href = whatsapp(p.agotado
      ? `Hola, Mochi Express. ¿Cuándo vuelve a llegar ${p.nombre}?`
      : `Hola, Mochi Express. Quiero pedir ${p.nombre} (${[p.precio, p.unidad].filter(Boolean).join(" ")}).`);
    if (!ficha.open) ficha.showModal();
    history.replaceState(null, "", `#producto/${p.id}`);
  }
  $("cerrar").addEventListener("click", () => ficha.close());
  ficha.addEventListener("click", (e) => { if (e.target === ficha) ficha.close(); });
  ficha.addEventListener("close", () => history.replaceState(null, "", location.pathname + location.search));

  function desdeEnlace() {
    const p = porId.get(location.hash.replace("#producto/", ""));
    if (p) abrir(p);
    else if (catalogo.some((c) => `#${c.id}` === location.hash)) document.querySelector(location.hash).scrollIntoView();
  }
  addEventListener("hashchange", desdeEnlace);
  desdeEnlace();
})();
