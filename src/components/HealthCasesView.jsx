import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  GitCompare,
  Loader2,
  Mic,
  Plus,
  Stethoscope,
  WifiOff,
} from 'lucide-react';
import { compressImageFile } from '../lib/sampleParchi.js';
import { generateSampleLeafPhoto } from '../lib/fasalData.js';

export default function HealthCasesView({
  field,
  crop,
  daysSinceSowing,
  isOfflineEffective,
  onCreateHealthCase,
  onRecordIntervention,
  onRecordFollowUp,
}) {
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newImages, setNewImages] = useState([]);
  const [loadingInit, setLoadingInit] = useState(false);
  const [errorInit, setErrorInit] = useState('');

  // Per-case intervention & follow-up state
  const [actionDrafts, setActionDrafts] = useState({});
  const [followUpDrafts, setFollowUpDrafts] = useState({});
  const [comparingCaseId, setComparingCaseId] = useState('');
  const [compareError, setCompareError] = useState('');

  const initFileRef = useRef(null);

  const handleInitImageUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - newImages.length);
    for (const f of files) {
      const compressed = await compressImageFile(f, 720, 0.78);
      setNewImages((prev) => [...prev, compressed.dataUrl].slice(0, 3));
    }
  };

  const handleVoiceSymptom = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.onresult = (ev) => {
      const t = ev.results?.[0]?.[0]?.transcript || '';
      setNewNotes((prev) => (prev ? `${prev} ${t}` : t));
    };
    rec.start();
  };

  const handleOpenCase = async (e) => {
    e.preventDefault();
    if (!newNotes.trim() && newImages.length === 0) {
      setErrorInit('Describe symptoms or attach at least one photograph.');
      return;
    }
    setErrorInit('');
    setLoadingInit(true);

    let aiAssessment = null;
    if (isOfflineEffective) {
      aiAssessment = {
        summary: 'Saved locally at 0 Kbps. Follow-up comparison and Gemini assessment can run when online.',
        visibleEvidence: [newNotes.trim() || 'Photograph stored locally for later review.'],
        possibleExplanations: ['Requires online Gemini Vision review or local KVK agronomist check.'],
        followUpQuestions: [
          'Are nearby plants showing similar symptoms?',
          'Has there been standing water or dry stress in the past 5 days?',
          'Are symptoms mostly on older lower leaves or new upper leaves?',
        ],
        safeNextStep: 'Monitor 10 neighbouring plants and take a follow-up photo in 3-4 days.',
      };
    } else {
      try {
        const resp = await fetch('/api/health-case', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'initial',
            cropName: crop.name,
            daysSinceSowing,
            notes: newNotes,
            images: newImages,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Health assessment failed');
        aiAssessment = data;
      } catch (err) {
        setErrorInit(`Live AI unavailable (${err.message}); saved observation locally.`);
        aiAssessment = {
          summary: 'Saved locally after temporary AI timeout.',
          visibleEvidence: [newNotes.trim() || 'Photo attached.'],
          possibleExplanations: ['Consult local KVK / agronomist if spread continues.'],
          followUpQuestions: ['Is the issue spreading to adjacent rows?'],
          safeNextStep: 'Re-photograph the same plant in 3 days for visual comparison.',
        };
      }
    }

    onCreateHealthCase({
      title: newTitle.trim() || 'New Crop Health Observation',
      notes: newNotes.trim(),
      images: newImages,
      aiAssessment,
    });

    setNewTitle('');
    setNewNotes('');
    setNewImages([]);
    setLoadingInit(false);
  };

  const handleSaveIntervention = (caseId) => {
    const draft = actionDrafts[caseId];
    if (!draft?.actionTaken?.trim()) return;
    onRecordIntervention(caseId, {
      actionTaken: draft.actionTaken.trim(),
      costINR: Number(draft.costINR) || 0,
    });
    setActionDrafts((prev) => ({ ...prev, [caseId]: { actionTaken: '', costINR: '' } }));
  };

  const handleFollowUpUpload = async (caseId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 720, 0.78);
    setFollowUpDrafts((prev) => ({
      ...prev,
      [caseId]: { ...(prev[caseId] || {}), imageDataUrl: compressed.dataUrl },
    }));
  };

  const handleRunComparison = async (hc) => {
    const draft = followUpDrafts[hc.id] || {};
    const followImg = draft.imageDataUrl || generateSampleLeafPhoto('followup');
    const initImg = hc.initialObservation?.images?.[0] || '';
    const notes = draft.notes || 'Follow-up check uploaded to compare symptom changes.';

    setCompareError('');
    setComparingCaseId(hc.id);

    let comparison;
    if (isOfflineEffective || !initImg) {
      comparison = {
        trend: 'unclear',
        comparisonSummary: isOfflineEffective
          ? 'Saved follow-up photo offline at 0 Kbps. Compare visually side-by-side or run Gemini comparison when online.'
          : 'Follow-up observation saved alongside initial notes.',
        visibleChanges: ['Both dated photos are preserved in the field timeline.'],
        nextQuestions: ['Has spread slowed compared to the initial observation date?'],
      };
    } else {
      try {
        const resp = await fetch('/api/health-case', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'compare',
            cropName: crop.name,
            daysSinceSowing,
            notes,
            interventionText: hc.intervention
              ? `${hc.intervention.actionTaken} (Cost: Rs ${hc.intervention.costINR})`
              : 'No intervention recorded yet',
            initialImage: initImg,
            followUpImage: followImg,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Comparison failed');
        comparison = data;
      } catch (err) {
        setCompareError(err.message || 'Visual comparison error');
        comparison = {
          trend: 'unclear',
          comparisonSummary: 'Follow-up image saved; live AI comparison temporarily unavailable.',
          visibleChanges: ['Initial and follow-up photos saved side-by-side.'],
          nextQuestions: ['Check whether new upper leaves remain clean.'],
        };
      }
    }

    onRecordFollowUp(hc.id, {
      notes,
      imageDataUrl: followImg,
      visualComparison: comparison,
    });
    setComparingCaseId('');
  };

  return (
    <div className="space-y-5">
      {/* Open New Health Case */}
      <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-ledger-ink flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-ledger-forest" />
              Open New Health Case (Intervention → Outcome Loop)
            </h2>
            <p className="text-xs text-ledger-muted">
              Upload up to 3 crop photos &amp; describe symptoms. AI gives preliminary observations and follow-up questions — never lab diagnoses or chemical dosages.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNewTitle('Upper Leaf Yellowing Check');
              setNewNotes('Brownish oval spots on lower maize leaves after 2 humid days.');
              setNewImages([generateSampleLeafPhoto('initial')]);
            }}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-ledger-goldBg border border-ledger-gold/40 text-ledger-ink"
          >
            Load Sample Leaf Case
          </button>
        </div>

        <form onSubmit={handleOpenCase} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Case title (e.g., Leaf Spot in East Corner)"
              className="rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm min-h-[42px]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={initFileRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleInitImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => initFileRef.current?.click()}
                disabled={newImages.length >= 3}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ledger-border bg-white text-xs font-semibold min-h-[42px]"
              >
                <Camera className="w-4 h-4" />
                Add Photo ({newImages.length}/3)
              </button>
              <button
                type="button"
                onClick={handleVoiceSymptom}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ledger-border bg-white text-xs font-semibold min-h-[42px]"
              >
                <Mic className="w-4 h-4" />
                Speak Symptoms
              </button>
            </div>
          </div>

          <textarea
            rows={2}
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="Describe visible marks, affected plant part, or spread across the plot..."
            className="w-full rounded-lg border border-ledger-border bg-ledger-bg/50 px-3 py-2 text-sm"
          />

          {newImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {newImages.map((src, i) => (
                <img key={i} src={src} alt={`Draft crop symptom ${i + 1}`} className="w-24 h-16 object-cover rounded border" />
              ))}
            </div>
          )}

          {errorInit && <p className="text-xs text-ledger-terracotta">{errorInit}</p>}

          <button
            type="submit"
            disabled={loadingInit}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-xs sm:text-sm font-semibold hover:bg-ledger-forestSoft disabled:opacity-60 min-h-[42px]"
          >
            {loadingInit ? <Loader2 className="w-4 h-4 animate-spin" /> : isOfflineEffective ? <WifiOff className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {loadingInit ? 'Analyzing Observation...' : 'Log Case & Get Preliminary Assessment'}
          </button>
        </form>
      </section>

      {/* Existing Health Cases */}
      {compareError && (
        <div className="p-3 rounded-lg bg-ledger-terracottaBg border border-ledger-terracotta/30 text-xs text-ledger-terracotta">
          {compareError}
        </div>
      )}

      <div className="space-y-4">
        {(field.healthCases || []).map((hc) => {
          const ai = hc.initialObservation?.aiAssessment;
          const comp = hc.followUp?.visualComparison;
          const trendBadge =
            comp?.trend === 'improved'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : comp?.trend === 'worsened'
                ? 'bg-ledger-terracottaBg border-ledger-terracotta/30 text-ledger-terracotta'
                : 'bg-ledger-goldBg border-ledger-gold/40 text-ledger-ink';

          return (
            <article key={hc.id} className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ledger-border pb-3">
                <div>
                  <span className="text-xs font-mono font-bold text-ledger-forest">{hc.id} · Opened {hc.openedDate}</span>
                  <h3 className="text-base font-bold text-ledger-ink">{hc.title}</h3>
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${trendBadge}`}>
                  {hc.status}
                </span>
              </div>

              {/* Step A: Initial Observation */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 space-y-2">
                  <p className="text-xs font-bold text-ledger-ink">1. Initial Observation ({hc.initialObservation?.date})</p>
                  <p className="text-xs text-ledger-muted">{hc.initialObservation?.notes}</p>
                  {hc.initialObservation?.images?.[0] && (
                    <img
                      src={hc.initialObservation.images[0]}
                      alt="Initial crop observation"
                      className="w-full h-40 object-cover rounded-lg border border-ledger-border"
                    />
                  )}
                </div>

                {ai && (
                  <div className="lg:col-span-7 p-3.5 rounded-xl bg-ledger-bg border border-ledger-border space-y-2 text-xs">
                    <p className="font-bold text-ledger-forest">AI Preliminary Assessment (Non-Diagnostic)</p>
                    <p className="text-ledger-ink">{ai.summary}</p>
                    {ai.possibleExplanations?.length > 0 && (
                      <div>
                        <p className="font-semibold text-ledger-ink">Possible Explanations:</p>
                        <ul className="list-disc pl-4 text-ledger-muted">
                          {ai.possibleExplanations.map((x, idx) => <li key={idx}>{x}</li>)}
                        </ul>
                      </div>
                    )}
                    {ai.followUpQuestions?.length > 0 && (
                      <div>
                        <p className="font-semibold text-ledger-ink">Questions to Check in Field:</p>
                        <ul className="list-disc pl-4 text-ledger-muted">
                          {ai.followUpQuestions.map((q, idx) => <li key={idx}>{q}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Step B: Recorded Intervention */}
              <div className="p-3.5 rounded-xl border border-ledger-border bg-white space-y-2">
                <p className="text-xs font-bold text-ledger-ink">2. Farmer Intervention &amp; Cost</p>
                {hc.intervention ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-ledger-ink">
                      <strong>{hc.intervention.date}:</strong> {hc.intervention.actionTaken}
                    </span>
                    <span className="font-mono font-bold text-ledger-forest">
                      ₹{Number(hc.intervention.costINR).toLocaleString('en-IN')} logged to Cost Ledger
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      placeholder="What action did you take? (e.g., Drained water & pruned lower leaves)"
                      value={actionDrafts[hc.id]?.actionTaken || ''}
                      onChange={(e) =>
                        setActionDrafts((prev) => ({
                          ...prev,
                          [hc.id]: { ...(prev[hc.id] || {}), actionTaken: e.target.value },
                        }))
                      }
                      className="sm:col-span-7 rounded-lg border border-ledger-border px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Cost ₹"
                      value={actionDrafts[hc.id]?.costINR || ''}
                      onChange={(e) =>
                        setActionDrafts((prev) => ({
                          ...prev,
                          [hc.id]: { ...(prev[hc.id] || {}), costINR: e.target.value },
                        }))
                      }
                      className="sm:col-span-2 rounded-lg border border-ledger-border px-3 py-2 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveIntervention(hc.id)}
                      className="sm:col-span-3 px-3 py-2 rounded-lg bg-ledger-forest text-white text-xs font-semibold"
                    >
                      Save Intervention
                    </button>
                  </div>
                )}
              </div>

              {/* Step C: Follow-Up Visual Comparison */}
              <div className="p-3.5 rounded-xl border border-ledger-border bg-ledger-bg/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-ledger-ink flex items-center gap-1.5">
                    <GitCompare className="w-4 h-4 text-ledger-forest" />
                    3. Visual Follow-Up Comparison
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-ledger-border bg-white hover:bg-ledger-bg">
                      Upload New Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFollowUpUpload(hc.id, e)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRunComparison(hc)}
                      disabled={comparingCaseId === hc.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ledger-forest text-white text-xs font-semibold disabled:opacity-60"
                    >
                      {comparingCaseId === hc.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <GitCompare className="w-3.5 h-3.5" />
                      )}
                      {hc.followUp ? 'Re-Run Visual Comparison' : 'Compare Follow-Up Photo with AI'}
                    </button>
                  </div>
                </div>

                {hc.followUp && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    <div className="lg:col-span-5 grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-ledger-muted mb-1">Initial ({hc.initialObservation?.date})</p>
                        {hc.initialObservation?.images?.[0] && (
                          <img src={hc.initialObservation.images[0]} alt="Initial" className="w-full h-28 object-cover rounded border" />
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-ledger-forest mb-1">Follow-Up ({hc.followUp.date})</p>
                        <img
                          src={followUpDrafts[hc.id]?.imageDataUrl || hc.followUp.imageDataUrl}
                          alt="Follow-up"
                          className="w-full h-28 object-cover rounded border border-ledger-forest/40"
                        />
                      </div>
                    </div>

                    {comp && (
                      <div className="lg:col-span-7 p-3 rounded-lg bg-white border border-ledger-border text-xs space-y-1.5">
                        <p className="font-bold text-ledger-ink flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-ledger-forest" />
                          Observed Trend: <span className="uppercase">{comp.trend}</span>
                        </p>
                        <p className="text-ledger-ink">{comp.comparisonSummary}</p>
                        {comp.visibleChanges?.length > 0 && (
                          <ul className="list-disc pl-4 text-ledger-muted">
                            {comp.visibleChanges.map((ch, idx) => <li key={idx}>{ch}</li>)}
                          </ul>
                        )}
                        <p className="text-[11px] text-ledger-muted italic flex items-center gap-1 pt-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          Visual comparison of submitted images only; not proof of treatment causation or lab confirmation.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
