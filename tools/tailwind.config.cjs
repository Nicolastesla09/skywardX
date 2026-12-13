// From the repository root after editing classes or the theme:
// npx --yes tailwindcss@3.4.17 -c tools/tailwind.config.cjs --minify -o assets/skyward.css
module.exports = {
  content: ['./index.html', './assets/*.js'],
  theme: {
    extend: {
      colors: {
        obsidian: '#07090F',
        sapphire: '#0E1525',
        surface: '#101521',
        elevated: '#171E2E',
        ivory: '#F4F0E8',
        muted: '#9AA3B5',
        gold: '#DFBC72',
        jade: '#4AC29A',
        vermilion: '#E05A47',
        crimson: '#E05A47',
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        display: ['"Cinzel"', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
};
