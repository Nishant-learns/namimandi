import React, { useEffect, useMemo, useState } from 'react';
import { Printer, Scale, Wifi, WifiOff } from 'lucide-react';
import { SCENARIO_PRESETS } from './lib/crops.js';
import { runNamiMandiAnalysis } from './lib/moistureMath.js';
import {
  clearBatchHistory,
  enqueueOfflineOffer,
  loadBatchHistory,
  loadOfflineQueue,
  removeQueuedOffer,
  saveBatchToHistory,
} from './lib/storage.js';
import OfferParserPanel from './components/OfferParserPanel.jsx';
import BatchInputsPanel from './components/BatchInputsPanel.jsx';
import DecisionResultsPanel from './components/DecisionResultsPanel.jsx';
import AiBriefAndHistory from './components/AiBriefAndHistory.jsx';

export default function App() {
  const [activePresetId, setActivePresetId] = useState(SCENARIO_PRESETS[0].id);
  const [input, setInput] = useState(() => ({ ...SCENARIO_PRESETS[0].input }));
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [batchHistory, setBatchHistory] = useState(() => loadBatchHistory());
  const [offlineQueue, setOfflineQueue] = useState(() => loadOfflineQueue());
  const [syncingQueue, setSyncingQueue] = useState(false);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isOfflineEffective = !browserOnline || simulateOffline;

  const analysis = useMemo(() => runNamiMandiAnalysis(input), [input]);

  const handleFieldChange = (field, value) => {
    setActivePresetId('');
    setInput((prev) => ({ ...prev, [field]: value }));
  };

  const handleSelectPreset = (preset) => {
    setActivePresetId(preset.id);
    setInput({ ...preset.input });
  };

  const handleApplyExtractedFields = (fields) => {
    setActivePresetId('');
    setInput((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(fields)) {
        if (v !== null && v !== undefined && v !== '') {
          next[k] = v;
        }
      }
      if (fields.mandiPricePerQ || fields.mandiName) {
        next.mandiEnabled = true;
      }
      return next;
    });
    document.getElementById('step-batch-inputs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleQueueOffline = (item) => {
    setOfflineQueue(enqueueOfflineOffer(item));
  };

  const handleSyncQueue = async () => {
    if (isOfflineEffective || offlineQueue.length === 0) return;
    setSyncingQueue(true);
    try {
      for (const item of offlineQueue) {
        const resp = await fetch('/api/parse-offer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: item.text,
            imageBase64: item.imageBase64 || '',
            mimeType: item.mimeType || 'image/png',
            currentCropId: item.cropId || input.cropId,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data?.fields) {
            handleApplyExtractedFields(data.fields);
          }
          setOfflineQueue(removeQueuedOffer(item.id));
        }
      }
    } finally {
      setSyncingQueue(false);
    }
  };

  const handleSaveBatch = () => {
    const next = saveBatchToHistory({
      cropName: analysis.crop.name,
      initialWeightQ: analysis.initialWeightQ,
      initialMoisture: analysis.initialMoisture,
      targetMoisture: analysis.targetMoisture,
      bestLabel: analysis.bestOption.label,
      netProceeds: analysis.bestOption.netProceeds,
      advantage: analysis.netAdvantageVsSecond,
    });
    setBatchHistory(next);
  };

  return (
    <div className="min-h-screen flex flex-col bg-ledger-bg text-ledger-ink">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 bg-ledger-surface/95 backdrop-blur border-b border-ledger-border no-print">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-ledger-forest text-white flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5 text-ledger-gold" />
            </div>
            <div>
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-ledger-forest block leading-none">
                NamiMandi
              </span>
              <span className="text-[11px] font-medium text-ledger-muted">
                Bihar Grain Moisture-to-Money &amp; Parchi Auditor
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSimulateOffline((v) => !v)}
              aria-pressed={simulateOffline}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition min-h-[38px] ${
                isOfflineEffective
                  ? 'bg-ledger-goldBg border-ledger-gold text-ledger-ink'
                  : 'bg-white border-ledger-border text-ledger-forest hover:bg-ledger-bg'
              }`}
            >
              {isOfflineEffective ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-ledger-terracotta" />
                  <span>{browserOnline ? 'Simulated Offline (0 Kbps)' : 'Device Offline'}</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Online · Test Offline Mode</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ledger-border bg-white text-xs font-semibold text-ledger-ink hover:bg-ledger-bg transition min-h-[38px]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Slip
            </button>
          </div>
        </div>
      </header>

      {/* Main Portal Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 sm:py-6 space-y-5">
        {/* Hero + Step Navigation + Scenario Presets */}
        <section aria-labelledby="hero-title" className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-1.5">
              <h1 id="hero-title" className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ledger-ink">
                Should You Sell Wet Today or Dry First?
              </h1>
              <p className="text-sm text-ledger-muted leading-relaxed">
                Drying grain removes water weight, so a higher ₹/quintal offer does not always leave more cash in your hand.
                Compare true net take-home proceeds after moisture shrinkage, hidden <strong>karda</strong> bag cuts, and transport.
              </p>
            </div>

            {/* Quick Step Links */}
            <nav aria-label="Workflow steps" className="flex flex-wrap gap-2 no-print">
              <a
                href="#step-offer-audit"
                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-ledger-border hover:border-ledger-forest text-ledger-ink"
              >
                1. Offer / Parchi AI
              </a>
              <a
                href="#step-batch-inputs"
                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-ledger-border hover:border-ledger-forest text-ledger-ink"
              >
                2. Moisture Math
              </a>
              <a
                href="#step-decision-results"
                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-ledger-border hover:border-ledger-forest text-ledger-ink"
              >
                3. Best Decision
              </a>
            </nav>
          </div>

          {/* 1-Click Bihar Presets */}
          <div className="flex flex-wrap items-center gap-2 no-print">
            <span className="text-xs font-bold text-ledger-muted mr-1">Bihar Scenarios:</span>
            {SCENARIO_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  title={preset.summary}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition min-h-[36px] ${
                    active
                      ? 'bg-ledger-forest text-white border-ledger-forest'
                      : 'bg-white text-ledger-ink border-ledger-border hover:bg-ledger-surfaceAlt'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </section>

        <OfferParserPanel
          cropId={input.cropId}
          isOfflineEffective={isOfflineEffective}
          onApplyFields={handleApplyExtractedFields}
          onQueueOffline={handleQueueOffline}
        />

        <BatchInputsPanel input={input} onChangeField={handleFieldChange} />

        <DecisionResultsPanel analysis={analysis} onSaveBatch={handleSaveBatch} />

        <AiBriefAndHistory
          analysis={analysis}
          isOfflineEffective={isOfflineEffective}
          offlineQueue={offlineQueue}
          onSyncQueue={handleSyncQueue}
          syncingQueue={syncingQueue}
          batchHistory={batchHistory}
          onClearHistory={() => setBatchHistory(clearBatchHistory())}
        />
      </main>

      <footer className="border-t border-ledger-border bg-ledger-surface mt-8">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ledger-muted">
          <p>
            <strong>NamiMandi</strong> · Stage 03 Post-Harvest Decision Support (Fair Pricing, Storage &amp; Sale Audit) for Bihar Farmers.
          </p>
          <p>
            Advisory prototype using verified GoI 2026-27 MSP benchmarks &amp; ICAR dry-matter physics. Confirm meter readings &amp; buyer terms before sale.
          </p>
        </div>
      </footer>
    </div>
  );
}
