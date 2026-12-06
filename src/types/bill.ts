export type UserPath = 'uninsured' | 'insured';

export type ExtractionMethod = 'local-ocr' | 'ephemeral-ai' | 'manual' | 'sample';

export type WorkspaceStep = 'upload' | 'audit' | 'dispute' | 'rights';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type FlagType =
  | 'above_benchmark'
  | 'duplicate_charge'
  | 'unbundled_code'
  | 'potential_upcoding'
  | 'coverage_exclusion';

export type InsuredFlagType =
  | 'bill_exceeds_eob'
  | 'oon_balance_billing'
  | 'denied_claim'
  | 'upcoding_unbundling'
  | 'preventive_as_diagnostic'
  | 'facility_fee'
  | 'duplicate_charge';

export type FlagSeverity = 'alert' | 'review';

export type CommunicationPreference = 'idr_portal' | 'email' | 'mail';

export type InsurancePlanType = 'PPO' | 'HMO' | 'HDHP' | 'EPO' | 'POS' | 'Other';

export type DeductibleStatus = 'not_met' | 'partially_met' | 'met' | 'unsure';

export type NetworkStatus = 'in_network' | 'out_of_network' | 'unsure';

export type InsuredLetterType = 'internal_appeal' | 'nsa_balance_billing' | 'external_review';

export interface LineItem {
  id: string;
  cptCode: string;
  rawDescription: string;
  plainEnglishTitle: string;
  plainEnglishExplanation: string;
  category: string;
  quantity: number;
  unitCharge: number;
  totalCharge: number;
  ocrConfidence?: number;
  /** Path A: Whether this service appeared on the Good Faith Estimate */
  listedOnGfe?: boolean;
  /** Path B: Whether the service was rendered at an in-network or out-of-network provider */
  providerNetworkStatus?: NetworkStatus;
}

export interface EobLineItem {
  id: string;
  cptCode: string;
  rawDescription: string;
  plainEnglishTitle: string;
  billedAmount: number;
  planAllowedAmount: number;
  planPaidAmount: number;
  patientResponsibility: number;
  status: 'paid' | 'partially_denied' | 'denied';
  denialReasonCode: string;
  denialReasonText: string;
  networkStatus: NetworkStatus;
  ocrConfidence?: number;
}

export interface InsurancePlanDetails {
  planType: InsurancePlanType;
  deductibleStatus: DeductibleStatus;
  coinsurancePercent: string;
  defaultNetworkStatus: NetworkStatus;
  wasEmergencyOrInNetworkFacility: boolean;
}

export interface InsuredAuditFlag {
  id: string;
  lineItemId?: string;
  eobItemId?: string;
  cptCode: string;
  flagType: InsuredFlagType;
  severity: FlagSeverity;
  confidence: ConfidenceLevel;
  title: string;
  explanationPlainEnglish: string;
  recommendedAction: string;
  billedAmount: number;
  eobPatientOwes?: number;
  potentialSavings: number;
  denialReasonCode?: string;
}

export interface InsuredAuditSummary {
  totalProviderBilled: number;
  totalEobPatientResponsibility: number;
  totalPotentialDiscrepancy: number;
  flaggedCount: number;
  highConfidenceCount: number;
  hasOonBalanceBilling: boolean;
  hasDenials: boolean;
  flags: InsuredAuditFlag[];
}

export interface StrippedLineItemPayload {
  id: string;
  cptCode: string;
  description: string;
  quantity: number;
  unitCharge: number;
  totalCharge: number;
}

export interface AuditFlag {
  id: string;
  lineItemId: string;
  flagType: FlagType;
  severity: FlagSeverity;
  confidence: ConfidenceLevel;
  title: string;
  explanationPlainEnglish: string;
  benchmarkMedicare?: number;
  benchmarkCashLow?: number;
  benchmarkCashHigh?: number;
  markupRatio?: number;
  estimatedFairCharge?: number;
  potentialSavings: number;
  relatedCptCode?: string;
}

export interface BenchmarkItemResult {
  lineItemId: string;
  cptCode: string;
  matchedBenchmark: boolean;
  medicareRate?: number;
  cashRangeLow?: number;
  cashRangeHigh?: number;
  benchmarkSourceNote?: string;
  flags: AuditFlag[];
}

export interface BenchmarkMeta {
  datasetVersion: string;
  mrfSnapshotDate: string;
  medicareFeeScheduleYear: number;
  sourceLabel: string;
}

export interface BenchmarkResponse {
  results: BenchmarkItemResult[];
  benchmarkMeta: BenchmarkMeta;
  summary: {
    totalBilled: number;
    totalBenchmarkMidpoint: number;
    totalPotentialSavings: number;
    flaggedItemCount: number;
    highConfidenceFlagCount: number;
    hasGroundAmbulanceExclusion: boolean;
    piiStrippedVerified: true;
  };
}

export interface GfeAssessment {
  isUninsuredOrSelfPay: 'yes' | 'no' | 'unsure';
  receivedGfe: 'yes' | 'no' | 'unsure';
  gfeAmount: string;
  gfeDate: string;
  providerName: string;
  providerAddress: string;
  providerPhone: string;
  providerEmail: string;
  serviceState: string;
  accountLast4: string;
  dateOfService: string;
  patientName: string;
  patientAddress: string;
  patientPhone: string;
  patientEmail: string;
  communicationPreference: CommunicationPreference;
  hasReadableBillCopy: boolean;
  hasReadableGfeCopy: boolean;
  additionalContext: string;
  selectedDisputedItemIds: string[];
}

export interface InsuredAppealAssessment {
  insurerName: string;
  insurerAppealsAddress: string;
  memberId: string;
  groupNumber: string;
  claimNumber: string;
  planName: string;
  eobDate: string;
  finalDenialDate: string;
  providerName: string;
  providerAddress: string;
  serviceState: string;
  dateOfService: string;
  patientName: string;
  patientAddress: string;
  patientPhone: string;
  patientEmail: string;
  selectedFlagIds: string[];
  additionalContext: string;
}

export interface RightsChecklistState {
  billReceivedDate: string;
  eobReceivedDate: string;
  finalDenialDate: string;
  completedStepIds: string[];
}
