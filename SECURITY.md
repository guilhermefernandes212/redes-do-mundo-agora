# Segurança — Redes do Mundo Agora

Este documento registra a auditoria de segurança feita em 7 de dezembro de 2026, o que foi corrigido, o que ficou pendente e como manter o site seguro. **Ele não afirma que o site está 100% seguro:** descreve as medidas aplicadas, as evidências dos testes e os limites que continuam existindo.

## Como relatar um problema

Abra uma issue privada pelo recurso **Security → Report a vulnerability** deste repositório. Não publique detalhes de uma falha em issue aberta antes da correção.

## Escopo

| Incluído | Fora do escopo |
|---|---|
| `index.html`, `app.js`, `dados.js`, `style.css`, `cabos.json` | Infraestrutura do GitHub Pages, do cdnjs e do Google Fonts |
| Carregamento de dependências externas | Segurança do navegador e do sistema do visitante |
| Configuração do GitHub Pages e do GitHub Actions | DNS e Cloudflare do domínio `guilhermefernandes.dev` |

O site é **estático**: não tem servidor próprio, banco de dados, login, formulário, cookies, parâmetros de URL nem entrada de texto do visitante. Isso reduz bastante a superfície de ataque.

## Escala de gravidade

- **CRÍTICO:** derruba o site ou permite controle do conteúdo.
- **ALTO:** permite executar código de terceiros ou vazar dados.
- **MÉDIO:** falta de uma defesa importante, sem exploração direta conhecida.
- **BAIXO:** endurecimento recomendado, com risco pequeno.
- **INFORMATIVO:** observação, sem risco direto.

Cada achado também é classificado como **confirmado** (verificado com teste), **potencial** (depende de outro problema acontecer antes) ou **precisa de teste** (não deu para verificar aqui).

## Achados e correções

| # | Achado | Gravidade | Tipo | Situação |
|---|---|---|---|---|
| 1 | O endereço `github.io` redirecionava (301) para `redes.guilhermefernandes.dev`, que não tem registro DNS. O site estava fora do ar para todos. | CRÍTICO (disponibilidade) | Confirmado com `curl` e `nslookup` | **Corrigido:** domínio próprio removido até o DNS existir |
| 2 | Three.js carregado do cdnjs sem SRI. Se o CDN fosse comprometido, o código alterado rodaria no site. | MÉDIO | Potencial | **Corrigido:** `integrity` sha512 + `crossorigin="anonymous"`, hash conferido no CI |
| 3 | Sem Content Security Policy. Qualquer XSS futuro rodaria sem barreira. | MÉDIO | Confirmado (ausência) | **Corrigido:** CSP por meta tag, sem `unsafe-inline` e sem `unsafe-eval` |
| 4 | JavaScript e CSS inline, o que impedia uma CSP rígida | BAIXO | Confirmado | **Corrigido:** movidos para `app.js`, `dados.js` e `style.css` |
| 5 | 4 usos de `innerHTML`, todos com texto fixo (sem dado externo) | BAIXO | Potencial | **Corrigido:** trocados por `textContent` e `createElement` |
| 6 | `cabos.json` usado sem validação. Um arquivo corrompido quebraria o globo sem aviso claro. | BAIXO | Potencial | **Corrigido:** validação de tipos, faixas de lat/lon, nulos, listas vazias, duplicados e tamanho |
| 7 | `fetch` sem tempo limite e aceitando redirecionamento | BAIXO | Potencial | **Corrigido:** 15 s de limite, `redirect: 'error'`, checagem de `content-type` |
| 8 | Sem tratamento de erro global nem de perda do contexto WebGL | BAIXO | Confirmado | **Corrigido:** monitor local de erros e aviso na tela |
| 9 | Link externo sem `rel="noreferrer"` | INFORMATIVO | Confirmado | **Corrigido** |
| 10 | HTTPS não era obrigatório nas configurações do Pages | BAIXO | Confirmado (`https_enforced: false`) | **Corrigido:** HTTPS obrigatório ativado |
| 11 | Publicação enviava o repositório inteiro, inclusive README e arquivos de trabalho | INFORMATIVO | Confirmado | **Corrigido:** o workflow publica só os 6 arquivos do site |
| 12 | Three.js r128 é de 2021 e não recebe mais correções | BAIXO | Confirmado | **Pendente** (ver abaixo) |
| 13 | Google Fonts não permite SRI (o CSS muda por navegador) | INFORMATIVO | Confirmado | **Aceito:** restrito pela CSP a `fonts.googleapis.com` e `fonts.gstatic.com` |

