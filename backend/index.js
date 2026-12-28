import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { createClient } from '@supabase/supabase-js';

const app = express();
const port = process.env.PORT || 3000;

// Supabase configuration
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('combined'));

// ============ AUTH MIDDLEWARE ============
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];

    // Verify the JWT token from Supabase
    // In production, you'd verify with supabase's JWT secret
    // For now, we'll check if the user exists in our system
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(500).json({ error: 'Authentication error' });
  }
};

// ============ PUBLIC ROUTES ============

// Health check
app.get('/', (req, res) => {
  res.json({ message: 'Solon Billing API is running', version: '1.0.0' });
});

// Auth routes would go here (sign in, sign up)

// ============ PROTECTED ROUTES ============

// Get all subscriptions
app.get('/api/subscriptions', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', req.user.id);

    if (error) throw error;
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create subscription
app.post('/api/subscriptions', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('subscriptions')
      .insert([{ ...req.body, user_id: req.user.id }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get subscription stats
app.get('/api/subscriptions/stats', verifyToken, async (req, res) => {
  try {
    const { count, error } = await supabase
      .from('subscriptions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', req.user.id)
      .eq('status', 'active');

    if (error) throw error;
    res.json({ activeCount: count });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get payments
app.get('/api/payments', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('payments')
      .select('*')
      .eq('user_id', req.user.id);

    if (error) throw error;
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create payment
app.post('/api/payments', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('payments')
      .insert([{ ...req.body, user_id: req.user.id, created_at: new Date().toISOString() }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get customers
app.get('/api/customers', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('user_id', req.user.id);

    if (error) throw error;
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create customer
app.post('/api/customers', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('customers')
      .insert([{ ...req.body, user_id: req.user.id, created_at: new Date().toISOString() }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get invoices
app.get('/api/invoices', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('invoices')
      .select('*')
      .eq('user_id', req.user.id);

    if (error) throw error;
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create invoice
app.post('/api/invoices', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('invoices')
      .insert([{ ...req.body, user_id: req.user.id, created_at: new Date().toISOString() }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ ADMIN/MANAGER ROUTES ============

// Get all users (admin only - would add role check)
app.get('/api/users', verifyToken, async (req, res) => {
  try {
    // In production, check if user has admin role
    const { data, error } = await supabase
      .from('users')
      .select('id, email, full_name, role, last_login, created_at');

    if (error) throw error;
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get dashboard overview
app.get('/api/dashboard/overview', verifyToken, async (req, res) => {
  try {
    // Fetch key metrics in parallel
    const [
      { count: activeSubs, error: subsError },
      { count: totalPayments, error: paymentsError },
    ] = await Promise.all([
      supabase.from('subscriptions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', req.user.id)
        .eq('status', 'active'),
      supabase.from('payments')
        .select('amount', { count: false })
        .eq('user_id', req.user.id)
    ]);

    if (subsError) throw subsError;
    if (paymentsError) throw paymentsError;

    res.json({
      activeSubscriptions: activeSubs,
      totalPayments: totalPayments || 0,
      // Additional metrics can be added here
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ ERROR HANDLING ============
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal Server Error' });
});

// ============ START SERVER ============
app.listen(port, () => {
  console.log(`🚀 Solon Billing API running on port ${port}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;