# Mochi Express

Catálogo web de [Mochi Express](https://www.instagram.com/mochi_express/). HTML, CSS y JavaScript sin instalación ni compilación.

## Cambiar productos y precios

Edita `js/productos.js`. Las instrucciones están al inicio del archivo. La foto de cada producto va en `img/productos/` con el mismo `id` y formato `.webp`, idealmente con fondo transparente.

Cada producto tiene su propio enlace para compartir: `#producto/shin-ramyun`.

## Verlo en tu computadora

Abre `index.html` en el navegador.

## Licencias

Las fuentes Bagel Fat One y Figtree usan la licencia SIL Open Font License (ver `fonts/`). Los iconos son de Phosphor Icons (MIT).

## Portada 3D

`js/portada3d.js` convierte las fotos de la portada en empaques con volumen que se mueven al bajar. Si el navegador no tiene WebGL2, si la persona pidió menos movimiento o si abres el archivo sin servidor, se ve la portada normal. Para probarla en tu computadora: `python3 -m http.server` y abre `http://localhost:8000`.

## Fondos 3D de Ramen y Bebidas

`js/fondos3d.js` mueve con el scroll dos escenas que van detrás de los productos:

- **Ramen:** el plato se arma paso a paso. Son 80 imágenes ya renderizadas en `img/ramen3d/`. Salen de `herramientas/ramen3d.py`, una escena de Blender que se puede volver a generar si se quiere cambiar algo del plato.
- **Bebidas:** dos botellas que brindan, hechas con la foto `img/productos/soju.webp`. Si se cambia esa foto, cambian también las botellas. Usa [Three.js](https://threejs.org) 0.180 (licencia MIT, en `js/three/`).

Todo se descarga solo al acercarse a esas secciones. Si el navegador no puede mostrarlo o la persona pidió menos movimiento, el catálogo se ve sin fondos.
