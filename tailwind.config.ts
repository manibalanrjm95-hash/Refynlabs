import type { Config } from "tailwindcss";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const config = {
    darkMode: ["class"],
    content: [
        "./src/pages/**/*.{ts,tsx}",
        "./src/components/**/*.{ts,tsx}",
        "./src/app/**/*.{ts,tsx}",
        "./src/**/*.{ts,tsx}",
    ],
    prefix: "",
    theme: {
        container: {
            center: true,
            padding: '2rem',
            screens: {
                '2xl': '1400px'
            }
        },
        extend: {
            fontFamily: {
                sans: ['var(--font-outfit)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
            },
            colors: {
                border: 'hsl(var(--border))',
                input: 'hsl(var(--input))',
                ring: 'hsl(var(--ring))',
                background: 'hsl(var(--background))',
                foreground: 'hsl(var(--foreground))',
                primary: {
                    DEFAULT: 'hsl(var(--primary))',
                    foreground: 'hsl(var(--primary-foreground))'
                },
                secondary: {
                    DEFAULT: 'hsl(var(--secondary))',
                    foreground: 'hsl(var(--secondary-foreground))'
                },
                destructive: {
                    DEFAULT: 'hsl(var(--destructive))',
                    foreground: 'hsl(var(--destructive-foreground))'
                },
                muted: {
                    DEFAULT: 'hsl(var(--muted))',
                    foreground: 'hsl(var(--muted-foreground))'
                },
                accent: {
                    DEFAULT: 'hsl(var(--accent))',
                    foreground: 'hsl(var(--accent-foreground))'
                },
                popover: {
                    DEFAULT: 'hsl(var(--popover))',
                    foreground: 'hsl(var(--popover-foreground))'
                },
                card: {
                    DEFAULT: 'hsl(var(--card))',
                    foreground: 'hsl(var(--card-foreground))'
                },
                sidebar: {
                    DEFAULT: 'hsl(var(--sidebar))',
                    foreground: 'hsl(var(--sidebar-foreground))',
                    primary: 'hsl(var(--sidebar-primary))',
                    'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
                    accent: 'hsl(var(--sidebar-accent))',
                    'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
                    border: 'hsl(var(--sidebar-border))',
                    ring: 'hsl(var(--sidebar-ring))',
                },
                teal: {
                    DEFAULT: 'hsl(var(--teal))',
                },
                chart: {
                    '1': 'hsl(var(--chart-1))',
                    '2': 'hsl(var(--chart-2))',
                    '3': 'hsl(var(--chart-3))',
                    '4': 'hsl(var(--chart-4))',
                    '5': 'hsl(var(--chart-5))',
                },
            },
            borderRadius: {
                lg: 'var(--radius)',
                md: 'calc(var(--radius) - 2px)',
                sm: 'calc(var(--radius) - 4px)'
            },
            keyframes: {
                'accordion-down': {
                    from: { height: '0' },
                    to: { height: 'var(--radix-accordion-content-height)' }
                },
                'accordion-up': {
                    from: { height: 'var(--radix-accordion-content-height)' },
                    to: { height: '0' }
                },
                'icon-swing': {
                    '0%, 100%': { transform: 'rotate(0deg)' },
                    '20%': { transform: 'rotate(15deg)' },
                    '40%': { transform: 'rotate(-10deg)' },
                    '60%': { transform: 'rotate(5deg)' },
                    '80%': { transform: 'rotate(-5deg)' }
                },
                'icon-tilt-3d': {
                    '0%, 100%': { transform: 'perspective(100px) rotateX(0) rotateY(0)' },
                    '50%': { transform: 'perspective(100px) rotateX(10deg) rotateY(10deg) scale(1.1)' }
                },
                'icon-card-flip': {
                    '0%, 100%': { transform: 'rotateY(0) translateY(0)' },
                    '50%': { transform: 'rotateY(180deg) translateY(-2px)' }
                },
                'icon-bounce-alt': {
                    '0%, 100%': { transform: 'translateY(0) scale(1)' },
                    '30%': { transform: 'translateY(-4px) scale(1.1) rotate(-5deg)' },
                    '60%': { transform: 'translateY(1px) scale(0.95) rotate(5deg)' }
                },
                'icon-shimmer': {
                    '0%': { filter: 'brightness(1) saturate(1)' },
                    '50%': { filter: 'brightness(1.5) saturate(1.5)', transform: 'scale(1.1)' },
                    '100%': { filter: 'brightness(1) saturate(1)' }
                },
                'icon-compass-pro': {
                    '0%': { transform: 'rotate(0deg)' },
                    '20%': { transform: 'rotate(-30deg)' },
                    '40%': { transform: 'rotate(390deg)' },
                    '60%': { transform: 'rotate(350deg)' },
                    '80%': { transform: 'rotate(365deg)' },
                    '100%': { transform: 'rotate(360deg)' }
                },
                'icon-soft-pulse': {
                    '0%, 100%': { transform: 'scale(1) opacity(1)' },
                    '50%': { transform: 'scale(1.2) opacity(0.8)' }
                },
                'icon-gear-smooth': {
                    '0%': { transform: 'rotate(0deg)' },
                    '100%': { transform: 'rotate(180deg)' }
                }
            },
            animation: {
                'accordion-down': 'accordion-down 0.2s ease-out',
                'accordion-up': 'accordion-up 0.2s ease-out',
                'icon-swing': 'icon-swing 0.8s ease-in-out',
                'icon-tilt-3d': 'icon-tilt-3d 0.5s ease-out',
                'icon-card-flip': 'icon-card-flip 0.6s ease-in-out',
                'icon-bounce-alt': 'icon-bounce-alt 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
                'icon-shimmer': 'icon-shimmer 0.8s ease-in-out',
                'icon-compass-pro': 'icon-compass-pro 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
                'icon-soft-pulse': 'icon-soft-pulse 0.8s ease-in-out',
                'icon-gear-smooth': 'icon-gear-smooth 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)'
            }
        }
    },
    plugins: [require("tailwindcss-animate")],
} satisfies Config;

export default config;
