-- 1. profiles had RLS on but no policy, so author names/avatars on shared-crop records
--    never loaded. Let signed-in users read their own profile and the profiles of people
--    they share a crop with. Only id, display_name and avatar_url are exposed (not email).
-- 2. Keep profiles in sync with auth metadata (name / avatar edits in the app).
-- 3. Harden SECURITY DEFINER functions: fixed search_path, no anonymous execute.

-- Is p_other a member (owner or accepted invitee) of any crop the caller is a member of?
CREATE OR REPLACE FUNCTION public.shares_crop_with(p_other uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path = ''
AS $function$
  WITH mine AS (
    SELECT c.id AS crop_id FROM public.crops c WHERE c.user_id = auth.uid()
    UNION
    SELECT s.crop_id FROM public.crop_shares s
    WHERE s.invitee_user_id = auth.uid() AND s.status = 'accepted'
  )
  SELECT EXISTS (SELECT 1 FROM public.crops c JOIN mine m ON m.crop_id = c.id WHERE c.user_id = p_other)
      OR EXISTS (SELECT 1 FROM public.crop_shares s JOIN mine m ON m.crop_id = s.crop_id
                 WHERE s.invitee_user_id = p_other AND s.status = 'accepted');
$function$;

REVOKE EXECUTE ON FUNCTION public.shares_crop_with(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shares_crop_with(uuid) TO authenticated;

DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()) OR public.shares_crop_with(id));

-- Column-level access: the API can read id/display_name/avatar_url only; writes go through the trigger
REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, display_name, avatar_url) ON public.profiles TO authenticated;

-- Create or refresh the profile row from auth.users (insert and metadata/email updates)
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
begin
  insert into public.profiles (id, display_name, avatar_url, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name',
             new.raw_user_meta_data->>'full_name',
             new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url',
    new.email
  )
  on conflict (id) do update
    set display_name = coalesce(excluded.display_name, public.profiles.display_name),
        avatar_url   = excluded.avatar_url,
        email        = excluded.email;
  return new;
end;
$function$;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE OF raw_user_meta_data, email ON auth.users
  FOR EACH ROW
  WHEN (old.raw_user_meta_data IS DISTINCT FROM new.raw_user_meta_data OR old.email IS DISTINCT FROM new.email)
  EXECUTE FUNCTION public.handle_new_user();

-- Trigger-only function: nobody needs to call it through the API
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Used inside RLS policies, so signed-in users still need EXECUTE; anonymous users don't
ALTER FUNCTION public.is_crop_member(uuid) SET search_path = '';
REVOKE EXECUTE ON FUNCTION public.is_crop_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_crop_member(uuid) TO authenticated;

-- One-time backfill: bring existing profiles in line with current auth metadata
UPDATE public.profiles p
SET display_name = coalesce(u.raw_user_meta_data->>'display_name',
                            u.raw_user_meta_data->>'full_name',
                            u.raw_user_meta_data->>'name',
                            p.display_name),
    avatar_url = u.raw_user_meta_data->>'avatar_url',
    email = u.email
FROM auth.users u
WHERE u.id = p.id;

-- Users created before the trigger existed but without a profile row
INSERT INTO public.profiles (id, display_name, avatar_url, email)
SELECT u.id,
       coalesce(u.raw_user_meta_data->>'display_name', u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
       u.raw_user_meta_data->>'avatar_url',
       u.email
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL;
