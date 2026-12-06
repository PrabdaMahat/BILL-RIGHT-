import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  Download,
  FileText,
  Printer,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { useState } from 'react';
import { US_STATES } from '../data/cptDictionary';
import { getStateRuleConfig } from '../data/stateRules';
import type {
  InsurancePlanDetails,
  InsuredAppealAssessment,
  InsuredAuditSummary,
  InsuredLetterType,
  WorkspaceStep,
} from '../types/bill';
import { generateInsuredAppealPdf } from '../utils/pdfGenerator';

interface InsuredAppealViewProps {
  auditSummary: InsuredAuditSummary;
  planDetails: InsurancePlanDetails;
  appeal: InsuredAppealAssessment;
  onChangeAppeal: (next: InsuredAppealAssessment) => void;
  onProceedToStep: (step: WorkspaceStep) => void;
}

function fmtMoney(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function InsuredAppealView({
  auditSummary,
  planDetails,
  appeal,
  onChangeAppeal,
  onProceedToStep,
}: InsuredAppealViewProps) {
  const [letterType, setLetterType] = useState<InsuredLetterType>(
    auditSummary.hasOonBalanceBilling ? 'nsa_balance_billing' : 'internal_appeal'
  );

  const selectedIds =
    appeal.selectedFlagIds.length > 0
      ? appeal.selectedFlagIds
      : auditSummary.flags.map((f) => f.id);

  const selectedFlags = auditSummary.flags.filter((f) => selectedIds.includes(f.id));
  const stateConfig = getStateRuleConfig(appeal.serviceState);

  const toggleFlagSelection = (flagId: string) => {
    const current =
      appeal.selectedFlagIds.length > 0
        ? appeal.selectedFlagIds
        : auditSummary.flags.map((f) => f.id);
    const exists = current.includes(flagId);
    const next = exists ? current.filter((id) => id !== flagId) : [...current, flagId];
    onChangeAppeal({ ...appeal, selectedFlagIds: next });
  };

  const handleDownloadPdf = () => {
    generateInsuredAppealPdf({
      letterType,
      appeal: { ...appeal, selectedFlagIds: selectedIds },
      planDetails,
      flags: auditSummary.flags,
      totalBilled: auditSummary.totalProviderBilled,
      totalEobOwes: auditSummary.totalEobPatientResponsibility,
    });
  };

  const letterTitle =
    letterType === 'internal_appeal'
      ? 'Formal Internal Appeal of Claim Determination (ACA / ERISA)'
      : letterType === 'nsa_balance_billing'
      ? 'No Surprises Act Out-of-Network Balance-Billing Complaint'
      : 'Request for Independent External Review (45 CFR § 147.136)';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-teal-800">
            Step 3 · Client-Side Appeal &amp; Complaint Builder · Generated Locally in Browser
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Generate Your Insurance Appeal or Balance-Billing Complaint
          </h1>
          <p className="text-sm text-slate-600">
            All member IDs, claim numbers, and contact info stay in browser memory only. Blank fields render clear <span className="font-mono text-xs">[PLACEHOLDER]</span> markers so you can fill them in before mailing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onProceedToStep('rights')}
          className="no-print min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <span>View Appeal Deadlines</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Letter Template Tabs */}
      <div className="no-print grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setLetterType('internal_appeal')}
          className={`text-left rounded-xl border p-4 transition-colors space-y-1 ${
            letterType === 'internal_appeal'
              ? 'border-teal-700 bg-teal-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-semibold text-slate-900">
              1. Internal Appeal Letter
            </span>
            <span className="font-mono text-[11px] font-semibold text-teal-800">180 Days</span>
          </div>
          <p className="text-xs text-slate-600">
            Send to your insurer to overturn denied lines (e.g., CO-50), ACA preventive care errors, or bill-vs-EOB mismatches.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setLetterType('nsa_balance_billing')}
          className={`text-left rounded-xl border p-4 transition-colors space-y-1 ${
            letterType === 'nsa_balance_billing'
              ? 'border-teal-700 bg-teal-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-semibold text-slate-900">
              2. NSA Balance-Billing Complaint
            </span>
            <span className="font-mono text-[11px] font-semibold text-rose-700">
              {auditSummary.hasOonBalanceBilling ? 'Recommended' : '120 Days'}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Cite 42 U.S.C. &sect; 300gg-111 against prohibited out-of-network emergency or ancillary balance bills.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setLetterType('external_review')}
          className={`text-left rounded-xl border p-4 transition-colors space-y-1 ${
            letterType === 'external_review'
              ? 'border-teal-700 bg-teal-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-semibold text-slate-900">
              3. External Review Request
            </span>
            <span className="font-mono text-[11px] font-semibold text-slate-600">4 Months</span>
          </div>
          <p className="text-xs text-slate-600">
            Use if your insurer already upheld their denial after an internal appeal (binding Independent Review Organization).
          </p>
        </button>
      </div>

      {/* Main 2-Column Workspace: Form + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Local-Only Details Form + Flag Selection */}
        <div className="no-print lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Plan, Claim &amp; Contact Details (Local Only)
            </h2>
            <p className="text-xs text-slate-500">
              Leave any field blank to keep a clearly marked <span className="font-mono">[PLACEHOLDER]</span> in the PDF.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Health Insurance Plan Name
                </label>
                <input
                  type="text"
                  value={appeal.insurerName}
                  onChange={(e) => onChangeAppeal({ ...appeal, insurerName: e.target.value })}
                  placeholder="e.g. BlueCross PPO"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Insurer Appeals Address (check back of EOB)
                </label>
                <input
                  type="text"
                  value={appeal.insurerAppealsAddress}
                  onChange={(e) => onChangeAppeal({ ...appeal, insurerAppealsAddress: e.target.value })}
                  placeholder="PO Box ..., Appeals & Grievances"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Member ID</label>
                <input
                  type="text"
                  value={appeal.memberId}
                  onChange={(e) => onChangeAppeal({ ...appeal, memberId: e.target.value })}
                  placeholder="Optional"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Claim Number</label>
                <input
                  type="text"
                  value={appeal.claimNumber}
                  onChange={(e) => onChangeAppeal({ ...appeal, claimNumber: e.target.value })}
                  placeholder="From EOB"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Group Number</label>
                <input
                  type="text"
                  value={appeal.groupNumber}
                  onChange={(e) => onChangeAppeal({ ...appeal, groupNumber: e.target.value })}
                  placeholder="Optional"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State of Service</label>
                <select
                  value={appeal.serviceState}
                  onChange={(e) => onChangeAppeal({ ...appeal, serviceState: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Service</label>
                <input
                  type="date"
                  value={appeal.dateOfService}
                  onChange={(e) => onChangeAppeal({ ...appeal, dateOfService: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-2.5 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">EOB Date</label>
                <input
                  type="date"
                  value={appeal.eobDate}
                  onChange={(e) => onChangeAppeal({ ...appeal, eobDate: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-2.5 font-mono text-xs"
                />
              </div>

              {letterType === 'external_review' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Final Internal Denial Date (starts 4-month external review clock)
                  </label>
                  <input
                    type="date"
                    value={appeal.finalDenialDate}
                    onChange={(e) => onChangeAppeal({ ...appeal, finalDenialDate: e.target.value })}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-2.5 font-mono text-xs"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Provider / Hospital Name
                </label>
                <input
                  type="text"
                  value={appeal.providerName}
                  onChange={(e) => onChangeAppeal({ ...appeal, providerName: e.target.value })}
                  placeholder="Clinic or hospital name"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Full Name (for signature block)
                </label>
                <input
                  type="text"
                  value={appeal.patientName}
                  onChange={(e) => onChangeAppeal({ ...appeal, patientName: e.target.value })}
                  placeholder="Leave blank for [PATIENT FULL NAME]"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Phone</label>
                <input
                  type="tel"
                  value={appeal.patientPhone}
                  onChange={(e) => onChangeAppeal({ ...appeal, patientPhone: e.target.value })}
                  placeholder="Optional"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Email</label>
                <input
                  type="email"
                  value={appeal.patientEmail}
                  onChange={(e) => onChangeAppeal({ ...appeal, patientEmail: e.target.value })}
                  placeholder="Optional"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Additional Clinical or Visit Context (optional)
                </label>
                <textarea
                  rows={3}
                  value={appeal.additionalContext}
                  onChange={(e) => onChangeAppeal({ ...appeal, additionalContext: e.target.value })}
                  placeholder="e.g. I scheduled an annual wellness physical at an in-network clinic and did not sign an out-of-network waiver for anesthesia."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
          </section>

          {/* Selectable Discrepancies for Schedule A */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Discrepancies Included in Schedule A ({selectedFlags.length} of {auditSummary.flags.length})
            </h2>
            {auditSummary.flags.length === 0 ? (
              <p className="text-xs text-slate-500">
                No automated flags detected; the letter will still include your claim details and enclosures checklist.
              </p>
            ) : (
              <div className="space-y-2">
                {auditSummary.flags.map((flag) => {
                  const checked = selectedIds.includes(flag.id);
                  return (
                    <button
                      key={flag.id}
                      type="button"
                      onClick={() => toggleFlagSelection(flag.id)}
                      className="w-full text-left flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition-colors"
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div className="text-xs space-y-0.5 flex-1">
                        <p className="font-semibold text-slate-900">
                          {flag.cptCode ? `[CPT ${flag.cptCode}] ` : ''}
                          {flag.title}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600 tabular-nums">
                          Billed {fmtMoney(flag.billedAmount)}
                          {flag.eobPatientOwes !== undefined ? ` · EOB owes ${fmtMoney(flag.eobPatientOwes)}` : ''}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Live Printable Letter Preview & Download */}
        <div className="lg:col-span-7 space-y-4">
          {/* Action Bar */}
          <div className="no-print rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <FileText className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
              <span>Ready to export as PDF (includes Schedule A + Enclosures Checklist)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Download Appeal PDF</span>
              </button>
            </div>
          </div>

          {letterType === 'nsa_balance_billing' && !auditSummary.hasOonBalanceBilling && (
            <div className="no-print rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-2.5 text-xs text-amber-950">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                No out-of-network line items are currently flagged in Step 2. If you were balance-billed by an out-of-network doctor, mark that row as Out-of-Network in Step 2 or continue using this complaint template.
              </p>
            </div>
          )}

          {/* Printable Letter Preview */}
          <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5 text-sm text-slate-800 leading-relaxed">
            <div className="border-b border-slate-200 pb-4 space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-wide text-slate-500">
                Draft Document Preview · Not Legal Advice
              </p>
              <h2 className="font-display text-lg font-bold text-slate-900">{letterTitle}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 rounded-lg border border-slate-200 p-4">
              <div className="space-y-1">
                <p className="font-semibold text-slate-900">FROM (MEMBER):</p>
                <p>{appeal.patientName || '[PATIENT FULL NAME]'}</p>
                <p>{appeal.patientAddress || '[PATIENT ADDRESS]'}</p>
                <p>
                  {appeal.patientPhone || '[PHONE]'} · {appeal.patientEmail || '[EMAIL]'}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-900">
                  {letterType === 'nsa_balance_billing' ? 'TO (PROVIDER & CMS):' : 'TO (HEALTH PLAN APPEALS):'}
                </p>
                <p>
                  {letterType === 'nsa_balance_billing'
                    ? appeal.providerName || '[PROVIDER / FACILITY NAME]'
                    : appeal.insurerName || '[HEALTH INSURANCE PLAN NAME]'}
                </p>
                <p>
                  {letterType === 'nsa_balance_billing'
                    ? 'CC: CMS No Surprises Help Desk (cms.gov/nosurprises)'
                    : appeal.insurerAppealsAddress || '[INSURER APPEALS ADDRESS — CHECK BACK OF EOB]'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono bg-white border border-slate-200 rounded-lg p-3">
              <div>
                <span className="block text-[10px] text-slate-500">MEMBER ID</span>
                <span className="font-semibold text-slate-900">{appeal.memberId || '[MEMBER ID]'}</span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500">CLAIM #</span>
                <span className="font-semibold text-slate-900">{appeal.claimNumber || '[CLAIM #]'}</span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500">PLAN TYPE</span>
                <span className="font-semibold text-slate-900">{planDetails.planType}</span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500">EOB DATE</span>
                <span className="font-semibold text-slate-900">{appeal.eobDate || '[EOB DATE]'}</span>
              </div>
            </div>

            {letterType === 'internal_appeal' && (
              <div className="space-y-3 text-sm">
                <p>Dear Appeals &amp; Grievances Committee,</p>
                <p>
                  I am formally appealing the benefit determination and patient cost-sharing shown on my Explanation of Benefits (EOB) dated{' '}
                  <strong>{appeal.eobDate || '[EOB DATE]'}</strong> for Claim{' '}
                  <strong>#{appeal.claimNumber || '[CLAIM NUMBER]'}</strong> (Date of Service:{' '}
                  <strong>{appeal.dateOfService || '[DATE OF SERVICE]'}</strong>, Provider:{' '}
                  <strong>{appeal.providerName || '[PROVIDER NAME]'}</strong>).
                </p>
                <p>
                  Under the Affordable Care Act (45 CFR &sect; 147.136), ERISA (29 CFR &sect; 2560.503-1, where applicable), and the coverage terms of my{' '}
                  <strong>{planDetails.planType}</strong> plan ({appeal.planName || '[SUMMARY PLAN DESCRIPTION]'}), I request full reprocessing of the discrepancies detailed in Schedule A below and written copies of all plan provisions and clinical criteria relied upon.
                </p>
              </div>
            )}

            {letterType === 'nsa_balance_billing' && (
              <div className="space-y-3 text-sm">
                <p>Dear Billing Department &amp; CMS No Surprises Act Review Team,</p>
                <p>
                  I am submitting this formal complaint regarding prohibited out-of-network balance billing for care rendered on{' '}
                  <strong>{appeal.dateOfService || '[DATE OF SERVICE]'}</strong> in{' '}
                  <strong>{appeal.serviceState || '[STATE]'}</strong> (Claim{' '}
                  <strong>#{appeal.claimNumber || '[CLAIM NUMBER]'}</strong>).
                </p>
                <p>
                  Under the federal No Surprises Act (42 U.S.C. &sect; 300gg-111; 45 CFR Part 149), out-of-network providers cannot balance-bill patients above in-network cost-sharing for emergency care or ancillary services at an in-network facility without valid written notice and consent. My EOB shows{' '}
                  <strong className="font-mono">{fmtMoney(auditSummary.totalEobPatientResponsibility)}</strong> owed, yet the provider billed{' '}
                  <strong className="font-mono">{fmtMoney(auditSummary.totalProviderBilled)}</strong>. Please adjust my balance immediately and pause collections.
                </p>
              </div>
            )}

            {letterType === 'external_review' && (
              <div className="space-y-3 text-sm">
                <p>Dear Independent Review Organization (IRO) &amp; External Review Coordinator,</p>
                <p>
                  Having exhausted my health plan&apos;s internal appeal process (Final Internal Adverse Determination dated{' '}
                  <strong>{appeal.finalDenialDate || '[FINAL INTERNAL DENIAL DATE]'}</strong>), I request an Independent External Review under 45 CFR &sect; 147.136 within the 4-month statutory window for Claim{' '}
                  <strong>#{appeal.claimNumber || '[CLAIM NUMBER]'}</strong>.
                </p>
                <p>
                  Enclosed are my original EOB, itemized provider bill, internal appeal, final adverse determination letter, and clinical notes supporting reversal of the denial or improper cost-sharing listed in Schedule A.
                </p>
              </div>
            )}

            {appeal.additionalContext.trim() && (
              <p className="text-sm rounded-lg bg-slate-50 border border-slate-200 p-3">
                <strong>Member Context:</strong> {appeal.additionalContext.trim()}
              </p>
            )}

            {/* Schedule A Preview */}
            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <h3 className="font-display text-xs font-bold uppercase tracking-wide text-slate-700">
                Schedule A: Flagged Discrepancies ({selectedFlags.length})
              </h3>
              {selectedFlags.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Attach your itemized bill and EOB showing the disputed charges.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {selectedFlags.map((flag, i) => (
                    <li key={flag.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                      <p className="font-semibold text-slate-900">
                        {i + 1}. {flag.cptCode ? `[CPT ${flag.cptCode}] ` : ''}
                        {flag.title} — Billed {fmtMoney(flag.billedAmount)}
                        {flag.eobPatientOwes !== undefined ? ` | EOB Owes ${fmtMoney(flag.eobPatientOwes)}` : ''}
                      </p>
                      <p className="text-slate-600">{flag.explanationPlainEnglish}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {stateConfig && (
              <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 text-xs text-slate-700 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  <strong>{stateConfig.stateName} Resource included in PDF:</strong>{' '}
                  {stateConfig.stateInsuranceDeptName} — {stateConfig.stateSpecificNote}
                </p>
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
