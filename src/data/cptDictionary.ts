import type { EobLineItem, InsurancePlanDetails, LineItem } from '../types/bill';

export interface PlainEnglishCptInfo {
  cptCode: string;
  plainTitle: string;
  plainExplanation: string;
  category: string;
  isPreventiveCode?: boolean;
  isFacilityFeeCode?: boolean;
}

/**
 * Local static plain-English CPT/HCPCS dictionary (6th-8th grade reading level).
 * Runs 100% in the browser without sending data anywhere.
 */
export const LOCAL_CPT_DICTIONARY: Record<string, PlainEnglishCptInfo> = {
  // Emergency Department Visits
  '99281': {
    cptCode: '99281',
    plainTitle: 'Minor emergency room visit',
    plainExplanation: 'A quick ER checkup for a simple problem that did not need complex tests or treatment.',
    category: 'Emergency Care',
  },
  '99282': {
    cptCode: '99282',
    plainTitle: 'Low-to-moderate emergency room visit',
    plainExplanation: 'An ER visit for a straightforward problem, usually with a short exam and basic care.',
    category: 'Emergency Care',
  },
  '99283': {
    cptCode: '99283',
    plainTitle: 'Moderate emergency room visit',
    plainExplanation: 'A standard ER visit for an urgent issue like a sprain, fever, or cut needing stitches.',
    category: 'Emergency Care',
  },
  '99284': {
    cptCode: '99284',
    plainTitle: 'High-level emergency room visit',
    plainExplanation: 'A detailed ER visit for a serious symptom like chest pain, bad stomach pain, or a head bump.',
    category: 'Emergency Care',
  },
  '99285': {
    cptCode: '99285',
    plainTitle: 'Critical emergency room visit (highest level)',
    plainExplanation: 'The highest ER billing tier, meant for life-threatening or very complex emergencies.',
    category: 'Emergency Care',
  },

  // Office Visits & Facility Fees
  '99202': {
    cptCode: '99202',
    plainTitle: 'New patient clinic visit (short)',
    plainExplanation: 'Your first visit with a doctor or clinic lasting about 15–29 minutes for a simple issue.',
    category: 'Office Visit',
  },
  '99203': {
    cptCode: '99203',
    plainTitle: 'New patient clinic visit (standard)',
    plainExplanation: 'Your first visit with a doctor lasting about 30–44 minutes for a moderate health concern.',
    category: 'Office Visit',
  },
  '99204': {
    cptCode: '99204',
    plainTitle: 'New patient clinic visit (detailed)',
    plainExplanation: 'A longer first doctor visit (45–59 minutes) covering multiple symptoms or test reviews.',
    category: 'Office Visit',
  },
  '99205': {
    cptCode: '99205',
    plainTitle: 'New patient clinic visit (highest level)',
    plainExplanation: 'A 60+ minute first visit for complex medical problems requiring major decisions.',
    category: 'Office Visit',
  },
  '99212': {
    cptCode: '99212',
    plainTitle: 'Follow-up clinic visit (brief)',
    plainExplanation: 'A short check-in visit (10–19 minutes) with a clinic you have been to before.',
    category: 'Office Visit',
  },
  '99213': {
    cptCode: '99213',
    plainTitle: 'Follow-up clinic visit (standard)',
    plainExplanation: 'A routine 20–29 minute appointment with a doctor you have seen within the last 3 years.',
    category: 'Office Visit',
  },
  '99214': {
    cptCode: '99214',
    plainTitle: 'Follow-up clinic visit (detailed)',
    plainExplanation: 'A 30–39 minute follow-up visit covering a worsening issue or prescription changes.',
    category: 'Office Visit',
  },
  '99215': {
    cptCode: '99215',
    plainTitle: 'Follow-up clinic visit (highest level)',
    plainExplanation: 'The longest follow-up clinic visit tier (40–54 minutes) for severe or complex conditions.',
    category: 'Office Visit',
  },
  'G0463': {
    cptCode: 'G0463',
    plainTitle: 'Hospital outpatient clinic facility fee',
    plainExplanation: 'An extra building/overhead fee charged just because the doctor’s office is owned by a hospital system.',
    category: 'Facility Fee',
    isFacilityFeeCode: true,
  },

  // Preventive Care Codes (ACA $0 in-network cost-sharing)
  '99385': {
    cptCode: '99385',
    plainTitle: 'Annual preventive physical (new patient, age 18–39)',
    plainExplanation: 'A routine yearly checkup for a new adult patient. Under the ACA, in-network preventive visits are typically $0 out of pocket.',
    category: 'Preventive Care',
    isPreventiveCode: true,
  },
  '99386': {
    cptCode: '99386',
    plainTitle: 'Annual preventive physical (new patient, age 40–64)',
    plainExplanation: 'A routine yearly checkup for a new adult patient age 40–64. Typically $0 cost-sharing in-network under ACA rules.',
    category: 'Preventive Care',
    isPreventiveCode: true,
  },
  '99395': {
    cptCode: '99395',
    plainTitle: 'Annual preventive physical (established, age 18–39)',
    plainExplanation: 'A routine yearly checkup with your regular doctor. Typically $0 out of pocket in-network under ACA preventive rules.',
    category: 'Preventive Care',
    isPreventiveCode: true,
  },
  '99396': {
    cptCode: '99396',
    plainTitle: 'Annual preventive physical (established, age 40–64)',
    plainExplanation: 'A routine yearly wellness exam with your regular doctor. In-network preventive exams are usually covered at 100% ($0 copay).',
    category: 'Preventive Care',
    isPreventiveCode: true,
  },
  'G0438': {
    cptCode: 'G0438',
    plainTitle: 'Initial annual wellness visit',
    plainExplanation: 'A preventive wellness checkup focused on health screening and prevention planning.',
    category: 'Preventive Care',
    isPreventiveCode: true,
  },
  'G0439': {
    cptCode: 'G0439',
    plainTitle: 'Subsequent annual wellness visit',
    plainExplanation: 'A yearly follow-up preventive wellness checkup.',
    category: 'Preventive Care',
    isPreventiveCode: true,
  },
  '77067': {
    cptCode: '77067',
    plainTitle: 'Preventive screening mammogram (both sides)',
    plainExplanation: 'A routine breast cancer screening X-ray, typically covered at $0 in-network under ACA preventive benefits.',
    category: 'Preventive Care',
    isPreventiveCode: true,
  },
  '45378': {
    cptCode: '45378',
    plainTitle: 'Screening colonoscopy',
    plainExplanation: 'A routine colon cancer screening exam. When performed as preventive screening in-network, ACA plans typically cover it at $0.',
    category: 'Preventive Care',
    isPreventiveCode: true,
  },

  // Anesthesiology (frequent OON balance-billing source)
  '00812': {
    cptCode: '00812',
    plainTitle: 'Anesthesia for screening colonoscopy',
    plainExplanation: 'Sedation medicine and monitoring by an anesthesiologist during a screening colonoscopy.',
    category: 'Anesthesia',
    isPreventiveCode: true,
  },
  '01999': {
    cptCode: '01999',
    plainTitle: 'Anesthesia service',
    plainExplanation: 'Pain control and sedation services provided by an anesthesia specialist at a hospital or surgery center.',
    category: 'Anesthesia',
  },

  // Laboratory & Blood Tests
  '36415': {
    cptCode: '36415',
    plainTitle: 'Routine blood draw',
    plainExplanation: 'Drawing blood from a vein in your arm so lab tests can be run.',
    category: 'Lab Services',
  },
  '80048': {
    cptCode: '80048',
    plainTitle: 'Basic blood chemistry panel (BMP)',
    plainExplanation: 'A common blood test checking 8 basic numbers: blood sugar, calcium, kidneys, and salts.',
    category: 'Lab Services',
  },
  '80050': {
    cptCode: '80050',
    plainTitle: 'General health blood panel',
    plainExplanation: 'A bundle of routine blood tests checking blood cells, thyroid, kidneys, and liver together.',
    category: 'Lab Services',
  },
  '80053': {
    cptCode: '80053',
    plainTitle: 'Comprehensive metabolic panel (CMP)',
    plainExplanation: 'A standard 14-part blood test checking your liver, kidneys, blood sugar, and electrolytes.',
    category: 'Lab Services',
  },
  '80061': {
    cptCode: '80061',
    plainTitle: 'Cholesterol & fat blood test (Lipid panel)',
    plainExplanation: 'A blood test measuring good cholesterol (HDL), bad cholesterol (LDL), and triglycerides. Often preventive when part of a routine physical.',
    category: 'Lab Services',
    isPreventiveCode: true,
  },
  '81001': {
    cptCode: '81001',
    plainTitle: 'Urine test with microscope check',
    plainExplanation: 'A urine test checked both by a strip and under a microscope for infection or kidney issues.',
    category: 'Lab Services',
  },
  '81003': {
    cptCode: '81003',
    plainTitle: 'Basic automated urine test',
    plainExplanation: 'A quick dipstick machine test of your urine for sugar, protein, or signs of infection.',
    category: 'Lab Services',
  },
  '82565': {
    cptCode: '82565',
    plainTitle: 'Creatinine kidney blood test',
    plainExplanation: 'Checks a single kidney waste marker (already included inside a CMP or BMP blood panel).',
    category: 'Lab Services',
  },
  '82947': {
    cptCode: '82947',
    plainTitle: 'Blood sugar (glucose) test',
    plainExplanation: 'Measures blood sugar level (already included inside a CMP or BMP blood panel).',
    category: 'Lab Services',
  },
  '84132': {
    cptCode: '84132',
    plainTitle: 'Potassium blood test',
    plainExplanation: 'Checks blood potassium level (already included inside a CMP or BMP blood panel).',
    category: 'Lab Services',
  },
  '84295': {
    cptCode: '84295',
    plainTitle: 'Sodium blood test',
    plainExplanation: 'Checks blood sodium level (already included inside a CMP or BMP blood panel).',
    category: 'Lab Services',
  },
  '84443': {
    cptCode: '84443',
    plainTitle: 'Thyroid hormone test (TSH)',
    plainExplanation: 'A blood test checking if your thyroid gland is working too fast or too slow.',
    category: 'Lab Services',
  },
  '84484': {
    cptCode: '84484',
    plainTitle: 'Heart muscle check (Troponin test)',
    plainExplanation: 'A blood test looking for a protein released if the heart muscle has been stressed or injured.',
    category: 'Lab Services',
  },
  '85007': {
    cptCode: '85007',
    plainTitle: 'Manual blood cell count under microscope',
    plainExplanation: 'Looking at blood cells under a microscope (often already part of a complete blood count).',
    category: 'Lab Services',
  },
  '85025': {
    cptCode: '85025',
    plainTitle: 'Complete blood count (CBC)',
    plainExplanation: 'A standard blood test counting red blood cells, white blood cells, and platelets.',
    category: 'Lab Services',
  },
  '87086': {
    cptCode: '87086',
    plainTitle: 'Urine bacteria culture',
    plainExplanation: 'Lab test that grows a urine sample to find the exact bacteria causing an infection.',
    category: 'Lab Services',
  },
  '87804': {
    cptCode: '87804',
    plainTitle: 'Rapid flu swab test',
    plainExplanation: 'A quick nose swab test checking for influenza A or B.',
    category: 'Lab Services',
  },
  '87880': {
    cptCode: '87880',
    plainTitle: 'Rapid strep throat test',
    plainExplanation: 'A quick throat swab test checking for strep bacteria.',
    category: 'Lab Services',
  },

  // Diagnostic Imaging & Radiology
  '70450': {
    cptCode: '70450',
    plainTitle: 'Head CT scan (without contrast dye)',
    plainExplanation: 'A fast 3D X-ray scan of your head and brain without injecting IV contrast dye.',
    category: 'Imaging',
  },
  '70486': {
    cptCode: '70486',
    plainTitle: 'Sinus / facial CT scan',
    plainExplanation: 'A detailed 3D X-ray scan of your sinuses and facial bones.',
    category: 'Imaging',
  },
  '70551': {
    cptCode: '70551',
    plainTitle: 'Brain MRI scan (without dye)',
    plainExplanation: 'A magnetic scan showing detailed pictures of your brain tissue without radiation.',
    category: 'Imaging',
  },
  '71045': {
    cptCode: '71045',
    plainTitle: 'Chest X-ray (1 picture)',
    plainExplanation: 'A single X-ray picture of your lungs, ribs, and heart.',
    category: 'Imaging',
  },
  '71046': {
    cptCode: '71046',
    plainTitle: 'Chest X-ray (2 pictures)',
    plainExplanation: 'Two X-ray pictures of your chest (front and side views) to check lungs and heart.',
    category: 'Imaging',
  },
  '72148': {
    cptCode: '72148',
    plainTitle: 'Lower back MRI scan',
    plainExplanation: 'A magnetic scan of the lower spine to check discs and nerves.',
    category: 'Imaging',
  },
  '73030': {
    cptCode: '73030',
    plainTitle: 'Shoulder X-ray',
    plainExplanation: 'At least two X-ray views of your shoulder bone and joint.',
    category: 'Imaging',
  },
  '73610': {
    cptCode: '73610',
    plainTitle: 'Ankle X-ray',
    plainExplanation: 'Three or more X-ray views of your ankle to check for broken bones.',
    category: 'Imaging',
  },
  '74177': {
    cptCode: '74177',
    plainTitle: 'Belly & pelvis CT scan (with contrast dye)',
    plainExplanation: 'A 3D scan of your stomach and pelvic organs using IV dye so organs show up clearly.',
    category: 'Imaging',
  },
  '76700': {
    cptCode: '76700',
    plainTitle: 'Abdominal ultrasound',
    plainExplanation: 'A painless sound-wave scan looking at organs in your belly like liver and gallbladder.',
    category: 'Imaging',
  },
  '76856': {
    cptCode: '76856',
    plainTitle: 'Pelvic ultrasound',
    plainExplanation: 'A painless sound-wave scan looking at pelvic organs.',
    category: 'Imaging',
  },

  // Heart, Procedures, IV & Meds
  '93000': {
    cptCode: '93000',
    plainTitle: 'Complete heart electrical test (EKG)',
    plainExplanation: 'Stickers on your chest measure your heartbeat, including both the test and doctor reading.',
    category: 'Heart & Lung',
  },
  '93005': {
    cptCode: '93005',
    plainTitle: 'EKG recording strip only',
    plainExplanation: 'Just the machine recording of your heartbeat (already included inside code 93000).',
    category: 'Heart & Lung',
  },
  '93010': {
    cptCode: '93010',
    plainTitle: 'EKG doctor review only',
    plainExplanation: 'Just the doctor reading the EKG paper (already included inside code 93000).',
    category: 'Heart & Lung',
  },
  '93306': {
    cptCode: '93306',
    plainTitle: 'Heart ultrasound (Echocardiogram)',
    plainExplanation: 'A sound-wave scan showing how well your heart valves and chambers pump blood.',
    category: 'Heart & Lung',
  },
  '96360': {
    cptCode: '96360',
    plainTitle: 'IV fluids (first hour)',
    plainExplanation: 'Giving salt-water fluids through a small tube in your vein for up to 1 hour.',
    category: 'IV & Infusions',
  },
  '96361': {
    cptCode: '96361',
    plainTitle: 'IV fluids (each extra hour)',
    plainExplanation: 'Each additional hour of IV fluid drip after the first hour.',
    category: 'IV & Infusions',
  },
  '96374': {
    cptCode: '96374',
    plainTitle: 'IV medicine push',
    plainExplanation: 'Giving a single dose of medicine directly into your IV line.',
    category: 'IV & Infusions',
  },
  '12001': {
    cptCode: '12001',
    plainTitle: 'Simple stitches for a small cut (under 1 inch)',
    plainExplanation: 'Cleaning and closing a small skin cut with stitches, staples, or skin glue.',
    category: 'Minor Procedures',
  },
  '12002': {
    cptCode: '12002',
    plainTitle: 'Simple stitches for a medium cut (1–3 inches)',
    plainExplanation: 'Cleaning and closing a medium-sized skin cut with stitches or staples.',
    category: 'Minor Procedures',
  },
  '29125': {
    cptCode: '29125',
    plainTitle: 'Forearm or wrist splint',
    plainExplanation: 'Putting on a padded support brace to keep a sprained or broken arm still.',
    category: 'Minor Procedures',
  },
  '90471': {
    cptCode: '90471',
    plainTitle: 'Shot / vaccine administration',
    plainExplanation: 'The nursing fee for giving an injection (separate from the medicine itself).',
    category: 'Injections',
  },
  'J7030': {
    cptCode: 'J7030',
    plainTitle: 'Bag of normal saline IV fluid (1 liter)',
    plainExplanation: 'A standard 1-liter bag of sterile salt water given through an IV.',
    category: 'Medications & Supplies',
  },
  'J2405': {
    cptCode: 'J2405',
    plainTitle: 'Anti-nausea IV medicine (Zofran)',
    plainExplanation: 'A dose of ondansetron medicine given to stop nausea or vomiting.',
    category: 'Medications & Supplies',
  },
  'A0425': {
    cptCode: 'A0425',
    plainTitle: 'Ground ambulance mileage fee (per mile)',
    plainExplanation: 'Per-mile charge for riding in a ground ambulance. Note: Ground ambulance bills are usually excluded from the federal No Surprises Act.',
    category: 'Ambulance',
  },
  'A0426': {
    cptCode: 'A0426',
    plainTitle: 'Non-emergency ground ambulance (Advanced Life Support)',
    plainExplanation: 'Scheduled ground ambulance transport with advanced paramedic equipment.',
    category: 'Ambulance',
  },
  'A0427': {
    cptCode: 'A0427',
    plainTitle: 'Emergency ground ambulance (Advanced Life Support)',
    plainExplanation: '911 emergency ground ambulance ride with paramedic care. Ground ambulances are usually excluded from federal No Surprises Act protections.',
    category: 'Ambulance',
  },
  'A0428': {
    cptCode: 'A0428',
    plainTitle: 'Non-emergency ground ambulance (Basic Life Support)',
    plainExplanation: 'Scheduled basic ground ambulance transport without advanced paramedic interventions.',
    category: 'Ambulance',
  },
  'A0429': {
    cptCode: 'A0429',
    plainTitle: 'Emergency ground ambulance (Basic Life Support)',
    plainExplanation: '911 emergency basic ground ambulance ride. Ground ambulances are usually excluded from federal No Surprises Act protections.',
    category: 'Ambulance',
  },
  'A0433': {
    cptCode: 'A0433',
    plainTitle: 'Critical emergency ground ambulance (ALS Level 2)',
    plainExplanation: 'High-acuity emergency ground ambulance transport with multiple advanced medications or procedures.',
    category: 'Ambulance',
  },
  'A0434': {
    cptCode: 'A0434',
    plainTitle: 'Specialty care ground ambulance transport',
    plainExplanation: 'Hospital-to-hospital ground ambulance transport with specialized medical staff.',
    category: 'Ambulance',
  },
};

