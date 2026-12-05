# FasalLoop — Your Field Has a Memory

> **PromptWars x Quad Patna 2026** · Theme: *AgriTech Bihar: Empowering Farmers Through Technology*

**FasalLoop** is an AI-powered crop journey and decision intelligence application for Bihar farmers that connects **crop development**, **crop health follow-up**, **farm activity & expense records**, and **NamiMandi harvest economics** through one continuous field timeline.

Instead of treating disease detection, farm records, and selling offers as disconnected tools, FasalLoop preserves the **living memory of a field** from sowing to sale.

---

## Core Connected Systems

1. **Field Overview & Living Crop Timeline (`TimelineView`)**
   - Tracks sowing date, Days Since Sowing (DAS), farmer-confirmed growth stage, dated photographs, and chronological field events.
   - Voice & text journal logger (`Gemini 2.5 Flash` via `/api/parse-journal` + 0-Kbps offline heuristic fallback) converts natural English/Hinglish updates into editable structured events and expenses.
2. **Health Cases — The Intervention → Outcome Loop (`HealthCasesView`)**
   - Farmers upload up to 3 compressed crop photographs and describe symptoms by voice or text (`/api/health-case`).
   - Gemini Vision provides preliminary visible evidence, cautious non-diagnostic explanations, and follow-up questions (**never claims lab-confirmed diagnosis or invents chemical dosages**).
   - Farmers record the intervention taken and its cost (automatically synced to the Cost Ledger), then upload follow-up photos days later for **side-by-side visual change comparison** (`improved`, `persisted`, `worsened`).
3. **Farm Activity & Season Cost Ledger (`CostLedgerView`)**
   - Categorizes Seeds, Fertiliser, Irrigation, Labour, Crop Care, and Transport expenses across the season and calculates average cost per Katha.
4. **NamiMandi Harvest & Season P&L (`HarvestView`)**
   - Connects season input costs directly to buyer offers, transport, *karda* bag deductions, optional moisture shrinkage ($W_f = W_i \times \frac{100 - M_i}{100 - M_f}$), and Gemini *Parchi* OCR auditing (`/api/parse-offer`, `/api/explain-decision`).
   - Moisture-based adjustment is **optional** so farmers without a moisture meter can still compare offers.

---

## Patchy-Internet & Basic Smartphone Design

- Lightweight Vite + React bundle (`~75 KB` gzipped) with client-side image compression.
- Service Worker (`public/sw.js`) caches the application shell offline.
- Built-in **"Test Offline Mode (0 Kbps)"** toggle with `localStorage` persistence and on-device heuristic fallbacks.

---

## Honest Boundaries & Demo Disclosure

- Sample field history (`Field 01 — Katihar Maize`) and sample leaf/parchi images are clearly labeled as **demo data**.
- Visual follow-up comparisons describe visible image differences only—not proof of treatment causation or laboratory diagnosis.
- Verified GoI 2026–27 MSP benchmarks are included as reference only; no fake live weather or market price feeds are used.
