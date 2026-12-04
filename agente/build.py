#!/usr/bin/env python3
"""Arma el worker 'agente-cartas' (agente.marianacaci.com) a partir de index.html + servidor.js.
Uso: python3 agente/build.py  ->  agente/dist/worker.js  (un solo módulo, la página va embebida como string)."""
import json, pathlib
d = pathlib.Path(__file__).parent
html = (d / 'index.html').read_text(encoding='utf-8')
srv = (d / 'servidor.js').read_text(encoding='utf-8')
(d / 'dist').mkdir(exist_ok=True)
(d / 'dist' / 'worker.js').write_text('const HTML = ' + json.dumps(html, ensure_ascii=False) + srv, encoding='utf-8')
print('ok', (d / 'dist' / 'worker.js').stat().st_size, 'bytes')
