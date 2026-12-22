// Configuração do Tailwind (CDN). Carregado como script clássico antes do CSS ser gerado.
tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        space: {
          950: '#050810',
          900: '#0b101d',
          800: '#121a2e',
          700: '#1c2742',
          600: '#273558',
        }
      }
    }
  }
}