export interface BillingGlossaryTerm {
  term: string;
  plainDefinition: string;
}

export const BILLING_GLOSSARY: Record<string, BillingGlossaryTerm> = {
  CPT: {
    term: 'CPT Code',
    plainDefinition:
      'A 5-digit billing code created by the American Medical Association so every clinic and hospital uses the same number for a test or visit.',
  },
  GFE: {
    term: 'Good Faith Estimate (GFE)',
    plainDefinition:
      'A written price estimate that providers must give uninsured or self-pay patients before planned care under the federal No Surprises Act.',
  },
  EOB: {
    term: 'Explanation of Benefits (EOB)',
    plainDefinition:
      'A statement from your health insurance plan (not a bill) showing what the doctor billed, the plan’s allowed discount, what the plan paid, and the maximum amount you should owe.',
  },
  BALANCE_BILLING: {
    term: 'Balance Billing',
    plainDefinition:
      'When an out-of-network doctor or hospital bills you for the leftover difference between their full charge and what your insurance agreed to pay. Under the No Surprises Act, this is illegal for emergency care and out-of-network specialists at in-network hospitals.',
  },
  PPDR: {
    term: 'Patient-Provider Dispute Resolution (PPDR)',
    plainDefinition:
      'The official federal review process uninsured/self-pay patients can file within 120 days if a final bill is at least $400 higher than a Good Faith Estimate.',
  },
  UNBUNDLING: {
    term: 'Unbundling',
    plainDefinition:
      'When a hospital bills separately for individual parts of a test that are already included inside a single combined package code.',
  },
  UPCODING: {
    term: 'Upcoding',
    plainDefinition:
      'Billing for a more severe or time-consuming visit level than what your medical notes show actually happened.',
  },
  CMS_BENCHMARK: {
    term: 'CMS Price Benchmark',
    plainDefinition:
      'Public reference pricing based on Medicare rates and hospital self-pay cash disclosures published under federal price transparency rules.',
  },
};

