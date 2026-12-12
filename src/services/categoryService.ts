import { supabase } from '@/lib/supabaseClient';
import { requireUserId } from '@/lib/session';

const TABLE_NAME = 'categories';
type CategoryType = 'income' | 'expense';

// name/type -> id for the signed-in user; categories are never renamed in the app
const idCache = new Map<string, string>();
const cacheKey = (userId: string, type: CategoryType, name: string) => `${userId}|${type}|${name}`;

export const clearCategoryCache = () => idCache.clear();

/**
 * Resolve many category names to ids in at most two requests (one select, one insert
 * for the missing ones). Already-known names cost no request at all.
 */
export const findOrCreateCategories = async (
  names: string[],
  type: CategoryType,
): Promise<Map<string, string>> => {
  const userId = await requireUserId();
  const wanted = [...new Set(names.filter((n) => n?.trim()))];
  const result = new Map<string, string>();

  let missing = wanted.filter((n) => {
    const id = idCache.get(cacheKey(userId, type, n));
    if (id) result.set(n, id);
    return !id;
  });
  if (missing.length === 0) return result;

  const remember = (rows: { id: string; name: string }[] | null) => {
    for (const r of rows ?? []) {
      idCache.set(cacheKey(userId, type, r.name), r.id);
      result.set(r.name, r.id);
    }
  };

  const { data: existing, error: findError } = await supabase
    .from(TABLE_NAME)
    .select('id, name')
    .eq('user_id', userId)
    .eq('type', type)
    .in('name', missing);
  if (findError) throw findError;
  remember(existing);

  missing = missing.filter((n) => !result.has(n));
  if (missing.length === 0) return result;

  // Unique (user_id, name, type): ignore rows created concurrently, then read them back
  const { data: created, error: createError } = await supabase
    .from(TABLE_NAME)
    .upsert(
      missing.map((name) => ({ name, type, user_id: userId })),
      { onConflict: 'user_id,name,type', ignoreDuplicates: true },
    )
    .select('id, name');
  if (createError) throw createError;
  remember(created);

  missing = missing.filter((n) => !result.has(n));
  if (missing.length > 0) {
    const { data: raced, error } = await supabase
      .from(TABLE_NAME)
      .select('id, name')
      .eq('user_id', userId)
      .eq('type', type)
      .in('name', missing);
    if (error) throw error;
    remember(raced);
  }

  return result;
};

/**
 * Finds a category by name for the current user. If it doesn't exist, it creates it.
 */
export const findOrCreateCategory = async (name: string, type: CategoryType) => {
  if (!name?.trim()) return null;
  const ids = await findOrCreateCategories([name], type);
  const id = ids.get(name);
  return id ? { id } : null;
};

export const getExpenseCategories = async () => {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select('id, name')
    .eq('user_id', userId)
    .eq('type', 'expense')
    .order('name', { ascending: true });

  if (error) throw error;
  return data;
};
