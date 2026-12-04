# Agente de cartas (worker `agente-cartas`, agente.marianacaci.com)

Estaba desplegado sin repo. Esta carpeta es su fuente (recuperada del worker en producción el 2026-12-03).

- `index.html`: la mesa de trabajo (todo el cliente).
- `servidor.js`: el worker (proxy a Resto, lectura de imágenes con IA, etc.).
- `build.py`: genera `dist/worker.js` (un módulo). Bindings (no están en el repo): `ACCESO`, `ANTHROPIC_API_KEY`, `RESTO_TOKEN` (secretos) y `RESTO` (service → resto-dev).
- Despliegue: subir `dist/worker.js` conservando los bindings (`keep_bindings`). No lo despliega Workers Builds.
