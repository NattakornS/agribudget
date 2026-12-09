import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface MoreSectionProps {
  label: string;
  summary?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}

const MoreSection = ({ label, summary, children, defaultOpen = false }: MoreSectionProps) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-lg border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-sm"
      >
        <span className="font-medium">{label}</span>
        <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
          {!open && summary && <span className="truncate">{summary}</span>}
          <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open && <div className="space-y-3 border-t px-3 py-3">{children}</div>}
    </div>
  );
};

export default MoreSection;
