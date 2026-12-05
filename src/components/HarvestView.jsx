import React, { useMemo } from 'react';
import { SCENARIO_PRESETS } from '../lib/crops.js';
import { runNamiMandiAnalysis } from '../lib/moistureMath.js';
import OfferParserPanel from './OfferParserPanel.jsx';
import BatchInputsPanel from './BatchInputsPanel.jsx';
import DecisionResultsPanel from './DecisionResultsPanel.jsx';
import AiBriefAndHistory from './AiBriefAndHistory.jsx';

export default function HarvestView({
  field,
  seasonExpenses,
  isOfflineEffective,
  offlineQueue,
  onQueueOffline,
  onSyncQueue,
  syncingQueue,
  batchHistory,
  onSaveBatch,
  onClearHistory,
  onUpdateHarvestConfig,
}) {
  const input = field.harvestConfig;

  const effectiveInput = useMemo(() => {
    if (input.moistureEnabled === false) {
      return {
        ...input,
        initialMoisture: input.targetMoisture,
        dryingCostPerQ: 0,
        dryingHandlingLossPct: 0,
      };
    }
    return input;
  }, [input]);

  const analysis = useMemo(() => runNamiMandiAnalysis(effectiveInput), [effectiveInput]);
  const estimatedSeasonProfit = analysis.bestOption.netProceeds - seasonExpenses.totalINR;

  const handleFieldChange = (key, val) => {
    onUpdateHarvestConfig({ ...input, [key]: val });
  };

  const handleApplyExtracted = (fields) => {
    const next = { ...input };
    for (const [k, v] of Object.entries(fields)) {
      if (v !== null && v !== undefined && v !== '') next[k] = v;
    }
    if (fields.mandiPricePerQ || fields.mandiName) next.mandiEnabled = true;
    onUpdateHarvestConfig(next);
  };

  return (
    <div className="space-y-5">
      {/* Season P&L Banner connecting Field Costs -> Harvest Sale */}
      <section className="rounded-xl bg-ledger-surface border border-ledger-border p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-ledger-ink">
            NamiMandi Harvest &amp; Season Net Return ({field.name})
          </h2>
          <p className="text-xs text-ledger-muted">
            Connects your recorded season input costs directly with buyer offers, deductions, and optional moisture shrinkage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <div className="text-right">
            <p className="text-[11px] text-ledger-muted">Best Sale Net</p>
            <p className="text-base font-bold font-mono text-ledger-ink">
              ₹{analysis.bestOption.netProceeds.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-ledger-muted">Season Input Costs</p>
            <p className="text-base font-bold font-mono text-ledger-terracotta">
              -₹{seasonExpenses.totalINR.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="text-right pl-3 border-l border-ledger-border">
            <p className="text-[11px] font-semibold text-ledger-forest">Estimated Season Net Profit</p>
            <p className={`text-lg font-extrabold font-mono ${estimatedSeasonProfit >= 0 ? 'text-ledger-forest' : 'text-ledger-terracotta'}`}>
              {estimatedSeasonProfit >= 0 ? '+' : ''}₹{estimatedSeasonProfit.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </section>

      {/* Optional Moisture Adjustment Toggle + Presets */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-ledger-surface border border-ledger-border rounded-xl p-3.5">
        <label className="inline-flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-bold text-ledger-ink">
          <input
            type="checkbox"
            checked={input.moistureEnabled !== false}
            onChange={(e) => handleFieldChange('moistureEnabled', e.target.checked)}
            className="w-4 h-4 accent-ledger-forest rounded"
          />
          Enable Moisture-Meter Weight Adjustment (Optional — uncheck if selling without a meter reading)
        </label>

        <div className="flex flex-wrap gap-2">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onUpdateHarvestConfig({ moistureEnabled: true, ...preset.input })}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-ledger-border bg-ledger-bg hover:bg-ledger-surfaceAlt text-ledger-ink"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <OfferParserPanel
        cropId={input.cropId}
        isOfflineEffective={isOfflineEffective}
        onApplyFields={handleApplyExtracted}
        onQueueOffline={onQueueOffline}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5">
          <BatchInputsPanel input={effectiveInput} onChangeField={handleFieldChange} />
        </div>
        <div className="lg:col-span-7 lg:sticky lg:top-20">
          <DecisionResultsPanel
            analysis={analysis}
            onSaveBatch={() => onSaveBatch(analysis)}
          />
        </div>
      </div>

      <AiBriefAndHistory
        analysis={analysis}
        isOfflineEffective={isOfflineEffective}
        offlineQueue={offlineQueue}
        onSyncQueue={onSyncQueue}
        syncingQueue={syncingQueue}
        batchHistory={batchHistory}
        onClearHistory={onClearHistory}
      />
    </div>
  );
}
