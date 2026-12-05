import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Droplets,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';

function formatINR(amount) {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function SensitivityChart({ curve, wetNetProceeds, currentInitialMoisture }) {
  const width = 520;
  const height = 180;
  const padX = 48;
  const padY = 22;
  const values = [...curve.map((p) => p.dryNetProceeds), wetNetProceeds];
  const minVal = Math.min(...values) * 0.96;
  const maxVal = Math.max(...values) * 1.03;
  const span = Math.max(1, maxVal - minVal);

  const getX = (idx) => padX + (idx / (curve.length - 1)) * (width - padX * 1.3);
  const getY = (val) => height - padY - ((val - minVal) / span) * (height - padY * 2);

  const points = curve.map((p, idx) => `${getX(idx)},${getY(p.dryNetProceeds)}`).join(' ');
  const wetY = getY(wetNetProceeds);

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label="Moisture sensitivity chart comparing net proceeds when drying versus selling wet today"
      >
        {/* Horizontal Sell Wet Baseline */}
        <line
          x1={padX}
          y1={wetY}
          x2={width - 16}
          y2={wetY}
          stroke="#B54321"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <text x={padX + 4} y={Math.max(14, wetY - 6)} fill="#B54321" fontSize="10" fontWeight="600">
          Sell Wet Today ({formatINR(wetNetProceeds)})
        </text>

        {/* Dry Curve */}
        <polyline fill="none" stroke="#143325" strokeWidth="2.5" points={points} />

        {curve.map((p, idx) => {
          const cx = getX(idx);
          const cy = getY(p.dryNetProceeds);
          const isCurrent = Math.abs(p.moisturePct - currentInitialMoisture) <= 1;
          return (
            <g key={p.moisturePct}>
              <circle
                cx={cx}
                cy={cy}
                r={isCurrent ? 5 : 3.5}
                fill={p.netDiff >= 0 ? '#143325' : '#B54321'}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              <text x={cx} y={height - 5} textAnchor="middle" fill="#525C56" fontSize="10">
                {p.moisturePct}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function DecisionResultsPanel({ analysis, onSaveBatch }) {
  const [showFormula, setShowFormula] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const {
    crop,
    initialWeightQ,
    initialMoisture,
    targetMoisture,
    shrinkage,
    paths,
    bestOption,
    secondOption,
    netAdvantageVsSecond,
    breakEvenDryPricePerQ,
    moistureCurve,
    spoilageRisk,
    alerts,
  } = analysis;

  const riskStyles = {
    LOW: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    MODERATE: 'bg-ledger-goldBg border-ledger-gold/40 text-ledger-ink',
    HIGH: 'bg-ledger-terracottaBg border-ledger-terracotta/40 text-ledger-terracotta',
  }[spoilageRisk.level];

  const handleSave = () => {
    onSaveBatch();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <section
      id="step-decision-results"
      aria-labelledby="decision-heading"
      className="space-y-4"
    >
      {/* Hero Verdict Banner */}
      <div className="rounded-xl bg-ledger-forest text-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-ledger-gold">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-ledger-gold text-ledger-ink text-[11px] font-bold">
                3
              </span>
              <span>STEP 3 · VERIFIED BEST DECISION</span>
            </div>
            <h2 id="decision-heading" className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {bestOption.label}
            </h2>
            <p className="text-sm text-white/85">
              Net take-home <strong className="tabular-nums text-white">{formatINR(bestOption.netProceeds)}</strong> —{' '}
              <strong className="tabular-nums text-ledger-gold">+{formatINR(netAdvantageVsSecond)}</strong> higher than{' '}
              {secondOption.label}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-ledger-forest text-xs font-bold hover:bg-ledger-bg transition min-h-[40px]"
            >
              {savedToast ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              {savedToast ? 'Saved to Ledger' : 'Save Batch Record'}
            </button>
          </div>
        </div>

        {/* 4 Key KPI Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4 pt-4 border-t border-white/15">
          <div>
            <p className="text-[11px] text-white/75">Dry Weight After Shrinkage</p>
            <p className="text-lg font-bold font-mono tabular-nums">
              {shrinkage.finalDryWeightQ} qtl{' '}
              <span className="text-xs font-normal text-white/75">
                (-{shrinkage.totalWeightLossQ} qtl)
              </span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/75">Break-Even Dry Price</p>
            <p className="text-lg font-bold font-mono tabular-nums text-ledger-gold">
              {formatINR(breakEvenDryPricePerQ)}/qtl
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/75">Best Effective Return</p>
            <p className="text-lg font-bold font-mono tabular-nums">
              {formatINR(bestOption.effectivePerInitialQ)}/initial qtl
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/75">GoI 2026-27 MSP Gap</p>
            <p className="text-lg font-bold font-mono tabular-nums">
              {bestOption.mspDeltaPerQ >= 0 ? '+' : ''}
              {formatINR(bestOption.mspDeltaPerQ)}/qtl
            </p>
          </div>
        </div>
      </div>

      {/* Audit Alerts */}
      {alerts.length > 0 && (
        <div className="rounded-xl border border-ledger-terracotta/30 bg-ledger-terracottaBg p-3.5 space-y-1.5">
          <p className="text-xs font-bold text-ledger-terracotta flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Financial &amp; Deduction Audit Alerts
          </p>
          <ul className="text-xs text-ledger-ink space-y-1 list-disc pl-5">
            {alerts.map((a, idx) => (
              <li key={idx}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Side-by-Side Ledger Table */}
      <div className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-ledger-ink">Side-by-Side Cash Ledger</h3>
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            className="text-xs font-semibold text-ledger-forest hover:underline no-print"
          >
            {showFormula ? 'Hide Grain Physics Formula' : 'Show Grain Physics Formula'}
          </button>
        </div>

        {showFormula && (
          <div className="mb-4 p-3 rounded-lg bg-ledger-bg border border-ledger-border text-xs text-ledger-ink space-y-1">
            <p className="font-mono font-semibold">
              W_dry = W_initial × (100 - M_initial) / (100 - M_target)
            </p>
            <p className="text-ledger-muted">
              For {initialWeightQ} qtl at {initialMoisture}% dried to {targetMoisture}%: theoretical dry weight ={' '}
              <strong className="tabular-nums">{shrinkage.theoreticalDryWeightQ} qtl</strong> ({shrinkage.waterShrinkageQ} qtl water evaporated),
              minus {shrinkage.handlingLossQ} qtl cleaning loss = <strong className="tabular-nums">{shrinkage.finalDryWeightQ} qtl</strong>.
            </p>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-ledger-border text-ledger-muted text-xs">
                <th className="py-2 pr-3 font-semibold">Ledger Line</th>
                {paths.map((p) => (
                  <th key={p.id} className="py-2 px-3 font-bold text-ledger-ink text-right whitespace-nowrap">
                    {p.label.replace(/^Option [A-C]: /, '')}
                    {p.id === bestOption.id && (
                      <span className="ml-1.5 inline-block px-1.5 py-0.5 text-[10px] rounded bg-ledger-forest text-white">
                        BEST
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ledger-border/60 tabular-nums">
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Sale Weight</td>
                {paths.map((p) => (
                  <td key={p.id} className="py-2 px-3 text-right font-mono">{p.rawWeightQ} qtl</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Payable After Karda Cut</td>
                {paths.map((p) => (
                  <td key={p.id} className="py-2 px-3 text-right font-mono">
                    {p.payableWeightQ} qtl {p.kardaPct > 0 ? `(-${p.kardaPct}%)` : ''}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Quoted Rate</td>
                {paths.map((p) => (
                  <td key={p.id} className="py-2 px-3 text-right font-mono">{formatINR(p.pricePerQ)}/qtl</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Hidden Karda Loss</td>
                {paths.map((p) => (
                  <td key={p.id} className="py-2 px-3 text-right font-mono text-ledger-terracotta">
                    {p.kardaHiddenCost > 0 ? `-${formatINR(p.kardaHiddenCost)}` : '₹0'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Drying + Transport + Fees</td>
                {paths.map((p) => (
                  <td key={p.id} className="py-2 px-3 text-right font-mono text-ledger-terracotta">
                    -{formatINR(p.totalCashCosts)}
                  </td>
                ))}
              </tr>
              <tr className="bg-ledger-bg font-bold">
                <td className="py-2.5 pr-3 text-ledger-ink">Estimated Net Take-Home</td>
                {paths.map((p) => (
                  <td
                    key={p.id}
                    className={`py-2.5 px-3 text-right font-mono text-base ${
                      p.id === bestOption.id ? 'text-ledger-forest' : 'text-ledger-ink'
                    }`}
                  >
                    {formatINR(p.netProceeds)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Sensitivity Curve & Spoilage Guard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-ledger-forest" />
              Moisture Sensitivity (12% to 24% Starting Moisture)
            </h3>
            <span className="text-[11px] text-ledger-muted">Fixed dry rate {formatINR(analysis.dryPath.pricePerQ)}/qtl</span>
          </div>
          <SensitivityChart
            curve={moistureCurve}
            wetNetProceeds={analysis.wetPath.netProceeds}
            currentInitialMoisture={initialMoisture}
          />
          <p className="text-xs text-ledger-muted mt-1">
            Points above the red dashed line beat selling wet today; points below lose money if dried at current rates.
          </p>
        </div>

        <div className="lg:col-span-5 bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm flex flex-col justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5 mb-2">
              <ShieldAlert className="w-4 h-4 text-ledger-gold" />
              Post-Harvest Storage &amp; Spoilage Radar
            </h3>
            <div className={`p-3 rounded-lg border text-xs space-y-1.5 ${riskStyles}`}>
              <div className="flex items-center justify-between font-bold">
                <span>{spoilageRisk.label}</span>
                <span className="font-mono tabular-nums">~{spoilageRisk.safeWindowHours}h window</span>
              </div>
              <p className="leading-relaxed">{spoilageRisk.summary}</p>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-ledger-bg border border-ledger-border text-xs text-ledger-muted flex items-start gap-2">
            <Droplets className="w-4 h-4 text-ledger-forest shrink-0 mt-0.5" />
            <span>
              <strong className="text-ledger-ink">{crop.name}:</strong> {crop.note}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
