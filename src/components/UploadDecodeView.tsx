import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileText,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { decodeLineItemLocally } from '../data/cptDictionary';
import type {
  DeductibleStatus,
  EobLineItem,
  ExtractionMethod,
  InsurancePlanDetails,
  InsurancePlanType,
  LineItem,
  NetworkStatus,
  UserPath,
  WorkspaceStep,
} from '../types/bill';
import { runOnDeviceEobOcr, runOnDeviceImageOcr } from '../utils/localOcr';
import {
  decryptSessionWithPassword,
  type EncryptedSessionBundle,
  type PlainSessionPayload,
} from '../utils/sessionCrypto';
import { TermTooltip } from './TermTooltip';

interface UploadDecodeViewProps {
  userPath: UserPath;
  onChangeUserPath: (path: UserPath) => void;
  billItemsCount: number;
  eobItemsCount: number;
  planDetails: InsurancePlanDetails;
  onChangePlanDetails: (next: InsurancePlanDetails) => void;
  allowVisionFallback: boolean;
  onToggleVisionFallback: (next: boolean) => void;
  onBillExtracted: (payload: {
    items: LineItem[];
    method: ExtractionMethod;
    billDate?: string;
    statedTotal?: number;
    navigateImmediately?: boolean;
  }) => void;
  onEobExtracted: (payload: {
    eobItems: EobLineItem[];
    method: ExtractionMethod;
    eobDate?: string;
  }) => void;
  onRestoreDecryptedSession: (payload: PlainSessionPayload) => void;
  onLoadSampleUninsured: () => void;
  onLoadSampleInsured: () => void;
  onProceedToStep: (step: WorkspaceStep) => void;
  onOpenPrivacyModal: () => void;
  isBenchmarking: boolean;
}

