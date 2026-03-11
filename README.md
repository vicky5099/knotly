# Knotly – Personal Finance & Transaction Ledger

A powerful, beautifully themed personal finance tracker built with React, TypeScript, and Tailwind CSS.

---

## ✨ Key Features

### 🎨 Dynamic Theme Selector System
Six distinct themes that change **colors, typography, layout physics, shadows, and border-radius** — not just colors:

| Theme | Description |
|-------|-------------|
| **Twilight** (Soft Dark) | Deep charcoal backgrounds, soft 12px rounded corners, elevated shadows |
| **Onyx** (Pitch Dark) | Absolute black `#000000`, sharp 0px border-radius, flat zero-shadow void |
| **Neon Grid** (Cyberpunk) | Neon purple glow borders, glassmorphism backgrounds, condensed futuristic fonts |
| **Vintage Ledger** | Cream/sepia background, serif fonts, pressed inset shadows like physical paper |
| **Bento Spacious** | Increased padding/height on all components, heavy bento-box layered shadows |
| **Compact Pro** | Minimized widths, reduced font sizes and padding for power users |

Themes are powered by CSS variables (`--brand-depth`, `--container-width`, `--input-height`, `--card-padding`) and toggled via a `data-theme` attribute with smooth `0.4s` transitions.

### ↕️ Resizable Rows & Columns
- **Column resizing**: Drag column header edges to adjust widths
- **Row resizing**: Drag the bottom edge of any row to adjust its height (min 32px)
- Available in Edit Mode for full table customization

### 📊 Multi-Chart Analytics
Six chart types for visualizing financial data:
- Bar Chart, Line Chart, Area Chart, Pie Chart, Radar Chart, and combined views
- Category-based color coding across all visualizations

### 📅 Profit Calendar
Visual calendar heatmap showing daily profit/loss at a glance with color-coded indicators.

---

## 📋 All Features

- **Transaction Management** — Add, edit, and delete income/expense entries
- **Categories** — Sales, Purchase, Food, Transport, Utilities, Rent, Other (color-coded badges)
- **Date Filtering** — Filter by All, Daily, Monthly, or Yearly views
- **Search** — Full-text search across all transactions
- **Inline Editing** — Edit Mode toggle for direct table editing
- **Drag-to-Reorder** — Reorder rows via drag handles in Edit Mode
- **Column & Row Resizing** — Adjustable table dimensions in Edit Mode
- **Live Clock** — Real-time clock display in the header
- **Summary Cards** — At-a-glance totals for Income, Expenses, and Net Profit
- **Profit Calendar** — Monthly heatmap of daily profit/loss
- **Multi-Chart Dashboard** — 6 chart types (Bar, Line, Area, Pie, Radar, Combined)
- **Data Export** — Export transactions as JSON or CSV
- **Data Import** — Import transactions from JSON files
- **Auto-Save** — Transactions persist automatically via localStorage
- **Clear All** — Bulk delete with confirmation dialog
- **Scroll-to-Top** — Quick navigation button
- **Hamburger Menu** — Unified access to search, themes, and data tools
- **6 Visual Themes** — Full layout + color theming system with smooth transitions
- **Responsive Design** — Adapts to all screen sizes

---

## 🛠 Tech Stack

- **React 18** + **TypeScript**
- **Vite** — Fast dev server & builds
- **Tailwind CSS** — Utility-first styling with semantic design tokens
- **shadcn/ui** — Accessible UI components (Radix primitives)
- **Recharts** — Data visualization
- **date-fns** — Date utilities
- **Lucide React** — Icon library

---

## 🚀 Getting Started

```sh
# Clone the repository
git clone <YOUR_GIT_URL>

# Navigate to project directory
cd <YOUR_PROJECT_NAME>

# Install dependencies
npm i

# Start development server
npm run dev
```

## 📦 Deployment

Open [Lovable](https://lovable.dev) and click **Share → Publish**.

To connect a custom domain: **Project → Settings → Domains → Connect Domain**.
