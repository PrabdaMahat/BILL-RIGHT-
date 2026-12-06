import { LOCAL_CPT_DICTIONARY } from '../data/cptDictionary';
import type {
  EobLineItem,
  InsurancePlanDetails,
  InsuredAuditFlag,
  InsuredAuditSummary,
  LineItem,
} from '../types/bill';

/**
 * Local NCCI-style unbundling pairs (same logic runs 100% in browser for Path B without sending EOB/PHI anywhere)
 */
const LOCAL_UNBUNDLING_PAIRS: Array<[string, string, string]> = [
  ['80053', '80048', 'A Comprehensive Metabolic Panel (80053) already includes a Basic Metabolic Panel (80048).'],
  ['80053', '84132', 'A Comprehensive Metabolic Panel (80053) already includes a potassium blood test (84132).'],
  ['80053', '84295', 'A Comprehensive Metabolic Panel (80053) already includes a sodium blood test (84295).'],
  ['80053', '82565', 'A Comprehensive Metabolic Panel (80053) already includes a creatinine kidney test (82565).'],
  ['80053', '82947', 'A Comprehensive Metabolic Panel (80053) already includes a blood glucose test (82947).'],
  ['80048', '84132', 'A Basic Metabolic Panel (80048) already includes a potassium test (84132).'],
  ['85025', '85007', 'A Complete Blood Count with differential (85025) typically includes manual smear review (85007).'],
  ['93000', '93005', 'Complete EKG (93000) already includes the EKG tracing (93005).'],
  ['93000', '93010', 'Complete EKG (93000) already includes the physician reading (93010).'],
];

const HIGH_ACUITY_EM_CODES = new Set(['99285', '99205', '99215']);

const CARC_PLAIN_MAP: Record<string, string> = {
  'CO-16': 'Missing or incomplete claim information — the provider usually needs to re-submit with corrected paperwork rather than billing you.',
  'CO-50': 'Denied as "not medically necessary" — ask your doctor for a brief letter of medical necessity and clinical notes to overturn this.',
  'CO-97': 'Already included in another procedure paid that day — the provider generally cannot bill you for bundled services.',
  'CO-45': 'Charge exceeded your plan’s contracted rate — in-network providers must write off this amount.',
  'PR-1': 'Applied to your annual deductible — verify your deductible balance and check if the service should be $0 preventive care.',
  'PR-204': 'Service not covered or out-of-network — check whether No Surprises Act protections apply (emergency or in-network facility).',
  'N657': 'Service requires prior authorization or supporting documentation from the doctor.',
};

/**
 * 100% Browser-Local Path B Audit Engine:
 * Cross-checks provider bill line items against EOB line items and optional plan details.
 * Detects all 7 Path B billing & insurance error categories with zero PHI leaving the browser.
 */
