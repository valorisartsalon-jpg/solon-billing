import React, { useEffect, useMemo, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { downloadExcel, formatINR, getErrorMessage, scrollToTop, toLocalInputValue } from '../utils/salon';

const statusOptions = [
  { value: 'present', label: 'Present' },
  { value: 'half_day', label: 'Half day' },
  { value: 'absent', label: 'Absent' },
  { value: 'weekly_off', label: 'Weekly off' },
  { value: 'hourly_permission', label: 'Hourly permission' }
];

const toDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const paidUnitsFor = (record) => {
  if (!record) return 0;
  if (record.status === 'present') return 1;
  if (record.status === 'half_day') return 0.5;
  if (record.status === 'hourly_permission') {
    return Math.max(0.5, 1 - (Number(record.permission_minutes || 0) / 480));
  }
  return 0;
};

const Attendance = ({ session }) => {
  const userId = session.user.id;
  const today = toLocalInputValue(new Date()).slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(today);
  const [rangePreset, setRangePreset] = useState('month');
  const [rangeStart, setRangeStart] = useState(today.slice(0, 7) + '-01');
  const [rangeEnd, setRangeEnd] = useState(() => {
    const date = new Date(toLocalInputValue(new Date()).slice(0, 10) + 'T12:00');
    return toDateValue(new Date(date.getFullYear(), date.getMonth() + 1, 0));
  });
  const [stylists, setStylists] = useState([]);
  const [records, setRecords] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const applyPreset = (preset) => {
    setRangePreset(preset);
    const date = new Date(`${selectedDate}T12:00:00`);

    if (preset === 'day') {
      const value = toDateValue(date);
      setRangeStart(value);
      setRangeEnd(value);
      return;
    }

    if (preset === 'week') {
      const start = new Date(date);
      start.setDate(date.getDate() - date.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      setRangeStart(toDateValue(start));
      setRangeEnd(toDateValue(end));
      return;
    }

    if (preset === 'month') {
      setRangeStart(toDateValue(new Date(date.getFullYear(), date.getMonth(), 1)));
      setRangeEnd(toDateValue(new Date(date.getFullYear(), date.getMonth() + 1, 0)));
    }
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [stylistResult, attendanceResult] = await Promise.all([
        supabase
          .from('stylists')
          .select('*')
          .eq('user_id', userId)
          .eq('status', 'active')
          .order('name'),
        supabase
          .from('stylist_attendance')
          .select('*')
          .eq('user_id', userId)
          .gte('attendance_date', rangeStart)
          .lte('attendance_date', rangeEnd)
          .order('attendance_date')
      ]);
      if (stylistResult.error) throw stylistResult.error;
      if (attendanceResult.error) throw attendanceResult.error;

      setStylists(stylistResult.data || []);
      setRecords(attendanceResult.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load attendance.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [userId, rangeStart, rangeEnd]);

  useEffect(() => {
    if (rangePreset !== 'custom') applyPreset(rangePreset);
  }, [selectedDate]);

  useEffect(() => {
    if (!stylists.length) return;
    const nextDrafts = {};
    stylists.forEach((stylist) => {
      const existing = records.find((record) =>
        record.stylist_id === stylist.id && record.attendance_date === selectedDate
      );
      nextDrafts[stylist.id] = existing || {
        stylist_id: stylist.id,
        attendance_date: selectedDate,
        status: 'present',
        check_in: '',
        check_out: '',
        permission_minutes: 0,
        notes: ''
      };
    });
    setDrafts(nextDrafts);
  }, [stylists, records, selectedDate]);

  const updateDraft = (stylistId, key, value) => {
    setDrafts((current) => ({
      ...current,
      [stylistId]: {
        ...current[stylistId],
        [key]: value
      }
    }));
  };

  const saveAttendance = async (stylistId) => {
    setSavingId(stylistId);
    setError('');
    setNotice('');
    try {
      const draft = drafts[stylistId];
      const payload = {
        user_id: userId,
        stylist_id: stylistId,
        attendance_date: selectedDate,
        status: draft.status,
        check_in: draft.check_in || null,
        check_out: draft.check_out || null,
        permission_minutes: draft.status === 'hourly_permission'
          ? Math.max(0, Number(draft.permission_minutes || 0))
          : 0,
        notes: draft.notes?.trim() || null
      };
      const { error: saveError } = await supabase
        .from('stylist_attendance')
        .upsert(payload, { onConflict: 'user_id,stylist_id,attendance_date' });
      if (saveError) throw saveError;
      setNotice('Attendance saved.');
      scrollToTop();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save attendance.'));
    } finally {
      setSavingId('');
    }
  };

  const monthlyRows = useMemo(() => {
    return stylists.map((stylist) => {
      const stylistRecords = records.filter((record) => record.stylist_id === stylist.id);
      const counts = stylistRecords.reduce((result, record) => {
        result[record.status] = (result[record.status] || 0) + 1;
        return result;
      }, {});
      const paidUnits = stylistRecords.reduce(
        (sum, record) => sum + paidUnitsFor(record),
        0
      );
      const permissionMinutes = stylistRecords.reduce(
        (sum, record) => sum + (record.status === 'hourly_permission'
          ? Number(record.permission_minutes || 0)
          : 0),
        0
      );
      const scheduledUnits = stylistRecords
        .filter((record) => record.status !== 'weekly_off')
        .reduce((sum) => sum + 1, 0);
      const monthlySalary = Number(stylist.monthly_salary_cents || 0);
      const salaryEstimate = scheduledUnits
        ? Math.round(monthlySalary * paidUnits / scheduledUnits)
        : 0;

      return {
        stylist,
        present: counts.present || 0,
        halfDay: counts.half_day || 0,
        absent: counts.absent || 0,
        weeklyOff: counts.weekly_off || 0,
        hourlyPermission: counts.hourly_permission || 0,
        permissionMinutes,
        paidUnits,
        salaryEstimate
      };
    });
  }, [stylists, records]);

  const exportRange = () => {
    downloadExcel(
      `stylist-attendance-${rangeStart}-to-${rangeEnd}.xls`,
      monthlyRows.map((row) => ({
        Stylist: row.stylist.name,
        Present: row.present,
        'Half day': row.halfDay,
        Absent: row.absent,
        'Weekly off': row.weeklyOff,
        'Hourly permission days': row.hourlyPermission,
        'Permission minutes': row.permissionMinutes,
        'Paid units': row.paidUnits.toFixed(2),
        'Monthly salary': (Number(row.stylist.monthly_salary_cents || 0) / 100).toFixed(2),
        'Salary estimate': (row.salaryEstimate / 100).toFixed(2)
      }))
    );
  };

  const selectedDateLabel = new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Team attendance</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Stylist Attendance</h2>
          <p className="mt-2 text-sm text-foreground/60">Record daily attendance and review monthly salary estimates.</p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3">
            <span className="text-xs text-foreground/50">From</span>
            <input
              type="date"
              value={rangeStart}
              onChange={(event) => {
                setRangePreset('custom');
                setRangeStart(event.target.value);
                if (event.target.value > rangeEnd) setRangeEnd(event.target.value);
              }}
              className="bg-transparent py-3 text-sm outline-none"
            />
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3">
            <span className="text-xs text-foreground/50">To</span>
            <input
              type="date"
              value={rangeEnd}
              min={rangeStart}
              onChange={(event) => {
                setRangePreset('custom');
                setRangeEnd(event.target.value);
              }}
              className="bg-transparent py-3 text-sm outline-none"
            />
          </label>
          <button
            type="button"
            onClick={exportRange}
            disabled={!monthlyRows.length}
            className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Export
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success">{notice}</p>}

      <div className="mb-6 rounded-2xl border border-border bg-card p-5">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-foreground/50">Daily entry</p>
            <h3 className="mt-1 text-lg font-semibold">{selectedDateLabel}</h3>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(event) => setSelectedDate(event.target.value)}
            className="rounded-xl border border-border bg-background px-4 py-3 text-sm"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
              <tr>
                <th className="px-3 py-3">Stylist</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Check in</th>
                <th className="px-3 py-3">Check out</th>
                <th className="px-3 py-3">Permission</th>
                <th className="px-3 py-3">Notes</th>
                <th className="px-3 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {stylists.map((stylist) => {
                const draft = drafts[stylist.id] || {};
                return (
                  <tr key={stylist.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-3 font-medium">{stylist.name}</td>
                    <td className="px-3 py-3">
                      <select
                        value={draft.status || 'present'}
                        onChange={(event) => updateDraft(stylist.id, 'status', event.target.value)}
                        className="rounded-lg border border-border bg-background px-3 py-2"
                      >
                        {statusOptions.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <input type="time" value={draft.check_in || ''} onChange={(event) => updateDraft(stylist.id, 'check_in', event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2" />
                    </td>
                    <td className="px-3 py-3">
                      <input type="time" value={draft.check_out || ''} onChange={(event) => updateDraft(stylist.id, 'check_out', event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2" />
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        min="0"
                        max="480"
                        value={draft.status === 'hourly_permission' ? (draft.permission_minutes || 0) : 0}
                        disabled={draft.status !== 'hourly_permission'}
                        onChange={(event) => updateDraft(stylist.id, 'permission_minutes', event.target.value)}
                        className="w-24 rounded-lg border border-border bg-background px-3 py-2 disabled:opacity-50"
                        aria-label={`${stylist.name} permission minutes`}
                      />
                      <span className="ml-2 text-xs text-foreground/50">min</span>
                    </td>
                    <td className="px-3 py-3">
                      <input value={draft.notes || ''} onChange={(event) => updateDraft(stylist.id, 'notes', event.target.value)} placeholder="Optional" className="w-44 rounded-lg border border-border bg-background px-3 py-2" />
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => saveAttendance(stylist.id)}
                        disabled={savingId === stylist.id}
                        className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        <Save className="h-4 w-4" />
                        {savingId === stylist.id ? 'Saving...' : 'Save'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && stylists.length === 0 && <p className="py-10 text-center text-sm text-foreground/50">No active stylists found.</p>}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <p className="text-xs uppercase tracking-wider text-foreground/50">Attendance summary</p>
          <h3 className="mt-1 text-lg font-semibold">{rangeStart} to {rangeEnd}</h3>
        </div>
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
            <tr>
              <th className="px-5 py-4">Stylist</th>
              <th className="px-5 py-4">Present</th>
              <th className="px-5 py-4">Half day</th>
              <th className="px-5 py-4">Absent</th>
              <th className="px-5 py-4">Weekly off</th>
              <th className="px-5 py-4">Permission</th>
              <th className="px-5 py-4">Paid units</th>
              <th className="px-5 py-4">Salary estimate</th>
            </tr>
          </thead>
          <tbody>
            {monthlyRows.map((row) => (
              <tr key={row.stylist.id} className="border-b border-border last:border-0">
                <td className="px-5 py-4">
                  <p className="font-medium">{row.stylist.name}</p>
                  <p className="text-xs text-foreground/50">Salary {formatINR(row.stylist.monthly_salary_cents)}</p>
                </td>
                <td className="px-5 py-4">{row.present}</td>
                <td className="px-5 py-4">{row.halfDay}</td>
                <td className="px-5 py-4">{row.absent}</td>
                <td className="px-5 py-4">{row.weeklyOff}</td>
                <td className="px-5 py-4">
                  <p>{row.hourlyPermission} day(s)</p>
                  <p className="text-xs text-foreground/50">{row.permissionMinutes} minutes</p>
                </td>
                <td className="px-5 py-4 font-semibold">{row.paidUnits.toFixed(2)}</td>
                <td className="px-5 py-4 font-semibold text-primary">{formatINR(row.salaryEstimate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && monthlyRows.length === 0 && <p className="py-10 text-center text-sm text-foreground/50">No attendance data found.</p>}
      </div>
    </div>
  );
};

export default Attendance;