export const US_STATES: Array<{ code: string; name: string }> = [
  { code: 'AL', name: 'Alabama' }, { code: 'AK', name: 'Alaska' }, { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' }, { code: 'CA', name: 'California' }, { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' }, { code: 'DE', name: 'Delaware' }, { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' }, { code: 'GA', name: 'Georgia' }, { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' }, { code: 'IL', name: 'Illinois' }, { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' }, { code: 'KS', name: 'Kansas' }, { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' }, { code: 'ME', name: 'Maine' }, { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' }, { code: 'MI', name: 'Michigan' }, { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' }, { code: 'MO', name: 'Missouri' }, { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' }, { code: 'NV', name: 'Nevada' }, { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' }, { code: 'NM', name: 'New Mexico' }, { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' }, { code: 'ND', name: 'North Dakota' }, { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' }, { code: 'OR', name: 'Oregon' }, { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' }, { code: 'SC', name: 'South Carolina' }, { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' }, { code: 'TX', name: 'Texas' }, { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' }, { code: 'VA', name: 'Virginia' }, { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' }, { code: 'WI', name: 'Wisconsin' }, { code: 'WY', name: 'Wyoming' },
];

export function decodeLineItemLocally(
  rawCode: string,
  rawDescription: string
): { plainEnglishTitle: string; plainEnglishExplanation: string; category: string } {
  const code = (rawCode || '').trim().toUpperCase();
  const match = LOCAL_CPT_DICTIONARY[code];
  if (match) {
    return {
      plainEnglishTitle: match.plainTitle,
      plainEnglishExplanation: match.plainExplanation,
      category: match.category,
    };
  }

  const cleaned = (rawDescription || 'Medical service or supply')
    .replace(/\bHC\b|\bER\b|\bOP\b|\bW\/\b/gi, (m) => {
      if (m.toUpperCase() === 'W/') return 'with';
      if (m.toUpperCase() === 'ER') return 'Emergency Room';
      return m;
    })
    .trim();

  return {
    plainEnglishTitle: cleaned || `Procedure ${code || 'Charge'}`,
    plainEnglishExplanation: code
      ? `This line uses code ${code}. Ask the billing office for a plain-English description and confirm it matches your visit notes.`
      : 'No 5-digit CPT code was detected on this line. Under federal rules, you have the right to ask for an itemized bill with CPT codes.',
    category: 'Other Service',
  };
}

