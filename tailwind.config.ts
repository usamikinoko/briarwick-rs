import type { Config } from 'tailwindcss'

const withOpacity = (variable: string): string => `hsl(var(${variable}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  blocklist: ['[-:?!]'],
  theme: {
    extend: {
      colors: {
        background: withOpacity('--background'),
        foreground: withOpacity('--foreground'),
        surface: {
          DEFAULT: withOpacity('--surface'),
          raised: withOpacity('--surface-raised')
        },
        card: withOpacity('--surface'),
        line: {
          DEFAULT: withOpacity('--line'),
          strong: withOpacity('--line-strong')
        },
        input: withOpacity('--line-strong'),
        muted: {
          DEFAULT: withOpacity('--muted'),
          foreground: withOpacity('--muted-foreground')
        },
        popover: {
          DEFAULT: withOpacity('--popover'),
          foreground: withOpacity('--popover-foreground')
        },
        primary: {
          DEFAULT: withOpacity('--primary'),
          foreground: withOpacity('--primary-foreground')
        },
        accent: {
          DEFAULT: withOpacity('--accent'),
          foreground: withOpacity('--accent-foreground')
        },
        keycap: {
          DEFAULT: withOpacity('--keycap'),
          foreground: withOpacity('--keycap-foreground')
        },
        destructive: {
          DEFAULT: withOpacity('--destructive'),
          foreground: withOpacity('--destructive-foreground')
        },
        info: withOpacity('--info'),
        warn: withOpacity('--warn'),
        stage: withOpacity('--stage'),
        tip: {
          DEFAULT: withOpacity('--tip'),
          foreground: withOpacity('--tip-foreground')
        },
        ring: withOpacity('--ring')
      },
      borderRadius: {
        DEFAULT: '4px',
        lg: '4px',
        md: '4px',
        sm: '3px',
        xl: '6px',
        '2xl': '8px'
      },
      fontFamily: {
        sans: ['Inter', 'PingFang SC', 'Microsoft YaHei', 'sans-serif'],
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
