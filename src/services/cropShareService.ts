import { supabase } from "@/lib/supabaseClient";
import type { CropShare } from "@/types";
import { cached, invalidate } from "@/lib/queryCache";
import { requireUserId } from "@/lib/session";

const TABLE_NAME = "crop_shares";

const getSession = async () => ({ user: { id: await requireUserId() } });

export const inviteUserToCrop = async (
  cropId: string,
  inviteeEmail: string
): Promise<CropShare> => {
  const session = await getSession();
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .insert({
      crop_id: cropId,
      owner_user_id: session.user.id,
      invitee_email: inviteeEmail.toLowerCase().trim(),
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getSharesForCrop = async (cropId: string): Promise<CropShare[]> => {
  const session = await getSession();
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select("*")
    .eq("crop_id", cropId)
    .eq("owner_user_id", session.user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
};

export const revokeShare = async (shareId: string): Promise<void> => {
  const session = await getSession();
  const { error } = await supabase
    .from(TABLE_NAME)
    .delete()
    .eq("id", shareId)
    .eq("owner_user_id", session.user.id);

  if (error) throw error;
};

export const getPendingInvitations = (): Promise<CropShare[]> =>
  cached("invitations", async () => {
  const session = await getSession();
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select("*, crops(id, name, image_url, crop_type(id, name, image))")
    .eq("invitee_user_id", session.user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
  });

export const respondToInvitation = async (
  shareId: string,
  accept: boolean
): Promise<void> => {
  const { error } = await supabase
    .from(TABLE_NAME)
    .update({ status: accept ? "accepted" : "rejected", updated_at: new Date().toISOString() })
    .eq("id", shareId);

  if (error) throw error;
  // Accepting adds a crop and all of its records to what RLS lets us read
  invalidate("invitations", ...(accept ? (["crops", "income", "expenses", "plans"] as const) : []));
};

export const claimPendingInvitationsByEmail = async (
  email: string,
  userId: string
): Promise<void> => {
  const { error } = await supabase
    .from(TABLE_NAME)
    .update({ invitee_user_id: userId, updated_at: new Date().toISOString() })
    .eq("invitee_email", email.toLowerCase().trim())
    .is("invitee_user_id", null);

  if (error) throw error;
  invalidate("invitations");
};
