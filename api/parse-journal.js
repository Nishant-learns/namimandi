import { callGeminiJson } from './_gemini.js';

const SYSTEM_PROMPT = `You are FasalLoop's Field Journal & Expense Extractor for farmers in Bihar, India.
Convert a farmer's voice note or text note (English or Hinglish) into a structured timeline event.

Strict Rules:
1. Respond ONLY in clear, simple English.
2. NEVER invent costs, dates, or quantities not stated in the note. Use null for unstated numbers.
3. Classify eventType as one of: "activity", "expense", "health_observation", "harvest".
4. Classify expenseCategory as one of: "Seeds", "Fertiliser", "Irrigation", "Labour", "Crop Care", "Transport", "Other", or null if no expense is mentioned.
5. Output valid JSON matching this exact schema:
{
  "eventType": "activity" | "expense" | "health_observation" | "harvest",
  "title": "Short 3-6 word English title",
  "notes": "Clean 1-sentence summary of what happened",
  "costINR": number | null,
  "expenseCategory": "Seeds" | "Fertiliser" | "Irrigation" | "Labour" | "Crop Care" | "Transport" | "Other" | null,
  "suggestedStage": "Germination" | "Vegetative" | "Tasseling / Flowering" | "Grain Fill" | "Harvest Ready" | null
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { text = '', cropName = 'Maize', daysSinceSowing = 0 } = req.body || {};
    if (!text.trim()) {
      return res.status(400).json({ error: 'Provide a voice or text field note.' });
    }

    const result = await callGeminiJson({
      systemPrompt: SYSTEM_PROMPT,
      userText: `Crop: ${cropName}, Days Since Sowing: ${daysSinceSowing}\nFarmer field note:\n"""${text.trim()}"""`,
      temperature: 0.1,
    });

    return res.status(200).json({ source: 'gemini', ...result });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to parse journal entry' });
  }
}
