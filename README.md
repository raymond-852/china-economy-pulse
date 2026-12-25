# China Economy Pulse

A responsive, config-driven **China Economy & Industry Business Prospects Dashboard** built with React 19, TypeScript, Vite, Tailwind CSS v4, Apache ECharts 5, and a zero-key Python 3 hybrid Cloud/Local ETL pipeline for GitHub Pages.

## Coverage (12 Tabs)
- **Overview:** Executive outlook hero, 11-sector prospect scorecards with inline sparklines, and interactive cross-sector momentum bar chart.
- **Macro:** Real GDP Growth, CPI Inflation, PBOC 1Y LPR, USD/CNY Spot FX, CSI 300 Benchmark Proxy (`510300.SS`), and NBS Enterprise Business Climate Index.
- **8 Major China Industries:** `Manufacturing`, `Trade & Ports`, `Real Estate`, `Retail`, `Tech & AI`, `Energy & EV`, `Finance`, and `Healthcare` — combining official NBS/PBOC/GAC/SAFE/BIS/World Bank data with blended onshore A-share (`.SS`/`.SZ`) + HKEX (`.HK`) bellwether baskets (`2019=100`).
- **Personal Debt:** BIS Household Debt-to-GDP, Household Credit Outstanding (RMB Tn), Private Sector Debt Service Ratio, Credit-to-GDP Gap, and Total Private Non-Financial Credit-to-GDP.
- **Population:** Full-width 5-year Age/Sex Population Pyramid Hero (`2000–2025`, fixed X-axis scale lock, `Overlay 2000` dashed baseline), NBS Births/Deaths & Marriages/Divorces Vital Stats cards, Fertility Rate, Labor Force, Unemployment, Youth Unemployment, and Life Expectancy.

## Quick Start

```bash
# 1. Install frontend dependencies
npm install

# 2. Run the zero-key hybrid Python ETL pipeline
python3 etl/run_etl.py --mode local

# 3. Verify TypeScript & production build
npm run typecheck
npm run build

# 4. Run local dev server
npm run dev
```

## Hybrid Cloud / Local ETL Refresh
- **Automated Cloud Refresh:** `.github/workflows/update-data.yml` runs on schedule (Mondays & 1st/16th after NBS monthly releases), commits `public/data/` when new observations arrive, triggers GitHub Pages deployment, and opens a `data-refresh-needed` GitHub Issue if local attention is required.
- **Local Refresh Helper:** Drop optional CSV updates into `data/local_drop/` and run:
  ```bash
  ./scripts/run_local_etl.sh --push
  ```
