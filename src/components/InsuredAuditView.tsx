import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { decodeLineItemLocally } from '../data/cptDictionary';
import type {
  DeductibleStatus,
  EobLineItem,
  ExtractionMethod,
  InsurancePlanDetails,
  InsurancePlanType,
  InsuredAuditSummary,
  InsuredFlagType,
  LineItem,
  NetworkStatus,
  WorkspaceStep,
} from '../types/bill';
import { TermTooltip } from './TermTooltip';

interface InsuredAuditViewProps {
  billItems: LineItem[];
  eobItems: EobLineItem[];
  planDetails: InsurancePlanDetails;
  auditSummary: InsuredAuditSummary;
  extractionMethod: ExtractionMethod | null;
  onUpdateBillItems: (next: LineItem[]) => void;
  onUpdateEobItems: (next: EobLineItem[]) => void;
  onChangePlanDetails: (next: InsurancePlanDetails) => void;
  onProceedToStep: (step: WorkspaceStep) => void;
}

type AuditFilter = 'all' | 'high' | 'oon' | 'denials';

const FLAG_CATEGORY_LABEL: Record<InsuredFlagType, string> = {
  bill_exceeds_eob: 'Bill > EOB Mismatch',
  oon_balance_billing: 'OON Balance Billing (NSA)',
  denied_claim: 'Denied / Partially Denied',
  upcoding_unbundling: 'Upcoding / Unbundling',
  preventive_as_diagnostic: 'Preventive Care ($0 ACA)',
  facility_fee: 'Outpatient Facility Fee',
  duplicate_charge: 'Duplicate Charge',
};

