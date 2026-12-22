# RocketForge 3D

Criador de foguetes em 3D e simulador de física no navegador, inspirado no [OpenRocket](https://openrocket.info/). Monte o foguete peça por peça, veja CG, CP e estabilidade em tempo real, lance numa simulação 3D e analise a telemetria do voo.

**Site:** https://iagolirapasssos.github.io/rocketforge-3d/

## O que ele faz

- **Editor 3D e 2D:** nariz, fuselagem (inclusive garrafa PET 2 L), boat-tail, aletas principais e superiores, motor, paraquedas e carga útil, com materiais PBR e texturas.
- **Física:** massas e CG, centro de pressão pelo método de Barrowman, estabilidade em calibres e arrasto.
- **Propulsão:** motores sólidos comerciais, foguete de água com ar comprimido e foguete de vinagre com bicarbonato (CO2).
- **Simulação de voo:** integrador Runge-Kutta 4 com haste de lançamento, atmosfera ISA, vento, modo vácuo e paraquedas.
- **Telemetria:** gráficos de altitude, velocidade, aceleração e trajetória, com eventos de voo.
- **Exportação:** projeto OpenRocket (.ork), STL para impressão 3D, gabarito das aletas em SVG 1:1 e dados de voo em CSV.

## Rodar no computador

O app usa módulos JavaScript (ES modules), então precisa de um servidor local. Abrir o `index.html` com duplo clique não funciona.

```bash
git clone https://github.com/iagolirapasssos/rocketforge-3d.git
cd rocketforge-3d
npm install
npm run dev
```

Depois abra http://localhost:8080 no navegador.

Para ter tudo em um único arquivo HTML, que abre com duplo clique ou dentro de uma WebView (App Inventor, Kodular), rode `npm run build:single`. O arquivo sai em `dist/rocketforge-3d.html`. O site também publica essa versão em `rocketforge-3d-offline.html`.

## Estrutura

```
index.html          interface (HTML + classes Tailwind)
styles/main.css     estilos globais
src/
  main.js           ponto de entrada
  core/             estado global da aplicação
  data/             materiais, motores e foguetes prontos
  physics/          química, aerodinâmica, atmosfera e simulação de voo (sem DOM)
  render/           cena Three.js, modelo 3D do foguete, vistas 2D e animação do voo
  ui/               HUD, árvore de peças, inspetor (um painel por peça), editor de aletas, telemetria
  io/               exportação e importação (.ork, .stl, .svg, .csv)
  app/              controle das abas, laço de animação e eventos da interface
tests/              testes de regressão da física
scripts/            verificação dos módulos e build em arquivo único
```

A explicação de cada módulo e de como os dados circulam está em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor local em http://localhost:8080 |
| `npm test` | Testes da física, comparando com os resultados da versão original |
| `npm run check` | Confere se todos os módulos carregam e se os imports existem |
| `npm run lint` | ESLint |
| `npm run build:single` | Gera `dist/rocketforge-3d.html` em arquivo único |

## Contribuir

Contribuições são bem-vindas. Leia o [CONTRIBUTING.md](CONTRIBUTING.md) para ver como o código está organizado, como adicionar uma peça, um motor ou um foguete pronto, e como abrir um pull request.

## Bibliotecas

[Three.js](https://threejs.org/) r128, [Tailwind CSS](https://tailwindcss.com/) (CDN), [JSZip](https://stuk.github.io/jszip/) e os ícones [Material Symbols](https://fonts.google.com/icons), todos carregados por CDN.

## Autor

Prof. Iago Lira · [YouTube](https://www.youtube.com/@prof.iagolira)

---

### English

RocketForge 3D is a browser-based 3D rocket designer and flight simulator inspired by OpenRocket. The code is split into ES modules under `src/` (physics, rendering, UI, import/export). Run `npm install && npm run dev` and open http://localhost:8080. See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) to get started.