/**
 * Path A Seeded Sample: Uninsured / Self-Pay ER Bill ($4,685 vs $1,200 GFE)
 */
export function getSampleErBill(): {
  billReceivedDate: string;
  gfeAmount: string;
  gfeDate: string;
  providerName: string;
  serviceState: string;
  dateOfService: string;
  items: LineItem[];
} {
  const today = new Date();
  const received = new Date(today.getTime() - 28 * 24 * 60 * 60 * 1000);
  const service = new Date(today.getTime() - 42 * 24 * 60 * 60 * 1000);
  const gfe = new Date(today.getTime() - 49 * 24 * 60 * 60 * 1000);

  const fmt = (d: Date) => d.toISOString().slice(0, 10);

  const rawRows = [
    { id: 'sample-1', cptCode: '99285', rawDescription: 'EMERGENCY DEPT VISIT LEVEL 5', quantity: 1, unitCharge: 1890, totalCharge: 1890, listedOnGfe: true },
    { id: 'sample-2', cptCode: '70450', rawDescription: 'CT HEAD/BRAIN W/O CONTRAST', quantity: 1, unitCharge: 1640, totalCharge: 1640, listedOnGfe: false },
    { id: 'sample-3', cptCode: '80053', rawDescription: 'COMPREHENSIVE METABOLIC PANEL', quantity: 1, unitCharge: 340, totalCharge: 340, listedOnGfe: true },
    { id: 'sample-4', cptCode: '84132', rawDescription: 'POTASSIUM SERUM LAB', quantity: 1, unitCharge: 95, totalCharge: 95, listedOnGfe: false },
    { id: 'sample-5', cptCode: '85025', rawDescription: 'CBC WITH DIFFERENTIAL', quantity: 1, unitCharge: 185, totalCharge: 185, listedOnGfe: true },
    { id: 'sample-6', cptCode: '36415', rawDescription: 'VENIPUNCTURE BLOOD DRAW', quantity: 1, unitCharge: 65, totalCharge: 65, listedOnGfe: true },
    { id: 'sample-7', cptCode: '36415', rawDescription: 'VENIPUNCTURE BLOOD DRAW', quantity: 1, unitCharge: 65, totalCharge: 65, listedOnGfe: false },
    { id: 'sample-8', cptCode: '96360', rawDescription: 'IV HYDRATION INFUSION 1ST HR', quantity: 1, unitCharge: 285, totalCharge: 285, listedOnGfe: false },
    { id: 'sample-9', cptCode: 'J7030', rawDescription: 'NORMAL SALINE IV SOLN 1000ML', quantity: 1, unitCharge: 120, totalCharge: 120, listedOnGfe: false },
  ];

  const items: LineItem[] = rawRows.map((row) => {
    const decoded = decodeLineItemLocally(row.cptCode, row.rawDescription);
    return {
      ...row,
      plainEnglishTitle: decoded.plainEnglishTitle,
      plainEnglishExplanation: decoded.plainEnglishExplanation,
      category: decoded.category,
      ocrConfidence: 99,
    };
  });

  return {
    billReceivedDate: fmt(received),
    dateOfService: fmt(service),
    gfeDate: fmt(gfe),
    gfeAmount: '1200',
    providerName: 'Valley General Medical Center (Sample)',
    serviceState: 'TX',
    items,
  };
}

