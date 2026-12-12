-- Crop members (owner + accepted invitees) may edit each other's income/expense records.
-- Ownership (user_id) stays with the record's creator; the last editor is stamped in updated_by.

ALTER TABLE public.income
  ADD COLUMN IF NOT EXISTS updated_by uuid NULL
  REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS updated_by uuid NULL
  REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Stamp the acting user and time on every insert/update, so clients cannot spoof it.
CREATE OR REPLACE FUNCTION public.stamp_updated_by()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path = ''
AS $function$
begin
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := now();
  return new;
end;
$function$;

DROP TRIGGER IF EXISTS income_stamp_updated_by ON public.income;
CREATE TRIGGER income_stamp_updated_by BEFORE INSERT OR UPDATE ON public.income
  FOR EACH ROW EXECUTE FUNCTION public.stamp_updated_by();

DROP TRIGGER IF EXISTS expenses_stamp_updated_by ON public.expenses;
CREATE TRIGGER expenses_stamp_updated_by BEFORE INSERT OR UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.stamp_updated_by();

-- When a member edits the owner's sale, its deduction expenses are recreated and must stay
-- owned by the sale's owner: allow inserting an expense on behalf of another member of the
-- same crop, as long as it is a deduction of a sale owned by that user.
DROP POLICY IF EXISTS expenses_insert ON public.expenses;
CREATE POLICY expenses_insert ON public.expenses AS PERMISSIVE FOR INSERT TO public WITH CHECK (
  public.is_crop_member(crop_id)
  AND (
    user_id = (select auth.uid())
    OR (
      source_income_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.income i
        WHERE i.id = expenses.source_income_id
          AND i.user_id = expenses.user_id
          AND i.crop_id = expenses.crop_id
      )
    )
  )
);
