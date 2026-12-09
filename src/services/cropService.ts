import { supabase } from "@/lib/supabaseClient";
import type { CropFormData } from "@/types";
import type { Crop } from "@/types";
import { cached, invalidate } from "@/lib/queryCache";
import { requireUserId } from "@/lib/session";

const TABLE_NAME = "crops";

const CROP_SELECT = `
  id,
  user_id,
  created_at,
  updated_at,
  name,
  location,
  area,
  amount,
  started_date,
  latitude,
  longitude,
  image_url,
  crop_type ( id, name, image )
`;

/**
 * Own + accepted shared crops in ONE request: the crops_select RLS policy already
 * returns exactly that set, so no extra crop_shares lookup is needed.
 */
export const getCrops = () =>
  cached("crops", async () => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select(CROP_SELECT)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const rows = (data ?? []) as unknown as Crop[];
    // Owned first, then shared (same order as before)
    const owned = rows.filter((c) => c.user_id === userId).map((c) => ({ ...c, _shared: false }));
    const shared = rows.filter((c) => c.user_id !== userId).map((c) => ({ ...c, _shared: true }));
    return [...owned, ...shared];
  });

/** Crop name/area changes show up in every list (embedded crops(name)). */
const invalidateAfterCropChange = () => invalidate("crops", "income", "expenses", "plans");

export const createCrop = async (cropData: CropFormData) => {
  const userId = await requireUserId();

  const { data, error } = await supabase
    .from(TABLE_NAME)
    .insert([{ ...cropData, user_id: userId }])
    .select();

  if (error) throw error;
  invalidateAfterCropChange();
  return data[0];
};

export const updateCrop = async (
  id: string,
  cropData: Partial<CropFormData>
) => {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .update({ ...cropData, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select();

  if (error) throw error;
  invalidateAfterCropChange();
  return data[0];
};

export const deleteCrop = async (id: string) => {
  const { error } = await supabase.from(TABLE_NAME).delete().eq("id", id);

  if (error) throw error;
  invalidateAfterCropChange();
};