Não foram encontrados: `eval`, `new Function`, `document.write`, uso de parâmetros de URL, armazenamento local, cookies, chamadas a APIs de terceiros, conteúdo misto (`http://`) ou segredos no código.

## Cabeçalhos HTTP: o que o GitHub Pages permite

O GitHub Pages **não permite definir cabeçalhos HTTP próprios**. Por isso:

| Cabeçalho | Situação |
|---|---|
| `Strict-Transport-Security` | Enviado pelo GitHub em `*.github.io` (`max-age=31556952`, conferido com `curl -I` após a publicação). Com domínio próprio, depende de HTTPS obrigatório no Pages. Não existe forma válida por meta tag. |
| `Content-Security-Policy` | Aplicado por `<meta http-equiv>`. Funciona para scripts, estilos, fontes, imagens e conexões. |
| `X-Content-Type-Options: nosniff` | **Não enviado** pelo GitHub Pages (conferido com `curl -I`). Não existe versão em meta tag. O risco é baixo: o Pages envia `Content-Type` correto para `.js`, `.css` e `.json`, e não há upload de arquivos. |
| `Referrer-Policy` | Aplicado por `<meta name="referrer">`, que é a forma oficial em HTML. |
| `Permissions-Policy` | **Não aplicado.** Não existe versão em meta tag. |
| `Cross-Origin-Opener-Policy` | **Não aplicado.** Não existe versão em meta tag. |
| `X-Frame-Options` / `frame-ancestors` | **Não aplicado.** Os dois são ignorados em meta tag; o site pode ser embutido em iframe por outro site. O risco é baixo porque não há botão ou ação sensível para enganar o visitante (clickjacking). |

Os cabeçalhos que faltam **não foram simulados com meta tags**, porque o navegador os ignoraria e isso daria uma falsa sensação de proteção.

**Para ter todos os cabeçalhos:** coloque o site atrás do Cloudflare com proxy ativo (nuvem laranja) e crie uma regra *Transform Rules → Modify Response Header* com:

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: (a mesma da meta tag) ; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Cross-Origin-Opener-Policy: same-origin
X-Frame-Options: DENY
```

Ou publique os mesmos arquivos no Cloudflare Pages com um arquivo `_headers`.

## Limitações da CSP por meta tag

- `frame-ancestors`, `report-uri`, `report-to` e `sandbox` não funcionam em meta.
- A política só vale depois que o navegador lê a tag; ela fica no início do `<head>` para cobrir todo o resto.
- Não há relatório de violações: elas aparecem só no console do navegador.

## Monitoramento de erros

`app.js` registra erros de script, falhas de recursos (CDN, fontes, `cabos.json`), promessas rejeitadas e perda do contexto WebGL. Os registros ficam **apenas na memória da aba** (até 20) e no console. Nada é enviado para fora e nenhum dado do visitante é coletado.

## Verificações automáticas (GitHub Actions)

| Workflow | O que faz | Bloqueia a publicação? |
|---|---|---|
| `ci.yml` → Validar arquivos | `node --check app.js`; estrutura e coordenadas de `cabos.json`; CSP sem `unsafe-*`; SRI nos scripts externos; nada inline; nada de `http://`, `eval` ou `innerHTML` | Sim |
| `ci.yml` → Dependências | Baixa o Three.js do cdnjs e confere o hash com o `integrity` | Sim |
| `ci.yml` → Gitleaks | Procura chaves e senhas em todo o histórico | Sim |
| `ci.yml` → Semgrep | Regras de JavaScript, XSS e auditoria de segurança | Não (informativo) |
| `codeql.yml` | Análise do JavaScript com as consultas `security-extended`, toda semana e a cada push | Não (alertas na aba Security) |
| `dependabot.yml` | Atualiza as versões das Actions | — |

