ALTER TABLE public.invoices
ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE RESTRICT,
ADD COLUMN IF NOT EXISTS sale_id UUID REFERENCES public.sales(id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_sale_id
ON public.invoices(sale_id)
WHERE sale_id IS NOT NULL;

ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_status_check;
ALTER TABLE public.invoices
ADD CONSTRAINT invoices_status_check
CHECK (status IN ('draft', 'pending', 'paid', 'void', 'failed'));

ALTER TABLE public.invoices
ALTER COLUMN status SET DEFAULT 'draft';

DROP POLICY IF EXISTS "Users can update own invoices" ON public.invoices;
CREATE POLICY "Users can update own invoices"
ON public.invoices FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE ON public.invoices TO authenticated;
