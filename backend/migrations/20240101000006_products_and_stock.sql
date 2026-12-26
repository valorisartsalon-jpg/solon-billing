CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sales
ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS item_type TEXT NOT NULL DEFAULT 'service'
CHECK (item_type IN ('service', 'product'));

CREATE INDEX IF NOT EXISTS idx_products_user_active
ON public.products(user_id, active);

CREATE INDEX IF NOT EXISTS idx_sales_product
ON public.sales(product_id);

DROP TRIGGER IF EXISTS set_products_updated_at ON public.products;
CREATE TRIGGER set_products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own products" ON public.products;
CREATE POLICY "Users can read own products"
ON public.products FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own products" ON public.products;
CREATE POLICY "Users can insert own products"
ON public.products FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own products" ON public.products;
CREATE POLICY "Users can update own products"
ON public.products FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own products" ON public.products;
CREATE POLICY "Users can delete own products"
ON public.products FOR DELETE USING (auth.uid() = user_id);

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;

CREATE OR REPLACE FUNCTION public.record_product_sale(
  p_customer_id UUID,
  p_product_id UUID,
  p_quantity INTEGER,
  p_discount_cents INTEGER,
  p_sale_date TIMESTAMPTZ,
  p_payment_method TEXT,
  p_status TEXT,
  p_notes TEXT,
  p_invoice_number TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_product public.products%ROWTYPE;
  v_sale_id UUID;
  v_total_cents INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be greater than zero';
  END IF;

  SELECT *
  INTO v_product
  FROM public.products
  WHERE id = p_product_id
    AND user_id = v_user_id
    AND active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found or inactive';
  END IF;

  IF v_product.stock_quantity < p_quantity THEN
    RAISE EXCEPTION 'Only % item(s) remain in stock', v_product.stock_quantity;
  END IF;

  v_total_cents := GREATEST(
    0,
    (v_product.price_cents * p_quantity) - COALESCE(p_discount_cents, 0)
  );

  INSERT INTO public.sales (
    user_id,
    customer_id,
    product_id,
    item_type,
    service_name,
    category,
    quantity,
    unit_price_cents,
    discount_cents,
    total_cents,
    sale_date,
    payment_method,
    status,
    notes
  )
  VALUES (
    v_user_id,
    p_customer_id,
    p_product_id,
    'product',
    v_product.name,
    v_product.category,
    p_quantity,
    v_product.price_cents,
    COALESCE(p_discount_cents, 0),
    v_total_cents,
    p_sale_date,
    p_payment_method,
    p_status,
    p_notes
  )
  RETURNING id INTO v_sale_id;

  UPDATE public.products
  SET stock_quantity = stock_quantity - p_quantity
  WHERE id = p_product_id
    AND user_id = v_user_id;

  INSERT INTO public.invoices (
    user_id,
    customer_id,
    sale_id,
    invoice_number,
    amount_due_cents,
    amount_paid_cents,
    status,
    due_date
  )
  VALUES (
    v_user_id,
    p_customer_id,
    v_sale_id,
    p_invoice_number,
    v_total_cents,
    0,
    'draft',
    p_sale_date
  );

  UPDATE public.customers
  SET last_visit_at = p_sale_date
  WHERE id = p_customer_id
    AND user_id = v_user_id;

  RETURN v_sale_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_product_sale(
  UUID, UUID, INTEGER, INTEGER, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT
) TO authenticated;
