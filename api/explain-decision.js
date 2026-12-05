import { callGeminiJson } from './_gemini.js';

const SYSTEM_PROMPT = `You are NamiMandi's Post-Harvest Financial & Storage Decision Advisor for Bihar farmers.
You receive pre-computed, verified numbers from a deterministic grain-physics calculator.

Strict Rules:
1. Respond ONLY in clear, accessible English.
2. NEVER recalculate or invent rupee amounts — cite ONLY the exact numbers provided in the input JSON.
3. Be objective: if selling wet today beats drying, clearly advise selling wet; if drying wins, explain why after shrinkage and costs.
4. Note clearly that this is decision support, not a market guarantee.
5. Output valid JSON matching this exact schema:
{
  "headlineVerdict": "1 crisp sentence stating best option and exact net rupee advantage",
  "whyItWins": ["2 to 3 short bullets citing shrinkage weight, karda cuts, and drying/transport costs"],
  "buyerNegotiationPoints": ["3 specific questions/points the farmer can use with the buyer before loading grain"],
  "storageAndRiskPlan": ["2 practical steps based on the batch moisture % and safe holding window"]
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { analysisSummary } = req.body || {};
    if (!analysisSummary) {
      return res.status(400).json({ error: 'Missing analysisSummary payload.' });
    }

    const result = await callGeminiJson({
      systemPrompt: SYSTEM_PROMPT,
      userText: `Verified deterministic batch calculation:\n${JSON.stringify(analysisSummary, null, 2)}`,
      temperature: 0.25,
    });

    return res.status(200).json({
      source: 'gemini',
      ...result,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to generate decision brief' });
  }
}
