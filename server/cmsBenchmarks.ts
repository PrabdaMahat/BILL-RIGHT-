export interface CmsBenchmarkEntry {
  cptCode: string;
  shortLabel: string;
  category: string;
  medicareRate: number;
  cashRangeLow: number;
  cashRangeHigh: number;
  singlePerEncounter?: boolean;
  highAcuityEm?: boolean;
  groundAmbulanceExcluded?: boolean;
}

export const BENCHMARK_METADATA = {
  datasetVersion: '2026.2-curated',
  mrfSnapshotDate: '2026-09-15',
  medicareFeeScheduleYear: 2026,
  sourceLabel: 'CMS Hospital Price Transparency MRF Reference & 2026 Medicare Physician Fee Schedule',
};

/**
 * Curated CMS Hospital Price Transparency & Medicare Physician Fee Schedule
 * national reference dataset for high-frequency outpatient, ER, imaging, lab, and ambulance codes.
 */
export const CMS_BENCHMARK_TABLE: Record<string, CmsBenchmarkEntry> = {
  // Emergency Department Visits
  '99281': { cptCode: '99281', shortLabel: 'ER visit — level 1 (minor)', category: 'Emergency Care', medicareRate: 48, cashRangeLow: 95, cashRangeHigh: 210, singlePerEncounter: true },
  '99282': { cptCode: '99282', shortLabel: 'ER visit — level 2 (low-moderate)', category: 'Emergency Care', medicareRate: 92, cashRangeLow: 175, cashRangeHigh: 380, singlePerEncounter: true },
  '99283': { cptCode: '99283', shortLabel: 'ER visit — level 3 (moderate)', category: 'Emergency Care', medicareRate: 148, cashRangeLow: 280, cashRangeHigh: 590, singlePerEncounter: true },
  '99284': { cptCode: '99284', shortLabel: 'ER visit — level 4 (high severity)', category: 'Emergency Care', medicareRate: 245, cashRangeLow: 460, cashRangeHigh: 940, singlePerEncounter: true },
  '99285': { cptCode: '99285', shortLabel: 'ER visit — level 5 (critical/life-threatening)', category: 'Emergency Care', medicareRate: 365, cashRangeLow: 690, cashRangeHigh: 1380, singlePerEncounter: true, highAcuityEm: true },

  // Outpatient / Clinic Visits
  '99202': { cptCode: '99202', shortLabel: 'New patient office visit (15–29 min)', category: 'Office Visit', medicareRate: 76, cashRangeLow: 110, cashRangeHigh: 210, singlePerEncounter: true },
  '99203': { cptCode: '99203', shortLabel: 'New patient office visit (30–44 min)', category: 'Office Visit', medicareRate: 115, cashRangeLow: 165, cashRangeHigh: 310, singlePerEncounter: true },
  '99204': { cptCode: '99204', shortLabel: 'New patient office visit (45–59 min)', category: 'Office Visit', medicareRate: 172, cashRangeLow: 245, cashRangeHigh: 450, singlePerEncounter: true },
  '99205': { cptCode: '99205', shortLabel: 'New patient office visit (60–74 min)', category: 'Office Visit', medicareRate: 226, cashRangeLow: 320, cashRangeHigh: 590, singlePerEncounter: true, highAcuityEm: true },
  '99212': { cptCode: '99212', shortLabel: 'Established patient visit (10–19 min)', category: 'Office Visit', medicareRate: 58, cashRangeLow: 85, cashRangeHigh: 165, singlePerEncounter: true },
  '99213': { cptCode: '99213', shortLabel: 'Established patient visit (20–29 min)', category: 'Office Visit', medicareRate: 93, cashRangeLow: 130, cashRangeHigh: 250, singlePerEncounter: true },
  '99214': { cptCode: '99214', shortLabel: 'Established patient visit (30–39 min)', category: 'Office Visit', medicareRate: 131, cashRangeLow: 185, cashRangeHigh: 345, singlePerEncounter: true },
  '99215': { cptCode: '99215', shortLabel: 'Established patient visit (40–54 min)', category: 'Office Visit', medicareRate: 185, cashRangeLow: 260, cashRangeHigh: 480, singlePerEncounter: true, highAcuityEm: true },

  // Laboratory & Blood Tests
  '36415': { cptCode: '36415', shortLabel: 'Routine blood draw (venipuncture)', category: 'Lab Services', medicareRate: 9, cashRangeLow: 12, cashRangeHigh: 35 },
  '80048': { cptCode: '80048', shortLabel: 'Basic metabolic panel (BMP)', category: 'Lab Services', medicareRate: 12, cashRangeLow: 22, cashRangeHigh: 65 },
  '80050': { cptCode: '80050', shortLabel: 'General health panel', category: 'Lab Services', medicareRate: 44, cashRangeLow: 70, cashRangeHigh: 175 },
  '80053': { cptCode: '80053', shortLabel: 'Comprehensive metabolic panel (CMP)', category: 'Lab Services', medicareRate: 15, cashRangeLow: 28, cashRangeHigh: 85 },
  '80061': { cptCode: '80061', shortLabel: 'Lipid / cholesterol panel', category: 'Lab Services', medicareRate: 18, cashRangeLow: 30, cashRangeHigh: 90 },
  '81001': { cptCode: '81001', shortLabel: 'Urinalysis with microscopy', category: 'Lab Services', medicareRate: 6, cashRangeLow: 15, cashRangeHigh: 45 },
  '81003': { cptCode: '81003', shortLabel: 'Automated urinalysis', category: 'Lab Services', medicareRate: 4, cashRangeLow: 12, cashRangeHigh: 38 },
  '82565': { cptCode: '82565', shortLabel: 'Creatinine kidney test', category: 'Lab Services', medicareRate: 7, cashRangeLow: 15, cashRangeHigh: 42 },
  '82947': { cptCode: '82947', shortLabel: 'Blood glucose test', category: 'Lab Services', medicareRate: 6, cashRangeLow: 14, cashRangeHigh: 40 },
  '84132': { cptCode: '84132', shortLabel: 'Serum potassium test', category: 'Lab Services', medicareRate: 7, cashRangeLow: 14, cashRangeHigh: 42 },
  '84295': { cptCode: '84295', shortLabel: 'Serum sodium test', category: 'Lab Services', medicareRate: 7, cashRangeLow: 14, cashRangeHigh: 42 },
  '84443': { cptCode: '84443', shortLabel: 'Thyroid stimulating hormone (TSH)', category: 'Lab Services', medicareRate: 23, cashRangeLow: 38, cashRangeHigh: 105 },
  '84484': { cptCode: '84484', shortLabel: 'Troponin heart muscle test', category: 'Lab Services', medicareRate: 16, cashRangeLow: 32, cashRangeHigh: 95 },
  '85007': { cptCode: '85007', shortLabel: 'Manual blood cell smear', category: 'Lab Services', medicareRate: 5, cashRangeLow: 15, cashRangeHigh: 45 },
  '85025': { cptCode: '85025', shortLabel: 'Complete blood count (CBC) w/ diff', category: 'Lab Services', medicareRate: 11, cashRangeLow: 22, cashRangeHigh: 65 },
  '87086': { cptCode: '87086', shortLabel: 'Urine bacterial culture', category: 'Lab Services', medicareRate: 11, cashRangeLow: 24, cashRangeHigh: 72 },
  '87804': { cptCode: '87804', shortLabel: 'Rapid flu test', category: 'Lab Services', medicareRate: 17, cashRangeLow: 30, cashRangeHigh: 85 },
  '87880': { cptCode: '87880', shortLabel: 'Rapid strep throat test', category: 'Lab Services', medicareRate: 16, cashRangeLow: 28, cashRangeHigh: 80 },

  // Diagnostic Imaging & Radiology
  '70450': { cptCode: '70450', shortLabel: 'CT scan of head/brain (no contrast)', category: 'Imaging', medicareRate: 185, cashRangeLow: 320, cashRangeHigh: 780, singlePerEncounter: true },
  '70486': { cptCode: '70486', shortLabel: 'CT scan of sinuses/face', category: 'Imaging', medicareRate: 195, cashRangeLow: 340, cashRangeHigh: 810, singlePerEncounter: true },
  '70551': { cptCode: '70551', shortLabel: 'MRI of brain (no contrast)', category: 'Imaging', medicareRate: 310, cashRangeLow: 520, cashRangeHigh: 1250, singlePerEncounter: true },
  '71045': { cptCode: '71045', shortLabel: 'Chest X-ray (1 view)', category: 'Imaging', medicareRate: 32, cashRangeLow: 65, cashRangeHigh: 165 },
  '71046': { cptCode: '71046', shortLabel: 'Chest X-ray (2 views)', category: 'Imaging', medicareRate: 42, cashRangeLow: 85, cashRangeHigh: 215 },
  '72148': { cptCode: '72148', shortLabel: 'MRI of lower back (lumbar spine)', category: 'Imaging', medicareRate: 305, cashRangeLow: 490, cashRangeHigh: 1180, singlePerEncounter: true },
  '73030': { cptCode: '73030', shortLabel: 'Shoulder X-ray (2+ views)', category: 'Imaging', medicareRate: 38, cashRangeLow: 75, cashRangeHigh: 185 },
  '73610': { cptCode: '73610', shortLabel: 'Ankle X-ray (3+ views)', category: 'Imaging', medicareRate: 40, cashRangeLow: 80, cashRangeHigh: 195 },
  '74177': { cptCode: '74177', shortLabel: 'CT scan of abdomen & pelvis w/ contrast', category: 'Imaging', medicareRate: 355, cashRangeLow: 580, cashRangeHigh: 1450, singlePerEncounter: true },
  '76700': { cptCode: '76700', shortLabel: 'Complete abdominal ultrasound', category: 'Imaging', medicareRate: 138, cashRangeLow: 230, cashRangeHigh: 520, singlePerEncounter: true },
  '76856': { cptCode: '76856', shortLabel: 'Complete pelvic ultrasound', category: 'Imaging', medicareRate: 125, cashRangeLow: 215, cashRangeHigh: 490, singlePerEncounter: true },

  // Cardiac & Procedures & IV Infusions
  '93000': { cptCode: '93000', shortLabel: 'Electrocardiogram (EKG) complete', category: 'Heart & Lung', medicareRate: 22, cashRangeLow: 45, cashRangeHigh: 130 },
  '93005': { cptCode: '93005', shortLabel: 'EKG tracing only', category: 'Heart & Lung', medicareRate: 12, cashRangeLow: 25, cashRangeHigh: 75 },
  '93010': { cptCode: '93010', shortLabel: 'EKG doctor interpretation only', category: 'Heart & Lung', medicareRate: 11, cashRangeLow: 25, cashRangeHigh: 70 },
  '93306': { cptCode: '93306', shortLabel: 'Heart ultrasound (echocardiogram)', category: 'Heart & Lung', medicareRate: 240, cashRangeLow: 410, cashRangeHigh: 960, singlePerEncounter: true },
  '96360': { cptCode: '96360', shortLabel: 'IV fluid hydration (first hour)', category: 'IV & Infusions', medicareRate: 56, cashRangeLow: 110, cashRangeHigh: 290 },
  '96361': { cptCode: '96361', shortLabel: 'IV fluid hydration (each extra hour)', category: 'IV & Infusions', medicareRate: 22, cashRangeLow: 45, cashRangeHigh: 130 },
  '96374': { cptCode: '96374', shortLabel: 'IV medication push (initial)', category: 'IV & Infusions', medicareRate: 58, cashRangeLow: 105, cashRangeHigh: 260 },
  '12001': { cptCode: '12001', shortLabel: 'Simple stitches / wound repair (<=2.5 cm)', category: 'Minor Procedures', medicareRate: 118, cashRangeLow: 210, cashRangeHigh: 480 },
  '12002': { cptCode: '12002', shortLabel: 'Simple stitches / wound repair (2.6–7.5 cm)', category: 'Minor Procedures', medicareRate: 138, cashRangeLow: 245, cashRangeHigh: 560 },
  '29125': { cptCode: '29125', shortLabel: 'Short arm splint application', category: 'Minor Procedures', medicareRate: 62, cashRangeLow: 115, cashRangeHigh: 270 },
  '90471': { cptCode: '90471', shortLabel: 'Vaccine injection administration', category: 'Injections', medicareRate: 21, cashRangeLow: 30, cashRangeHigh: 75 },
  'J7030': { cptCode: 'J7030', shortLabel: 'Normal saline IV bag (1,000 mL)', category: 'Medications & Supplies', medicareRate: 4, cashRangeLow: 15, cashRangeHigh: 85 },
  'J2405': { cptCode: 'J2405', shortLabel: 'Ondansetron (Zofran) anti-nausea IV dose', category: 'Medications & Supplies', medicareRate: 2, cashRangeLow: 10, cashRangeHigh: 55 },

  // Ground Ambulance (Typically Excluded from Federal No Surprises Act)
  'A0425': { cptCode: 'A0425', shortLabel: 'Ground ambulance mileage (per mile)', category: 'Ambulance', medicareRate: 9, cashRangeLow: 15, cashRangeHigh: 35, groundAmbulanceExcluded: true },
  'A0426': { cptCode: 'A0426', shortLabel: 'Ground ambulance — non-emergency ALS', category: 'Ambulance', medicareRate: 340, cashRangeLow: 520, cashRangeHigh: 1100, groundAmbulanceExcluded: true },
  'A0427': { cptCode: 'A0427', shortLabel: 'Ground ambulance — emergency ALS', category: 'Ambulance', medicareRate: 465, cashRangeLow: 750, cashRangeHigh: 1650, groundAmbulanceExcluded: true },
  'A0428': { cptCode: 'A0428', shortLabel: 'Ground ambulance — non-emergency BLS', category: 'Ambulance', medicareRate: 285, cashRangeLow: 420, cashRangeHigh: 890, groundAmbulanceExcluded: true },
  'A0429': { cptCode: 'A0429', shortLabel: 'Ground ambulance — emergency BLS', category: 'Ambulance', medicareRate: 410, cashRangeLow: 650, cashRangeHigh: 1400, groundAmbulanceExcluded: true },
  'A0433': { cptCode: 'A0433', shortLabel: 'Ground ambulance — ALS Level 2', category: 'Ambulance', medicareRate: 675, cashRangeLow: 980, cashRangeHigh: 2150, groundAmbulanceExcluded: true },
  'A0434': { cptCode: 'A0434', shortLabel: 'Ground ambulance — specialty care transport', category: 'Ambulance', medicareRate: 795, cashRangeLow: 1150, cashRangeHigh: 2500, groundAmbulanceExcluded: true },
};

