# NamiMandi — Prompt Engineering & AI Architecture

NamiMandi enforces a strict **Deterministic-vs-AI Separation of Concerns** so large language models never hallucinate rupee arithmetic or invent market figures.

## Architectural Boundary

| Responsibility | Engine | Reason |
| :--- | :--- | :--- |
| Water-shrinkage physics ($W_f = W_i \times \frac{100 - M_i}{100 - M_f}$), *karda* bag cuts, break-even dry price, net take-home cash, and sensitivity curve | **Deterministic JavaScript Engine** (`src/lib/moistureMath.js`) | Zero arithmetic hallucination; executes at 0 Kbps offline; 100% unit-tested (`npm test`). |
| Unstructured Hinglish/English buyer quote parsing, handwritten *parchi* (sale slip) Vision OCR, missing-term detection | **Gemini 2.5 Flash** (`api/parse-offer.js`) + 0-Kbps Regex Fallback (`src/lib/offlineHeuristic.js`) | Handles messy real-world trader phrasing and handwritten slips without forcing farmers into rigid forms. |
| Grounded negotiation checklist & storage action plan | **Gemini 2.5 Flash** (`api/explain-decision.js`) + Deterministic Fallback | Translates verified ledger numbers into clear, actionable buyer questions. |

---

## Guardrails Built Into Every Prompt

1. **Strict JSON Output (`responseMimeType: "application/json"`):** Eliminates fragile text parsing.
2. **No Numeric Invention:** Both system prompts explicitly forbid inventing missing prices/weights (`null` when unstated) or recalculating rupee totals.
3. **No Visual Moisture Guessing:** `api/parse-offer.js` explicitly prohibits estimating grain moisture % from crop photos—moisture % is only extracted if explicitly written on a slip or stated as a meter reading.
4. **English Evaluation Compliance:** All UI copy, extracted summaries, and decision briefs are generated in clear English.
