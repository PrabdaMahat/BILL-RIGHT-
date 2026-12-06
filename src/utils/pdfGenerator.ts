import { jsPDF } from 'jspdf';
import { getStateRuleConfig } from '../data/stateRules';
import type {
  BenchmarkItemResult,
  GfeAssessment,
  InsurancePlanDetails,
  InsuredAppealAssessment,
  InsuredAuditFlag,
  InsuredLetterType,
  LineItem,
} from '../types/bill';

function formatCurrency(val: number): string {
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatCommPreference(pref: GfeAssessment['communicationPreference']): string {
  if (pref === 'idr_portal') return 'Federal HHS IDR / PPDR Portal';
  if (pref === 'email') return 'Email';
  return 'Physical U.S. Mail';
}

/**
 * PATH A (Uninsured / Self-Pay):
 * Assembles the federal No Surprises Act PPDR Dispute Packet (or Self-Pay Audit Request)
 * 100% locally in the browser using jsPDF.
 */
export function generateDisputePacketPdf(params: {
  assessment: GfeAssessment;
  items: LineItem[];
  benchmarkResults: BenchmarkItemResult[];
  totalBilled: number;
  billReceivedDate: string;
}): void {
  const { assessment, items, benchmarkResults, totalBilled, billReceivedDate } = params;
  const gfeNum = Number(assessment.gfeAmount) || 0;
  const variance = Math.max(0, totalBilled - gfeNum);
  const isGfeEligible =
    assessment.isUninsuredOrSelfPay === 'yes' &&
    assessment.receivedGfe === 'yes' &&
    variance >= 400;

  const stateConfig = getStateRuleConfig(assessment.serviceState);

  const disputedItems =
    assessment.selectedDisputedItemIds.length > 0
      ? items.filter((i) => assessment.selectedDisputedItemIds.includes(i.id))
      : items;

  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const margin = 52;
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxLineWidth = pageWidth - margin * 2;
  let y = 56;

  const addWrappedText = (text: string, fontSize = 10.5, isBold = false, lineHeight = 15) => {
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(text, maxLineWidth) as string[];
    for (const line of lines) {
      if (y > 730) {
        doc.addPage();
        y = 56;
      }
      doc.text(line, margin, y);
      y += lineHeight;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(
    isGfeEligible
      ? 'NOTICE OF GOOD FAITH ESTIMATE DISPUTE (45 CFR § 149.620)'
      : 'REQUEST FOR ITEMIZED BILL REVIEW & SELF-PAY ADJUSTMENT',
    margin,
    y
  );
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 90, 105);
  doc.text(
    `Prepared on ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}  |  Generated locally on patient device via Bill Right`,
    margin,
    y
  );
  doc.setTextColor(15, 23, 42);
  y += 22;

  // Patient & Provider Blocks
  addWrappedText('FROM (PATIENT):', 10, true, 14);
  addWrappedText(
    `${assessment.patientName || '[Patient Full Name]'}\n${assessment.patientAddress || '[Patient Street Address, City, State, ZIP]'}\nPhone: ${assessment.patientPhone || '[Phone Number]'}  |  Email: ${assessment.patientEmail || '[Email Address]'}\nPreferred Contact Method: ${formatCommPreference(assessment.communicationPreference)}`,
    10,
    false,
    14
  );
  y += 10;

  addWrappedText('TO (BILLING DEPARTMENT / PROVIDER):', 10, true, 14);
  addWrappedText(
    `${assessment.providerName || '[Hospital or Provider Name]'}\n${assessment.providerAddress || '[Provider Billing Address]'}\nPhone: ${assessment.providerPhone || '[Provider Billing Phone]'}  |  Email: ${assessment.providerEmail || '[Provider Billing Email]'}`,
    10,
    false,
    14
  );
  y += 12;

  // Reference summary box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, maxLineWidth, 84, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Account (Last 4): ${assessment.accountLast4 || '____'}`, margin + 12, y + 18);
  doc.text(`Date of Service: ${assessment.dateOfService || 'Not specified'}`, margin + 195, y + 18);
  doc.text(`State of Service: ${assessment.serviceState || '__'}`, margin + 370, y + 18);
  doc.text(`Good Faith Estimate: ${formatCurrency(gfeNum)}`, margin + 12, y + 38);
  doc.text(`Final Billed Total: ${formatCurrency(totalBilled)}`, margin + 195, y + 38);
  doc.text(`Disputed Difference: ${formatCurrency(variance)}`, margin + 370, y + 38);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `GFE Date: ${assessment.gfeDate || 'Not specified'}  |  Bill Received: ${billReceivedDate || 'Not specified'}  |  Status: Self-Pay / Uninsured`,
    margin + 12,
    y + 58
  );
  doc.text(
    `Enclosed Copies Confirmed: [${assessment.hasReadableBillCopy ? 'X' : ' '}] Readable Itemized Bill   [${assessment.hasReadableGfeCopy ? 'X' : ' '}] Readable Good Faith Estimate`,
    margin + 12,
    y + 74
  );
  y += 102;

  // Body paragraphs
  if (isGfeEligible) {
    addWrappedText('Dear Billing Department & Patient Relations Team,', 10.5, false, 16);
    y += 4;
    addWrappedText(
      `I am writing as an uninsured / self-pay patient regarding the statement for medical services provided in ${assessment.serviceState || '[State]'} on ${assessment.dateOfService || '[Date of Service]'} (Account ending in ${assessment.accountLast4 || '____'}). Prior to receiving care, I was provided a written Good Faith Estimate (GFE) dated ${assessment.gfeDate || '[GFE Date]'} estimating total charges of ${formatCurrency(gfeNum)}.`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `Your final bill totals ${formatCurrency(totalBilled)}, which exceeds my Good Faith Estimate by ${formatCurrency(variance)} — meeting and exceeding the $400 threshold under the federal No Surprises Act (42 U.S.C. § 300gg-132; 45 CFR § 149.620).`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `Under CMS Patient-Provider Dispute Resolution (PPDR) rules, unless the provider documents unforeseen medically necessary circumstances, charges for items listed on the GFE cannot exceed the GFE amount (${formatCurrency(gfeNum)}), and charges for items omitted from the GFE are reduced to $0. Accordingly, I request that you adjust the balance or provide written clinical justification, and I am preparing to submit this case through the federal HHS PPDR portal within the 120-calendar-day statutory window.`,
      10.5,
      false,
      15
    );
  } else {
    addWrappedText('Dear Billing Department & Patient Financial Services,', 10.5, false, 16);
    y += 4;
    addWrappedText(
      `I am writing as an uninsured / self-pay patient regarding the medical bill for services provided in ${assessment.serviceState || '[State]'} on ${assessment.dateOfService || '[Date of Service]'} (Account ending in ${assessment.accountLast4 || '____'}), totaling ${formatCurrency(totalBilled)}.`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `After reviewing the statement line by line against public CMS hospital price transparency and Medicare benchmarks, I am requesting a full itemized billing audit, removal of any duplicate or unbundled charges, and review for self-pay / financial assistance adjustments.`,
      10.5,
      false,
      15
    );
  }

  y += 6;
  addWrappedText(
    `Please place a hold on any collections activity, late fees, or credit reporting for this account while this review is pending, and respond via my preferred method: ${formatCommPreference(assessment.communicationPreference)}.`,
    10.5,
    false,
    15
  );

  if (assessment.additionalContext.trim()) {
    y += 6;
    addWrappedText(`Additional Patient Notes: ${assessment.additionalContext.trim()}`, 10.5, false, 15);
  }

  y += 18;
  addWrappedText('Sincerely,', 10.5, false, 18);
  addWrappedText(assessment.patientName || '[Patient Signature]', 10.5, true, 16);

  // Page 2: Itemized Schedule of Disputed Charges
  doc.addPage();
  y = 56;
  addWrappedText('SCHEDULE A: ITEMIZED DISPUTED CHARGES & EXPECTED CMS OUTCOME', 12, true, 18);
  addWrappedText(
    'Under CMS PPDR rules, if the provider cannot justify excess charges: items listed on the GFE are capped at the GFE amount, and items omitted from the GFE may be reduced to $0.',
    9.5,
    false,
    14
  );
  y += 12;

  disputedItems.forEach((item, index) => {
    if (y > 680) {
      doc.addPage();
      y = 56;
    }
    const bench = benchmarkResults.find((b) => b.lineItemId === item.id);
    const flags = bench?.flags ?? [];
    const gfeTag = item.listedOnGfe === false ? 'NOT LISTED ON GFE (Expected $0 if unjustified)' : 'Listed on GFE';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      `${index + 1}. ${item.cptCode ? `[CPT ${item.cptCode}] ` : ''}${item.plainEnglishTitle} — Billed: ${formatCurrency(item.totalCharge)}`,
      margin,
      y
    );
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`   GFE Status: ${gfeTag}`, margin, y);
    y += 13;

    if (bench?.matchedBenchmark && bench.cashRangeLow !== undefined && bench.cashRangeHigh !== undefined) {
      doc.text(
        `   Typical Hospital Cash Range: ${formatCurrency(bench.cashRangeLow)} – ${formatCurrency(bench.cashRangeHigh)}  |  Medicare Reference: ${formatCurrency(bench.medicareRate ?? 0)}`,
        margin,
        y
      );
      y += 13;
    }
    if (flags.length > 0) {
      for (const flag of flags) {
        addWrappedText(
          `   • [${flag.confidence} Confidence] ${flag.title}: ${flag.explanationPlainEnglish}`,
          9.2,
          false,
          13
        );
      }
    }
    y += 8;
  });

  // Page 3: Statutory Attachment, State Scope Disclaimer & Attestation Checklist
  doc.addPage();
  y = 56;
  addWrappedText('STATUTORY PPDR CHECKLIST (45 CFR § 149.620) & ATTESTATION', 12, true, 18);
  y += 6;
  addWrappedText(
    'IMPORTANT: To avoid rejection by HHS, attach readable copies of BOTH your itemized bill and your original Good Faith Estimate when submitting via cms.gov/nosurprises:',
    10,
    false,
    15
  );
  y += 10;

  const checklistItems = [
    `[${assessment.hasReadableBillCopy ? 'X' : ' '}] Readable copy / scan of the itemized medical bill (showing CPT/HCPCS codes & dates).`,
    `[${assessment.hasReadableGfeCopy ? 'X' : ' '}] Readable copy / scan of the original written Good Faith Estimate (GFE).`,
    `[${assessment.serviceState ? 'X' : ' '}] State where service was provided (${assessment.serviceState || 'Required'}).`,
    `[${assessment.providerName && assessment.providerAddress ? 'X' : ' '}] Provider contact details (name, mailing address, phone, and email if available).`,
    `[X] Preferred communication method recorded (${formatCommPreference(assessment.communicationPreference)}).`,
    '[ ] Verification that today is within 120 calendar days of receiving the initial bill.',
    '[ ] Payment method for the $25 federal administrative fee (refunded if the dispute decides in your favor).',
  ];

  for (const line of checklistItems) {
    addWrappedText(line, 10, false, 18);
  }

  y += 12;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, margin + maxLineWidth, y);
  y += 16;

  addWrappedText("YOUR STATE'S APPLICABLE RULES & SCOPE DISCLAIMER", 10.5, true, 15);
  addWrappedText(
    'This dispute notice is prepared under the federal No Surprises Act Patient-Provider Dispute Resolution (PPDR) process, which applies to uninsured and self-pay patients nationwide.',
    9.5,
    false,
    14
  );
  if (stateConfig) {
    y += 4;
    addWrappedText(
      `State of Service (${stateConfig.stateName} / ${stateConfig.stateCode}): ${stateConfig.stateSpecificNote}`,
      9.5,
      false,
      14
    );
    addWrappedText(
      `State Consumer Contact: ${stateConfig.stateInsuranceDeptName} — ${stateConfig.stateInsuranceDeptUrl}`,
      9.5,
      false,
      14
    );
  }

  y += 14;
  doc.line(margin, y, margin + maxLineWidth, y);
  y += 18;

  addWrappedText('ATTESTATION STATEMENT', 10.5, true, 15);
  addWrappedText(
    'I certify that the information provided in this dispute notice is true and accurate to the best of my knowledge, that I was uninsured or self-pay for the listed services, and that I am submitting this request in good faith.',
    10,
    false,
    15
  );
  y += 28;
  addWrappedText('Signature: ________________________________________     Date: ___________________', 10, false, 16);

  const safeDate = new Date().toISOString().slice(0, 10);
  doc.save(`Bill-Right-Dispute-Packet-${safeDate}.pdf`);
}

