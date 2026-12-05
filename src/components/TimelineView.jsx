import React, { useRef, useState } from 'react';
import {
  Camera,
  Calendar,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { CROP_STAGES, EXPENSE_CATEGORIES } from '../lib/fasalData.js';
import { compressImageFile } from '../lib/sampleParchi.js';
import { parseJournalOfflineHeuristic } from '../lib/offlineHeuristic.js';

export default function TimelineView({
  field,
  crop,
  daysSinceSowing,
  seasonExpenses,
  isOfflineEffective,
  onAddEvent,
  onOpenHealthTab,
}) {
  const [noteText, setNoteText] = useState('');
  const [listening, setListening] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [draftEvent, setDraftEvent] = useState(null);
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const eventsSorted = [...(field.events || [])].sort((a, b) => (b.date > a.date ? 1 : -1));
  const latestPhotoEvent = eventsSorted.find((e) => e.imageDataUrl);
  const openCasesCount = (field.healthCases || []).filter((c) => c.status !== 'Resolved').length;

  const handleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice dictation is not supported in this browser. Type your field note instead.');
      return;
    }
    setError('');
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (ev) => {
      const t = ev.results?.[0]?.[0]?.transcript || '';
      setNoteText((prev) => (prev ? `${prev} ${t}` : t));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.78);
      setPhotoDataUrl(compressed.dataUrl);
    } catch (err) {
      setError(err.message || 'Could not load image.');
    }
  };

  const handleExtractEvent = async () => {
    if (!noteText.trim()) {
      setError('Speak or type a field update first.');
      return;
    }
    setError('');
    setLoadingAi(true);

    if (isOfflineEffective) {
      const local = parseJournalOfflineHeuristic(noteText);
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        type: local.eventType,
        title: local.title,
        notes: local.notes,
        costINR: local.costINR ?? '',
        expenseCategory: local.expenseCategory || 'Other',
        stage: field.confirmedStage,
        source: local.source,
      });
      setLoadingAi(false);
      return;
    }

    try {
      const resp = await fetch('/api/parse-journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: noteText,
          cropName: crop.name,
          daysSinceSowing,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to extract entry');
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        type: data.eventType || 'activity',
        title: data.title || 'Field Update',
        notes: data.notes || noteText.trim(),
        costINR: data.costINR ?? '',
        expenseCategory: data.expenseCategory || 'Other',
        stage: data.suggestedStage || field.confirmedStage,
        source: 'gemini',
      });
    } catch (err) {
      const local = parseJournalOfflineHeuristic(noteText);
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        type: local.eventType,
        title: local.title,
        notes: local.notes,
        costINR: local.costINR ?? '',
        expenseCategory: local.expenseCategory || 'Other',
        stage: field.confirmedStage,
        source: 'offline-heuristic',
      });
      setError(`Switched to offline extraction (${err.message}).`);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleConfirmDraft = (e) => {
    e.preventDefault();
    if (!draftEvent) return;
    onAddEvent({
      ...draftEvent,
      costINR: Number(draftEvent.costINR) || 0,
      imageDataUrl: photoDataUrl,
    });
    setDraftEvent(null);
    setNoteText('');
    setPhotoDataUrl('');
  };

  return (
    <div className="space-y-5">
      {/* 1. Field Overview Metrics */}
      <section aria-label="Field overview metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-ledger-surface border border-ledger-border rounded-xl p-3.5 shadow-sm">
          <p className="text-xs text-ledger-muted">Crop Age</p>
          <p className="text-xl font-extrabold font-mono tabular-nums text-ledger-forest mt-0.5">
            Day {daysSinceSowing}
          </p>
          <p className="text-[11px] text-ledger-muted mt-0.5">Sown {field.sowingDate}</p>
        </div>

        <div className="bg-ledger-surface border border-ledger-border rounded-xl p-3.5 shadow-sm">
          <p className="text-xs text-ledger-muted">Confirmed Stage</p>
          <p className="text-base sm:text-lg font-bold text-ledger-ink mt-0.5">{field.confirmedStage}</p>
          <p className="text-[11px] text-ledger-muted mt-0.5">{field.areaKatha} Katha · {field.district}</p>
        </div>

        <button
          type="button"
          onClick={onOpenHealthTab}
          className="text-left bg-ledger-surface border border-ledger-border hover:border-ledger-forest rounded-xl p-3.5 shadow-sm transition"
        >
          <p className="text-xs text-ledger-muted">Health Cases</p>
          <p className="text-xl font-extrabold font-mono tabular-nums text-ledger-terracotta mt-0.5">
            {openCasesCount} Active
          </p>
          <p className="text-[11px] text-ledger-forest font-semibold mt-0.5">Inspect &amp; compare photos →</p>
        </button>

        <div className="bg-ledger-surface border border-ledger-border rounded-xl p-3.5 shadow-sm">
          <p className="text-xs text-ledger-muted">Season Expenses</p>
          <p className="text-xl font-extrabold font-mono tabular-nums text-ledger-ink mt-0.5">
            ₹{seasonExpenses.totalINR.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-ledger-muted mt-0.5">{seasonExpenses.items.length} recorded entries</p>
        </div>
      </section>

      {/* Latest Field Photo + AI Journal Logger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Voice/Text Journal Logger */}
        <section className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-ledger-ink">Add Crop Journal Event</h2>
            <p className="text-xs text-ledger-muted">
              Speak or type any field update (irrigation, fertiliser, cost, or symptom) — AI structures it for your verification.
            </p>
          </div>

          <textarea
            rows={3}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Example: Irrigated plot for 3 hours today, spent Rs 550 on diesel and Rs 400 on weeding labour."
            aria-label="Field update note"
            className="w-full rounded-lg border border-ledger-border bg-ledger-bg/50 px-3 py-2.5 text-sm text-ledger-ink"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExtractEvent}
              disabled={loadingAi}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-xs sm:text-sm font-semibold hover:bg-ledger-forestSoft disabled:opacity-60 transition min-h-[42px]"
            >
              {loadingAi ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isOfflineEffective ? (
                <WifiOff className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {loadingAi ? 'Extracting...' : isOfflineEffective ? 'Structure Offline' : 'Structure with AI'}
            </button>

            <button
              type="button"
              onClick={handleVoice}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium min-h-[42px] ${
                listening
                  ? 'border-ledger-terracotta bg-ledger-terracottaBg text-ledger-terracotta'
                  : 'border-ledger-border bg-white text-ledger-ink hover:bg-ledger-bg'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening ? 'Listening...' : 'Voice Note'}
            </button>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-ledger-border bg-white text-xs sm:text-sm font-medium text-ledger-ink hover:bg-ledger-bg min-h-[42px]"
            >
              <Camera className="w-4 h-4" />
              {photoDataUrl ? 'Photo Attached' : 'Attach Photo'}
            </button>

            <button
              type="button"
              onClick={() =>
                setNoteText('Applied 1 bag urea top-dressing and irrigated for 3 hours. Spent Rs 1200 total.')
              }
              className="text-xs font-semibold text-ledger-forest hover:underline px-2 py-1"
            >
              Try Sample Note
            </button>
          </div>

          {error && <p className="text-xs text-ledger-terracotta">{error}</p>}

          {/* Editable AI-Extracted Entry Confirmation */}
          {draftEvent && (
            <form onSubmit={handleConfirmDraft} className="p-3.5 rounded-xl bg-ledger-bg border border-ledger-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ledger-forest">
                  Verify Extracted Entry ({draftEvent.source === 'gemini' ? 'Gemini AI' : 'Offline Heuristic'})
                </span>
                <button
                  type="button"
                  onClick={() => setDraftEvent(null)}
                  className="text-xs text-ledger-muted hover:text-ledger-terracotta"
                >
                  Discard
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-ledger-ink mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={draftEvent.title}
                    onChange={(e) => setDraftEvent({ ...draftEvent, title: e.target.value })}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ledger-ink mb-1">Date</label>
                  <input
                    type="date"
                    value={draftEvent.date}
                    onChange={(e) => setDraftEvent({ ...draftEvent, date: e.target.value })}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ledger-ink mb-1">Expense (₹, optional)</label>
                  <input
                    type="number"
                    min="0"
                    value={draftEvent.costINR}
                    onChange={(e) => setDraftEvent({ ...draftEvent, costINR: e.target.value })}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ledger-ink mb-1">Category</label>
                  <select
                    value={draftEvent.expenseCategory}
                    onChange={(e) => setDraftEvent({ ...draftEvent, expenseCategory: e.target.value })}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-ledger-forest text-white text-xs font-bold hover:bg-ledger-forestSoft"
              >
                <CheckCircle2 className="w-4 h-4" />
                Save to Field Timeline
              </button>
            </form>
          )}
        </section>

        {/* Latest Field Snapshot */}
        <section className="lg:col-span-5 bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-ledger-ink">Latest Field Snapshot</h3>
          {latestPhotoEvent ? (
            <div className="space-y-2">
              <img
                src={latestPhotoEvent.imageDataUrl}
                alt={latestPhotoEvent.title}
                className="w-full h-44 object-cover rounded-lg border border-ledger-border"
              />
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ledger-ink">{latestPhotoEvent.title}</span>
                <span className="font-mono text-ledger-muted">{latestPhotoEvent.date}</span>
              </div>
              <p className="text-xs text-ledger-muted">{latestPhotoEvent.notes}</p>
            </div>
          ) : (
            <p className="text-xs text-ledger-muted py-6">No field photographs added yet.</p>
          )}
        </section>
      </div>

      {/* Chronological Timeline */}
      <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base sm:text-lg font-bold text-ledger-ink">Living Field Timeline</h2>
          {field.isDemo && (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-ledger-goldBg border border-ledger-gold/40 text-ledger-ink">
              Sample Demo Season Record
            </span>
          )}
        </div>

        <ol className="relative border-l-2 border-ledger-border ml-2.5 space-y-5">
          {eventsSorted.map((evt) => (
            <li key={evt.id} className="ml-5">
              <span className="absolute -left-[9px] w-4 h-4 rounded-full bg-ledger-forest border-2 border-white" />
              <div className="p-3.5 rounded-xl border border-ledger-border bg-ledger-bg/50 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-ledger-muted">
                      <Calendar className="w-3.5 h-3.5" /> {evt.date}
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-white border border-ledger-border text-ledger-forest">
                      {evt.stage || field.confirmedStage}
                    </span>
                  </div>
                  {Number(evt.costINR) > 0 && (
                    <span className="text-xs font-mono font-bold text-ledger-ink tabular-nums">
                      ₹{Number(evt.costINR).toLocaleString('en-IN')} ({evt.expenseCategory || 'Expense'})
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-bold text-ledger-ink">{evt.title}</h3>
                <p className="text-xs text-ledger-muted leading-relaxed">{evt.notes}</p>

                {evt.imageDataUrl && (
                  <img
                    src={evt.imageDataUrl}
                    alt={evt.title}
                    className="w-44 h-28 object-cover rounded-lg border border-ledger-border mt-2"
                  />
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
