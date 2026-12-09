import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useLanguage } from '@/contexts/LanguageContext';
import { deductionTotal, formatBaht } from '@/lib/quickDefaults';
import { cn } from '@/lib/utils';
import type { Deduction, DeductionMode } from '@/types';
import { Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Keeps the typed text (e.g. "1.") while reporting the parsed number. */
const RateInput = ({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) => {
  const [text, setText] = useState(value ? String(value) : '');
  useEffect(() => {
    if ((Number(text) || 0) !== value) setText(value ? String(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Input
      type="text"
      inputMode="decimal"
      value={text}
      placeholder="0"
      onChange={(e) => {
        const v = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
        setText(v);
        onChange(v === '' ? 0 : Number(v));
      }}
      className="h-8 w-20 tabular-nums"
      aria-label={label}
    />
  );
};

interface DeductionListProps {
  deductions: Deduction[];
  onChange: (deductions: Deduction[]) => void;
  quantity: number;
  unit: string;
}

const DeductionList = ({ deductions, onChange, quantity, unit }: DeductionListProps) => {
  const { t } = useLanguage();

  const update = (index: number, patch: Partial<Deduction>) =>
    onChange(deductions.map((d, i) => (i === index ? { ...d, ...patch } : d)));

  const remove = (index: number) => onChange(deductions.filter((_, i) => i !== index));

  const add = () => onChange([...deductions, { name: '', mode: 'per_unit', rate: 0, enabled: true }]);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t('quick.deductions')}</p>
      {deductions.map((d, index) => {
        const amount = deductionTotal(d, quantity);
        return (
          <div
            key={index}
            className={cn(
              'flex items-center gap-2 rounded-lg border px-2 py-2',
              !d.enabled && 'opacity-60',
            )}
          >
            <Checkbox
              checked={d.enabled}
              onCheckedChange={(checked) => update(index, { enabled: checked === true })}
              aria-label={d.name || t('quick.addDeduction')}
              className="size-5"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <Input
                value={d.name}
                placeholder={t('quick.deductionName')}
                onChange={(e) => update(index, { name: e.target.value })}
                className="h-8 border-none px-1 shadow-none focus-visible:ring-1"
              />
              <div className="flex items-center gap-1">
                <RateInput
                  value={d.rate}
                  onChange={(rate) => update(index, { rate, enabled: true })}
                  label={t('quick.price')}
                />
                <select
                  value={d.mode}
                  onChange={(e) => update(index, { mode: e.target.value as DeductionMode })}
                  className="h-8 rounded-md border border-input bg-background px-1 text-xs"
                >
                  <option value="per_unit">฿/{unit || t('quick.perKg')}</option>
                  <option value="lump">฿ {t('quick.lumpSum')}</option>
                </select>
              </div>
            </div>
            <div className="w-20 text-right text-sm font-medium tabular-nums text-red-600">
              {amount > 0 ? `-${formatBaht(amount)}` : '0'}
            </div>
            <button
              type="button"
              onClick={() => remove(index)}
              className="rounded p-1 text-muted-foreground hover:bg-muted"
              aria-label={t('quick.delete')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        onClick={add}
        className="flex items-center gap-1 text-sm text-primary hover:underline"
      >
        <Plus className="h-4 w-4" /> {t('quick.addDeduction')}
      </button>
    </div>
  );
};

export default DeductionList;
