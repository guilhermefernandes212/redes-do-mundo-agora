"""Baixa cada script externo de index.html e confere o hash com o atributo integrity.

Garante que o arquivo no CDN ainda é o mesmo que foi testado. Só acessa os
endereços que já estão em index.html.
"""
import base64
import hashlib
import re
import sys
import urllib.request
from pathlib import Path

html = Path(sys.argv[1] if len(sys.argv) > 1 else "index.html").read_text(encoding="utf-8")
falhas = 0
for tag in re.findall(r"<script\b[^>]*\bsrc=\"https://[^\"]+\"[^>]*>", html):
    src = re.search(r'src="([^"]+)"', tag).group(1)
    integ = re.search(r'integrity="(sha(384|512))-([^"]+)"', tag)
    if not integ:
        print("SEM SRI:", src)
        falhas += 1
        continue
    alg, esperado = integ.group(1), integ.group(3)
    req = urllib.request.Request(src, headers={"User-Agent": "verificar-sri"})
    with urllib.request.urlopen(req, timeout=30) as r:
        dados = r.read()
    obtido = base64.b64encode(hashlib.new(alg, dados).digest()).decode()
    ok = obtido == esperado
    falhas += not ok
    print("OK " if ok else "DIFERENTE ", src, f"({len(dados)} bytes)")
sys.exit(1 if falhas else 0)
