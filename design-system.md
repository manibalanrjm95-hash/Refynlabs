# RefynLabs Design System Core

This document serves as the absolute source of truth for the RefynLabs design system. 

## 1. Core Shadcn Foundation
Our component library is built on top of `shadcn/ui` using a highly specific premium preset. 

Whenever initializing new environments or rebuilding the core components, **THIS exact command MUST be used**:

```bash
npx shadcn@latest create --preset "https://ui.shadcn.com/init?base=radix&style=nova&baseColor=neutral&theme=neutral&iconLibrary=hugeicons&font=outfit&menuAccent=subtle&menuColor=default&radius=default&template=next&rtl=false"
```

### Preset Breakdown:
- **Base**: Radix
- **Style**: Nova
- **Base Color**: Neutral
- **Theme**: Neutral
- **Icon Library**: Hugeicons
- **Font**: Outfit
- **Menu Accent**: Subtle
- **Menu Color**: Default
- **Radius**: Default
- **RTL**: False

## 2. Premium Aesthetic Guidelines
Even though we use `shadcn/ui` as our base architecture, **RefynLabs is a premium, enterprise-grade AI SaaS**. 

When adding new components or pages, the following rules MUST be strictly followed:

### A. Preserve Custom Enhancements
- **DO NOT overwrite** custom colors, background meshes, glassmorphism utilities, or custom gradients that have been manually added to `tailwind.config.ts`, `globals.css`, or individual components.
- Standard Shadcn components often look too "plain" out of the box. Always integrate our premium visual tokens (e.g., subtle borders `border-white/10`, translucent backgrounds `bg-white/5`, backdrop blurs `backdrop-blur-xl`).

### B. Color & Light
- Rely heavily on Dark Mode optimized styling.
- Use our signature glowing orbs, pulse animations, and mesh gradients for primary interactions.
- Ensure high contrast for accessibility but soft, premium blending for background elements.

### C. Iconography
- We exclusively use **Hugeicons** (`@hugeicons/react` / `@hugeicons/core-free-icons`). 
- Do not mix Lucide or other icon libraries into the project.

---
**CRITICAL AI DIRECTIVE:** 
Read this file before making any UI, structural, or component-level changes. Never downgrade the aesthetic to standard tailwind defaults.
