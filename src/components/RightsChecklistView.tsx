import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Download,
  ExternalLink,
  Info,
  Lock,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { US_STATES } from '../data/cptDictionary';
import { getStateRuleConfig } from '../data/stateRules';
import type {
  EobLineItem,
  GfeAssessment,
  InsurancePlanDetails,
  InsuredAppealAssessment,
  LineItem,
  RightsChecklistState,
  UserPath,
} from '../types/bill';
import {
  decryptSessionWithPassword,
  encryptSessionWithPassword,
  type EncryptedSessionBundle,
  type PlainSessionPayload,
} from '../utils/sessionCrypto';
import { TermTooltip } from './TermTooltip';

interface RightsChecklistViewProps {
  userPath: UserPath;
  items: LineItem[];
  eobItems: EobLineItem[];
  planDetails: InsurancePlanDetails;
  assessment: GfeAssessment;
  insuredAppeal: InsuredAppealAssessment;
  checklistState: RightsChecklistState;
  hasGroundAmbulanceExclusion: boolean;
  hasOonBalanceBilling: boolean;
  onChangeServiceState: (stateCode: string) => void;
  onChangeChecklist: (next: RightsChecklistState) => void;
  onRestoreDecryptedSession: (payload: PlainSessionPayload) => void;
  onClearSession: () => void;
}

interface AdvocacyStep {
  id: string;
  title: string;
  plainDescription: string;
  docNeeded: string;
}

const PATH_A_STEPS: AdvocacyStep[] = [
  {
    id: 'step-itemized-bill',
    title: 'Request an itemized bill with 5-digit CPT codes',
    plainDescription:
      'Summary bills lump charges together as "Lab" or "ER Services." Ask the billing office for a full itemized statement showing every CPT/HCPCS code and date.',
    docNeeded: 'Itemized statement PDF or paper printout',
  },
  {
    id: 'step-locate-gfe',
    title: 'Gather your written Good Faith Estimate (GFE)',
    plainDescription:
      'Find the estimate the clinic, hospital, or doctor gave you before your appointment or procedure (in your patient portal, email, or paper folder).',
    docNeeded: 'Readable copy of original Good Faith Estimate',
  },
  {
    id: 'step-verify-400',
    title: 'Confirm the bill exceeds your GFE by $400 or more',
    plainDescription:
      'Compare the total billed by a single provider or facility against that provider’s estimate on your GFE. A $400+ gap qualifies for federal PPDR.',
    docNeeded: 'Bill Right audit summary & variance calculation',
  },
  {
    id: 'step-send-letter',
    title: 'Send your written dispute notice & ask for a collections hold',
    plainDescription:
      'Send the dispute packet from Step 3 to the provider’s billing office (keep certified mail or portal confirmation) and ask them to pause collections.',
    docNeeded: 'Signed PDF Dispute Packet & delivery confirmation',
  },
  {
    id: 'step-hhs-portal',
    title: 'Submit to the federal HHS PPDR portal within 120 days',
    plainDescription:
      'If the provider does not adjust the bill, file online at cms.gov/nosurprises within 120 calendar days of the initial bill ($25 fee, refunded if you win).',
    docNeeded: 'GFE + Itemized Bill + Self-pay confirmation + $25 fee',
  },
];

