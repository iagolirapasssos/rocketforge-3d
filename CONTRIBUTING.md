# Como contribuir

Obrigado por querer ajudar o RocketForge 3D. Este guia mostra como o código está organizado e como fazer as mudanças mais comuns.

## Preparar o ambiente

```bash
git clone https://github.com/iagolirapasssos/rocketforge-3d.git
cd rocketforge-3d
npm install
npm run dev        # http://localhost:8080
```

Não há etapa de build para desenvolver: edite os arquivos em `src/` e recarregue a página.

## Regras do projeto

- **Sem emojis na interface.** Use os ícones do [Google Material Symbols](https://fonts.google.com/icons) com `<span class="ms">nome_do_icone</span>`.
- **A física não toca no DOM.** Os arquivos de `src/physics/` recebem dados de `state.config` e devolvem números. Isso permite testá-los no Node.
- **Estado em um só lugar.** Dados que mudam com o uso ficam em `src/core/state.js` (`state.config`, `state.simTime`...). Objetos do Three.js compartilhados ficam em `src/render/context.js` (`gfx.scene`, `gfx.rocketGroup`...).
- **Um assunto por arquivo.** Se um arquivo passar de umas 250 linhas, provavelmente vale dividir.
- **Textos da interface em português do Brasil.** Comentários de código também.

## Mudanças comuns

### Adicionar um motor

Inclua uma entrada em `src/data/motors.js` com nome, diâmetro e comprimento (cm), massa total e de propelente (g), atraso (s), tempo de queima (s) e a curva de empuxo (`curve: [[tempo_s, empuxo_N], ...]`). O seletor do painel do motor lista os motores automaticamente.

### Adicionar um foguete pronto

Copie um item de `PRESETS` em `src/data/presets.js`, mude a chave e os valores, e acrescente a opção no `<select id="preset-select">` do `index.html`.

### Adicionar uma peça ao inspetor

1. Crie `src/ui/inspector/panels/minha-peca.js` exportando `renderMinhaPecaPanel({ box, title, matOpts })`. Use os helpers de `src/ui/form-controls.js` (`sliderHTML`, `bindInput`...).
2. Registre o painel em `INSPECTOR_PANELS`, no arquivo `src/ui/inspector/index.js`.
3. Inclua a peça em `COMP_LIST`, em `src/ui/component-tree.js`.
4. Se a peça mudar massa, CG ou CP, atualize `src/physics/rocket-physics.js`. Se ela aparece no 3D, atualize `src/render/rocket-model.js`.

### Adicionar um formato de exportação

Crie um arquivo em `src/io/`, use `downloadBlob` de `src/io/download.js` e ligue o botão em `src/app/events.js`.

## Testes

```bash
npm test          # física comparada com os resultados da versão original
npm run check     # todos os módulos carregam e os imports existem
npm run lint      # ESLint
```

Os testes de física comparam cada cenário de `tests/scenarios.mjs` com `tests/fixtures/physics-golden.json`. Se você mudar a física de propósito (por exemplo, um modelo de arrasto melhor), o teste vai falhar. Explique a mudança no pull request e atualize o arquivo golden junto.

## Pull requests

1. Crie um ramo a partir de `main` (`git checkout -b minha-melhoria`).
2. Faça mudanças pequenas e focadas, com commits de mensagem clara.
3. Rode `npm test`, `npm run check` e `npm run lint`.
4. Abra o pull request descrevendo o que mudou e, se mexer na interface, com um print de antes e depois.

O GitHub Actions roda os testes em cada pull request. Quando o pull request entra na `main`, o site é publicado de novo no GitHub Pages.
