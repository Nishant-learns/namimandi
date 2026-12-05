import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileText,
  Mic,
  MicOff,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  WifiOff,
  ArrowDownToLine,
  Loader2,
} from 'lucide-react';
import { compressImageFile, generateSampleParchiDataUrl } from '../lib/sampleParchi.js';
import { parseOfferOfflineHeuristic } from '../lib/offlineHeuristic.js';

const SAMPLE_QUOTES = [
  'Trader Ramesh in Katihar offering Rs 2220/qtl as-is for 20 qtl maize at 20% moisture, or Rs 2560/qtl if dried to 14%. Asking 1.5 kg karda per 50 kg bag. Tempo bhada Rs 800, sukhai Rs 30/qtl.',
  'Gulabbagh buyer quoting Rs 2490/qtl for dry maize at 14% moisture on 25 quintals, current moisture 21%, 1 kg karda cut, transport Rs 1500.',
];

function formatExtractedTags(fields = {}) {
  const tags = [];
  if (fields.initialWeightQ != null) tags.push(`Lot: ${fields.initialWeightQ} qtl`);
  if (fields.initialMoisture != null) tags.push(`Wet: ${fields.initialMoisture}%`);
  if (fields.targetMoisture != null) tags.push(`Target: ${fields.targetMoisture}%`);
  if (fields.wetPricePerQ != null) tags.push(`Wet Rate: ₹${fields.wetPricePerQ}/qtl`);
  if (fields.dryPricePerQ != null) tags.push(`Dry Rate: ₹${fields.dryPricePerQ}/qtl`);
  if (fields.dryKardaKgPerBag != null) tags.push(`Karda: ${fields.dryKardaKgPerBag} kg/bag`);
  if (fields.dryTransportTotal != null) tags.push(`Transport: ₹${fields.dryTransportTotal}`);
  if (fields.dryingCostPerQ != null) tags.push(`Drying: ₹${fields.dryingCostPerQ}/qtl`);
  return tags;
}

