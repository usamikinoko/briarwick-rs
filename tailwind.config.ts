import type { Config } from 'tailwindcss'

const token = (name: string): string => `rgb(var(--${name}) / <alpha-value>)`

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  blocklist: ['[-:?!]'],
  theme: {
    extend: {
      colors: {
        background: token('background'),
        foreground: token('foreground'),
        surface: {
          DEFAULT: token('surface'),
          raised: token('surface-raised')
        },
        card: token('surface'),
        line: {
          DEFAULT: token('line'),
          strong: token('line-strong')
        },
        border: token('line'),
        input: token('line-strong'),
        secondary: {
          DEFAULT: token('secondary'),
          foreground: token('secondary-foreground')
        },
        muted: {
          DEFAULT: token('muted'),
          foreground: token('muted-foreground')
        },
        popover: {
          DEFAULT: token('popover'),
          foreground: token('popover-foreground')
        },
        primary: {
          DEFAULT: token('primary'),
          foreground: token('primary-foreground')
        },
        accent: {
          DEFAULT: token('accent'),
          foreground: token('accent-foreground')
        },
        keycap: {
          DEFAULT: token('keycap'),
          foreground: token('keycap-foreground')
        },
        destructive: {
          DEFAULT: token('destructive'),
          foreground: token('destructive-foreground')
        },
        info: token('info'),
        warn: token('warn'),
        stage: token('stage'),
        tip: {
          DEFAULT: token('tip'),
          foreground: token('tip-foreground')
        },
        ring: token('ring')
      },
      borderRadius: {
        DEFAULT: '4px',
        lg: '4px',
        md: '4px',
        sm: '4px',
        xl: '6px',
        '2xl': '8px'
      },
      fontFamily: {
        sans: ['Inter', 'Briarwick Sans', 'Microsoft YaHei', 'sans-serif'],
        mono: ['Cascadia Mono', 'JetBrains Mono', 'SF Mono', 'Consolas', 'monospace']
      },
      boxShadow: {
        soft: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        floating: '0 4px 10px -4px rgb(0 0 0 / 0.12), 0 1px 2px 0 rgb(0 0 0 / 0.05)',
        prompt: '0 2px 8px -2px rgb(0 0 0 / 0.08), 0 1px 2px 0 rgb(0 0 0 / 0.04)'
      },
      zIndex: {
        chrome: '40',
        overlay: '50',
        viewer: '60',
        message: '70'
      }
    }
  },
  plugins: []
} satisfies Config
