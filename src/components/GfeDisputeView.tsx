import { AlertCircle, CheckCircle2, Download, ExternalLink, Lock, Printer, Scale, ShieldCheck, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { US_STATES } from '../data/cptDictionary';
import { getStateRuleConfig } from '../data/stateRules';
import type { BenchmarkResponse, CommunicationPreference, GfeAssessment, LineItem, WorkspaceStep } from '../types/bill';
import { generateDisputePacketPdf } from '../utils/pdfGenerator';
import { TermTooltip } from './TermTooltip';

interface GfeDisputeViewProps {
  items: LineItem[];
  benchmarkData: BenchmarkResponse | null;
  assessment: GfeAssessment;
  billReceivedDate: string;
  onChangeAssessment: (next: GfeAssessment) => void;
  onUpdateItems: (nextItems: LineItem[]) => void;
  onProceedToStep: (step: WorkspaceStep) => void;
  onClearSession: () => void;
}

function fmtUsd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function GfeDisputeView({
  items,
  benchmarkData,
  assessment,
  billReceivedDate,
  onChangeAssessment,
  onUpdateItems,
  onProceedToStep,
  onClearSession,
}: GfeDisputeViewProps) {
  const [statutoryWarning, setStatutoryWarning] = useState<string[] | null>(null);
  const stateConfig = useMemo(() => getStateRuleConfig(assessment.serviceState), [assessment.serviceState]);

  const totalBilled = useMemo(
    () => items.reduce((sum, item) => sum + item.totalCharge, 0),
    [items]
  );

  const gfeAmountNum = Number(assessment.gfeAmount) || 0;
  const variance = Math.max(0, Math.round((totalBilled - gfeAmountNum) * 100) / 100);
  const meets400Rule = gfeAmountNum > 0 && variance >= 400;
  const isFullyEligible =
    assessment.isUninsuredOrSelfPay === 'yes' &&
    assessment.receivedGfe === 'yes' &&
    meets400Rule;

  const updateField = <K extends keyof GfeAssessment>(key: K, value: GfeAssessment[K]) => {
    setStatutoryWarning(null);
    onChangeAssessment({ ...assessment, [key]: value });
  };

  const toggleItemSelection = (id: string) => {
    const exists = assessment.selectedDisputedItemIds.includes(id);
    const nextIds = exists
      ? assessment.selectedDisputedItemIds.filter((x) => x !== id)
      : [...assessment.selectedDisputedItemIds, id];
    updateField('selectedDisputedItemIds', nextIds);
  };

  const toggleItemListedOnGfe = (id: string) => {
    const nextItems = items.map((item) =>
      item.id === id ? { ...item, listedOnGfe: item.listedOnGfe === false } : item
    );
    onUpdateItems(nextItems);
  };

  const disputedItems = useMemo(() => {
    if (assessment.selectedDisputedItemIds.length === 0) return items;
    return items.filter((i) => assessment.selectedDisputedItemIds.includes(i.id));
  }, [items, assessment.selectedDisputedItemIds]);

  // Expected Outcome Calculation based on CMS PPDR decision tree
  const outcomePreview = useMemo(() => {
    const disputedTotal = disputedItems.reduce((sum, item) => sum + item.totalCharge, 0);
    const unlistedTotal = disputedItems
      .filter((item) => item.listedOnGfe === false)
      .reduce((sum, item) => sum + item.totalCharge, 0);
    const listedTotal = Math.max(0, disputedTotal - unlistedTotal);

    // Under CMS rules: unlisted items become $0 if provider cannot justify; listed items cap at GFE amount
    const expectedMaxPayment =
      gfeAmountNum > 0 ? Math.min(listedTotal, gfeAmountNum) : listedTotal;

    const unlistedCount = disputedItems.filter((item) => item.listedOnGfe === false).length;
    return {
      disputedTotal,
      expectedMaxPayment: Math.round(expectedMaxPayment * 100) / 100,
      expectedSavings: Math.max(0, Math.round((disputedTotal - expectedMaxPayment) * 100) / 100),
      unlistedCount,
      unlistedTotal,
    };
  }, [disputedItems, gfeAmountNum]);

  // Statutory 45 CFR § 149.620 checklist validation
  const missingStatutoryRequirements = useMemo(() => {
    const missing: string[] = [];
    if (!assessment.patientName.trim()) missing.push('Patient full name');
    if (!assessment.providerName.trim() || !assessment.providerAddress.trim()) {
      missing.push('Provider name and mailing address');
    }
    if (!assessment.serviceState) missing.push('State where service was provided');
    if (!assessment.dateOfService) missing.push('Date of service');
    if (isFullyEligible && !assessment.hasReadableBillCopy) {
      missing.push('Confirmation that you have a readable copy of the provider’s bill to attach');
    }
    if (isFullyEligible && !assessment.hasReadableGfeCopy) {
      missing.push('Confirmation that you have a readable copy of your Good Faith Estimate to attach');
    }
    return missing;
  }, [assessment, isFullyEligible]);

  const handleDownloadPdf = (allowDraftOverride = false) => {
    if (missingStatutoryRequirements.length > 0 && !allowDraftOverride) {
      setStatutoryWarning(missingStatutoryRequirements);
      return;
    }
    setStatutoryWarning(null);
    generateDisputePacketPdf({
      assessment,
      items,
      benchmarkResults: benchmarkData?.results ?? [],
      totalBilled,
      billReceivedDate,
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Step 3 · No Surprises Act (45 CFR § 149.620) ·{' '}
            <TermTooltip termKey="PPDR" label="Patient-Provider Dispute Resolution" />
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Good Faith Estimate Dispute Eligibility &amp; Letter Builder
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onProceedToStep('rights')}
          className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 shrink-0"
        >
          Check 120-Day Deadline →
        </button>
      </div>

      {/* Step A: 2-Question Eligibility & $400 Variance Check */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            1. Check if you qualify for the federal $400 dispute rule
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-teal-800 font-medium">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Stays in your browser only
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-slate-900">
              Were you uninsured or paying without insurance (self-pay)?
            </legend>
            <div className="flex flex-wrap gap-2">
              {(['yes', 'no', 'unsure'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => updateField('isUninsuredOrSelfPay', opt)}
                  className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm font-medium capitalize transition-colors ${
                    assessment.isUninsuredOrSelfPay === opt
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-slate-900">
              Did you receive a written Good Faith Estimate (GFE) before care?
            </legend>
            <div className="flex flex-wrap gap-2">
              {(['yes', 'no', 'unsure'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => updateField('receivedGfe', opt)}
                  className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm font-medium capitalize transition-colors ${
                    assessment.receivedGfe === opt
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-5">
          <div>
            <label htmlFor="gfe-amount" className="block text-xs font-semibold text-slate-700 mb-1">
              Good Faith Estimate Amount ($)
            </label>
            <input
              id="gfe-amount"
              type="number"
              min={0}
              step="0.01"
              value={assessment.gfeAmount}
              onChange={(e) => updateField('gfeAmount', e.target.value)}
              placeholder="e.g. 1200"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="final-bill-ro" className="block text-xs font-semibold text-slate-700 mb-1">
              Final Bill Total ($)
            </label>
            <input
              id="final-bill-ro"
              type="text"
              readOnly
              value={fmtUsd(totalBilled)}
              className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-semibold text-slate-900 tabular-nums"
            />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-1">Difference Over GFE</p>
            <div
              className={`min-h-[44px] flex items-center rounded-lg border px-3 font-mono text-sm font-bold tabular-nums ${
                meets400Rule
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {gfeAmountNum > 0 ? fmtUsd(variance) : 'Enter GFE amount'}
            </div>
          </div>
        </div>

        {/* Eligibility Result Banner */}
        {isFullyEligible ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-emerald-950 space-y-1">
              <p className="font-semibold">
                You appear eligible for federal No Surprises Act dispute resolution
              </p>
              <p className="leading-relaxed">
                Your bill is <strong className="font-mono">{fmtUsd(variance)}</strong> higher than your Good Faith Estimate, which meets the <strong>$400+ per-provider threshold</strong>.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-amber-950 space-y-1">
              <p className="font-semibold">
                {assessment.isUninsuredOrSelfPay === 'no'
                  ? 'The federal PPDR process applies only to uninsured / self-pay bills'
                  : assessment.receivedGfe !== 'yes'
                  ? 'No Good Faith Estimate recorded yet'
                  : 'Difference is under the $400 federal GFE threshold'}
              </p>
              <p className="leading-relaxed">
                You can still use the form below to generate a formal <strong>Itemized Bill Audit &amp; Self-Pay Adjustment Letter</strong> to challenge overcharges or request non-profit hospital financial assistance (charity care).
              </p>
            </div>
          </div>
        )}

        {/* Expected Outcome Preview (CMS Decision Tree) */}
        {items.length > 0 && isFullyEligible && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-teal-950">
              <Scale className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
              <span>Expected Outcome Preview (if you win the dispute)</span>
            </div>
            <p className="text-sm text-teal-950 leading-relaxed">
              If the provider cannot prove unforeseen medical complications, your maximum payment for the{' '}
              <strong>{disputedItems.length}</strong> selected disputed items is expected to be approximately{' '}
              <strong className="font-mono text-base">{fmtUsd(outcomePreview.expectedMaxPayment)}</strong>{' '}
              (based on your GFE), compared to the current billed amount of{' '}
              <strong className="font-mono">{fmtUsd(outcomePreview.disputedTotal)}</strong>{' '}
              — an estimated savings of{' '}
              <strong className="font-mono text-emerald-800">{fmtUsd(outcomePreview.expectedSavings)}</strong>.
            </p>
            {outcomePreview.unlistedCount > 0 && (
              <p className="text-xs text-teal-900">
                Includes <strong>{outcomePreview.unlistedCount} item(s)</strong> marked as <em>not listed on your GFE</em> (totaling {fmtUsd(outcomePreview.unlistedTotal)}): under CMS rules, unlisted charges drop to <strong>$0</strong> unless the provider justifies them.
              </p>
            )}
            <p className="border-t border-teal-200/80 pt-2 text-xs text-teal-900/90 leading-relaxed">
              <strong>What this tool does not do:</strong> Bill Right does not determine legal jurisdiction, does not guarantee dispute outcomes, and does not replace a patient advocate or attorney. Expected Outcome Preview figures are estimates derived from the statutory baseline, not predictions.
            </p>
          </div>
        )}
      </section>

      {/* Step B: Side-by-side Local-Only Form & Live Letter Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form (Left) */}
        <section className="no-print lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              2. Required PPDR details (never leaves your device)
            </h2>
            <p className="text-xs text-slate-600">
              Federal rules (45 CFR § 149.620) require these details so HHS can accept your dispute.
            </p>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500">Your Contact &amp; Preference</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="patient-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Patient Full Name *
                </label>
                <input
                  id="patient-name"
                  type="text"
                  value={assessment.patientName}
                  onChange={(e) => updateField('patientName', e.target.value)}
                  placeholder="Jordan Rivera"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="patient-addr" className="block text-xs font-medium text-slate-700 mb-1">
                  Mailing Address
                </label>
                <input
                  id="patient-addr"
                  type="text"
                  value={assessment.patientAddress}
                  onChange={(e) => updateField('patientAddress', e.target.value)}
                  placeholder="412 Oak Street, Austin, TX 78701"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="patient-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="patient-phone"
                  type="tel"
                  value={assessment.patientPhone}
                  onChange={(e) => updateField('patientPhone', e.target.value)}
                  placeholder="(555) 234-5678"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="patient-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  id="patient-email"
                  type="email"
                  value={assessment.patientEmail}
                  onChange={(e) => updateField('patientEmail', e.target.value)}
                  placeholder="jordan@example.com"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="comm-pref" className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Communication Method *
                </label>
                <select
                  id="comm-pref"
                  value={assessment.communicationPreference}
                  onChange={(e) =>
                    updateField('communicationPreference', e.target.value as CommunicationPreference)
                  }
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="idr_portal">Federal HHS IDR / PPDR Portal (Fastest)</option>
                  <option value="email">Email</option>
                  <option value="mail">Physical U.S. Mail</option>
                </select>
              </div>
            </div>

            <h3 className="text-xs font-semibold text-slate-500 pt-2">Provider &amp; Visit Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="provider-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Hospital or Provider Name *
                </label>
                <input
                  id="provider-name"
                  type="text"
                  value={assessment.providerName}
                  onChange={(e) => updateField('providerName', e.target.value)}
                  placeholder="Valley General Medical Center"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="provider-addr" className="block text-xs font-medium text-slate-700 mb-1">
                  Provider Mailing / Billing Address *
                </label>
                <input
                  id="provider-addr"
                  type="text"
                  value={assessment.providerAddress}
                  onChange={(e) => updateField('providerAddress', e.target.value)}
                  placeholder="PO Box 90210, Billing Dept, Austin, TX 78702"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="service-state" className="block text-xs font-medium text-slate-700 mb-1">
                  State Where Care Was Given *
                </label>
                <select
                  id="service-state"
                  value={assessment.serviceState}
                  onChange={(e) => updateField('serviceState', e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">Select state...</option>
                  {US_STATES.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.name} ({st.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="provider-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Provider Billing Email
                </label>
                <input
                  id="provider-email"
                  type="email"
                  value={assessment.providerEmail}
                  onChange={(e) => updateField('providerEmail', e.target.value)}
                  placeholder="billing@hospital.org"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="account-last4" className="block text-xs font-medium text-slate-700 mb-1">
                  Account # (Last 4 digits)
                </label>
                <input
                  id="account-last4"
                  type="text"
                  maxLength={8}
                  value={assessment.accountLast4}
                  onChange={(e) => updateField('accountLast4', e.target.value)}
                  placeholder="4829"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="service-date" className="block text-xs font-medium text-slate-700 mb-1">
                  Date of Service *
                </label>
                <input
                  id="service-date"
                  type="date"
                  value={assessment.dateOfService}
                  onChange={(e) => updateField('dateOfService', e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="gfe-date" className="block text-xs font-medium text-slate-700 mb-1">
                  Date GFE Was Given
                </label>
                <input
                  id="gfe-date"
                  type="date"
                  value={assessment.gfeDate}
                  onChange={(e) => updateField('gfeDate', e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="provider-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Provider Billing Phone
                </label>
                <input
                  id="provider-phone"
                  type="tel"
                  value={assessment.providerPhone}
                  onChange={(e) => updateField('providerPhone', e.target.value)}
                  placeholder="(800) 555-0199"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            {/* Disputed Line Items + On-GFE Toggle */}
            {items.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-xs font-semibold text-slate-500">
                  Disputed Items &amp; GFE Status ({disputedItems.length} selected)
                </p>
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {items.map((item) => {
                    const checked =
                      assessment.selectedDisputedItemIds.length === 0 ||
                      assessment.selectedDisputedItemIds.includes(item.id);
                    const isUnlisted = item.listedOnGfe === false;
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 text-xs hover:bg-slate-50"
                      >
                        <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItemSelection(item.id)}
                            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 shrink-0"
                          />
                          <span className="truncate font-medium text-slate-800">
                            {item.cptCode ? `${item.cptCode} · ` : ''}
                            {item.plainEnglishTitle}
                          </span>
                        </label>
                        <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                          <button
                            type="button"
                            onClick={() => toggleItemListedOnGfe(item.id)}
                            className={`min-h-[32px] rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                              isUnlisted
                                ? 'border-teal-300 bg-teal-50 text-teal-900'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                            title="Toggle whether this service appeared on your original Good Faith Estimate"
                          >
                            {isUnlisted ? 'Not on GFE ($0 target)' : 'Listed on GFE'}
                          </button>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums w-20 text-right">
                            {fmtUsd(item.totalCharge)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Statutory Attachment Confirmation Checkboxes */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800">
                Mandatory Statutory Attachments (45 CFR § 149.620)
              </p>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={assessment.hasReadableBillCopy}
                  onChange={(e) => updateField('hasReadableBillCopy', e.target.checked)}
                  className="h-4 w-4 mt-0.5 rounded border-slate-300 text-teal-700"
                />
                <span>
                  I have a <strong>readable copy/photo of the itemized bill</strong> ready to attach with this notice.
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={assessment.hasReadableGfeCopy}
                  onChange={(e) => updateField('hasReadableGfeCopy', e.target.checked)}
                  className="h-4 w-4 mt-0.5 rounded border-slate-300 text-teal-700"
                />
                <span>
                  I have a <strong>readable copy of my Good Faith Estimate (GFE)</strong> ready to attach with this notice.
                </span>
              </label>
            </div>

            <div>
              <label htmlFor="extra-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Optional Note (e.g., unexpected charges or billing errors noticed)
              </label>
              <textarea
                id="extra-notes"
                rows={3}
                value={assessment.additionalContext}
                onChange={(e) => updateField('additionalContext', e.target.value)}
                placeholder="I was told the visit and standard blood work would be covered under my Good Faith Estimate, and no complications occurred."
                className="w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Live Letter Preview & Download Actions (Right) */}
        <section className="lg:col-span-6 space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              3. Live Dispute Letter Preview
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf(false)}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download PDF Packet</span>
              </button>
            </div>
          </div>

          {/* Statutory Checklist Validation Warning */}
          {statutoryWarning && (
            <div role="alert" className="no-print rounded-xl border border-rose-200 bg-rose-50/80 p-4 space-y-2.5 text-xs text-rose-950">
              <p className="font-semibold text-sm flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-700 shrink-0" aria-hidden="true" />
                <span>Missing required federal PPDR items — HHS may reject an incomplete filing</span>
              </p>
              <ul className="list-disc pl-5 space-y-1">
                {statutoryWarning.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(true)}
                  className="text-xs font-semibold text-rose-800 underline underline-offset-4 hover:text-rose-950 min-h-[36px]"
                >
                  Download incomplete draft anyway
                </button>
              </div>
            </div>
          )}

          <div className="print-only-letter rounded-xl border border-slate-200 bg-white p-6 sm:p-8 text-xs sm:text-sm text-slate-800 leading-relaxed space-y-4">
            <div className="border-b border-slate-200 pb-4">
              <p className="font-display text-base font-bold text-slate-900">
                {isFullyEligible
                  ? 'NOTICE OF GOOD FAITH ESTIMATE DISPUTE (45 CFR § 149.620)'
                  : 'REQUEST FOR ITEMIZED BILL AUDIT & SELF-PAY ADJUSTMENT'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Date: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                {assessment.serviceState ? ` · State of Service: ${assessment.serviceState}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-slate-500">FROM (PATIENT)</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {assessment.patientName || '[Patient Full Name]'}
                </p>
                <p>{assessment.patientAddress || '[Patient Address]'}</p>
                <p>
                  {assessment.patientPhone || '[Phone]'} · {assessment.patientEmail || '[Email]'}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-500">TO (BILLING DEPARTMENT)</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {assessment.providerName || '[Provider / Hospital Name]'}
                </p>
                <p>{assessment.providerAddress || '[Provider Billing Address]'}</p>
                <p>
                  {assessment.providerPhone || '[Provider Phone]'}
                  {assessment.providerEmail ? ` · ${assessment.providerEmail}` : ''}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div>Account (Last 4): {assessment.accountLast4 || '____'}</div>
              <div>Service Date: {assessment.dateOfService || 'Not set'}</div>
              <div>GFE Estimate: {fmtUsd(gfeAmountNum)}</div>
              <div>Final Billed: {fmtUsd(totalBilled)}</div>
            </div>

            <p>Dear Billing Department &amp; Patient Relations Team,</p>
            {isFullyEligible ? (
              <>
                <p>
                  I am writing as an uninsured / self-pay patient regarding the statement for medical services provided in{' '}
                  <strong>{assessment.serviceState || '[State]'}</strong> on{' '}
                  <strong>{assessment.dateOfService || '[Date of Service]'}</strong> (Account ending in{' '}
                  <strong>{assessment.accountLast4 || '____'}</strong>). Prior to care, I received a written Good Faith Estimate dated{' '}
                  <strong>{assessment.gfeDate || '[GFE Date]'}</strong> estimating total charges of{' '}
                  <strong>{fmtUsd(gfeAmountNum)}</strong>.
                </p>
                <p>
                  Your final bill totals <strong>{fmtUsd(totalBilled)}</strong>, which exceeds my Good Faith Estimate by{' '}
                  <strong>{fmtUsd(variance)}</strong>—exceeding the $400 threshold under the federal No Surprises Act (42 U.S.C. § 300gg-132; 45 CFR § 149.620).
                </p>
                <p>
                  Under CMS PPDR rules, unless unforeseen medical complications are documented, listed items are capped at the Good Faith Estimate ({fmtUsd(gfeAmountNum)}) and unlisted items are reduced to $0. Please adjust the balance or provide written clinical justification.
                </p>
              </>
            ) : (
              <p>
                I am writing as an uninsured / self-pay patient regarding the statement for services in{' '}
                <strong>{assessment.serviceState || '[State]'}</strong> on{' '}
                <strong>{assessment.dateOfService || '[Date of Service]'}</strong> totaling{' '}
                <strong>{fmtUsd(totalBilled)}</strong>. After reviewing the line items against public CMS price benchmarks, I am requesting a full itemized billing audit, removal of any duplicate or unbundled charges, and review for self-pay / financial assistance adjustments.
              </p>
            )}

            <p>
              Please place a hold on any collections activity, late fees, or credit reporting while this billing dispute is active.
            </p>

            {assessment.additionalContext.trim() && (
              <p className="italic text-slate-700">Note: {assessment.additionalContext.trim()}</p>
            )}

            <div className="pt-2">
              <p>Sincerely,</p>
              <p className="font-semibold text-slate-900 mt-2">
                {assessment.patientName || '[Patient Signature]'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">Your State&apos;s Applicable Rules &amp; Scope</p>
              <p>
                This dispute is filed under the federal No Surprises Act Patient-Provider Dispute Resolution (PPDR) process.
                {stateConfig && (
                  <>
                    {' '}
                    In <strong>{stateConfig.stateName} ({stateConfig.stateCode})</strong>: {stateConfig.stateSpecificNote}{' '}
                    ({stateConfig.stateInsuranceDeptName})
                  </>
                )}
              </p>
            </div>

            <p className="text-[11px] text-slate-500 border-t border-slate-200 pt-3">
              Remember to attach readable copies of both your itemized bill and your original Good Faith Estimate when submitting via cms.gov/nosurprises.
            </p>
          </div>
        </section>
      </div>

      {/* Official Federal Help Desk & Session Wipe */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
            <span>Official Federal Help Desk &amp; Session Wipe</span>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
            <li>
              • <strong>CMS No Surprises Help Desk:</strong> File GFE disputes or out-of-network balance-billing complaints at{' '}
              <strong>cms.gov/nosurprises</strong> or call <strong>1-800-985-3059</strong>.
            </li>
            <li>
              • <strong>Collections Protection:</strong> Request a written collections hold while any billing audit, insurer appeal, or PPDR dispute is open.
            </li>
            <li>
              • <strong>Zero-Trace Wipe:</strong> Clicking Wipe Session Memory clears all Path A &amp; Path B bills, EOBs, and personal fields from browser RAM.
            </li>
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href="https://www.cms.gov/nosurprises"
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
          >
            <span>Visit CMS No Surprises Site</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={onClearSession}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Wipe Session Memory</span>
          </button>
        </div>
      </section>
    </div>
  );
}
