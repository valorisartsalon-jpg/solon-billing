import React from 'react';
import 'chart.js/auto';
import { Pie } from 'react-chartjs-2';
import { useTheme } from '../contexts/ThemeContext';

const SubscriptionChart = ({ data }) => {
  const { theme } = useTheme();

  const pieData = {
    labels: (data || []).map((d) => d.label),
    datasets: [
      {
        data: (data || []).map((d) => d.value),
        backgroundColor: (data || []).map((d, i) => d.color || ['#6366f1', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#ef4444'][i % 6]),
        hoverBackgroundColor: (data || []).map((d, i) => d.color || ['#6366f1', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#ef4444'][i % 6]),
        hoverBorderColor: '#ffffff',
        borderWidth: 2
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: { font: { size: 12 } }
      },
      tooltip: {
        backgroundColor: theme.mode === 'dark' ? '#1e293b' : '#ffffff',
        titleColor: theme.mode === 'dark' ? '#f8fafc' : '#1e293b',
        bodyColor: theme.mode === 'dark' ? '#f8fafc' : '#1e293b',
        borderColor: theme.mode === 'dark' ? '#334155' : '#e2e8f0',
        borderWidth: 1,
        padding: 8
      }
    }
  };

  return (
    <div style={{ height: '300px', width: '100%' }}>
      <Pie data={pieData} options={chartOptions} />
    </div>
  );
};

export default SubscriptionChart;
