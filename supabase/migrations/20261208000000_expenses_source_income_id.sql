-- Deduction expenses (e.g. harvest service) auto-created from a sale point back to that sale.
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS source_income_id uuid NULL
  REFERENCES public.income(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS expenses_source_income_id_idx
  ON public.expenses (source_income_id);
