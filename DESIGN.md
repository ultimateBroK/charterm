# Charterm Design System

- **Audience**: Active retail & prop-firm forex/XAUUSD/crypto traders executing pure price-action setups on desktop and mobile.
- **Screen Decisions**: `/` Terminal executes chart analysis, drawings, and live position management; `/macro` gauges session killzones & news risk; `/portfolio` audits live risk, journal, and biases; `/chat` runs AI copilot tool analysis; `/blog` presents research monographs.
- **Palette**: Dark AMOLED obsidian `#000000` canvas + `#09090B` elevated surfaces, Light bone paper `#F8FAFC` + `#FFFFFF` cards, single brand accent Emerald Mint `#10B981` (`--primary`), semantic Bull `#10B981` / Bear `#EF4444` / Warn `#F59E0B` / Info `#3B82F6`.
- **Typeface Pair**: `Inter Variable` for dense UI labels and controls + `JetBrains Mono Variable` (`tabular-nums`) for prices, timestamps, R-multiples, and P&L alignment (`Source Serif 4` for `/blog` editorial reading).
- **Scale & Theme**: `10px` (`--radius`) base controls / `16px` (`--radius-card`) panels with hairline borders over soft shadows; Light/Dark toggle (AMOLED dark default for low-glare chart reading, bone-paper light for daylight clarity).
