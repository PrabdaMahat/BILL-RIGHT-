import { US_STATES } from './cptDictionary';

export interface StateRuleConfig {
  stateCode: string;
  stateName: string;
  hasGroundAmbulanceProtection: boolean;
  stateInsuranceDeptName: string;
  stateInsuranceDeptUrl: string;
  stateSpecificNote: string;
}

const NAIC_DIRECTORY_URL = 'https://content.naic.org/state-insurance-departments';

/**
 * Static state parameter configuration table (no automated legal determination or rate math).
 * Federal No Surprises Act PPDR remains the baseline; state entries highlight supplementary
 * ground ambulance protections and official consumer complaint departments.
 */
const CONFIGURED_STATES: Record<string, Omit<StateRuleConfig, 'stateCode' | 'stateName'>> = {
  AL: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Alabama Department of Insurance',
    stateInsuranceDeptUrl: 'https://www.aldoi.gov/',
    stateSpecificNote:
      'Alabama enacted ground ambulance surprise-billing protections (effective 2026) limiting out-of-network balance bills for covered services; check with the Alabama Department of Insurance for complaint options.',
  },
  CA: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'California Department of Insurance / DMHC',
    stateInsuranceDeptUrl: 'https://www.insurance.ca.gov/',
    stateSpecificNote:
      'California prohibits surprise ground ambulance balance billing under state-regulated plans (AB 716) and enforces strong hospital charity-care and uninsured discount rules.',
  },
  CO: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Colorado Division of Insurance',
    stateInsuranceDeptUrl: 'https://doi.colorado.gov/',
    stateSpecificNote:
      'Colorado restricts out-of-network ground ambulance balance billing and requires hospitals to screen uninsured patients for discounted care.',
  },
  CT: {
    hasGroundAmbulanceProtection: false,
    stateInsuranceDeptName: 'Connecticut Insurance Department',
    stateInsuranceDeptUrl: 'https://portal.ct.gov/cid',
    stateSpecificNote:
      'Connecticut provides state surprise-billing protections for emergency care under state-regulated plans; check the Connecticut Insurance Department for consumer assistance.',
  },
  DE: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Delaware Department of Insurance',
    stateInsuranceDeptUrl: 'https://insurance.delaware.gov/',
    stateSpecificNote:
      'Delaware includes ground ambulance protections in its state surprise-billing framework for eligible residents.',
  },
  FL: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Florida Office of Insurance Regulation',
    stateInsuranceDeptUrl: 'https://floir.com/',
    stateSpecificNote:
      'Florida has state balance-billing restrictions for emergency services and certain ground ambulance claims under state-regulated HMO/PPO coverage.',
  },
  IL: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Illinois Department of Insurance',
    stateInsuranceDeptUrl: 'https://idoi.illinois.gov/',
    stateSpecificNote:
      'Illinois maintains surprise-billing and ground ambulance billing oversight plus strong hospital uninsured patient discount laws.',
  },
  IN: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Indiana Department of Insurance',
    stateInsuranceDeptUrl: 'https://www.in.gov/idoi/',
    stateSpecificNote:
      'Indiana enacted ground ambulance billing protections and dispute mechanisms; contact the Indiana Department of Insurance to learn about state complaint procedures.',
  },
  LA: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Louisiana Department of Insurance',
    stateInsuranceDeptUrl: 'https://www.ldi.la.gov/',
    stateSpecificNote:
      'Louisiana has state balance-billing protections addressing certain ground ambulance transport claims.',
  },
  ME: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Maine Bureau of Insurance',
    stateInsuranceDeptUrl: 'https://www.maine.gov/pfr/insurance/',
    stateSpecificNote:
      'Maine includes ground ambulance services within its state surprise medical billing protections.',
  },
  MD: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Maryland Insurance Administration',
    stateInsuranceDeptUrl: 'https://insurance.maryland.gov/',
    stateSpecificNote:
      'Maryland regulates hospital rates statewide and restricts balance billing for covered emergency and ground ambulance services.',
  },
  MA: {
    hasGroundAmbulanceProtection: false,
    stateInsuranceDeptName: 'Massachusetts Division of Insurance',
    stateInsuranceDeptUrl: 'https://www.mass.gov/orgs/division-of-insurance',
    stateSpecificNote:
      'Massachusetts offers strong hospital financial-assistance (Health Safety Net) and surprise-billing consumer help through the Division of Insurance.',
  },
  NH: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'New Hampshire Insurance Department',
    stateInsuranceDeptUrl: 'https://www.nh.gov/insurance/',
    stateSpecificNote:
      'New Hampshire enacted ground ambulance balance-billing protections effective 2026; consult the New Hampshire Insurance Department for filing options.',
  },
  NJ: {
    hasGroundAmbulanceProtection: false,
    stateInsuranceDeptName: 'New Jersey Dept. of Banking and Insurance',
    stateInsuranceDeptUrl: 'https://www.nj.gov/dobi/',
    stateSpecificNote:
      'New Jersey enforces the Out-of-Network Consumer Protection Act for emergency and inadvertent services; check NJ DOBI for state arbitration guidance.',
  },
  NY: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'New York Dept. of Financial Services (DFS)',
    stateInsuranceDeptUrl: 'https://www.dfs.ny.gov/',
    stateSpecificNote:
      'New York has longstanding surprise-bill and ground ambulance protections; you may also file a consumer complaint with NY DFS.',
  },
  ND: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'North Dakota Insurance Department',
    stateInsuranceDeptUrl: 'https://www.insurance.nd.gov/',
    stateSpecificNote:
      'North Dakota enacted state ground ambulance surprise-billing protections (effective 2025); contact the Insurance Department for consumer guidance.',
  },
  OH: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Ohio Department of Insurance',
    stateInsuranceDeptUrl: 'https://insurance.ohio.gov/',
    stateSpecificNote:
      'Ohio includes protections against surprise balance billing for emergency services and ground ambulance transports under state-regulated plans.',
  },
  OR: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Oregon Division of Financial Regulation',
    stateInsuranceDeptUrl: 'https://dfr.oregon.gov/',
    stateSpecificNote:
      'Oregon enacted ground ambulance surprise-billing protections effective 2026 alongside strong hospital financial-assistance rules.',
  },
  PA: {
    hasGroundAmbulanceProtection: false,
    stateInsuranceDeptName: 'Pennsylvania Insurance Department',
    stateInsuranceDeptUrl: 'https://www.pa.gov/agencies/insurance.html',
    stateSpecificNote:
      'Pennsylvania provides consumer complaint support for medical billing and insurance disputes through its Insurance Department.',
  },
  TX: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Texas Department of Insurance',
    stateInsuranceDeptUrl: 'https://www.tdi.texas.gov/',
    stateSpecificNote:
      'Texas has state surprise-billing protections and enacted ground ambulance balance-billing limits; check TDI for complaint and mediation resources.',
  },
  UT: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Utah Insurance Department',
    stateInsuranceDeptUrl: 'https://insurance.utah.gov/',
    stateSpecificNote:
      'Utah enacted ground ambulance billing protections (effective 2025); check the Utah Insurance Department for local rules.',
  },
  VT: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Vermont Dept. of Financial Regulation',
    stateInsuranceDeptUrl: 'https://dfr.vermont.gov/',
    stateSpecificNote:
      'Vermont maintains state surprise-billing protections covering ground ambulance services for eligible plans.',
  },
  VA: {
    hasGroundAmbulanceProtection: false,
    stateInsuranceDeptName: 'Virginia Bureau of Insurance',
    stateInsuranceDeptUrl: 'https://www.scc.virginia.gov/pages/Bureau-of-Insurance',
    stateSpecificNote:
      'Virginia has state balance-billing protections for emergency and certain out-of-network hospital services; check the Virginia Bureau of Insurance for details.',
  },
  WA: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'Washington Office of the Insurance Commissioner',
    stateInsuranceDeptUrl: 'https://www.insurance.wa.gov/',
    stateSpecificNote:
      'Washington enforces comprehensive Balance Billing Protection Act rules including ground ambulance protections and strong hospital charity-care laws.',
  },
  WV: {
    hasGroundAmbulanceProtection: true,
    stateInsuranceDeptName: 'West Virginia Offices of the Insurance Commissioner',
    stateInsuranceDeptUrl: 'https://www.wvinsurance.gov/',
    stateSpecificNote:
      'West Virginia includes ground ambulance protections in its state surprise billing framework.',
  },
};

export function getStateRuleConfig(stateCode: string): StateRuleConfig | null {
  const code = (stateCode || '').trim().toUpperCase();
  if (!code) return null;

  const stateEntry = US_STATES.find((s) => s.code === code);
  const stateName = stateEntry?.name ?? code;
  const configured = CONFIGURED_STATES[code];

  if (configured) {
    return {
      stateCode: code,
      stateName,
      ...configured,
    };
  }

  return {
    stateCode: code,
    stateName,
    hasGroundAmbulanceProtection: false,
    stateInsuranceDeptName: `${stateName} Insurance Department (via NAIC Directory)`,
    stateInsuranceDeptUrl: NAIC_DIRECTORY_URL,
    stateSpecificNote:
      'This state currently has no additional ground ambulance protection listed in our reference table; please rely on federal No Surprises Act rules and verify local protections with your state insurance department.',
  };
}
