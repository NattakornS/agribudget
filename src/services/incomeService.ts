import { supabase } from '@/lib/supabaseClient';
import type { Deduction, IncomeFormData } from '@/types';
import { deductionTotal } from '@/lib/quickDefaults';
import { findOrCreateCategories, findOrCreateCategory } from './categoryService';
import { cached, invalidate } from '@/lib/queryCache';
import { requireUserId } from '@/lib/session';

const INCOME_TABLE = 'income';
const JOIN_TABLE = 'income_expenses';

const INCOME_SELECT = `
  id,
  user_id,
  created_at,
  income_date,
  sub_total,
  detail,
  crops ( name ),
  crop_id,
  price,
  unit,
  total,
  amount,
  categories ( name ),
  updated_at,
  updated_by,
  income_expenses ( expenses ( id, user_id, crop_id, expense_date, amount, cost, total, unit, detail, source_income_id, categories (name) ) ),
  profiles!user_id (display_name,avatar_url),
  updater:profiles!updated_by (display_name,avatar_url)
`;

const EXPENSES_TABLE = 'expenses';

const activeDeductions = (formData: IncomeFormData) =>
  (formData.deductions || []).filter(
    (d: Deduction) => d.name.trim() && deductionTotal(d, formData.amount) > 0,
  );

/** Resolve the sale category and all deduction categories in parallel (cached by name). */
const resolveCategories = (formData: IncomeFormData) =>
  Promise.all([
    findOrCreateCategory(formData.category_name, 'income'),
    findOrCreateCategories(activeDeductions(formData).map((d) => d.name.trim()), 'expense'),
  ]);

/**
 * Insert one expense per enabled deduction of a sale (single bulk insert), tagged with
 * source_income_id, and return their ids so they can be linked to the income.
 */
const createDeductionExpenses = async (
  userId: string,
  incomeId: string,
  formData: IncomeFormData,
  categoryIds: Map<string, string>,
): Promise<string[]> => {
  const active = activeDeductions(formData);
  if (active.length === 0) return [];

  const rows = active.map((d) => {
    const lump = d.mode === 'lump';
    return {
      user_id: userId,
      crop_id: formData.crop_id,
      expense_date: formData.income_date,
      category_id: categoryIds.get(d.name.trim()),
      cost: d.rate,
      amount: lump ? 1 : formData.amount,
      total: deductionTotal(d, formData.amount),
      unit: lump ? null : formData.unit || 'unit',
      detail: formData.detail || null,
      source_income_id: incomeId,
    };
  });

  const { data, error } = await supabase.from(EXPENSES_TABLE).insert(rows).select('id');
  if (error) throw error;
  return (data ?? []).map((r: { id: string }) => r.id);
};

const linkExpenses = async (userId: string, incomeId: string, expenseIds: string[]) => {
  const unique = [...new Set(expenseIds)];
  if (unique.length === 0) return;
  const links = unique.map((expenseId) => ({
    income_id: incomeId,
    expense_id: expenseId,
    user_id: userId,
  }));
  const { error } = await supabase.from(JOIN_TABLE).insert(links);
  if (error) throw error;
};

const mapIncomeRow = (el: any) => ({
  ...el,
  expenses: el.income_expenses.map((eel: any) => eel.expenses),
});

/** A sale changes income and (through deductions) expenses. */
const invalidateAfterIncomeChange = () => invalidate('income', 'expenses');

/**
 * Own income + income on shared crops in ONE request: the income_select RLS policy
 * (is_crop_member) already limits rows to exactly that set.
 */
export const getIncome = () =>
  cached('income', async () => {
    const { data, error } = await supabase
      .from(INCOME_TABLE)
      .select(INCOME_SELECT)
      .order('income_date', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapIncomeRow);
  });

const incomeRow = (formData: IncomeFormData, categoryId: string | undefined) => ({
  total: formData.total,
  price: formData.price,
  unit: formData.unit,
  amount: formData.amount,
  crop_id: formData.crop_id,
  sub_total: formData.sub_total,
  detail: formData.detail,
  income_date: formData.income_date,
  category_id: categoryId,
});

export const createIncome = async (formData: IncomeFormData) => {
  const [userId, [category, deductionCategoryIds]] = await Promise.all([
    requireUserId(),
    resolveCategories(formData),
  ]);

  const { data: newIncome, error: incomeError } = await supabase
    .from(INCOME_TABLE)
    .insert({ ...incomeRow(formData, category?.id), user_id: userId })
    .select('id')
    .single();

  if (incomeError) throw incomeError;

  // Auto-create deduction expenses (e.g. harvest service) and link them with any manually linked expenses
  const deductionIds = await createDeductionExpenses(userId, newIncome.id, formData, deductionCategoryIds);
  await linkExpenses(userId, newIncome.id, [...(formData.linked_expense_ids || []), ...deductionIds]);

  invalidateAfterIncomeChange();
  return newIncome;
};

export const updateIncome = async (id: string, formData: IncomeFormData) => {
  const [userId, [category, deductionCategoryIds]] = await Promise.all([
    requireUserId(),
    resolveCategories(formData),
  ]);

  // Update the sale and drop its old links in parallel, then remove the old auto-created
  // deduction expenses (sequential so the two deletes never contend for the same join rows).
  const [{ data: updatedIncome, error: incomeError }, { error: unlinkError }] = await Promise.all([
    supabase
      .from(INCOME_TABLE)
      .update(incomeRow(formData, category?.id))
      .eq('id', id) // RLS lets any member of the crop edit; the trigger stamps updated_by
      .select('id, user_id')
      .single(),
    supabase.from(JOIN_TABLE).delete().eq('income_id', id),
  ]);
  if (incomeError) throw incomeError;
  if (unlinkError) throw unlinkError;

  const { error: dedError } = await supabase.from(EXPENSES_TABLE).delete().eq('source_income_id', id);
  if (dedError) throw dedError;

  // Deductions stay owned by the sale's owner, even when a crop member edits it
  const deductionIds = await createDeductionExpenses(
    updatedIncome.user_id,
    id,
    formData,
    deductionCategoryIds,
  );
  await linkExpenses(userId, id, [...(formData.linked_expense_ids || []), ...deductionIds]);

  invalidateAfterIncomeChange();
  return updatedIncome;
};

export const deleteIncome = async (id: string) => {
  // One request: expenses.source_income_id is ON DELETE CASCADE (auto deductions go with the sale)
  // and income_expenses cascades too; manually linked expenses are kept.
  const { error } = await supabase.from(INCOME_TABLE).delete().eq('id', id);
  if (error) throw error;
  invalidateAfterIncomeChange();
};
