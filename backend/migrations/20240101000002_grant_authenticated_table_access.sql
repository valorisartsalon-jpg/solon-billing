-- Grant table privileges required by the frontend's authenticated Supabase client.
-- RLS policies still restrict rows to the current authenticated user.

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON users, customers, subscriptions, payments, invoices TO authenticated;
GRANT INSERT ON customers, subscriptions, payments, invoices TO authenticated;
