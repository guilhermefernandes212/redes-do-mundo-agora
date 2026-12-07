# Redes do Mundo Agora

![Globo 3D com os cabos submarinos do mundo](capa.jpg)

**Ver ao vivo:** https://guilhermefernandes212.github.io/redes-do-mundo-agora/

Globo 3D interativo que mostra a infraestrutura física da internet: os **714 cabos submarinos reais** que ligam os continentes, as **1.930 estações** onde eles chegam em terra e o **dia e a noite do horário atual**. O tráfego de dados aparece como pacotes percorrendo os cabos e segue o relógio real: há mais movimento nas regiões onde é dia neste momento.

## Funcionalidades

- Globo 3D em WebGL com os continentes desenhados em pontos, girando sozinho e controlado pelo arraste do mouse ou do dedo
- Mapa real de cabos submarinos e estações de chegada
- Nomes de 188 países em português, com os rótulos escondidos quando se sobrepõem ou estão no lado de trás do globo
- Iluminação calculada a partir da posição real do sol (data e hora UTC), atualizada a cada minuto
- Tráfego simulado e ponderado pelo horário local de cada região e pelo comprimento de cada cabo
- Contador de mensagens em trânsito, relógio local e UTC, e lista dos cabos com tráfego no momento
- Layout responsivo (celular e computador) e respeito à preferência de movimento reduzido

## Tecnologias

- HTML, CSS e JavaScript puro, sem framework e sem etapa de build
- [Three.js](https://threejs.org) r128: renderização 3D, `InstancedMesh` para centenas de pacotes por quadro
- Cálculo do ponto subsolar (declinação solar e hora UTC) para separar dia e noite
- Máscara dos continentes pré-processada em Python a partir do Natural Earth (1° de resolução, embutida em base64)

## O que é real e o que é simulado

| Elemento | Origem |
|---|---|
| Cabos submarinos e estações | Dados reais da TeleGeography |
| Contorno dos continentes | Natural Earth (domínio público) |
| Dia e noite | Posição real do sol no momento |
| Mensagens e pacotes | **Simulados.** Não existe fonte pública com o tráfego de todas as redes do mundo; a quantidade segue o horário real de cada região |

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Estrutura da página, CSP e carregamento das bibliotecas |
| `app.js` | Globo 3D, validação de `cabos.json`, tráfego e relógios |
| `dados.js` | Nomes e posições dos países e máscara dos continentes |
| `style.css` | Visual da página |
| `cabos.json` | Cabos e estações da TeleGeography |
| `SECURITY.md` | Auditoria de segurança, limitações e como atualizar |

## Como rodar

A página carrega `cabos.json` com `fetch`, então ela precisa ser servida por um servidor e não aberta direto do disco:

```
python -m http.server 8000
```

Depois abra `http://localhost:8000`. Para conferir os arquivos antes de enviar:

```
python .github/scripts/validar_site.py .
```

## Publicar

Cada envio para `main` passa pelas verificações do GitHub Actions (validação dos arquivos, hash do Three.js, busca de segredos) e, se tudo passar, é publicado no GitHub Pages. Detalhes em [SECURITY.md](SECURITY.md).

## Créditos

- Cabos e estações: [TeleGeography Submarine Cable Map](https://www.submarinecablemap.com), licença CC BY-SA 4.0
- Continentes: [Natural Earth](https://www.naturalearthdata.com), via [world-atlas](https://github.com/topojson/world-atlas)
- Biblioteca 3D: [Three.js](https://threejs.org), licença MIT
- Nomes e posições dos países: [world-countries](https://github.com/mledoze/countries), licença ODbL
