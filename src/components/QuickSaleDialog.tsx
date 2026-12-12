import LinkedExpenseSelector from '@/components/LinkedExpenseSelector';
import BigNumberInput from '@/components/quick/BigNumberInput';
import CropChips from '@/components/quick/CropChips';
import DeductionList from '@/components/quick/DeductionList';
import MoreSection from '@/components/quick/MoreSection';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  deductionTotal,
  expenseToDeduction,
  formatBaht,
  getLastSaleCropId,
  getSaleDefaults,
  isAutoExpenseOf,
  sumDeductions,
  todayISO,
} from '@/lib/quickDefaults';
import type { Crop, Deduction, Expense, Income, IncomeFormData } from '@/types';
import { useEffect, useMemo, useState } from 'react';

interface QuickSaleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: IncomeFormData) => Promise<void>;
  onDelete?: () => void;
  onExpenseAdded: () => void;
  crops: Crop[];
  incomes: Income[];
  expenses: Expense[];
  editing: Income | null;
  defaultCropId: string | null;
}

const toText = (n: number | null | undefined) => (n ? String(n) : '');

const QuickSaleDialog = ({
  isOpen,
  onClose,
  onSubmit,
  onDelete,
  onExpenseAdded,
  crops,
  incomes,
  expenses,
  editing,
  defaultCropId,
}: QuickSaleDialogProps) => {
  const { t } = useLanguage();
  const { user } = useAuth();

  const [cropId, setCropId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('kg');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [deductions, setDeductions] = useState<Deduction[]>([]);
  const [linkedIds, setLinkedIds] = useState<string[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  const fallback = useMemo(
    () => ({ unit: 'kg', category: t('quick.sellProduce'), harvestName: t('quick.harvestService') }),
    [t],
  );

  const applyDefaultsFor = (id: string) => {
    const d = getSaleDefaults(id, incomes, fallback, user?.id);
    setPrice(toText(d.price));
    setUnit(d.unit);
    setCategory(d.category);
    setDeductions(d.deductions);
  };

  // Initialise the form each time the dialog opens
  useEffect(() => {
    if (!isOpen) return;
    setShowErrors(false);
    setSaving(false);
    if (editing) {
      const linked = (editing.expenses || []).filter(Boolean);
      setCropId(editing.crop_id);
      setQuantity(toText(editing.amount));
      setPrice(toText(editing.price));
      setUnit(editing.unit || '');
      setCategory(editing.categories?.name || '');
      setDate(editing.income_date.split('T')[0]);
      setNote(editing.detail || '');
      setDeductions(linked.filter((e) => isAutoExpenseOf(e, editing.id)).map(expenseToDeduction));
      setLinkedIds(linked.filter((e) => !isAutoExpenseOf(e, editing.id)).map((e) => e.id));
      return;
    }
    const id = defaultCropId || getLastSaleCropId(incomes, user?.id) || crops[0]?.id || '';
    setCropId(id);
    setQuantity('');
    setDate(todayISO());
    setNote('');
    setLinkedIds([]);
    applyDefaultsFor(id);
    // Only re-run when the dialog opens or the edited record changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editing]);

  const qty = Number(quantity) || 0;
  const unitPrice = Number(price) || 0;
  const gross = qty * unitPrice;
  const deductionSum = sumDeductions(deductions, qty);
  const manualLinked = expenses.filter((e) => linkedIds.includes(e.id));
  const manualLinkedSum = manualLinked.reduce((s, e) => s + (Number(e.total) || 0), 0);
  const net = gross - deductionSum - manualLinkedSum;

  // Expenses the farmer can link by hand: exclude deductions auto-created by any sale
  const linkableExpenses = useMemo(() => expenses.filter((e) => !e.source_income_id), [expenses]);

  const errors = {
    crop: !cropId,
    quantity: qty <= 0,
    price: unitPrice <= 0,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const handleCropChange = (id: string) => {
    setCropId(id);
    if (!editing) applyDefaultsFor(id);
  };

  const handleSave = async () => {
    if (hasErrors) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        crop_id: cropId,
        amount: qty,
        price: unitPrice,
        unit: unit.trim(),
        sub_total: gross,
        total: net,
        income_date: date,
        category_name: category.trim() || fallback.category,
        detail: note.trim(),
        linked_expense_ids: linkedIds,
        deductions: deductions
          .filter((d) => d.name.trim() && deductionTotal(d, qty) > 0)
          .map((d) => ({ ...d, name: d.name.trim() })),
      });
    } finally {
      setSaving(false);
    }
  };

  const unitLabel = unit || t('quick.unit');
  const isToday = date === todayISO();
  const moreSummary = [isToday ? t('quick.today') : date, category || fallback.category].join(' · ');

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md max-h-[92vh] flex flex-col gap-3">
        <DialogHeader className="flex-none">
          <DialogTitle>{editing ? t('quick.editSale') : t('quick.recordSale')}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-6 -mr-6">
          <CropChips
            crops={crops}
            value={cropId}
            onChange={handleCropChange}
            invalid={showErrors && errors.crop}
          />

          <div className="space-y-1">
            <label htmlFor="sale-qty" className="text-sm font-medium">
              {t('quick.weight')} ({unitLabel})
            </label>
            <BigNumberInput
              id="sale-qty"
              value={quantity}
              onChange={setQuantity}
              suffix={unitLabel}
              autoFocus={!editing}
              invalid={showErrors && errors.quantity}
            />
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="sale-price" className="w-14 shrink-0 text-sm font-medium">
              {t('quick.price')}
            </label>
            <div className="flex-1">
              <BigNumberInput
                id="sale-price"
                size="md"
                value={price}
                onChange={setPrice}
                suffix={`${t('quick.perUnit')}${unitLabel}`}
                invalid={showErrors && errors.price}
              />
            </div>
          </div>

          <DeductionList deductions={deductions} onChange={setDeductions} quantity={qty} unit={unit} />

          {/* Live summary */}
          <div className="space-y-1 rounded-xl bg-muted/60 p-3 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {t('quick.sale')} {formatBaht(qty)} × {formatBaht(unitPrice)}
              </span>
              <span>{formatBaht(gross)}</span>
            </div>
            {deductions.map((d, i) => {
              const amount = deductionTotal(d, qty);
              if (amount <= 0) return null;
              return (
                <div key={i} className="flex justify-between text-red-600">
                  <span>{d.name || '—'}</span>
                  <span>-{formatBaht(amount)}</span>
                </div>
              );
            })}
            {manualLinkedSum > 0 && (
              <div className="flex justify-between text-red-600">
                <span>
                  {t('linkedExpenses')} ({manualLinked.length})
                </span>
                <span>-{formatBaht(manualLinkedSum)}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <span>{t('quick.netReceived')}</span>
              <span className={net >= 0 ? 'text-green-600' : 'text-red-600'}>฿{formatBaht(net)}</span>
            </div>
          </div>

          <MoreSection label={t('quick.more')} summary={moreSummary}>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">{t('quick.date')}</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">{t('quick.unit')}</label>
                <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="kg" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">{t('quick.category')}</label>
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={fallback.category}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">{t('quick.note')}</label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
            </div>
            <div>
              <p className="mb-1 text-xs text-muted-foreground">{t('quick.linkExisting')}</p>
              <LinkedExpenseSelector
                expenses={linkableExpenses}
                selectedExpenseIds={linkedIds}
                onSelectionChange={setLinkedIds}
                crops={crops}
                onExpenseAdded={onExpenseAdded}
              />
            </div>
          </MoreSection>

          {showErrors && hasErrors && (
            <p className="text-sm text-destructive">{t('quick.required')}</p>
          )}
        </div>

        <DialogFooter className="flex-none flex-row gap-2">
          {editing && onDelete && (
            <Button type="button" variant="destructive" className="h-12 text-base" onClick={onDelete} disabled={saving}>
              {t('quick.delete')}
            </Button>
          )}
          <Button
            type="button"
            className="h-12 flex-1 text-base"
            onClick={() => void handleSave()}
            disabled={saving}
          >
            {t('quick.save')}
            {net !== 0 && !hasErrors ? ` ฿${formatBaht(net)}` : ''}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default QuickSaleDialog;
