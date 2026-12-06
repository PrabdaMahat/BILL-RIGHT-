import { HelpCircle } from 'lucide-react';
import { useState } from 'react';
import { BILLING_GLOSSARY } from '../data/cptDictionary';

interface TermTooltipProps {
  termKey: keyof typeof BILLING_GLOSSARY;
  label?: string;
}

export function TermTooltip({ termKey, label }: TermTooltipProps) {
  const [open, setOpen] = useState(false);
  const entry = BILLING_GLOSSARY[termKey];
  if (!entry) return <span>{label ?? termKey}</span>;

  return (
    <span className="relative inline-flex items-center gap-1 align-baseline">
      <span className="border-b border-dotted border-slate-400 text-slate-900 font-medium">
        {label ?? entry.term}
      </span>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label={`Explain ${entry.term}`}
        aria-expanded={open}
        className="inline-flex h-6 w-6 items-center justify-center rounded text-teal-700 hover:bg-teal-50 hover:text-teal-900 transition-colors"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute left-0 top-full z-50 mt-1.5 w-64 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs leading-relaxed text-slate-700 shadow-lg"
        >
          <span className="block font-semibold text-slate-900 mb-0.5">{entry.term}</span>
          {entry.plainDefinition}
        </span>
      )}
    </span>
  );
}
