-- profiles had RLS enabled with no policies, so nobody could read another user's
-- name/avatar (the UI only showed your own via auth metadata).
-- Allow reading your own profile and those of users you share a crop with.

CREATE OR REPLACE FUNCTION public.shares_crop_with(p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path = public
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.crop_shares s
    JOIN public.crops c ON c.id = s.crop_id
    WHERE s.status = 'accepted'
      AND (
        -- owner <-> invitee
        (c.user_id = auth.uid() AND s.invitee_user_id = p_user_id)
        OR (c.user_id = p_user_id AND s.invitee_user_id = auth.uid())
        -- co-invitees of the same crop
        OR (s.invitee_user_id = p_user_id AND EXISTS (
          SELECT 1 FROM public.crop_shares s2
          WHERE s2.crop_id = s.crop_id
            AND s2.invitee_user_id = auth.uid()
            AND s2.status = 'accepted'
        ))
      )
  );
$function$;

DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.shares_crop_with(id));

-- Only expose name and avatar to clients, never other users' email.
REVOKE SELECT ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, display_name, avatar_url) ON public.profiles TO authenticated;
