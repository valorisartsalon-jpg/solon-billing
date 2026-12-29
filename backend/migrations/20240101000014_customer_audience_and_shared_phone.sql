ALTER TABLE public.customers
ADD COLUMN IF NOT EXISTS customer_type TEXT NOT NULL DEFAULT 'adult'
CHECK (customer_type IN ('adult', 'kid')),
ADD COLUMN IF NOT EXISTS gender TEXT
CHECK (gender IS NULL OR gender IN ('male', 'female', 'other')),
ADD COLUMN IF NOT EXISTS parent_name TEXT,
ADD COLUMN IF NOT EXISTS audience_type TEXT NOT NULL DEFAULT 'all'
CHECK (audience_type IN ('men', 'women', 'kids', 'all'));

ALTER TABLE public.services
ADD COLUMN IF NOT EXISTS audience_type TEXT NOT NULL DEFAULT 'all'
CHECK (audience_type IN ('men', 'women', 'kids', 'all'));

CREATE INDEX IF NOT EXISTS idx_customers_user_phone
ON public.customers(user_id, phone);

CREATE INDEX IF NOT EXISTS idx_customers_user_audience
ON public.customers(user_id, audience_type);

CREATE INDEX IF NOT EXISTS idx_services_user_audience
ON public.services(user_id, audience_type);
