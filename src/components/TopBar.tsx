import type { UserPath, WorkspaceStep } from '../types/bill';

interface TopBarProps {
  userPath: UserPath;
  activeStep: WorkspaceStep;
  onSelectStep: (step: WorkspaceStep) => void;
  hasItems: boolean;
  onClearSession: () => void;
}

export function TopBar({
  userPath,
  activeStep,
  onSelectStep,
  hasItems,
  onClearSession,
}: TopBarProps) {
  const navItems: Array<{ id: WorkspaceStep; label: string }> =
    userPath === 'insured'
      ? [
          { id: 'upload', label: '1. Decode Bill & EOB' },
          { id: 'audit', label: '2. Bill vs. EOB' },
          { id: 'dispute', label: '3. Appeal Letter' },
        ]
      : [
          { id: 'upload', label: '1. Decode Bill' },
          { id: 'audit', label: '2. Price Audit' },
          { id: 'dispute', label: '3. GFE Dispute' },
        ];

  return (
    <header className="no-print sticky top-0 z-30 border-b-2 border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 py-3">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectStep('upload')}
          className="m-0 inline-flex h-10 items-center font-display text-lg font-bold leading-none tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-teal-800 transition-colors"
        >
          Bill Right
        </button>

        {/* Zone 2: 4 single-line text navigation links */}
        <nav aria-label="Primary workspace steps" className="hidden md:flex items-center gap-6">
          {navItems.map((item) => {
            const isActive = activeStep === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectStep(item.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`m-0 inline-flex h-10 items-center text-sm leading-none whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'font-semibold text-teal-800'
                    : 'font-medium text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {hasItems ? (
            <button
              type="button"
              onClick={onClearSession}
              className="m-0 inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold leading-none text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Clear Session
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectStep('rights')}
              className="m-0 inline-flex h-10 items-center justify-center rounded-lg bg-teal-700 px-4 text-xs font-semibold leading-none text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Know Your Rights
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
