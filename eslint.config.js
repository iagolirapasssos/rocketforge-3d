// ESLint flat config. Run with: npm run lint
export default [
  {
    files: ['src/**/*.js'],
    ignores: ['src/tailwind.config.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        // Browser
        window: 'readonly', document: 'readonly', performance: 'readonly', requestAnimationFrame: 'readonly',
        setTimeout: 'readonly', clearTimeout: 'readonly', Blob: 'readonly', URL: 'readonly', DOMParser: 'readonly',
        console: 'readonly', Event: 'readonly', DOMMatrix: 'readonly', CustomEvent: 'readonly', btoa: 'readonly', atob: 'readonly', TextDecoder: 'readonly',
        DecompressionStream: 'readonly', Response: 'readonly', fetch: 'readonly', globalThis: 'readonly',
        navigator: 'readonly', location: 'readonly', matchMedia: 'readonly', localStorage: 'readonly',
        // Libraries loaded from CDNs in index.html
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
    files: ['sw.js'],
    languageOptions: {
      ecmaVersion: 2022, sourceType: 'script',
      globals: { self: 'readonly', caches: 'readonly', fetch: 'readonly', Request: 'readonly', URL: 'readonly' },
    },
    rules: { 'no-undef': 'error', 'no-unused-vars': 'warn' },
  },
  {
    files: ['desktop/*.cjs'],
    languageOptions: {
      ecmaVersion: 2022, sourceType: 'commonjs',
      globals: { require: 'readonly', exports: 'writable', __dirname: 'readonly', process: 'readonly', console: 'readonly', setTimeout: 'readonly' },
    },
    rules: { 'no-undef': 'error', 'no-unused-vars': 'warn' },
  },
  {
    files: ['tests/**/*.mjs', 'scripts/**/*.mjs'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { process: 'readonly', console: 'readonly' } },
  },
];
