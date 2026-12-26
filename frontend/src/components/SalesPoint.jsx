import React, { useEffect, useMemo, useState } from 'react';
import { Plus, ReceiptIndianRupee } from 'lucide-react';
import { supabase } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import {
  formatINR,
  formatDateTime,
  getErrorMessage,
  toLocalInputValue
} from '../utils/salon';

const emptyForm = {
  customerId: '',
  customerName: '',
  customerPhone: '',
  itemType: 'service',
  serviceId: '',
  productId: '',
  stylistId: '',
  quantity: 1,
  discountPercent: 0,
  saleDate: toLocalInputValue(new Date()),
  paymentMethod: 'cash',
  status: 'completed',
  notes: ''
};

const SalesPoint = ({ session, navigationContext }) => {
  const userId = session.user.id;
  const [form, setForm] = useState(emptyForm);
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [products, setProducts] = useState([]);
  const [stylists, setStylists] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [whatsappLink, setWhatsappLink] = useState('');
  const [contextFilter, setContextFilter] = useState(null);
  const [cartItems, setCartItems] = useState([]);

  const selectedService = useMemo(
    () => services.find((service) => service.id === form.serviceId),
    [services, form.serviceId]
  );
  const selectedProduct = useMemo(
    () => products.find((product) => product.id === form.productId),
    [products, form.productId]
  );
  const selectedItem = form.itemType === 'product' ? selectedProduct : selectedService;
  const quantity = form.itemType === 'product' ? Number(form.quantity || 1) : 1;

  const subtotalCents = cartItems.reduce(
    (sum, item) => sum + item.price_cents * item.quantity,
    0
  );
  const discountPercent = Math.min(100, Math.max(0, Number(form.discountPercent || 0)));
  const discountCents = Math.round(subtotalCents * discountPercent / 100);
  const totalCents = Math.max(0, subtotalCents - discountCents);

  const filteredCustomers = useMemo(
    () => {
      const query = customerSearch.replace(/\D/g, '');
      if (!query) return [];
      return customers.filter((customer) =>
        String(customer.phone || '').replace(/\D/g, '').includes(query)
      );
    },
    [customers, customerSearch]
  );

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      let salesQuery = supabase
        .from('sales')
        .select('*, customers(name), services(name), products(name), stylists(name)')
        .eq('user_id', userId)
        .order('sale_date', { ascending: false })
        .limit(250);
      if (navigationContext?.startDate) {
        salesQuery = salesQuery.gte('sale_date', `${navigationContext.startDate}T00:00:00`);
      }
      if (navigationContext?.endDate) {
        salesQuery = salesQuery.lte('sale_date', `${navigationContext.endDate}T23:59:59`);
      }

      const [customerResult, serviceResult, productResult, stylistResult, salesResult] = await Promise.all([
        supabase.from('customers').select('*').eq('user_id', userId).order('name'),
        supabase.from('services').select('*').eq('user_id', userId).eq('active', true).order('name'),
        supabase.from('products').select('*').eq('user_id', userId).eq('active', true).order('name'),
        supabase.from('stylists').select('*').eq('user_id', userId).eq('status', 'active').order('name'),
        salesQuery
      ]);
      const queryError = [customerResult.error, serviceResult.error, productResult.error, stylistResult.error, salesResult.error].find(Boolean);
      if (queryError) throw queryError;
      setCustomers(customerResult.data || []);
      setServices(serviceResult.data || []);
      setProducts(productResult.data || []);
      setStylists(stylistResult.data || []);
      setSales(salesResult.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load sales point data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [userId, navigationContext?.startDate, navigationContext?.endDate]);

  useEffect(() => {
    setContextFilter(navigationContext);
    if (navigationContext?.itemType) {
      setForm((current) => ({ ...current, itemType: navigationContext.itemType }));
    }
  }, [navigationContext]);

  const filteredSales = useMemo(() => {
    if (!contextFilter) return sales;
    return sales.filter((sale) => {
      if (contextFilter.saleId && sale.id !== contextFilter.saleId) return false;
      if (contextFilter.itemType && (sale.item_type || 'service') !== contextFilter.itemType) return false;
      if (contextFilter.category && contextFilter.category !== 'all' && sale.category !== contextFilter.category) return false;
      return true;
    });
  }, [sales, contextFilter]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const addCartItem = () => {
    if (!selectedItem) return;
    if (form.itemType === 'product' && selectedProduct.stock_quantity < quantity) {
      setError(`Only ${selectedProduct.stock_quantity} item(s) remain in stock.`);
      return;
    }
    setCartItems((current) => [
      ...current,
      {
        key: `${form.itemType}-${selectedItem.id}-${Date.now()}`,
        item_type: form.itemType,
        item_id: selectedItem.id,
        name: selectedItem.name,
        price_cents: selectedItem.price_cents,
        quantity,
        discount_cents: 0
      }
    ]);
    setError('');
  };

  const updateCartQuantity = (key, nextQuantity) => {
    setCartItems((current) => current.map((item) =>
      item.key === key
        ? { ...item, quantity: Math.max(1, Number(nextQuantity || 1)) }
        : item
    ));
  };

  const removeCartItem = (key) => {
    setCartItems((current) => current.filter((item) => item.key !== key));
  };

  const handlePhoneChange = (phone) => {
    setCustomerSearch(phone);
    setIsNewCustomer(false);
    setForm((current) => ({
      ...current,
      customerPhone: phone,
      customerId: '',
      customerName: ''
    }));

    const normalized = phone.replace(/\D/g, '');
    if (normalized.length < 6) return;

    const existing = customers.find((customer) => {
      const existingPhone = String(customer.phone || '').replace(/\D/g, '');
      return existingPhone === normalized;
    });

    if (existing) {
      setForm((current) => ({
        ...current,
        customerId: existing.id,
        customerName: existing.name,
        customerPhone: existing.phone || phone
      }));
      setCustomerSearch(existing.phone || phone);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    setWhatsappLink('');
    const whatsappWindow = window.open('about:blank', '_blank');
    if (whatsappWindow) whatsappWindow.opener = null;

    try {
      if (cartItems.length === 0) throw new Error('Add at least one service or product.');
      const normalizedPhone = form.customerPhone.replace(/\D/g, '');
      if (normalizedPhone.length < 10) {
        throw new Error('Enter a valid customer phone number with at least 10 digits.');
      }

      const invoiceNumber = `VAL-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
      const { error: saleError } = await supabase.rpc('record_salon_cart_sale', {
        p_customer_id: form.customerId || null,
        p_customer_name: form.customerName.trim() || null,
        p_customer_phone: form.customerPhone.trim(),
        p_stylist_id: form.stylistId || null,
        p_items: cartItems.map((item) => ({
          item_type: item.item_type,
          item_id: item.item_id,
          quantity: item.quantity,
          discount_cents: item.discount_cents
        })),
        p_discount_cents: discountCents,
        p_sale_date: new Date(form.saleDate).toISOString(),
        p_payment_method: form.paymentMethod,
        p_status: form.status,
        p_notes: form.notes.trim() || null,
        p_invoice_number: invoiceNumber
      });
      if (saleError) throw saleError;

      const whatsappPhone = normalizedPhone.length === 10 ? `91${normalizedPhone}` : normalizedPhone;
      const whatsappMessage = [
        `Hello ${form.customerName},`,
        '',
        `Your Valoris invoice ${invoiceNumber} is ready.`,
        ...cartItems.map((item) => `${item.name} × ${item.quantity}`),
        `Subtotal: ${formatINR(subtotalCents)}`,
        discountPercent > 0 ? `Discount: ${discountPercent}% (-${formatINR(discountCents)})` : null,
        `Total: ${formatINR(totalCents)}`,
        `Date: ${formatDateTime(form.saleDate)}`,
        '',
        'Thank you for choosing Valoris.'
      ].filter(Boolean).join('\n');
      const link = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(whatsappMessage)}`;
      setWhatsappLink(link);
      if (whatsappWindow) {
        whatsappWindow.location.href = link;
      } else {
        setNotice('Sale and invoice draft created. Use the WhatsApp button to send it.');
      }

      setNotice(`Sale recorded. Draft invoice ${invoiceNumber} created.`);
      setForm({ ...emptyForm, saleDate: toLocalInputValue(new Date()) });
      setCartItems([]);
      setCustomerSearch('');
      setIsNewCustomer(false);
      await load();
    } catch (err) {
      if (whatsappWindow && !whatsappWindow.closed) whatsappWindow.close();
      setError(getErrorMessage(err, 'Unable to record the sale.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Point of sale</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight">Sales Point</h2>
        <p className="mt-2 text-sm text-foreground/60">Create a customer and record a service sale in one step.</p>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success">{notice}</p>}
      {whatsappLink && (
        <a
          href={whatsappLink}
          target="_blank"
          rel="noreferrer"
          className="mb-5 flex items-center justify-center rounded-xl bg-success px-4 py-3 text-sm font-semibold text-white"
        >
          Open WhatsApp invoice
        </a>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className="mb-2 block text-sm font-medium">Customer phone number</span>
              <div className="relative">
                <input
                  value={customerSearch}
                  onChange={(event) => handlePhoneChange(event.target.value)}
                  inputMode="tel"
                  required
                  placeholder="Enter phone number..."
                  className="premium-input w-full rounded-xl px-4 py-3 text-sm outline-none"
                />
                {customerSearch && !form.customerId && !isNewCustomer && (
                  <div className="absolute inset-x-0 top-full z-20 mt-2 max-h-52 overflow-y-auto rounded-xl border border-border bg-card p-2 shadow-xl">
                    {filteredCustomers.map((customer) => (
                      <button
                        type="button"
                        key={customer.id}
                        onClick={() => {
                          setForm((current) => ({
                            ...current,
                            customerId: customer.id,
                            customerName: customer.name,
                            customerPhone: customer.phone || ''
                          }));
                          setCustomerSearch(customer.phone || '');
                        }}
                        className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-background"
                      >
                        <span className="font-medium">{customer.name}</span>
                        <span className="ml-2 text-foreground/50">{customer.phone}</span>
                      </button>
                    ))}
                    <button type="button" onClick={() => setIsNewCustomer(true)} className="mt-1 w-full rounded-lg border-t border-border px-3 py-2 text-left text-sm font-medium text-primary hover:bg-background">
                      + Add as a new customer
                    </button>
                  </div>
                )}
              </div>
              {form.customerId && (
                <div className="mt-2 flex items-center justify-between rounded-xl bg-success/10 px-3 py-2 text-sm">
                  <span><strong>{form.customerName}</strong> · {form.customerPhone}</span>
                  <button type="button" onClick={() => { update('customerId', ''); update('customerName', ''); setIsNewCustomer(false); setCustomerSearch(form.customerPhone); }} className="text-xs text-foreground/50 hover:text-error">
                    Change
                  </button>
                </div>
              )}
            </div>

            {!form.customerId && isNewCustomer && (
              <>
                <label className="sm:col-span-2">
                  <span className="mb-2 block text-sm font-medium">Customer name</span>
                  <input value={form.customerName} onChange={(event) => update('customerName', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" />
                </label>
              </>
            )}

            <label>
              <span className="mb-2 block text-sm font-medium">Sale type</span>
              <CustomSelect
                value={form.itemType}
                onChange={(value) => update('itemType', value)}
                options={[
                  { value: 'service', label: 'Service' },
                  { value: 'product', label: 'Product' }
                ]}
              />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">{form.itemType === 'product' ? 'Product' : 'Service'}</span>
              {form.itemType === 'product' ? (
                <CustomSelect
                  value={form.productId}
                  onChange={(value) => update('productId', value)}
                  placeholder="Select a product"
                  options={products.map((product) => ({
                    value: product.id,
                    label: `${product.name} — ${formatINR(product.price_cents)} · ${product.stock_quantity} in stock`
                  }))}
                />
              ) : (
                <CustomSelect
                  value={form.serviceId}
                  onChange={(value) => update('serviceId', value)}
                  placeholder="Select a service"
                  options={services.map((service) => ({
                    value: service.id,
                    label: `${service.name} — ${formatINR(service.price_cents)}`
                  }))}
                />
              )}
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Price</span>
              <input readOnly value={selectedItem ? formatINR(selectedItem.price_cents) : '—'} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground/60" />
            </label>
            {form.itemType === 'product' && (
              <label>
                <span className="mb-2 block text-sm font-medium">Quantity</span>
                <input
                  type="number"
                  min="1"
                  max={selectedProduct?.stock_quantity || undefined}
                  value={form.quantity}
                  onChange={(event) => update('quantity', event.target.value)}
                  required
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
                />
              </label>
            )}
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={addCartItem}
                disabled={!selectedItem}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary bg-primary/5 px-4 py-3 text-sm font-semibold text-primary disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Add {form.itemType} to cart
              </button>
            </div>
            <label>
              <span className="mb-2 block text-sm font-medium">Stylist</span>
              <CustomSelect
                value={form.stylistId}
                onChange={(value) => update('stylistId', value)}
                placeholder="Not assigned"
                options={[
                  { value: '', label: 'Not assigned' },
                  ...stylists.map((stylist) => ({ value: stylist.id, label: stylist.name }))
                ]}
              />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Sale date</span>
              <input type="datetime-local" value={form.saleDate} readOnly required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground/60 outline-none" />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Discount (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.discountPercent}
                onChange={(event) => update('discountPercent', event.target.value)}
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Payment method</span>
              <CustomSelect
                value={form.paymentMethod}
                onChange={(value) => update('paymentMethod', value)}
                options={[
                  { value: 'cash', label: 'Cash' },
                  { value: 'card', label: 'Card' },
                  { value: 'upi', label: 'UPI' },
                  { value: 'bank', label: 'Bank transfer' }
                ]}
              />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Status</span>
              <CustomSelect
                value={form.status}
                onChange={(value) => update('status', value)}
                options={[
                  { value: 'completed', label: 'Completed' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'refunded', label: 'Refunded' }
                ]}
              />
            </label>
            <label className="sm:col-span-2">
              <span className="mb-2 block text-sm font-medium">Notes</span>
              <textarea value={form.notes} onChange={(event) => update('notes', event.target.value)} rows="3" className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" />
            </label>
          </div>

          {cartItems.length > 0 && (
            <div className="mt-6 rounded-xl border border-border bg-background p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold">Cart items</h3>
                <span className="text-xs text-foreground/50">{cartItems.length} item(s)</span>
              </div>
              <div className="space-y-3">
                {cartItems.map((item) => (
                  <div key={item.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs capitalize text-foreground/50">{item.item_type} · {formatINR(item.price_cents)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.item_type === 'product' && (
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(event) => updateCartQuantity(item.key, event.target.value)}
                          className="w-20 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                          aria-label={`Quantity for ${item.name}`}
                        />
                      )}
                      <span className="font-semibold">{formatINR(item.price_cents * item.quantity)}</span>
                      <button type="button" onClick={() => removeCartItem(item.key)} className="text-xs text-error">Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-border pt-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs uppercase tracking-wider text-foreground/50">Price breakdown</p>
              <p className="mt-1 text-sm text-foreground/60">Subtotal: {formatINR(subtotalCents)}</p>
              {discountPercent > 0 && (
                <p className="text-sm text-success">
                  Discount ({discountPercent}%): -{formatINR(discountCents)}
                </p>
              )}
              <p className="mt-1 text-3xl font-bold text-primary">{formatINR(totalCents)}</p>
            </div>
            <button disabled={saving || loading} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white disabled:opacity-60">
              <Plus className="h-4 w-4" />
              {saving ? 'Recording…' : 'Record sale'}
            </button>
          </div>
        </form>

        <aside className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ReceiptIndianRupee className="h-5 w-5" /></div>
            <div><h3 className="font-semibold">Recent sales</h3><p className="text-xs text-foreground/50">Latest 5 records</p></div>
          </div>
          <div className="space-y-3">
            {filteredSales.slice(0, 5).map((sale) => (
              <div key={sale.id} className="rounded-xl border border-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="font-medium">{sale.customers?.name || 'Customer'}</p><p className="text-xs text-foreground/50">{sale.services?.name || sale.service_name}</p></div>
                  <p className="font-semibold text-primary">{formatINR(sale.total_cents)}</p>
                </div>
                <p className="mt-3 text-xs text-foreground/50">Created {formatDateTime(sale.created_at)} · Updated {formatDateTime(sale.updated_at)}</p>
              </div>
            ))}
            {!loading && filteredSales.length === 0 && <p className="py-10 text-center text-sm text-foreground/50">No matching sales found.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default SalesPoint;
