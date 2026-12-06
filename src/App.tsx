import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GfeDisputeView } from './components/GfeDisputeView';
import { InsuredAppealView } from './components/InsuredAppealView';
import { InsuredAuditView } from './components/InsuredAuditView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PriceAuditView } from './components/PriceAuditView';
import { PrivacyNoticeModal } from './components/PrivacyNoticeModal';
import { RightsChecklistView } from './components/RightsChecklistView';
import { TopBar } from './components/TopBar';
import { UploadDecodeView } from './components/UploadDecodeView';
import { getSampleErBill, getSampleInsuredBillAndEob } from './data/cptDictionary';
import type {
  BenchmarkResponse,
  EobLineItem,
  ExtractionMethod,
  GfeAssessment,
  InsurancePlanDetails,
  InsuredAppealAssessment,
  LineItem,
  RightsChecklistState,
  UserPath,
  WorkspaceStep,
} from './types/bill';
import { runInsuredBillVsEobAudit } from './utils/insuredAudit';
import { stripPiiForBenchmark } from './utils/localOcr';
import type { PlainSessionPayload } from './utils/sessionCrypto';

const INITIAL_ASSESSMENT: GfeAssessment = {
  isUninsuredOrSelfPay: 'yes',
  receivedGfe: 'yes',
  gfeAmount: '',
  gfeDate: '',
  providerName: '',
  providerAddress: '',
  providerPhone: '',
  providerEmail: '',
  serviceState: '',
  accountLast4: '',
  dateOfService: '',
  patientName: '',
  patientAddress: '',
  patientPhone: '',
  patientEmail: '',
  communicationPreference: 'idr_portal',
  hasReadableBillCopy: false,
  hasReadableGfeCopy: false,
  additionalContext: '',
  selectedDisputedItemIds: [],
};

const INITIAL_PLAN_DETAILS: InsurancePlanDetails = {
  planType: 'PPO',
  deductibleStatus: 'unsure',
  coinsurancePercent: '20',
  defaultNetworkStatus: 'in_network',
  wasEmergencyOrInNetworkFacility: false,
};

const INITIAL_INSURED_APPEAL: InsuredAppealAssessment = {
  insurerName: '',
  insurerAppealsAddress: '',
  memberId: '',
  groupNumber: '',
  claimNumber: '',
  planName: '',
  eobDate: '',
  finalDenialDate: '',
  providerName: '',
  providerAddress: '',
  serviceState: '',
  dateOfService: '',
  patientName: '',
  patientAddress: '',
  patientPhone: '',
  patientEmail: '',
  selectedFlagIds: [],
  additionalContext: '',
};

const INITIAL_CHECKLIST: RightsChecklistState = {
  billReceivedDate: '',
  eobReceivedDate: '',
  finalDenialDate: '',
  completedStepIds: [],
};

