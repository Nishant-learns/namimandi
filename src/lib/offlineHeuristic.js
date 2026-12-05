/**
 * 0-Kbps client-side heuristic parser & deterministic brief fallback.
 * Ensures farmers still get useful extraction and explanations when signal drops in the field.
 */
export function parseOfferOfflineHeuristic(text = '', currentCropId = 'maize') {
  const clean = text.toLowerCase();
  const fields = {
    cropId: clean.includes('paddy') || clean.includes('dhan')
      ? 'paddy'
      : clean.includes('wheat') || clean.includes('gehun')
        ? 'wheat'
        : clean.includes('maize') || clean.includes('makka')
          ? 'maize'
          : currentCropId,
    initialWeightQ: null,
    initialMoisture: null,
    targetMoisture: null,
    wetPricePerQ: null,
    wetKardaKgPerBag: null,
    wetTransportTotal: null,
    dryPricePerQ: null,
    dryKardaKgPerBag: null,
    dryingCostPerQ: null,
    dryTransportTotal: null,
    mandiName: null,
    mandiPricePerQ: null,
  };

  const weightMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:qtl|quintal|kwintal|q\b)/);
  if (weightMatch) fields.initialWeightQ = Number(weightMatch[1]);

  const moistureMatches = [...clean.matchAll(/(\d+(?:\.\d+)?)\s*%\s*(?:moisture|nami)?/g)].map((m) => Number(m[1]));
  if (moistureMatches.length === 1) {
    if (moistureMatches[0] >= 16) fields.initialMoisture = moistureMatches[0];
    else fields.targetMoisture = moistureMatches[0];
  } else if (moistureMatches.length >= 2) {
    fields.initialMoisture = Math.max(...moistureMatches);
    fields.targetMoisture = Math.min(...moistureMatches);
  }

  const priceMatches = [...clean.matchAll(/(?:rs\.?|₹|rate|@)?\s*(\d{4})\s*(?:\/|\s*per\s*)?(?:qtl|quintal|q)?/g)]
    .map((m) => Number(m[1]))
    .filter((n) => n >= 1200 && n <= 4500);

  if (priceMatches.length === 1) {
    fields.dryPricePerQ = priceMatches[0];
  } else if (priceMatches.length >= 2) {
    fields.wetPricePerQ = Math.min(...priceMatches);
    fields.dryPricePerQ = Math.max(...priceMatches);
  }

  const kardaMatch = clean.match(/(\d+(?:\.\d+)?)\s*kg\s*(?:karda|kadta|cut)/);
  if (kardaMatch) {
    fields.dryKardaKgPerBag = Number(kardaMatch[1]);
  }

  const transportMatch = clean.match(/(?:tempo|bhada|transport|tractor)\s*(?:rs\.?|₹)?\s*(\d{3,5})/);
  if (transportMatch) {
    fields.dryTransportTotal = Number(transportMatch[1]);
  }

  const dryingMatch = clean.match(/(?:drying|sukhai)\s*(?:rs\.?|₹)?\s*(\d{2,3})/);
  if (dryingMatch) {
    fields.dryingCostPerQ = Number(dryingMatch[1]);
  }

  const hiddenTraps = [];
  if (fields.dryKardaKgPerBag) {
    hiddenTraps.push(
      `Offline check flagged ${fields.dryKardaKgPerBag} kg/bag karda (${((fields.dryKardaKgPerBag / 50) * 100).toFixed(1)}% weight deduction).`
    );
  }

  const missingQuestions = [];
  if (fields.targetMoisture == null) missingQuestions.push('Confirm exact target moisture % required by the buyer.');
  if (fields.dryTransportTotal == null) missingQuestions.push('Confirm who pays tempo transport and loading (palledari).');
  missingQuestions.push('Confirm whether moisture is tested on a calibrated digital meter.');

  return {
    source: 'offline-heuristic',
    extractedSummary: 'Parsed locally at 0 Kbps using on-device pattern matching. Queue for Gemini verification when signal returns.',
    fields,
    hiddenTraps,
    missingQuestions,
  };
}

export function buildOfflineDecisionBrief(analysis) {
  const { bestOption, secondOption, netAdvantageVsSecond, shrinkage, breakEvenDryPricePerQ, spoilageRisk, crop } = analysis;

  return {
    source: 'offline-deterministic',
    headlineVerdict: `${bestOption.label} yields ₹${bestOption.netProceeds.toLocaleString('en-IN')} net — ₹${netAdvantageVsSecond.toLocaleString('en-IN')} more than ${secondOption.label}.`,
    whyItWins: [
      shrinkage.dryingNeeded
        ? `Drying from ${analysis.initialMoisture}% to ${analysis.targetMoisture}% removes ${shrinkage.totalWeightLossQ} qtl (${shrinkage.weightLossPct}%) of water and handling weight.`
        : `Grain is already at or below ${analysis.targetMoisture}% target moisture, avoiding drying shrinkage.`,
      `To beat selling wet today, any dry buyer must pay at least ₹${breakEvenDryPricePerQ.toLocaleString('en-IN')}/qtl after karda and transport.`,
      `Benchmark check: ${crop.mspLabel}.`,
    ],
    buyerNegotiationPoints: [
      'Insist on calibrated digital moisture-meter testing rather than manual hand-feel discounts.',
      'Ask for zero karda weight cut per 50 kg bag if grain is already dried to target moisture.',
      'Confirm electronic weighbridge (dharamkanta) slip and same-day UPI/bank payment before unloading.',
    ],
    storageAndRiskPlan: [
      spoilageRisk.summary,
      'Note: Decision-support estimate only; re-check moisture reading after sun-drying before transport.',
    ],
  };
}

export function parseJournalOfflineHeuristic(text = '') {
  const clean = text.toLowerCase();
  const costMatch = clean.match(/(?:rs\.?|₹|spent|cost)\s*(\d{2,6})/) || clean.match(/(\d{2,6})\s*(?:rs|rupees|inr)/);
  const costINR = costMatch ? Number(costMatch[1]) : null;

  let expenseCategory = null;
  if (clean.includes('seed') || clean.includes('beej')) expenseCategory = 'Seeds';
  else if (clean.includes('urea') || clean.includes('dap') || clean.includes('fertil')) expenseCategory = 'Fertiliser';
  else if (clean.includes('irrigat') || clean.includes('water') || clean.includes('diesel') || clean.includes('pump')) expenseCategory = 'Irrigation';
  else if (clean.includes('labour') || clean.includes('weeding')) expenseCategory = 'Labour';
  else if (clean.includes('spray') || clean.includes('pesticide') || clean.includes('fungicide')) expenseCategory = 'Crop Care';
  else if (costINR) expenseCategory = 'Other';

  let eventType = 'activity';
  if (clean.includes('spot') || clean.includes('yellow') || clean.includes('pest') || clean.includes('worm') || clean.includes('blight')) {
    eventType = 'health_observation';
  } else if (clean.includes('harvest') || clean.includes('sold') || clean.includes('yield')) {
    eventType = 'harvest';
  } else if (costINR) {
    eventType = 'expense';
  }

  return {
    source: 'offline-heuristic',
    eventType,
    title: eventType === 'health_observation' ? 'Field Health Note' : expenseCategory ? `${expenseCategory} Activity` : 'Field Update',
    notes: text.trim(),
    costINR,
    expenseCategory,
    suggestedStage: null,
  };
}