export function runInsuredBillVsEobAudit(
  billItems: LineItem[],
  eobItems: EobLineItem[],
  planDetails: InsurancePlanDetails
): InsuredAuditSummary {
  const flags: InsuredAuditFlag[] = [];

  const totalProviderBilled = Math.round(billItems.reduce((s, i) => s + i.totalCharge, 0) * 100) / 100;
  const totalEobPatientResponsibility =
    Math.round(eobItems.reduce((s, i) => s + i.patientResponsibility, 0) * 100) / 100;

  const presentBillCodes = new Set(billItems.map((b) => b.cptCode.trim().toUpperCase()).filter(Boolean));
  const eobByCode = new Map<string, EobLineItem[]>();
  for (const eob of eobItems) {
    const code = eob.cptCode.trim().toUpperCase();
    if (!code) continue;
    const list = eobByCode.get(code) ?? [];
    list.push(eob);
    eobByCode.set(code, list);
  }

  // Track duplicates on the bill
  const seenBillCodeAmount = new Map<string, string[]>();
  for (const item of billItems) {
    const code = item.cptCode.trim().toUpperCase();
    if (!code) continue;
    const key = `${code}|${item.totalCharge.toFixed(2)}`;
    const list = seenBillCodeAmount.get(key) ?? [];
    list.push(item.id);
    seenBillCodeAmount.set(key, list);
  }

  // Track which EOB items were already matched so we also catch denied EOB lines even if not on bill
  const matchedEobIds = new Set<string>();

  for (const item of billItems) {
    const code = item.cptCode.trim().toUpperCase();
    const dictEntry = code ? LOCAL_CPT_DICTIONARY[code] : undefined;
    const matchingEobs = code ? eobByCode.get(code) ?? [] : [];
    const eobMatch = matchingEobs[0];
    if (eobMatch) matchedEobIds.add(eobMatch.id);

    const effectiveNetwork =
      eobMatch?.networkStatus ?? item.providerNetworkStatus ?? planDetails.defaultNetworkStatus;

    // (g) Duplicate charges on bill
    const dupKey = `${code}|${item.totalCharge.toFixed(2)}`;
    const dupIds = seenBillCodeAmount.get(dupKey) ?? [];
    if (code && dupIds.length > 1 && dupIds[0] !== item.id) {
      flags.push({
        id: `ins-dup-${item.id}`,
        lineItemId: item.id,
        cptCode: code,
        flagType: 'duplicate_charge',
        severity: 'alert',
        confidence: 'High',
        title: 'Duplicate charge across bill / EOB',
        explanationPlainEnglish: `Code ${code} (${item.plainEnglishTitle}) appears more than once for $${item.totalCharge.toFixed(2)}. Duplicate billing inflates your balance and should be removed.`,
        recommendedAction: 'Request the provider remove the duplicate line and re-issue a corrected statement.',
        billedAmount: item.totalCharge,
        eobPatientOwes: 0,
        potentialSavings: item.totalCharge,
      });
      continue;
    }

    // (b) Out-of-network balance billing above in-network cost-sharing
    const isOon = effectiveNetwork === 'out_of_network';
    const oonBilledAboveEob =
      isOon &&
      ((eobMatch && item.totalCharge > eobMatch.patientResponsibility + 0.01) ||
        (!eobMatch && planDetails.wasEmergencyOrInNetworkFacility));

    if (oonBilledAboveEob) {
      const eobOwes = eobMatch ? eobMatch.patientResponsibility : 0;
      const excess = Math.max(0, Math.round((item.totalCharge - eobOwes) * 100) / 100);
      flags.push({
        id: `ins-oon-${item.id}`,
        lineItemId: item.id,
        eobItemId: eobMatch?.id,
        cptCode: code,
        flagType: 'oon_balance_billing',
        severity: 'alert',
        confidence: planDetails.wasEmergencyOrInNetworkFacility ? 'High' : 'Medium',
        title: 'Potential illegal out-of-network balance billing (No Surprises Act)',
        explanationPlainEnglish: planDetails.wasEmergencyOrInNetworkFacility
          ? `An out-of-network provider billed you $${item.totalCharge.toFixed(2)} for ${item.plainEnglishTitle} during emergency care or at an in-network facility (your EOB shows $${eobOwes.toFixed(2)} owed). Under the federal No Surprises Act, you can only be billed in-network cost-sharing.`
          : `An out-of-network provider is billing $${item.totalCharge.toFixed(2)} above what your EOB says you owe ($${eobOwes.toFixed(2)}). Check whether you signed a written notice-and-consent waiver or if federal/state surprise-billing protections apply.`,
        recommendedAction:
          'Send a No Surprises Act Balance-Billing Complaint to the provider and file with the CMS No Surprises Help Desk (1-800-985-3059) within 120 days.',
        billedAmount: item.totalCharge,
        eobPatientOwes: eobOwes,
        potentialSavings: excess,
      });
    } else if (eobMatch && item.totalCharge > eobMatch.patientResponsibility + 0.01) {
      // (a) Patient billed more than EOB says they owe (in-network / standard mismatch)
      const diff = Math.round((item.totalCharge - eobMatch.patientResponsibility) * 100) / 100;
      flags.push({
        id: `ins-mismatch-${item.id}`,
        lineItemId: item.id,
        eobItemId: eobMatch.id,
        cptCode: code,
        flagType: 'bill_exceeds_eob',
        severity: 'alert',
        confidence: 'High',
        title: 'Provider billed more than your EOB says you owe',
        explanationPlainEnglish: `Your provider is asking you to pay $${item.totalCharge.toFixed(2)} for ${item.plainEnglishTitle}, but your insurer's EOB says your share is only $${eobMatch.patientResponsibility.toFixed(2)} (a $${diff.toFixed(2)} overcharge). In-network providers must honor the EOB allowed amount.`,
        recommendedAction: 'Send your EOB to the billing department and ask them to write off the $' + diff.toFixed(2) + ' difference immediately.',
        billedAmount: item.totalCharge,
        eobPatientOwes: eobMatch.patientResponsibility,
        potentialSavings: diff,
      });
    }

    // (e) Preventive care billed as diagnostic / charged cost-sharing
    const looksPreventive =
      Boolean(dictEntry?.isPreventiveCode) ||
      /preventive|annual\s+physical|wellness|screening\s+mammogram|screening\s+colonoscopy/i.test(
        `${item.rawDescription} ${item.plainEnglishTitle}`
      );
    const hasDiagnosticText = /diagnostic|copay|deductible/i.test(
      `${item.rawDescription} ${eobMatch?.denialReasonText ?? ''}`
    );
    if (looksPreventive && item.totalCharge > 0 && effectiveNetwork !== 'out_of_network') {
      flags.push({
        id: `ins-prev-${item.id}`,
        lineItemId: item.id,
        eobItemId: eobMatch?.id,
        cptCode: code,
        flagType: 'preventive_as_diagnostic',
        severity: 'alert',
        confidence: hasDiagnosticText ? 'High' : 'Medium',
        title: 'Preventive care charged out-of-pocket (ACA $0 rule)',
        explanationPlainEnglish: `${item.plainEnglishTitle} (${code || 'preventive visit'}) is typically covered at $0 in-network under Affordable Care Act preventive care rules, yet you are being charged $${item.totalCharge.toFixed(2)}. This often happens when a preventive visit is miscoded as diagnostic.`,
        recommendedAction:
          'Ask the doctor’s coding team to review the diagnosis code (e.g., preventive Z00.00 / Modifier 33) and file an internal appeal with your insurer.',
        billedAmount: item.totalCharge,
        eobPatientOwes: eobMatch?.patientResponsibility,
        potentialSavings: item.totalCharge,
      });
    }

    // (f) Facility fee on routine clinic / office visit
    const looksFacilityFee =
      Boolean(dictEntry?.isFacilityFeeCode) ||
      code === 'G0463' ||
      /facility\s+fee|hospital\s+outpatient\s+clinic|clinic\s+overhead/i.test(
        `${item.rawDescription} ${item.plainEnglishTitle}`
      );
    if (looksFacilityFee) {
      flags.push({
        id: `ins-fac-${item.id}`,
        lineItemId: item.id,
        eobItemId: eobMatch?.id,
        cptCode: code,
        flagType: 'facility_fee',
        severity: 'review',
        confidence: 'High',
        title: 'Hospital facility fee on a routine outpatient visit',
        explanationPlainEnglish: `You were charged a $${item.totalCharge.toFixed(2)} hospital facility fee (${code || 'outpatient overhead'}) on top of your doctor visit. Many states restrict or require advance written notice before charging facility fees at off-campus clinics.`,
        recommendedAction:
          'Ask the hospital if required advance notice was provided, request a facility-fee waiver, and check whether your plan covers clinic overhead.',
        billedAmount: item.totalCharge,
        eobPatientOwes: eobMatch?.patientResponsibility,
        potentialSavings: item.totalCharge,
      });
    }

    // (d) Unbundling & upcoding inflating patient share
    for (const [comprehensive, component, reason] of LOCAL_UNBUNDLING_PAIRS) {
      if (code === component && presentBillCodes.has(comprehensive)) {
        flags.push({
          id: `ins-unbundle-${item.id}-${comprehensive}`,
          lineItemId: item.id,
          eobItemId: eobMatch?.id,
          cptCode: code,
          flagType: 'upcoding_unbundling',
          severity: 'alert',
          confidence: 'High',
          title: `Unbundled code — already included in CPT ${comprehensive}`,
          explanationPlainEnglish: `${reason} Billing it separately adds $${item.totalCharge.toFixed(2)} to your deductible or coinsurance.`,
          recommendedAction: 'Request a coding review citing NCCI bundling edits and ask to remove the duplicate component charge.',
          billedAmount: item.totalCharge,
          eobPatientOwes: eobMatch?.patientResponsibility,
          potentialSavings: item.totalCharge,
        });
      }
    }

    if (HIGH_ACUITY_EM_CODES.has(code)) {
      flags.push({
        id: `ins-upcode-${item.id}`,
        lineItemId: item.id,
        eobItemId: eobMatch?.id,
        cptCode: code,
        flagType: 'upcoding_unbundling',
        severity: 'review',
        confidence: 'Medium',
        title: `Highest-tier visit code (${code}) — verify clinical notes`,
        explanationPlainEnglish: `Code ${code} is the highest severity level, which increases your deductible or coinsurance share. Review your visit summary to confirm it wasn't upcoded from a lower level.`,
        recommendedAction: 'Request your medical record notes and ask the billing office for a level-of-service coding audit.',
        billedAmount: item.totalCharge,
        eobPatientOwes: eobMatch?.patientResponsibility,
        potentialSavings: 0,
      });
    }

    // (c) Denied or partially denied EOB line item with reason code
    if (eobMatch && (eobMatch.status === 'denied' || (eobMatch.status === 'partially_denied' && eobMatch.denialReasonCode && !oonBilledAboveEob && !looksFacilityFee))) {
      const codeKey = eobMatch.denialReasonCode.trim().toUpperCase();
      const carcHint = CARC_PLAIN_MAP[codeKey] || 'Review the denial explanation on your EOB and ask your doctor for clinical notes supporting the claim.';
      flags.push({
        id: `ins-denied-${eobMatch.id}`,
        lineItemId: item.id,
        eobItemId: eobMatch.id,
        cptCode: code,
        flagType: 'denied_claim',
        severity: 'alert',
        confidence: 'High',
        title: `${eobMatch.status === 'denied' ? 'Denied claim' : 'Partially denied line'}${codeKey ? ` (${codeKey})` : ''}`,
        explanationPlainEnglish: `Your insurer ${eobMatch.status === 'denied' ? 'denied' : 'partially denied'} ${item.plainEnglishTitle} (${eobMatch.denialReasonText || 'see EOB reason code'}), leaving $${eobMatch.patientResponsibility.toFixed(2)} billed to you. ${carcHint}`,
        recommendedAction: 'File an internal appeal with your insurer within 180 days attaching clinical notes from your doctor.',
        billedAmount: item.totalCharge,
        eobPatientOwes: eobMatch.patientResponsibility,
        potentialSavings: eobMatch.patientResponsibility,
        denialReasonCode: codeKey || undefined,
      });
    }
  }

  // Also check any denied EOB lines that weren't matched to a provider bill line yet
  for (const eob of eobItems) {
    if (matchedEobIds.has(eob.id)) continue;
    if (eob.status === 'denied') {
      const codeKey = eob.denialReasonCode.trim().toUpperCase();
      const carcHint = CARC_PLAIN_MAP[codeKey] || 'Ask your doctor for documentation and file an internal appeal within 180 days.';
      flags.push({
        id: `ins-eob-denied-${eob.id}`,
        eobItemId: eob.id,
        cptCode: eob.cptCode,
        flagType: 'denied_claim',
        severity: 'alert',
        confidence: 'High',
        title: `Denied EOB line item${codeKey ? ` (${codeKey})` : ''}`,
        explanationPlainEnglish: `Your EOB shows ${eob.plainEnglishTitle} was denied (${eob.denialReasonText || 'no reason text provided'}), assigning $${eob.patientResponsibility.toFixed(2)} to you. ${carcHint}`,
        recommendedAction: 'File an internal appeal with your insurer within 180 days of the EOB date.',
        billedAmount: eob.billedAmount,
        eobPatientOwes: eob.patientResponsibility,
        potentialSavings: eob.patientResponsibility,
        denialReasonCode: codeKey || undefined,
      });
    }
  }

  // Deduplicate savings per line item so we don't double-count overlapping flags on the same bill line
  const maxSavingsByLine = new Map<string, number>();
  for (const flag of flags) {
    const key = flag.lineItemId || flag.eobItemId || flag.id;
    const prev = maxSavingsByLine.get(key) ?? 0;
    if (flag.potentialSavings > prev) {
      maxSavingsByLine.set(key, flag.potentialSavings);
    }
  }
  const totalPotentialDiscrepancy =
    Math.round(Array.from(maxSavingsByLine.values()).reduce((s, v) => s + v, 0) * 100) / 100;

  return {
    totalProviderBilled,
    totalEobPatientResponsibility,
    totalPotentialDiscrepancy,
    flaggedCount: flags.length,
    highConfidenceCount: flags.filter((f) => f.confidence === 'High').length,
    hasOonBalanceBilling: flags.some((f) => f.flagType === 'oon_balance_billing'),
    hasDenials: flags.some((f) => f.flagType === 'denied_claim'),
    flags,
  };
}
