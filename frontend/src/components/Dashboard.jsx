import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import {
  Banknote,
  Users,
  CreditCard,
  AlertCircle
} from 'lucide-react';
import RevenueChart from './RevenueChart';
import SubscriptionChart from './SubscriptionChart';

const formatINR = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [revenueSeries, setRevenueSeries] = useState({ labels: [], values: [] });
  const [planDistribution, setPlanDistribution] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setError('Not signed in. Sign in to see your data.');
          setLoading(false);
          return;
        }
        const userId = session.user.id;

        const [
          subscriptionsResult,
          paymentsResult,
          customersResult
        ] = await Promise.all([
          supabase.from('subscriptions')
            .select('plan_name, price_cents, status')
            .eq('user_id', userId),
          supabase.from('payments')
            .select('amount_cents, status, created_at')
            .eq('user_id', userId)
            .order('created_at'),
          supabase.from('customers')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', userId)
        ]);

        const queryError = [
          subscriptionsResult.error,
          paymentsResult.error,
          customersResult.error
        ].find(Boolean);

        if (queryError) throw queryError;

        const subscriptions = subscriptionsResult.data || [];
        const payments = paymentsResult.data || [];
        const customerCount = customersResult.count || 0;

        // Stat cards
        const activeSubs = (subscriptions || []).filter((s) => s.status === 'active');
        const mrrCents = activeSubs.reduce((sum, s) => sum + (s.price_cents || 0), 0);
        const totalRevenueCents = (payments || [])
          .filter((p) => p.status === 'succeeded')
          .reduce((sum, p) => sum + (p.amount_cents || 0), 0);
        const totalSubs = subscriptions.length;
        const cancelled = (subscriptions || []).filter((s) => s.status === 'cancelled').length;
        const churn = totalSubs > 0 ? (cancelled / totalSubs) * 100 : 0;

        setStats({
          totalRevenue: totalRevenueCents / 100,
          activeSubscriptions: activeSubs.length,
          mrr: mrrCents / 100,
          churn,
          customers: customerCount
        });

        // Revenue by month (from payments)
        const byMonth = {};
        (payments || []).forEach((p) => {
          const d = new Date(p.created_at);
          const key = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
          byMonth[key] = (byMonth[key] || 0) + (p.amount_cents || 0) / 100;
        });
        const keys = Object.keys(byMonth);
        setRevenueSeries({ labels: keys, values: keys.map((k) => byMonth[k]) });

        // Plan distribution (subscriptions by plan_name)
        const byPlan = {};
        (subscriptions || []).forEach((s) => {
          byPlan[s.plan_name] = (byPlan[s.plan_name] || 0) + 1;
        });
        setPlanDistribution(
          Object.entries(byPlan).map(([label, value]) => ({ label, value }))
        );

        setLoading(false);
      } catch (err) {
        console.error('Failed to fetch data:', err);
        const message = err?.message || err?.details || 'Failed to load data from Supabase.';
        setError(message);
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const statCards = stats
    ? [
        { id: 'revenue', title: 'Total Revenue', value: formatINR(stats.totalRevenue), icon: Banknote, color: 'var(--success)' },
        { id: 'active', title: 'Active Subscriptions', value: String(stats.activeSubscriptions), icon: CreditCard, color: 'var(--primary)' },
        { id: 'mrr', title: 'MRR', value: formatINR(stats.mrr), icon: Users, color: 'var(--warning)' },
        { id: 'customers', title: 'Customers', value: String(stats.customers), icon: Users, color: 'var(--chart-2)' },
        { id: 'churn', title: 'Churn Rate', value: `${stats.churn.toFixed(1)}%`, icon: AlertCircle, color: 'var(--error)' }
      ]
    : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-foreground/60">Loading dashboard…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="p-6 md:p-8">
        {error && (
          <div className="mb-6 p-4 rounded-xl border border-error/30 bg-error/10 text-foreground">
            <p className="font-medium">{error}</p>
            <p className="text-sm text-foreground/60 mt-1">
              Check the Supabase query error above. If the tables and RLS policies exist,
              verify that the logged-in user has matching <code>user_id</code> rows.
            </p>
          </div>
        )}

        {/* Stats Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.id}
                className="p-4 rounded-xl border border-border bg-card hover:shadow-sm transition-all duration-200"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: 'color-mix(in srgb, var(--primary) 12%, transparent)' }}
                  >
                    <Icon className="w-5 h-5" style={{ color: stat.color }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-foreground/60">{stat.title}</p>
                    <p className="text-xl font-semibold text-foreground mt-0.5">{stat.value}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="p-4 rounded-xl border border-border bg-card">
            <h3 className="text-sm font-medium text-foreground/60 mb-3">Revenue Trend</h3>
            {revenueSeries.labels.length > 0 ? (
              <RevenueChart labels={revenueSeries.labels} values={revenueSeries.values} />
            ) : (
              <div className="h-[300px] flex items-center justify-center text-foreground/40 text-sm">
                No payment data yet
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl border border-border bg-card">
            <h3 className="text-sm font-medium text-foreground/60 mb-3">Subscription Distribution</h3>
            {planDistribution.length > 0 ? (
              <SubscriptionChart data={planDistribution} />
            ) : (
              <div className="h-[300px] flex items-center justify-center text-foreground/40 text-sm">
                No subscription data yet
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