Todas as Actions estão fixadas por hash de commit, com permissões mínimas (`contents: read`; só a publicação recebe `pages: write`).

## Testes realizados (7/12/2026)

| Teste | Resultado |
|---|---|
| Carregamento da página | OK, sem erros no console |
| Globo 3D renderiza | OK (Three.js r128, 37 nomes de país visíveis) |
| Cabos | OK, 714 cabos e 1.915 estações (15 estações repetidas removidas) |
| `cabos.json` inválido (nulo, sem lista, lat 95, lon texto, NaN, ímpar, duplicados, nome com HTML) | Rejeitado ou corrigido; nome com HTML aparece como texto |
| `cabos.json` ausente (404) | Mensagem "Não foi possível carregar os cabos" e globo continua girando |
| SRI alterado | Navegador bloqueia o script e mostra "O globo 3D não carregou" |
| CSP bloqueia `<script>` e `<style>` injetados | OK, os dois foram bloqueados |
| Relógio local e UTC | OK |
| Filtros | Não existem filtros no site |
| Layout celular (610 px) e computador (1366 px) | OK, igual ao anterior |
| Requisições externas | Só cdnjs (Three.js) e Google Fonts |
| Validador do CI com arquivos propositalmente errados | Encontrou os 10 erros plantados |

Precisam de teste adicional: Safari e Firefox (só Chromium foi testado), aparelhos com GPU fraca e a perda real do contexto WebGL.

## Riscos que continuam

- **Three.js r128 antigo** (BAIXO). Não há vulnerabilidade conhecida explorável aqui, porque o site não carrega modelos nem texturas de terceiros. Atualizar exige trocar para a versão em módulo ES e testar o globo inteiro; isso não foi feito para não quebrar a animação.
- **Dependência de CDNs externos** (BAIXO). O SRI impede código alterado, mas se o cdnjs cair o globo não aparece. Alternativa: copiar `three.min.js` para o repositório.
- **Google Fonts sem SRI** (INFORMATIVO). Só pode entregar CSS e fontes, por causa da CSP. Também revela o IP do visitante ao Google; para evitar, hospede a fonte no repositório.
- **Cabeçalhos ausentes** (BAIXO): X-Content-Type-Options, Permissions-Policy, COOP e proteção contra iframe, até o site passar por um proxy.

## Como atualizar com segurança

**Three.js ou outra biblioteca do CDN**

1. Escolha uma versão fixa (nunca `latest`).
2. Pegue o hash em `https://api.cdnjs.com/libraries/three.js/<versão>?fields=sri` ou gere com `openssl dgst -sha512 -binary three.min.js | openssl base64 -A`.
3. Atualize `src` e `integrity` em `index.html`.
4. Teste localmente: globo, cabos, pacotes, nomes dos países, arraste, celular.
5. Envie. O CI confere o hash antes de publicar.

**`cabos.json`**

Rode `python .github/scripts/validar_site.py .` antes de enviar. O CI repete a verificação.

**Mudar a CSP**

Adicione só a origem necessária, sem `*`, `unsafe-inline` ou `unsafe-eval`, e confira o console do navegador.

## Domínio próprio

O domínio `redes.guilhermefernandes.dev` foi retirado do Pages porque ainda não existe no DNS, e isso deixava o site fora do ar. Para religar:

1. No Cloudflare, crie o registro `CNAME` `redes` → `guilhermefernandes212.github.io` (DNS only).
2. Espere `nslookup redes.guilhermefernandes.dev` responder.
3. Em **Settings → Pages → Custom domain**, digite `redes.guilhermefernandes.dev`, salve e marque **Enforce HTTPS** quando o certificado ficar pronto.
