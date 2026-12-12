import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface RecordRowProps {
  title: ReactNode;
  amount: ReactNode;
  amountClassName?: string;
  /** Short facts shown on one line, separated by dots; falsy entries are skipped. */
  meta: ReactNode[];
  /** Optional small element before the title, e.g. another member's avatar. */
  avatar?: ReactNode;
  /** Extra lines under the meta line (deductions, notes...). */
  children?: ReactNode;
}

const RecordRow = ({ title, amount, amountClassName, meta, avatar, children }: RecordRowProps) => {
  const facts = meta.filter(Boolean);
  return (
    <div className="min-w-0 space-y-0.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5">
          {avatar}
          <h3 className="truncate font-medium text-foreground">{title}</h3>
        </div>
        <span className={cn('shrink-0 font-semibold tabular-nums', amountClassName)}>{amount}</span>
      </div>
      {facts.length > 0 && (
        <p className="truncate text-xs text-muted-foreground">
          {facts.map((fact, i) => (
            <span key={i}>
              {i > 0 && <span className="mx-1 opacity-50">·</span>}
              {fact}
            </span>
          ))}
        </p>
      )}
      {children}
    </div>
  );
};

export default RecordRow;