export default function App() {
  const [userPath, setUserPath] = useState<UserPath>('uninsured');
  const [activeStep, setActiveStep] = useState<WorkspaceStep>('upload');
  const [items, setItems] = useState<LineItem[]>([]);
  const [eobItems, setEobItems] = useState<EobLineItem[]>([]);
  const [planDetails, setPlanDetails] = useState<InsurancePlanDetails>(INITIAL_PLAN_DETAILS);
  const [extractionMethod, setExtractionMethod] = useState<ExtractionMethod | null>(null);
  const [allowVisionFallback, setAllowVisionFallback] = useState(false);

  // Path A CMS benchmark state
  const [benchmarkData, setBenchmarkData] = useState<BenchmarkResponse | null>(null);
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);

  // Path A & Path B packet states
  const [assessment, setAssessment] = useState<GfeAssessment>(INITIAL_ASSESSMENT);
  const [insuredAppeal, setInsuredAppeal] = useState<InsuredAppealAssessment>(INITIAL_INSURED_APPEAL);
  const [checklistState, setChecklistState] = useState<RightsChecklistState>(INITIAL_CHECKLIST);

  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  // Path B: 100% browser-local Bill vs. EOB cross-check (zero network traffic)
  const insuredAuditSummary = useMemo(
    () => runInsuredBillVsEobAudit(items, eobItems, planDetails),
    [items, eobItems, planDetails]
  );

  // Path A: PII-stripped CMS benchmark comparison
  const runPiiStrippedBenchmark = useCallback(async (nextItems: LineItem[]) => {
    if (nextItems.length === 0) {
      setBenchmarkData(null);
      setBenchmarkError(null);
      return;
    }

    setIsBenchmarking(true);
    setBenchmarkError(null);

    try {
      const stripped = stripPiiForBenchmark(nextItems);
      const res = await fetch('/api/benchmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: stripped }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Benchmark comparison failed.');
      }
      setBenchmarkData(data as BenchmarkResponse);
    } catch (err) {
      setBenchmarkError(
        err instanceof Error
          ? err.message
          : 'Could not reach CMS price benchmark service. Your line items remain decoded locally.'
      );
    } finally {
      setIsBenchmarking(false);
    }
  }, []);

  useEffect(() => {
    if (userPath === 'uninsured' && items.length > 0) {
      runPiiStrippedBenchmark(items);
    } else if (items.length === 0) {
      setBenchmarkData(null);
    }
  }, [userPath, items, runPiiStrippedBenchmark]);

  const handleBillExtracted = (payload: {
    items: LineItem[];
    method: ExtractionMethod;
    billDate?: string;
    statedTotal?: number;
    navigateImmediately?: boolean;
  }) => {
    setItems((prev) => (payload.method === 'manual' ? [...prev, ...payload.items] : payload.items));
    setExtractionMethod(payload.method);
    if (payload.method === 'local-ocr' || payload.method === 'ephemeral-ai') {
      setAssessment((prev) => ({ ...prev, hasReadableBillCopy: true }));
    }
    if (payload.billDate) {
      setChecklistState((prev) => ({
        ...prev,
        billReceivedDate: payload.billDate || prev.billReceivedDate,
      }));
    }
    if (payload.navigateImmediately !== false) {
      setActiveStep('audit');
    }
    showToast(
      payload.method === 'local-ocr'
        ? 'Bill scanned locally on your device.'
        : payload.method === 'ephemeral-ai'
        ? 'Extracted via Google Gemini Vision in RAM and immediately deleted.'
        : 'Bill line item decoded in plain English.'
    );
  };

  const handleEobExtracted = (payload: {
    eobItems: EobLineItem[];
    method: ExtractionMethod;
    eobDate?: string;
  }) => {
    setEobItems((prev) =>
      payload.method === 'manual' ? [...prev, ...payload.eobItems] : payload.eobItems
    );
    if (!extractionMethod) setExtractionMethod(payload.method);
    if (payload.eobDate) {
      setChecklistState((prev) => ({
        ...prev,
        eobReceivedDate: payload.eobDate || prev.eobReceivedDate,
      }));
      setInsuredAppeal((prev) => ({
        ...prev,
        eobDate: payload.eobDate || prev.eobDate,
      }));
    }
    showToast(
      payload.method === 'local-ocr'
        ? `Scanned ${payload.eobItems.length} EOB line items locally on your device.`
        : payload.method === 'ephemeral-ai'
        ? 'EOB extracted in RAM and immediately deleted.'
        : 'EOB line item added locally.'
    );
  };

  const handleLoadSampleUninsured = () => {
    const sample = getSampleErBill();
    setUserPath('uninsured');
    setItems(sample.items);
    setEobItems([]);
    setExtractionMethod('sample');
    setAssessment((prev) => ({
      ...prev,
      isUninsuredOrSelfPay: 'yes',
      receivedGfe: 'yes',
      gfeAmount: sample.gfeAmount,
      gfeDate: sample.gfeDate,
      providerName: sample.providerName,
      serviceState: sample.serviceState,
      dateOfService: sample.dateOfService,
      hasReadableBillCopy: true,
      hasReadableGfeCopy: true,
      selectedDisputedItemIds: [],
    }));
    setChecklistState((prev) => ({
      ...prev,
      billReceivedDate: sample.billReceivedDate,
    }));
    setActiveStep('audit');
    showToast('Loaded Path A Sample ER Bill ($4,685 vs. $1,200 GFE).');
  };

  const handleLoadSampleInsured = () => {
    const sample = getSampleInsuredBillAndEob();
    setUserPath('insured');
    setItems(sample.billItems);
    setEobItems(sample.eobItems);
    setPlanDetails(sample.planDetails);
    setExtractionMethod('sample');
    setInsuredAppeal((prev) => ({
      ...prev,
      insurerName: sample.insurerName,
      providerName: sample.providerName,
      serviceState: sample.serviceState,
      dateOfService: sample.dateOfService,
      eobDate: sample.eobReceivedDate,
      selectedFlagIds: [],
    }));
    setChecklistState((prev) => ({
      ...prev,
      billReceivedDate: sample.billReceivedDate,
      eobReceivedDate: sample.eobReceivedDate,
    }));
    setActiveStep('audit');
    showToast('Loaded Path B Sample Bill + EOB (all 7 insured error flags).');
  };

  const handleRestoreDecryptedSession = (payload: PlainSessionPayload) => {
    const nextPath: UserPath = payload.userPath ?? 'uninsured';
    setUserPath(nextPath);
    setItems(payload.items);
    setEobItems(payload.eobItems ?? []);
    if (payload.planDetails) {
      setPlanDetails({ ...INITIAL_PLAN_DETAILS, ...payload.planDetails });
    }
    setAssessment({ ...INITIAL_ASSESSMENT, ...payload.assessment });
    if (payload.insuredAppeal) {
      setInsuredAppeal({ ...INITIAL_INSURED_APPEAL, ...payload.insuredAppeal });
    }
    setChecklistState({ ...INITIAL_CHECKLIST, ...payload.checklistState });
    setExtractionMethod('manual');
    setActiveStep(payload.items.length > 0 || (payload.eobItems?.length ?? 0) > 0 ? 'audit' : 'rights');
    showToast('Encrypted session restored locally in browser memory.');
  };

  const handleClearSession = () => {
    setItems([]);
    setEobItems([]);
    setPlanDetails(INITIAL_PLAN_DETAILS);
    setExtractionMethod(null);
    setBenchmarkData(null);
    setBenchmarkError(null);
    setAssessment(INITIAL_ASSESSMENT);
    setInsuredAppeal(INITIAL_INSURED_APPEAL);
    setChecklistState(INITIAL_CHECKLIST);
    setAllowVisionFallback(false);
    setActiveStep('upload');
    showToast('Session cleared. All medical bill, EOB, and appeal data wiped from memory.');
  };

  const handleSyncServiceState = (code: string) => {
    setAssessment((prev) => ({ ...prev, serviceState: code }));
    setInsuredAppeal((prev) => ({ ...prev, serviceState: code }));
  };

  const handleChangeInsuredAppeal = (next: InsuredAppealAssessment) => {
    setInsuredAppeal(next);
    if (next.eobDate !== insuredAppeal.eobDate || next.finalDenialDate !== insuredAppeal.finalDenialDate) {
      setChecklistState((prev) => ({
        ...prev,
        eobReceivedDate: next.eobDate || prev.eobReceivedDate,
        finalDenialDate: next.finalDenialDate || prev.finalDenialDate,
      }));
    }
  };

  const hasAnySessionData = items.length > 0 || eobItems.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        userPath={userPath}
        activeStep={activeStep}
        onSelectStep={setActiveStep}
        hasItems={hasAnySessionData}
        onClearSession={handleClearSession}
      />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-6 sm:pt-10 pb-24 md:pb-14">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${userPath}-${activeStep}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeStep === 'upload' && (
              <UploadDecodeView
                userPath={userPath}
                onChangeUserPath={setUserPath}
                billItemsCount={items.length}
                eobItemsCount={eobItems.length}
                planDetails={planDetails}
                onChangePlanDetails={setPlanDetails}
                allowVisionFallback={allowVisionFallback}
                onToggleVisionFallback={setAllowVisionFallback}
                onBillExtracted={handleBillExtracted}
                onEobExtracted={handleEobExtracted}
                onRestoreDecryptedSession={handleRestoreDecryptedSession}
                onLoadSampleUninsured={handleLoadSampleUninsured}
                onLoadSampleInsured={handleLoadSampleInsured}
                onProceedToStep={setActiveStep}
                onOpenPrivacyModal={() => setPrivacyModalOpen(true)}
                isBenchmarking={isBenchmarking}
              />
            )}

            {activeStep === 'audit' && userPath === 'uninsured' && (
              <PriceAuditView
                items={items}
                benchmarkData={benchmarkData}
                extractionMethod={extractionMethod}
                isBenchmarking={isBenchmarking}
                benchmarkError={benchmarkError}
                serviceState={assessment.serviceState}
                onChangeServiceState={handleSyncServiceState}
                onUpdateItems={setItems}
                onProceedToStep={setActiveStep}
              />
            )}

            {activeStep === 'audit' && userPath === 'insured' && (
              <InsuredAuditView
                billItems={items}
                eobItems={eobItems}
                planDetails={planDetails}
                auditSummary={insuredAuditSummary}
                extractionMethod={extractionMethod}
                onUpdateBillItems={setItems}
                onUpdateEobItems={setEobItems}
                onChangePlanDetails={setPlanDetails}
                onProceedToStep={setActiveStep}
              />
            )}

            {activeStep === 'dispute' && userPath === 'uninsured' && (
              <GfeDisputeView
                items={items}
                benchmarkData={benchmarkData}
                assessment={assessment}
                billReceivedDate={checklistState.billReceivedDate}
                onChangeAssessment={setAssessment}
                onUpdateItems={setItems}
                onProceedToStep={setActiveStep}
                onClearSession={handleClearSession}
              />
            )}

            {activeStep === 'dispute' && userPath === 'insured' && (
              <InsuredAppealView
                auditSummary={insuredAuditSummary}
                planDetails={planDetails}
                appeal={insuredAppeal}
                onChangeAppeal={handleChangeInsuredAppeal}
                onProceedToStep={setActiveStep}
              />
            )}

            {activeStep === 'rights' && (
              <RightsChecklistView
                userPath={userPath}
                items={items}
                eobItems={eobItems}
                planDetails={planDetails}
                assessment={assessment}
                insuredAppeal={insuredAppeal}
                checklistState={checklistState}
                hasGroundAmbulanceExclusion={Boolean(benchmarkData?.summary.hasGroundAmbulanceExclusion)}
                hasOonBalanceBilling={insuredAuditSummary.hasOonBalanceBilling}
                onChangeServiceState={handleSyncServiceState}
                onChangeChecklist={setChecklistState}
                onRestoreDecryptedSession={handleRestoreDecryptedSession}
                onClearSession={handleClearSession}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="no-print border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 mb-16 md:mb-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            Bill Right does not determine legal jurisdiction, guarantee dispute outcomes, or replace a patient advocate or attorney · Not a HIPAA covered entity.
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setPrivacyModalOpen(true)}
              className="font-semibold text-slate-700 hover:text-teal-800 underline underline-offset-4 min-h-[36px]"
            >
              Privacy &amp; Architecture
            </button>
            <button
              type="button"
              onClick={() => setActiveStep('rights')}
              className="font-semibold text-slate-700 hover:text-teal-800 underline underline-offset-4 min-h-[36px]"
            >
              {userPath === 'insured' ? 'Appeal Deadlines' : '120-Day Checklist'}
            </button>
          </div>
        </div>
      </footer>

      <MobileBottomNav userPath={userPath} activeStep={activeStep} onSelectStep={setActiveStep} />

      <PrivacyNoticeModal open={privacyModalOpen} onClose={() => setPrivacyModalOpen(false)} />

      {/* Ephemeral Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 max-w-sm rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
