import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import { downloadExcel, formatDateTime, formatINR, getErrorMessage, scrollToTop } from '../utils/salon';

const emptyForm = {
  name: '',
  category: 'General',
  price: '',
  description: '',
  is_combo: false,
  combo_service_ids: [],
  active: true,
  audience_type: 'all'
};

const ServiceDetails = ({ session, navigationContext }) => {
  const userId = session.user.id;
  const [services, setServices] = useState([]);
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
        .from('services')
        .select('*')
        .eq('user_id', userId)
        .order('name');
      if (queryError) throw queryError;
      setServices(data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load services.'));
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
    return services.filter((service) => {
      if (navigationContext?.category && service.category !== navigationContext.category) return false;
      return [service.name, service.category, service.description]
        .some((value) => String(value || '').toLowerCase().includes(query));
    });
  }, [services, search, navigationContext]);

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(false);
    scrollToTop();
  };

  const edit = (service) => {
    setEditingId(service.id);
    setForm({
      name: service.name || '',
      category: service.category || 'General',
      price: (Number(service.price_cents || 0) / 100).toFixed(2),
      description: service.description || '',
      is_combo: Boolean(service.is_combo),
      combo_service_ids: service.combo_service_ids || [],
      active: service.active !== false,
      audience_type: service.audience_type || 'all'
    });
    setShowForm(true);
    scrollToTop();
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (form.is_combo) {
        const invalidMember = services.find((service) =>
          form.combo_service_ids.includes(service.id)
          && form.audience_type !== 'all'
          && service.audience_type !== 'all'
          && service.audience_type !== form.audience_type
        );
        if (invalidMember) {
          throw new Error(`${invalidMember.name} is for ${invalidMember.audience_type}. A ${form.audience_type} combo can include only ${form.audience_type} or All services.`);
        }
      }
      const payload = {
        name: form.name.trim(),
        category: form.category.trim() || 'General',
        price_cents: Math.round(Number(form.price) * 100),
        duration_minutes: 60,
        description: form.description.trim() || null,
        is_combo: form.is_combo,
        combo_service_ids: form.is_combo ? form.combo_service_ids : [],
        active: form.active,
        audience_type: form.audience_type
      };
      if (editingId) {
        const { error: queryError } = await supabase
          .from('services')
          .update(payload)
          .eq('id', editingId)
          .eq('user_id', userId);
        if (queryError) throw queryError;
      } else {
        const { error: queryError } = await supabase
          .from('services')
          .insert({ ...payload, user_id: userId });
        if (queryError) throw queryError;
      }
      reset();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save the service.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (service) => {
    if (!window.confirm(`Delete ${service.name}? Existing sales keep the historical service name.`)) return;
    setError('');
    try {
      const { error: queryError } = await supabase
        .from('services')
        .delete()
        .eq('id', service.id)
        .eq('user_id', userId);
      if (queryError) throw queryError;
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete the service.'));
    }
  };

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const toggleComboService = (id) => {
    setForm((current) => ({
      ...current,
      combo_service_ids: current.combo_service_ids.includes(id)
        ? current.combo_service_ids.filter((item) => item !== id)
        : [...current.combo_service_ids, id]
    }));
  };

  const exportExcelCsv = () => {
    downloadExcel(
      'service-details.csv',
      filtered.map((service) => ({
        Service: service.name,
        Category: service.category,
        Price: (Number(service.price_cents || 0) / 100).toFixed(2),
        Offer: service.is_combo ? 'Combo' : 'Single',
        Description: service.description || '',
        Active: service.active ? 'Yes' : 'No',
        Created: formatDateTime(service.created_at),
        Updated: formatDateTime(service.updated_at)
      }))
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Service catalogue</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Service Details</h2>
          <p className="mt-2 text-sm text-foreground/60">Manage prices, durations and combo offers.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportExcelCsv} disabled={!filtered.length} className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold disabled:opacity-50">
            <Download className="h-4 w-4" /> Export Excel
          </button>
          <button onClick={() => { reset(); setShowForm(true); scrollToTop(); }} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> Add service
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}

      {showForm && (
        <form onSubmit={submit} className="mb-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-semibold">{editingId ? 'Edit service' : 'New service'}</h3>
            <button type="button" onClick={reset}><X className="h-5 w-5" /></button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label><span className="mb-2 block text-sm font-medium">Service name</span><input value={form.name} onChange={(event) => update('name', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Category</span><input value={form.category} onChange={(event) => update('category', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Audience</span><CustomSelect value={form.audience_type} onChange={(value) => update('audience_type', value)} options={[{ value: 'all', label: 'All' }, { value: 'men', label: 'Men' }, { value: 'women', label: 'Women' }, { value: 'kids', label: 'Kids' }]} /></label>
            <label><span className="mb-2 block text-sm font-medium">Price (₹)</span><input type="number" min="0" step="0.01" value={form.price} onChange={(event) => update('price', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label className="sm:col-span-2"><span className="mb-2 block text-sm font-medium">Description</span><input value={form.description} onChange={(event) => update('description', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label className="flex items-center gap-3 rounded-xl border border-border px-4 py-3 text-sm"><input type="checkbox" checked={form.is_combo} onChange={(event) => update('is_combo', event.target.checked)} /> Combo offer</label>
            <label className="flex items-center gap-3 rounded-xl border border-border px-4 py-3 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => update('active', event.target.checked)} /> Active service</label>
          </div>
          {form.is_combo && (
            <div className="mt-5 rounded-xl border border-border p-4">
              <p className="mb-3 text-sm font-medium">Included services</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {services
                  .filter((service) => service.id !== editingId)
                  .filter((service) =>
                    form.audience_type === 'all'
                    || service.audience_type === 'all'
                    || service.audience_type === form.audience_type
                  )
                  .map((service) => (
                  <label key={service.id} className="flex items-center gap-2 rounded-lg bg-background px-3 py-2 text-sm">
                    <input type="checkbox" checked={form.combo_service_ids.includes(service.id)} onChange={() => toggleComboService(service.id)} />
                    {service.name}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={reset} className="rounded-xl border border-border px-4 py-2.5 text-sm">Cancel</button>
            <button disabled={saving} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save service'}</button>
          </div>
        </form>
      )}

      <div className="mb-5 flex items-center gap-3 rounded-xl border border-border bg-card px-4">
        <Search className="h-4 w-4 text-foreground/40" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search services or categories…" className="w-full bg-transparent py-3 text-sm outline-none" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
            <tr><th className="px-5 py-4">Service</th><th className="px-5 py-4">Category</th><th className="px-5 py-4">Price</th><th className="px-5 py-4">Offer</th><th className="px-5 py-4">Created</th><th className="px-5 py-4">Updated</th><th className="px-5 py-4">Actions</th></tr>
          </thead>
          <tbody>
            {filtered.map((service) => (
              <tr key={service.id} className="border-b border-border last:border-0">
                <td className="px-5 py-4"><p className="font-medium">{service.name}</p><p className="max-w-xs truncate text-xs text-foreground/50">{service.description || 'No description'}</p></td>
                <td className="px-5 py-4">{service.category}</td>
                <td className="px-5 py-4 font-semibold">{formatINR(service.price_cents)}</td>
                <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs ${service.is_combo ? 'bg-primary/10 text-primary' : 'bg-border text-foreground/60'}`}>{service.is_combo ? 'Combo' : 'Single'}</span></td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(service.created_at)}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(service.updated_at)}</td>
                <td className="px-5 py-4"><div className="flex gap-2"><button onClick={() => edit(service)}><Pencil className="h-4 w-4" /></button><button onClick={() => remove(service)} className="text-error"><Trash2 className="h-4 w-4" /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && filtered.length === 0 && <p className="py-12 text-center text-sm text-foreground/50">No services found.</p>}
      </div>
    </div>
  );
};

export default ServiceDetails;
