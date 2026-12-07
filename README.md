# Redes do Mundo Agora

![Globo 3D com os cabos submarinos do mundo](capa.jpg)

**Ver ao vivo:** https://redes.guilhermefernandes.dev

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

## Como rodar

A página carrega `cabos.json` com `fetch`, então ela precisa ser servida por um servidor e não aberta direto do disco:

```
python -m http.server 8000
```

Depois abra `http://localhost:8000`.

## Publicar

É um site estático: basta enviar `index.html` e `cabos.json` (junto com `capa.jpg` e este README) para o **GitHub Pages**, a **Netlify** ou a **Vercel**.

## Créditos

- Cabos e estações: [TeleGeography Submarine Cable Map](https://www.submarinecablemap.com), licença CC BY-SA 4.0
- Continentes: [Natural Earth](https://www.naturalearthdata.com), via [world-atlas](https://github.com/topojson/world-atlas)
- Biblioteca 3D: [Three.js](https://threejs.org), licença MIT
- Nomes e posições dos países: [world-countries](https://github.com/mledoze/countries), licença ODbL
