/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#090b14',
        indigoDeep: '#11162a',
        gold: {
          DEFAULT: '#d4af37',
          light: '#f3d98b',
          dim: '#8a6d24',
        },
        spirit: {
          DEFAULT: '#3ec6c0',
          dim: '#1f6e6c',
        },
        crimsonViolet: {
          DEFAULT: '#a855f7',
          deep: '#581c87',
        },
      },
      fontFamily: {
        serif: ['"LXGW WenKai"', '"Source Han Serif SC"', '"Noto Serif SC"', 'STSong', 'SimSun', 'serif'],
        sans: ['"PingFang SC"', '"Microsoft YaHei"', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
