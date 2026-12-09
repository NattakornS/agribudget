import type { Deduction, Expense, Income } from '@/types';

/** ฿ amount of one deduction for a sale of `quantity` units. */
export const deductionTotal = (d: Deduction, quantity: number): number => {
  if (!d.enabled || !Number.isFinite(d.rate) || d.rate <= 0) return 0;
  if (d.mode === 'lump') return d.rate;
  return Number.isFinite(quantity) && quantity > 0 ? d.rate * quantity : 0;
};

export const sumDeductions = (deductions: Deduction[], quantity: number): number =>
  deductions.reduce((sum, d) => sum + deductionTotal(d, quantity), 0);

/** Auto-created deduction expenses of an income are the linked expenses whose source is that income. */
export const isAutoExpenseOf = (expense: Expense, incomeId: string) =>
  expense.source_income_id === incomeId;

/** Lump-sum deductions are stored with amount = 1 and no unit; per-unit ones carry the sale unit. */
export const expenseToDeduction = (expense: Expense): Deduction => {
  const lump = !expense.unit;
  return {
    name: expense.categories?.name || '',
    mode: lump ? 'lump' : 'per_unit',
    rate: lump ? Number(expense.total) : Number(expense.cost),
    enabled: true,
  };
};

const byNewest = (dateA: string, dateB: string, createdA?: string, createdB?: string) => {
  const d = dateB.localeCompare(dateA);
  if (d !== 0) return d;
  return (createdB || '').localeCompare(createdA || '');
};

export interface SaleDefaults {
  price: number | null;
  unit: string;
  category: string;
  deductions: Deduction[];
}

/**
 * Smart defaults for a new sale of `cropId`, read from the sales already loaded.
 * Price, unit, category and enabled deductions come from the latest sale of the crop.
 * Deductions used in the last few sales but not the latest one are offered switched off.
 */
export const getSaleDefaults = (
  cropId: string,
  incomes: Income[],
  fallback: { unit: string; category: string; harvestName: string },
  userId?: string,
): SaleDefaults => {
  const sales = incomes
    .filter((i) => i.crop_id === cropId && (!userId || i.user_id === userId))
    .sort((a, b) => byNewest(a.income_date, b.income_date, a.created_at, b.created_at));

  const latest = sales[0];
  const seen = new Map<string, Deduction>();

  sales.slice(0, 5).forEach((sale, index) => {
    (sale.expenses || [])
      .filter((e) => e && isAutoExpenseOf(e, sale.id))
      .forEach((e) => {
        const d = expenseToDeduction(e);
        if (!d.name || seen.has(d.name)) return;
        seen.set(d.name, { ...d, enabled: index === 0 });
      });
  });

  const deductions = [...seen.values()];
  if (deductions.length === 0) {
    deductions.push({ name: fallback.harvestName, mode: 'per_unit', rate: 0, enabled: false });
  }

  return {
    price: latest?.price ? Number(latest.price) : null,
    unit: latest?.unit || fallback.unit,
    category: latest?.categories?.name || fallback.category,
    deductions,
  };
};

/** Last crop the user recorded a sale for; used when no crop filter is active. */
export const getLastSaleCropId = (incomes: Income[], userId?: string): string | null => {
  const own = incomes.filter((i) => !userId || i.user_id === userId);
  const latest = [...own].sort((a, b) =>
    byNewest(a.income_date, b.income_date, a.created_at, b.created_at),
  )[0];
  return latest?.crop_id ?? null;
};

/** Most-used expense category names, most frequent first. */
export const topExpenseCategories = (expenses: Expense[], n = 6): string[] => {
  const counts = new Map<string, number>();
  expenses.forEach((e) => {
    const name = e.categories?.name;
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name]) => name);
};

export interface ExpenseDefaults {
  unit: string;
  cost: number | null;
}

/** Unit and unit cost of the latest expense in `categoryName` (optionally for one crop). */
export const getExpenseDefaults = (
  categoryName: string,
  expenses: Expense[],
  cropId?: string,
): ExpenseDefaults | null => {
  const inCategory = expenses
    .filter((e) => e.categories?.name === categoryName)
    .sort((a, b) => byNewest(a.expense_date, b.expense_date, a.created_at, b.created_at));
  const latest = inCategory.find((e) => e.crop_id === cropId) ?? inCategory[0];
  if (!latest) return null;
  return { unit: latest.unit || '', cost: latest.cost ? Number(latest.cost) : null };
};

export const todayISO = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().split('T')[0];
};

export const formatBaht = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 2 });
