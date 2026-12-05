import { CROPS } from './crops.js';

function clampNumber(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function round2(val) {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function roundRupees(val) {
  return Math.round(val);
}

/**
 * Dry-matter conservation weight calculation:
 * W_f = W_i * ((100 - M_i) / (100 - M_f))
 * Adjusted optionally for dry-matter handling/cleaning loss during drying.
 */
export function calculateDryWeight(initialWeightQ, initialMoisture, targetMoisture, handlingLossPct = 0) {
  const wInit = clampNumber(initialWeightQ, 0.1, 10000, 1);
  const mInit = clampNumber(initialMoisture, 5, 45, 20);
  const mTarget = clampNumber(targetMoisture, 5, 40, 14);
  const lossPct = clampNumber(handlingLossPct, 0, 10, 0);

  if (mInit <= mTarget) {
    return {
      dryingNeeded: false,
      theoreticalDryWeightQ: round2(wInit),
      finalDryWeightQ: round2(wInit),
      waterShrinkageQ: 0,
      handlingLossQ: 0,
      totalWeightLossQ: 0,
      weightLossPct: 0,
    };
  }

  const theoreticalDryWeightQ = wInit * ((100 - mInit) / (100 - mTarget));
  const handlingLossQ = theoreticalDryWeightQ * (lossPct / 100);
  const finalDryWeightQ = Math.max(0, theoreticalDryWeightQ - handlingLossQ);
  const totalWeightLossQ = wInit - finalDryWeightQ;

  return {
    dryingNeeded: true,
    theoreticalDryWeightQ: round2(theoreticalDryWeightQ),
    finalDryWeightQ: round2(finalDryWeightQ),
    waterShrinkageQ: round2(wInit - theoreticalDryWeightQ),
    handlingLossQ: round2(handlingLossQ),
    totalWeightLossQ: round2(totalWeightLossQ),
    weightLossPct: round2((totalWeightLossQ / wInit) * 100),
  };
}

/**
 * Evaluates net take-home proceeds for any single buyer/channel option.
 */
export function evaluateSellingPath({
  id,
  label,
  rawWeightQ,
  initialWeightQ,
  pricePerQ,
  kardaKgPerBag = 0,
  transportTotal = 0,
  dryingCostTotal = 0,
  palledariPerQ = 0,
  extraFeesTotal = 0,
  mspPerQ = 0,
}) {
  const wRaw = Math.max(0, Number(rawWeightQ) || 0);
  const wInit = Math.max(0.1, Number(initialWeightQ) || 1);
  const price = Math.max(0, Number(pricePerQ) || 0);
  const kardaKg = clampNumber(kardaKgPerBag, 0, 10, 0);
  const transport = Math.max(0, Number(transportTotal) || 0);
  const dryingCost = Math.max(0, Number(dryingCostTotal) || 0);
  const palledari = Math.max(0, Number(palledariPerQ) || 0) * wRaw;
  const extraFees = Math.max(0, Number(extraFeesTotal) || 0);

  const kardaFraction = kardaKg / 50;
  const kardaWeightLossQ = wRaw * kardaFraction;
  const payableWeightQ = Math.max(0, wRaw - kardaWeightLossQ);
  const grossBeforeKarda = wRaw * price;
  const grossRevenue = payableWeightQ * price;
  const kardaHiddenCost = kardaWeightLossQ * price;

  const totalCashCosts = transport + dryingCost + palledari + extraFees;
  const netProceeds = grossRevenue - totalCashCosts;
  const effectivePerInitialQ = netProceeds / wInit;
  const effectivePriceAfterKarda = wRaw > 0 ? grossRevenue / wRaw : price;

  return {
    id,
    label,
    rawWeightQ: round2(wRaw),
    kardaPct: round2(kardaFraction * 100),
    kardaWeightLossQ: round2(kardaWeightLossQ),
    payableWeightQ: round2(payableWeightQ),
    pricePerQ: roundRupees(price),
    effectivePriceAfterKarda: roundRupees(effectivePriceAfterKarda),
    mspDeltaPerQ: mspPerQ > 0 ? roundRupees(effectivePriceAfterKarda - mspPerQ) : 0,
    grossBeforeKarda: roundRupees(grossBeforeKarda),
    grossRevenue: roundRupees(grossRevenue),
    kardaHiddenCost: roundRupees(kardaHiddenCost),
    transportTotal: roundRupees(transport),
    dryingCostTotal: roundRupees(dryingCost),
    palledariCostTotal: roundRupees(palledari),
    extraFeesTotal: roundRupees(extraFees),
    totalCashCosts: roundRupees(totalCashCosts),
    netProceeds: roundRupees(netProceeds),
    effectivePerInitialQ: roundRupees(effectivePerInitialQ),
  };
}

/**
 * Assesses fungal/aflatoxin spoilage risk during holding or sun-drying based on moisture and days.
 */
export function assessSpoilageRisk(cropId, initialMoisture, dryingDays) {
  const crop = CROPS[cropId] || CROPS.maize;
  const m = Number(initialMoisture) || 14;
  const days = Math.max(0, Number(dryingDays) || 0);

  if (m <= crop.safeStorageMoisturePct) {
    return {
      level: 'LOW',
      label: 'Safe Storage Moisture',
      safeWindowHours: 720,
      summary: `Moisture (${m}%) is at or below safe threshold (${crop.safeStorageMoisturePct}%). Safe for clean sack or PUSA bin storage.`,
    };
  }
  if (m >= crop.criticalSpoilageMoisturePct) {
    return {
      level: days >= 3 ? 'HIGH' : 'MODERATE',
      label: days >= 3 ? 'High Heating & Fungal Risk' : 'Urgent Thin-Spreading Required',
      safeWindowHours: 48,
      summary: `Above ${crop.criticalSpoilageMoisturePct}% moisture, bagged grain heats up within 24-48 hours. Spread in a thin layer (<5 cm) immediately and avoid sealed plastic sheets overnight.`,
    };
  }
  return {
    level: days >= 4 ? 'MODERATE' : 'LOW',
    label: 'Moderate Holding Caution',
    safeWindowHours: 96,
    summary: `Between ${crop.safeStorageMoisturePct}% and ${crop.criticalSpoilageMoisturePct}% moisture, turn grain every 4-6 hours during sun-drying to prevent uneven moisture pockets.`,
  };
}

/**
 * Full deterministic financial & physical comparison across Selling Wet, Drying Locally, and Regional Mandi.
 */
export function runNamiMandiAnalysis(rawInput) {
  const crop = CROPS[rawInput?.cropId] || CROPS.maize;
  const initialWeightQ = clampNumber(rawInput?.initialWeightQ, 0.5, 5000, 20);
  const initialMoisture = clampNumber(rawInput?.initialMoisture, 8, 42, 20);
  const targetMoisture = clampNumber(rawInput?.targetMoisture, 8, 35, crop.safeStorageMoisturePct);
  const handlingLossPct = clampNumber(rawInput?.dryingHandlingLossPct, 0, 5, 0.5);
  const dryingDays = clampNumber(rawInput?.dryingDays, 0, 20, 3);

  const shrinkage = calculateDryWeight(initialWeightQ, initialMoisture, targetMoisture, handlingLossPct);
  const dryingNeeded = shrinkage.dryingNeeded;
  const totalDryingCost = dryingNeeded
    ? Math.max(0, Number(rawInput?.dryingCostPerQ) || 0) * initialWeightQ
    : 0;

  const wetPath = evaluateSellingPath({
    id: 'wet',
    label: 'Option A: Sell Wet Now',
    rawWeightQ: initialWeightQ,
    initialWeightQ,
    pricePerQ: rawInput?.wetPricePerQ,
    kardaKgPerBag: rawInput?.wetKardaKgPerBag,
    transportTotal: rawInput?.wetTransportTotal,
    dryingCostTotal: 0,
    palledariPerQ: rawInput?.wetPalledariPerQ,
    extraFeesTotal: 0,
    mspPerQ: crop.msp2026_27,
  });

  const dryWeightForDryPaths = shrinkage.finalDryWeightQ;
  const dryPath = evaluateSellingPath({
    id: 'dry',
    label: 'Option B: Dry First & Sell',
    rawWeightQ: dryWeightForDryPaths,
    initialWeightQ,
    pricePerQ: rawInput?.dryPricePerQ,
    kardaKgPerBag: rawInput?.dryKardaKgPerBag,
    transportTotal: rawInput?.dryTransportTotal,
    dryingCostTotal: totalDryingCost,
    palledariPerQ: rawInput?.dryPalledariPerQ,
    extraFeesTotal: 0,
    mspPerQ: crop.msp2026_27,
  });

  const paths = [wetPath, dryPath];

  if (rawInput?.mandiEnabled) {
    const mandiPath = evaluateSellingPath({
      id: 'mandi',
      label: `Option C: Dry & Haul (${rawInput?.mandiName || 'Regional Mandi'})`,
      rawWeightQ: dryWeightForDryPaths,
      initialWeightQ,
      pricePerQ: rawInput?.mandiPricePerQ,
      kardaKgPerBag: rawInput?.mandiKardaKgPerBag,
      transportTotal: rawInput?.mandiTransportTotal,
      dryingCostTotal: totalDryingCost,
      palledariPerQ: rawInput?.mandiPalledariPerQ,
      extraFeesTotal: rawInput?.mandiExtraFeesTotal,
      mspPerQ: crop.msp2026_27,
    });
    paths.push(mandiPath);
  }

  const breakEvenDryPricePerQ =
    dryPath.payableWeightQ > 0
      ? roundRupees((wetPath.netProceeds + dryPath.totalCashCosts) / dryPath.payableWeightQ)
      : 0;

  const sorted = [...paths].sort((a, b) => b.netProceeds - a.netProceeds);
  const bestOption = sorted[0];
  const secondOption = sorted[1];
  const netAdvantageVsSecond = bestOption.netProceeds - secondOption.netProceeds;
  const dryVsWetDelta = dryPath.netProceeds - wetPath.netProceeds;

  const moistureCurve = [12, 14, 16, 18, 20, 22, 24].map((mPoint) => {
    const simShrink = calculateDryWeight(initialWeightQ, mPoint, targetMoisture, handlingLossPct);
    const simDryingCost = simShrink.dryingNeeded
      ? Math.max(0, Number(rawInput?.dryingCostPerQ) || 0) * initialWeightQ
      : 0;
    const simDry = evaluateSellingPath({
      id: `sim-${mPoint}`,
      label: `${mPoint}% moisture`,
      rawWeightQ: simShrink.finalDryWeightQ,
      initialWeightQ,
      pricePerQ: rawInput?.dryPricePerQ,
      kardaKgPerBag: rawInput?.dryKardaKgPerBag,
      transportTotal: rawInput?.dryTransportTotal,
      dryingCostTotal: simDryingCost,
      palledariPerQ: rawInput?.dryPalledariPerQ,
      mspPerQ: crop.msp2026_27,
    });
    return {
      moisturePct: mPoint,
      dryWeightQ: simShrink.finalDryWeightQ,
      dryNetProceeds: simDry.netProceeds,
      wetNetProceeds: wetPath.netProceeds,
      netDiff: simDry.netProceeds - wetPath.netProceeds,
    };
  });

  const spoilageRisk = assessSpoilageRisk(crop.id, initialMoisture, dryingDays);

  const alerts = [];
  if (dryPath.kardaHiddenCost > 0) {
    alerts.push(
      `Dry offer deducts ${dryPath.kardaPct}% (${dryPath.kardaWeightLossQ} qtl) as karda, silently cutting ₹${dryPath.kardaHiddenCost.toLocaleString('en-IN')} from revenue.`
    );
  }
  if (wetPath.kardaHiddenCost > 0) {
    alerts.push(
      `Wet offer includes ${wetPath.kardaPct}% karda deduction (-₹${wetPath.kardaHiddenCost.toLocaleString('en-IN')}).`
    );
  }
  if (bestOption.pricePerQ < crop.msp2026_27) {
    alerts.push(
      `Top buyer rate (₹${bestOption.pricePerQ.toLocaleString('en-IN')}/qtl) is ₹${(crop.msp2026_27 - bestOption.pricePerQ).toLocaleString('en-IN')}/qtl below GoI 2026-27 MSP (₹${crop.msp2026_27.toLocaleString('en-IN')}/qtl). Check nearby PACS procurement.`
    );
  }
  if (dryingNeeded && dryPath.pricePerQ <= breakEvenDryPricePerQ && bestOption.id === 'wet') {
    alerts.push(
      `At ₹${dryPath.pricePerQ}/qtl, drying loses ₹${Math.abs(dryVsWetDelta).toLocaleString('en-IN')} compared to selling wet today. You need at least ₹${breakEvenDryPricePerQ.toLocaleString('en-IN')}/qtl dry price just to break even.`
    );
  }

  return {
    crop,
    initialWeightQ,
    initialMoisture,
    targetMoisture,
    handlingLossPct,
    dryingDays,
    shrinkage,
    paths,
    wetPath,
    dryPath,
    bestOption,
    secondOption,
    netAdvantageVsSecond,
    dryVsWetDelta,
    breakEvenDryPricePerQ,
    dryPriceMarginAboveBreakEven: dryPath.pricePerQ - breakEvenDryPricePerQ,
    moistureCurve,
    spoilageRisk,
    alerts,
  };
}
