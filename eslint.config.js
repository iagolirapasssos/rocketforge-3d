// Configuração do ESLint (flat config). Rode com: npm run lint
export default [
  {
    files: ['src/**/*.js'],
    ignores: ['src/tailwind.config.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        // Navegador
        window: 'readonly', document: 'readonly', performance: 'readonly', requestAnimationFrame: 'readonly',
        setTimeout: 'readonly', clearTimeout: 'readonly', Blob: 'readonly', URL: 'readonly', DOMParser: 'readonly',
        // Bibliotecas carregadas por CDN no index.html
        THREE: 'readonly', JSZip: 'readonly',
      },
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { args: 'none' }],
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-const-assign': 'error',
      'no-import-assign': 'error',
    },
  },
  {
    files: ['src/tailwind.config.js'],
    languageOptions: { sourceType: 'script', globals: { tailwind: 'writable' } },
  },
  {
    files: ['tests/**/*.mjs', 'scripts/**/*.mjs'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { process: 'readonly', console: 'readonly' } },
  },
];
