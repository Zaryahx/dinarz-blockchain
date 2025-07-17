import { motion } from 'framer-motion';
import { useState } from 'react';
import MiningDashboard from '@/components/Mining/MiningDashboard';
import GPUMonitor from '@/components/Mining/GPUMonitor';
import MiningControl from '@/components/Mining/MiningControl';
import HashratChart from '@/components/Mining/HashratChart';

export default function Mining() {
  const [activeTab, setActiveTab] = useState('dashboard');

  const tabs = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'gpus', label: 'GPU Farm' },
    { id: 'performance', label: 'Performance' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-8"
    >
      <div>
        <h1 className="text-4xl font-orbitron font-bold neon-text mb-2">
          GPU MINING CENTER
        </h1>
        <p className="text-gold-600 font-mono">
          KawPow algorithm optimized for maximum efficiency
        </p>
      </div>

      <div className="flex space-x-1 p-1 bg-black-400/50 rounded-lg w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`
              px-6 py-2 rounded-md font-rajdhani font-medium transition-all duration-300
              ${activeTab === tab.id
                ? 'bg-gold-500/20 text-gold-300 shadow-neon-gold'
                : 'text-gold-600 hover:text-gold-400 hover:bg-gold-500/10'
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          {activeTab === 'dashboard' && <MiningDashboard />}
          {activeTab === 'gpus' && <GPUMonitor />}
          {activeTab === 'performance' && <HashratChart />}
          {activeTab === 'settings' && <MiningControl />}
        </div>
        
        <div className="space-y-6">
          <MiningControl compact />
        </div>
      </div>
    </motion.div>
  );
}