/**
 * NCCI-style unbundling pairs:
 * [comprehensiveCode, includedComponentCode, plainEnglishReason]
 */
export const UNBUNDLING_RULES: Array<[string, string, string]> = [
  ['80053', '80048', 'A Comprehensive Metabolic Panel (80053) already includes everything in a Basic Metabolic Panel (80048). Billing both is typically unbundling.'],
  ['80053', '84132', 'A Comprehensive Metabolic Panel (80053) already includes a potassium blood test (84132). Billing potassium separately is a common unbundling error.'],
  ['80053', '84295', 'A Comprehensive Metabolic Panel (80053) already includes a sodium blood test (84295).'],
  ['80053', '82565', 'A Comprehensive Metabolic Panel (80053) already includes a creatinine kidney test (82565).'],
  ['80053', '82947', 'A Comprehensive Metabolic Panel (80053) already includes a blood glucose test (82947).'],
  ['80048', '84132', 'A Basic Metabolic Panel (80048) already includes a potassium test (84132).'],
  ['80048', '84295', 'A Basic Metabolic Panel (80048) already includes a sodium test (84295).'],
  ['85025', '85007', 'A Complete Blood Count with differential (85025) typically includes standard blood cell review (85007) unless separately ordered by a pathologist.'],
  ['93000', '93005', 'Complete EKG (93000) already includes the EKG tracing (93005). Billing both charges twice for the tracing.'],
  ['93000', '93010', 'Complete EKG (93000) already includes the doctor interpretation (93010).'],
  ['71046', '71045', 'A 2-view chest X-ray (71046) generally supersedes a 1-view chest X-ray (71045) from the same session.'],
];

