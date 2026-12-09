import { cn } from '@/lib/utils';
import { forwardRef } from 'react';

interface BigNumberInputProps {
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
  placeholder?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  id?: string;
  size?: 'lg' | 'md';
}

/** Numeric text input that opens the number pad on phones and strips everything but digits and one dot. */
const BigNumberInput = forwardRef<HTMLInputElement, BigNumberInputProps>(
  ({ value, onChange, suffix, placeholder = '0', invalid, autoFocus, id, size = 'lg' }, ref) => (
    <div
      className={cn(
        'flex items-baseline gap-2 rounded-xl border bg-background px-4 focus-within:ring-2 focus-within:ring-ring/50',
        size === 'lg' ? 'py-3' : 'py-2',
        invalid ? 'border-destructive' : 'border-input',
      )}
    >
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          const cleaned = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
          onChange(cleaned);
        }}
        className={cn(
          'w-full min-w-0 bg-transparent font-semibold tabular-nums outline-none placeholder:text-muted-foreground/50',
          size === 'lg' ? 'text-3xl' : 'text-xl',
        )}
      />
      {suffix && <span className="shrink-0 text-sm text-muted-foreground">{suffix}</span>}
    </div>
  ),
);
BigNumberInput.displayName = 'BigNumberInput';

export default BigNumberInput;
