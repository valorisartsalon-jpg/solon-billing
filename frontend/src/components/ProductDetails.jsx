import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import {
  downloadExcel,
  formatDateTime,
  formatINR,
  getErrorMessage
} from '../utils/salon';

const emptyForm = {
  name: '',
  category: 'General',
  price: '',
  stock_quantity: 0,
  description: '',
  active: true
};

const ProductDetails = ({ session, navigationContext }) => {
  const userId = session.user.id;
  const [products, setProducts] = useState([]);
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
        .from('products')
        .select('*')
        .eq('user_id', userId)
        .order('name');
      if (queryError) throw queryError;
      setProducts(data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load products.'));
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
    return products.filter((product) => {
      if (navigationContext?.productNames && !navigationContext.productNames.includes(product.name)) return false;
      return [product.name, product.category, product.description]
        .some((value) => String(value || '').toLowerCase().includes(query));
    });
  }, [products, search, navigationContext]);

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(false);
  };

  const edit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name || '',
      category: product.category || 'General',
      price: (Number(product.price_cents || 0) / 100).toFixed(2),
      stock_quantity: product.stock_quantity || 0,
      description: product.description || '',
      active: product.active !== false
    });
    setShowForm(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim() || 'General',
        price_cents: Math.round(Number(form.price) * 100),
        stock_quantity: Number(form.stock_quantity),
        description: form.description.trim() || null,
        active: form.active
      };
      if (editingId) {
        const { error: queryError } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingId)
          .eq('user_id', userId);
        if (queryError) throw queryError;
      } else {
        const { error: queryError } = await supabase
          .from('products')
          .insert({ ...payload, user_id: userId });
        if (queryError) throw queryError;
      }
      reset();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save the product.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (product) => {
    if (!window.confirm(`Delete ${product.name}? Existing sales keep the historical product name.`)) return;
    setError('');
    try {
      const { error: queryError } = await supabase
        .from('products')
        .delete()
        .eq('id', product.id)
        .eq('user_id', userId);
      if (queryError) throw queryError;
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete the product.'));
    }
  };

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const exportExcelCsv = () => {
    downloadExcel(
      'products.csv',
      filtered.map((product) => ({
        Product: product.name,
        Category: product.category,
        Price: (Number(product.price_cents || 0) / 100).toFixed(2),
        Quantity: product.stock_quantity,
        Description: product.description || '',
        Active: product.active ? 'Yes' : 'No',
        Created: formatDateTime(product.created_at),
        Updated: formatDateTime(product.updated_at)
      }))
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Stock catalogue</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Products</h2>
          <p className="mt-2 text-sm text-foreground/60">Manage product prices, descriptions and available quantity.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportExcelCsv} disabled={!filtered.length} className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold disabled:opacity-50">
            <Download className="h-4 w-4" /> Export Excel
          </button>
          <button onClick={() => { reset(); setShowForm(true); }} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> Add product
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}

      {showForm && (
        <form onSubmit={submit} className="mb-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-semibold">{editingId ? 'Edit product' : 'New product'}</h3>
            <button type="button" onClick={reset}><X className="h-5 w-5" /></button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label><span className="mb-2 block text-sm font-medium">Product name</span><input value={form.name} onChange={(event) => update('name', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Category</span><input value={form.category} onChange={(event) => update('category', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Price (₹)</span><input type="number" min="0" step="0.01" value={form.price} onChange={(event) => update('price', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Quantity in stock</span><input type="number" min="0" value={form.stock_quantity} onChange={(event) => update('stock_quantity', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label className="sm:col-span-2"><span className="mb-2 block text-sm font-medium">Description</span><input value={form.description} onChange={(event) => update('description', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Status</span><CustomSelect value={form.active ? 'active' : 'inactive'} onChange={(value) => update('active', value === 'active')} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} /></label>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={reset} className="rounded-xl border border-border px-4 py-2.5 text-sm">Cancel</button>
            <button disabled={saving} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save product'}</button>
          </div>
        </form>
      )}

      <div className="mb-5 flex items-center gap-3 rounded-xl border border-border bg-card px-4">
        <Search className="h-4 w-4 text-foreground/40" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products or categories…" className="w-full bg-transparent py-3 text-sm outline-none" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
            <tr><th className="px-5 py-4">Product</th><th className="px-5 py-4">Category</th><th className="px-5 py-4">Price</th><th className="px-5 py-4">Quantity</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Created</th><th className="px-5 py-4">Updated</th><th className="px-5 py-4">Actions</th></tr>
          </thead>
          <tbody>
            {filtered.map((product) => (
              <tr key={product.id} className="border-b border-border last:border-0">
                <td className="px-5 py-4"><p className="font-medium">{product.name}</p><p className="max-w-xs truncate text-xs text-foreground/50">{product.description || 'No description'}</p></td>
                <td className="px-5 py-4">{product.category}</td>
                <td className="px-5 py-4 font-semibold">{formatINR(product.price_cents)}</td>
                <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs ${product.stock_quantity > 0 ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>{product.stock_quantity} in stock</span></td>
                <td className="px-5 py-4">{product.active ? 'Active' : 'Inactive'}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(product.created_at)}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(product.updated_at)}</td>
                <td className="px-5 py-4"><div className="flex gap-2"><button onClick={() => edit(product)}><Pencil className="h-4 w-4" /></button><button onClick={() => remove(product)} className="text-error"><Trash2 className="h-4 w-4" /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && filtered.length === 0 && <p className="py-12 text-center text-sm text-foreground/50">No products found.</p>}
      </div>
    </div>
  );
};

export default ProductDetails;
