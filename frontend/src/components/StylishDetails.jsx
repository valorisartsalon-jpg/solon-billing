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
  phone: '',
  email: '',
  specialization: '',
  daily_target: '',
  monthly_salary: '',
  status: 'active'
};

const StylishDetails = ({ session, navigationContext }) => {
  const userId = session.user.id;
  const [stylists, setStylists] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dailyAchievementByStylist, setDailyAchievementByStylist] = useState({});

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: queryError } = await supabase
        .from('stylists')
        .select('*')
        .eq('user_id', userId)
        .order('name');
      if (queryError) throw queryError;
      setStylists(data || []);

      const dayStart = new Date();
      dayStart.setHours(0, 0, 0, 0);
      const { data: dailyReportData, error: dailyReportError } = await supabase.rpc(
        'get_stylist_daily_target_report',
        {
          p_user_id: userId,
          p_day_start: dayStart.toISOString()
        }
      );
      if (dailyReportError) throw dailyReportError;
      setDailyAchievementByStylist(
        (dailyReportData || []).reduce((result, item) => {
          result[item.stylist_id] = item;
          return result;
        }, {})
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load stylists.'));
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
    return stylists.filter((stylist) =>
      [stylist.name, stylist.phone, stylist.email, stylist.specialization]
        .some((value) => String(value || '').toLowerCase().includes(query))
    );
  }, [stylists, search]);

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(false);
    scrollToTop();
  };

  const edit = (stylist) => {
    setEditingId(stylist.id);
    setForm({
      name: stylist.name || '',
      phone: stylist.phone || '',
      email: stylist.email || '',
      specialization: stylist.specialization || '',
      daily_target: (Number(stylist.daily_target_cents || 0) / 100).toFixed(2),
      monthly_salary: (Number(stylist.monthly_salary_cents || 0) / 100).toFixed(2),
      status: stylist.status || 'active'
    });
    setShowForm(true);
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
        email: form.email.trim() || null,
        specialization: form.specialization.trim() || null,
        daily_target_cents: Math.round(Number(form.daily_target || 0) * 100),
        monthly_salary_cents: Math.round(Number(form.monthly_salary || 0) * 100),
        status: form.status
      };
      if (editingId) {
        const { error: queryError } = await supabase
          .from('stylists')
          .update(payload)
          .eq('id', editingId)
          .eq('user_id', userId);
        if (queryError) throw queryError;
      } else {
        const { error: queryError } = await supabase
          .from('stylists')
          .insert({ ...payload, user_id: userId });
        if (queryError) throw queryError;
      }
      reset();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save the stylist.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (stylist) => {
    if (!window.confirm(`Delete ${stylist.name}? Existing appointments and sales keep their history.`)) return;
    setError('');
    try {
      const { error: queryError } = await supabase
        .from('stylists')
        .delete()
        .eq('id', stylist.id)
        .eq('user_id', userId);
      if (queryError) throw queryError;
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete the stylist.'));
    }
  };

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const exportExcelCsv = () => {
    downloadExcel(
      'stylish-details.csv',
      filtered.map((stylist) => ({
        Name: stylist.name,
        Phone: stylist.phone || '',
        Email: stylist.email || '',
        Specialization: stylist.specialization || '',
        Status: stylist.status || '',
        'Daily Target': (Number(stylist.daily_target_cents || 0) / 100).toFixed(2),
        'Monthly Salary': (Number(stylist.monthly_salary_cents || 0) / 100).toFixed(2),
        'Today Achieved Sales': (Number(dailyAchievementByStylist[stylist.id]?.achieved_cents || 0) / 100).toFixed(2),
        'Remaining Daily Target': (Number(dailyAchievementByStylist[stylist.id]?.remaining_cents || 0) / 100).toFixed(2),
        'Daily Achievement %': dailyAchievementByStylist[stylist.id]?.achievement_percent || 0,
        Created: formatDateTime(stylist.created_at),
        Updated: formatDateTime(stylist.updated_at)
      }))
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Team directory</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Stylish Details</h2>
          <p className="mt-2 text-sm text-foreground/60">Manage staff contact details, specialization and availability status.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportExcelCsv} disabled={!filtered.length} className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold disabled:opacity-50">
            <Download className="h-4 w-4" /> Export Excel
          </button>
          <button onClick={() => { reset(); setShowForm(true); scrollToTop(); }} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> Add stylist
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}

      {showForm && (
        <form onSubmit={submit} className="mb-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-semibold">{editingId ? 'Edit stylist' : 'New stylist'}</h3>
            <button type="button" onClick={reset}><X className="h-5 w-5" /></button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label><span className="mb-2 block text-sm font-medium">Name</span><input value={form.name} onChange={(event) => update('name', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Phone</span><input value={form.phone} onChange={(event) => update('phone', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Email</span><input type="email" value={form.email} onChange={(event) => update('email', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Specialization</span><input value={form.specialization} onChange={(event) => update('specialization', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Daily target (₹)</span><input type="number" min="0" step="0.01" value={form.daily_target} onChange={(event) => update('daily_target', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Monthly salary (₹)</span><input type="number" min="0" step="0.01" value={form.monthly_salary} onChange={(event) => update('monthly_salary', event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Status</span><CustomSelect value={form.status} onChange={(value) => update('status', value)} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} /></label>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={reset} className="rounded-xl border border-border px-4 py-2.5 text-sm">Cancel</button>
            <button disabled={saving} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save stylist'}</button>
          </div>
        </form>
      )}

      <div className="mb-5 flex items-center gap-3 rounded-xl border border-border bg-card px-4">
        <Search className="h-4 w-4 text-foreground/40" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search stylist, phone or specialization…" className="w-full bg-transparent py-3 text-sm outline-none" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[1350px] text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
            <tr><th className="px-5 py-4">Stylist</th><th className="px-5 py-4">Contact</th><th className="px-5 py-4">Specialization</th><th className="px-5 py-4">Daily target</th><th className="px-5 py-4">Today</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Created</th><th className="px-5 py-4">Updated</th><th className="px-5 py-4">Actions</th></tr>
          </thead>
          <tbody>
            {filtered.map((stylist) => (
              <tr key={stylist.id} className="border-b border-border last:border-0">
                <td className="px-5 py-4 font-medium">{stylist.name}</td>
                <td className="px-5 py-4"><p>{stylist.phone || '—'}</p><p className="text-xs text-foreground/50">{stylist.email || '—'}</p></td>
                <td className="px-5 py-4">{stylist.specialization || 'General'}</td>
                <td className="px-5 py-4">
                  <p className="font-semibold">{formatINR(stylist.daily_target_cents)}</p>
                  <p className="text-xs text-foreground/50">Daily target</p>
                </td>
                <td className="px-5 py-4">
                  {(() => {
                    const report = dailyAchievementByStylist[stylist.id];
                    const achieved = report?.achieved_cents || 0;
                    const percent = Number(report?.achievement_percent || 0);
                    return (
                      <>
                        <p className="font-semibold">{formatINR(achieved)} · {percent}%</p>
                        <div className="mt-2 h-2 w-28 rounded-full bg-border">
                          <div className={`h-2 rounded-full ${percent >= 100 ? 'bg-success' : 'bg-primary'}`} style={{ width: `${Math.min(percent, 100)}%` }} />
                        </div>
                        <p className="mt-1 text-xs text-foreground/50">{formatINR(report?.remaining_cents || 0)} remaining today</p>
                      </>
                    );
                  })()}
                </td>
                <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs ${stylist.status === 'active' ? 'bg-success/10 text-success' : 'bg-border text-foreground/60'}`}>{stylist.status}</span></td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(stylist.created_at)}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(stylist.updated_at)}</td>
                <td className="px-5 py-4"><div className="flex gap-2"><button onClick={() => edit(stylist)}><Pencil className="h-4 w-4" /></button><button onClick={() => remove(stylist)} className="text-error"><Trash2 className="h-4 w-4" /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && filtered.length === 0 && <p className="py-12 text-center text-sm text-foreground/50">No stylists found.</p>}
      </div>
    </div>
  );
};

export default StylishDetails;
