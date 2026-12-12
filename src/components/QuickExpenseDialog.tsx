import BigNumberInput from '@/components/quick/BigNumberInput';
import CropChips from '@/components/quick/CropChips';
import MoreSection from '@/components/quick/MoreSection';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatBaht, getExpenseDefaults, todayISO, topExpenseCategories } from '@/lib/quickDefaults';
import { cn } from '@/lib/utils';
import type { Crop, Expense, ExpenseFormData } from '@/types';
import { Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

interface QuickExpenseDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ExpenseFormData) => Promise<void>;
  onDelete?: () => void;
  crops: Crop[];
  expenses: Expense[];
  editing: Expense | null;
  defaultCropId: string | null;
}

const toText = (n: number | null | undefined) => (n ? String(n) : '');

const QuickExpenseDialog = ({
  isOpen,
  onClose,
  onSubmit,
  onDelete,
  crops,
  expenses,
  editing,
  defaultCropId,
}: QuickExpenseDialogProps) => {
  const { t } = useLanguage();

  const [cropId, setCropId] = useState('');
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState(false);
  const [totalOnly, setTotalOnly] = useState(false);
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [cost, setCost] = useState('');
  const [totalText, setTotalText] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  const topCategories = useMemo(() => {
    const top = topExpenseCategories(expenses, 6);
    if (category && !top.includes(category)) top.push(category);
    return top;
  }, [expenses, category]);

  useEffect(() => {
    if (!isOpen) return;
    setShowErrors(false);
    setSaving(false);
    if (editing) {
      const isLump = Number(editing.amount) === 1 && !editing.unit;
      setCropId(editing.crop_id);
      setCategory(editing.categories?.name || '');
      setCustomCategory(false);
      setTotalOnly(isLump);
      setQuantity(toText(editing.amount));
      setUnit(editing.unit || '');
      setCost(toText(editing.cost));
      setTotalText(toText(editing.total));
      setDate(editing.expense_date.split('T')[0]);
      setNote(editing.detail || '');
      return;
    }
    setCropId(defaultCropId || crops[0]?.id || '');
    setCategory('');
    setCustomCategory(false);
    setTotalOnly(false);
    setQuantity('');
    setUnit('');
    setCost('');
    setTotalText('');
    setDate(todayISO());
    setNote('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editing]);

  const pickCategory = (name: string) => {
    setCategory(name);
    setCustomCategory(false);
    if (editing) return;
    const d = getExpenseDefaults(name, expenses, cropId);
    if (d) {
      setUnit(d.unit);
      setCost(toText(d.cost));
    }
  };

  const qty = Number(quantity) || 0;
  const unitCost = Number(cost) || 0;
  const total = totalOnly ? Number(totalText) || 0 : qty * unitCost;

  const errors = {
    crop: !cropId,
    category: !category.trim(),
    amount: totalOnly ? total <= 0 : qty <= 0 || unitCost <= 0,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const handleSave = async () => {
    if (hasErrors) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        crop_id: cropId,
        category_name: category.trim(),
        amount: totalOnly ? 1 : qty,
        cost: totalOnly ? total : unitCost,
        unit: totalOnly ? '' : unit.trim(),
        total,
        expense_date: date,
        detail: note.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  const moreSummary = [date === todayISO() ? t('quick.today') : date, note].filter(Boolean).join(' · ');

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md max-h-[92vh] flex flex-col gap-3">
        <DialogHeader className="flex-none">
          <DialogTitle>{editing ? t('quick.editExpense') : t('quick.addExpense')}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-6 -mr-6">
          <CropChips crops={crops} value={cropId} onChange={setCropId} invalid={showErrors && errors.crop} />

          <div className="space-y-2">
            <p className="text-sm font-medium">{t('quick.category')}</p>
            <div
              className={cn(
                'flex flex-wrap gap-2',
                showErrors && errors.category && 'rounded-md ring-2 ring-destructive/60',
              )}
            >
              {topCategories.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => pickCategory(name)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-sm transition-colors',
                    !customCategory && category === name
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input hover:bg-muted',
                  )}
                >
                  {name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCustomCategory(true);
                  setCategory('');
                }}
                className={cn(
                  'flex items-center gap-1 rounded-full border border-dashed px-3 py-1.5 text-sm',
                  customCategory ? 'border-primary text-primary' : 'border-input text-muted-foreground',
                )}
              >
                <Plus className="h-3.5 w-3.5" /> {t('quick.newCategory')}
              </button>
            </div>
            {customCategory && (
              <Input
                autoFocus
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={t('quick.categoryPlaceholder')}
              />
            )}
          </div>

          <div className="flex rounded-lg bg-muted p-1 text-sm">
            {[false, true].map((mode) => (
              <button
                key={String(mode)}
                type="button"
                onClick={() => setTotalOnly(mode)}
                className={cn(
                  'flex-1 rounded-md py-1.5 transition-colors',
                  totalOnly === mode ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground',
                )}
              >
                {mode ? t('quick.totalOnly') : `${t('quick.quantity')} × ${t('quick.unitCost')}`}
              </button>
            ))}
          </div>

          {totalOnly ? (
            <div className="space-y-1">
              <label htmlFor="exp-total" className="text-sm font-medium">
                {t('quick.total')}
              </label>
              <BigNumberInput
                id="exp-total"
                value={totalText}
                onChange={setTotalText}
                suffix="฿"
                invalid={showErrors && errors.amount}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="exp-qty" className="text-sm font-medium">
                  {t('quick.quantity')}
                </label>
                <BigNumberInput
                  id="exp-qty"
                  size="md"
                  value={quantity}
                  onChange={setQuantity}
                  invalid={showErrors && qty <= 0}
                />
                <Input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder={t('quick.unit')}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="exp-cost" className="text-sm font-medium">
                  {t('quick.unitCost')}
                </label>
                <BigNumberInput
                  id="exp-cost"
                  size="md"
                  value={cost}
                  onChange={setCost}
                  suffix="฿"
                  invalid={showErrors && unitCost <= 0}
                />
              </div>
            </div>
          )}

          <div className="flex justify-between rounded-xl bg-muted/60 p-3 text-base font-semibold tabular-nums">
            <span>{t('quick.total')}</span>
            <span className="text-red-600">฿{formatBaht(total)}</span>
          </div>

          <MoreSection label={t('quick.more')} summary={moreSummary}>
            <div>
              <label className="text-xs text-muted-foreground">{t('quick.date')}</label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">{t('quick.note')}</label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
            </div>
          </MoreSection>

          {showErrors && hasErrors && <p className="text-sm text-destructive">{t('quick.required')}</p>}
        </div>

        <DialogFooter className="flex-none flex-row gap-2">
          {editing && onDelete && (
            <Button type="button" variant="destructive" className="h-12 text-base" onClick={onDelete} disabled={saving}>
              {t('quick.delete')}
            </Button>
          )}
          <Button type="button" className="h-12 flex-1 text-base" onClick={() => void handleSave()} disabled={saving}>
            {t('quick.save')}
            {total > 0 ? ` ฿${formatBaht(total)}` : ''}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default QuickExpenseDialog;
