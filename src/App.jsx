import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Scale,
  Sprout,
  Stethoscope,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { CROPS, SCENARIO_PRESETS } from './lib/crops.js';
import { CROP_STAGES, daysBetweenDates } from './lib/fasalData.js';
import {
  computeSeasonExpenses,
  loadActiveFieldId,
  loadFields,
  resetToDemoFields,
  saveActiveFieldId,
  saveFields,
} from './lib/fasalStorage.js';
import {
  clearBatchHistory,
  enqueueOfflineOffer,
  loadBatchHistory,
  loadOfflineQueue,
  removeQueuedOffer,
  saveBatchToHistory,
} from './lib/storage.js';
import TimelineView from './components/TimelineView.jsx';
import HealthCasesView from './components/HealthCasesView.jsx';
import CostLedgerView from './components/CostLedgerView.jsx';
import HarvestView from './components/HarvestView.jsx';

export default function App() {
  const [fields, setFields] = useState(() => loadFields());
  const [activeFieldId, setActiveFieldId] = useState(() => loadActiveFieldId(loadFields()));
  const [activeTab, setActiveTab] = useState('timeline');
  const [showNewFieldForm, setShowNewFieldForm] = useState(false);

  // New field form state
  const [nfName, setNfName] = useState('');
  const [nfCropId, setNfCropId] = useState('maize');
  const [nfDistrict, setNfDistrict] = useState('Katihar');
  const [nfAreaKatha, setNfAreaKatha] = useState('15');
  const [nfSowingDate, setNfSowingDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Connectivity & offline states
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

  useEffect(() => {
    saveFields(fields);
  }, [fields]);

  useEffect(() => {
    if (activeFieldId) saveActiveFieldId(activeFieldId);
  }, [activeFieldId]);

  const isOfflineEffective = !browserOnline || simulateOffline;
  const activeField = useMemo(
    () => fields.find((f) => f.id === activeFieldId) || fields[0],
    [fields, activeFieldId]
  );

  const crop = CROPS[activeField?.cropId] || CROPS.maize;
  const daysSinceSowing = daysBetweenDates(activeField?.sowingDate);
  const seasonExpenses = useMemo(() => computeSeasonExpenses(activeField), [activeField]);

  const updateActiveField = (updater) => {
    setFields((prev) => prev.map((f) => (f.id === activeField.id ? updater(f) : f)));
  };

  const handleCreateField = (e) => {
    e.preventDefault();
    if (!nfName.trim()) return;
    const newField = {
      id: `field-${Date.now()}`,
      name: nfName.trim(),
      cropId: nfCropId,
      district: nfDistrict,
      areaKatha: Number(nfAreaKatha) || 10,
      sowingDate: nfSowingDate,
      confirmedStage: 'Germination',
      isDemo: false,
      events: [
        {
          id: `evt-${Date.now()}`,
          date: nfSowingDate,
          type: 'sowing',
          title: 'Field Created & Sowing Recorded',
          notes: `Sown ${CROPS[nfCropId]?.name || 'crop'} in ${nfDistrict} (${nfAreaKatha} Katha).`,
          stage: 'Germination',
          costINR: 0,
          expenseCategory: null,
          imageDataUrl: '',
        },
      ],
      healthCases: [],
      harvestConfig: {
        moistureEnabled: true,
        ...SCENARIO_PRESETS[0].input,
        cropId: nfCropId,
        district: nfDistrict,
      },
    };
    setFields((prev) => [newField, ...prev]);
    setActiveFieldId(newField.id);
    setShowNewFieldForm(false);
    setNfName('');
    setActiveTab('timeline');
  };

  const handleAddEvent = (eventPayload) => {
    updateActiveField((f) => ({
      ...f,
      events: [
        {
          id: `evt-${Date.now()}`,
          ...eventPayload,
        },
        ...(f.events || []),
      ],
    }));
  };

  const handleCreateHealthCase = ({ title, notes, images, aiAssessment }) => {
    const today = new Date().toISOString().slice(0, 10);
    const caseId = `HC-${String((activeField.healthCases?.length || 0) + 5).padStart(3, '0')}`;
    const newCase = {
      id: caseId,
      title,
      status: 'Monitoring',
      openedDate: today,
      initialObservation: {
        date: today,
        notes,
        images,
        aiAssessment,
      },
      intervention: null,
      followUp: null,
    };

    updateActiveField((f) => ({
      ...f,
      healthCases: [newCase, ...(f.healthCases || [])],
      events: [
        {
          id: `evt-${Date.now()}`,
          date: today,
          type: 'health_observation',
          title: `${caseId} Opened: ${title}`,
          notes,
          stage: f.confirmedStage,
          costINR: 0,
          expenseCategory: null,
          imageDataUrl: images?.[0] || '',
        },
        ...(f.events || []),
      ],
    }));
  };

  const handleRecordIntervention = (caseId, { actionTaken, costINR }) => {
    const today = new Date().toISOString().slice(0, 10);
    updateActiveField((f) => ({
      ...f,
      healthCases: (f.healthCases || []).map((hc) =>
        hc.id === caseId
          ? { ...hc, intervention: { date: today, actionTaken, costINR } }
          : hc
      ),
      events: [
        {
          id: `evt-${Date.now()}`,
          date: today,
          type: 'expense',
          title: `${caseId} Intervention Recorded`,
          notes: actionTaken,
          stage: f.confirmedStage,
          costINR,
          expenseCategory: 'Crop Care',
          imageDataUrl: '',
        },
        ...(f.events || []),
      ],
    }));
  };

  const handleRecordFollowUp = (caseId, { notes, imageDataUrl, visualComparison }) => {
    const today = new Date().toISOString().slice(0, 10);
    const statusMap = {
      improved: 'Improved (Visual)',
      persisted: 'Persisted (Monitoring)',
      worsened: 'Worsened (Consult KVK)',
      unclear: 'Follow-Up Logged',
    };
    updateActiveField((f) => ({
      ...f,
      healthCases: (f.healthCases || []).map((hc) =>
        hc.id === caseId
          ? {
              ...hc,
              status: statusMap[visualComparison?.trend] || 'Follow-Up Logged',
              followUp: { date: today, notes, imageDataUrl, visualComparison },
            }
          : hc
      ),
      events: [
        {
          id: `evt-${Date.now()}`,
          date: today,
          type: 'health_observation',
          title: `${caseId} Follow-Up Photo`,
          notes,
          stage: f.confirmedStage,
          costINR: 0,
          expenseCategory: null,
          imageDataUrl,
        },
        ...(f.events || []),
      ],
    }));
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
            currentCropId: item.cropId || activeField.cropId,
          }),
        });
        if (resp.ok) {
          setOfflineQueue(removeQueuedOffer(item.id));
        }
      }
    } finally {
      setSyncingQueue(false);
    }
  };

  const openHealthCount = (activeField?.healthCases || []).filter((c) => c.status !== 'Resolved').length;

  return (
    <div className="min-h-screen flex flex-col bg-ledger-bg text-ledger-ink">
      {/* Top Sticky Brand + Connectivity Header */}
      <header className="sticky top-0 z-30 bg-ledger-surface/95 backdrop-blur border-b border-ledger-border no-print">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-ledger-forest text-white flex items-center justify-center shrink-0">
              <Sprout className="w-5 h-5 text-ledger-goldBright" />
            </div>
            <div>
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-ledger-forest block leading-none">
                FasalLoop
              </span>
              <span className="text-[11px] font-medium text-ledger-muted">
                Your field has a memory · Crop Journey &amp; NamiMandi Intelligence
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => {
                const demo = resetToDemoFields();
                setFields(demo);
                setActiveFieldId(demo[0].id);
              }}
              title="Reset demo season record"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-ledger-border bg-white text-xs font-semibold text-ledger-muted hover:text-ledger-ink min-h-[38px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ledger-border bg-white text-xs font-semibold text-ledger-ink hover:bg-ledger-bg min-h-[38px]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Season
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-5 space-y-5">
        {/* Field Selector & Confirmed Stage Bar */}
        <section className="bg-ledger-forest text-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label htmlFor="field-select" className="text-xs font-semibold text-ledger-goldBright">
                Active Field:
              </label>
              <select
                id="field-select"
                value={activeField.id}
                onChange={(e) => setActiveFieldId(e.target.value)}
                className="rounded-lg bg-white/10 border border-white/25 px-3 py-2 text-sm font-bold text-white min-h-[40px]"
              >
                {fields.map((f) => (
                  <option key={f.id} value={f.id} className="text-ledger-ink">
                    {f.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowNewFieldForm((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-ledger-goldBright text-ledger-ink text-xs font-bold hover:opacity-95 min-h-[40px] no-print"
              >
                <Plus className="w-4 h-4" /> New Field
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="stage-confirm" className="text-xs text-white/80">
                Farmer-Confirmed Stage:
              </label>
              <select
                id="stage-confirm"
                value={activeField.confirmedStage}
                onChange={(e) =>
                  updateActiveField((f) => ({ ...f, confirmedStage: e.target.value }))
                }
                className="rounded-lg bg-white text-ledger-ink px-2.5 py-1.5 text-xs font-bold min-h-[36px]"
              >
                {CROP_STAGES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>

          {showNewFieldForm && (
            <form
              onSubmit={handleCreateField}
              className="p-3.5 rounded-xl bg-white text-ledger-ink grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
            >
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold mb-1">Field Name</label>
                <input
                  type="text"
                  required
                  value={nfName}
                  onChange={(e) => setNfName(e.target.value)}
                  placeholder="e.g., Field 02 — East Canal Plot"
                  className="w-full rounded-lg border border-ledger-border px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Crop</label>
                <select
                  value={nfCropId}
                  onChange={(e) => {
                    const c = CROPS[e.target.value];
                    setNfCropId(e.target.value);
                    if (c) setNfDistrict(c.majorDistricts[0]);
                  }}
                  className="w-full rounded-lg border border-ledger-border px-2.5 py-2 text-xs"
                >
                  {Object.values(CROPS).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Area (Katha)</label>
                <input
                  type="number"
                  min="1"
                  value={nfAreaKatha}
                  onChange={(e) => setNfAreaKatha(e.target.value)}
                  className="w-full rounded-lg border border-ledger-border px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Sowing Date</label>
                <input
                  type="date"
                  value={nfSowingDate}
                  onChange={(e) => setNfSowingDate(e.target.value)}
                  className="w-full rounded-lg border border-ledger-border px-2.5 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-ledger-forest text-white text-xs font-bold min-h-[36px]"
              >
                Create Field
              </button>
            </form>
          )}
        </section>

        {/* Primary 4-Tab Navigation */}
        <nav aria-label="FasalLoop sections" className="grid grid-cols-2 lg:grid-cols-4 gap-2 no-print">
          {[
            { id: 'timeline', label: '1. Timeline & Journal', icon: CalendarDays },
            { id: 'health', label: `2. Health Cases (${openHealthCount})`, icon: Stethoscope },
            { id: 'ledger', label: `3. Cost Ledger (₹${seasonExpenses.totalINR.toLocaleString('en-IN')})`, icon: Receipt },
            { id: 'harvest', label: '4. NamiMandi Harvest', icon: Scale },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-2 px-3 py-3 rounded-xl border text-xs sm:text-sm font-bold transition min-h-[46px] ${
                  active
                    ? 'bg-ledger-forest text-white border-ledger-forest shadow-sm'
                    : 'bg-white text-ledger-ink border-ledger-border hover:bg-ledger-surfaceAlt'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Tab View */}
        {activeTab === 'timeline' && (
          <TimelineView
            field={activeField}
            crop={crop}
            daysSinceSowing={daysSinceSowing}
            seasonExpenses={seasonExpenses}
            isOfflineEffective={isOfflineEffective}
            onAddEvent={handleAddEvent}
            onOpenHealthTab={() => setActiveTab('health')}
          />
        )}

        {activeTab === 'health' && (
          <HealthCasesView
            field={activeField}
            crop={crop}
            daysSinceSowing={daysSinceSowing}
            isOfflineEffective={isOfflineEffective}
            onCreateHealthCase={handleCreateHealthCase}
            onRecordIntervention={handleRecordIntervention}
            onRecordFollowUp={handleRecordFollowUp}
          />
        )}

        {activeTab === 'ledger' && (
          <CostLedgerView
            field={activeField}
            seasonExpenses={seasonExpenses}
            onAddExpense={handleAddEvent}
          />
        )}

        {activeTab === 'harvest' && (
          <HarvestView
            field={activeField}
            seasonExpenses={seasonExpenses}
            isOfflineEffective={isOfflineEffective}
            offlineQueue={offlineQueue}
            onQueueOffline={(item) => setOfflineQueue(enqueueOfflineOffer(item))}
            onSyncQueue={handleSyncQueue}
            syncingQueue={syncingQueue}
            batchHistory={batchHistory}
            onSaveBatch={(analysis) =>
              setBatchHistory(
                saveBatchToHistory({
                  cropName: analysis.crop.name,
                  initialWeightQ: analysis.initialWeightQ,
                  initialMoisture: analysis.initialMoisture,
                  targetMoisture: analysis.targetMoisture,
                  bestLabel: analysis.bestOption.label,
                  netProceeds: analysis.bestOption.netProceeds,
                  advantage: analysis.netAdvantageVsSecond,
                })
              )
            }
            onClearHistory={() => setBatchHistory(clearBatchHistory())}
            onUpdateHarvestConfig={(nextCfg) =>
              updateActiveField((f) => ({ ...f, harvestConfig: nextCfg }))
            }
          />
        )}
      </main>

      <footer className="border-t border-ledger-border bg-ledger-surface mt-8">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ledger-muted">
          <p>
            <strong>FasalLoop</strong> · Your field has a memory. Seed-to-sale timeline, visual health follow-up, cost ledger &amp; NamiMandi harvest economics.
          </p>
          <p>
            Prototype decision-support tool. Sample records are marked as demo data. Confirm field observations with local KVK / agronomists.
          </p>
        </div>
      </footer>
    </div>
  );
}