export default function OfferParserPanel({
  cropId,
  isOfflineEffective,
  onApplyFields,
  onQueueOffline,
}) {
  const [quoteText, setQuoteText] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [appliedFlash, setAppliedFlash] = useState(false);
  const fileInputRef = useRef(null);

  const handleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice dictation is not supported in this browser. Type or paste the quote instead.');
      return;
    }
    setError('');
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setQuoteText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    recognition.onerror = () => {
      setListening(false);
      setError('Could not capture voice audio. Please type or paste the offer.');
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file);
      setPreviewImage(compressed);
    } catch (err) {
      setError(err.message || 'Could not process image.');
    }
  };

  const runAudit = async ({ overrideText, overrideImage } = {}) => {
    const activeText = overrideText !== undefined ? overrideText : quoteText;
    const activeImage = overrideImage !== undefined ? overrideImage : previewImage;

    if (!activeText.trim() && !activeImage) {
      setError('Enter a buyer quote or upload/generate a parchi slip first.');
      return;
    }

    setError('');
    setLoading(true);
    setAppliedFlash(false);

    if (isOfflineEffective) {
      const offlineRes = parseOfferOfflineHeuristic(activeText, cropId);
      setResult(offlineRes);
      onQueueOffline({
        text: activeText,
        hasImage: Boolean(activeImage),
        imageBase64: activeImage?.dataUrl || '',
        mimeType: activeImage?.mimeType || 'image/png',
        cropId,
      });
      setLoading(false);
      return;
    }

    try {
      const resp = await fetch('/api/parse-offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: activeText,
          imageBase64: activeImage?.dataUrl || '',
          mimeType: activeImage?.mimeType || 'image/png',
          currentCropId: cropId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Audit failed');
      setResult(data);
    } catch (err) {
      const fallback = parseOfferOfflineHeuristic(activeText, cropId);
      setResult(fallback);
      onQueueOffline({
        text: activeText,
        hasImage: Boolean(activeImage),
        imageBase64: activeImage?.dataUrl || '',
        mimeType: activeImage?.mimeType || 'image/png',
        cropId,
      });
      setError(`Live AI unreachable (${err.message}). Switched to 0-Kbps local parser and queued for sync.`);
    } finally {
      setLoading(false);
    }
  };

  const handleTrySampleParchi = async () => {
    const sample = generateSampleParchiDataUrl();
    setPreviewImage(sample);
    setQuoteText('');
    await runAudit({ overrideText: '', overrideImage: sample });
  };

  const handleApply = () => {
    if (!result?.fields) return;
    onApplyFields(result.fields);
    setAppliedFlash(true);
    setTimeout(() => setAppliedFlash(false), 2500);
  };

  const extractedTags = result ? formatExtractedTags(result.fields) : [];

  return (
    <section
      id="step-offer-audit"
      aria-labelledby="offer-audit-heading"
      className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-ledger-forest text-white text-xs font-bold shrink-0 mt-0.5">
            1
          </span>
          <div>
            <h2 id="offer-audit-heading" className="text-base sm:text-lg font-bold text-ledger-ink">
              AI Offer &amp; Parchi (Sale Slip) Auditor
            </h2>
            <p className="text-xs sm:text-sm text-ledger-muted">
              Paste a trader message, speak an offer, or scan a handwritten slip to extract terms and expose hidden karda cuts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setPreviewImage(null);
              setQuoteText(SAMPLE_QUOTES[0]);
            }}
            className="text-xs font-semibold px-3 py-2 rounded-lg border border-ledger-border bg-ledger-bg hover:bg-ledger-surfaceAlt text-ledger-ink transition min-h-[38px]"
          >
            Load Sample Quote
          </button>
          <button
            type="button"
            onClick={handleTrySampleParchi}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-ledger-goldBg border border-ledger-gold/40 text-ledger-ink hover:bg-ledger-gold/20 transition min-h-[38px]"
          >
            <Camera className="w-3.5 h-3.5 text-ledger-gold" />
            Scan Sample Handwritten Parchi
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-3">
          <label htmlFor="trader-quote-input" className="block text-xs font-semibold text-ledger-ink">
            Buyer / Trader Quote (English or Hinglish)
          </label>
          <textarea
            id="trader-quote-input"
            rows={3}
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="Example: Trader Ramesh offering Rs 2220/qtl wet for 20 qtl maize (20% moisture), or Rs 2560/qtl at 14% moisture with 1.5 kg karda per bag and Rs 800 tempo..."
            className="w-full rounded-lg border border-ledger-border bg-ledger-bg/50 px-3 py-2.5 text-sm text-ledger-ink placeholder:text-ledger-muted/70"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => runAudit()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-sm font-semibold hover:bg-ledger-forestSoft disabled:opacity-60 transition min-h-[44px]"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isOfflineEffective ? (
                <WifiOff className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {loading ? 'Auditing...' : isOfflineEffective ? 'Parse Offline (0 Kbps)' : 'Audit with Gemini AI'}
            </button>

            <button
              type="button"
              onClick={handleVoiceInput}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-sm font-medium transition min-h-[44px] ${
                listening
                  ? 'border-ledger-terracotta bg-ledger-terracottaBg text-ledger-terracotta'
                  : 'border-ledger-border bg-white text-ledger-ink hover:bg-ledger-bg'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening ? 'Listening...' : 'Speak Offer'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
              aria-label="Upload handwritten parchi or slip photo"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-ledger-border bg-white text-sm font-medium text-ledger-ink hover:bg-ledger-bg transition min-h-[44px]"
            >
              <FileText className="w-4 h-4" />
              Upload Parchi Photo
            </button>
          </div>

          {previewImage && (
            <div className="flex items-center gap-3 p-2.5 rounded-lg border border-ledger-border bg-ledger-bg">
              <img
                src={previewImage.dataUrl}
                alt="Uploaded or sample trader parchi slip preview"
                className="w-28 h-20 object-cover rounded border border-ledger-border bg-white shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-ledger-ink">Parchi Slip Ready for Vision Audit</p>
                <p className="text-xs text-ledger-muted">
                  Compressed for 2G/3G networks. Moisture is read strictly from written slip text.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="text-xs font-semibold text-ledger-terracotta hover:underline px-2 py-1"
              >
                Remove
              </button>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-ledger-terracottaBg border border-ledger-terracotta/30 text-xs text-ledger-terracotta">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-ledger-border bg-ledger-bg p-3.5 flex flex-col justify-between">
          {!result ? (
            <div className="text-sm text-ledger-muted space-y-2 my-auto py-3">
              <p className="font-semibold text-ledger-ink">Automatic Slip &amp; Quote Checks</p>
              <ul className="space-y-1.5 text-xs list-disc pl-4">
                <li>Extracts wet vs. dry rates, weight, and buyer moisture ceiling.</li>
                <li>Converts per-bag <strong>karda</strong> cuts into exact rupee losses.</li>
                <li>Lists missing terms to verify before loading grain.</li>
              </ul>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-ledger-forest/10 text-ledger-forest">
                  {result.source === 'gemini' ? 'Gemini 2.5 Flash Audit' : 'Offline Heuristic Audit'}
                </span>
                <button
                  type="button"
                  onClick={handleApply}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ledger-forest text-white text-xs font-semibold hover:bg-ledger-forestSoft transition min-h-[34px]"
                >
                  {appliedFlash ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ArrowDownToLine className="w-3.5 h-3.5" />}
                  {appliedFlash ? 'Applied to Ledger' : 'Apply to Calculator'}
                </button>
              </div>

              <p className="text-xs font-medium text-ledger-ink leading-relaxed">{result.extractedSummary}</p>

              {extractedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {extractedTags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded bg-white border border-ledger-border text-ledger-ink"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {result.hiddenTraps?.length > 0 && (
                <div className="p-2.5 rounded-lg bg-ledger-terracottaBg border border-ledger-terracotta/25 space-y-1">
                  <p className="text-xs font-bold text-ledger-terracotta flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Detected Traps &amp; Deductions
                  </p>
                  <ul className="text-xs text-ledger-ink space-y-1 list-disc pl-4">
                    {result.hiddenTraps.map((trap, i) => (
                      <li key={i}>{trap}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.missingQuestions?.length > 0 && (
                <div className="p-2.5 rounded-lg bg-white border border-ledger-border space-y-1">
                  <p className="text-xs font-bold text-ledger-forest flex items-center gap-1">
                    <HelpCircle className="w-3.5 h-3.5" /> Missing Details to Confirm
                  </p>
                  <ul className="text-xs text-ledger-muted space-y-1 list-disc pl-4">
                    {result.missingQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
