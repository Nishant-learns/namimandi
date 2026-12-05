const MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

async function requestModel({ model, apiKey, systemPrompt, parts, temperature }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
      },
    }),
  });
}

export async function callGeminiJson({ systemPrompt, userText, imageBase64, mimeType, temperature = 0.2 }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const parts = [{ text: userText }];
  if (imageBase64) {
    const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
    parts.push({
      inline_data: {
        mime_type: mimeType || 'image/png',
        data: cleanBase64,
      },
    });
  }

  let lastError = null;
  for (const model of MODELS) {
    const response = await requestModel({ model, apiKey, systemPrompt, parts, temperature });

    if (response.status === 503 || response.status === 429) {
      lastError = `Model ${model} temporarily unavailable (${response.status})`;
      continue;
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 220)}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      lastError = `Model ${model} returned empty output`;
      continue;
    }

    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    return JSON.parse(cleaned);
  }

  throw new Error(lastError || 'All Gemini models are currently busy.');
}
