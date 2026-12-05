# NamiMandi — Grain Moisture-to-Money & Parchi Auditor for Bihar

> **PromptWars x Quad Patna 2026** · Theme: *AgriTech Bihar: Empowering Farmers Through Technology* · Stage 03: *Selling (Fair Pricing, Storage & Sales)*

NamiMandi helps grain farmers in Bihar answer one high-stakes post-harvest financial question:
**"Should I sell my grain wet today, dry it first, or haul to a regional mandi/PACS — and which option actually leaves me with more cash?"**

---

## Why This Matters in Bihar

When maize, paddy, or wheat is dried from harvest moisture (e.g., 20%) down to buyer target moisture (14%), **water weight evaporates**:

$$W_f = W_i \times \frac{100 - M_i}{100 - M_f}$$

A higher quoted price per quintal for dry grain does **not** automatically mean more take-home cash once shrinkage weight loss, drying cost (*sukhai*), transport (*bhada*), loading (*palledari*), and hidden per-bag weight deductions (*karda*) are factored in.

---

## Core Capabilities

1. **Deterministic Moisture-to-Money & Break-Even Engine (100% Offline):**
   - Computes exact dry weight after water shrinkage and cleaning/handling loss.
   - Normalizes hidden **karda** weight cuts (e.g., `1.5 kg` per `50 kg` bag = `3%` silent revenue cut).
   - Compares **Option A (Sell Wet Today)**, **Option B (Dry First & Sell)**, and **Option C (Regional Mandi / PACS)** side-by-side.
   - Calculates the exact **Break-Even Dry Price (₹/qtl)** needed to beat selling wet today, plus an interactive **12%–24% Moisture Sensitivity Chart**.
2. **Multimodal AI Quote & Handwritten *Parchi* (Sale Slip) Auditor (`Gemini 2.5 Flash`):**
   - Accepts pasted/spoken English or Hinglish trader quotes **or** compressed photos of handwritten mandi slips (*parchis*).
   - Includes a **1-click Sample Handwritten Parchi** generator for instant testing.
   - Extracts structured offer fields, flags hidden deductions, and lists **missing buyer conditions** (e.g., unverified moisture meter, *palledari* responsibility).
3. **Post-Harvest Storage & Fungal Spoilage Radar:**
   - Evaluates safe holding windows (hours) based on moisture % and planned drying days, warning against heating/aflatoxin risk above critical thresholds.
4. **Patchy-Internet Resilience (0-Kbps Ready):**
   - Service Worker (`public/sw.js`) caches the web portal shell for offline access.
   - Built-in **"Test Offline Field Mode"** toggle switches AI parsing to an on-device heuristic parser and queues requests in `localStorage` for 1-click Gemini sync when signal returns.
   - Local **Saved Farmer Batch Ledger** and printable/SMS-copyable decision slips.

---

## Verified Reference Benchmarks

- **Maize (Kharif 2026–27 GoI MSP):** ₹2,410/qtl
- **Paddy Common (Kharif 2026–27 GoI MSP):** ₹2,441/qtl
- **Wheat (RMS 2026–27 GoI MSP):** ₹2,585/qtl
- **Safe Storage Moisture Thresholds:** 14% (Maize & Paddy), 12% (Wheat).

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Lucide Icons, custom SVG sensitivity chart, SEO meta + JSON-LD + Service Worker
- **Backend:** Vercel Serverless Functions (`/api/health`, `/api/parse-offer`, `/api/explain-decision`) calling **Gemini 2.5 Flash**
- **Testing:** Node built-in test runner (`node --test tests/*.test.js`)

---

## Local Setup

```bash
npm install
cp .env.example .env.local
# Add your GEMINI_API_KEY to .env.local
npm test
npm run dev
```

## Disclaimer

NamiMandi is a financial and post-harvest decision-support prototype. Illustrative scenarios use sample trader quotes alongside verified GoI MSPs. Farmers should verify actual digital moisture-meter readings, weighbridge slips, and buyer terms before finalizing a sale.
