import { supabase } from "@/lib/supabaseClient";

/** Current user id from the locally stored session (no network round-trip). */
export const requireUserId = async (): Promise<string> => {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error("User not authenticated");
  return data.session.user.id;
};