/**
 * PATH B (Insured Patients):
 * Generates one of three client-side PDF appeal/complaint documents via jsPDF:
 *  - 'internal_appeal': Formal Internal Appeal Letter to Insurer (ACA / ERISA 29 CFR § 2560.503-1)
 *  - 'nsa_balance_billing': No Surprises Act Out-of-Network Balance-Billing Complaint (42 U.S.C. § 300gg-111)
 *  - 'external_review': Independent External Review Request Template (45 CFR § 147.136 IRO)
 */
export function generateInsuredAppealPdf(params: {
  letterType: InsuredLetterType;
  appeal: InsuredAppealAssessment;
  planDetails: InsurancePlanDetails;
  flags: InsuredAuditFlag[];
  totalBilled: number;
  totalEobOwes: number;
}): void {
  const { letterType, appeal, planDetails, flags, totalBilled, totalEobOwes } = params;
  const stateConfig = getStateRuleConfig(appeal.serviceState);

  const selectedFlags =
    appeal.selectedFlagIds.length > 0
      ? flags.filter((f) => appeal.selectedFlagIds.includes(f.id))
      : flags;

  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const margin = 52;
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxLineWidth = pageWidth - margin * 2;
  let y = 56;

  const addWrappedText = (text: string, fontSize = 10.5, isBold = false, lineHeight = 15) => {
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(text, maxLineWidth) as string[];
    for (const line of lines) {
      if (y > 730) {
        doc.addPage();
        y = 56;
      }
      doc.text(line, margin, y);
      y += lineHeight;
    }
  };

  const titleByType: Record<InsuredLetterType, string> = {
    internal_appeal: 'FORMAL INTERNAL APPEAL OF CLAIM DETERMINATION (ACA / ERISA)',
    nsa_balance_billing: 'NO SURPRISES ACT OUT-OF-NETWORK BALANCE-BILLING COMPLAINT',
    external_review: 'REQUEST FOR INDEPENDENT EXTERNAL REVIEW (45 CFR § 147.136)',
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(titleByType[letterType], margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 90, 105);
  doc.text(
    `Prepared on ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}  |  Generated locally in browser via Bill Right (Not legal advice)`,
    margin,
    y
  );
  doc.setTextColor(15, 23, 42);
  y += 22;

  addWrappedText('FROM (PLAN MEMBER / PATIENT):', 10, true, 14);
  addWrappedText(
    `${appeal.patientName || '[PATIENT FULL NAME]'}\n${appeal.patientAddress || '[PATIENT STREET ADDRESS, CITY, STATE, ZIP]'}\nPhone: ${appeal.patientPhone || '[PHONE NUMBER]'}  |  Email: ${appeal.patientEmail || '[EMAIL ADDRESS]'}`,
    10,
    false,
    14
  );
  y += 10;

  const recipientLabel =
    letterType === 'nsa_balance_billing'
      ? 'TO (PROVIDER BILLING DEPT & CMS NO SURPRISES HELP DESK):'
      : 'TO (HEALTH PLAN APPEALS & GRIEVANCES DEPARTMENT):';
  addWrappedText(recipientLabel, 10, true, 14);
  if (letterType === 'nsa_balance_billing') {
    addWrappedText(
      `${appeal.providerName || '[PROVIDER / FACILITY NAME]'}\n${appeal.providerAddress || '[PROVIDER BILLING ADDRESS]'}\nCopy to: CMS No Surprises Help Desk (cms.gov/nosurprises | 1-800-985-3059) & ${appeal.insurerName || '[HEALTH PLAN NAME]'}`,
      10,
      false,
      14
    );
  } else {
    addWrappedText(
      `${appeal.insurerName || '[HEALTH INSURANCE PLAN NAME]'}\n${appeal.insurerAppealsAddress || '[INSURER APPEALS MAILING ADDRESS — CHECK BACK OF EOB]'}\nProvider: ${appeal.providerName || '[PROVIDER / FACILITY NAME]'}`,
      10,
      false,
      14
    );
  }
  y += 12;

  // Plan & Claim Reference Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, maxLineWidth, 84, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Member ID: ${appeal.memberId || '[MEMBER ID]'}`, margin + 12, y + 18);
  doc.text(`Group #: ${appeal.groupNumber || '[GROUP NUMBER]'}`, margin + 195, y + 18);
  doc.text(`Claim #: ${appeal.claimNumber || '[CLAIM NUMBER]'}`, margin + 370, y + 18);
  doc.text(`Plan Type: ${planDetails.planType} (${appeal.planName || '[PLAN NAME]'})`, margin + 12, y + 38);
  doc.text(`Date of Service: ${appeal.dateOfService || '[DATE OF SERVICE]'}`, margin + 260, y + 38);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `EOB Date: ${appeal.eobDate || '[EOB DATE]'}  |  State of Service: ${appeal.serviceState || '[STATE]'}  |  Billed: ${formatCurrency(totalBilled)} vs. EOB Owes: ${formatCurrency(totalEobOwes)}`,
    margin + 12,
    y + 58
  );
  if (letterType === 'external_review') {
    doc.text(
      `Final Internal Adverse Determination Date: ${appeal.finalDenialDate || '[FINAL INTERNAL DENIAL DATE]'}`,
      margin + 12,
      y + 74
    );
  } else {
    doc.text(
      `Deductible Status: ${planDetails.deductibleStatus.replace('_', ' ')}  |  Coinsurance: ${planDetails.coinsurancePercent || '[XX]'}%`,
      margin + 12,
      y + 74
    );
  }
  y += 102;

  if (letterType === 'internal_appeal') {
    addWrappedText('Dear Appeals & Grievances Committee,', 10.5, false, 16);
    y += 4;
    addWrappedText(
      `I am formally appealing the benefit determination and patient cost-sharing assigned on my Explanation of Benefits (EOB) dated ${appeal.eobDate || '[EOB DATE]'} for Claim #${appeal.claimNumber || '[CLAIM NUMBER]'} (Date of Service: ${appeal.dateOfService || '[DATE OF SERVICE]'}, Provider: ${appeal.providerName || '[PROVIDER NAME]'}).`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `Under the Affordable Care Act (45 CFR § 147.136), ERISA (29 CFR § 2560.503-1, where applicable), and the terms of my ${planDetails.planType} plan (${appeal.planName || '[PLAN POLICY / SUMMARY PLAN DESCRIPTION]'}), I have the right to a full and fair internal review of denied claims, improper cost-sharing on ACA-covered preventive services, unbundled or duplicate billing codes, and provider charges that exceed my EOB patient responsibility.`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `Please reprocess this claim, adjust my patient responsibility to match the correct in-network / preventive benefit terms, and send me written copies of all plan provisions, clinical criteria, and fee schedules relied upon if any portion of this appeal is not approved in full.`,
      10.5,
      false,
      15
    );
  } else if (letterType === 'nsa_balance_billing') {
    addWrappedText('Dear Billing Department & CMS No Surprises Act Review Team,', 10.5, false, 16);
    y += 4;
    addWrappedText(
      `I am submitting this formal complaint and dispute regarding prohibited out-of-network balance billing for medical services rendered on ${appeal.dateOfService || '[DATE OF SERVICE]'} in ${appeal.serviceState || '[STATE]'} (Claim #${appeal.claimNumber || '[CLAIM NUMBER]'}).`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `Under the federal No Surprises Act (42 U.S.C. § 300gg-111; 45 CFR Part 149), out-of-network providers are strictly prohibited from balance billing patients above in-network cost-sharing amounts for emergency services or non-emergency ancillary services (such as anesthesia, radiology, pathology, or assistant surgeons) provided at an in-network hospital or ambulatory surgery center without valid advance notice and written consent.`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `My insurer's EOB shows a patient responsibility of ${formatCurrency(totalEobOwes)}, yet the provider statement demands ${formatCurrency(totalBilled)}. I request immediate adjustment of my balance to the in-network cost-sharing amount and an immediate pause on all collection activity.`,
      10.5,
      false,
      15
    );
  } else {
    addWrappedText('Dear Independent Review Organization (IRO) & External Review Coordinator,', 10.5, false, 16);
    y += 4;
    addWrappedText(
      `Having exhausted my health plan's internal appeal process (Final Internal Adverse Determination dated ${appeal.finalDenialDate || '[FINAL INTERNAL DENIAL DATE]'}), I am formally requesting an Independent External Review under the Affordable Care Act (45 CFR § 147.136) and applicable state external review laws within the 4-month statutory filing window.`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `This request concerns Claim #${appeal.claimNumber || '[CLAIM NUMBER]'} for services on ${appeal.dateOfService || '[DATE OF SERVICE]'} by ${appeal.providerName || '[PROVIDER NAME]'}. The plan's denial or cost-sharing determination failed to properly apply plan coverage terms, ACA preventive-care protections, or No Surprises Act cost-sharing rules as detailed in Schedule A below.`,
      10.5,
      false,
      15
    );
    y += 6;
    addWrappedText(
      `Enclosed are copies of my original EOB, provider bill, initial internal appeal, the plan's final internal denial notice, and supporting clinical notes from my treating provider. I request a binding external review decision reversing the adverse determination.`,
      10.5,
      false,
      15
    );
  }

  if (appeal.additionalContext.trim()) {
    y += 6;
    addWrappedText(`Additional Member Context: ${appeal.additionalContext.trim()}`, 10.5, false, 15);
  }

  y += 18;
  addWrappedText('Sincerely,', 10.5, false, 18);
  addWrappedText(appeal.patientName || '[PATIENT SIGNATURE]', 10.5, true, 16);

  // Page 2: Schedule A of Flagged Bill vs. EOB Errors
  doc.addPage();
  y = 56;
  addWrappedText('SCHEDULE A: FLAGGED BILL VS. EOB DISCREPANCIES', 12, true, 18);
  y += 6;

  if (selectedFlags.length === 0) {
    addWrappedText('No individual line-item flags were selected; please attach your itemized bill and EOB with highlighted discrepancies.', 10, false, 15);
  } else {
    selectedFlags.forEach((flag, idx) => {
      if (y > 680) {
        doc.addPage();
        y = 56;
      }
      addWrappedText(
        `${idx + 1}. ${flag.cptCode ? `[CPT ${flag.cptCode}] ` : ''}${flag.title} — Billed: ${formatCurrency(flag.billedAmount)}${flag.eobPatientOwes !== undefined ? ` | EOB Owes: ${formatCurrency(flag.eobPatientOwes)}` : ''}`,
        10,
        true,
        14
      );
      addWrappedText(`   Finding: ${flag.explanationPlainEnglish}`, 9.3, false, 13.5);
      addWrappedText(`   Requested Action: ${flag.recommendedAction}`, 9.3, false, 13.5);
      y += 8;
    });
  }

  // State Resource & Attachments Footer
  y += 12;
  if (y > 640) {
    doc.addPage();
    y = 56;
  }
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, margin + maxLineWidth, y);
  y += 16;
  addWrappedText('REQUIRED ENCLOSURES CHECKLIST & STATE RESOURCE', 10.5, true, 15);
  const enclosures = [
    '[ ] Copy of the Explanation of Benefits (EOB) showing claim number & denial/reason codes.',
    '[ ] Copy of the itemized medical bill with 5-digit CPT/HCPCS codes.',
    '[ ] Doctor’s visit summary or letter of medical necessity (especially for CO-50 / preventive disputes).',
    ...(letterType === 'external_review'
      ? ['[ ] Copy of your plan’s Final Internal Adverse Determination letter.']
      : []),
  ];
  for (const line of enclosures) {
    addWrappedText(line, 9.5, false, 15);
  }
  if (stateConfig) {
    y += 6;
    addWrappedText(
      `State Resource (${stateConfig.stateName}): ${stateConfig.stateInsuranceDeptName} (${stateConfig.stateInsuranceDeptUrl}) — ${stateConfig.stateSpecificNote}`,
      9.2,
      false,
      13.5
    );
  }

  const safeDate = new Date().toISOString().slice(0, 10);
  const slug =
    letterType === 'internal_appeal'
      ? 'Internal-Appeal'
      : letterType === 'nsa_balance_billing'
      ? 'NSA-Balance-Billing-Complaint'
      : 'External-Review-Request';
  doc.save(`Bill-Right-${slug}-${safeDate}.pdf`);
}
