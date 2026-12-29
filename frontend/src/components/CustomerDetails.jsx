import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import { downloadExcel, formatDateTime, getErrorMessage, scrollToTop, istInputToIso } from '../utils/salon';

const emptyForm = {
  name: '',
  phone: '',
  address: '',
  gst_number: '',
  plan: 'basic',
  status: 'active',
  last_visit_at: '',
  customer_type: 'adult',
  gender: '',
  parent_name: '',
  audience_type: 'all'
};

const CustomerDetails = ({ session, navigationContext }) => {
  const userId = session.user.id;
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: queryError } = await supabase
        .from('customers')
        .select('*')
        .eq('user_id', userId)
        .order('name');
      if (queryError) throw queryError;
      setCustomers(data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load customers.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [userId]);

  useEffect(() => {
    if (navigationContext?.search) setSearch(navigationContext.search);
  }, [navigationContext]);

  const filtered = useMemo(() => {
    const query = search.toLowerCase();
    return customers.filter((customer) => {
      if (navigationContext?.customerIds && !navigationContext.customerIds.includes(customer.id)) return false;
      return [customer.name, customer.phone, customer.plan]
        .some((value) => String(value || '').toLowerCase().includes(query));
    });
  }, [customers, search, navigationContext]);

  const edit = (customer) => {
    setEditingId(customer.id);
    setForm({
      name: customer.name || '',
      phone: customer.phone || '',
      address: customer.address || '',
      gst_number: customer.gst_number || '',
      plan: customer.plan || 'basic',
      status: customer.status || 'active',
      last_visit_at: customer.last_visit_at ? customer.last_visit_at.slice(0, 10) : '',
      customer_type: customer.customer_type || 'adult',
      gender: customer.gender || '',
      parent_name: customer.parent_name || '',
      audience_type: customer.audience_type || 'all'
    });
    setShowForm(true);
    scrollToTop();
  };

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(false);
    scrollToTop();
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        gst_number: form.gst_number.trim() || null,
        plan: form.plan,
        status: form.status,
        customer_type: form.customer_type,
        gender: form.customer_type === 'adult' && form.gender ? form.gender : null,
        parent_name: form.customer_type === 'kid' ? form.parent_name.trim() || null : null,
        audience_type: form.customer_type === 'kid'
          ? 'kids'
          : form.gender === 'female'
            ? 'women'
            : form.gender === 'male'
              ? 'men'
              : 'all',
        last_visit_at: form.last_visit_at
          ? istInputToIso(`${form.last_visit_at}T12:00`)
          : null
      };
      if (editingId) {
        const { error: queryError } = await supabase
          .from('customers')
          .update(payload)
          .eq('id', editingId)
          .eq('user_id', userId);
        if (queryError) throw queryError;
      } else {
        const { error: queryError } = await supabase
          .from('customers')
          .insert({ ...payload, user_id: userId });
        if (queryError) throw queryError;
      }
      reset();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save the customer.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (customer) => {
    if (!window.confirm(`Delete ${customer.name}? Customers with sales or appointments cannot be deleted.`)) return;
    setError('');
    try {
      const { error: queryError } = await supabase
        .from('customers')
        .delete()
        .eq('id', customer.id)
        .eq('user_id', userId);
      if (queryError) throw queryError;
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete the customer.'));
    }
  };

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const exportExcelCsv = () => {
    downloadExcel(
      'customer-details.csv',
      filtered.map((customer) => ({
        Name: customer.name,
        Phone: customer.phone || '',
        Address: customer.address || '',
        'GST Number': customer.gst_number || '',
        Plan: customer.plan || '',
        Status: customer.status || '',
        'Recent Visit': formatDateTime(customer.last_visit_at),
        Created: formatDateTime(customer.created_at),
        Updated: formatDateTime(customer.updated_at)
      }))
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Customer records</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Customer Details</h2>
          <p className="mt-2 text-sm text-foreground/60">Manage contact details, customer status and recent visits.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportExcelCsv} disabled={!filtered.length} className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold disabled:opacity-50">
            <Download className="h-4 w-4" /> Export Excel
          </button>
          <button onClick={() => { reset(); setShowForm(true); scrollToTop(); }} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> Add customer
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}

      {showForm && (
        <form onSubmit={submit} className="mb-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-semibold">{editingId ? 'Edit customer' : 'New customer'}</h3>
            <button type="button" onClick={reset} aria-label="Close"><X className="h-5 w-5" /></button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label><span className="mb-2 block text-sm font-medium">Name</span><input value={form.name} onChange={(event) => update('name', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Phone</span><input value={form.phone} onChange={(event) => update('phone', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Profile type</span><CustomSelect value={form.customer_type} onChange={(value) => update('customer_type', value)} options={[{ value: 'adult', label: 'Adult' }, { value: 'kid', label: 'Kid / Child' }]} /></label>
            {form.customer_type === 'adult' ? (
              <label><span className="mb-2 block text-sm font-medium">Gender</span><CustomSelect value={form.gender} onChange={(value) => update('gender', value)} placeholder="Select gender" options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other / Not specified' }]} /></label>
            ) : (
              <label><span className="mb-2 block text-sm font-medium">Parent name</span><input value={form.parent_name} onChange={(event) => update('parent_name', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            )}
            <label className="sm:col-span-2"><span className="mb-2 block text-sm font-medium">Address</span><input value={form.address} onChange={(event) => update('address', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">GST number</span><input value={form.gst_number} onChange={(event) => update('gst_number', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Plan</span><CustomSelect value={form.plan} onChange={(value) => update('plan', value)} options={[{ value: 'basic', label: 'Basic' }, { value: 'pro', label: 'Pro' }, { value: 'enterprise', label: 'Enterprise' }]} /></label>
            <label><span className="mb-2 block text-sm font-medium">Status</span><CustomSelect value={form.status} onChange={(value) => update('status', value)} options={[{ value: 'active', label: 'Active' }, { value: 'trial', label: 'Trial' }, { value: 'past_due', label: 'Past due' }, { value: 'cancelled', label: 'Cancelled' }]} /></label>
            <label><span className="mb-2 block text-sm font-medium">Recent visit</span><input type="date" value={form.last_visit_at} onChange={(event) => update('last_visit_at', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={reset} className="rounded-xl border border-border px-4 py-2.5 text-sm">Cancel</button>
            <button disabled={saving} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save customer'}</button>
          </div>
        </form>
      )}

      <div className="mb-5 flex items-center gap-3 rounded-xl border border-border bg-card px-4">
        <Search className="h-4 w-4 text-foreground/40" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, phone or plan…" className="w-full bg-transparent py-3 text-sm outline-none" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[1120px] text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
            <tr><th className="px-5 py-4">Customer</th><th className="px-5 py-4">Contact</th><th className="px-5 py-4">Plan</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Recent visit</th><th className="px-5 py-4">Created</th><th className="px-5 py-4">Updated</th><th className="px-5 py-4">Actions</th></tr>
          </thead>
          <tbody>
            {filtered.map((customer) => (
              <tr key={customer.id} className="border-b border-border last:border-0">
                <td className="px-5 py-4"><p className="font-medium">{customer.name}</p><p className="text-xs text-foreground/50">{customer.address || 'No address'}</p></td>
                <td className="px-5 py-4">{customer.phone || '—'}</td>
                <td className="px-5 py-4 capitalize">{customer.plan || 'basic'}</td>
                <td className="px-5 py-4"><span className="rounded-full bg-primary/10 px-3 py-1 text-xs capitalize">{customer.status || 'active'}</span></td>
                <td className="px-5 py-4">{formatDateTime(customer.last_visit_at)}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(customer.created_at)}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(customer.updated_at)}</td>
                <td className="px-5 py-4"><div className="flex gap-2"><button onClick={() => edit(customer)} title="Edit"><Pencil className="h-4 w-4" /></button><button onClick={() => remove(customer)} title="Delete" className="text-error"><Trash2 className="h-4 w-4" /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && filtered.length === 0 && <p className="py-12 text-center text-sm text-foreground/50">No customers found.</p>}
      </div>
    </div>
  );
};

export default CustomerDetails;