/**
 * Path B Seeded Sample: Insured Outpatient Clinic + Screening Visit Bill paired with EOB.
 * Demonstrates all 7 Path B audit flags:
 *  - Bill > EOB patient responsibility mismatch (99214)
 *  - Out-of-network balance billing at an in-network facility (00812 anesthesia)
 *  - Denied line item with CARC code CO-50 (80053)
 *  - Unbundled potassium test (84132 alongside 80053)
 *  - Preventive care billed with diagnostic cost-sharing (99396 annual physical)
 *  - Hospital outpatient facility fee on routine clinic visit (G0463)
 *  - Duplicate blood draw charge (36415 billed twice)
 */
export function getSampleInsuredBillAndEob(): {
  billReceivedDate: string;
  eobReceivedDate: string;
  dateOfService: string;
  providerName: string;
  insurerName: string;
  serviceState: string;
  planDetails: InsurancePlanDetails;
  billItems: LineItem[];
  eobItems: EobLineItem[];
} {
  const today = new Date();
  const billRec = new Date(today.getTime() - 21 * 24 * 60 * 60 * 1000);
  const eobRec = new Date(today.getTime() - 34 * 24 * 60 * 60 * 1000);
  const service = new Date(today.getTime() - 52 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);

  const rawBill = [
    { id: 'ins-b-1', cptCode: '99396', rawDescription: 'PREVENTIVE VISIT EST AGE 40-64 (DIAGNOSTIC COPAY)', quantity: 1, unitCharge: 185, totalCharge: 185, providerNetworkStatus: 'in_network' as const },
    { id: 'ins-b-2', cptCode: '99214', rawDescription: 'OFFICE VISIT EST LEVEL 4', quantity: 1, unitCharge: 245, totalCharge: 245, providerNetworkStatus: 'in_network' as const },
    { id: 'ins-b-3', cptCode: 'G0463', rawDescription: 'HOSPITAL OUTPATIENT CLINIC FACILITY FEE', quantity: 1, unitCharge: 310, totalCharge: 310, providerNetworkStatus: 'in_network' as const },
    { id: 'ins-b-4', cptCode: '00812', rawDescription: 'ANESTHESIA SCREENING COLONOSCOPY (OUT-OF-NETWORK)', quantity: 1, unitCharge: 940, totalCharge: 940, providerNetworkStatus: 'out_of_network' as const },
    { id: 'ins-b-5', cptCode: '80053', rawDescription: 'COMPREHENSIVE METABOLIC PANEL', quantity: 1, unitCharge: 220, totalCharge: 220, providerNetworkStatus: 'in_network' as const },
    { id: 'ins-b-6', cptCode: '84132', rawDescription: 'POTASSIUM SERUM LAB', quantity: 1, unitCharge: 75, totalCharge: 75, providerNetworkStatus: 'in_network' as const },
    { id: 'ins-b-7', cptCode: '36415', rawDescription: 'VENIPUNCTURE BLOOD DRAW', quantity: 1, unitCharge: 45, totalCharge: 45, providerNetworkStatus: 'in_network' as const },
    { id: 'ins-b-8', cptCode: '36415', rawDescription: 'VENIPUNCTURE BLOOD DRAW', quantity: 1, unitCharge: 45, totalCharge: 45, providerNetworkStatus: 'in_network' as const },
  ];

  const billItems: LineItem[] = rawBill.map((row) => {
    const decoded = decodeLineItemLocally(row.cptCode, row.rawDescription);
    return {
      ...row,
      plainEnglishTitle: decoded.plainEnglishTitle,
      plainEnglishExplanation: decoded.plainEnglishExplanation,
      category: decoded.category,
      ocrConfidence: 98,
    };
  });

  const rawEob = [
    {
      id: 'ins-e-1',
      cptCode: '99396',
      rawDescription: 'PREVENTIVE VISIT EST AGE 40-64',
      billedAmount: 320,
      planAllowedAmount: 240,
      planPaidAmount: 55,
      patientResponsibility: 185,
      status: 'paid' as const,
      denialReasonCode: '',
      denialReasonText: 'Processed as diagnostic subject to deductible',
      networkStatus: 'in_network' as const,
    },
    {
      id: 'ins-e-2',
      cptCode: '99214',
      rawDescription: 'OFFICE VISIT EST LEVEL 4',
      billedAmount: 350,
      planAllowedAmount: 190,
      planPaidAmount: 155,
      patientResponsibility: 35,
      status: 'paid' as const,
      denialReasonCode: '',
      denialReasonText: 'In-network copay only',
      networkStatus: 'in_network' as const,
    },
    {
      id: 'ins-e-3',
      cptCode: 'G0463',
      rawDescription: 'HOSPITAL OUTPATIENT CLINIC FACILITY FEE',
      billedAmount: 310,
      planAllowedAmount: 310,
      planPaidAmount: 0,
      patientResponsibility: 310,
      status: 'partially_denied' as const,
      denialReasonCode: 'PR-1',
      denialReasonText: 'Applied to deductible (hospital clinic overhead fee)',
      networkStatus: 'in_network' as const,
    },
    {
      id: 'ins-e-4',
      cptCode: '00812',
      rawDescription: 'ANESTHESIA SCREENING COLONOSCOPY',
      billedAmount: 1250,
      planAllowedAmount: 310,
      planPaidAmount: 310,
      patientResponsibility: 0,
      status: 'partially_denied' as const,
      denialReasonCode: 'PR-204',
      denialReasonText: 'Out-of-network anesthesia provider billed remaining $940 balance',
      networkStatus: 'out_of_network' as const,
    },
    {
      id: 'ins-e-5',
      cptCode: '80053',
      rawDescription: 'COMPREHENSIVE METABOLIC PANEL',
      billedAmount: 220,
      planAllowedAmount: 0,
      planPaidAmount: 0,
      patientResponsibility: 220,
      status: 'denied' as const,
      denialReasonCode: 'CO-50',
      denialReasonText: 'Denied as not medically necessary (missing diagnosis link)',
      networkStatus: 'in_network' as const,
    },
    {
      id: 'ins-e-6',
      cptCode: '36415',
      rawDescription: 'VENIPUNCTURE BLOOD DRAW',
      billedAmount: 45,
      planAllowedAmount: 15,
      planPaidAmount: 15,
      patientResponsibility: 0,
      status: 'paid' as const,
      denialReasonCode: '',
      denialReasonText: 'Paid at in-network rate',
      networkStatus: 'in_network' as const,
    },
  ];

  const eobItems: EobLineItem[] = rawEob.map((row) => {
    const decoded = decodeLineItemLocally(row.cptCode, row.rawDescription);
    return {
      ...row,
      plainEnglishTitle: decoded.plainEnglishTitle,
      ocrConfidence: 98,
    };
  });

  return {
    billReceivedDate: fmt(billRec),
    eobReceivedDate: fmt(eobRec),
    dateOfService: fmt(service),
    providerName: 'Metro Regional Health Clinic & Surgery Center (Sample)',
    insurerName: 'BlueCross Horizon PPO (Sample)',
    serviceState: 'CA',
    planDetails: {
      planType: 'PPO',
      deductibleStatus: 'partially_met',
      coinsurancePercent: '20',
      defaultNetworkStatus: 'in_network',
      wasEmergencyOrInNetworkFacility: true,
    },
    billItems,
    eobItems,
  };
}
