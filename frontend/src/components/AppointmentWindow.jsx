import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import {
  formatDateTime,
  downloadExcel,
  getErrorMessage,
  toLocalInputValue,
  istInputToIso,
  scrollToTop
} from '../utils/salon';

const emptyForm = {
  customerId: '',
  serviceId: '',
  stylistId: '',
  appointmentAt: toLocalInputValue(new Date(Date.now() + 60 * 60 * 1000)),
  duration_minutes: 60,
  status: 'scheduled',
  notes: ''
};

const AppointmentWindow = ({ session }) => {
  const userId = session.user.id;
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [stylists, setStylists] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [customerResult, serviceResult, stylistResult, appointmentResult] = await Promise.all([
        supabase.from('customers').select('id,name,phone').eq('user_id', userId).order('name'),
        supabase.from('services').select('id,name,duration_minutes').eq('user_id', userId).eq('active', true).order('name'),
        supabase.from('stylists').select('id,name').eq('user_id', userId).eq('status', 'active').order('name'),
        supabase.from('appointments')
          .select('*, customers(name, phone), services(name), stylists(name)')
          .eq('user_id', userId)
          .order('appointment_at', { ascending: true })
      ]);
      const queryError = [customerResult.error, serviceResult.error, stylistResult.error, appointmentResult.error].find(Boolean);
      if (queryError) throw queryError;
      setCustomers(customerResult.data || []);
      setServices(serviceResult.data || []);
      setStylists(stylistResult.data || []);
      setAppointments(appointmentResult.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load appointments.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [userId]);

  const selectedService = useMemo(
    () => services.find((service) => service.id === form.serviceId),
    [services, form.serviceId]
  );

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const selectService = (serviceId) => {
    const service = services.find((item) => item.id === serviceId);
    setForm((current) => ({
      ...current,
      serviceId,
      duration_minutes: service?.duration_minutes || current.duration_minutes
    }));
  };

  const reset = () => {
    setEditingId(null);
    setForm({ ...emptyForm, appointmentAt: toLocalInputValue(new Date(Date.now() + 60 * 60 * 1000)) });
    setShowForm(false);
    scrollToTop();
  };

  const edit = (appointment) => {
    setEditingId(appointment.id);
    setForm({
      customerId: appointment.customer_id,
      serviceId: appointment.service_id || '',
      stylistId: appointment.stylist_id || '',
      appointmentAt: toLocalInputValue(appointment.appointment_at),
      duration_minutes: appointment.duration_minutes,
      status: appointment.status,
      notes: appointment.notes || ''
    });
    setShowForm(true);
    scrollToTop();
  };

  const hasConflict = () => {
    if (!form.stylistId) return false;
    const start = new Date(form.appointmentAt).getTime();
    const end = start + Number(form.duration_minutes) * 60000;
    return appointments.some((appointment) => {
      if (appointment.id === editingId || appointment.stylist_id !== form.stylistId || appointment.status === 'cancelled') return false;
      const existingStart = new Date(appointment.appointment_at).getTime();
      const existingEnd = existingStart + Number(appointment.duration_minutes || 60) * 60000;
      return start < existingEnd && end > existingStart;
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (!form.customerId) throw new Error('Select a customer.');
      if (hasConflict()) throw new Error('The selected stylist already has an overlapping appointment.');

      const payload = {
        customer_id: form.customerId,
        service_id: form.serviceId || null,
        stylist_id: form.stylistId || null,
        appointment_at: istInputToIso(form.appointmentAt),
        duration_minutes: Number(form.duration_minutes),
        status: form.status,
        notes: form.notes.trim() || null
      };

      if (editingId) {
        const { error: queryError } = await supabase
          .from('appointments')
          .update(payload)
          .eq('id', editingId)
          .eq('user_id', userId);
        if (queryError) throw queryError;
      } else {
        const { error: queryError } = await supabase
          .from('appointments')
          .insert({ ...payload, user_id: userId });
        if (queryError) throw queryError;
      }
      reset();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save the appointment.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (appointment) => {
    if (!window.confirm('Delete this appointment?')) return;
    setError('');
    try {
      const { error: queryError } = await supabase
        .from('appointments')
        .delete()
        .eq('id', appointment.id)
        .eq('user_id', userId);
      if (queryError) throw queryError;
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete the appointment.'));
    }
  };

  const exportExcelCsv = () => {
    downloadExcel(
      'appointments.csv',
      appointments.map((appointment) => ({
        'Appointment Date': formatDateTime(appointment.appointment_at),
        Customer: appointment.customers?.name || '',
        Phone: appointment.customers?.phone || '',
        Service: appointment.services?.name || '',
        Stylist: appointment.stylists?.name || '',
        Duration: appointment.duration_minutes,
        Status: appointment.status,
        Notes: appointment.notes || '',
        Created: formatDateTime(appointment.created_at),
        Updated: formatDateTime(appointment.updated_at)
      }))
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Manual booking</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Appointment Window</h2>
          <p className="mt-2 text-sm text-foreground/60">Schedule customers and prevent stylist time conflicts.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportExcelCsv} disabled={!appointments.length} className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold disabled:opacity-50">
            <Download className="h-4 w-4" /> Export Excel
          </button>
          <button onClick={() => { reset(); setShowForm(true); scrollToTop(); }} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> New appointment
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}

      {showForm && (
        <form onSubmit={submit} className="mb-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-semibold">{editingId ? 'Edit appointment' : 'Book appointment'}</h3>
            <button type="button" onClick={reset}><X className="h-5 w-5" /></button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label><span className="mb-2 block text-sm font-medium">Customer</span><CustomSelect value={form.customerId} onChange={(value) => update('customerId', value)} placeholder="Select customer" options={customers.map((customer) => ({ value: customer.id, label: customer.name }))} /></label>
            <label><span className="mb-2 block text-sm font-medium">Service</span><CustomSelect value={form.serviceId} onChange={selectService} placeholder="No specific service" options={[{ value: '', label: 'No specific service' }, ...services.map((service) => ({ value: service.id, label: service.name }))]} /></label>
            <label><span className="mb-2 block text-sm font-medium">Stylist</span><CustomSelect value={form.stylistId} onChange={(value) => update('stylistId', value)} placeholder="Not assigned" options={[{ value: '', label: 'Not assigned' }, ...stylists.map((stylist) => ({ value: stylist.id, label: stylist.name }))]} /></label>
            <label><span className="mb-2 block text-sm font-medium">Date and time</span><input type="datetime-local" value={form.appointmentAt} onChange={(event) => update('appointmentAt', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Duration (minutes)</span><input type="number" min="15" step="15" value={form.duration_minutes} onChange={(event) => update('duration_minutes', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
            <label><span className="mb-2 block text-sm font-medium">Status</span><CustomSelect value={form.status} onChange={(value) => update('status', value)} options={[{ value: 'scheduled', label: 'Scheduled' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'no_show', label: 'No show' }]} /></label>
            <label className="sm:col-span-2 lg:col-span-3"><span className="mb-2 block text-sm font-medium">Notes</span><textarea value={form.notes} onChange={(event) => update('notes', event.target.value)} rows="3" className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" /></label>
          </div>
          {selectedService && <p className="mt-4 flex items-center gap-2 text-sm text-primary"><CalendarDays className="h-4 w-4" /> Selected service duration: {selectedService.duration_minutes} minutes</p>}
          <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={reset} className="rounded-xl border border-border px-4 py-2.5 text-sm">Cancel</button>
            <button disabled={saving} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save appointment'}</button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[1080px] text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
            <tr><th className="px-5 py-4">Date and time</th><th className="px-5 py-4">Customer</th><th className="px-5 py-4">Service</th><th className="px-5 py-4">Stylist</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Created</th><th className="px-5 py-4">Updated</th><th className="px-5 py-4">Actions</th></tr>
          </thead>
          <tbody>
            {appointments.map((appointment) => (
              <tr key={appointment.id} className="border-b border-border last:border-0">
                <td className="px-5 py-4"><p className="font-medium">{formatDateTime(appointment.appointment_at)}</p><p className="text-xs text-foreground/50">{appointment.duration_minutes} minutes</p></td>
                <td className="px-5 py-4"><p>{appointment.customers?.name || '—'}</p><p className="text-xs text-foreground/50">{appointment.customers?.phone || '—'}</p></td>
                <td className="px-5 py-4">{appointment.services?.name || 'No service'}</td>
                <td className="px-5 py-4">{appointment.stylists?.name || 'Not assigned'}</td>
                <td className="px-5 py-4"><span className="rounded-full bg-primary/10 px-3 py-1 text-xs capitalize">{appointment.status.replace('_', ' ')}</span></td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(appointment.created_at)}</td>
                <td className="px-5 py-4 text-xs text-foreground/50">{formatDateTime(appointment.updated_at)}</td>
                <td className="px-5 py-4"><div className="flex gap-2"><button onClick={() => edit(appointment)}><Pencil className="h-4 w-4" /></button><button onClick={() => remove(appointment)} className="text-error"><Trash2 className="h-4 w-4" /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && appointments.length === 0 && <p className="py-12 text-center text-sm text-foreground/50">No appointments found.</p>}
      </div>
    </div>
  );
};

export default AppointmentWindow;
