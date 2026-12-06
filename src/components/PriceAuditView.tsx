import { AlertTriangle, ArrowRight, CheckCircle2, ExternalLink, Eye, Info, Lock, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { decodeLineItemLocally, US_STATES } from '../data/cptDictionary';
import { getStateRuleConfig } from '../data/stateRules';
import type { BenchmarkResponse, ExtractionMethod, LineItem, WorkspaceStep } from '../types/bill';
import { stripPiiForBenchmark } from '../utils/localOcr';
import { TermTooltip } from './TermTooltip';

interface PriceAuditViewProps {
  items: LineItem[];
  benchmarkData: BenchmarkResponse | null;
  extractionMethod: ExtractionMethod | null;
  isBenchmarking: boolean;
  benchmarkError: string | null;
  serviceState: string;
  onChangeServiceState: (stateCode: string) => void;
  onUpdateItems: (nextItems: LineItem[]) => void;
  onProceedToStep: (step: WorkspaceStep) => void;
}

type AuditFilter = 'all' | 'flagged' | 'high';

function fmtUsd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PriceAuditView({
  items,
  benchmarkData,
  extractionMethod,
  isBenchmarking,
  benchmarkError,
  serviceState,
  onChangeServiceState,
  onUpdateItems,
  onProceedToStep,
}: PriceAuditViewProps) {
  const stateConfig = useMemo(() => getStateRuleConfig(serviceState), [serviceState]);
  const [filter, setFilter] = useState<AuditFilter>('all');
  const [showStrippedPreview, setShowStrippedPreview] = useState(false);
  const [addingNew, setAddingNew] = useState(false);
  const [newCpt, setNewCpt] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newAmount, setNewAmount] = useState('');

  const resultMap = useMemo(() => {
    const map = new Map<string, BenchmarkResponse['results'][number]>();
    for (const r of benchmarkData?.results ?? []) {
      map.set(r.lineItemId, r);
    }
    return map;
  }, [benchmarkData]);

  // Identify the lowest-confidence OCR line item when on-device OCR was used
  const lowestConfidenceItemId = useMemo(() => {
    if (extractionMethod !== 'local-ocr') return null;
    let minItem: { id: string; conf: number } | null = null;
    for (const item of items) {
      if (typeof item.ocrConfidence === 'number') {
        if (!minItem || item.ocrConfidence < minItem.conf) {
          minItem = { id: item.id, conf: item.ocrConfidence };
        }
      }
    }
    return minItem && minItem.conf < 85 ? minItem.id : null;
  }, [items, extractionMethod]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const res = resultMap.get(item.id);
      const flags = res?.flags ?? [];
      if (filter === 'flagged') return flags.length > 0;
      if (filter === 'high') return flags.some((f) => f.confidence === 'High');
      return true;
    });
  }, [items, resultMap, filter]);

  const strippedPayloadPreview = useMemo(() => stripPiiForBenchmark(items), [items]);

  const handleFieldChange = (id: string, field: 'cptCode' | 'quantity' | 'totalCharge', rawVal: string) => {
    const next = items.map((item) => {
      if (item.id !== id) return item;
      if (field === 'cptCode') {
        const cpt = rawVal.toUpperCase().slice(0, 6);
        const decoded = decodeLineItemLocally(cpt, item.rawDescription);
        return {
          ...item,
          cptCode: cpt,
          plainEnglishTitle: decoded.plainEnglishTitle,
          plainEnglishExplanation: decoded.plainEnglishExplanation,
          category: decoded.category,
        };
      }
      if (field === 'quantity') {
        const qty = Math.max(1, Number(rawVal) || 1);
        return {
          ...item,
          quantity: qty,
          unitCharge: Math.round((item.totalCharge / qty) * 100) / 100,
        };
      }
      const total = Math.max(0, Number(rawVal) || 0);
      return {
        ...item,
        totalCharge: total,
        unitCharge: Math.round((total / Math.max(1, item.quantity)) * 100) / 100,
      };
    });
    onUpdateItems(next);
  };

  const handleDeleteItem = (id: string) => {
    onUpdateItems(items.filter((i) => i.id !== id));
  };

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(newAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const qty = Math.max(1, Number(newQty) || 1);
    const cpt = newCpt.trim().toUpperCase();
    const desc = newDesc.trim() || `Procedure ${cpt || 'Service'}`;
    const decoded = decodeLineItemLocally(cpt, desc);
    const created: LineItem = {
      id: `added-${Date.now()}`,
      cptCode: cpt,
      rawDescription: desc,
      plainEnglishTitle: decoded.plainEnglishTitle,
      plainEnglishExplanation: decoded.plainEnglishExplanation,
      category: decoded.category,
      quantity: qty,
      unitCharge: Math.round((amount / qty) * 100) / 100,
      totalCharge: amount,
      listedOnGfe: true,
    };
    setAddingNew(false);
    setNewCpt('');
    setNewDesc('');
    setNewQty('1');
    setNewAmount('');
    onUpdateItems([...items, created]);
  };

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12 text-center space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900">No bill items loaded yet</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Upload a medical bill photo, try our sample ER bill, or enter line items manually to see plain-English explanations and CMS price flags.
        </p>
        <button
          type="button"
          onClick={() => onProceedToStep('upload')}
          className="min-h-[44px] rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
        >
          Go to Upload &amp; Decode
        </button>
      </div>
    );
  }

  const summary = benchmarkData?.summary;
  const meta = benchmarkData?.benchmarkMeta;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Step 2 · Source: {extractionMethod === 'local-ocr' ? 'On-Device OCR' : extractionMethod === 'ephemeral-ai' ? 'Ephemeral RAM Extraction' : extractionMethod === 'sample' ? 'Sample ER Bill' : 'Manual Entry'} · {items.length} line items
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Plain-English Bill Audit &amp; Overcharge Check
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onProceedToStep('dispute')}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors shrink-0"
        >
          <span>Check $400 GFE Dispute</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Billed</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {fmtUsd(summary?.totalBilled ?? items.reduce((s, i) => s + i.totalCharge, 0))}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">CMS Cash Reference</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {fmtUsd(summary?.totalBenchmarkMidpoint ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Potential Overcharges</p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {fmtUsd(summary?.totalPotentialSavings ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Items Flagged</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary?.flaggedItemCount ?? 0} of {items.length}
          </p>
        </div>
      </div>

      {/* Ground Ambulance Scope Notice if detected — driven by state parameter table */}
      {summary?.hasGroundAmbulanceExclusion && (
        <div
          role="note"
          className={`rounded-xl border p-4 space-y-3 ${
            stateConfig?.hasGroundAmbulanceProtection
              ? 'border-amber-300 bg-amber-50/80 text-amber-950'
              : 'border-slate-300 bg-slate-100 text-slate-800'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Info
                className={`h-5 w-5 shrink-0 mt-0.5 ${
                  stateConfig?.hasGroundAmbulanceProtection ? 'text-amber-700' : 'text-slate-600'
                }`}
                aria-hidden="true"
              />
              <div className="text-sm space-y-1">
                <p className="font-semibold">
                  {stateConfig?.hasGroundAmbulanceProtection
                    ? `Ground ambulance bill: ${stateConfig.stateName} (${stateConfig.stateCode}) has state protections`
                    : stateConfig
                    ? `Ground ambulance bill: Not covered federally (${stateConfig.stateCode} has no extra rule listed)`
                    : 'Ground ambulance charge detected — select your state to check local rules'}
                </p>
                <p className="text-xs sm:text-sm leading-relaxed">
                  {stateConfig?.hasGroundAmbulanceProtection ? (
                    <>
                      Federal law excludes ground ambulances, but your state ({stateConfig.stateCode}) has additional protections for ground ambulance surprise bills. Contact the{' '}
                      <a
                        href={stateConfig.stateInsuranceDeptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold underline underline-offset-4"
                      >
                        {stateConfig.stateInsuranceDeptName}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>{' '}
                      to learn about complaint options.
                    </>
                  ) : stateConfig ? (
                    'Federal law currently does not cover ground ambulance surprise bills, and your state is not listed as having state-level ground ambulance protection. Contact the ambulance provider directly to request a self-pay reduction or installment plan.'
                  ) : (
                    'Ground ambulance bills are excluded from the federal No Surprises Act, but roughly 22–24 states have their own protections. Select your state to see local options.'
                  )}
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <label htmlFor="audit-state-select" className="sr-only">
                State where ambulance care occurred
              </label>
              <select
                id="audit-state-select"
                value={serviceState}
                onChange={(e) => onChangeServiceState(e.target.value)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
              >
                <option value="">Select state...</option>
                {US_STATES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name} ({st.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* PII-Stripped & Dataset Version Transparency Strip */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs text-slate-600">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
            <span>
              <strong>Zero PII sent for price comparison:</strong> Only procedure codes and dollar amounts left your browser.
            </span>
          </div>
          {meta && (
            <p className="text-[11px] text-slate-500 pl-6">
              Benchmark data: {meta.sourceLabel} · MRF snapshot {meta.mrfSnapshotDate} · Dataset v{meta.datasetVersion}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowStrippedPreview((v) => !v)}
          className="inline-flex items-center gap-1.5 font-semibold text-teal-800 hover:underline min-h-[36px] shrink-0"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showStrippedPreview ? 'Hide API payload' : 'Inspect exact payload sent'}</span>
        </button>
      </div>

      {showStrippedPreview && (
        <pre className="rounded-xl border border-slate-200 bg-slate-900 p-4 font-mono text-xs text-slate-100 overflow-x-auto">
          {JSON.stringify({ items: strippedPayloadPreview }, null, 2)}
        </pre>
      )}

      {benchmarkError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-sm text-rose-900">
          {benchmarkError}
        </div>
      )}

      {/* Filter Bar & Add Row Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Items ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('flagged')}
            className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === 'flagged' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Flagged Only ({summary?.flaggedItemCount ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setFilter('high')}
            className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === 'high' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            High Confidence ({summary?.highConfidenceFlagCount ?? 0})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAddingNew((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Line Item</span>
        </button>
      </div>

      {/* Inline Add Line Item Form */}
      {addingNew && (
        <form onSubmit={handleAddRow} className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-2">
            <label htmlFor="add-cpt" className="block text-xs font-medium text-slate-700 mb-1">CPT Code</label>
            <input
              id="add-cpt"
              type="text"
              value={newCpt}
              onChange={(e) => setNewCpt(e.target.value)}
              placeholder="93000"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="add-desc" className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <input
              id="add-desc"
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="EKG heart test"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="add-qty" className="block text-xs font-medium text-slate-700 mb-1">Qty</label>
            <input
              id="add-qty"
              type="number"
              min={1}
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="add-amt" className="block text-xs font-medium text-slate-700 mb-1">Charge ($)</label>
            <input
              id="add-amt"
              type="number"
              step="0.01"
              min={0.01}
              required
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              placeholder="180.00"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
          <div className="sm:col-span-1">
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Add
            </button>
          </div>
        </form>
      )}

      {/* Line-Item Audit Ledger */}
      <div className="space-y-3">
        {isBenchmarking && (
          <p className="text-xs font-medium text-teal-800">Updating CMS price benchmarks...</p>
        )}

        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            No items match this filter. Switch to <strong>All Items</strong> to view your full bill.
          </div>
        ) : (
          filteredItems.map((item) => {
            const res = resultMap.get(item.id);
            const flags = res?.flags ?? [];
            const hasAlert = flags.some((f) => f.severity === 'alert');
            const hasReview = flags.some((f) => f.severity === 'review');
            const isLowOcrLine =
              item.id === lowestConfidenceItemId ||
              (extractionMethod === 'local-ocr' && typeof item.ocrConfidence === 'number' && item.ocrConfidence < 75);

            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
              >
                {/* Low OCR Confidence Alert for skewed/blurry photo lines */}
                {isLowOcrLine && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 flex items-center gap-2 text-xs text-amber-950">
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>Recognition may be inaccurate ({item.ocrConfidence ?? 0}% OCR confidence):</strong>{' '}
                      Please double-check the CPT code and dollar amount below against your paper bill.
                    </span>
                  </div>
                )}

                {/* Top row: Plain-English title + metadata + editable numbers */}
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">
                        {item.cptCode ? `CPT ${item.cptCode}` : 'No CPT code'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-xs" title={item.rawDescription}>
                        Bill text: {item.rawDescription}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      {item.plainEnglishTitle}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                      {item.plainEnglishExplanation}
                    </p>
                  </div>

                  {/* Editable numeric columns & delete */}
                  <div className="flex flex-wrap items-end gap-3 shrink-0">
                    <div>
                      <label htmlFor={`cpt-${item.id}`} className="block text-[11px] font-medium text-slate-500 mb-1">
                        Code
                      </label>
                      <input
                        id={`cpt-${item.id}`}
                        type="text"
                        value={item.cptCode}
                        onChange={(e) => handleFieldChange(item.id, 'cptCode', e.target.value)}
                        className="w-20 min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor={`qty-${item.id}`} className="block text-[11px] font-medium text-slate-500 mb-1">
                        Qty
                      </label>
                      <input
                        id={`qty-${item.id}`}
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => handleFieldChange(item.id, 'quantity', e.target.value)}
                        className="w-16 min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor={`amt-${item.id}`} className="block text-[11px] font-medium text-slate-500 mb-1">
                        Billed ($)
                      </label>
                      <input
                        id={`amt-${item.id}`}
                        type="number"
                        step="0.01"
                        min={0}
                        value={item.totalCharge}
                        onChange={(e) => handleFieldChange(item.id, 'totalCharge', e.target.value)}
                        className="w-28 min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums text-right"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      aria-label={`Remove ${item.plainEnglishTitle}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-rose-700 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Benchmark Comparison & Flags */}
                <div className="border-t border-slate-100 pt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    {res?.matchedBenchmark ? (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                        <span>
                          Typical Hospital Cash Range:{' '}
                          <strong className="font-mono text-slate-900 tabular-nums">
                            {fmtUsd(res.cashRangeLow ?? 0)} – {fmtUsd(res.cashRangeHigh ?? 0)}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Medicare Rate:{' '}
                          <strong className="font-mono text-slate-900 tabular-nums">
                            {fmtUsd(res.medicareRate ?? 0)}
                          </strong>
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500">
                        Not in our common CMS benchmark subset — ask billing for their self-pay cash schedule.
                      </span>
                    )}

                    {!hasAlert && !hasReview && res?.matchedBenchmark && (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Within typical cash range
                      </span>
                    )}
                  </div>

                  {flags.map((flag) => {
                    const isAlert = flag.severity === 'alert';
                    return (
                      <div
                        key={flag.id}
                        className={`rounded-lg border p-3.5 text-sm space-y-1 ${
                          isAlert
                            ? 'border-rose-200 bg-rose-50/70 text-rose-950'
                            : 'border-amber-200 bg-amber-50/70 text-amber-950'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-semibold">
                            {isAlert ? (
                              <ShieldAlert className="h-4 w-4 text-rose-700 shrink-0" aria-hidden="true" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
                            )}
                            <span>{flag.title}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-medium">
                            <span>Confidence: {flag.confidence}</span>
                            {flag.potentialSavings > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono font-semibold tabular-nums">
                                  Est. overcharge: {fmtUsd(flag.potentialSavings)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <p className="text-xs sm:text-sm leading-relaxed">
                          {flag.explanationPlainEnglish}{' '}
                          {flag.flagType === 'unbundled_code' && (
                            <TermTooltip termKey="UNBUNDLING" label="What is unbundling?" />
                          )}
                          {flag.flagType === 'potential_upcoding' && (
                            <TermTooltip termKey="UPCODING" label="What is upcoding?" />
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
