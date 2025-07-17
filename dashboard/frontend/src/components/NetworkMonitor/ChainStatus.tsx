import { motion } from 'framer-motion';
import { CpuChipIcon, CubeIcon } from '@heroicons/react/24/outline';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface ChainStatusProps {
  chain: 'pow' | 'pos';
  data: any;
}

export default function ChainStatus({ chain, data }: ChainStatusProps) {
  const isPOW = chain === 'pow';
  const Icon = isPOW ? CpuChipIcon : CubeIcon;
  
  const chartData = {
    labels: Array.from({ length: 20 }, (_, i) => i.toString()),
    datasets: [
      {
        label: 'Block Time',
        data: Array.from({ length: 20 }, () => Math.random() * (isPOW ? 120 : 3) + (isPOW ? 100 : 2)),
        borderColor: '#FFD700',
        backgroundColor: 'rgba(255, 215, 0, 0.1)',
        tension: 0.4,
        fill: true,
      },
    ],
  };

  const chartOptions = {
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
      },
    },
    scales: {
      x: {
        display: false,
      },
      y: {
        display: false,
      },
    },
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      className="glass-panel p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className={`p-3 rounded-lg bg-gold-500/20 ${isPOW ? 'animate-pulse' : 'animate-spin-slow'}`}>
            <Icon className="w-6 h-6 text-gold-400" />
          </div>
          <div>
            <h3 className="text-xl font-orbitron font-bold text-gold-300">
              {isPOW ? 'PROOF OF WORK' : 'PROOF OF STAKE'}
            </h3>
            <p className="text-sm text-gold-600 font-mono">
              {isPOW ? 'GPU Mining Chain' : 'Validator Chain'}
            </p>
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-mono ${
          data ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
        }`}>
          {data ? 'ACTIVE' : 'OFFLINE'}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-black-400/50 rounded-lg p-4">
          <p className="text-gold-600 text-sm font-mono mb-1">Block Height</p>
          <p className="text-2xl font-orbitron font-bold text-gold-300">
            {data?.height || 0}
          </p>
        </div>
        <div className="bg-black-400/50 rounded-lg p-4">
          <p className="text-gold-600 text-sm font-mono mb-1">
            {isPOW ? 'Difficulty' : 'Validators'}
          </p>
          <p className="text-2xl font-orbitron font-bold text-gold-300">
            {isPOW ? (data?.difficulty || 0) : (data?.validators || 0)}
          </p>
        </div>
      </div>

      <div className="h-32">
        <Line data={chartData} options={chartOptions} />
      </div>

      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-gold-600 font-mono">
          Target: {isPOW ? '2 min' : '3 sec'}
        </span>
        <span className="text-gold-600 font-mono">
          Reward: {isPOW ? '800 DNZ' : '200 DNZ'}
        </span>
      </div>
    </motion.div>
  );
}