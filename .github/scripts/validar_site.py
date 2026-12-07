"""Verificações antes de publicar. Só usa a biblioteca padrão do Python.

Uso: python .github/scripts/validar_site.py [pasta]
Sai com código 1 se encontrar um erro. Avisos não bloqueiam.
"""
import json
import math
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

RAIZ = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
erros, avisos = [], []


def erro(msg):
    erros.append(msg)


def aviso(msg):
    avisos.append(msg)


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


# 1. cabos.json
def validar_cabos():
    caminho = RAIZ / "cabos.json"
    if not caminho.exists():
        return erro("cabos.json não existe")
    if caminho.stat().st_size > 5_000_000:
        erro("cabos.json passou de 5 MB (o site recusa arquivos maiores)")
    try:
        d = json.loads(caminho.read_text(encoding="utf-8"))
    except (ValueError, UnicodeDecodeError) as e:
        return erro(f"cabos.json não é JSON válido: {e}")
    if not isinstance(d, dict) or not isinstance(d.get("c"), list) or not isinstance(d.get("p"), list):
        return erro("cabos.json precisa ter as listas 'c' (cabos) e 'p' (estações)")
    nomes, ruins = {}, 0
    for i, c in enumerate(d["c"]):
        if not (isinstance(c, list) and len(c) == 2 and isinstance(c[0], str) and c[0].strip() and isinstance(c[1], list)):
            erro(f"cabo #{i}: formato inválido")
            continue
        if len(c[0]) > 120:
            aviso(f"cabo #{i}: nome com mais de 120 caracteres será cortado")
        nomes[c[0].strip()] = nomes.get(c[0].strip(), 0) + 1
        if not c[1]:
            aviso(f"cabo '{c[0]}': sem trechos")
        for fl in c[1]:
            if not isinstance(fl, list) or len(fl) < 4 or len(fl) % 2:
                ruins += 1
                continue
            for k in range(0, len(fl), 2):
                lon, lat = fl[k], fl[k + 1]
                if not (num(lon) and num(lat) and -180 <= lon <= 180 and -90 <= lat <= 90):
                    ruins += 1
                    break
    if ruins:
        erro(f"{ruins} trechos de cabo com coordenadas inválidas ou vazias")
    dup = [n for n, q in nomes.items() if q > 1]
    if dup:
        aviso(f"{len(dup)} nomes de cabo repetidos (o site junta os trechos): {dup[:5]}")
    p = d["p"]
    if len(p) % 2:
        erro("lista de estações com número ímpar de valores")
    pares, ruins_p = set(), 0
    for k in range(0, len(p) - 1, 2):
        lon, lat = p[k], p[k + 1]
        if not (num(lon) and num(lat) and -180 <= lon <= 180 and -90 <= lat <= 90):
            ruins_p += 1
        pares.add((lon, lat) if num(lon) and num(lat) else None)
    if ruins_p:
        erro(f"{ruins_p} estações com coordenadas inválidas")
    if len(pares) < len(p) // 2:
        aviso(f"{len(p) // 2 - len(pares)} estações repetidas (o site remove as cópias)")
    if not nomes:
        erro("nenhum cabo em cabos.json")
    print(f"cabos.json: {len(d['c'])} cabos, {len(p) // 2} estações")


# 2. index.html: CSP, SRI, nada inline
class Leitor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts, self.links, self.metas = [], [], []
        self.inline_script = self.inline_style = 0
        self.handlers, self.style_attr, self.blank_sem_noopener = [], 0, 0
        self._em_script = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for nome in a:
            if nome.startswith("on"):
                self.handlers.append(f"<{tag} {nome}>")
        if "style" in a:
            self.style_attr += 1
        if tag == "script":
            self.scripts.append(a)
            self._em_script = "src" not in a
        elif tag == "style":
            self.inline_style += 1
        elif tag == "link":
            self.links.append(a)
        elif tag == "meta":
            self.metas.append(a)
        elif tag == "a" and a.get("target") == "_blank" and "noopener" not in (a.get("rel") or ""):
            self.blank_sem_noopener += 1

    def handle_endtag(self, tag):
        if tag == "script":
            self._em_script = False

    def handle_data(self, data):
        if self._em_script and data.strip():
            self.inline_script += 1


def validar_html():
    html = (RAIZ / "index.html").read_text(encoding="utf-8")
    h = Leitor()
    h.feed(html)
    if h.inline_script:
        erro("index.html tem <script> inline (a CSP bloqueia)")
    if h.inline_style:
        erro("index.html tem <style> inline (a CSP bloqueia)")
    if h.style_attr:
        erro(f"index.html tem {h.style_attr} atributos style= (a CSP bloqueia)")
    if h.handlers:
        erro(f"index.html tem manipuladores inline: {h.handlers}")
    if h.blank_sem_noopener:
        erro("link com target=_blank sem rel=noopener")
    csp = [m for m in h.metas if (m.get("http-equiv") or "").lower() == "content-security-policy"]
    if not csp:
        erro("falta a meta Content-Security-Policy")
    else:
        pol = csp[0].get("content", "")
        for proibido in ("'unsafe-inline'", "'unsafe-eval'", "*"):
            if re.search(r"(^|\s)" + re.escape(proibido) + r"(\s|;|$)", pol):
                erro(f"CSP contém {proibido}")
        for diretiva in ("default-src", "script-src", "object-src", "base-uri"):
            if diretiva not in pol:
                erro(f"CSP sem {diretiva}")
    for s in h.scripts:
        src = s.get("src", "")
        if src.startswith(("http://", "https://", "//")):
            if not s.get("integrity", "").startswith(("sha384-", "sha512-")):
                erro(f"script externo sem SRI: {src}")
            if s.get("crossorigin") != "anonymous":
                erro(f"script externo sem crossorigin=anonymous: {src}")
            if re.search(r"@latest|/latest/", src):
                erro(f"script externo sem versão fixa: {src}")
    print(f"index.html: {len(h.scripts)} scripts, CSP {'ok' if csp else 'ausente'}")


# 3. Código: nada de http://, eval ou HTML montado com strings
PERIGOSOS = {
    r"\beval\s*\(": "eval()",
    r"\bnew\s+Function\s*\(": "new Function()",
    r"\.innerHTML\s*=": "innerHTML",
    r"\.outerHTML\s*=": "outerHTML",
    r"insertAdjacentHTML": "insertAdjacentHTML",
    r"document\.write": "document.write",
    r"set(Timeout|Interval)\s*\(\s*['\"`]": "setTimeout/setInterval com texto",
}


def validar_codigo():
    for nome in ("index.html", "app.js", "dados.js", "style.css"):
        texto = (RAIZ / nome).read_text(encoding="utf-8")
        for m in re.finditer(r"http://[^\s\"')]+", texto):
            if not m.group(0).startswith("http://www.w3.org/"):
                erro(f"{nome}: endereço sem HTTPS: {m.group(0)}")
    js = (RAIZ / "app.js").read_text(encoding="utf-8")
    for padrao, rotulo in PERIGOSOS.items():
        if re.search(padrao, js):
            erro(f"app.js usa {rotulo}")


for etapa in (validar_cabos, validar_html, validar_codigo):
    try:
        etapa()
    except FileNotFoundError as e:
        erro(f"arquivo ausente: {e.filename}")

for a in avisos:
    print("AVISO:", a)
for e in erros:
    print("ERRO:", e)
print(f"{len(erros)} erros, {len(avisos)} avisos")
sys.exit(1 if erros else 0)
