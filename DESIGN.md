# AeroPost AI — Nordic Precision Design System (`DESIGN.md`)

This document codifies the anti-AI-slop ("Unslop") visual craft rules for **AeroPost AI**. Every layout, component, chart, and copy edit must adhere to these constraints.

## 1. Visual Identity: Nordic Operations Instrument
- **Character:** Swiss-Nordic industrial precision for aviation and postal operations (inspired by Finnair minimalism, Linear, Stripe, and Flexport). Calm, authoritative, high-density, built for real decision-making rather than marketing flash.
- **Typography (100% Zero-CDN Self-Hosted):**
  - Primary UI & Editorial: `'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif` (weights `400`, `500`, `600`, `700`; `latin` + `latin-ext` for Finnish `ä`, `ö`, `å`).
  - Data, Codes & Telemetry: `'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace` (weights `400`, `500`, `600`).
  - **Tabular Precision:** Every numerical figure, percentage, currency value, table column, and chart axis uses `font-variant-numeric: tabular-nums`.

## 2. Color Discipline (90% Neutral / 8% Accent / 2% Semantic)
- **Light Mode ("Nordic Alabaster"):**
  - Canvas: `#F6F6F3` · Sidebar & Cards: `#FFFFFF` · Subtle Well: `#F1F1EC`
  - Hairline Borders: `#E4E4DE` (default), `#D0D0C8` (strong)
  - Text Ink: `#111318` (primary), `#4B5262` (secondary), `#767E8F` (muted)
- **Dark Mode ("Obsidian Instrument" — never generic `#0f172a` neon-navy):**
  - Canvas: `#0B0C0F` · Sidebar: `#0F1115` · Cards: `#14171D` · Subtle Well: `#1B1F27`
  - Hairline Borders: `#232730` (default), `#313744` (strong)
  - Text Ink: `#F1F3F6` (primary), `#9CA3B2` (secondary), `#6C7485` (muted)
- **Restrained Accents:**
  - Primary Brand Accent (Nordic Cobalt): `#16337A` (light) / `#6B9BFF` (dark). Reserved for primary actions, active navigation, active segments, and primary data series.
  - Secondary Operational Signal (Nordic Amber): `#C2530A` (light) / `#EA8440` (dark). Reserved for Posti / forecast deltas and peak stress emphasis.
  - Semantic Data States Only: Emerald `#157347` / `#34D399`, Crimson `#B42318` / `#F87171`, Neutral Slate.

## 3. Hard Anti-AI-Slop Red Lines
1. **No decorative gradients** behind headers, hero banners, cards, or login orbs. Every card uses a flat surface token with crisp `1px` borders.
2. **No thick colored top or left accent stripes** on cards (`border-top: 3px`, `border-left: 4px`). Hierarchy comes from typography, spacing, and subtle dividers.
3. **No Unicode emoji/star/shield chrome** (`★`, `✦`, `🛡`, `◈`, `📋`, `⚡`, `✈`) in buttons, tabs, or headers. Use crisp `16px` monochrome stroke SVG icons (`stroke-width: 1.6`, `currentColor`).
4. **No rainbow pill soup or multi-row headers.** Topbar stays strictly single-row (`52px`); navigation lives in a fixed `240px` left rail grouped cleanly by workflow domain.
5. **No dark-box-on-light-page chart clashes.** Every pure SVG chart adapts natively to both Light and Dark themes via theme tokens.
6. **Above-the-fold data first.** Contextual guides default collapsed to a slim `38px` bar; macro KPIs appear only on macro IQ views where they apply; no redundant subtitles restating headings.
7. **Zero-CDN CSP & Zero `localStorage`:** No inline `style="..."` attributes anywhere in HTML or JS; non-sensitive UI state (`theme`, `lang`) lives strictly in `sessionStorage`.
