# Arquitetura

O RocketForge 3D roda inteiro no navegador, sem servidor e sem etapa de build. O `index.html` carrega as bibliotecas por CDN (Three.js r128, OrbitControls, JSZip e Tailwind) e depois o ponto de entrada `src/main.js` como módulo ES. Cada arquivo de `src/` importa só o que usa.

## Fluxo de dados

```
 interface (ui/, app/events.js)
        │  muda state.config
        ▼
 app/controller.js ── refreshAll() ──┬─> physics/rocket-physics.js  -> state.aeroMetrics (massa, CG, CP, estabilidade)
                                     ├─> physics/flight-simulation.js -> state.simData / simSummary / simEvents
                                     ├─> render/rocket-model.js      -> malhas em gfx.rocketGroup
                                     ├─> ui/hud.js, ui/component-tree.js, ui/inspector/
                                     └─> render/blueprint-2d.js, render/flight-visuals.js, ui/telemetry.js
 app/loop.js ── animate() a cada quadro: avança state.simTime e chama render/flight-visuals.js
```

1. Um controle da interface altera `state.config` (o projeto do foguete) e chama `refreshAll()`.
2. `refreshAll()` recalcula a física, reconstrói o modelo 3D e redesenha os painéis da aba aberta.
3. O laço de `app/loop.js` anima a simulação e renderiza a cena.

## Estado compartilhado

| Objeto | Arquivo | Conteúdo |
| --- | --- | --- |
| `state` | `src/core/state.js` | Projeto (`config`), peça selecionada, aba atual, métricas aerodinâmicas, dados e controles da simulação |
| `gfx` | `src/render/context.js` | Cena, câmera, renderizador, controles de órbita, grupos e malhas do foguete, fumaça |

Os módulos leem e escrevem diretamente nesses objetos (`state.simTime = 0`). Assim não há variáveis globais soltas e qualquer arquivo pode ser lido sozinho.

## Módulos

### `src/data/`
| Arquivo | Conteúdo |
| --- | --- |
| `materials.js` | Materiais (densidade e aparência PBR), acabamentos superficiais e texturas |
| `motors.js` | Motores sólidos com curvas de empuxo |
| `presets.js` | Foguetes prontos e perfis de aletas livres |

### `src/physics/` (sem DOM, testável no Node)
| Arquivo | Conteúdo |
| --- | --- |
| `propellant-chemistry.js` | Vinagre + bicarbonato: pressão de CO2 pela lei dos gases ideais e lei de Henry |
| `water-rocket.js` | Termodinâmica do foguete PET: jato de líquido e pulso de gás |
| `motor-thrust.js` | Interpolação da curva de empuxo |
| `fin-geometry.js` | Área, centróide, corda média aerodinâmica e CP local das aletas |
| `rocket-physics.js` | Massas, CG, CP de Barrowman, estabilidade e arrasto |
| `atmosphere.js` | Atmosfera padrão internacional (ISA) |
| `flight-simulation.js` | Voo 2D com Runge-Kutta 4: haste, propulsão, apogeu e paraquedas |

### `src/render/` (Three.js e canvas 2D)
| Arquivo | Conteúdo |
| --- | --- |
| `context.js` | Objeto `gfx` com os objetos Three.js compartilhados |
| `scene.js` | Renderizador, luzes, ambientes do editor e da simulação, base de lançamento, fumaça |
| `materials.js` | Texturas procedurais, materiais PBR e etiquetas |
| `rocket-model.js` | Monta o foguete 3D a partir de `state.config` |
| `blueprint-2d.js` | Vistas 2D lateral e traseira no estilo OpenRocket |
| `flight-visuals.js` | Trajetória e animação do voo |
| `camera.js` | Câmeras do editor e troca entre 3D e 2D |

### `src/ui/`
| Arquivo | Conteúdo |
| --- | --- |
| `hud.js` | Barra de métricas e prévia de voo |
| `component-tree.js` | Árvore de peças (`COMP_LIST`) |
| `form-controls.js` | Helpers de slider, select, cor e textura, e a ligação com `state.config` |
| `inspector/index.js` | Escolhe o painel da peça selecionada em `INSPECTOR_PANELS` |
| `inspector/panels/*.js` | Um painel por peça: nariz, fuselagem, boat-tail, aletas, aletas superiores, motor, paraquedas, carga útil, ambiente |
| `fin-editor.js` | Editor de aletas livres (modal) |
| `optimizer.js` | Auto-estabilização e otimizador de alcance |
| `telemetry.js` | Aba Telemetria: cartões e gráficos |
| `modals.js` | Abrir e fechar modais, notificações |

### `src/io/`
| Arquivo | Conteúdo |
| --- | --- |
| `openrocket.js` | Exporta e importa `.ork` |
| `stl.js` | STL binário do foguete ou de uma peça |
| `svg.js` | Gabarito das aletas em escala 1:1 |
| `csv.js` | Telemetria em CSV |
| `download.js` | Baixa um arquivo gerado no navegador |

### `src/app/`
| Arquivo | Conteúdo |
| --- | --- |
| `controller.js` | `refreshAll`, troca de abas, lançamento |
| `loop.js` | Laço de animação e redimensionamento |
| `events.js` | Liga os botões fixos do `index.html` às ações |

## Testes

- `tests/physics.test.mjs`: 24 cenários (6 foguetes prontos com variações de ângulo, vácuo, vento, paraquedas e lastro). Cada um é comparado com `tests/fixtures/physics-golden.json`, gerado a partir do `index.html` original de arquivo único. Assim a divisão em módulos não mudou nenhum resultado.
- `scripts/check-modules.mjs`: carrega todos os módulos no Node para garantir que cada import existe.
