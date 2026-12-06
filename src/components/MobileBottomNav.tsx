import { CalendarClock, FileSearch, FileText, Upload } from 'lucide-react';
import type { UserPath, WorkspaceStep } from '../types/bill';

interface MobileBottomNavProps {
  userPath: UserPath;
  activeStep: WorkspaceStep;
  onSelectStep: (step: WorkspaceStep) => void;
}

export function MobileBottomNav({ userPath, activeStep, onSelectStep }: MobileBottomNavProps) {
  const mobileTabs: Array<{ id: WorkspaceStep; label: string; icon: typeof Upload }> =
    userPath === 'insured'
      ? [
          { id: 'upload', label: 'Decode', icon: Upload },
          { id: 'audit', label: 'Bill vs EOB', icon: FileSearch },
          { id: 'dispute', label: 'Appeal', icon: FileText },
          { id: 'rights', label: 'Deadlines', icon: CalendarClock },
        ]
      : [
          { id: 'upload', label: 'Decode', icon: Upload },
          { id: 'audit', label: 'Audit', icon: FileSearch },
          { id: 'dispute', label: 'Dispute', icon: FileText },
          { id: 'rights', label: 'Rights', icon: CalendarClock },
        ];

  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md"
    >
      <div className="grid grid-cols-4 h-16">
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeStep === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectStep(tab.id)}
              aria-current={isActive ? 'step' : undefined}
              className={`flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors ${
                isActive ? 'text-teal-800 font-semibold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="mt-1 text-[11px] leading-none whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
