ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS unit_type TEXT
CHECK (unit_type IS NULL OR unit_type IN ('ml', 'g'));

CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  unit_type TEXT NOT NULL CHECK (unit_type IN ('ml', 'g')),
  unit_size INTEGER NOT NULL CHECK (unit_size > 0),
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, unit_type, unit_size)
);

  ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "Users can read own product variants" ON public.product_variants;
  CREATE POLICY "Users can read own product variants"
  ON public.product_variants FOR SELECT
  USING (auth.uid() = user_id);

  DROP POLICY IF EXISTS "Users can insert own product variants" ON public.product_variants;
  CREATE POLICY "Users can insert own product variants"
  ON public.product_variants FOR INSERT
  WITH CHECK (auth.uid() = user_id);

  DROP POLICY IF EXISTS "Users can update own product variants" ON public.product_variants;
  CREATE POLICY "Users can update own product variants"
  ON public.product_variants FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

  DROP POLICY IF EXISTS "Users can delete own product variants" ON public.product_variants;
  CREATE POLICY "Users can delete own product variants"
  ON public.product_variants FOR DELETE
  USING (auth.uid() = user_id);

  DROP TRIGGER IF EXISTS set_product_variants_updated_at ON public.product_variants;
  CREATE TRIGGER set_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

  CREATE INDEX IF NOT EXISTS idx_product_variants_product
  ON public.product_variants(product_id, active);

  GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_variants TO authenticated;

  CREATE OR REPLACE FUNCTION public.sync_product_variant_stock()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $$
  DECLARE
    v_product_id UUID;
  BEGIN
    v_product_id := COALESCE(NEW.product_id, OLD.product_id);
    UPDATE public.products
    SET stock_quantity = (
      SELECT COALESCE(SUM(stock_quantity), 0)
      FROM public.product_variants
      WHERE product_id = v_product_id
        AND active = true
    )
    WHERE id = v_product_id;
    RETURN COALESCE(NEW, OLD);
  END;
  $$;

  DROP TRIGGER IF EXISTS sync_product_variant_stock_insert_update ON public.product_variants;
  CREATE TRIGGER sync_product_variant_stock_insert_update
  AFTER INSERT OR UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_variant_stock();

  DROP TRIGGER IF EXISTS sync_product_variant_stock_delete ON public.product_variants;
  CREATE TRIGGER sync_product_variant_stock_delete
  AFTER DELETE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_variant_stock();

  UPDATE public.products p
  SET stock_quantity = COALESCE((
    SELECT SUM(v.stock_quantity)
    FROM public.product_variants v
    WHERE v.product_id = p.id
      AND v.active = true
  ), p.stock_quantity)
  WHERE EXISTS (
    SELECT 1
    FROM public.product_variants v
    WHERE v.product_id = p.id
  );

  ALTER TABLE public.sale_items
  ADD COLUMN IF NOT EXISTS variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS unit_type TEXT,
  ADD COLUMN IF NOT EXISTS unit_size INTEGER;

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
    v_variant_id UUID;
    v_variant_type TEXT;
    v_variant_size INTEGER;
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
      v_variant_id := NULLIF(v_item->>'variant_id', '')::UUID;
      v_quantity := COALESCE((v_item->>'quantity')::INTEGER, 1);
      v_item_discount := COALESCE((v_item->>'discount_cents')::INTEGER, 0);

      IF v_quantity <= 0 OR v_item_discount < 0 THEN RAISE EXCEPTION 'Invalid cart quantity or discount'; END IF;

      IF v_item_type = 'service' THEN
        SELECT price_cents,name,category INTO v_unit_price,v_item_name,v_category
        FROM public.services WHERE id = v_item_id AND user_id = v_user_id AND active = true FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Service not found or inactive'; END IF;
      ELSIF v_item_type = 'product' THEN
        SELECT name,category INTO v_item_name,v_category
        FROM public.products WHERE id = v_item_id AND user_id = v_user_id AND active = true FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Product not found or inactive'; END IF;

        IF v_variant_id IS NOT NULL THEN
          SELECT price_cents,stock_quantity,unit_type,unit_size
          INTO v_unit_price,v_quantity,v_variant_type,v_variant_size
          FROM public.product_variants
          WHERE id = v_variant_id
            AND product_id = v_item_id
            AND user_id = v_user_id
            AND active = true
          FOR UPDATE;
          IF NOT FOUND THEN RAISE EXCEPTION 'Product size not found or inactive'; END IF;
          v_item_name := v_item_name || ' ' || v_variant_size || v_variant_type;
        ELSE
          SELECT price_cents,stock_quantity INTO v_unit_price,v_quantity
          FROM public.products WHERE id = v_item_id;
        END IF;

        IF v_quantity < COALESCE((v_item->>'quantity')::INTEGER, 1) THEN
          RAISE EXCEPTION 'Insufficient stock';
        END IF;
        v_quantity := COALESCE((v_item->>'quantity')::INTEGER, 1);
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
      v_user_id,v_customer_id,p_stylist_id,'cart','Invoice','General',
      jsonb_array_length(p_items),v_subtotal,p_discount_cents,v_total,
      p_sale_date,p_payment_method,p_status,p_notes
    )
    RETURNING id INTO v_sale_id;

    FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
    LOOP
      v_item_type := v_item->>'item_type';
      v_item_id := (v_item->>'item_id')::UUID;
      v_variant_id := NULLIF(v_item->>'variant_id', '')::UUID;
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
        SELECT name,category INTO v_item_name,v_category
        FROM public.products WHERE id = v_item_id;
        IF v_variant_id IS NOT NULL THEN
          SELECT price_cents,unit_type,unit_size
          INTO v_unit_price,v_variant_type,v_variant_size
          FROM public.product_variants
          WHERE id = v_variant_id AND product_id = v_item_id AND user_id = v_user_id;
          v_item_name := v_item_name || ' ' || v_variant_size || v_variant_type;
          UPDATE public.product_variants
          SET stock_quantity = stock_quantity - v_quantity
          WHERE id = v_variant_id AND user_id = v_user_id;
        ELSE
          SELECT price_cents INTO v_unit_price FROM public.products WHERE id = v_item_id;
          UPDATE public.products
          SET stock_quantity = stock_quantity - v_quantity
          WHERE id = v_item_id AND user_id = v_user_id;
        END IF;
        INSERT INTO public.sale_items (
          sale_id,item_type,product_id,variant_id,unit_type,unit_size,
          item_name,category,quantity,unit_price_cents,discount_cents,total_cents
        ) VALUES (
          v_sale_id,'product',v_item_id,v_variant_id,v_variant_type,v_variant_size,
          v_item_name,v_category,v_quantity,v_unit_price,v_item_discount,
          GREATEST(v_unit_price*v_quantity-v_item_discount,0)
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