const PATH_B_STEPS: AdvocacyStep[] = [
  {
    id: 'ins-step-eob-bill',
    title: 'Compare your EOB line-by-line against the itemized provider bill',
    plainDescription:
      'Wait for your Explanation of Benefits (EOB) before paying a provider bill. In-network providers must honor the EOB "Patient Responsibility" amount.',
    docNeeded: 'Insurer EOB + Itemized provider statement with CPT codes',
  },
  {
    id: 'ins-step-doctor-notes',
    title: 'Request clinical notes or a coding review for denied / preventive lines',
    plainDescription:
      'For CO-50 ("not medically necessary") denials or preventive visits billed with a copay, ask your doctor’s office for visit notes and check Modifier 33 / diagnosis coding.',
    docNeeded: 'Visit summary, diagnosis code review, or letter of medical necessity',
  },
  {
    id: 'ins-step-internal-appeal',
    title: 'Submit your written Internal Appeal within 180 days of the EOB',
    plainDescription:
      'Mail or upload the Internal Appeal Letter from Step 3 to the appeals address on the back of your EOB. Keep proof of delivery and your claim reference number.',
    docNeeded: 'Internal Appeal PDF + EOB + Itemized Bill + Doctor Notes',
  },
  {
    id: 'ins-step-nsa-complaint',
    title: 'File a No Surprises Act complaint if balance-billed out-of-network',
    plainDescription:
      'If an out-of-network ER provider or anesthesiologist/radiologist at an in-network hospital balance-billed you, submit a complaint at cms.gov/nosurprises or 1-800-985-3059 within 120 days.',
    docNeeded: 'NSA Balance-Billing Complaint PDF + EOB + Provider Bill',
  },
  {
    id: 'ins-step-external-review',
    title: 'Request an Independent External Review within 4 months of a final denial',
    plainDescription:
      'If your insurer denies your internal appeal, federal and state law let you escalate to an Independent Review Organization (IRO) whose decision is legally binding on your insurer.',
    docNeeded: 'External Review Request PDF + Final Internal Adverse Determination letter',
  },
];

function computeDeadline(startIso: string, addDays: number): {
  formattedDeadline: string;
  daysRemaining: number;
} | null {
  if (!startIso) return null;
  const start = new Date(`${startIso}T00:00:00`);
  if (Number.isNaN(start.getTime())) return null;
  const deadline = new Date(start.getTime() + addDays * 24 * 60 * 60 * 1000);
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysRemaining = Math.ceil((deadline.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));

  return {
    formattedDeadline: deadline.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    daysRemaining,
  };
}

