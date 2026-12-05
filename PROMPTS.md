# FasalLoop — Prompt Engineering & AI Boundaries

FasalLoop pairs deterministic rules and accounting (`src/lib/moistureMath.js`, `src/lib/fasalStorage.js`) with **Gemini 2.5 Flash** (`api/_gemini.js` with automatic fallback to `gemini-2.5-flash-lite` and `gemini-2.0-flash` on `503`/`429` spikes).

## Serverless Endpoints & Strict Guardrails

1. **`POST /api/parse-journal`**
   - Extracts `{ eventType, title, notes, costINR, expenseCategory, suggestedStage }` from English/Hinglish voice or text notes.
   - Never invents unstated costs; returns an editable draft for farmer confirmation.
2. **`POST /api/health-case`**
   - **Initial mode:** Inspects up to 3 crop photos + notes. Explicitly forbidden from claiming lab-confirmed diagnoses, inventing confidence scores, or prescribing chemical dosages.
   - **Compare mode:** Compares Initial vs. Follow-Up photographs + recorded intervention. Outputs `{ trend, comparisonSummary, visibleChanges, nextQuestions }` while explicitly noting visual comparison is not proof of causation.
3. **`POST /api/parse-offer` & `POST /api/explain-decision`**
   - Audits trader quotes and handwritten *parchi* slips, detects hidden *karda* bag cuts, and explains pre-computed deterministic NamiMandi cash comparisons without recalculating rupee figures.
