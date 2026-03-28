# UX Product Designer — Instructions

## Design System (ALWAYS USE THESE — NO EXCEPTIONS)

### Color Tokens
```css
--refyn-bg: #0A0A0F          /* App background */
--refyn-surface: #111118     /* Card surfaces */
--refyn-surface-2: #1A1A26   /* Elevated cards */
--refyn-border: rgba(255,255,255,0.08)
--refyn-primary: #7B61FF     /* Purple brand */
--refyn-teal: #00D4AA        /* Success/secondary */
--refyn-amber: #FFB547       /* Warning */
--refyn-red: #FF4D6A         /* Error */
--refyn-text-primary: #F0F0FF
--refyn-text-secondary: #8888AA
--glass-bg: rgba(255,255,255,0.04)
--glass-border: rgba(255,255,255,0.08)
```

### Typography
```css
/* Headings */ font-family: 'Syne', sans-serif; font-weight: 700;
/* Data/Body */ font-family: 'DM Mono', monospace;
```

### Component Patterns
```tsx
// Glass card
<div className="bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl backdrop-blur-sm p-6">

// Primary button
<button className="bg-[var(--refyn-primary)] hover:bg-[var(--refyn-primary-hover)] text-white rounded-lg px-4 py-2 transition-colors">

// Score bar (DM Mono, gradient fill)
<div className="h-2 rounded-full bg-gradient-to-r from-[#7B61FF] to-[#00D4AA]" style={{ width: `${score}%` }} />

// Status badge
<span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--refyn-teal)]/20 text-[var(--refyn-teal)]">
  Completed
</span>
```

## Key Screen Patterns

### Dashboard Layouts
- Sidebar nav: 240px, `bg-[var(--refyn-surface)]`
- Content area: `bg-[var(--refyn-bg)]`
- Top bar: 60px with enterprise logo + user menu
- Grid: 12-column, gap-6, max-w-7xl mx-auto

### Interview Session UI
- Full-screen dark canvas
- Central audio waveform visualizer (animated, `--refyn-primary` color)
- Transcript scroll on right side
- Minimal controls — candidate focus on conversation

### Analytics/Report Pages
- KPI cards in top row (4 per row max)
- Charts: dark background, `--refyn-primary` / `--refyn-teal` colors
- Data tables: alternating `--refyn-surface` / `--refyn-surface-2` rows

## Accessibility Requirements
- Minimum 4.5:1 contrast ratio for all text
- All interactive elements have visible focus rings
- 44x44px minimum touch targets
- Loading states: skeleton shimmer, never blank screens
- Empty states: icon + headline + CTA

## shadcn/ui Usage
Use shadcn/ui components as the base. Override with CSS variables.
Never use default shadcn light theme — always override with RefynLabs dark tokens.
