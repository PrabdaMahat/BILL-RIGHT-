import { ShieldCheck, X } from 'lucide-react';

interface PrivacyNoticeModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyNoticeModal({ open, onClose }: PrivacyNoticeModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-teal-700 shrink-0" aria-hidden="true" />
            <h2 id="privacy-modal-title" className="font-display text-xl font-bold text-slate-900">
              Privacy, Scope &amp; Technical Safeguards
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy notice"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-slate-700 leading-relaxed">
          <div className="space-y-2.5">
            <h3 className="font-semibold text-slate-900">1. Educational &amp; Administrative Tool (Not Legal Advice)</h3>
            <p>
              Bill Right is a patient-directed educational and administrative helper for both uninsured/self-pay and insured patients. It is not a healthcare provider, health plan, or clearinghouse under HIPAA, and it never submits disputes or appeals to hospitals, insurers, or government agencies on your behalf.
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:text-sm text-slate-800">
              <strong className="font-semibold text-slate-900">What Bill Right does not do:</strong> Bill Right does not determine legal jurisdiction, does not guarantee dispute outcomes, and does not replace a patient advocate or attorney. Expected Outcome Preview figures are estimates derived from the statutory baseline, not predictions.
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">2. Zero Persistent PHI Storage &amp; Local AES-GCM Backups</h3>
            <p className="mt-1">
              Bill Right has no user accounts and no database. Your bills, Explanation of Benefits (EOBs), member IDs, and personal contact details remain strictly in your browser&apos;s temporary RAM until you close the tab or click <strong>Clear Session</strong>. If you export a backup, it is encrypted locally using password-derived <strong>Web Crypto AES-GCM</strong> (<span className="font-mono text-xs">.billright.enc.json</span>).
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">3. Exactly What Leaves Your Device</h3>
            <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Step</th>
                    <th className="px-3 py-2 font-semibold">How It Works</th>
                    <th className="px-3 py-2 font-semibold">Data Sent Off-Device</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Photo OCR (Default)</td>
                    <td className="px-3 py-2">Runs locally in browser (Tesseract.js) for bills &amp; EOBs</td>
                    <td className="px-3 py-2 font-medium text-emerald-700">None</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Optional Cloud Vision Fallback (OFF by default)</td>
                    <td className="px-3 py-2">Requires enabling the toggle + explicit consent modal; uses <strong>Google Gemini Vision</strong> in RAM only and discards immediately</td>
                    <td className="px-3 py-2">Document image/PDF buffer (never stored or logged)</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Plain-English CPT Decoder</td>
                    <td className="px-3 py-2">Static local browser dictionary</td>
                    <td className="px-3 py-2 font-medium text-emerald-700">None</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Path A: CMS Price Audit</td>
                    <td className="px-3 py-2">All personal info stripped before stateless API lookup</td>
                    <td className="px-3 py-2">CPT/HCPCS codes &amp; dollar amounts only</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Path B: Bill vs. EOB Cross-Check</td>
                    <td className="px-3 py-2">Runs 100% locally in your browser</td>
                    <td className="px-3 py-2 font-medium text-emerald-700">None</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Dispute &amp; Appeal PDFs</td>
                    <td className="px-3 py-2">Assembled locally in browser (jsPDF)</td>
                    <td className="px-3 py-2 font-medium text-emerald-700">None</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">4. Federal &amp; State Coverage Scope</h3>
            <p className="mt-1">
              <strong>Path A (Uninsured / Self-Pay):</strong> Uses curated CMS Hospital Price Transparency (2026-09-15 snapshot) and 2026 Medicare Physician Fee Schedule benchmarks, plus federal No Surprises Act PPDR rules (45 CFR &sect; 149.620). Ground ambulances are generally excluded federally unless covered by state law.
              <br />
              <strong>Path B (Insured):</strong> Compares your provider bill against your EOB locally using ACA/ERISA appeal rules (45 CFR &sect; 147.136; 29 CFR &sect; 2560.503-1) and federal No Surprises Act balance-billing protections (42 U.S.C. &sect; 300gg-111). Always verify plan-specific deadlines in your Summary Plan Description (SPD).
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
