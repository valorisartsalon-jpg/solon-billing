import React from 'react';
import 'chart.js/auto';
import { Line } from 'react-chartjs-2';
import { useTheme } from '../contexts/ThemeContext';

const RevenueChart = ({ labels, values }) => {
  const { theme } = useTheme();

  const chartData = {
    labels: labels || [],
    datasets: [
      {
        label: 'Revenue (₹)',
        data: values || [],
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
        borderWidth: 3,
        tension: 0.4,
        fill: true,
        pointRadius: 4,
        pointHoverRadius: 6
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: theme.mode === 'dark' ? '#1e293b' : '#ffffff',
        titleColor: theme.mode === 'dark' ? '#f8fafc' : '#1e293b',
        bodyColor: theme.mode === 'dark' ? '#f8fafc' : '#1e293b',
        borderColor: theme.mode === 'dark' ? '#334155' : '#e2e8f0',
        borderWidth: 1,
        padding: 8
      }
    },
    scales: {
      x: {
        grid: { color: theme.mode === 'dark' ? '#334155' : '#e2e8f0' },
        ticks: { color: theme.mode === 'dark' ? '#94a3b8' : '#64748b' }
      },
      y: {
        grid: { color: theme.mode === 'dark' ? '#334155' : '#e2e8f0', drawBorder: false },
        ticks: { color: theme.mode === 'dark' ? '#94a3b8' : '#64748b', callback: (v) => `₹${Number(v).toLocaleString('en-IN')}` },
        border: { color: theme.mode === 'dark' ? '#334155' : '#e2e8f0' }
      }
    }
  };

  return (
    <div style={{ height: '300px', width: '100%' }}>
      <Line data={chartData} options={chartOptions} />
    </div>
  );
};

export default RevenueChart;
