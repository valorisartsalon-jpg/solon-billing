UPDATE public.sales
SET
  service_name = 'Invoice',
  category = 'General'
WHERE item_type = 'cart';

CREATE OR REPLACE FUNCTION public.normalize_cart_sale_label()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.item_type = 'cart' THEN
    NEW.service_name := 'Invoice';
    NEW.category := 'General';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_cart_sale_label ON public.sales;
CREATE TRIGGER normalize_cart_sale_label
BEFORE INSERT OR UPDATE ON public.sales
FOR EACH ROW
EXECUTE FUNCTION public.normalize_cart_sale_label();
