# Bill Right — Privacy-First Medical Bill Decoder & Dispute Helper

Bill Right is a privacy-first web application that helps both **uninsured / self-pay patients (Path A)** and **insured patients (Path B)** decode medical bills into plain English, spot billing errors and overcharges, generate formal dispute or appeal PDFs locally in the browser, and track federal statutory deadlines.

> **Disclaimer:** Bill Right is an educational and administrative tool. It is **not** legal advice, a law firm, or a HIPAA-covered entity.

---

## Core Architecture & Privacy Guarantees

| Capability | Where It Runs | Data Sent Off-Device |
|---|---|---|
| Photo OCR (Bills & EOBs) | Browser (`tesseract.js`) | **None** |
| Plain-English CPT/HCPCS Decoding | Browser static dictionary | **None** |
| Path B: Bill vs. EOB Cross-Check (7 checks) | Browser (`src/utils/insuredAudit.ts`) | **None** |
| Path A: CMS Price Benchmark Lookup | Stateless Express API (`POST /api/benchmark`) | **PII-stripped CPT codes & dollar amounts only** |
| Optional Vision Fallback (PDFs / complex scans) | Opt-in toggle (**OFF by default**) + Consent modal naming **Google Gemini Vision** (`POST /api/extract-bill`) | File buffer in server RAM only; discarded immediately with zero disk/DB storage |
| Dispute & Appeal PDF Generation | Browser (`jspdf`) | **None** |
| Optional Save & Resume Backup | Browser Web Crypto **AES-GCM** (`.billright.enc.json`) | **None** |
| Clear Session | Wipes all Path A & Path B in-memory state | **None** |

---

## Two Supported Patient Paths

### Path A — Uninsured / Self-Pay (No Surprises Act PPDR)
1. **Intake & Local OCR**: Upload a photo of an itemized bill, enter line items manually, or click **Try Sample ER Bill** (`$4,685` vs. `$1,200` GFE).
2. **CMS Cash Benchmark Audit**: Strips all PII and compares CPT/HCPCS codes against curated CMS Hospital Price Transparency and 2026 Medicare Fee Schedule benchmarks. Flags duplicates, NCCI unbundling, steep markups, potential E/M upcoding, and ground-ambulance exclusions (with state-level protection prompts).
3. **GFE $400+ Eligibility & Statutory Packet**: Checks the $400 Good Faith Estimate variance rule, lets you mark items as Listed vs. Not Listed on GFE (`$0` expected target), validates 45 CFR § 149.620 statutory requirements, and generates either an **NSA PPDR Dispute Packet PDF** or an **Itemized Bill Audit & Self-Pay Adjustment Request PDF**.
4. **120-Day Deadline Tracker & Checklist**: Calculates exact cutoff dates and tracks the 5 PPDR filing steps.

### Path B — Insured (Bill vs. EOB Cross-Check & Appeals)
1. **Intake & Local OCR**: Upload your itemized provider bill + optional Explanation of Benefits (EOB) + optional plan details (PPO/HMO/HDHP/EPO/POS, deductible status, coinsurance %, network, emergency/in-network facility flag), or click **Try Sample Bill + EOB**.
2. **100% Local Bill vs. EOB Audit (7 Error Categories)**:
   - Provider billed more than EOB patient responsibility (`bill_exceeds_eob`)
   - Out-of-network balance billing above in-network cost-sharing (`oon_balance_billing`)
   - Denied / partially denied lines with CARC code explanations (`denied_claim`)
   - Unbundling & upcoding inflating patient share (`upcoding_unbundling`)
   - Preventive care billed with diagnostic cost-sharing (`preventive_as_diagnostic`)
   - Hospital outpatient facility fees on routine visits (`facility_fee`)
   - Duplicate charges across bill / EOB (`duplicate_charge`)
3. **Client-Side Appeal & Complaint Builder**: Generates ready-to-print PDFs with clear `[PLACEHOLDER]` markers for blank fields:
   - **Internal Appeal Letter** (ACA 45 CFR § 147.136 / ERISA 29 CFR § 2560.503-1)
   - **NSA Balance-Billing Complaint** (42 U.S.C. § 300gg-111)
   - **External Review Request** (Independent Review Organization)
4. **Multi-Deadline Tracker**: Tracks exact cutoff dates and days remaining for:
   - **180-day** Internal Appeal window (from EOB date)
   - **4-month (~120-day)** External Review window (from Final Internal Denial date)
   - **120-day** NSA Balance-Billing Complaint clock (from provider bill date)

---

## Local Setup & Commands

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
   *(Set `GEMINI_API_KEY` only if you want to test the optional opt-in Google Gemini Vision fallback for PDFs. All local OCR, Path A benchmarking, Path B auditing, PDF generation, and AES-GCM encryption work without any API key.)*

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run in development (Express + Vite middleware on port `3000`):
   ```bash
   npm run dev
   ```

4. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## What Bill Right Does Not Do

> **Bill Right does not determine legal jurisdiction, does not guarantee dispute outcomes, and does not replace a patient advocate or attorney. Expected Outcome Preview figures are estimates derived from the statutory baseline, not predictions.**

- Does not file disputes, appeals, or complaints with hospitals, insurers, CMS, or state regulators on a patient's behalf.
- Does not store accounts, bill images, EOBs, or PHI on any server or database.
- Does not verify live plan benefit accumulators, claim statuses, or hospital-specific negotiated contract rates.

---

## Documented Assumptions

- **Curated CMS Benchmarks**: Path A uses a curated snapshot (~60 high-frequency ER, lab, imaging, clinic, and ambulance CPT/HCPCS codes) rather than live multi-GB hospital Machine-Readable Files (MRFs).
- **Local EOB OCR Heuristics**: Browser-side EOB parsing assumes left-to-right dollar columns (`Billed`, `Allowed`, `Plan Paid`, `Patient Owes`); every row exposes OCR confidence and inline editing so low-confidence numbers (`< 75%`) are flagged instead of guessed.
- **Standard Statutory Appeal Windows**: Path B defaults to the ACA/ERISA baseline windows (180 days internal appeal, 4 months / 120 days external review, 120 days NSA complaint). Employer self-funded or grandfathered plans may specify different terms in their Summary Plan Description (SPD).
- **State Parameter Layer**: State rules inform users of ground ambulance protections and official state insurance department URLs rather than rendering binding legal determinations.
