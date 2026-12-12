-- Performance: index foreign keys used by RLS / joins, and evaluate auth.uid() once per
-- query instead of once per row (Supabase advisors: unindexed_foreign_keys, auth_rls_initplan).
-- Policy semantics are unchanged; only auth.<fn>() is wrapped in (select ...).

-- Indexes ----------------------------------------------------------------------
-- is_crop_member() runs for every row read: make both of its lookups index-only.
CREATE INDEX IF NOT EXISTS crops_user_id_idx ON public.crops (user_id);
CREATE INDEX IF NOT EXISTS crops_crop_type_idx ON public.crops (crop_type);
CREATE INDEX IF NOT EXISTS crop_shares_member_idx
  ON public.crop_shares (crop_id, invitee_user_id) WHERE status = 'accepted';

CREATE INDEX IF NOT EXISTS income_crop_id_idx ON public.income (crop_id);
CREATE INDEX IF NOT EXISTS income_user_id_idx ON public.income (user_id);
CREATE INDEX IF NOT EXISTS income_category_id_idx ON public.income (category_id);

CREATE INDEX IF NOT EXISTS expenses_crop_id_idx ON public.expenses (crop_id);
CREATE INDEX IF NOT EXISTS expenses_user_id_idx ON public.expenses (user_id);
CREATE INDEX IF NOT EXISTS expenses_category_id_idx ON public.expenses (category_id);

CREATE INDEX IF NOT EXISTS fertilize_planner_crop_id_idx ON public.fertilize_planner (crop_id);
CREATE INDEX IF NOT EXISTS fertilize_planner_user_id_idx ON public.fertilize_planner (user_id);

CREATE INDEX IF NOT EXISTS income_expenses_income_id_idx ON public.income_expenses (income_id);
CREATE INDEX IF NOT EXISTS income_expenses_expense_id_idx ON public.income_expenses (expense_id);
CREATE INDEX IF NOT EXISTS income_expenses_user_id_idx ON public.income_expenses (user_id);

CREATE INDEX IF NOT EXISTS fertilize_planner_expenses_plan_id_idx ON public.fertilize_planner_expenses (plan_id);
CREATE INDEX IF NOT EXISTS fertilize_planner_expenses_expense_id_idx ON public.fertilize_planner_expenses (expense_id);
CREATE INDEX IF NOT EXISTS fertilize_planner_expenses_user_id_idx ON public.fertilize_planner_expenses (user_id);

-- RLS: auth.uid() / auth.email() evaluated once per statement --------------------
ALTER POLICY categories_select ON public.categories USING (
  (user_id = (select auth.uid()))
  OR (EXISTS (SELECT 1 FROM public.expenses e WHERE e.category_id = categories.id AND public.is_crop_member(e.crop_id)))
  OR (EXISTS (SELECT 1 FROM public.income i WHERE i.category_id = categories.id AND public.is_crop_member(i.crop_id)))
);
ALTER POLICY categories_insert ON public.categories WITH CHECK (user_id = (select auth.uid()));
ALTER POLICY categories_update ON public.categories USING (user_id = (select auth.uid()));
ALTER POLICY categories_delete ON public.categories USING (user_id = (select auth.uid()));

ALTER POLICY crops_select ON public.crops USING (
  (user_id = (select auth.uid()))
  OR (EXISTS (SELECT 1 FROM public.crop_shares
              WHERE crop_shares.crop_id = crops.id
                AND crop_shares.invitee_user_id = (select auth.uid())
                AND crop_shares.status = 'accepted'))
);
ALTER POLICY crops_insert ON public.crops WITH CHECK (user_id = (select auth.uid()));
ALTER POLICY crops_delete ON public.crops USING (user_id = (select auth.uid()));

ALTER POLICY crop_shares_select ON public.crop_shares USING (
  owner_user_id = (select auth.uid()) OR invitee_user_id = (select auth.uid()) OR invitee_email = (select auth.email())
);
ALTER POLICY crop_shares_insert ON public.crop_shares WITH CHECK (owner_user_id = (select auth.uid()));
ALTER POLICY crop_shares_update ON public.crop_shares USING (
  owner_user_id = (select auth.uid()) OR invitee_user_id = (select auth.uid()) OR invitee_email = (select auth.email())
);
ALTER POLICY crop_shares_delete ON public.crop_shares USING (owner_user_id = (select auth.uid()));

ALTER POLICY expenses_insert ON public.expenses WITH CHECK (user_id = (select auth.uid()) AND public.is_crop_member(crop_id));
ALTER POLICY income_insert ON public.income WITH CHECK (user_id = (select auth.uid()) AND public.is_crop_member(crop_id));
ALTER POLICY fertilize_planner_insert ON public.fertilize_planner WITH CHECK (user_id = (select auth.uid()) AND public.is_crop_member(crop_id));

ALTER POLICY income_expenses_select ON public.income_expenses USING (
  (user_id = (select auth.uid()))
  OR (EXISTS (SELECT 1 FROM public.income i WHERE i.id = income_expenses.income_id AND public.is_crop_member(i.crop_id)))
);
ALTER POLICY income_expenses_insert ON public.income_expenses WITH CHECK (
  (user_id = (select auth.uid()))
  AND (EXISTS (SELECT 1 FROM public.income i WHERE i.id = income_expenses.income_id AND public.is_crop_member(i.crop_id)))
);

ALTER POLICY fertilize_planner_expenses_select ON public.fertilize_planner_expenses USING (
  (user_id = (select auth.uid()))
  OR (EXISTS (SELECT 1 FROM public.fertilize_planner fp WHERE fp.id = fertilize_planner_expenses.plan_id AND public.is_crop_member(fp.crop_id)))
);
ALTER POLICY fertilize_planner_expenses_insert ON public.fertilize_planner_expenses WITH CHECK (
  (user_id = (select auth.uid()))
  AND (EXISTS (SELECT 1 FROM public.fertilize_planner fp WHERE fp.id = fertilize_planner_expenses.plan_id AND public.is_crop_member(fp.crop_id)))
);
