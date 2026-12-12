import { supabase } from '@/lib/supabaseClient';
import type { ExpenseFormData } from '@/types';
import { findOrCreateCategory } from './categoryService';
import { cached, invalidate } from '@/lib/queryCache';
import { requireUserId } from '@/lib/session';

const TABLE_NAME = 'expenses';

const EXPENSE_SELECT = `
  id,
  user_id,
  created_at,
  expense_date,
  amount,
  total,
  unit,
  cost,
  detail,
  crop_id,
  crops ( name ),
  category_id,
  source_income_id,
  categories ( name ),
  profiles (id, display_name,avatar_url)
`;

/**
 * Own expenses + expenses on shared crops in ONE request: the expenses_select RLS
 * policy (is_crop_member) already limits rows to exactly that set.
 */
export const getExpenses = () =>
  cached('expenses', async () => {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select(EXPENSE_SELECT)
      .order('expense_date', { ascending: false });
    if (error) throw error;
    return data ?? [];
  });

/** Expenses are embedded in income (linked/deductions) and fertilizer plans. */
const invalidateAfterExpenseChange = () => invalidate('expenses', 'income', 'plans');

export const createExpense = async (formData: ExpenseFormData) => {
  // Session (local) and category (cached) resolve in parallel
  const [userId, category] = await Promise.all([
    requireUserId(),
    findOrCreateCategory(formData.category_name, 'expense'),
  ]);

  const expenseData = {
    user_id: userId,
    crop_id: formData.crop_id,
    amount: formData.amount,
    cost: formData.cost,
    unit: formData.unit,
    total: formData.total,
    detail: formData.detail,
    expense_date: formData.expense_date,
    category_id: category?.id,
  };

  const { data, error } = await supabase
    .from(TABLE_NAME)
    .insert(expenseData)
    .select('id')
    .single();

  if (error) throw error;
  invalidateAfterExpenseChange();
  return data;
};

export const deleteExpense = async (id: string) => {
  const { error } = await supabase
    .from(TABLE_NAME)
    .delete()
    .eq('id', id);

  if (error) throw error;
  invalidateAfterExpenseChange();
};

export const updateExpense = async (id: string, formData: ExpenseFormData) => {
  // Session (local) and category (cached) resolve in parallel
  const [userId, category] = await Promise.all([
    requireUserId(),
    findOrCreateCategory(formData.category_name, 'expense'),
  ]);

  const expenseData = {
    crop_id: formData.crop_id,
    amount: formData.amount, // Use total as the main amount stored in DB
    total: formData.total, // Use total as the main amount stored in DB
    cost: formData.cost,
    unit: formData.unit,
    detail: formData.detail,
    expense_date: formData.expense_date,
    category_id: category?.id,
  };

  const { data, error } = await supabase
    .from(TABLE_NAME)
    .update(expenseData)
    .eq('id', id)
    .eq('user_id', userId) // Ensure users can only update their own expenses
    .select('id')
    .single();

  if (error) throw error;
  invalidateAfterExpenseChange();
  return data;
};