export function UploadDecodeView({
  userPath,
  onChangeUserPath,
  billItemsCount,
  eobItemsCount,
  planDetails,
  onChangePlanDetails,
  allowVisionFallback,
  onToggleVisionFallback,
  onBillExtracted,
  onEobExtracted,
  onRestoreDecryptedSession,
  onLoadSampleUninsured,
  onLoadSampleInsured,
  onProceedToStep,
  onOpenPrivacyModal,
  isBenchmarking,
}: UploadDecodeViewProps) {
  const billFileInputRef = useRef<HTMLInputElement>(null);
  const billCameraInputRef = useRef<HTMLInputElement>(null);
  const eobFileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [ocrStatus, setOcrStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Ephemeral Google Gemini Vision fallback consent state
  const [pendingFallback, setPendingFallback] = useState<{
    file: File;
    docType: 'bill' | 'eob';
  } | null>(null);
  const [lastLocalRawText, setLastLocalRawText] = useState<string | null>(null);
  const [lastFailedLocalFile, setLastFailedLocalFile] = useState<{
    file: File;
    docType: 'bill' | 'eob';
  } | null>(null);
  const [isCloudExtracting, setIsCloudExtracting] = useState(false);

  // Encrypted backup restore modal
  const [pendingEncryptedBundle, setPendingEncryptedBundle] = useState<EncryptedSessionBundle | null>(null);
  const [restorePassword, setRestorePassword] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);

  // Manual entry drawer (supports both Bill and EOB lines)
  const [manualMode, setManualMode] = useState<'none' | 'bill' | 'eob'>('none');
  const [manualCpt, setManualCpt] = useState('');
  const [manualDesc, setManualDesc] = useState('');
  const [manualQty, setManualQty] = useState('1');
  const [manualAmount, setManualAmount] = useState('');
  const [manualEobOwes, setManualEobOwes] = useState('');
  const [manualEobCarc, setManualEobCarc] = useState('');
  const [manualEobStatus, setManualEobStatus] = useState<EobLineItem['status']>('paid');
  const [manualNetwork, setManualNetwork] = useState<NetworkStatus>('in_network');

  const handleFileSelected = async (file: File, docType: 'bill' | 'eob') => {
    setErrorMsg(null);
    setLastLocalRawText(null);
    setLastFailedLocalFile(null);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/');

    if (!isPdf && !isImage) {
      setErrorMsg('Please upload a JPG, PNG, WebP photo or a PDF statement.');
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg('File is larger than 12 MB. Please take a closer photo or upload a smaller file.');
      return;
    }

    if (isPdf) {
      if (!allowVisionFallback) {
        setLastFailedLocalFile({ file, docType });
        setErrorMsg(
          'Browser-side OCR reads photos (JPG/PNG). Multi-column PDFs require either manual entry (100% on-device) or turning on the optional Google Gemini Vision fallback toggle below.'
        );
        return;
      }
      setPendingFallback({ file, docType });
      return;
    }

    try {
      setOcrProgress(5);
      setOcrStatus(
        docType === 'eob'
          ? 'Starting on-device EOB scanner...'
          : 'Starting on-device medical bill scanner...'
      );

      if (docType === 'eob') {
        const { rawText, items } = await runOnDeviceEobOcr(file, (pct, msg) => {
          setOcrProgress(pct);
          setOcrStatus(msg);
        });
        setOcrProgress(null);
        setOcrStatus('');

        if (items.length === 0) {
          setLastLocalRawText(rawText);
          setLastFailedLocalFile({ file, docType: 'eob' });
          setErrorMsg(
            'Local scanner read the EOB image, but could not cleanly separate columns. You can add EOB rows manually or enable the optional Google Gemini Vision fallback.'
          );
          return;
        }

        onEobExtracted({ eobItems: items, method: 'local-ocr' });
      } else {
        const { rawText, items } = await runOnDeviceImageOcr(file, (pct, msg) => {
          setOcrProgress(pct);
          setOcrStatus(msg);
        });
        setOcrProgress(null);
        setOcrStatus('');

        if (items.length === 0) {
          setLastLocalRawText(rawText);
          setLastFailedLocalFile({ file, docType: 'bill' });
          setErrorMsg(
            'Local scanner read the bill photo, but could not clearly separate line items and dollar amounts. Add items manually or enable the optional Google Gemini Vision fallback.'
          );
          return;
        }

        onBillExtracted({
          items,
          method: 'local-ocr',
          navigateImmediately: userPath === 'uninsured',
        });
      }
    } catch {
      setOcrProgress(null);
      setOcrStatus('');
      setLastFailedLocalFile({ file, docType });
      setErrorMsg(
        'Local scanning ran into trouble with this image. Try a brighter photo, add items manually, or enable the optional Google Gemini Vision fallback.'
      );
    }
  };

  const handleEphemeralCloudExtract = async () => {
    if (!pendingFallback) return;
    const { file, docType } = pendingFallback;
    setIsCloudExtracting(true);
    setErrorMsg(null);

    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const response = await fetch('/api/extract-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: file.type || 'application/pdf',
          base64Data,
          docType,
          consentConfirmed: true,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Ephemeral extraction failed.');
      }

      if (docType === 'eob') {
        const rawEob = Array.isArray(data.eobItems) ? data.eobItems : [];
        if (rawEob.length === 0) {
          setPendingFallback(null);
          setErrorMsg('No EOB line items were detected in that document. Try entering EOB rows manually.');
          return;
        }
        const formattedEob: EobLineItem[] = rawEob.map(
          (
            row: {
              cptCode?: string;
              description?: string;
              billedAmount?: number;
              planAllowedAmount?: number;
              planPaidAmount?: number;
              patientResponsibility?: number;
              status?: 'paid' | 'partially_denied' | 'denied';
              denialReasonCode?: string;
              denialReasonText?: string;
              networkStatus?: NetworkStatus;
            },
            idx: number
          ) => {
            const cpt = (row.cptCode || '').trim().toUpperCase();
            const desc = (row.description || 'EOB service').trim();
            const decoded = decodeLineItemLocally(cpt, desc);
            return {
              id: `ai-eob-${Date.now()}-${idx}`,
              cptCode: cpt,
              rawDescription: desc,
              plainEnglishTitle: decoded.plainEnglishTitle,
              billedAmount: Number(row.billedAmount) || 0,
              planAllowedAmount: Number(row.planAllowedAmount) || 0,
              planPaidAmount: Number(row.planPaidAmount) || 0,
              patientResponsibility: Number(row.patientResponsibility) || 0,
              status: row.status || 'paid',
              denialReasonCode: (row.denialReasonCode || '').trim().toUpperCase(),
              denialReasonText: (row.denialReasonText || '').trim(),
              networkStatus: row.networkStatus || 'in_network',
            };
          }
        );

        setPendingFallback(null);
        onEobExtracted({
          eobItems: formattedEob,
          method: 'ephemeral-ai',
          eobDate: data.eobDate || undefined,
        });
      } else {
        const rawItems = Array.isArray(data.items) ? data.items : [];
        if (rawItems.length === 0) {
          setPendingFallback(null);
          setErrorMsg('No billing line items were found on that document. Try adding items manually.');
          return;
        }

        const formatted: LineItem[] = rawItems.map(
          (
            row: {
              cptCode?: string;
              description?: string;
              quantity?: number;
              unitCharge?: number;
              totalCharge?: number;
            },
            idx: number
          ) => {
            const cpt = (row.cptCode || '').trim().toUpperCase();
            const desc = (row.description || 'Medical service').trim();
            const qty = Number(row.quantity) > 0 ? Number(row.quantity) : 1;
            const total = Number(row.totalCharge) >= 0 ? Number(row.totalCharge) : 0;
            const unit =
              Number(row.unitCharge) > 0
                ? Number(row.unitCharge)
                : Math.round((total / qty) * 100) / 100;
            const decoded = decodeLineItemLocally(cpt, desc);

            return {
              id: `ai-${Date.now()}-${idx}`,
              cptCode: cpt,
              rawDescription: desc,
              plainEnglishTitle: decoded.plainEnglishTitle,
              plainEnglishExplanation: decoded.plainEnglishExplanation,
              category: decoded.category,
              quantity: qty,
              unitCharge: unit,
              totalCharge: total,
              listedOnGfe: true,
              providerNetworkStatus: planDetails.defaultNetworkStatus,
            };
          }
        );

        setPendingFallback(null);
        onBillExtracted({
          items: formatted,
          method: 'ephemeral-ai',
          billDate: data.billDate || undefined,
          statedTotal: Number(data.statedTotal) || undefined,
          navigateImmediately: userPath === 'uninsured',
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not extract document right now. Please enter line items manually.'
      );
      setPendingFallback(null);
    } finally {
      setIsCloudExtracting(false);
    }
  };

  const handleAddManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (manualMode === 'eob') {
      const owes = Number(manualEobOwes);
      if (!Number.isFinite(owes) || owes < 0) {
        setErrorMsg('Enter a valid EOB patient responsibility amount ($0 or higher).');
        return;
      }
      const cpt = manualCpt.trim().toUpperCase();
      const desc = manualDesc.trim() || (cpt ? `EOB Service ${cpt}` : 'EOB line item');
      const decoded = decodeLineItemLocally(cpt, desc);
      const billed = Number(manualAmount) || owes;

      onEobExtracted({
        eobItems: [
          {
            id: `manual-eob-${Date.now()}`,
            cptCode: cpt,
            rawDescription: desc,
            plainEnglishTitle: decoded.plainEnglishTitle,
            billedAmount: billed,
            planAllowedAmount: billed,
            planPaidAmount: Math.max(0, billed - owes),
            patientResponsibility: owes,
            status: manualEobStatus,
            denialReasonCode: manualEobCarc.trim().toUpperCase(),
            denialReasonText: manualEobStatus === 'denied' ? 'Entered manually from EOB' : '',
            networkStatus: manualNetwork,
          },
        ],
        method: 'manual',
      });
    } else {
      const amount = Number(manualAmount);
      const qty = Math.max(1, Number(manualQty) || 1);
      if (!Number.isFinite(amount) || amount <= 0) {
        setErrorMsg('Enter a valid charge amount greater than $0.');
        return;
      }
      const cpt = manualCpt.trim().toUpperCase();
      const desc = manualDesc.trim() || (cpt ? `Procedure ${cpt}` : 'Medical service');
      const decoded = decodeLineItemLocally(cpt, desc);

      onBillExtracted({
        items: [
          {
            id: `manual-${Date.now()}`,
            cptCode: cpt,
            rawDescription: desc,
            plainEnglishTitle: decoded.plainEnglishTitle,
            plainEnglishExplanation: decoded.plainEnglishExplanation,
            category: decoded.category,
            quantity: qty,
            unitCharge: Math.round((amount / qty) * 100) / 100,
            totalCharge: amount,
            listedOnGfe: true,
            providerNetworkStatus: manualNetwork,
          },
        ],
        method: 'manual',
        navigateImmediately: userPath === 'uninsured',
      });
    }

    setManualMode('none');
    setManualCpt('');
    setManualDesc('');
    setManualQty('1');
    setManualAmount('');
    setManualEobOwes('');
    setManualEobCarc('');
  };

  const handleSelectBackupFile = async (file: File) => {
    setRestoreError(null);
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EncryptedSessionBundle;
      if (
        parsed.format !== 'bill-right-encrypted-session-v1' &&
        parsed.format !== 'bill-right-encrypted-session-v2'
      ) {
        setErrorMsg('Selected file is not a valid Bill Right encrypted backup.');
        return;
      }
      setPendingEncryptedBundle(parsed);
    } catch {
      setErrorMsg('Could not read the selected backup file.');
    }
  };

  const handleUnlockBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncryptedBundle) return;
    setRestoreError(null);
    try {
      const restored = await decryptSessionWithPassword(pendingEncryptedBundle, restorePassword);
      setPendingEncryptedBundle(null);
      setRestorePassword('');
      onRestoreDecryptedSession(restored);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Incorrect password.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Up-Front Single Branching Question Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-teal-800">
            Privacy-First Medical Bill Decoder &amp; Dispute Helper · Zero PHI Stored
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Are you paying out of pocket / uninsured, or do you have insurance?
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onChangeUserPath('uninsured')}
            aria-pressed={userPath === 'uninsured'}
            className={`text-left rounded-xl border-2 p-4 sm:p-5 transition-colors space-y-1.5 ${
              userPath === 'uninsured'
                ? 'border-teal-700 bg-teal-50/40'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-base font-bold text-slate-900">
                Path A · Uninsured or Self-Pay
              </span>
              {userPath === 'uninsured' && (
                <CheckCircle2 className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              &ldquo;My final bill is way higher than my{' '}
              <span className="font-medium text-slate-800">Good Faith Estimate</span> — help me check fair CMS cash prices and dispute it under the No Surprises Act ($400 rule).&rdquo;
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeUserPath('insured')}
            aria-pressed={userPath === 'insured'}
            className={`text-left rounded-xl border-2 p-4 sm:p-5 transition-colors space-y-1.5 ${
              userPath === 'insured'
                ? 'border-teal-700 bg-teal-50/40'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-base font-bold text-slate-900">
                Path B · Using Health Insurance
              </span>
              {userPath === 'insured' && (
                <CheckCircle2 className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              &ldquo;My bill doesn&apos;t match my{' '}
              <span className="font-medium text-slate-800">Explanation of Benefits (EOB)</span>, or I&apos;m being{' '}
              <span className="font-medium text-slate-800">balance-billed</span> — help me find errors and file an appeal.&rdquo;
            </p>
          </button>
        </div>
      </section>

      {/* Main Two-Column Intake Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Path Summary + Privacy + Opt-in Vision Fallback Toggle */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {userPath === 'uninsured'
                  ? 'Decode your self-pay bill & check CMS cash benchmarks'
                  : 'Cross-check your provider bill against your EOB locally'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {userPath === 'uninsured' ? (
                  <>
                    Every <TermTooltip termKey="CPT" label="CPT code" /> is decoded into plain English on your device. Compare charges against{' '}
                    <TermTooltip termKey="CMS_BENCHMARK" label="CMS price benchmarks" /> and check your{' '}
                    <TermTooltip termKey="GFE" label="Good Faith Estimate" /> gap—never sending your name, DOB, or hospital account.
                  </>
                ) : (
                  <>
                    Upload your bill and optional <TermTooltip termKey="EOB" label="Explanation of Benefits (EOB)" />. Bill Right checks all 7 insured billing errors—including{' '}
                    <strong className="font-semibold text-slate-900">Bill &gt; EOB mismatches</strong>,{' '}
                    illegal out-of-network <TermTooltip termKey="BALANCE_BILLING" label="balance billing" />,{' '}
                    <strong className="font-semibold text-slate-900">denied claims</strong>, and{' '}
                    <strong className="font-semibold text-slate-900">preventive care miscoding</strong>—100% inside your browser.
                  </>
                )}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Lock className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>On-Device OCR First · Zero PHI Stored</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Photos are read in your browser with Tesseract.js. Nothing is saved to any database. Educational tool only—not legal advice.
              </p>
              <button
                type="button"
                onClick={onOpenPrivacyModal}
                className="text-xs font-semibold text-teal-800 underline underline-offset-4 hover:text-teal-900"
              >
                Inspect exactly what leaves your device
              </button>
            </div>

            {/* Explicit Opt-In Toggle for Google Gemini Vision Fallback (OFF by default) */}
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowVisionFallback}
                  onChange={(e) => onToggleVisionFallback(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <strong className="font-semibold text-slate-900 block">
                    Allow optional cloud extraction fallback (OFF by default)
                  </strong>
                  Only if you upload a PDF or hard-to-read scan and explicitly consent in a popup, send the buffer to{' '}
                  <strong>Google Gemini Vision</strong> in RAM and discard it immediately.
                </span>
              </label>
            </div>
          </div>

          {/* Path B Optional Plan Details Panel */}
          {userPath === 'insured' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Optional Plan Details (Local Only)
                </h3>
                <span className="text-[11px] font-medium text-slate-500">Helps detect NSA rules</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="intake-plan-type" className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Plan Type
                  </label>
                  <select
                    id="intake-plan-type"
                    value={planDetails.planType}
                    onChange={(e) =>
                      onChangePlanDetails({ ...planDetails, planType: e.target.value as InsurancePlanType })
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value="PPO">PPO</option>
                    <option value="HMO">HMO</option>
                    <option value="HDHP">HDHP</option>
                    <option value="EPO">EPO</option>
                    <option value="POS">POS</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="intake-deductible" className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Deductible Status
                  </label>
                  <select
                    id="intake-deductible"
                    value={planDetails.deductibleStatus}
                    onChange={(e) =>
                      onChangePlanDetails({
                        ...planDetails,
                        deductibleStatus: e.target.value as DeductibleStatus,
                      })
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value="not_met">Not Met</option>
                    <option value="partially_met">Partially Met</option>
                    <option value="met">Met</option>
                    <option value="unsure">Unsure</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="intake-coins" className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Coinsurance (%)
                  </label>
                  <input
                    id="intake-coins"
                    type="number"
                    min={0}
                    max={100}
                    value={planDetails.coinsurancePercent}
                    onChange={(e) =>
                      onChangePlanDetails({ ...planDetails, coinsurancePercent: e.target.value })
                    }
                    placeholder="e.g. 20"
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 px-2.5 font-mono text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="intake-network" className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Facility Network
                  </label>
                  <select
                    id="intake-network"
                    value={planDetails.defaultNetworkStatus}
                    onChange={(e) =>
                      onChangePlanDetails({
                        ...planDetails,
                        defaultNetworkStatus: e.target.value as NetworkStatus,
                      })
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value="in_network">In-Network</option>
                    <option value="out_of_network">Out-of-Network</option>
                    <option value="unsure">Unsure</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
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
                <span>This care was an emergency OR took place at an in-network hospital/facility</span>
              </label>
            </div>
          )}
        </div>

        {/* Right Column: Capture & Upload Zone */}
        <div className="lg:col-span-7 flex flex-col">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFileSelected(file, 'bill');
            }}
            className={`flex-1 flex flex-col justify-center rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
              isDragging ? 'border-teal-600 bg-teal-50/60' : 'border-slate-300 bg-white'
            }`}
          >
            <input
              ref={billFileInputRef}
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file, 'bill');
                e.target.value = '';
              }}
            />
            <input
              ref={billCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file, 'bill');
                e.target.value = '';
              }}
            />
            <input
              ref={eobFileInputRef}
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file, 'eob');
                e.target.value = '';
              }}
            />
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,.enc.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleSelectBackupFile(file);
                e.target.value = '';
              }}
            />

            {ocrProgress !== null ? (
              <div className="mx-auto w-full max-w-md space-y-4 py-6">
                <div className="text-sm font-semibold text-slate-900">{ocrStatus}</div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-teal-700 transition-all duration-200"
                    style={{ width: `${ocrProgress}%` }}
                  />
                </div>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {ocrProgress}% · Running locally on-device (Tesseract.js)
                </p>
              </div>
            ) : isCloudExtracting ? (
              <div className="mx-auto w-full max-w-md space-y-3 py-8">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-teal-700" />
                <p className="text-sm font-semibold text-slate-900">
                  Extracting line items via Google Gemini Vision (RAM only)...
                </p>
                <p className="text-xs text-slate-500">
                  Your document buffer is discarded immediately after extraction with zero storage.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {userPath === 'insured'
                      ? 'Upload your itemized bill and optional EOB'
                      : 'Scan or upload your itemized medical bill'}
                  </h2>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    {userPath === 'insured'
                      ? 'Take a clear photo (local OCR) or upload a statement for both your provider bill and your insurer’s Explanation of Benefits.'
                      : 'Take a clear photo of an itemized bill, drop a JPG/PNG image for local OCR, or try our seeded sample.'}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => billCameraInputRef.current?.click()}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
                  >
                    <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Take Photo of Bill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => billFileInputRef.current?.click()}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Upload Bill Image / PDF</span>
                  </button>
                  {userPath === 'insured' && (
                    <button
                      type="button"
                      onClick={() => eobFileInputRef.current?.click()}
                      className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg border border-teal-700 bg-teal-50/50 px-5 py-3 text-sm font-semibold text-teal-900 hover:bg-teal-50 transition-colors"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Upload EOB (Optional)</span>
                    </button>
                  )}
                </div>

                {/* Path B live intake status bar if user already uploaded bill or EOB */}
                {userPath === 'insured' && (billItemsCount > 0 || eobItemsCount > 0) && (
                  <div className="mx-auto max-w-lg rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                    <div className="text-xs text-emerald-950">
                      <p className="font-semibold">
                        Loaded locally: {billItemsCount} bill lines · {eobItemsCount} EOB lines
                      </p>
                      <p className="text-emerald-800">
                        Upload the other document above or run your Bill vs. EOB cross-check now.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onProceedToStep('audit')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 whitespace-nowrap shrink-0"
                    >
                      <span>Run Bill vs. EOB Audit</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {/* Sample, Manual & Backup Controls */}
                <div className="border-t border-slate-200 pt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {userPath === 'uninsured' ? (
                    <button
                      type="button"
                      disabled={isBenchmarking}
                      onClick={onLoadSampleUninsured}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>Try Sample ER Bill ($4,685 vs. $1,200 GFE)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onLoadSampleInsured}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-200 transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>Try Sample Bill + EOB (All 7 Error Flags)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setManualMode(manualMode === 'bill' ? 'none' : 'bill')}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Enter Bill Line Manually</span>
                  </button>

                  {userPath === 'insured' && (
                    <button
                      type="button"
                      onClick={() => setManualMode(manualMode === 'eob' ? 'none' : 'eob')}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Enter EOB Line Manually</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <Lock className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                    <span>Restore Encrypted Backup</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Error & Recovery Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-rose-900 space-y-1">
              <p className="font-semibold">Needs a closer look</p>
              <p>{errorMsg}</p>
            </div>
          </div>
          {lastFailedLocalFile && (
            <button
              type="button"
              onClick={() => {
                if (!allowVisionFallback) {
                  onToggleVisionFallback(true);
                }
                setPendingFallback(lastFailedLocalFile);
              }}
              className="min-h-[44px] shrink-0 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 transition-colors whitespace-nowrap"
            >
              Use Google Gemini Vision Fallback
            </button>
          )}
        </div>
      )}

      {/* Optional Raw Text Preview if local OCR struggled */}
      {lastLocalRawText && (
        <details className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
          <summary className="cursor-pointer font-semibold text-slate-800">
            View raw text read locally on your device
          </summary>
          <pre className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap font-mono bg-slate-50 p-3 rounded-lg border border-slate-200">
            {lastLocalRawText}
          </pre>
        </details>
      )}

      {/* Manual Line Item Entry Drawer */}
      {manualMode !== 'none' && (
        <form
          onSubmit={handleAddManualSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {manualMode === 'eob'
                ? 'Add an EOB line item manually'
                : 'Add a medical bill line item manually'}
            </h2>
            <button
              type="button"
              onClick={() => setManualMode('none')}
              className="text-sm font-medium text-slate-500 hover:text-slate-900 min-h-[40px] px-2"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-3">
              <label htmlFor="manual-cpt" className="block text-xs font-semibold text-slate-700 mb-1">
                CPT / HCPCS Code
              </label>
              <input
                id="manual-cpt"
                type="text"
                value={manualCpt}
                onChange={(e) => setManualCpt(e.target.value)}
                placeholder="e.g. 80053"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="manual-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                Service Description
              </label>
              <input
                id="manual-desc"
                type="text"
                value={manualDesc}
                onChange={(e) => setManualDesc(e.target.value)}
                placeholder="e.g. Comprehensive metabolic panel"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {manualMode === 'bill' ? (
              <>
                <div className="sm:col-span-2">
                  <label htmlFor="manual-qty" className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantity
                  </label>
                  <input
                    id="manual-qty"
                    type="number"
                    min={1}
                    value={manualQty}
                    onChange={(e) => setManualQty(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="manual-amt" className="block text-xs font-semibold text-slate-700 mb-1">
                    Billed ($)
                  </label>
                  <input
                    id="manual-amt"
                    type="number"
                    step="0.01"
                    min={0.01}
                    required
                    value={manualAmount}
                    onChange={(e) => setManualAmount(e.target.value)}
                    placeholder="340.00"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="sm:col-span-2">
                  <label htmlFor="manual-eob-owes" className="block text-xs font-semibold text-slate-700 mb-1">
                    You Owe ($)
                  </label>
                  <input
                    id="manual-eob-owes"
                    type="number"
                    step="0.01"
                    min={0}
                    required
                    value={manualEobOwes}
                    onChange={(e) => setManualEobOwes(e.target.value)}
                    placeholder="35.00"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="manual-carc" className="block text-xs font-semibold text-slate-700 mb-1">
                    Reason Code
                  </label>
                  <input
                    id="manual-carc"
                    type="text"
                    value={manualEobCarc}
                    onChange={(e) => setManualEobCarc(e.target.value)}
                    placeholder="CO-50"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </>
            )}

            {userPath === 'insured' && (
              <>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Network Status</label>
                  <select
                    value={manualNetwork}
                    onChange={(e) => setManualNetwork(e.target.value as NetworkStatus)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="in_network">In-Network</option>
                    <option value="out_of_network">Out-of-Network</option>
                    <option value="unsure">Unsure</option>
                  </select>
                </div>
                {manualMode === 'eob' && (
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">EOB Claim Status</label>
                    <select
                      value={manualEobStatus}
                      onChange={(e) => setManualEobStatus(e.target.value as EobLineItem['status'])}
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="paid">Paid</option>
                      <option value="partially_denied">Partially Denied</option>
                      <option value="denied">Denied</option>
                    </select>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              {manualMode === 'eob' ? 'Add EOB Line Locally' : 'Decode & Add Line Item'}
            </button>
          </div>
        </form>
      )}

      {/* 3-Step How It Works Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
          <p className="font-mono text-xs font-semibold text-teal-800">01. Decode locally</p>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Plain-English CPT translation
          </h3>
          <p className="text-sm text-slate-600">
            Scan photos on your device and translate confusing hospital codes into clear everyday terms—with low-confidence lines flagged for your review.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
          <p className="font-mono text-xs font-semibold text-teal-800">
            {userPath === 'insured' ? '02. Cross-check Bill vs. EOB' : '02. Check fair CMS prices'}
          </p>
          <h3 className="font-display text-base font-semibold text-slate-900">
            {userPath === 'insured' ? 'Catch 7 insured billing errors' : 'Spot overcharges & errors'}
          </h3>
          <p className="text-sm text-slate-600">
            {userPath === 'insured'
              ? 'Flag Bill > EOB mismatches, illegal OON balance billing, denied lines, preventive care miscoding, facility fees, unbundling, and duplicates.'
              : 'Compare PII-stripped codes against CMS cash benchmarks to flag duplicates, unbundling, steep markups, and ground-ambulance rules.'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
          <p className="font-mono text-xs font-semibold text-teal-800">
            {userPath === 'insured' ? '03. Appeal & track deadlines' : '03. Act within 120 days'}
          </p>
          <h3 className="font-display text-base font-semibold text-slate-900">
            {userPath === 'insured' ? 'Download appeal & NSA PDFs' : 'Generate your PPDR packet'}
          </h3>
          <p className="text-sm text-slate-600">
            {userPath === 'insured'
              ? 'Build an Internal Appeal Letter, NSA Balance-Billing Complaint, or External Review Request and track 180-day / 4-month / 120-day clocks.'
              : 'If your bill exceeds your Good Faith Estimate by $400+, build a statutory No Surprises Act PPDR packet locally in your browser.'}
          </p>
        </div>
      </div>

      {/* Explicit Consent Modal Naming Google Gemini Vision */}
      {pendingFallback && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="consent-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <h2 id="consent-modal-title" className="font-display text-lg font-bold text-slate-900">
              Explicit Consent: Temporary Google Gemini Vision Extraction
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              You selected <strong>{pendingFallback.file.name}</strong> ({pendingFallback.docType === 'eob' ? 'Explanation of Benefits' : 'Medical Bill'}). Because multi-column PDFs and complex scans can exceed browser OCR accuracy, Bill Right offers an optional cloud fallback powered by{' '}
              <strong className="text-slate-900">Google Gemini Vision</strong>.
            </p>
            <ul className="space-y-2 text-sm text-slate-700 bg-slate-50 rounded-lg border border-slate-200 p-4">
              <li>• <strong>Third-Party Processor:</strong> Google Gemini Vision API (stateless extraction call).</li>
              <li>• <strong>PII Stripping:</strong> The model is instructed to return only procedure codes, descriptions, and dollar columns—never patient names, DOB, or member IDs.</li>
              <li>• <strong>Zero Storage:</strong> Your file stays in server RAM only and is discarded immediately once line items return.</li>
            </ul>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingFallback(null)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel (Keep On-Device)
              </button>
              <button
                type="button"
                onClick={handleEphemeralCloudExtract}
                className="min-h-[44px] rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                I Consent — Extract via Google Gemini &amp; Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Unlock Modal for Encrypted Backup */}
      {pendingEncryptedBundle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleUnlockBackup}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <h2 id="unlock-modal-title" className="font-display text-lg font-bold text-slate-900">
              Decrypt Saved Bill Right Session
            </h2>
            <p className="text-sm text-slate-600">
              Enter the password you used when exporting this encrypted AES-GCM backup. Decryption happens strictly in your browser.
            </p>
            <input
              type="password"
              required
              autoFocus
              value={restorePassword}
              onChange={(e) => setRestorePassword(e.target.value)}
              placeholder="Backup password"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
            />
            {restoreError && <p className="text-xs font-medium text-rose-700">{restoreError}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPendingEncryptedBundle(null);
                  setRestorePassword('');
                  setRestoreError(null);
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Decrypt &amp; Open
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
