import React, { useState } from 'react';
import {
  Check,
  Copy,
  History,
  RefreshCw,
  Sparkles,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { buildOfflineDecisionBrief } from '../lib/offlineHeuristic.js';

export default function AiBriefAndHistory({
  analysis,
  isOfflineEffective,
  offlineQueue,
  onSyncQueue,
  syncingQueue,
  batchHistory,
  onClearHistory,
}) {
  const [brief, setBrief] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const generateBrief = async () => {
    setError('');
    setLoading(true);

    if (isOfflineEffective) {
      setBrief(buildOfflineDecisionBrief(analysis));
      setLoading(false);
      return;
    }

    try {
      const analysisSummary = {
        crop: analysis.crop.name,
        initialWeightQ: analysis.initialWeightQ,
        initialMoisturePct: analysis.initialMoisture,
        targetMoisturePct: analysis.targetMoisture,
        finalDryWeightQ: analysis.shrinkage.finalDryWeightQ,
        waterShrinkageQ: analysis.shrinkage.waterShrinkageQ,
        wetOption: {
          label: analysis.wetPath.label,
          ratePerQ: analysis.wetPath.pricePerQ,
          kardaPct: analysis.wetPath.kardaPct,
          netProceedsINR: analysis.wetPath.netProceeds,
        },
        dryOption: {
          label: analysis.dryPath.label,
          ratePerQ: analysis.dryPath.pricePerQ,
          kardaPct: analysis.dryPath.kardaPct,
          totalCashCostsINR: analysis.dryPath.totalCashCosts,
          netProceedsINR: analysis.dryPath.netProceeds,
        },
        winningOption: analysis.bestOption.label,
        netAdvantageINR: analysis.netAdvantageVsSecond,
        breakEvenDryPricePerQ: analysis.breakEvenDryPricePerQ,
        msp2026_27: analysis.crop.msp2026_27,
        spoilageRisk: analysis.spoilageRisk.label,
      };

      const resp = await fetch('/api/explain-decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisSummary }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to generate brief');
      setBrief(data);
    } catch (err) {
      setBrief(buildOfflineDecisionBrief(analysis));
      setError(`Live AI unreachable (${err.message}). Showing offline deterministic brief.`);
    } finally {
      setLoading(false);
    }
  };

  const handleCopySmsSummary = async () => {
    const smsText = [
      `NamiMandi Decision (${analysis.crop.name}):`,
      `Lot: ${analysis.initialWeightQ} qtl @ ${analysis.initialMoisture}% -> ${analysis.shrinkage.finalDryWeightQ} qtl @ ${analysis.targetMoisture}%`,
      `Best Option: ${analysis.bestOption.label} = Rs ${analysis.bestOption.netProceeds.toLocaleString('en-IN')} net (+Rs ${analysis.netAdvantageVsSecond.toLocaleString('en-IN')})`,
      `Break-even dry rate: Rs ${analysis.breakEvenDryPricePerQ}/qtl`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(smsText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section aria-labelledby="ai-brief-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* AI Brief */}
      <div className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="ai-brief-heading" className="text-base font-bold text-ledger-ink">
              Negotiation &amp; Action Brief
            </h2>
            <p className="text-xs text-ledger-muted">
              Grounded strictly in your computed ledger numbers (zero AI arithmetic).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={handleCopySmsSummary}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ledger-border bg-white text-xs font-semibold text-ledger-ink hover:bg-ledger-bg transition min-h-[38px]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-ledger-forest" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied Summary' : 'Copy SMS Summary'}
            </button>
            <button
              type="button"
              onClick={generateBrief}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ledger-forest text-white text-xs font-semibold hover:bg-ledger-forestSoft disabled:opacity-60 transition min-h-[38px]"
            >
              {isOfflineEffective ? <WifiOff className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
              {loading ? 'Generating...' : isOfflineEffective ? 'Build Offline Brief' : 'Generate Gemini Brief'}
            </button>
          </div>
        </div>

        {error && <p className="text-xs text-ledger-terracotta">{error}</p>}

        {!brief ? (
          <div className="p-3.5 rounded-lg bg-ledger-bg border border-ledger-border text-xs text-ledger-muted">
            Click <strong>Generate Gemini Brief</strong> to create a farmer-ready buyer negotiation checklist and safe-storage action plan for this exact batch.
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg bg-ledger-bg border border-ledger-border">
              <span className="inline-block font-semibold text-[11px] text-ledger-forest mb-1">
                {brief.source === 'gemini' ? 'Gemini 2.5 Flash Brief' : 'Offline Deterministic Brief'}
              </span>
              <p className="text-sm font-bold text-ledger-ink">{brief.headlineVerdict}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-ledger-border bg-white space-y-1.5">
                <p className="font-bold text-ledger-ink">Why This Option Wins</p>
                <ul className="list-disc pl-4 space-y-1 text-ledger-muted">
                  {brief.whyItWins?.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-lg border border-ledger-border bg-white space-y-1.5">
                <p className="font-bold text-ledger-ink">Buyer Negotiation Checklist</p>
                <ul className="list-disc pl-4 space-y-1 text-ledger-muted">
                  {brief.buyerNegotiationPoints?.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            {brief.storageAndRiskPlan?.length > 0 && (
              <div className="p-3 rounded-lg border border-ledger-border bg-ledger-goldBg/50 space-y-1">
                <p className="font-bold text-ledger-ink">Storage &amp; Field Action</p>
                <ul className="list-disc pl-4 space-y-1 text-ledger-ink">
                  {brief.storageAndRiskPlan.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Offline Queue + Saved Batch History */}
      <div className="lg:col-span-5 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        {/* Offline Queue */}
        {offlineQueue.length > 0 && (
          <div className="p-3 rounded-lg bg-ledger-goldBg border border-ledger-gold/40 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ledger-ink">
                Offline AI Sync Queue ({offlineQueue.length})
              </span>
              <button
                type="button"
                disabled={isOfflineEffective || syncingQueue}
                onClick={onSyncQueue}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded bg-ledger-forest text-white disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${syncingQueue ? 'animate-spin' : ''}`} />
                {syncingQueue ? 'Syncing...' : 'Sync with Gemini'}
              </button>
            </div>
            <p className="text-[11px] text-ledger-muted">
              Saved while signal dropped. Turn off Offline Mode to verify with Gemini.
            </p>
          </div>
        )}

        {/* Saved Ledger */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5">
              <History className="w-4 h-4 text-ledger-forest" />
              Saved Farmer Batch Ledger
            </h3>
            {batchHistory.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-ledger-muted hover:text-ledger-terracotta no-print"
              >
                <Trash2 className="w-3 h-3" /> Clear
              </button>
            )}
          </div>

          {batchHistory.length === 0 ? (
            <p className="text-xs text-ledger-muted py-3">
              No saved batches yet. Click <strong>Save Batch Record</strong> above to store comparisons locally for offline field reference.
            </p>
          ) : (
            <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {batchHistory.map((entry) => (
                <li
                  key={entry.id}
                  className="p-2.5 rounded-lg border border-ledger-border bg-ledger-bg text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-ledger-ink truncate">
                      {entry.cropName} · {entry.initialWeightQ} qtl ({entry.initialMoisture}% → {entry.targetMoisture}%)
                    </p>
                    <p className="text-[11px] text-ledger-muted truncate">{entry.bestLabel}</p>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <p className="font-bold text-ledger-forest">₹{entry.netProceeds.toLocaleString('en-IN')}</p>
                    <p className="text-[10px] text-ledger-muted">+₹{entry.advantage.toLocaleString('en-IN')}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
