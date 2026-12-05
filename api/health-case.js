import { callGeminiJson } from './_gemini.js';

const INITIAL_PROMPT = `You are FasalLoop's Crop Health Observation Assistant.
You are inspecting initial field crop photographs and farmer symptom notes.

Strict Rules:
1. Respond ONLY in clear, simple English.
2. NEVER claim a laboratory-confirmed diagnosis.
3. NEVER invent numeric disease confidence percentages or specific chemical/pesticide dosages.
4. Focus on visible evidence in the image/notes, 2-3 plausible non-diagnostic explanations (e.g. fungal leaf spot, nutrient stress, pest feeding, moisture stress), and 3 practical follow-up questions for the farmer.
5. Output valid JSON matching this exact schema:
{
  "summary": "1-2 sentence objective summary of visible crop symptoms",
  "visibleEvidence": ["2-3 short observations strictly grounded in the photo/notes"],
  "possibleExplanations": ["2-3 cautious possibilities without claiming certainty"],
  "followUpQuestions": ["3 short questions to narrow down the issue or check spread"],
  "safeNextStep": "1 cautious non-chemical next step (e.g. inspect 5-10 neighbouring plants, isolate/photograph progress, or consult local KVK/agronomist)"
}`;

const COMPARE_PROMPT = `You are FasalLoop's Visual Follow-Up Comparison Assistant.
You are comparing an INITIAL crop photograph and a FOLLOW-UP crop photograph taken days later, along with the farmer's recorded intervention.

Strict Rules:
1. Respond ONLY in clear, simple English.
2. Describe ONLY visible differences between the two submitted images and notes.
3. NEVER claim proof that the intervention caused any improvement, and NEVER invent chemical dosages or lab diagnoses.
4. Classify trend strictly as one of: "improved", "persisted", "worsened", or "unclear".
5. Output valid JSON matching this exact schema:
{
  "trend": "improved" | "persisted" | "worsened" | "unclear",
  "comparisonSummary": "1-2 sentence objective visual comparison between initial and follow-up photos",
  "visibleChanges": ["2-3 specific visual differences observed across the two dates"],
  "nextQuestions": ["2-3 follow-up check questions for the farmer"]
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      mode = 'initial',
      cropName = 'Maize',
      daysSinceSowing = 38,
      notes = '',
      interventionText = '',
      images = [],
      initialImage = '',
      followUpImage = '',
    } = req.body || {};

    if (mode === 'compare') {
      if (!initialImage || !followUpImage) {
        return res.status(400).json({ error: 'Both initial and follow-up images are required for comparison.' });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error('GEMINI_API_KEY is not configured on the server.');
      }

      const cleanInit = initialImage.replace(/^data:[^;]+;base64,/, '');
      const cleanFollow = followUpImage.replace(/^data:[^;]+;base64,/, '');
      const userPrompt = [
        `Crop: ${cropName}, Days Since Sowing: ${daysSinceSowing}`,
        `Recorded intervention: ${interventionText || 'None recorded'}`,
        `Follow-up farmer notes: ${notes || 'No extra notes'}`,
        'Image 1 is the INITIAL observation. Image 2 is the FOLLOW-UP observation.',
      ].join('\n');

      const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
      let lastErr = null;
      for (const model of models) {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: COMPARE_PROMPT }] },
              contents: [
                {
                  role: 'user',
                  parts: [
                    { text: userPrompt },
                    { inline_data: { mime_type: 'image/jpeg', data: cleanInit } },
                    { inline_data: { mime_type: 'image/jpeg', data: cleanFollow } },
                  ],
                },
              ],
              generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
            }),
          }
        );

        if (resp.status === 503 || resp.status === 429) {
          lastErr = `Model ${model} busy (${resp.status})`;
          continue;
        }
        if (!resp.ok) {
          const errText = await resp.text();
          throw new Error(`Gemini API error (${resp.status}): ${errText.slice(0, 200)}`);
        }
        const data = await resp.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!raw) continue;
        const parsed = JSON.parse(raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
        return res.status(200).json({ source: 'gemini', ...parsed });
      }
      throw new Error(lastErr || 'All Gemini models are currently busy.');
    }

    // Initial assessment mode (supports optional image + text)
    if (!notes.trim() && (!images || images.length === 0)) {
      return res.status(400).json({ error: 'Provide symptom notes or at least one crop photograph.' });
    }

    const result = await callGeminiJson({
      systemPrompt: INITIAL_PROMPT,
      userText: `Crop: ${cropName}, Days Since Sowing: ${daysSinceSowing}\nFarmer observation:\n"""${notes.trim() || 'Inspect the uploaded crop photograph.'}"""`,
      imageBase64: images?.[0] || undefined,
      mimeType: 'image/jpeg',
      temperature: 0.2,
    });

    return res.status(200).json({ source: 'gemini', ...result });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Health case assessment failed' });
  }
}
