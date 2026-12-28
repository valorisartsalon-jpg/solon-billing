ALTER TABLE public.sales
DROP CONSTRAINT IF EXISTS sales_item_integrity_check;

ALTER TABLE public.sales
ADD CONSTRAINT sales_item_integrity_check
CHECK (
  (item_type = 'service' AND service_id IS NOT NULL AND product_id IS NULL)
  OR
  (item_type = 'product' AND product_id IS NOT NULL AND service_id IS NULL)
);

CREATE OR REPLACE FUNCTION public.record_salon_sale(
  p_customer_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_item_type TEXT,
  p_service_id UUID,
  p_product_id UUID,
  p_stylist_id UUID,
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
  v_customer_id UUID;
  v_service public.services%ROWTYPE;
  v_product public.products%ROWTYPE;
  v_sale_id UUID;
  v_item_name TEXT;
  v_category TEXT;
  v_unit_price_cents INTEGER;
  v_quantity INTEGER;
  v_subtotal_cents INTEGER;
  v_total_cents INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_item_type NOT IN ('service', 'product') THEN
    RAISE EXCEPTION 'Invalid item type';
  END IF;

  IF p_customer_id IS NOT NULL THEN
    SELECT id
    INTO v_customer_id
    FROM public.customers
    WHERE id = p_customer_id
      AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Customer not found';
    END IF;
  ELSE
    IF COALESCE(p_customer_phone, '') = '' THEN
      RAISE EXCEPTION 'Customer phone is required';
    END IF;

    SELECT id
    INTO v_customer_id
    FROM public.customers
    WHERE user_id = v_user_id
      AND phone = p_customer_phone
    LIMIT 1;

    IF v_customer_id IS NULL THEN
      IF COALESCE(p_customer_name, '') = '' THEN
        RAISE EXCEPTION 'Customer name is required';
      END IF;

      INSERT INTO public.customers (
        user_id,
        name,
        phone,
        status
      )
      VALUES (
        v_user_id,
        p_customer_name,
        p_customer_phone,
        'active'
      )
      RETURNING id INTO v_customer_id;
    END IF;
  END IF;

  IF p_stylist_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.stylists
      WHERE id = p_stylist_id
        AND user_id = v_user_id
        AND status = 'active'
    ) THEN
      RAISE EXCEPTION 'Stylist not found or inactive';
    END IF;
  END IF;

  IF p_item_type = 'service' THEN
    IF p_service_id IS NULL THEN
      RAISE EXCEPTION 'Service is required';
    END IF;

    SELECT *
    INTO v_service
    FROM public.services
    WHERE id = p_service_id
      AND user_id = v_user_id
      AND active = true
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Service not found or inactive';
    END IF;

    v_item_name := v_service.name;
    v_category := v_service.category;
    v_unit_price_cents := v_service.price_cents;
    v_quantity := 1;
  ELSE
    IF p_product_id IS NULL THEN
      RAISE EXCEPTION 'Product is required';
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

    v_item_name := v_product.name;
    v_category := v_product.category;
    v_unit_price_cents := v_product.price_cents;
    v_quantity := p_quantity;
  END IF;

  IF p_discount_cents IS NULL OR p_discount_cents < 0 THEN
    RAISE EXCEPTION 'Discount cannot be negative';
  END IF;

  v_subtotal_cents := v_unit_price_cents * v_quantity;
  IF p_discount_cents > v_subtotal_cents THEN
    RAISE EXCEPTION 'Discount cannot exceed the sale subtotal';
  END IF;
  v_total_cents := v_subtotal_cents - p_discount_cents;

  INSERT INTO public.sales (
    user_id,
    customer_id,
    service_id,
    product_id,
    stylist_id,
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
    v_customer_id,
    CASE WHEN p_item_type = 'service' THEN p_service_id ELSE NULL END,
    CASE WHEN p_item_type = 'product' THEN p_product_id ELSE NULL END,
    p_stylist_id,
    p_item_type,
    v_item_name,
    v_category,
    v_quantity,
    v_unit_price_cents,
    p_discount_cents,
    v_total_cents,
    p_sale_date,
    p_payment_method,
    p_status,
    p_notes
  )
  RETURNING id INTO v_sale_id;

  IF p_item_type = 'product' THEN
    UPDATE public.products
    SET stock_quantity = stock_quantity - v_quantity
    WHERE id = p_product_id
      AND user_id = v_user_id;
  END IF;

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
    v_customer_id,
    v_sale_id,
    p_invoice_number,
    v_total_cents,
    0,
    'draft',
    p_sale_date
  );

  UPDATE public.customers
  SET last_visit_at = p_sale_date
  WHERE id = v_customer_id
    AND user_id = v_user_id;

  RETURN v_sale_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_salon_sale(
  UUID, TEXT, TEXT, TEXT, UUID, UUID, UUID, INTEGER, INTEGER,
  TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT
) TO authenticated;
