ALTER TABLE public.sales
DROP CONSTRAINT IF EXISTS sales_item_integrity_check;

ALTER TABLE public.sales
DROP CONSTRAINT IF EXISTS sales_item_type_check;

ALTER TABLE public.sales
ADD CONSTRAINT sales_item_type_check
CHECK (item_type IN ('service', 'product', 'cart'));

ALTER TABLE public.sales
ADD CONSTRAINT sales_item_integrity_check
CHECK (
  (item_type = 'service' AND service_id IS NOT NULL AND product_id IS NULL)
  OR
  (item_type = 'product' AND product_id IS NOT NULL AND service_id IS NULL)
  OR
  (item_type = 'cart' AND service_id IS NULL AND product_id IS NULL)
);

CREATE TABLE IF NOT EXISTS public.sale_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('service', 'product')),
  service_id UUID REFERENCES public.services(id) ON DELETE RESTRICT,
  product_id UUID REFERENCES public.products(id) ON DELETE RESTRICT,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  ,CONSTRAINT sale_items_integrity_check CHECK (
    (item_type = 'service' AND service_id IS NOT NULL AND product_id IS NULL)
    OR
    (item_type = 'product' AND product_id IS NOT NULL AND service_id IS NULL)
  )
);

ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own sale items" ON public.sale_items;
CREATE POLICY "Users can read own sale items"
ON public.sale_items FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.sales s
    WHERE s.id = sale_id AND s.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can insert own sale items" ON public.sale_items;
CREATE POLICY "Users can insert own sale items"
ON public.sale_items FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.sales s
    WHERE s.id = sale_id AND s.user_id = auth.uid()
  )
);

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT ON public.sale_items TO authenticated;

CREATE OR REPLACE FUNCTION public.record_salon_cart_sale(
  p_customer_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_stylist_id UUID,
  p_items JSONB,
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
  v_customer_id UUID;
  v_sale_id UUID;
  v_item JSONB;
  v_item_type TEXT;
  v_item_id UUID;
  v_quantity INTEGER;
  v_item_discount INTEGER;
  v_unit_price INTEGER;
  v_item_name TEXT;
  v_category TEXT;
  v_subtotal INTEGER := 0;
  v_total INTEGER;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN RAISE EXCEPTION 'Cart is empty'; END IF;

  IF p_customer_id IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customers
    WHERE id = p_customer_id AND user_id = v_user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
  ELSE
    SELECT id INTO v_customer_id FROM public.customers
    WHERE user_id = v_user_id AND phone = p_customer_phone LIMIT 1;
    IF v_customer_id IS NULL THEN
      INSERT INTO public.customers (user_id,name,phone,status)
      VALUES (v_user_id,p_customer_name,p_customer_phone,'active')
      RETURNING id INTO v_customer_id;
    END IF;
  END IF;

  IF p_stylist_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.stylists
    WHERE id = p_stylist_id AND user_id = v_user_id AND status = 'active'
  ) THEN RAISE EXCEPTION 'Stylist not found or inactive'; END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_item_type := v_item->>'item_type';
    v_item_id := (v_item->>'item_id')::UUID;
    v_quantity := COALESCE((v_item->>'quantity')::INTEGER, 1);
    v_item_discount := COALESCE((v_item->>'discount_cents')::INTEGER, 0);

    IF v_quantity <= 0 OR v_item_discount < 0 THEN RAISE EXCEPTION 'Invalid cart quantity or discount'; END IF;

    IF v_item_type = 'service' THEN
      SELECT price_cents,name,category INTO v_unit_price,v_item_name,v_category
      FROM public.services WHERE id = v_item_id AND user_id = v_user_id AND active = true FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Service not found or inactive'; END IF;
    ELSIF v_item_type = 'product' THEN
      SELECT price_cents,name,category INTO v_unit_price,v_item_name,v_category
      FROM public.products WHERE id = v_item_id AND user_id = v_user_id AND active = true FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Product not found or inactive'; END IF;
      IF (SELECT stock_quantity FROM public.products WHERE id = v_item_id) < v_quantity THEN
        RAISE EXCEPTION 'Insufficient stock';
      END IF;
    ELSE RAISE EXCEPTION 'Invalid cart item type'; END IF;

    v_subtotal := v_subtotal + v_unit_price * v_quantity;
  END LOOP;

  IF p_discount_cents IS NULL OR p_discount_cents < 0 OR p_discount_cents > v_subtotal THEN
    RAISE EXCEPTION 'Invalid cart discount';
  END IF;
  v_total := v_subtotal - p_discount_cents;

  INSERT INTO public.sales (
    user_id,customer_id,stylist_id,item_type,service_name,category,quantity,
    unit_price_cents,discount_cents,total_cents,sale_date,payment_method,status,notes
  )
  VALUES (
    v_user_id,v_customer_id,p_stylist_id,'cart','Mixed cart','Mixed',
    jsonb_array_length(p_items),v_subtotal,p_discount_cents,v_total,
    p_sale_date,p_payment_method,p_status,p_notes
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_item_type := v_item->>'item_type';
    v_item_id := (v_item->>'item_id')::UUID;
    v_quantity := COALESCE((v_item->>'quantity')::INTEGER, 1);
    v_item_discount := COALESCE((v_item->>'discount_cents')::INTEGER, 0);

    IF v_item_type = 'service' THEN
      SELECT price_cents,name,category INTO v_unit_price,v_item_name,v_category
      FROM public.services WHERE id = v_item_id;
      INSERT INTO public.sale_items (
        sale_id,item_type,service_id,item_name,category,quantity,
        unit_price_cents,discount_cents,total_cents
      ) VALUES (
        v_sale_id,'service',v_item_id,v_item_name,v_category,v_quantity,
        v_unit_price,v_item_discount,GREATEST(v_unit_price*v_quantity-v_item_discount,0)
      );
    ELSE
      SELECT price_cents,name,category INTO v_unit_price,v_item_name,v_category
      FROM public.products WHERE id = v_item_id;
      UPDATE public.products SET stock_quantity = stock_quantity - v_quantity
      WHERE id = v_item_id AND user_id = v_user_id;
      INSERT INTO public.sale_items (
        sale_id,item_type,product_id,item_name,category,quantity,
        unit_price_cents,discount_cents,total_cents
      ) VALUES (
        v_sale_id,'product',v_item_id,v_item_name,v_category,v_quantity,
        v_unit_price,v_item_discount,GREATEST(v_unit_price*v_quantity-v_item_discount,0)
      );
    END IF;
  END LOOP;

  INSERT INTO public.invoices (
    user_id,customer_id,sale_id,invoice_number,amount_due_cents,
    amount_paid_cents,status,due_date
  ) VALUES (
    v_user_id,v_customer_id,v_sale_id,p_invoice_number,v_total,0,'draft',p_sale_date
  );

  UPDATE public.customers SET last_visit_at = p_sale_date
  WHERE id = v_customer_id AND user_id = v_user_id;

  RETURN v_sale_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_salon_cart_sale(
  UUID,TEXT,TEXT,UUID,JSONB,INTEGER,TIMESTAMPTZ,TEXT,TEXT,TEXT,TEXT
) TO authenticated;