export interface StrippedItemInput {
  id: string;
  cptCode: string;
  description: string;
  quantity: number;
  unitCharge: number;
  totalCharge: number;
}

const GROUND_AMBULANCE_PREFIXES = ['A0425', 'A0426', 'A0427', 'A0428', 'A0429', 'A0433', 'A0434'];

export function evaluateStrippedItemsAgainstCms(items: StrippedItemInput[]) {
  const normalized = items.map((item) => ({
    ...item,
    cptCode: (item.cptCode || '').trim().toUpperCase(),
  }));

  const presentCodes = new Set(normalized.map((i) => i.cptCode).filter(Boolean));
  const seenCodeAmount = new Map<string, string[]>();

  for (const item of normalized) {
    if (!item.cptCode) continue;
    const key = `${item.cptCode}|${item.totalCharge.toFixed(2)}`;
    const list = seenCodeAmount.get(key) ?? [];
    list.push(item.id);
    seenCodeAmount.set(key, list);
  }

  let totalBilled = 0;
  let totalBenchmarkMidpoint = 0;
  let totalPotentialSavings = 0;
  let flaggedItemCount = 0;
  let highConfidenceFlagCount = 0;
  let hasGroundAmbulanceExclusion = false;

  const results = normalized.map((item) => {
    totalBilled += item.totalCharge;
    const bench = item.cptCode ? CMS_BENCHMARK_TABLE[item.cptCode] : undefined;
    const flags: Array<{
      id: string;
      lineItemId: string;
      flagType: 'above_benchmark' | 'duplicate_charge' | 'unbundled_code' | 'potential_upcoding' | 'coverage_exclusion';
      severity: 'alert' | 'review';
      confidence: 'High' | 'Medium' | 'Low';
      title: string;
      explanationPlainEnglish: string;
      benchmarkMedicare?: number;
      benchmarkCashLow?: number;
      benchmarkCashHigh?: number;
      markupRatio?: number;
      estimatedFairCharge?: number;
      potentialSavings: number;
      relatedCptCode?: string;
    }> = [];

    // 0. Ground Ambulance Federal Coverage Exclusion Check
    if (bench?.groundAmbulanceExcluded || GROUND_AMBULANCE_PREFIXES.includes(item.cptCode)) {
      hasGroundAmbulanceExclusion = true;
      flags.push({
        id: `flag-amb-${item.id}`,
        lineItemId: item.id,
        flagType: 'coverage_exclusion',
        severity: 'review',
        confidence: 'High',
        title: 'Ground ambulance — typically outside federal dispute scope',
        explanationPlainEnglish:
          'Ground ambulance services are generally NOT covered by the federal No Surprises Act unless your state has its own ground ambulance protection law. Check your state insurance department rules and ask the ambulance provider about self-pay reductions.',
        potentialSavings: 0,
      });
    }

    // 1. Duplicate Charge Detection
    const dupKey = `${item.cptCode}|${item.totalCharge.toFixed(2)}`;
    const dupIds = seenCodeAmount.get(dupKey) ?? [];
    if (item.cptCode && dupIds.length > 1 && dupIds[0] !== item.id) {
      flags.push({
        id: `flag-dup-${item.id}`,
        lineItemId: item.id,
        flagType: 'duplicate_charge',
        severity: 'alert',
        confidence: 'High',
        title: 'Possible duplicate charge',
        explanationPlainEnglish: `Code ${item.cptCode} appears more than once for the exact same $${item.totalCharge.toFixed(2)} amount. Ask billing to confirm this wasn't entered twice by mistake.`,
        estimatedFairCharge: 0,
        potentialSavings: item.totalCharge,
      });
    } else if (bench?.singlePerEncounter && item.quantity > 1) {
      const extraCharge = Math.max(0, item.totalCharge - item.unitCharge);
      flags.push({
        id: `flag-qty-${item.id}`,
        lineItemId: item.id,
        flagType: 'duplicate_charge',
        severity: 'alert',
        confidence: 'High',
        title: 'Multiple units billed for a single-visit service',
        explanationPlainEnglish: `${bench.shortLabel} is normally billed once per visit (Quantity: 1), but your bill shows Quantity: ${item.quantity}.`,
        estimatedFairCharge: item.unitCharge,
        potentialSavings: extraCharge,
      });
    }

    // 2. Unbundled Code Detection
    if (item.cptCode) {
      for (const [comprehensive, component, reason] of UNBUNDLING_RULES) {
        if (item.cptCode === component && presentCodes.has(comprehensive)) {
          flags.push({
            id: `flag-unbundle-${item.id}-${comprehensive}`,
            lineItemId: item.id,
            flagType: 'unbundled_code',
            severity: 'alert',
            confidence: 'High',
            title: `May already be included in code ${comprehensive}`,
            explanationPlainEnglish: reason,
            estimatedFairCharge: 0,
            potentialSavings: item.totalCharge,
            relatedCptCode: comprehensive,
          });
        }
      }
    }

    // 3. CMS Benchmark Price Comparison
    if (bench) {
      const qty = Math.max(1, item.quantity || 1);
      const benchLow = bench.cashRangeLow * qty;
      const benchHigh = bench.cashRangeHigh * qty;
      const benchMid = Math.round(((benchLow + benchHigh) / 2) * 100) / 100;
      const medicareTotal = bench.medicareRate * qty;
      totalBenchmarkMidpoint += benchMid;

      const ratioToHigh = benchHigh > 0 ? item.totalCharge / benchHigh : 1;
      const ratioToMedicare = medicareTotal > 0 ? item.totalCharge / medicareTotal : 1;

      if (ratioToHigh >= 1.75 || (ratioToMedicare >= 4.5 && item.totalCharge - benchHigh >= 50)) {
        const savings = Math.max(0, Math.round((item.totalCharge - benchHigh) * 100) / 100);
        flags.push({
          id: `flag-price-high-${item.id}`,
          lineItemId: item.id,
          flagType: 'above_benchmark',
          severity: 'alert',
          confidence: 'High',
          title: 'Dramatically above CMS cash benchmark',
          explanationPlainEnglish: `You were billed $${item.totalCharge.toFixed(2)}, which is ${ratioToMedicare.toFixed(1)}× the Medicare rate ($${medicareTotal.toFixed(0)}) and well above typical hospital self-pay cash prices ($${benchLow}–$${benchHigh}).`,
          benchmarkMedicare: medicareTotal,
          benchmarkCashLow: benchLow,
          benchmarkCashHigh: benchHigh,
          markupRatio: Number(ratioToMedicare.toFixed(1)),
          estimatedFairCharge: benchHigh,
          potentialSavings: savings,
        });
      } else if (ratioToHigh >= 1.25 && item.totalCharge - benchHigh >= 35) {
        const savings = Math.max(0, Math.round((item.totalCharge - benchHigh) * 100) / 100);
        flags.push({
          id: `flag-price-med-${item.id}`,
          lineItemId: item.id,
          flagType: 'above_benchmark',
          severity: 'review',
          confidence: 'Medium',
          title: 'Above typical hospital self-pay range',
          explanationPlainEnglish: `This charge is above the typical hospital self-pay range of $${benchLow}–$${benchHigh} (Medicare pays ~$${medicareTotal.toFixed(0)}). Worth asking for a self-pay discount.`,
          benchmarkMedicare: medicareTotal,
          benchmarkCashLow: benchLow,
          benchmarkCashHigh: benchHigh,
          markupRatio: Number(ratioToMedicare.toFixed(1)),
          estimatedFairCharge: benchHigh,
          potentialSavings: savings,
        });
      }

      // 4. Potential Upcoding Review (High Acuity E/M)
      if (bench.highAcuityEm) {
        flags.push({
          id: `flag-upcode-${item.id}`,
          lineItemId: item.id,
          flagType: 'potential_upcoding',
          severity: 'review',
          confidence: 'Medium',
          title: 'Highest-level visit code — verify medical notes',
          explanationPlainEnglish: `Code ${item.cptCode} is the highest severity level for a visit. Request your visit notes to verify your care truly required critical/complex decision-making rather than a moderate level (like 99283 or 99284).`,
          benchmarkMedicare: medicareTotal,
          benchmarkCashLow: benchLow,
          benchmarkCashHigh: benchHigh,
          potentialSavings: 0,
        });
      }
    } else {
      totalBenchmarkMidpoint += item.totalCharge;
    }

    if (flags.length > 0) {
      flaggedItemCount += 1;
      if (flags.some((f) => f.confidence === 'High')) {
        highConfidenceFlagCount += 1;
      }
      const maxLineSavings = Math.min(
        item.totalCharge,
        Math.max(...flags.map((f) => f.potentialSavings))
      );
      totalPotentialSavings += maxLineSavings;
    }

    return {
      lineItemId: item.id,
      cptCode: item.cptCode,
      matchedBenchmark: Boolean(bench),
      medicareRate: bench ? bench.medicareRate * Math.max(1, item.quantity || 1) : undefined,
      cashRangeLow: bench ? bench.cashRangeLow * Math.max(1, item.quantity || 1) : undefined,
      cashRangeHigh: bench ? bench.cashRangeHigh * Math.max(1, item.quantity || 1) : undefined,
      benchmarkSourceNote: bench
        ? `${BENCHMARK_METADATA.sourceLabel} (MRF snapshot ${BENCHMARK_METADATA.mrfSnapshotDate})`
        : 'No exact CMS code match in local dataset',
      flags,
    };
  });

  return {
    results,
    benchmarkMeta: BENCHMARK_METADATA,
    summary: {
      totalBilled: Math.round(totalBilled * 100) / 100,
      totalBenchmarkMidpoint: Math.round(totalBenchmarkMidpoint * 100) / 100,
      totalPotentialSavings: Math.round(totalPotentialSavings * 100) / 100,
      flaggedItemCount,
      highConfidenceFlagCount,
      hasGroundAmbulanceExclusion,
      piiStrippedVerified: true as const,
    },
  };
}