function fmtMoney(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function InsuredAuditView({
  billItems,
  eobItems,
  planDetails,
  auditSummary,
  extractionMethod,
  onUpdateBillItems,
  onUpdateEobItems,
  onChangePlanDetails,
  onProceedToStep,
}: InsuredAuditViewProps) {
  const [filter, setFilter] = useState<AuditFilter>('all');
  const [activeEditorTab, setActiveEditorTab] = useState<'bill' | 'eob'>('bill');

  // Inline quick-add forms
  const [showAddBill, setShowAddBill] = useState(false);
  const [newBillCpt, setNewBillCpt] = useState('');
  const [newBillDesc, setNewBillDesc] = useState('');
  const [newBillAmt, setNewBillAmt] = useState('');
  const [newBillNet, setNewBillNet] = useState<NetworkStatus>('in_network');

  const [showAddEob, setShowAddEob] = useState(false);
  const [newEobCpt, setNewEobCpt] = useState('');
  const [newEobDesc, setNewEobDesc] = useState('');
  const [newEobBilled, setNewEobBilled] = useState('');
  const [newEobAllowed, setNewEobAllowed] = useState('');
  const [newEobPaid, setNewEobPaid] = useState('');
  const [newEobOwes, setNewEobOwes] = useState('');
  const [newEobStatus, setNewEobStatus] = useState<EobLineItem['status']>('paid');
  const [newEobCarc, setNewEobCarc] = useState('');
  const [newEobNet, setNewEobNet] = useState<NetworkStatus>('in_network');

  const filteredFlags = useMemo(() => {
    return auditSummary.flags.filter((f) => {
      if (filter === 'high') return f.confidence === 'High';
      if (filter === 'oon') return f.flagType === 'oon_balance_billing' || f.flagType === 'bill_exceeds_eob';
      if (filter === 'denials') return f.flagType === 'denied_claim' || f.flagType === 'preventive_as_diagnostic';
      return true;
    });
  }, [auditSummary.flags, filter]);

  const lowConfidenceBillCount = billItems.filter(
    (i) => typeof i.ocrConfidence === 'number' && i.ocrConfidence < 75
  ).length;
  const lowConfidenceEobCount = eobItems.filter(
    (i) => typeof i.ocrConfidence === 'number' && i.ocrConfidence < 75
  ).length;

  const handleBillFieldChange = (id: string, patch: Partial<LineItem>) => {
    onUpdateBillItems(
      billItems.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...patch };
        if (patch.cptCode !== undefined || patch.rawDescription !== undefined) {
          const decoded = decodeLineItemLocally(merged.cptCode, merged.rawDescription);
          merged.plainEnglishTitle = decoded.plainEnglishTitle;
          merged.plainEnglishExplanation = decoded.plainEnglishExplanation;
          merged.category = decoded.category;
        }
        return merged;
      })
    );
  };

  const handleEobFieldChange = (id: string, patch: Partial<EobLineItem>) => {
    onUpdateEobItems(
      eobItems.map((row) => {
        if (row.id !== id) return row;
        const merged = { ...row, ...patch };
        if (patch.cptCode !== undefined || patch.rawDescription !== undefined) {
          const decoded = decodeLineItemLocally(merged.cptCode, merged.rawDescription);
          merged.plainEnglishTitle = decoded.plainEnglishTitle;
        }
        return merged;
      })
    );
  };

  const handleAddBillRow = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newBillAmt);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const cpt = newBillCpt.trim().toUpperCase();
    const desc = newBillDesc.trim() || (cpt ? `Procedure ${cpt}` : 'Medical service');
    const decoded = decodeLineItemLocally(cpt, desc);
    onUpdateBillItems([
      ...billItems,
      {
        id: `ins-bill-${Date.now()}`,
        cptCode: cpt,
        rawDescription: desc,
        plainEnglishTitle: decoded.plainEnglishTitle,
        plainEnglishExplanation: decoded.plainEnglishExplanation,
        category: decoded.category,
        quantity: 1,
        unitCharge: amt,
        totalCharge: amt,
        providerNetworkStatus: newBillNet,
      },
    ]);
    setNewBillCpt('');
    setNewBillDesc('');
    setNewBillAmt('');
    setShowAddBill(false);
  };

  const handleAddEobRow = (e: React.FormEvent) => {
    e.preventDefault();
    const owes = Number(newEobOwes);
    if (!Number.isFinite(owes) || owes < 0) return;
    const cpt = newEobCpt.trim().toUpperCase();
    const desc = newEobDesc.trim() || (cpt ? `EOB Service ${cpt}` : 'EOB line item');
    const decoded = decodeLineItemLocally(cpt, desc);
    const billed = Number(newEobBilled) || owes;
    const allowed = Number(newEobAllowed) || billed;
    const paid = Number(newEobPaid) || 0;

    onUpdateEobItems([
      ...eobItems,
      {
        id: `ins-eob-${Date.now()}`,
        cptCode: cpt,
        rawDescription: desc,
        plainEnglishTitle: decoded.plainEnglishTitle,
        billedAmount: billed,
        planAllowedAmount: allowed,
        planPaidAmount: paid,
        patientResponsibility: owes,
        status: newEobStatus,
        denialReasonCode: newEobCarc.trim().toUpperCase(),
        denialReasonText: newEobStatus === 'denied' ? 'Entered manually from EOB' : '',
        networkStatus: newEobNet,
      },
    ]);
    setNewEobCpt('');
    setNewEobDesc('');
    setNewEobBilled('');
    setNewEobAllowed('');
    setNewEobPaid('');
    setNewEobOwes('');
    setNewEobCarc('');
    setShowAddEob(false);
  };

  if (billItems.length === 0 && eobItems.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">No insured bill or EOB loaded yet</h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Upload your provider bill (and optional Explanation of Benefits) or try the sample insured Bill + EOB to cross-check for billing errors and illegal balance billing.
        </p>
        <button
          type="button"
          onClick={() => onProceedToStep('upload')}
          className="min-h-[44px] rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
        >
          Go to Step 1: Decode Bill &amp; EOB
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-teal-800">
            Step 2 · Insured Bill vs. <TermTooltip termKey="EOB" label="EOB" /> Audit · 100% Browser-Local
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Bill vs. EOB Cross-Check &amp; Error Findings
          </h1>
          <p className="text-sm text-slate-600">
            Source: {extractionMethod === 'sample' ? 'Seeded sample Bill + EOB' : extractionMethod === 'local-ocr' ? 'On-device OCR (Tesseract.js)' : extractionMethod === 'ephemeral-ai' ? 'Ephemeral Google Gemini Vision (purged)' : 'Manual entry'} · Zero EOB or insurance data left your browser.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onProceedToStep('dispute')}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Build Appeal / NSA Complaint</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Provider Bill Total</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {fmtMoney(auditSummary.totalProviderBilled)}
          </p>
          <p className="text-xs text-slate-500">{billItems.length} billed line items</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">EOB Patient Responsibility</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {eobItems.length > 0 ? fmtMoney(auditSummary.totalEobPatientResponsibility) : 'No EOB yet'}
          </p>
          <p className="text-xs text-slate-500">
            {eobItems.length > 0 ? `${eobItems.length} EOB lines compared` : 'Add EOB lines below for mismatch checks'}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-1">
          <p className="text-xs font-medium text-emerald-900">Disputable Overcharge / Discrepancy</p>
          <p className="font-mono text-2xl font-bold text-emerald-900 tabular-nums">
            {fmtMoney(auditSummary.totalPotentialDiscrepancy)}
          </p>
          <p className="text-xs text-emerald-800">Deduplicated across line items</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Errors &amp; Protections Flagged</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {auditSummary.flaggedCount}
          </p>
          <p className="text-xs text-slate-500">
            {auditSummary.highConfidenceCount} high-confidence findings
          </p>
        </div>
      </div>

      {/* Low-OCR Confidence Callout if any */}
      {(lowConfidenceBillCount > 0 || lowConfidenceEobCount > 0) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs sm:text-sm text-amber-950 space-y-1">
            <p className="font-semibold">
              Low-confidence OCR lines need your verification ({lowConfidenceBillCount} bill, {lowConfidenceEobCount} EOB)
            </p>
            <p>
              Bill Right never silently guesses unclear numbers. Review any highlighted rows in the editable Bill &amp; EOB tables below to confirm CPT codes and dollar amounts.
            </p>
          </div>
        </div>
      )}

      {/* Plan Context Inline Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Plan Context (Refines Balance-Billing &amp; Deductible Rules Locally)
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Stays strictly in browser RAM</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="audit-plan-type" className="block text-xs font-medium text-slate-600 mb-1">
              Plan Type
            </label>
            <select
              id="audit-plan-type"
              value={planDetails.planType}
              onChange={(e) =>
                onChangePlanDetails({ ...planDetails, planType: e.target.value as InsurancePlanType })
              }
              className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900"
            >
              <option value="PPO">PPO</option>
              <option value="HMO">HMO</option>
              <option value="HDHP">HDHP (High Deductible)</option>
              <option value="EPO">EPO</option>
              <option value="POS">POS</option>
              <option value="Other">Other / Unsure</option>
            </select>
          </div>

          <div>
            <label htmlFor="audit-deductible" className="block text-xs font-medium text-slate-600 mb-1">
              Annual Deductible Status
            </label>
            <select
              id="audit-deductible"
              value={planDetails.deductibleStatus}
              onChange={(e) =>
                onChangePlanDetails({
                  ...planDetails,
                  deductibleStatus: e.target.value as DeductibleStatus,
                })
              }
              className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900"
            >
              <option value="not_met">Not Met Yet</option>
              <option value="partially_met">Partially Met</option>
              <option value="met">Already Met</option>
              <option value="unsure">Not Sure</option>
            </select>
          </div>

          <div>
            <label htmlFor="audit-default-net" className="block text-xs font-medium text-slate-600 mb-1">
              Default Facility Network
            </label>
            <select
              id="audit-default-net"
              value={planDetails.defaultNetworkStatus}
              onChange={(e) =>
                onChangePlanDetails({
                  ...planDetails,
                  defaultNetworkStatus: e.target.value as NetworkStatus,
                })
              }
              className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900"
            >
              <option value="in_network">In-Network</option>
              <option value="out_of_network">Out-of-Network</option>
              <option value="unsure">Unsure</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex items-center gap-2.5 min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 cursor-pointer text-xs font-medium text-slate-800">
              <input
                type="checkbox"
                checked={planDetails.wasEmergencyOrInNetworkFacility}
                onChange={(e) =>
                  onChangePlanDetails({
                    ...planDetails,
                    wasEmergencyOrInNetworkFacility: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              <span>Emergency or in-network hospital</span>
            </label>
          </div>
        </div>
      </section>

      {/* Flagged Errors Feed */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Flagged Discrepancies &amp; Appeal Opportunities
          </h2>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {(
              [
                { id: 'all', label: `All (${auditSummary.flags.length})` },
                { id: 'high', label: `High Confidence (${auditSummary.highConfidenceCount})` },
                { id: 'oon', label: 'Balance Bill / Mismatch' },
                { id: 'denials', label: 'Denials & Preventive' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredFlags.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-6 flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-emerald-950 space-y-1">
              <p className="font-semibold">No issues matched this filter</p>
              <p className="text-xs sm:text-sm text-emerald-900">
                {eobItems.length === 0
                  ? 'Add your EOB line items below to check for Bill > EOB mismatches, denials, and balance billing.'
                  : 'Switch filter tabs or inspect individual lines below. You can still generate a general internal appeal letter in Step 3.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredFlags.map((flag) => {
              const isAlert = flag.severity === 'alert';
              return (
                <article
                  key={flag.id}
                  className={`rounded-xl border p-5 space-y-3 ${
                    isAlert
                      ? 'border-rose-200 bg-white'
                      : 'border-amber-200 bg-white'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {isAlert ? (
                        <AlertCircle className="h-5 w-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-700">
                            {FLAG_CATEGORY_LABEL[flag.flagType]}
                          </span>
                          <span className="text-slate-300">·</span>
                          {flag.cptCode && (
                            <>
                              <span className="font-mono font-semibold text-teal-800">
                                CPT {flag.cptCode}
                              </span>
                              <span className="text-slate-300">·</span>
                            </>
                          )}
                          <span
                            className={`font-semibold ${
                              flag.confidence === 'High' ? 'text-rose-800' : 'text-amber-800'
                            }`}
                          >
                            {flag.confidence} confidence
                          </span>
                          {flag.denialReasonCode && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="font-mono font-semibold text-slate-800">
                                Reason {flag.denialReasonCode}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          {flag.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-baseline sm:items-end gap-3 sm:gap-0.5 shrink-0">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        Billed {fmtMoney(flag.billedAmount)}
                      </span>
                      {flag.eobPatientOwes !== undefined && (
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          EOB owes {fmtMoney(flag.eobPatientOwes)}
                        </span>
                      )}
                      {flag.potentialSavings > 0 && (
                        <span className="font-mono text-xs font-semibold text-emerald-800 tabular-nums">
                          Disputable: {fmtMoney(flag.potentialSavings)}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">
                    {flag.explanationPlainEnglish}
                  </p>

                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700">
                    <strong className="font-semibold text-slate-900">Next step:</strong>{' '}
                    {flag.recommendedAction}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Editable Bill & EOB Tables */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveEditorTab('bill')}
              className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeEditorTab === 'bill'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Provider Bill Lines ({billItems.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveEditorTab('eob')}
              className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeEditorTab === 'eob'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EOB Lines ({eobItems.length})
            </button>
          </div>

          {activeEditorTab === 'bill' ? (
            <button
              type="button"
              onClick={() => setShowAddBill((v) => !v)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Bill Line</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddEob((v) => !v)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add EOB Line</span>
            </button>
          )}
        </div>

        {/* Add Bill Line Drawer */}
        {activeEditorTab === 'bill' && showAddBill && (
          <form onSubmit={handleAddBillRow} className="rounded-lg border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">CPT Code</label>
              <input
                type="text"
                value={newBillCpt}
                onChange={(e) => setNewBillCpt(e.target.value)}
                placeholder="99214"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                value={newBillDesc}
                onChange={(e) => setNewBillDesc(e.target.value)}
                placeholder="Office visit or lab test"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Network</label>
              <select
                value={newBillNet}
                onChange={(e) => setNewBillNet(e.target.value as NetworkStatus)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2 text-xs"
              >
                <option value="in_network">In-Network</option>
                <option value="out_of_network">Out-of-Network</option>
                <option value="unsure">Unsure</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Billed ($)</label>
              <input
                type="number"
                step="0.01"
                required
                value={newBillAmt}
                onChange={(e) => setNewBillAmt(e.target.value)}
                placeholder="245.00"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full min-h-[40px] rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Add
              </button>
            </div>
          </form>
        )}

        {/* Add EOB Line Drawer */}
        {activeEditorTab === 'eob' && showAddEob && (
          <form onSubmit={handleAddEobRow} className="rounded-lg border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">CPT Code</label>
              <input
                type="text"
                value={newEobCpt}
                onChange={(e) => setNewEobCpt(e.target.value)}
                placeholder="99214"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Service</label>
              <input
                type="text"
                value={newEobDesc}
                onChange={(e) => setNewEobDesc(e.target.value)}
                placeholder="Office visit"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Billed ($)</label>
              <input
                type="number"
                step="0.01"
                value={newEobBilled}
                onChange={(e) => setNewEobBilled(e.target.value)}
                placeholder="350"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Paid ($)</label>
              <input
                type="number"
                step="0.01"
                value={newEobPaid}
                onChange={(e) => setNewEobPaid(e.target.value)}
                placeholder="155"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">You Owe on EOB ($)*</label>
              <input
                type="number"
                step="0.01"
                required
                value={newEobOwes}
                onChange={(e) => setNewEobOwes(e.target.value)}
                placeholder="35.00"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Claim Status</label>
              <select
                value={newEobStatus}
                onChange={(e) => setNewEobStatus(e.target.value as EobLineItem['status'])}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2 text-xs"
              >
                <option value="paid">Paid</option>
                <option value="partially_denied">Partially Denied</option>
                <option value="denied">Denied</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Denial / Reason Code</label>
              <input
                type="text"
                value={newEobCarc}
                onChange={(e) => setNewEobCarc(e.target.value)}
                placeholder="e.g. CO-50, PR-204"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Network</label>
              <select
                value={newEobNet}
                onChange={(e) => setNewEobNet(e.target.value as NetworkStatus)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2 text-xs"
              >
                <option value="in_network">In-Network</option>
                <option value="out_of_network">Out-of-Network</option>
                <option value="unsure">Unsure</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full min-h-[40px] rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Add EOB Row
              </button>
            </div>
          </form>
        )}

        {/* Bill Table */}
        {activeEditorTab === 'bill' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">CPT</th>
                  <th className="py-2.5 pr-3 font-semibold">Plain-English Service</th>
                  <th className="py-2.5 pr-3 font-semibold">Network</th>
                  <th className="py-2.5 pr-3 font-semibold text-right">Billed ($)</th>
                  <th className="py-2.5 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {billItems.map((item) => {
                  const lowOcr = typeof item.ocrConfidence === 'number' && item.ocrConfidence < 75;
                  return (
                    <tr key={item.id} className={lowOcr ? 'bg-amber-50/70' : ''}>
                      <td className="py-3 pr-3 align-top">
                        <input
                          type="text"
                          value={item.cptCode}
                          onChange={(e) => handleBillFieldChange(item.id, { cptCode: e.target.value.toUpperCase() })}
                          aria-label={`CPT code for ${item.plainEnglishTitle}`}
                          className="w-20 min-h-[36px] rounded border border-slate-200 px-2 font-mono text-xs"
                        />
                        {lowOcr && (
                          <p className="mt-1 text-[11px] font-medium text-amber-900">
                            Verify OCR ({item.ocrConfidence}%)
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3 align-top space-y-1">
                        <p className="font-semibold text-slate-900">{item.plainEnglishTitle}</p>
                        <p className="text-xs text-slate-500">{item.plainEnglishExplanation}</p>
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <select
                          value={item.providerNetworkStatus || planDetails.defaultNetworkStatus}
                          onChange={(e) =>
                            handleBillFieldChange(item.id, {
                              providerNetworkStatus: e.target.value as NetworkStatus,
                            })
                          }
                          aria-label={`Network status for ${item.plainEnglishTitle}`}
                          className="min-h-[36px] rounded border border-slate-200 bg-white px-2 text-xs"
                        >
                          <option value="in_network">In-Network</option>
                          <option value="out_of_network">Out-of-Network</option>
                          <option value="unsure">Unsure</option>
                        </select>
                      </td>
                      <td className="py-3 pr-3 align-top text-right">
                        <input
                          type="number"
                          step="0.01"
                          value={item.totalCharge}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            if (Number.isFinite(next) && next >= 0) {
                              handleBillFieldChange(item.id, { totalCharge: next, unitCharge: next });
                            }
                          }}
                          aria-label={`Billed charge for ${item.plainEnglishTitle}`}
                          className="w-24 min-h-[36px] rounded border border-slate-200 px-2 text-right font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-3 align-top text-right">
                        <button
                          type="button"
                          onClick={() => onUpdateBillItems(billItems.filter((b) => b.id !== item.id))}
                          aria-label={`Remove ${item.plainEnglishTitle}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : eobItems.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">No EOB line items entered yet</p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              You can upload an EOB photo in Step 1 or click <strong>Add EOB Line</strong> above to compare what your insurer says you owe against the provider bill.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">CPT</th>
                  <th className="py-2.5 pr-3 font-semibold">Service &amp; Reason Code</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 pr-3 font-semibold">Network</th>
                  <th className="py-2.5 pr-3 font-semibold text-right">You Owe ($)</th>
                  <th className="py-2.5 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {eobItems.map((row) => {
                  const lowOcr = typeof row.ocrConfidence === 'number' && row.ocrConfidence < 75;
                  return (
                    <tr key={row.id} className={lowOcr ? 'bg-amber-50/70' : ''}>
                      <td className="py-3 pr-3 align-top">
                        <input
                          type="text"
                          value={row.cptCode}
                          onChange={(e) => handleEobFieldChange(row.id, { cptCode: e.target.value.toUpperCase() })}
                          aria-label={`EOB CPT code for ${row.plainEnglishTitle}`}
                          className="w-20 min-h-[36px] rounded border border-slate-200 px-2 font-mono text-xs"
                        />
                        {lowOcr && (
                          <p className="mt-1 text-[11px] font-medium text-amber-900">
                            Verify OCR ({row.ocrConfidence}%)
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3 align-top space-y-1">
                        <p className="font-semibold text-slate-900">{row.plainEnglishTitle}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={row.denialReasonCode}
                            onChange={(e) =>
                              handleEobFieldChange(row.id, {
                                denialReasonCode: e.target.value.toUpperCase(),
                              })
                            }
                            placeholder="CARC (e.g. CO-50)"
                            className="w-28 min-h-[30px] rounded border border-slate-200 px-2 font-mono text-[11px]"
                          />
                          {row.denialReasonText && (
                            <span className="text-xs text-slate-500">{row.denialReasonText}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <select
                          value={row.status}
                          onChange={(e) =>
                            handleEobFieldChange(row.id, {
                              status: e.target.value as EobLineItem['status'],
                            })
                          }
                          className="min-h-[36px] rounded border border-slate-200 bg-white px-2 text-xs"
                        >
                          <option value="paid">Paid</option>
                          <option value="partially_denied">Partially Denied</option>
                          <option value="denied">Denied</option>
                        </select>
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <select
                          value={row.networkStatus}
                          onChange={(e) =>
                            handleEobFieldChange(row.id, {
                              networkStatus: e.target.value as NetworkStatus,
                            })
                          }
                          className="min-h-[36px] rounded border border-slate-200 bg-white px-2 text-xs"
                        >
                          <option value="in_network">In-Network</option>
                          <option value="out_of_network">Out-of-Network</option>
                          <option value="unsure">Unsure</option>
                        </select>
                      </td>
                      <td className="py-3 pr-3 align-top text-right">
                        <input
                          type="number"
                          step="0.01"
                          value={row.patientResponsibility}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            if (Number.isFinite(next) && next >= 0) {
                              handleEobFieldChange(row.id, { patientResponsibility: next });
                            }
                          }}
                          className="w-24 min-h-[36px] rounded border border-slate-200 px-2 text-right font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-3 align-top text-right">
                        <button
                          type="button"
                          onClick={() => onUpdateEobItems(eobItems.filter((e) => e.id !== row.id))}
                          aria-label={`Remove EOB ${row.plainEnglishTitle}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Edit3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Editing any CPT code, network status, or dollar figure updates the audit findings immediately on your device.</span>
        </p>
      </section>
    </div>
  );
}
