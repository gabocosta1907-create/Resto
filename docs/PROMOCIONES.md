# Módulo Promociones

Spec completo: https://claude.ai/artifact/SzjvQ3y1HVNHFNc8zsGbb7

Etapa 1, más la foto de un producto de la promo (subir una foto propia es la etapa 2). El comercio combina productos que ya están en su carta con **un precio por el conjunto**. Los precios individuales no cambian y no hay precio tachado. Título y texto son opcionales.

## Piezas
- `src/promos.js`: reglas y rutas. `src/worker.js` solo las conecta.
- `public/js/promos.js` + `public/css/promos.css`: popup; `hojas.js` los carga solo si hay promos o una vista previa.
- `public/js/herramienta-promos.js`: panel del backoffice.
- `agente/`: check «Promociones» en cada carta de Comercios. Este worker se despliega aparte (ver `agente/README.md`) y **después** de Resto.

## Datos (KV `ESTADO`)
- `prm:<slug>` `{on}`: permiso del módulo. Apagado por defecto. Lo cambia el operador de la carta o el administrador con `POST /api/equipo/promos {slug,on}`. Apagar oculta, no borra.
- `pr:<slug>` `{v,promos,borradores,hist}`: aparte de `cv:` y `est:`, así republicar o deshacer la carta no toca las promos.
- `prs:<slug>:<v>`: copia de `pr:` por versión, 10 min. Evita pisar cambios seguidos cuando KV devuelve una copia vieja.
- `prv:<token>`: vista previa, 24 h.

## Reglas
- `GET /api/estado/<slug>` entrega solo promos activas y en fecha (Buenos Aires, reloj del servidor).
- Si un producto está suspendido, quitado, sin esa versión o en una categoría oculta, la promo entera no se muestra (lo resuelve `hojas.js` con la carta ya armada).
- Con pedido desde el celular activo no se muestran promos, hasta que Gratto las pueda tomar.
- Popup: a los 10 s de abrir la página, una vez por visita. Espera si el cliente está leyendo una ficha.
- «Ver promo» aparece en los productos de una promo combinada, no cuando la promo es un solo producto.
- Acceso fijo: botón «Promo» al comienzo de la barra de categorías, solo si hay promos para mostrar.
- `foto` guarda el `id` de un producto de la promo que tenga foto, nunca una dirección. Si la foto no carga, el popup queda sin foto.
- Topes: 10 guardadas, 5 activas, 8 productos por promo.

## Pruebas
- `node tests/promos_api.mjs`
- `node tests/promos_playwright.mjs` (instrucciones en el archivo; solo contra un servidor local).
