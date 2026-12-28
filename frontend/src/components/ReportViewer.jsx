import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { FileText, Download, Printer, Calendar, X, Folder, Banknote, AlertCircle, Users } from 'lucide-react';
import { supabase, getSession } from '../supabaseClient';

const ReportViewer = () => {
  const { theme } = useTheme();
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
    end: new Date()
  });

  // Report types available
  const reportTypes = [
    { id: 'revenue', label: 'Revenue Summary', icon: FileText, color: '#6366f1' },
    { id: 'subscriptions', label: 'Subscription Analysis', icon: Folder, color: '#8b5cf6' },
    { id: 'payments', label: 'Payment History', icon: Banknote, color: '#10b981' },
    { id: 'churn', label: 'Churn Analysis', icon: AlertCircle, color: '#ef4444' },
    { id: 'customers', label: 'Customer Analytics', icon: Users, color: '#3b82f6' }
  ];

  // Fetch reports from backend
  const fetchReports = async () => {
    setIsLoading(true);
    try {
      const { data: { session} } = await supabase.auth.getSession();
      if (!session) return;

      // In production, fetch from actual API
      // const data = await fetch(`/api/reports?start=${dateRange.start}&end=${dateRange.end}&type=${reportType.id}`, {
      //   headers: { Authorization: `Bearer ${session.access_token}` }
      // });
      // setReports(data);

      // Mock data for now
      setReports([
        {
          id: 'revenue-q4',
          type: 'revenue',
          title: 'Q4 Revenue Summary',
          generated: '2024-01-15',
          data: {
            totalRevenue: '₹1,02,45,832',
            growth: '+12.3%',
            period: 'Oct 2024 - Dec 2024',
            breakdown: [
              { label: 'Monthly Recurring', value: '₹34,28,745', percentage: '33%' },
              { label: 'One-time Payments', value: '₹21,56,420', percentage: '21%' },
              { label: 'Setup Fees', value: '₹8,92,500', percentage: '9%' },
              { label: 'Overdue Collections', value: '₹36,68,172', percentage: '37%' }
            ]
          }
        },
        {
          id: 'subscriptions-q4',
          type: 'subscriptions',
          title: 'Subscription Analysis',
          generated: '2024-01-15',
          data: {
            totalSubs: '842',
            active: '710',
            trial: '127',
            cancelled: '23',
            growth: '+5.2%',
            byPlan: [
              { label: 'Basic', value: '245', color: '#3b82f6' },
              { label: 'Pro', value: '312', color: '#8b5cf6' },
              { label: 'Enterprise', value: '85', color: '#ec4899' }
            ]
          }
        }
      ]);
    } catch (err) {
      console.error('Failed to fetch reports:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Generate report
  const generateReport = async (reportId) => {
    setIsLoading(true);
    try {
      // In production, call API to generate PDF/CSV
      // const result = await fetch(`/api/reports/${reportId}/generate`, {
      //   method: 'POST',
      //   headers: { Authorization: `Bearer ${session.access_token}` }
      // });
      // setSelectedReport(result.data);

      // Mock: simulate report generation
      setSelectedReport({
        id: reportId,
        type: reportId,
        format: 'pdf',
        downloadUrl: `#`,
        generatedAt: new Date().toISOString()
      });
    } catch (err) {
      console.error('Failed to generate report:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Download report
  const downloadReport = (report) => {
    // Trigger download or open in new tab
    window.open(report.downloadUrl, '_blank');
  };

  // Format date range for display
  const formatDateRange = (start, end) => {
    const options = { year: 'numeric', month: 'short' };
    return `${start.toLocaleDateString('en-IN', options)} - ${end.toLocaleDateString('en-IN', options)}`;
  };

  useEffect(() => {
    fetchReports();
  }, []);

  if (isLoading && reports.length === 0) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <svg className="w-12 h-12 mx-auto mb-4 animate-spin" viewBox="0 0 24 24">
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0c0-4.4 -3.6-8-8-8"
          />
        </svg>
        <p className="text-foreground/60 mt-4">Generating reports...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6 md:p-8">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="border-b pb-4 mb-6" style={{ background: theme.mode === 'dark' ? '#1f2937' : '#f8fafc' }}>
          <h2 className="text-2xl font-bold">Report Generator</h2>
          <p className="text-foreground/60 mt-1">Generate comprehensive billing reports</p>
        </div>

        {/* Report Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          {/* Report Type */}
          <div>
            <label className="block text-sm text-foreground/60 mb-2">Report Type</label>
            <div className="space-y-2">
              {reportTypes.map((rt) => (
                <label key={rt.id} className={`flex items-center gap-2 px-3 py-1 rounded-md text-sm ${
                  selectedReport?.type === rt.id ? 'bg-primary/10 text-primary' : 'text-foreground/60 hover:bg-primary/5 transition-colors'}
                `}>
                  <rt.icon className="w-4 h-4" />
                  <span>{rt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Date Range */}
          <div>
            <label className="block text-sm text-foreground/60 mb-2">Period</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40 text-xs">From</span>
              <input
                type="date"
                onChange={(e) =>
                  setDateRange((prev) => ({
                    ...prev,
                    start: new Date(e.target.value)
                  }))}
                value={
                  dateRange.start.toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                  })
                }
                className="pr-8 pl-3 border rounded-md w-full py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40 text-xs">To</span>
              <input
                type="date"
                onChange={(e) =>
                  setDateRange((prev) => ({
                    ...prev,
                    end: new Date(e.target.value)
                  }))}
                value={
                  dateRange.end.toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                  })
                }
                className="pr-8 pl-3 border rounded-md w-full py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {/* Generate Button */}
          <div className="flex items-end">
            <button
              onClick={() => generateReport(selectedReport?.type || 'revenue')}
              className="btn-primary px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors"
              disabled={isLoading}
            >
              {isLoading ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
        </div>

        {/* Available Reports Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {reportTypes.map((rt) => (
            <div
              key={rt.id}
              className={`p-6 rounded-xl border border-border bg-card hover:shadow-sm transition-all duration-200 ${selectedReport?.type === rt.id ? 'border-primary' : ''}`}
              style={{
                background: theme.mode === 'dark' ? '#1e293b' : '#ffffff',
                borderColor: theme.mode === 'dark' ? '#374151' : '#e2e8f0'
              }}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-bg flex items-center justify-center" style={{ background: rt.color }}>
                  <rt.icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-lg">{rt.label}</h3>
                  <p className="text-sm text-foreground/60 mt-1">
                    Detailed {rt.label.toLowerCase()} with charts and analytics
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedReport({ type: rt.id }) }
                className="mt-3 text-xs text-primary hover:underline transition-colors"
              >
                View Sample
              </button>
            </div>
          ))}
        </div>

        {/* Selected Report Preview */}
        {selectedReport && (
          <div className="p-6 rounded-xl border border-border bg-card" style={{
            background: theme.mode === 'dark' ? '#1e293b' : '#ffffff',
            borderColor: theme.mode === 'dark' ? '#374151' : '#e2e8f0'
          }}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-medium">
                {selectedReport.title || 'Report Preview'}
              </h3>
              <button
                onClick={() => setSelectedReport(null)}
                className="text-foreground/60 hover:text-primary transition-colors"
                aria-label="Close report"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="prose max-w-none">
              <h4 className="text-xl font-bold mb-4">{selectedReport.title || 'Report'}</h4>

              {/* Report metadata */}
              <div className="grid grid-cols-2 gap-4 text-sm text-foreground/60 mb-6">
                <div>
                  <p>Report Type: {selectedReport.type || 'Select a type'}</p>
                  <p>Generated: {selectedReport.generatedAt ? new Date(selectedReport.generatedAt).toLocaleString() : 'Pending'}</p>
                </div>
                <div>
                  <p>Format: {selectedReport.format || 'PDF'}</p>
                  <p>Period: {formatDateRange(dateRange.start, dateRange.end)}</p>
                </div>
              </div>

              {/* Report data summary */}
              {selectedReport.data && (
                <div className="space-y-4">
                  {/* Revenue Summary */}
                  {selectedReport.type === 'revenue' && (
                    <div>
                      <h5 className="text-sm font-medium text-foreground/60 mb-2">Revenue Overview</h5>
                      <p>{selectedReport.data.totalRevenue}</p>
                      <p className="text-primary">{selectedReport.data.growth}</p>
                    </div>
                  )}

                  {/* Subscription Summary */}
                  {selectedReport.type === 'subscriptions' && (
                    <div>
                      <h5 className="text-sm font-medium text-foreground/60 mb-2">Subscription Summary</h5>
                      <p>Total Subscriptions: {selectedReport.data.totalSubs}</p>
                      <p>Active: {selectedReport.data.active}</p>
                      <p>Growth: {selectedReport.data.growth}</p>
                    </div>
                  )}

                  {/* Payment History */}
                  {selectedReport.type === 'payments' && (
                    <div>
                      <h5 className="text-sm font-medium text-foreground/60 mb-2">Payment Summary</h5>
                      <p>Total Transactions: {selectedReport.data?.totalTransactions || 'View report for details'}</p>
                      <p>Success Rate: {selectedReport.data?.successRate || 'View report for details'}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Action buttons */}
              <div className="mt-6 pt-6 border-t" style={{ borderColor: theme.mode === 'dark' ? '#374151' : '#e2e8f0' }}>
                <button
                  onClick={() => downloadReport({ downloadUrl: '#', format: 'pdf' }) }
                  className="btn-secondary me-3">
                  Download PDF
                </button>
                <button
                  onClick={() => downloadReport({ downloadUrl: '#', format: 'csv' }) }
                  className="btn-secondary">
                  Download CSV
                </button>
                <button
                  onClick={() => window.print()}
                  className="btn-ghost ml-3">
                  Print
                </button>
              </div>
            </div>
          </div>
        )}

        {/* No report selected state */}
        {!selectedReport && reports.length > 0 ? (
          <p className="text-foreground/60 text-center py-12">
            Select a report type from the filters above to generate a report
          </p>
        ) : (
          <p className="text-foreground/60 text-center py-12">
            No reports available. Configure your Supabase database to enable reporting.
          </p>
        )}

      </div>
    </div>
  );
};

export default ReportViewer;