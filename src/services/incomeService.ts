import { supabase } from '@/lib/supabaseClient';
import type { Deduction, IncomeFormData } from '@/types';
import { deductionTotal } from '@/lib/quickDefaults';
import { findOrCreateCategory } from './categoryService';
import { getAcceptedSharedCropIds, getOwnedSharedCropIds } from './cropShareService';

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

/**
 * Insert one expense per enabled deduction of a sale, tagged with source_income_id,
 * and return their ids so they can be linked to the income.
 */
const createDeductionExpenses = async (
  userId: string,
  incomeId: string,
  formData: IncomeFormData,
): Promise<string[]> => {
  const active = (formData.deductions || []).filter(
    (d: Deduction) => d.name.trim() && deductionTotal(d, formData.amount) > 0,
  );
  if (active.length === 0) return [];

  const rows = await Promise.all(
    active.map(async (d) => {
      const category = await findOrCreateCategory(d.name.trim(), 'expense');
      const lump = d.mode === 'lump';
      return {
        user_id: userId,
        crop_id: formData.crop_id,
        expense_date: formData.income_date,
        category_id: category?.id,
        cost: d.rate,
        amount: lump ? 1 : formData.amount,
        total: deductionTotal(d, formData.amount),
        unit: lump ? null : formData.unit || 'unit',
        detail: formData.detail || null,
        source_income_id: incomeId,
      };
    }),
  );

  const { data, error } = await supabase.from(EXPENSES_TABLE).insert(rows).select('id');
  if (error) throw error;
  return (data ?? []).map((r: { id: string }) => r.id);
};

/** Remove the deduction expenses auto-created for an income (join rows first). */
const deleteDeductionExpenses = async (incomeId: string) => {
  const { data: autoRows, error: findError } = await supabase
    .from(EXPENSES_TABLE)
    .select('id')
    .eq('source_income_id', incomeId);
  if (findError) throw findError;
  const ids = (autoRows ?? []).map((r: { id: string }) => r.id);
  if (ids.length === 0) return;

  const { error: unlinkError } = await supabase.from(JOIN_TABLE).delete().in('expense_id', ids);
  if (unlinkError) throw unlinkError;

  const { error: deleteError } = await supabase.from(EXPENSES_TABLE).delete().in('id', ids);
  if (deleteError) throw deleteError;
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

let inFlightGetIncome: Promise<any> | null = null;

export const getIncome = async () => {
  if (inFlightGetIncome) return inFlightGetIncome;

  inFlightGetIncome = (async () => {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) throw new Error('User not authenticated');
    const userId = sessionData.session.user.id;

    const [ownResult, sharedWithMeIds, mySharedIds] = await Promise.all([
      supabase
        .from(INCOME_TABLE)
        .select(INCOME_SELECT)
        .eq('user_id', userId)
        .order('income_date', { ascending: false }),
      getAcceptedSharedCropIds().catch(() => []),
      getOwnedSharedCropIds().catch(() => []),
    ]);

    if (ownResult.error) throw ownResult.error;

    const allSharedCropIds = [...new Set([...sharedWithMeIds, ...mySharedIds])];

    if (allSharedCropIds.length === 0) return (ownResult.data ?? []).map(mapIncomeRow);

    const { data: crossData, error: crossError } = await supabase
      .from(INCOME_TABLE)
      .select(INCOME_SELECT)
      .in('crop_id', allSharedCropIds)
      .order('income_date', { ascending: false });

    if (crossError) throw crossError;

    const seen = new Set<string>();
    return [...(ownResult.data ?? []), ...(crossData ?? [])].filter((e) => {
      if (seen.has(e.id)) return false;
      seen.add(e.id);
      return true;
    }).map(mapIncomeRow);
  })().finally(() => {
    inFlightGetIncome = null;
  });

  return inFlightGetIncome;
};

export const createIncome = async (formData: IncomeFormData) => {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) throw new Error('User not authenticated');
  const userId = sessionData.session.user.id;

  // 1. Find or create the category
  const category = await findOrCreateCategory(formData.category_name, 'income');

  // 2. Prepare the main income data
  const incomeData = {
    user_id: userId,
    total: formData.total,
    price: formData.price,
    unit: formData.unit,
    amount: formData.amount,
    crop_id: formData.crop_id,
    sub_total: formData.sub_total,
    detail: formData.detail,
    income_date: formData.income_date,
    category_id: category?.id,
  };

  // 3. Insert the income record
  const { data: newIncome, error: incomeError } = await supabase
    .from(INCOME_TABLE)
    .insert(incomeData)
    .select()
    .single();

  if (incomeError) throw incomeError;

  // 4. Auto-create deduction expenses (e.g. harvest service) and link them with any manually linked expenses
  const deductionIds = await createDeductionExpenses(userId, newIncome.id, formData);
  await linkExpenses(userId, newIncome.id, [...(formData.linked_expense_ids || []), ...deductionIds]);

  return newIncome;
};

export const updateIncome = async (id: string, formData: IncomeFormData) => {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) throw new Error('User not authenticated');
  const userId = sessionData.session.user.id;

  // 1. Find or create the category
  const category = await findOrCreateCategory(formData.category_name, 'income');

  // 2. Prepare the main income data
  const incomeData = {
    crop_id: formData.crop_id,
    sub_total: formData.sub_total,
    amount: formData.amount,
    price: formData.price,
    total: formData.total,
    detail: formData.detail,
    income_date: formData.income_date,
    category_id: category?.id,
    unit: formData.unit,
  };

  // 3. Update the income record
  const { data: updatedIncome, error: incomeError } = await supabase
    .from(INCOME_TABLE)
    .update(incomeData)
    .eq('id', id) // RLS lets any member of the crop edit; the trigger stamps updated_by
    .select(`
      id,
      user_id,
      income_date,
      sub_total,
      detail,
      unit,
      crop_id,
      crops ( name ),
      categories ( name ),
      income_expenses ( expenses ( id, expense_date, amount, detail, categories (name) ) )
    `)
    .single();

  if (incomeError) throw incomeError;

  // 4. Rebuild links: drop all links, recreate the deduction expenses, relink manual + deductions
  const { error: unlinkError } = await supabase.from(JOIN_TABLE).delete().eq('income_id', id);
  if (unlinkError) throw unlinkError;

  await deleteDeductionExpenses(id);
  // Deductions stay owned by the sale's owner, even when a crop member edits it
  const deductionIds = await createDeductionExpenses(updatedIncome.user_id, id, formData);
  await linkExpenses(userId, id, [...(formData.linked_expense_ids || []), ...deductionIds]);

  return updatedIncome;
};

export const deleteIncome = async (id: string) => {
  // Remove deduction expenses auto-created for this sale; manually linked expenses are kept
  await deleteDeductionExpenses(id);

  // Deleting the income record will cascade and delete the remaining join table entries
  const { error } = await supabase
    .from(INCOME_TABLE)
    .delete()
    .eq('id', id);

  if (error) throw error;
};
