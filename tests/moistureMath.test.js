import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDryWeight, evaluateSellingPath, runNamiMandiAnalysis } from '../src/lib/moistureMath.js';

test('calculateDryWeight matches exact ICAR dry-matter conservation physics', () => {
  const res = calculateDryWeight(20, 20, 14, 0);
  assert.equal(res.dryingNeeded, true);
  assert.equal(res.theoreticalDryWeightQ, 18.6);
  assert.equal(res.finalDryWeightQ, 18.6);
  assert.equal(res.waterShrinkageQ, 1.4);
});

test('calculateDryWeight handles already-dry grain without shrinkage', () => {
  const res = calculateDryWeight(15, 13, 14, 0.5);
  assert.equal(res.dryingNeeded, false);
  assert.equal(res.finalDryWeightQ, 15);
  assert.equal(res.waterShrinkageQ, 0);
});

test('evaluateSellingPath deducts karda per 50kg bag accurately', () => {
  const path = evaluateSellingPath({
    id: 'test',
    label: 'Test',
    rawWeightQ: 20,
    initialWeightQ: 20,
    pricePerQ: 2500,
    kardaKgPerBag: 1.5, // 3% cut => 0.6 qtl cut => 19.4 qtl payable
    transportTotal: 500,
    dryingCostTotal: 0,
    palledariPerQ: 0,
  });
  assert.equal(path.kardaPct, 3);
  assert.equal(path.payableWeightQ, 19.4);
  assert.equal(path.grossRevenue, 48500);
  assert.equal(path.netProceeds, 48000);
});

test('runNamiMandiAnalysis break-even dry price ties wet net proceeds', () => {
  const analysis = runNamiMandiAnalysis({
    cropId: 'maize',
    initialWeightQ: 20,
    initialMoisture: 20,
    targetMoisture: 14,
    dryingHandlingLossPct: 0,
    dryingDays: 3,
    wetPricePerQ: 2300,
    wetKardaKgPerBag: 0,
    wetTransportTotal: 800,
    wetPalledariPerQ: 0,
    dryPricePerQ: 2550,
    dryKardaKgPerBag: 0,
    dryingCostPerQ: 20,
    dryTransportTotal: 800,
    dryPalledariPerQ: 0,
    mandiEnabled: false,
  });

  // Wet net: 20 * 2300 - 800 = 45200
  // Dry net: 18.6 * 2550 - (400 + 800) = 47430 - 1200 = 46230
  assert.equal(analysis.wetPath.netProceeds, 45200);
  assert.equal(analysis.dryPath.netProceeds, 46230);
  assert.equal(analysis.bestOption.id, 'dry');
  // Break-even: (45200 + 1200) / 18.6 = 2494.62 -> rounded 2495
  assert.equal(analysis.breakEvenDryPricePerQ, 2495);
});
