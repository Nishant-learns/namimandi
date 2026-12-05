import { callGeminiJson } from './_gemini.js';

const SYSTEM_PROMPT = `You are NamiMandi's Agricultural Trade & Sale-Slip (Parchi) Auditor for Bihar, India.
Your job is to extract structured grain offer details from messy farmer/trader text (English or Hinglish) OR from an image of a handwritten mandi slip (parchi).

Strict Rules:
1. Respond ONLY in clear, simple English.
2. NEVER invent numbers that are not stated or written. Use null for any missing numeric field.
3. NEVER estimate grain moisture % visually from a crop photo — only extract moisture % if explicitly written/stated as a meter reading or target.
4. Recognize common Bihar trade terms:
   - "qtl" / "quintal" / "kwintal" = 100 kg
   - "karda" / "kadta" / "sutli cut" = extra weight deducted per 50 kg bag (convert to kg per 50 kg bag; e.g., 2% karda = 1 kg per 50 kg bag)
   - "bhada" / "tempo" / "tractor" = transport total in INR
   - "palledari" / "tulai" = loading/weighing fee per quintal
   - "sukhai" = drying cost per quintal
5. Output valid JSON matching this exact schema:
{
  "extractedSummary": "1 crisp English sentence summarizing the quote or parchi",
  "fields": {
    "cropId": "maize" | "paddy" | "wheat" | null,
    "initialWeightQ": number | null,
    "initialMoisture": number | null,
    "targetMoisture": number | null,
    "wetPricePerQ": number | null,
    "wetKardaKgPerBag": number | null,
    "wetTransportTotal": number | null,
    "dryPricePerQ": number | null,
    "dryKardaKgPerBag": number | null,
    "dryingCostPerQ": number | null,
    "dryTransportTotal": number | null,
    "mandiName": string | null,
    "mandiPricePerQ": number | null
  },
  "hiddenTraps": ["short bullet on any deduction, karda, or unfavorable term found"],
  "missingQuestions": ["short bullet on missing info the farmer must ask the buyer before loading"]
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { text = '', imageBase64 = '', mimeType = 'image/png', currentCropId = 'maize' } = req.body || {};

    if (!text.trim() && !imageBase64) {
      return res.status(400).json({ error: 'Provide trader quote text or a parchi image.' });
    }

    const userPrompt = [
      `Current selected crop context: ${currentCropId}.`,
      text.trim() ? `Trader quote / note text:\n"""${text.trim()}"""` : 'No text note provided; inspect the attached handwritten parchi/quote image carefully.',
    ].join('\n\n');

    const result = await callGeminiJson({
      systemPrompt: SYSTEM_PROMPT,
      userText: userPrompt,
      imageBase64: imageBase64 || undefined,
      mimeType,
      temperature: 0.1,
    });

    return res.status(200).json({
      source: 'gemini',
      ...result,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to parse offer' });
  }
}
