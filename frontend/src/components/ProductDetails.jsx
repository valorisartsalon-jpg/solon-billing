import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import {
  downloadExcel,
  formatDateTime,
  formatINR,
  getErrorMessage,
  scrollToTop
} from '../utils/salon';

const emptyForm = {
  name: '',
  category: 'General',
  price: '',
  stock_quantity: 0,
  description: '',
  active: true,
  unitType: '',
  variants: []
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
  const [variantsByProduct, setVariantsByProduct] = useState({});
  const [variantMode, setVariantMode] = useState('restock');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [productResult, variantResult] = await Promise.all([
        supabase
          .from('products')
          .select('*')
          .eq('user_id', userId)
          .order('name'),
        supabase
          .from('product_variants')
          .select('*')
          .eq('user_id', userId)
          .eq('active', true)
          .order('unit_size')
      ]);
      if (productResult.error) throw productResult.error;
      if (variantResult.error?.code === 'PGRST205') {
        setError('Product variants are not available yet. Run migration 20240101000013 in Supabase.');
      }
      if (variantResult.error && variantResult.error.code !== 'PGRST205') throw variantResult.error;
      const productRows = productResult.data || [];
      setProducts(productRows);
      setVariantsByProduct(
        (variantResult.data || []).reduce((result, variant) => {
          result[variant.product_id] = [...(result[variant.product_id] || []), variant];
          return result;
        }, {})
      );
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
    setVariantMode('restock');
    scrollToTop();
  };

  const edit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name || '',
      category: product.category || 'General',
      price: (Number(product.price_cents || 0) / 100).toFixed(2),
      stock_quantity: product.stock_quantity || 0,
      description: product.description || '',
      active: product.active !== false,
      unitType: (variantsByProduct[product.id] || [])[0]?.unit_type || '',
      variants: (variantsByProduct[product.id] || []).map((variant) => ({
        id: variant.id,
        unitSize: variant.unit_size,
        price: (Number(variant.price_cents || 0) / 100).toFixed(2),
        stock_quantity: variant.stock_quantity,
        stock_to_add: 0
      }))
    });
    setVariantMode('restock');
    setShowForm(true);
    scrollToTop();
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const normalizedName = form.name.trim();
      const duplicateProduct = products.find((product) =>
        product.id !== editingId
        && product.name.trim().toLowerCase() === normalizedName.toLowerCase()
      );
      if (duplicateProduct) {
        throw new Error(`A product named "${duplicateProduct.name}" already exists. Add its mL/g size as a variant instead.`);
      }

      if (form.unitType) {
        if (!form.variants.length) {
          throw new Error(`Add at least one ${form.unitType} size for this product.`);
        }
        const duplicateSize = form.variants
          .map((variant) => Number(variant.unitSize))
          .find((size, index, sizes) => size > 0 && sizes.indexOf(size) !== index);
        if (duplicateSize) {
          throw new Error(`${duplicateSize}${form.unitType} is duplicated. Keep only one row for this size.`);
        }
        if (form.variants.some((variant) =>
          !Number(variant.unitSize)
          || Number(variant.price) < 0
          || Number(variant.stock_quantity) < 0
          || Number(variant.stock_to_add || 0) < 0
        )) {
          throw new Error('Complete every size with a size, price and stock quantity.');
        }
      }

      const payload = {
        name: normalizedName,
        category: form.category.trim() || 'General',
        price_cents: form.unitType
          ? 0
          : Math.round(Number(form.price || 0) * 100),
        stock_quantity: form.unitType
          ? form.variants.reduce((sum, variant) =>
            sum + Number(variant.stock_quantity || 0) + Number(variant.stock_to_add || 0),
            0)
          : Number(form.stock_quantity),
        description: form.description.trim() || null,
        active: form.active
      };
      let productId = editingId;
      if (editingId) {
        const { error: queryError } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingId)
          .eq('user_id', userId);
        if (queryError) throw queryError;
      } else {
        const { data: createdProduct, error: queryError } = await supabase
          .from('products')
          .insert({ ...payload, user_id: userId })
          .select('id')
          .single();
        if (queryError) throw queryError;
        productId = createdProduct.id;
      }

      if (form.unitType && form.variants.length) {
        const variants = form.variants
          .filter((variant) => Number(variant.unitSize) > 0)
          .map((variant) => ({
            ...(variant.id ? { id: variant.id } : {}),
            user_id: userId,
            product_id: productId,
            unit_type: form.unitType,
            unit_size: Number(variant.unitSize),
            price_cents: Math.max(0, Math.round(Number(variant.price || 0) * 100)),
            stock_quantity: variant.id
              ? Number(variant.stock_quantity || 0) + Number(variant.stock_to_add || 0)
              : Number(variant.stock_quantity || 0) + Number(variant.stock_to_add || 0),
            active: true
          }));
        if (variants.length) {
          let variantError = null;
          if (editingId) {
            const existingVariants = variants.filter((variant) => variant.id);
            const newVariants = variants.filter((variant) => !variant.id);

            if (existingVariants.length) {
              const result = await supabase
                .from('product_variants')
                .upsert(existingVariants, { onConflict: 'id' });
              variantError = result.error;
            }
            if (!variantError && newVariants.length) {
              const { data: duplicateRows } = await supabase
                .from('product_variants')
                .select('id')
                .eq('product_id', productId)
                .eq('unit_type', form.unitType)
                .in('unit_size', newVariants.map((variant) => variant.unit_size));
              if (duplicateRows?.length) {
                throw new Error('This size already exists. Edit the existing stock instead of adding it again.');
              }
              const result = await supabase
                .from('product_variants')
                .insert(newVariants);
              variantError = result.error;
            }
          } else {
            const result = await supabase
              .from('product_variants')
              .insert(variants);
            variantError = result.error;
          }
          if (variantError) throw variantError;
        }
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
        'Unit Type': (variantsByProduct[product.id] || [])[0]?.unit_type || '',
        Variants: (variantsByProduct[product.id] || []).map((variant) =>
          `${variant.unit_size}${variant.unit_type}: ₹${(variant.price_cents / 100).toFixed(2)} (${variant.stock_quantity} in stock)`
        ).join(', '),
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
          <button onClick={() => { reset(); setShowForm(true); scrollToTop(); }} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white">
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
            {!form.unitType && (
              <>
                <label><span className="mb-2 block text-sm font-medium">Price (₹)</span><input type="number" min="0" step="0.01" value={form.price} onChange={(event) => update('price', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
                <label><span className="mb-2 block text-sm font-medium">Quantity in stock</span><input type="number" min="0" value={form.stock_quantity} onChange={(event) => update('stock_quantity', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
              </>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <div className="mb-3 flex items-center gap-5">
                <span className="text-sm font-medium">Unit variants</span>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.unitType === 'ml'}
                    onChange={(event) => update('unitType', event.target.checked ? 'ml' : '')}
                    className="h-4 w-4"
                  />
                  mL
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.unitType === 'g'}
                    onChange={(event) => update('unitType', event.target.checked ? 'g' : '')}
                    className="h-4 w-4"
                  />
                  g
                </label>
              </div>
              {form.unitType && (
                <div className="rounded-xl border border-border bg-background p-4">
                  <div className="mb-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Available sizes</p>
                        {editingId && (
                          <p className="mt-1 text-xs text-foreground/50">Restock existing sizes or add a completely new size.</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {editingId && (
                          <button
                            type="button"
                            onClick={() => setVariantMode('restock')}
                            className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                              variantMode === 'restock'
                                ? 'bg-primary text-white'
                                : 'border border-border'
                            }`}
                          >
                            Restock
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setVariantMode('new');
                            update('variants', [
                              ...form.variants,
                              { unitSize: '', price: form.price, stock_quantity: 0 }
                            ]);
                          }}
                          className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                            variantMode === 'new'
                              ? 'bg-primary text-white'
                              : 'border border-border text-primary'
                          }`}
                        >
                          + Add new size
                        </button>
                      </div>
                  </div>
                  <div className="space-y-3">
                    {form.variants
                      .map((variant, index) => ({ variant, index }))
                      .filter(({ variant }) =>
                        variantMode === 'new'
                          ? !variant.id
                          : Boolean(variant.id)
                      )
                      .map(({ variant, index }) => (
                      <div key={variant.id || index} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                        <input
                          type="number"
                          min="1"
                          value={variant.unitSize}
                          onChange={(event) => update('variants', form.variants.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, unitSize: event.target.value } : item
                          ))}
                          placeholder={`Size (${form.unitType})`}
                          className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={variant.price}
                          onChange={(event) => update('variants', form.variants.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, price: event.target.value } : item
                          ))}
                          placeholder="Price (₹)"
                          className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
                        />
                        {variant.id && (
                          <div className="grid grid-cols-2 gap-2">
                            <label className="rounded-lg border border-border bg-card px-3 py-2">
                              <span className="block text-[10px] font-semibold uppercase tracking-wider text-foreground/45">In stock</span>
                              <input
                                type="number"
                                value={variant.stock_quantity}
                                readOnly
                                className="mt-1 w-full bg-transparent text-sm font-semibold outline-none"
                                aria-label={`Current stock for ${variant.unitSize}${form.unitType}`}
                              />
                            </label>
                            <label className="rounded-lg border border-success/30 bg-success/5 px-3 py-2">
                              <span className="block text-[10px] font-semibold uppercase tracking-wider text-success">Add stock</span>
                              <input
                                type="number"
                                min="0"
                                value={variant.stock_to_add || 0}
                                onChange={(event) => update('variants', form.variants.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, stock_to_add: event.target.value } : item
                                ))}
                                placeholder="0"
                                className="mt-1 w-full bg-transparent text-sm font-semibold outline-none"
                                aria-label={`Add stock for ${variant.unitSize}${form.unitType}`}
                              />
                            </label>
                          </div>
                        )}
                        {!variant.id && (
                          <label className="rounded-lg border border-success/30 bg-success/5 px-3 py-2">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-success">Initial stock</span>
                            <input
                              type="number"
                              min="0"
                              value={variant.stock_quantity}
                              onChange={(event) => update('variants', form.variants.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, stock_quantity: event.target.value } : item
                              ))}
                              placeholder="0"
                              className="mt-1 w-full bg-transparent text-sm font-semibold outline-none"
                              aria-label={`Initial stock for ${variant.unitSize}${form.unitType}`}
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          onClick={() => update('variants', form.variants.filter((_, itemIndex) => itemIndex !== index))}
                          className="px-2 text-error"
                          aria-label="Remove size"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    {form.variants.length === 0 && (
                        <p className="text-xs text-foreground/50">
                          Add sizes such as 200 mL / ₹300 and 500 mL / ₹650.
                          Do not create another product with the same name.
                        </p>
                    )}
                  </div>
                </div>
              )}
            </div>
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
                <td className="px-5 py-4">
                  {(variantsByProduct[product.id] || []).length > 0 ? (
                    <div className="flex min-w-[180px] flex-col gap-1.5">
                      {(variantsByProduct[product.id] || []).map((variant) => (
                        <div
                          key={variant.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2"
                        >
                          <span className="text-xs font-semibold">
                            {variant.unit_size}{variant.unit_type}
                          </span>
                          <span className={`whitespace-nowrap text-xs font-semibold ${
                            variant.stock_quantity > 0 ? 'text-success' : 'text-error'
                          }`}>
                            {variant.stock_quantity} in stock
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className={`rounded-full px-3 py-1 text-xs ${product.stock_quantity > 0 ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>{product.stock_quantity} in stock</span>
                  )}
                </td>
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
