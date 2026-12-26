-- 1. Create a dummy user
INSERT INTO users (email, full_name, role)
VALUES ('demo@solon.in', 'Demo User', 'admin')
RETURNING id;

-- 2. Insert Customers
INSERT INTO customers (user_id, name, email, plan, monthly_revenue_cents)
SELECT id, 'Tech Corp', 'contact@techcorp.in', 'pro', 500000
FROM users WHERE email = 'demo@solon.in';

INSERT INTO customers (user_id, name, email, plan, monthly_revenue_cents)
SELECT id, 'Creative Studio', 'hello@creative.in', 'basic', 250000
FROM users WHERE email = 'demo@solon.in';

-- 3. Insert Subscriptions
INSERT INTO subscriptions (user_id, customer_id, plan_name, price_cents, status)
SELECT u.id, c.id, 'Pro Plan', 500000, 'active'
FROM users u
JOIN customers c ON u.id = c.user_id
WHERE u.email = 'demo@solon.in' AND c.name = 'Tech Corp';

INSERT INTO subscriptions (user_id, customer_id, plan_name, price_cents, status)
SELECT u.id, c.id, 'Basic Plan', 250000, 'active'
FROM users u
JOIN customers c ON u.id = c.user_id
WHERE u.email = 'demo@solon.in' AND c.name = 'Creative Studio';

-- 4. Insert Payments
INSERT INTO payments (subscription_id, user_id, amount_cents, status, payment_method)
SELECT s.id, u.id, 500000, 'succeeded', 'upi'
FROM subscriptions s
JOIN users u ON s.user_id = u.id
WHERE u.email = 'demo@solon.in' AND s.plan_name = 'Pro Plan';

INSERT INTO payments (subscription_id, user_id, amount_cents, status, payment_method)
SELECT s.id, u.id, 250000, 'succeeded', 'card'
FROM subscriptions s
JOIN users u ON s.user_id = u.id
WHERE u.email = 'demo@solon.in' AND s.plan_name = 'Basic Plan';
