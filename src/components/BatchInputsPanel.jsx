import React from 'react';
import { CROPS } from '../lib/crops.js';

function Field({ id, label, hint, value, onChange, step = '1', min = '0', max, suffix }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-ledger-ink mb-1">
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm font-mono tabular-nums text-ledger-ink pr-14 min-h-[42px]"
        />
        {suffix && (
          <span className="absolute right-3 text-xs font-medium text-ledger-muted pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
      {hint && <p className="text-[11px] text-ledger-muted mt-1">{hint}</p>}
    </div>
  );
}

export default function BatchInputsPanel({ input, onChangeField }) {
  const crop = CROPS[input.cropId] || CROPS.maize;

  return (
    <section
      id="step-batch-inputs"
      aria-labelledby="batch-inputs-heading"
      className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-ledger-forest">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-ledger-forest text-white text-[11px]">
              2
            </span>
            <span>STEP 2 · BATCH, MOISTURE &amp; BUYER OFFERS (WORKS 100% OFFLINE)</span>
          </div>
          <h2 id="batch-inputs-heading" className="text-lg sm:text-xl font-bold text-ledger-ink mt-1">
            Grain Batch &amp; Selling Channels
          </h2>
        </div>

        <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-ledger-goldBg border border-ledger-gold/40 text-ledger-ink tabular-nums">
          {crop.mspLabel}
        </span>
      </div>

      {/* Grain batch specs */}
      <div className="p-3.5 rounded-xl bg-ledger-bg border border-ledger-border space-y-3">
        <h3 className="text-xs font-bold text-ledger-forest tracking-wide">GRAIN BATCH &amp; MOISTURE READING</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label htmlFor="crop-select" className="block text-xs font-semibold text-ledger-ink mb-1">
              Crop
            </label>
            <select
              id="crop-select"
              value={input.cropId}
              onChange={(e) => {
                const nextCrop = CROPS[e.target.value] || CROPS.maize;
                onChangeField('cropId', nextCrop.id);
                onChangeField('targetMoisture', nextCrop.safeStorageMoisturePct);
                onChangeField('district', nextCrop.majorDistricts[0]);
              }}
              className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm font-medium text-ledger-ink min-h-[42px]"
            >
              {Object.values(CROPS).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="district-select" className="block text-xs font-semibold text-ledger-ink mb-1">
              Bihar District / Belt
            </label>
            <select
              id="district-select"
              value={input.district}
              onChange={(e) => onChangeField('district', e.target.value)}
              className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm font-medium text-ledger-ink min-h-[42px]"
            >
              {crop.majorDistricts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <Field
            id="initial-weight"
            label="Harvest Lot Weight"
            value={input.initialWeightQ}
            onChange={(v) => onChangeField('initialWeightQ', v)}
            step="0.5"
            min="0.5"
            suffix="qtl"
            hint="1 quintal = 100 kg (two 50 kg bags)"
          />

          <Field
            id="initial-moisture"
            label="Measured Wet Moisture"
            value={input.initialMoisture}
            onChange={(v) => onChangeField('initialMoisture', v)}
            step="0.5"
            min="8"
            max="40"
            suffix="%"
            hint="Use moisture-meter reading"
          />

          <Field
            id="target-moisture"
            label="Buyer Target Moisture"
            value={input.targetMoisture}
            onChange={(v) => onChangeField('targetMoisture', v)}
            step="0.5"
            min="8"
            max="30"
            suffix="%"
            hint={`Safe storage limit: ${crop.safeStorageMoisturePct}%`}
          />

          <Field
            id="drying-days"
            label="Expected Drying Days"
            value={input.dryingDays}
            onChange={(v) => onChangeField('dryingDays', v)}
            step="1"
            min="0"
            max="15"
            suffix="days"
            hint="Used for fungal spoilage alert"
          />
        </div>
      </div>

      {/* Path A & Path B */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Option A: Sell Wet */}
        <div className="p-3.5 rounded-xl border border-ledger-border bg-white space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ledger-ink">Option A · Sell Wet Today</h3>
            <span className="text-[11px] font-medium text-ledger-muted">Immediate Cash</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              id="wet-price"
              label="Wet Offer Rate"
              value={input.wetPricePerQ}
              onChange={(v) => onChangeField('wetPricePerQ', v)}
              step="10"
              suffix="₹/qtl"
            />
            <Field
              id="wet-karda"
              label="Karda Cut (per 50kg bag)"
              value={input.wetKardaKgPerBag}
              onChange={(v) => onChangeField('wetKardaKgPerBag', v)}
              step="0.25"
              max="5"
              suffix="kg"
            />
            <Field
              id="wet-transport"
              label="Transport (Bhada)"
              value={input.wetTransportTotal}
              onChange={(v) => onChangeField('wetTransportTotal', v)}
              step="50"
              suffix="₹"
            />
            <Field
              id="wet-palledari"
              label="Loading / Palledari"
              value={input.wetPalledariPerQ}
              onChange={(v) => onChangeField('wetPalledariPerQ', v)}
              step="5"
              suffix="₹/qtl"
            />
          </div>
        </div>

        {/* Option B: Dry First */}
        <div className="p-3.5 rounded-xl border border-ledger-border bg-white space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ledger-forest">Option B · Dry First &amp; Sell</h3>
            <span className="text-[11px] font-medium text-ledger-muted">After Moisture Loss</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              id="dry-price"
              label="Dry Offer Rate"
              value={input.dryPricePerQ}
              onChange={(v) => onChangeField('dryPricePerQ', v)}
              step="10"
              suffix="₹/qtl"
            />
            <Field
              id="dry-karda"
              label="Karda Cut (per 50kg bag)"
              value={input.dryKardaKgPerBag}
              onChange={(v) => onChangeField('dryKardaKgPerBag', v)}
              step="0.25"
              max="5"
              suffix="kg"
            />
            <Field
              id="drying-cost"
              label="Drying Cost (Sukhai)"
              value={input.dryingCostPerQ}
              onChange={(v) => onChangeField('dryingCostPerQ', v)}
              step="5"
              suffix="₹/qtl"
            />
            <Field
              id="dry-transport"
              label="Transport (Bhada)"
              value={input.dryTransportTotal}
              onChange={(v) => onChangeField('dryTransportTotal', v)}
              step="50"
              suffix="₹"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <Field
              id="dry-palledari"
              label="Loading / Palledari"
              value={input.dryPalledariPerQ}
              onChange={(v) => onChangeField('dryPalledariPerQ', v)}
              step="5"
              suffix="₹/qtl"
            />
            <Field
              id="handling-loss"
              label="Cleaning / Chaff Loss"
              value={input.dryingHandlingLossPct}
              onChange={(v) => onChangeField('dryingHandlingLossPct', v)}
              step="0.1"
              max="5"
              suffix="%"
            />
          </div>
        </div>
      </div>

      {/* Optional Option C: Regional Mandi / PACS */}
      <div className="p-3.5 rounded-xl border border-ledger-border bg-ledger-bg/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold text-ledger-ink">
            <input
              type="checkbox"
              checked={Boolean(input.mandiEnabled)}
              onChange={(e) => onChangeField('mandiEnabled', e.target.checked)}
              className="w-4 h-4 accent-ledger-forest rounded"
            />
            Compare 3rd Channel: Regional Mandi / PACS Procurement (Option C)
          </label>
          <span className="text-xs text-ledger-muted">Factors higher haulage &amp; yard fees</span>
        </div>

        {input.mandiEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-3 pt-3 border-t border-ledger-border">
            <div className="lg:col-span-2">
              <label htmlFor="mandi-name" className="block text-xs font-semibold text-ledger-ink mb-1">
                Mandi / PACS Name
              </label>
              <input
                id="mandi-name"
                type="text"
                value={input.mandiName}
                onChange={(e) => onChangeField('mandiName', e.target.value)}
                className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm text-ledger-ink min-h-[42px]"
              />
            </div>
            <Field
              id="mandi-price"
              label="Mandi / MSP Rate"
              value={input.mandiPricePerQ}
              onChange={(v) => onChangeField('mandiPricePerQ', v)}
              step="10"
              suffix="₹/qtl"
            />
            <Field
              id="mandi-transport"
              label="Haulage Tempo"
              value={input.mandiTransportTotal}
              onChange={(v) => onChangeField('mandiTransportTotal', v)}
              step="50"
              suffix="₹"
            />
            <Field
              id="mandi-extra"
              label="Yard / Receipt Fee"
              value={input.mandiExtraFeesTotal}
              onChange={(v) => onChangeField('mandiExtraFeesTotal', v)}
              step="50"
              suffix="₹"
            />
          </div>
        )}
      </div>
    </section>
  );
}
