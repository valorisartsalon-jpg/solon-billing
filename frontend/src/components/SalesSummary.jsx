import React, { useEffect, useMemo, useState } from 'react';
import { Download, Filter, TrendingUp, Users, WalletCards } from 'lucide-react';
import { supabase } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import {
  downloadExcel,
  formatDate,
  formatDateTime,
  formatINR,
  getErrorMessage,
  scrollToElement
} from '../utils/salon';

const today = new Date();
const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
const toDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const SalesSummary = ({ session }) => {
  const userId = session.user.id;
  const [sales, setSales] = useState([]);
  const [stylists, setStylists] = useState([]);
  const [startDate, setStartDate] = useState(toDateKey(monthStart));
  const [endDate, setEndDate] = useState(toDateKey(today));
  const [period, setPeriod] = useState('day');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailPanel, setDetailPanel] = useState(null);
  const [selectedStylistId, setSelectedStylistId] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const start = new Date(`${startDate}T00:00:00`).toISOString();
      const end = new Date(`${endDate}T23:59:59`).toISOString();
      const [salesResult, stylistResult] = await Promise.all([
        supabase
          .from('sales')
          .select('*, customers(name, phone), services(name, category), products(name), stylists(name), sale_items(*)')
          .eq('user_id', userId)
          .gte('sale_date', start)
          .lte('sale_date', end)
          .order('sale_date', { ascending: false }),
        supabase
          .from('stylists')
          .select('*')
          .eq('user_id', userId)
          .order('name')
      ]);
      if (salesResult.error) throw salesResult.error;
      if (stylistResult.error) throw stylistResult.error;
      setSales(salesResult.data || []);
      setStylists(stylistResult.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load sales summary.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [userId, startDate, endDate]);

  const applyTimeline = (mode) => {
    setPeriod(mode);
  };

  const openRecords = (page, context = {}) => {
    setDetailPanel({
      page,
      startDate,
      endDate,
      category: category === 'all' ? null : category,
      ...context
    });
    scrollToElement('dashboard-detail-panel');
  };

  const closeDetailPanel = () => setDetailPanel(null);

  const getDetailContextLabel = () => {
    if (!detailPanel) return '';
    const parts = [];
    if (detailPanel.metricLabel) parts.push(detailPanel.metricLabel);
    if (detailPanel.search) parts.push(detailPanel.search);
    if (detailPanel.category) parts.push(detailPanel.category);
    if (detailPanel.itemType) parts.push(detailPanel.itemType);
    if (detailPanel.productNames?.length) parts.push(detailPanel.productNames.join(', '));
    if (detailPanel.startDate && detailPanel.endDate) {
      parts.push(`${formatDate(detailPanel.startDate)} – ${formatDate(detailPanel.endDate)}`);
    }
    return parts.join(' · ') || 'All matching records';
  };

  const exportDetailPanel = () => {
    if (!detailPanel) return;
    let rows = [];
    if (detailPanel.page === 'sales-point') {
      rows = filteredSales
        .filter((sale) => {
          if (detailPanel.saleId && sale.id !== detailPanel.saleId) return false;
          if (detailPanel.itemType && (sale.item_type || 'service') !== detailPanel.itemType) return false;
          return true;
        })
        .flatMap((sale) => getSaleItems(sale).map((item) => ({
          Date: formatDateTime(sale.sale_date),
          Customer: sale.customers?.name || '',
          Item: item.item_name || sale.service_name || '—',
          Type: item.item_type || sale.item_type || 'service',
          Category: item.category || sale.category || 'General',
          Quantity: item.quantity || 1,
          Total: (Number(item.total_cents || 0) / 100).toFixed(2)
        })));
    } else if (detailPanel.page === 'stylists') {
      rows = stylistPerformance
        .filter((stylist) => !detailPanel.search || stylist.name === detailPanel.search)
        .map((stylist) => ({
          Stylist: stylist.name,
          'Service Sales': (stylist.serviceRevenue / 100).toFixed(2),
          'Product Sales': (stylist.productRevenue / 100).toFixed(2),
          'Daily Target': (stylist.dailyTarget / 100).toFixed(2),
          'Daily Achievement': `${stylist.dailyPercent}%`,
        }));
    } else if (detailPanel.page === 'products') {
      rows = productBreakdown
        .filter((item) => !detailPanel.productNames || detailPanel.productNames.includes(item.name))
        .map((item) => ({ Product: item.name, Sales: (item.cents / 100).toFixed(2) }));
    } else if (detailPanel.page === 'services') {
      const serviceRows = filteredSales
        .flatMap((sale) => getSaleItems(sale).filter((item) => item.item_type !== 'product'))
        .filter((item) => !detailPanel.category || item.category === detailPanel.category)
        .filter((item) => !detailPanel.search || item.item_name === detailPanel.search)
        .reduce((services, item) => {
          const existing = services.find((service) => service.name === item.item_name);
          if (existing) {
            existing.salesCount += 1;
            existing.totalCents += Number(item.total_cents || 0);
          } else {
            services.push({
              name: item.item_name,
              category: item.category,
              salesCount: 1,
              totalCents: Number(item.total_cents || 0)
            });
          }
          return services;
        }, []);
      rows = serviceRows.map((service) => ({
        Service: service.name,
        Category: service.category,
        Sales: service.salesCount,
        Revenue: (service.totalCents / 100).toFixed(2),
        'Average Sale': (service.totalCents / service.salesCount / 100).toFixed(2)
      }));
    } else if (detailPanel.page === 'customers') {
      const customerRows = filteredSales
        .filter((sale) => !detailPanel.customerIds || detailPanel.customerIds.includes(sale.customer_id))
        .reduce((customers, sale) => {
          if (!sale.customers?.name || customers.some((item) => item.id === sale.customer_id)) return customers;
          const customerSales = filteredSales.filter((item) => item.customer_id === sale.customer_id);
          customers.push({
            id: sale.customer_id,
            name: sale.customers.name,
            phone: sale.customers.phone || '',
            salesCount: customerSales.length,
            totalCents: customerSales.reduce((sum, item) => sum + Number(item.total_cents || 0), 0),
            lastVisit: customerSales
              .slice()
              .sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date))[0]?.sale_date
          });
          return customers;
        }, []);
      rows = customerRows.map((customer) => ({
        Customer: customer.name,
        Phone: customer.phone,
        Sales: customer.salesCount,
        'Total Spent': (customer.totalCents / 100).toFixed(2),
        'Last Visit': formatDateTime(customer.lastVisit)
      }));
    }
    downloadExcel(`dashboard-${detailPanel.page}-details.xls`, rows);
  };

  const getTimelineRange = (key) => {
    if (period === 'month') {
      const [year, month] = key.split('-').map(Number);
      const first = new Date(year, month - 1, 1);
      const last = new Date(year, month, 0);
      return { startDate: toDateKey(first), endDate: toDateKey(last) };
    }
    const first = new Date(`${key}T12:00:00`);
    const last = new Date(first);
    if (period === 'week') last.setDate(first.getDate() + 6);
    return { startDate: toDateKey(first), endDate: toDateKey(last) };
  };

  const categories = useMemo(
    () => [...new Set(sales.map((sale) => sale.category || 'General'))].sort(),
    [sales]
  );

  const filteredSales = useMemo(
    () => category === 'all' ? sales : sales.filter((sale) => (sale.category || 'General') === category),
    [sales, category]
  );

  const getSaleItems = (sale) => {
    if (sale.item_type === 'cart' && Array.isArray(sale.sale_items)) {
      return sale.sale_items;
    }
    return [{
      item_type: sale.item_type || 'service',
      item_name: sale.service_name,
      category: sale.category,
      total_cents: sale.total_cents
    }];
  };

  const metrics = useMemo(() => {
    const completed = filteredSales.filter((sale) => sale.status !== 'refunded');
    const totalCents = completed.reduce((sum, sale) => sum + Number(sale.total_cents || 0), 0);
    const customerCounts = completed.reduce((counts, sale) => {
      counts[sale.customer_id] = (counts[sale.customer_id] || 0) + 1;
      return counts;
    }, {});
    const repeatCustomers = Object.values(customerCounts).filter((count) => count > 1).length;
    const rangeStart = new Date(`${startDate}T00:00:00`);
    const rangeEnd = new Date(`${endDate}T23:59:59`);
    const walkInCustomers = new Set(
      completed
        .filter((sale) => {
          const saleDate = new Date(sale.sale_date);
          return saleDate >= rangeStart && saleDate <= rangeEnd;
        })
        .map((sale) => sale.customer_id)
    );
    const serviceCounts = completed.reduce((counts, sale) => {
      getSaleItems(sale)
        .filter((item) => item.item_type !== 'product')
        .forEach((item) => {
          const key = item.item_name || 'Unknown service';
          counts[key] = (counts[key] || 0) + Number(item.quantity || 1);
        });
      return counts;
    }, {});
    const mostPopularService = Object.entries(serviceCounts).sort((a, b) => b[1] - a[1])[0];

    return {
      totalCents,
      averageBillCents: completed.length ? totalCents / completed.length : 0,
      repeatCustomers,
      walkInsInRange: walkInCustomers.size,
      mostPopularService: mostPopularService?.[0] || '—',
      saleCount: completed.length
    };
  }, [filteredSales, startDate, endDate]);

  const timeline = useMemo(() => {
    const groups = {};
    filteredSales.filter((sale) => sale.status !== 'refunded').forEach((sale) => {
      const date = new Date(sale.sale_date);
      let key = toDateKey(date);
      if (period === 'month') {
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      } else if (period === 'week') {
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        key = toDateKey(weekStart);
      }
      groups[key] = (groups[key] || 0) + Number(sale.total_cents || 0);
    });
    return Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, cents]) => ({ key, cents }));
  }, [filteredSales, period]);

  const categoryBreakdown = useMemo(() => {
    const groups = {};
    filteredSales.filter((sale) => sale.status !== 'refunded').forEach((sale) => {
      getSaleItems(sale).forEach((item) => {
        if (item.item_type === 'product') return;
        const key = item.item_name || sale.service_name || 'Unknown service';
        groups[key] = (groups[key] || 0) + Number(item.total_cents || 0);
      });
    });
    return Object.entries(groups)
      .sort(([, a], [, b]) => b - a)
      .map(([name, cents]) => ({ name, cents }));
  }, [filteredSales]);

  const itemTypeBreakdown = useMemo(() => {
    const groups = { service: 0, product: 0 };
    filteredSales.filter((sale) => sale.status !== 'refunded').forEach((sale) => {
      getSaleItems(sale).forEach((item) => {
        const type = item.item_type === 'product' ? 'product' : 'service';
        groups[type] += Number(item.total_cents || 0);
      });
    });
    return [
      { name: 'Service sales', cents: groups.service },
      { name: 'Product sales', cents: groups.product }
    ];
  }, [filteredSales]);

  const productBreakdown = useMemo(() => {
    const groups = {};
    filteredSales
      .filter((sale) => sale.status !== 'refunded')
      .forEach((sale) => {
        getSaleItems(sale)
          .filter((item) => item.item_type === 'product')
          .forEach((item) => {
            const name = item.item_name || sale.products?.name || 'Product';
            groups[name] = (groups[name] || 0) + Number(item.total_cents || 0);
          });
      });
    return Object.entries(groups)
      .sort(([, a], [, b]) => b - a)
      .map(([name, cents]) => ({ name, cents }));
  }, [filteredSales]);

  const stylistPerformance = useMemo(() => {
    return stylists.map((stylist) => {
      const stylistSales = filteredSales.filter(
        (sale) => sale.stylist_id === stylist.id && sale.status !== 'refunded'
      );
      const rangeStart = new Date(`${startDate}T00:00:00`);
      const rangeEnd = new Date(`${endDate}T23:59:59`);
      const rangeSales = stylistSales.filter((sale) => {
        const saleDate = new Date(sale.sale_date);
        return saleDate >= rangeStart && saleDate <= rangeEnd;
      });
      const sum = (rows) => rows.reduce((total, sale) => total + Number(sale.total_cents || 0), 0);
      const serviceSales = rangeSales.flatMap((sale) =>
        getSaleItems(sale).filter((item) => item.item_type !== 'product')
      );
      const productSales = rangeSales.flatMap((sale) =>
        getSaleItems(sale).filter((item) => item.item_type === 'product')
      );
      const dailyTarget = Number(stylist.daily_target_cents || 0);
      const rangeDays = Math.max(
        1,
        Math.round((rangeEnd - rangeStart) / (24 * 60 * 60 * 1000))
      );
      const rangeAchieved = sum(rangeSales);
      const rangeTarget = period === 'month'
        ? dailyTarget * new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
        : period === 'week'
          ? dailyTarget * 7
          : dailyTarget * rangeDays;
      const periodGroups = {};
      rangeSales.forEach((sale) => {
        const date = new Date(sale.sale_date);
        let key = toDateKey(date);
        if (period === 'month') {
          key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        } else if (period === 'week') {
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          key = toDateKey(weekStart);
        }
        periodGroups[key] = (periodGroups[key] || 0) + Number(sale.total_cents || 0);
      });
      const periodTimeline = Object.entries(periodGroups)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, cents]) => ({ key, cents }));

      return {
        id: stylist.id,
        name: stylist.name,
        specialization: stylist.specialization || 'General',
        status: stylist.status,
        salesCount: rangeSales.length,
        serviceCount: serviceSales.length,
        productCount: productSales.length,
        serviceRevenue: sum(serviceSales),
        productRevenue: sum(productSales),
        serviceProductChart: [
          { label: 'Service', value: sum(serviceSales) },
          { label: 'Product', value: sum(productSales) }
        ],
        periodTimeline,
        achievedDaily: rangeAchieved,
        dailyTarget: rangeTarget,
        rawDailyTarget: dailyTarget,
        dailyRemaining: Math.max(rangeTarget - rangeAchieved, 0),
        dailyPercent: rangeTarget ? Math.round(rangeAchieved * 100 / rangeTarget) : 0
      };
    });
  }, [stylists, filteredSales, startDate, endDate, period]);

  useEffect(() => {
    if (!selectedStylistId && stylistPerformance.length) {
      setSelectedStylistId(stylistPerformance[0].id);
    }
  }, [stylistPerformance, selectedStylistId]);

  const maxTimeline = Math.max(...timeline.map((item) => item.cents), 1);
  const maxCategory = Math.max(...categoryBreakdown.map((item) => item.cents), 1);

  const exportExcelCsv = () => {
    downloadExcel(
      `sales-summary-${startDate}-to-${endDate}.csv`,
      filteredSales.map((sale) => ({
        'Sale Date': formatDateTime(sale.sale_date),
        Customer: sale.customers?.name || '',
        Phone: sale.customers?.phone || '',
        Item: sale.sale_items?.map((item) => item.item_name).join(', ') || sale.service_name,
        'Item Type': sale.item_type === 'cart'
          ? 'service & product'
          : sale.item_type || 'service',
        Category: sale.sale_items?.map((item) => item.category).filter((value, index, values) => values.indexOf(value) === index).join(', ') || sale.category,
        Stylist: sale.stylists?.name || '',
        Quantity: sale.quantity,
        'Unit Price': (Number(sale.unit_price_cents || 0) / 100).toFixed(2),
        Discount: (Number(sale.discount_cents || 0) / 100).toFixed(2),
        Total: (Number(sale.total_cents || 0) / 100).toFixed(2),
        'Payment Method': sale.payment_method,
        Status: sale.status,
        Created: formatDateTime(sale.created_at),
        Updated: formatDateTime(sale.updated_at)
      }))
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Business intelligence</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Sales Summary</h2>
          <p className="mt-2 text-sm text-foreground/60">Service, product, category and repeat-customer analysis.</p>
        </div>
        <button onClick={exportExcelCsv} disabled={!filteredSales.length} className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold hover:border-primary disabled:opacity-50">
          <Download className="h-4 w-4" /> Export Excel CSV
        </button>
      </div>

      <div className="mb-6 rounded-2xl border border-border/80 bg-card p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
          <label className="lg:w-[150px]">
            <span className="mb-2 block text-xs font-medium text-foreground/60">From</span>
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="lg:w-[150px]">
            <span className="mb-2 block text-xs font-medium text-foreground/60">To</span>
            <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="lg:w-[180px]">
            <span className="mb-2 block text-xs font-medium text-foreground/60">Category</span>
            <CustomSelect
              value={category}
              onChange={setCategory}
              options={[{ value: 'all', label: 'All categories' }, ...categories.map((item) => ({ value: item, label: item }))]}
              className="min-w-44"
            />
          </label>
          <div>
            <span className="mb-2 block text-xs font-medium text-foreground/60">Timeline</span>
            <div className="flex flex-wrap rounded-xl border border-border p-1">
              <button onClick={() => applyTimeline('day')} className={`rounded-lg px-3 py-1.5 text-sm ${period === 'day' ? 'bg-primary text-white' : ''}`}>Day</button>
              <button onClick={() => applyTimeline('week')} className={`rounded-lg px-3 py-1.5 text-sm ${period === 'week' ? 'bg-primary text-white' : ''}`}>Week</button>
              <button onClick={() => applyTimeline('month')} className={`rounded-lg px-3 py-1.5 text-sm ${period === 'month' ? 'bg-primary text-white' : ''}`}>Month</button>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2 text-xs text-foreground/50"><Filter className="h-4 w-4" /> {filteredSales.length} sales</div>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}

      {detailPanel && (
        <div id="dashboard-detail-panel" className="mb-6 rounded-2xl border border-border bg-card p-5">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">Filtered report details</p>
              <h3 className="mt-1 text-lg font-semibold">
                {detailPanel.page === 'customers'
                  ? 'Matching customers'
                  : detailPanel.page === 'services'
                    ? 'Matching services'
                    : detailPanel.page === 'products'
                      ? 'Matching products'
                      : detailPanel.page === 'stylists'
                        ? 'Matching stylist'
                        : 'Matching sales'}
              </h3>
              <p className="mt-1 text-sm text-foreground/50">{getDetailContextLabel()}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button type="button" onClick={exportDetailPanel} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-background">
                Export Excel
              </button>
              <button type="button" onClick={closeDetailPanel} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-background">
                Close
              </button>
            </div>
          </div>

          {detailPanel.page === 'sales-point' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
                  <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Item</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Total</th></tr>
                </thead>
                <tbody>
                  {filteredSales.filter((sale) => {
                    if (detailPanel.saleId && sale.id !== detailPanel.saleId) return false;
                    if (detailPanel.itemType && (sale.item_type || 'service') !== detailPanel.itemType) return false;
                    const saleDate = new Date(sale.sale_date);
                    if (detailPanel.startDate && saleDate < new Date(`${detailPanel.startDate}T00:00:00`)) return false;
                    if (detailPanel.endDate && saleDate > new Date(`${detailPanel.endDate}T23:59:59`)) return false;
                    return true;
                  }).map((sale) => (
                    <tr key={sale.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3">{formatDateTime(sale.sale_date)}</td>
                      <td className="px-4 py-3">{sale.customers?.name || '—'}</td>
                      <td className="px-4 py-3">
                        {(sale.sale_items || []).map((item) => item.item_name).join(', ') || sale.service_name}
                      </td>
                      <td className="px-4 py-3 capitalize">
                        {sale.item_type === 'cart'
                          ? 'service & product'
                          : sale.item_type || 'service'}
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatINR(sale.total_cents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {detailPanel.page === 'customers' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Sales</th>
                    <th className="px-4 py-3">Total spent</th>
                    <th className="px-4 py-3">Last visit</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSales
                    .filter((sale) => !detailPanel.customerIds || detailPanel.customerIds.includes(sale.customer_id))
                    .reduce((customers, sale) => {
                      if (!sale.customers?.name || customers.some((item) => item.id === sale.customer_id)) return customers;
                      const customerSales = filteredSales.filter((item) => item.customer_id === sale.customer_id);
                      customers.push({
                        id: sale.customer_id,
                        name: sale.customers.name,
                        phone: sale.customers.phone || '—',
                        salesCount: customerSales.length,
                        totalCents: customerSales.reduce((sum, item) => sum + Number(item.total_cents || 0), 0),
                        lastVisit: customerSales
                          .slice()
                          .sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date))[0]?.sale_date
                      });
                      return customers;
                    }, [])
                    .map((customer) => (
                      <tr key={customer.id} className="border-b border-border last:border-0">
                        <td className="px-4 py-3 font-medium">{customer.name}</td>
                        <td className="px-4 py-3">{customer.phone}</td>
                        <td className="px-4 py-3">{customer.salesCount}</td>
                        <td className="px-4 py-3 font-semibold">{formatINR(customer.totalCents)}</td>
                        <td className="px-4 py-3 text-xs text-foreground/50">{formatDateTime(customer.lastVisit)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {detailPanel.page === 'services' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
                  <tr>
                    <th className="px-4 py-3">Service</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Sales</th>
                    <th className="px-4 py-3">Revenue</th>
                    <th className="px-4 py-3">Average sale</th>
                  </tr>
                </thead>
                <tbody>
              {filteredSales
                .flatMap((sale) => getSaleItems(sale).filter((item) => item.item_type !== 'product'))
                .filter((item) => !detailPanel.category || item.category === detailPanel.category)
                .filter((item) => !detailPanel.search ||
                  String(item.item_name || '').trim().toLowerCase() ===
                  String(detailPanel.search).trim().toLowerCase())
                .reduce((services, item) => {
                  const existing = services.find((service) => service.name === item.item_name);
                  if (existing) {
                    existing.salesCount += 1;
                    existing.totalCents += Number(item.total_cents || 0);
                  } else {
                    services.push({
                      name: item.item_name,
                      category: item.category,
                      salesCount: 1,
                      totalCents: Number(item.total_cents || 0)
                    });
                  }
                  return services;
                }, [])
                .map((service) => (
                  <tr key={service.name} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium">{service.name}</td>
                    <td className="px-4 py-3">{service.category}</td>
                    <td className="px-4 py-3">{service.salesCount}</td>
                    <td className="px-4 py-3 font-semibold">{formatINR(service.totalCents)}</td>
                    <td className="px-4 py-3">{formatINR(service.totalCents / service.salesCount)}</td>
                  </tr>
                ))}
                {!filteredSales
                  .flatMap((sale) => getSaleItems(sale).filter((item) => item.item_type !== 'product'))
                  .filter((item) => !detailPanel.category || item.category === detailPanel.category)
                  .filter((item) => !detailPanel.search ||
                    String(item.item_name || '').trim().toLowerCase() ===
                    String(detailPanel.search).trim().toLowerCase())
                  .length && (
                    <tr>
                      <td colSpan="5" className="px-4 py-10 text-center text-sm text-foreground/50">
                        No matching service sales found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {detailPanel.page === 'products' && (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {productBreakdown
                .filter((item) => !detailPanel.productNames || detailPanel.productNames.includes(item.name))
                .map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-4 bg-background px-4 py-3">
                    <p className="font-medium">{item.name}</p>
                    <p className="font-semibold">{formatINR(item.cents)}</p>
                  </div>
                ))}
            </div>
          )}

          {detailPanel.page === 'stylists' && (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {stylistPerformance
                .filter((stylist) => !detailPanel.search || stylist.name === detailPanel.search)
                .map((stylist) => (
                  <div key={stylist.id} className="flex items-center justify-between gap-4 bg-background px-4 py-3">
                    <div>
                      <p className="font-medium">{stylist.name}</p>
                      <p className="mt-1 text-xs text-foreground/50">{stylist.salesCount} sales in the selected range</p>
                    </div>
                    <p className="font-semibold">{formatINR(stylist.serviceRevenue + stylist.productRevenue)}</p>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: 'Total Sales', value: formatINR(metrics.totalCents), icon: WalletCards, color: 'text-success' },
          { label: 'Average Bill Value', value: formatINR(metrics.averageBillCents), icon: TrendingUp, color: 'text-primary' },
          { label: 'Repeat Customers', value: String(metrics.repeatCustomers), icon: Users, color: 'text-warning' },
          { label: 'Walk-ins', value: String(metrics.walkInsInRange), icon: Users, color: 'text-chart-2' },
          { label: 'Most Used Service', value: metrics.mostPopularService, icon: TrendingUp, color: 'text-success' }
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => openRecords(
              item.label === 'Most Used Service'
                ? 'services'
                : item.label === 'Repeat Customers' || item.label === 'Walk-ins'
                  ? 'customers'
                  : 'sales-point'
              ,
              item.label === 'Most Used Service'
                ? { search: metrics.mostPopularService }
                : item.label === 'Repeat Customers'
                  ? { metricLabel: 'Repeat Customers', customerIds: [...new Set(filteredSales.filter((sale) => {
                      const count = filteredSales.filter((entry) => entry.customer_id === sale.customer_id).length;
                      return count > 1;
                    }).map((sale) => sale.customer_id))] }
                  : item.label === 'Walk-ins'
                    ? { metricLabel: 'Walk-ins', customerIds: [...new Set(filteredSales.filter((sale) => {
                        const saleDate = new Date(sale.sale_date);
                        return saleDate >= new Date(`${startDate}T00:00:00`) &&
                          saleDate <= new Date(`${endDate}T23:59:59`);
                      }).map((sale) => sale.customer_id))] }
                    : {}
            )}
            className="group rounded-2xl border border-border/80 bg-card p-5 text-left shadow-[0_8px_26px_rgba(15,23,42,0.035)] transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_14px_34px_rgba(15,23,42,0.08)]"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-foreground/50">{item.label}</p>
              <item.icon className={`h-5 w-5 ${item.color}`} />
            </div>
            <p className="mt-3 text-2xl font-bold">{item.value}</p>
          </button>
        ))}
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_8px_26px_rgba(15,23,42,0.035)]">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">Revenue performance</p>
              <h3 className="mt-1 font-semibold">{period === 'day' ? 'Daily' : period === 'week' ? 'Weekly' : 'Monthly'} sales trend</h3>
            </div>
            <span className="rounded-full bg-background px-3 py-1 text-xs text-foreground/50">{metrics.saleCount} records</span>
          </div>
          <div className="overflow-x-auto border-b border-l border-border">
            <div className="flex h-56 min-w-[720px] items-end gap-2 px-2 pt-4">
            {timeline.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => openRecords('sales-point', getTimelineRange(item.key))}
                className="flex h-full flex-1 flex-col items-center justify-end gap-2 rounded-lg px-1 transition hover:bg-background"
              >
                <span className="text-[10px] font-semibold">{formatINR(item.cents)}</span>
                <div
                  className="w-full max-w-10 rounded-t-lg bg-primary transition-all"
                  style={{ height: `${Math.max((item.cents / maxTimeline) * 100, 5)}%` }}
                />
                <span className="text-[10px] text-foreground/50">
                  {period === 'month'
                    ? item.key
                    : period === 'week'
                      ? formatDate(item.key)
                      : formatDate(item.key).replace(/ \d{4}$/, '')}
                </span>
              </button>
            ))}
            {!loading && timeline.length === 0 && <p className="py-10 text-center text-sm text-foreground/50">No sales in this range.</p>}
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_8px_26px_rgba(15,23,42,0.035)]">
          <div className="mb-5">
            <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">Service performance</p>
            <h3 className="mt-1 font-semibold">Service sales by service</h3>
          </div>
          <div className="overflow-x-auto border-b border-l border-border">
            <div className="flex h-56 min-w-[620px] items-end gap-2 px-2 pt-4">
          {categoryBreakdown.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => openRecords('services', { search: item.name })}
              className="flex h-full flex-1 flex-col items-center justify-end gap-2 rounded-lg px-1 transition hover:bg-background"
            >
              <span className="text-[10px] font-semibold">{formatINR(item.cents)}</span>
              <div
                className="w-full max-w-10 rounded-t-lg bg-success transition-all"
                style={{ height: `${Math.max((item.cents / maxCategory) * 100, 5)}%` }}
              />
              <span className="max-w-full truncate text-[10px] text-foreground/50">{item.name}</span>
            </button>
          ))}
          {!loading && categoryBreakdown.length === 0 && <p className="py-10 text-center text-sm text-foreground/50">No service sales in this range.</p>}
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-5">
            <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">Product performance</p>
            <h3 className="mt-1 font-semibold">Product sales by item</h3>
          </div>
          <div className="overflow-x-auto border-b border-l border-border">
            <div className="flex h-56 min-w-[620px] items-end gap-2 px-2 pt-4">
              {productBreakdown.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => openRecords('products', { productNames: [item.name] })}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-2 rounded-lg px-1 transition hover:bg-background"
                >
                  <span className="text-[10px] font-semibold">{formatINR(item.cents)}</span>
                  <div
                    className="w-full max-w-10 rounded-t-lg bg-primary transition-all"
                    style={{ height: `${Math.max((item.cents / Math.max(...productBreakdown.map((entry) => entry.cents), 1)) * 100, 5)}%` }}
                  />
                  <span className="max-w-full truncate text-[10px] text-foreground/50">{item.name}</span>
                </button>
              ))}
              {!loading && productBreakdown.length === 0 && (
                <p className="py-10 text-center text-sm text-foreground/50">No product sales in this range.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <section className="mb-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">Stylist performance</p>
            <h3 className="mt-1 text-xl font-semibold">Stylist Sales & Targets</h3>
            <p className="mt-1 text-sm text-foreground/50">Service and product sales with daily target progress for the selected date range.</p>
          </div>
          <span className="w-fit rounded-full bg-background px-3 py-1 text-xs text-foreground/50">{stylistPerformance.length} stylists</span>
        </div>

        <div className="mb-5 max-w-md">
          <label className="mb-2 block text-sm font-medium">Select stylist</label>
          <CustomSelect
            value={selectedStylistId}
            onChange={setSelectedStylistId}
            placeholder="Select a stylist"
            options={stylistPerformance.map((stylist) => ({
              value: stylist.id,
              label: stylist.name
            }))}
          />
        </div>

        <div className="grid gap-5">
          {stylistPerformance
            .filter((stylist) => !selectedStylistId || stylist.id === selectedStylistId)
            .map((stylist) => (
            <button key={stylist.id} type="button" onClick={() => openRecords('stylists', { search: stylist.name })} className="rounded-2xl border border-border bg-background p-5 text-left transition hover:border-primary/40 hover:shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{stylist.name}</p>
                  <p className="mt-1 text-xs text-foreground/50">{stylist.specialization} · {stylist.status}</p>
                </div>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{stylist.salesCount} sales</span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-4">
                  <p className="text-xs font-medium text-foreground/50">Service sales</p>
                  <p className="mt-2 text-xl font-bold">{formatINR(stylist.serviceRevenue)}</p>
                  <p className="mt-1 text-xs text-foreground/40">{stylist.serviceCount} transactions</p>
                </div>

                <div className="mt-5 rounded-xl border border-border bg-card p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-medium text-foreground/50">Sales mix</p>
                    <p className="text-xs text-foreground/40">Service vs product</p>
                  </div>
                  <div className="flex h-28 items-end gap-4">
                    {stylist.serviceProductChart.map((item) => {
                      const maxValue = Math.max(
                        ...stylist.serviceProductChart.map((entry) => entry.value),
                        1
                      );
                      const height = item.value > 0
                        ? Math.max((item.value / maxValue) * 100, 8)
                        : 0;
                      return (
                        <div key={item.label} className="flex flex-1 flex-col items-center justify-end">
                          <p className="mb-2 text-xs font-semibold">{formatINR(item.value)}</p>
                          <div className="flex h-16 w-full items-end rounded-lg bg-background p-1">
                            <div
                              className={`w-full rounded-md ${item.label === 'Service' ? 'bg-primary' : 'bg-success'}`}
                              style={{ height: `${height}%` }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-foreground/50">{item.label}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <p className="text-xs font-medium text-foreground/50">Product sales</p>
                  <p className="mt-2 text-xl font-bold">{formatINR(stylist.productRevenue)}</p>
                  <p className="mt-1 text-xs text-foreground/40">{stylist.productCount} transactions</p>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">
                      {period === 'day'
                        ? 'Daily target status'
                        : period === 'week'
                          ? 'Weekly target status'
                          : 'Monthly target status'}
                    </p>
                    <p className="mt-1 text-xs text-foreground/50">
                      Achieved {formatINR(stylist.achievedDaily)} of {formatINR(stylist.dailyTarget)}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    stylist.dailyPercent >= 100
                      ? 'bg-success/10 text-success'
                      : 'bg-warning/10 text-warning'
                  }`}>
                    {stylist.dailyPercent >= 100 ? 'Target achieved' : 'Target not achieved'}
                  </span>
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <p className="text-2xl font-bold">{stylist.dailyPercent}%</p>
                  <p className="text-xs text-foreground/50">
                    {formatINR(stylist.dailyRemaining)} remaining
                  </p>
                </div>
                <p className={`mt-2 text-xs font-semibold ${
                  stylist.dailyPercent >= 100 ? 'text-success' : 'text-warning'
                }`}>
                  {stylist.name} — {stylist.dailyPercent >= 100 ? 'Target achieved' : 'Target not achieved'}
                </p>
                <div className="mt-3 overflow-x-auto border-b border-l border-border">
                  <div
                    className="flex h-40 items-end gap-2 px-3 pt-4"
                    style={{ minWidth: `${Math.max(220, stylist.periodTimeline.length * 72)}px` }}
                  >
                    {stylist.periodTimeline.map((item) => {
                      const maxValue = Math.max(
                        ...stylist.periodTimeline.map((entry) => entry.cents),
                        1
                      );
                      const dailyTarget = Number(stylist.rawDailyTarget || 0);
                      const periodTarget = period === 'day'
                        ? dailyTarget
                        : period === 'week'
                          ? dailyTarget
                          : dailyTarget * new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
                      const achieved = item.cents >= periodTarget;
                      return (
                        <div key={item.key} className="flex h-full flex-1 flex-col items-center justify-end">
                          <span className="mb-2 text-[10px] font-semibold">{formatINR(item.cents)}</span>
                          <div
                            className="w-full max-w-12 rounded-t-lg bg-primary"
                            style={{ height: `${Math.max((item.cents / maxValue) * 100, 5)}%` }}
                          />
                          <span className="mt-2 max-w-full truncate text-[10px] text-foreground/50">
                            {period === 'month'
                              ? item.key
                              : formatDate(item.key).replace(/ \d{4}$/, '')}
                          </span>
                          <span className={`mt-1 text-[9px] font-semibold ${
                            achieved ? 'text-success' : 'text-warning'
                          }`}>
                            {achieved ? 'Achieved' : 'Not achieved'}
                          </span>
                        </div>
                      );
                    })}
                    {stylist.periodTimeline.length === 0 && (
                      <p className="w-full py-12 text-center text-xs text-foreground/50">
                        No sales in this range.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </button>
          ))}
          {!loading && stylistPerformance.length === 0 && <p className="py-8 text-sm text-foreground/50">No stylists found.</p>}
        </div>
      </section>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        {itemTypeBreakdown.map((item) => (
          <button key={item.name} type="button" onClick={() => openRecords('sales-point', { itemType: item.name === 'Product sales' ? 'product' : 'service' })} className="rounded-2xl border border-border bg-card p-5 text-left transition hover:border-primary/40 hover:shadow-lg">
            <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">{item.name}</p>
            <p className="mt-3 text-2xl font-bold">{formatINR(item.cents)}</p>
          </button>
        ))}
      </div>

      <div className="mb-6 w-full rounded-2xl border border-border bg-card p-5">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">Product report</p>
            <h3 className="mt-1 font-semibold">Product sales by item</h3>
          </div>
          <span className="rounded-full bg-background px-3 py-1 text-xs text-foreground/50">{productBreakdown.length} products</span>
        </div>
        <div className="grid gap-6 md:grid-cols-[260px_1fr] md:items-center">
          <div className="relative mx-auto h-56 w-56">
            <div
              className="h-full w-full rounded-full shadow-inner"
              style={{
                background: productBreakdown.length
                  ? `conic-gradient(${productBreakdown.map((item, index) => {
                      const total = productBreakdown.reduce((sum, entry) => sum + entry.cents, 0);
                      const start = productBreakdown.slice(0, index).reduce((sum, entry) => sum + entry.cents, 0);
                      const startPercent = total ? (start / total) * 100 : 0;
                      const endPercent = total ? ((start + item.cents) / total) * 100 : 0;
                      const colors = ['#18181b', '#52525b', '#71717a', '#a1a1aa', '#d4d4d8', '#52525b'];
                      return `${colors[index % colors.length]} ${startPercent}% ${endPercent}%`;
                    }).join(', ')})`
                  : '#e4e4e7'
              }}
            />
            <div className="absolute inset-8 flex items-center justify-center rounded-full bg-card shadow-sm">
              <div className="text-center">
                <p className="text-xs text-foreground/50">Product sales</p>
                <p className="mt-1 text-lg font-bold">
                  {formatINR(productBreakdown.reduce((sum, item) => sum + item.cents, 0))}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {productBreakdown.map((item, index) => {
              const total = productBreakdown.reduce((sum, entry) => sum + entry.cents, 0);
              const percent = total ? Math.round(item.cents * 100 / total) : 0;
              const colors = ['#18181b', '#52525b', '#71717a', '#a1a1aa', '#d4d4d8', '#52525b'];
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => openRecords('products', { productNames: [item.name] })}
                  className="flex w-full items-center justify-between rounded-xl border border-border bg-background px-4 py-3 text-left transition hover:border-primary/40"
                >
                  <span className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full" style={{ background: colors[index % colors.length] }} />
                    <span>
                      <span className="block text-sm font-medium">{item.name}</span>
                      <span className="text-xs text-foreground/50">{percent}% of product sales</span>
                    </span>
                  </span>
                  <span className="text-sm font-semibold">{formatINR(item.cents)}</span>
                </button>
              );
            })}
            {!loading && productBreakdown.length === 0 && <p className="py-8 text-sm text-foreground/50">No product sales in this range.</p>}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
            <tr><th className="px-5 py-4">Date</th><th className="px-5 py-4">Customer</th><th className="px-5 py-4">Item</th><th className="px-5 py-4">Type</th><th className="px-5 py-4">Category</th><th className="px-5 py-4">Total</th><th className="px-5 py-4">Created</th><th className="px-5 py-4">Updated</th></tr>
          </thead>
          <tbody>
            {filteredSales.map((sale) => (
              <tr
                key={sale.id}
                onClick={() => openRecords('sales-point', { saleId: sale.id })}
                className="cursor-pointer border-b border-border last:border-0 hover:bg-background"
              >
                <td className="px-5 py-4">{formatDateTime(sale.sale_date)}</td>
                <td className="px-5 py-4">{sale.customers?.name || '—'}</td>
                <td className="px-5 py-4">
                  {(sale.sale_items || []).map((item) => item.item_name).join(', ') || sale.service_name}
                </td>
                <td className="px-5 py-4 capitalize">
                  {sale.item_type === 'cart'
                    ? 'service & product'
                    : sale.item_type || 'service'}
                </td>
                <td className="px-5 py-4">
                  {(sale.sale_items || []).map((item) => item.category).filter((value, index, values) => values.indexOf(value) === index).join(', ') || sale.category}
                </td>
                <td className="px-5 py-4 font-semibold">{formatINR(sale.total_cents)}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(sale.created_at)}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(sale.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && filteredSales.length === 0 && <p className="py-12 text-center text-sm text-foreground/50">No sales found.</p>}
      </div>
    </div>
  );
};

export default SalesSummary;
