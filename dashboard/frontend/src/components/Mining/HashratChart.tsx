import { motion } from 'framer-motion';
import { Line } from 'react-chartjs-2';
import { useEffect, useState } from 'react';

export default function HashratChart() {
  const [chartData, setChartData] = useState({
    labels: [] as string[],
    datasets: [
      {
        label: 'Hashrate (MH/s)',
        data: [] as number[],
        borderColor: '#FFD700',
        backgroundColor: 'rgba(255, 215, 0, 0.1)',
        tension: 0.4,
        fill: true,
      },
    ],
  });

  useEffect(() => {
    const generateData = () => {
      const now = new Date();
      const labels = [];
      const data = [];
      
      for (let i = 23; i >= 0; i--) {
        const time = new Date(now.getTime() - i * 60 * 60 * 1000);
        labels.push(time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
        data.push(400 + Math.random() * 100);
      }
      
      setChartData({
        labels,
        datasets: [{
          label: 'Hashrate (MH/s)',
          data,
          borderColor: '#FFD700',
          backgroundColor: 'rgba(255, 215, 0, 0.1)',
          tension: 0.4,
          fill: true,
        }],
      });
    };

    generateData();
    const interval = setInterval(generateData, 60000);
    return () => clearInterval(interval);
  }, []);

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#FFD700',
        bodyColor: '#FFD700',
        borderColor: '#FFD700',
        borderWidth: 1,
        callbacks: {
          label: (context: any) => `${context.parsed.y.toFixed(2)} MH/s`,
        },
      },
    },
    scales: {
      x: {
        grid: {
          color: 'rgba(255, 215, 0, 0.1)',
        },
        ticks: {
          color: '#FFD700',
          font: {
            family: 'Space Mono, monospace',
          },
        },
      },
      y: {
        grid: {
          color: 'rgba(255, 215, 0, 0.1)',
        },
        ticks: {
          color: '#FFD700',
          font: {
            family: 'Space Mono, monospace',
          },
        },
      },
    },
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-panel p-6"
    >
      <h3 className="text-2xl font-orbitron font-bold text-gold-300 mb-6">
        24-Hour Hashrate History
      </h3>
      
      <div className="h-64">
        <Line data={chartData} options={options} />
      </div>
      
      <div className="mt-6 grid grid-cols-3 gap-4">
        <div className="text-center">
          <p className="text-gold-600 text-sm font-mono">Average</p>
          <p className="text-xl font-orbitron font-bold text-gold-300">445.2 MH/s</p>
        </div>
        <div className="text-center">
          <p className="text-gold-600 text-sm font-mono">Peak</p>
          <p className="text-xl font-orbitron font-bold text-gold-300">498.7 MH/s</p>
        </div>
        <div className="text-center">
          <p className="text-gold-600 text-sm font-mono">Efficiency</p>
          <p className="text-xl font-orbitron font-bold text-gold-300">98.5%</p>
        </div>
      </div>
    </motion.div>
  );
}