export function RightsChecklistView({
  userPath,
  items,
  eobItems,
  planDetails,
  assessment,
  insuredAppeal,
  checklistState,
  hasGroundAmbulanceExclusion,
  hasOonBalanceBilling,
  onChangeServiceState,
  onChangeChecklist,
  onRestoreDecryptedSession,
  onClearSession,
}: RightsChecklistViewProps) {
  const activeStateCode = userPath === 'insured' ? insuredAppeal.serviceState : assessment.serviceState;
  const stateConfig = useMemo(() => getStateRuleConfig(activeStateCode), [activeStateCode]);

  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [backupPassword, setBackupPassword] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const pathADeadline = useMemo(
    () => computeDeadline(checklistState.billReceivedDate, 120),
    [checklistState.billReceivedDate]
  );

  const pathBInternalDeadline = useMemo(
    () => computeDeadline(checklistState.eobReceivedDate, 180),
    [checklistState.eobReceivedDate]
  );

  const pathBExternalDeadline = useMemo(
    () => computeDeadline(checklistState.finalDenialDate, 120),
    [checklistState.finalDenialDate]
  );

  const pathBNsaDeadline = useMemo(
    () => computeDeadline(checklistState.billReceivedDate || checklistState.eobReceivedDate, 120),
    [checklistState.billReceivedDate, checklistState.eobReceivedDate]
  );

  const activeSteps = userPath === 'insured' ? PATH_B_STEPS : PATH_A_STEPS;

  const toggleStep = (stepId: string) => {
    const exists = checklistState.completedStepIds.includes(stepId);
    const nextIds = exists
      ? checklistState.completedStepIds.filter((id) => id !== stepId)
      : [...checklistState.completedStepIds, stepId];
    onChangeChecklist({ ...checklistState, completedStepIds: nextIds });
  };

  const handleExportEncrypted = async () => {
    setBackupError(null);
    setBackupStatus(null);
    try {
      const bundle = await encryptSessionWithPassword(
        {
          userPath,
          items,
          eobItems,
          planDetails,
          assessment,
          insuredAppeal,
          checklistState,
        },
        backupPassword
      );
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bill-right-backup-${new Date().toISOString().slice(0, 10)}.billright.enc.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupStatus('Encrypted AES-GCM backup saved to your device.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Could not encrypt backup.');
    }
  };

  const handleImportEncrypted = async (file: File) => {
    setBackupError(null);
    setBackupStatus(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EncryptedSessionBundle;
      const decrypted = await decryptSessionWithPassword(parsed, backupPassword);
      onRestoreDecryptedSession(decrypted);
      setBackupStatus('Encrypted session restored locally.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Could not decrypt backup file.');
    }
  };

  const completedCount = activeSteps.filter((s) => checklistState.completedStepIds.includes(s.id)).length;

  const renderDeadlineTone = (days: number) =>
    days < 0
      ? 'border-rose-200 bg-rose-50/70 text-rose-950'
      : days <= 21
      ? 'border-amber-200 bg-amber-50/70 text-amber-950'
      : 'border-emerald-200 bg-emerald-50/70 text-emerald-950';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-1">
        <p className="text-xs font-medium text-teal-800">
          {userPath === 'insured'
            ? 'Step 4 · Path B (Insured) · 180-Day Appeal, 4-Month External Review & 120-Day NSA Clocks'
            : 'Step 4 · Path A (Uninsured / Self-Pay) · 120-Calendar-Day Federal PPDR Window'}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
          {userPath === 'insured'
            ? 'Your Insurance Appeal Deadlines & Action Checklist'
            : 'Your Patient Rights, Scope Limits & 120-Day Checklist'}
        </h1>
      </div>

      {/* Deadline Calculator Section */}
      {userPath === 'uninsured' ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 space-y-2">
              <label htmlFor="bill-received-date" className="block text-sm font-semibold text-slate-900">
                When did you receive your initial bill?
              </label>
              <p className="text-xs text-slate-600">
                Your 120-calendar-day federal No Surprises Act PPDR clock starts on the date you received the initial bill.
              </p>
              <input
                id="bill-received-date"
                type="date"
                value={checklistState.billReceivedDate}
                onChange={(e) =>
                  onChangeChecklist({ ...checklistState, billReceivedDate: e.target.value })
                }
                className="w-full min-h-[48px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            <div className="md:col-span-7">
              {pathADeadline ? (
                <div className={`rounded-xl border p-5 space-y-2 ${renderDeadlineTone(pathADeadline.daysRemaining)}`}>
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    {pathADeadline.daysRemaining < 0 ? (
                      <AlertTriangle className="h-5 w-5 text-rose-700 shrink-0" aria-hidden="true" />
                    ) : pathADeadline.daysRemaining <= 21 ? (
                      <CalendarClock className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {pathADeadline.daysRemaining < 0
                        ? '120-day federal window has passed'
                        : pathADeadline.daysRemaining === 0
                        ? 'Today is your 120-day federal filing deadline'
                        : `${pathADeadline.daysRemaining} calendar days left to file`}
                    </span>
                  </div>
                  <p className="text-sm">
                    Federal PPDR Cutoff:{' '}
                    <strong className="font-mono font-bold">{pathADeadline.formattedDeadline}</strong>
                  </p>
                  <p className="text-xs leading-relaxed">
                    {pathADeadline.daysRemaining < 0
                      ? 'Even after 120 days, you can still dispute billing errors directly with the hospital and request charity care / financial assistance.'
                      : 'While an official PPDR dispute is open, providers cannot send the disputed bill to collections or charge late fees.'}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                  Select your bill received date to calculate your exact 120-day federal PPDR cutoff date.
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        /* Path B Multi-Deadline Tracker */
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Insured Multi-Deadline Tracker
            </h2>
            <p className="text-xs text-slate-600">
              Enter the dates from your EOB, provider bill, and (if applicable) final internal denial letter to compute exact statutory filing windows.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label htmlFor="eob-received-date" className="block text-xs font-semibold text-slate-800">
                1. EOB Date (Internal Appeal — 180 Days)
              </label>
              <input
                id="eob-received-date"
                type="date"
                value={checklistState.eobReceivedDate}
                onChange={(e) =>
                  onChangeChecklist({ ...checklistState, eobReceivedDate: e.target.value })
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-xs"
              />
              {pathBInternalDeadline ? (
                <div className={`rounded-lg border p-3.5 space-y-1 ${renderDeadlineTone(pathBInternalDeadline.daysRemaining)}`}>
                  <p className="text-xs font-bold">
                    {pathBInternalDeadline.daysRemaining < 0
                      ? '180-day window passed'
                      : `${pathBInternalDeadline.daysRemaining} days left`}
                  </p>
                  <p className="font-mono text-xs font-semibold">
                    Due: {pathBInternalDeadline.formattedDeadline}
                  </p>
                  <p className="text-[11px]">ACA / ERISA internal appeal deadline</p>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-500">
                  Enter EOB date to track 180-day internal appeal cutoff.
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="final-denial-date" className="block text-xs font-semibold text-slate-800">
                2. Final Internal Denial (External Review — 4 Mo.)
              </label>
              <input
                id="final-denial-date"
                type="date"
                value={checklistState.finalDenialDate}
                onChange={(e) =>
                  onChangeChecklist({ ...checklistState, finalDenialDate: e.target.value })
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-xs"
              />
              {pathBExternalDeadline ? (
                <div className={`rounded-lg border p-3.5 space-y-1 ${renderDeadlineTone(pathBExternalDeadline.daysRemaining)}`}>
                  <p className="text-xs font-bold">
                    {pathBExternalDeadline.daysRemaining < 0
                      ? '4-month window passed'
                      : `${pathBExternalDeadline.daysRemaining} days left`}
                  </p>
                  <p className="font-mono text-xs font-semibold">
                    Due: {pathBExternalDeadline.formattedDeadline}
                  </p>
                  <p className="text-[11px]">45 CFR &sect; 147.136 Independent Review (~120 days)</p>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-500">
                  Only needed if your insurer denies your internal appeal.
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="ins-bill-date" className="block text-xs font-semibold text-slate-800">
                3. Provider Bill Date (NSA Balance Bill — 120 Days)
              </label>
              <input
                id="ins-bill-date"
                type="date"
                value={checklistState.billReceivedDate}
                onChange={(e) =>
                  onChangeChecklist({ ...checklistState, billReceivedDate: e.target.value })
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-xs"
              />
              {pathBNsaDeadline ? (
                <div className={`rounded-lg border p-3.5 space-y-1 ${renderDeadlineTone(pathBNsaDeadline.daysRemaining)}`}>
                  <p className="text-xs font-bold">
                    {pathBNsaDeadline.daysRemaining < 0
                      ? '120-day window passed'
                      : `${pathBNsaDeadline.daysRemaining} days left`}
                  </p>
                  <p className="font-mono text-xs font-semibold">
                    Due: {pathBNsaDeadline.formattedDeadline}
                  </p>
                  <p className="text-[11px]">
                    {hasOonBalanceBilling
                      ? 'OON balance bill detected — file promptly'
                      : 'CMS No Surprises Help Desk complaint clock'}
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-500">
                  Enter bill date to track 120-day NSA complaint window.
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Scope, Coverage Boundaries & State Law Reminder */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-base font-display font-semibold text-slate-900">
            <Info className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
            <span>Scope, Protections &amp; State Insurance Resources</span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="rights-state-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Your State:
            </label>
            <select
              id="rights-state-select"
              value={activeStateCode}
              onChange={(e) => onChangeServiceState(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900"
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

        <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
          {userPath === 'uninsured' ? (
            <>
              <p>
                <strong>Uninsured &amp; Self-Pay Scope:</strong> Federal Patient-Provider Dispute Resolution (<TermTooltip termKey="PPDR" label="PPDR" />) covers uninsured or self-pay patients when a bill is $400+ above a Good Faith Estimate.
              </p>
              <div
                className={`rounded-lg border p-4 text-xs sm:text-sm space-y-1 ${
                  hasGroundAmbulanceExclusion && stateConfig?.hasGroundAmbulanceProtection
                    ? 'border-amber-300 bg-amber-50 text-amber-950'
                    : hasGroundAmbulanceExclusion
                    ? 'border-slate-300 bg-slate-100 text-slate-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <p className="font-semibold">
                  {hasGroundAmbulanceExclusion && stateConfig?.hasGroundAmbulanceProtection
                    ? `Ground ambulance detected — ${stateConfig.stateName} has state-level protections`
                    : hasGroundAmbulanceExclusion
                    ? 'Ground ambulance detected — outside federal No Surprises Act'
                    : 'Ground Ambulance Exclusion'}
                </p>
                <p>
                  {hasGroundAmbulanceExclusion && stateConfig && !stateConfig.hasGroundAmbulanceProtection
                    ? `Federal law currently excludes ground ambulance bills, and ${stateConfig.stateName} is not listed as having state ground ambulance protection. Contact the ambulance provider to negotiate a reduced bill.`
                    : 'Ground ambulance codes (A0425–A0434) are generally excluded from the federal No Surprises Act, though ~24 states have enacted state-level ground ambulance rules. Air ambulance bills are covered federally.'}
                </p>
              </div>
            </>
          ) : (
            <p>
              <strong>Insured Plan Protections (ACA, ERISA &amp; No Surprises Act):</strong> Most commercial plans must give you at least <strong>180 days</strong> for an internal appeal, <strong>4 months</strong> for independent external review, $0 cost-sharing on ACA in-network preventive services, and full protection against out-of-network balance billing for emergency care or ancillary specialists at in-network hospitals. Check your Summary Plan Description (SPD) for plan-specific details.
            </p>
          )}

          {stateConfig ? (
            <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-4 text-xs sm:text-sm space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">
                  {stateConfig.stateName} ({stateConfig.stateCode}) — State Insurance Resource
                </p>
                <span className="text-xs font-medium text-teal-900">
                  {stateConfig.hasGroundAmbulanceProtection
                    ? 'Ground ambulance protection noted'
                    : 'Federal baseline applies'}
                </span>
              </div>
              <p className="text-slate-700">{stateConfig.stateSpecificNote}</p>
              <a
                href={stateConfig.stateInsuranceDeptUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 underline underline-offset-4 hover:text-teal-900"
              >
                <span>Contact {stateConfig.stateInsuranceDeptName}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm space-y-2">
              <p className="font-semibold text-slate-900">State Insurance Department Directory</p>
              <p className="text-slate-700">
                Select your state above to view your state consumer insurance department contact link, or browse all states via the NAIC directory.
              </p>
              <a
                href="https://content.naic.org/state-insurance-departments"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 underline underline-offset-4 hover:text-teal-900"
              >
                <span>Open NAIC State Insurance Department Directory</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-4 text-xs text-slate-700 leading-relaxed">
            <strong className="font-semibold text-slate-900">What Bill Right does not do:</strong> Bill Right does not determine legal jurisdiction, does not guarantee dispute outcomes, and does not replace a patient advocate or attorney. Expected Outcome Preview figures are estimates derived from the statutory baseline, not predictions.
          </div>
        </div>
      </section>

      {/* Interactive 5-Step Checklist */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Action Checklist ({completedCount} of {activeSteps.length} done)
          </h2>
          <span className="text-xs text-slate-500">Saved in session memory only</span>
        </div>

        <div className="divide-y divide-slate-100">
          {activeSteps.map((step) => {
            const done = checklistState.completedStepIds.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => toggleStep(step.id)}
                className="w-full text-left py-4 flex items-start gap-3.5 hover:bg-slate-50/80 rounded-lg px-2 transition-colors min-h-[56px]"
              >
                {done ? (
                  <CheckSquare className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Square className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="space-y-1 flex-1">
                  <p className={`text-sm font-semibold ${done ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                    {step.title}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {step.plainDescription}
                  </p>
                  <p className="text-xs font-medium text-teal-800">
                    Document needed: {step.docNeeded}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Encrypted Session Backup + Federal Portals */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Lock className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <span>Encrypted Local Session Backup (AES-GCM)</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Want to pause and resume later without leaving plaintext health data on disk? Set a password (min 6 characters) to export or restore an encrypted{' '}
            <span className="font-mono">.billright.enc.json</span> file locally using Web Crypto.
          </p>
          <input
            type="password"
            value={backupPassword}
            onChange={(e) => setBackupPassword(e.target.value)}
            placeholder="Encryption password (min 6 chars)"
            aria-label="Encryption password for session backup"
            className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
          />
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,.enc.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportEncrypted(f);
              e.target.value = '';
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportEncrypted}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export Encrypted Backup</span>
            </button>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Restore Encrypted Backup</span>
            </button>
          </div>
          {backupStatus && <p className="text-xs font-medium text-emerald-700">{backupStatus}</p>}
          {backupError && <p className="text-xs font-medium text-rose-700">{backupError}</p>}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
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
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="https://www.cms.gov/nosurprises"
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span>Visit CMS No Surprises Site</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClearSession}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Wipe Session Memory</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
