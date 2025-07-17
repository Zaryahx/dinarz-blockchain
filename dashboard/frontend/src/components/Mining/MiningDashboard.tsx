import { motion } from 'framer-motion';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/store';
import { BoltIcon, FireIcon, CpuChipIcon, BanknotesIcon } from '@heroicons/react/24/outline';
import CountUp from 'react-countup';
import { useEffect, useState } from 'react';
import { updateHashrate, updateDifficulty, updateGPUs, updateEstimatedEarnings } from '@/store/slices/miningSlice';

interface Block {
  id: string;
  height: number;
  timestamp: number;
  reward: number;
}

export default function MiningDashboard() {
  const dispatch = useDispatch();
  const { isActive, hashrate, difficulty, estimatedEarnings, gpus } = useSelector(
    (state: RootState) => state.mining
  );
  const [recentBlocks, setRecentBlocks] = useState<Block[]>([]);
  const [uptime, setUptime] = useState('00:00:00');
  const [startTime, setStartTime] = useState<number | null>(null);
  
  // Fetch mining stats when mining is active
  useEffect(() => {
    if (!isActive) {
      return;
    }
    
    // Set start time when mining begins
    if (!startTime) {
      setStartTime(Date.now());
    }
    
    // Update uptime every second
    const uptimeInterval = setInterval(() => {
      if (startTime) {
        const seconds = Math.floor((Date.now() - startTime) / 1000);
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        setUptime(
          `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
        );
      }
    }, 1000);
    
    // Fetch mining stats every 5 seconds
    const fetchInterval = setInterval(async () => {
      try {
        // Handle environment variables or use default API URL
        const apiUrl = (import.meta as any).env?.VITE_API_URL || 'http://localhost:8336';
        const response = await fetch(`${apiUrl}/api/mining/stats`);
        
        if (response.ok) {
          const data = await response.json();
          dispatch(updateHashrate(data.hashrate || '0'));
          dispatch(updateDifficulty(data.difficulty || 0));
          dispatch(updateGPUs(data.gpus || []));
          dispatch(updateEstimatedEarnings(data.estimatedEarnings || '0'));
          
          if (data.recentBlocks) {
            setRecentBlocks(data.recentBlocks);
          }
        }
      } catch (error) {
        console.error('Failed to fetch mining stats:', error);
      }
    }, 5000);
    
    return () => {
      clearInterval(fetchInterval);
      clearInterval(uptimeInterval);
      if (!isActive) {
        setStartTime(null);
        setUptime('00:00:00');
      }
    };
  }, [isActive, startTime, dispatch]);

  const stats = [
    {
      label: 'Hashrate',
      value: parseFloat(hashrate),
      suffix: ' MH/s',
      icon: BoltIcon,
      color: 'text-yellow-400',
    },
    {
      label: 'Difficulty',
      value: difficulty,
      icon: FireIcon,
      color: 'text-orange-400',
    },
    {
      label: 'Active GPUs',
      value: gpus.length || 0,
      icon: CpuChipIcon,
      color: 'text-blue-400',
    },
    {
      label: 'Daily Earnings',
      value: parseFloat(estimatedEarnings),
      suffix: ' DNZ',
      icon: BanknotesIcon,
      color: 'text-green-400',
    },
  ];

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass-panel p-8 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/10 rounded-full blur-3xl" />
        
        <div className="relative z-10">
          <div className="flex items-center justify-between py-2">
            <span className="text-gold-600 text-sm">Status</span>
            <span className={`font-mono text-sm ${isActive ? 'text-green-400' : 'text-red-400'}`}>
              {isActive ? 'MINING' : 'IDLE'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-gold-600 text-sm">Uptime</span>
            <span className="font-mono text-sm text-gold-400">{uptime}</span>
          </div>
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-orbitron font-bold text-gold-300">
                Mining Status
              </h2>
              <p className="text-gold-600 font-mono text-sm mt-1">
                KawPow Algorithm • GPU Optimized
              </p>
            </div>
            
            <div className={`
              px-6 py-3 rounded-full font-orbitron font-bold text-sm
              ${isActive 
                ? 'bg-green-500/20 text-green-400 shadow-neon-green animate-pulse' 
                : 'bg-red-500/20 text-red-400'
              }
            `}>
              {isActive ? 'MINING ACTIVE' : 'MINING PAUSED'}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            {stats.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <motion.div
                  key={stat.label}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: index * 0.1 }}
                  className="bg-black-400/50 rounded-lg p-6 border border-gold-500/20"
                >
                  <div className="flex items-center justify-between mb-3">
                    <Icon className={`w-8 h-8 ${stat.color}`} />
                    <div className="w-16 h-1 bg-gradient-to-r from-transparent via-gold-500/50 to-transparent" />
                  </div>
                  <p className="text-gold-600 text-sm font-mono mb-1">{stat.label}</p>
                  <p className="text-2xl font-orbitron font-bold text-gold-300">
                    <CountUp
                      end={stat.value}
                      duration={2}
                      separator=","
                      decimals={stat.suffix?.includes('DNZ') ? 2 : 0}
                    />
                    {stat.suffix}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </motion.div>

      <div className="glass-panel p-6">
        <h3 className="text-lg font-orbitron font-bold text-gold-300 mb-4">
          Recent Blocks Found
        </h3>
        <div className="space-y-3">
          {recentBlocks.length > 0 ? (
            recentBlocks.slice(0, 3).map((block, index) => {
              const minutesAgo = Math.floor((Date.now() - block.timestamp) / 60000);
              const timeText = minutesAgo <= 0 ? 'Just now' : 
                               minutesAgo === 1 ? '1 minute ago' : 
                               `${minutesAgo} minutes ago`;
              
              return (
                <motion.div
                  key={block.id}
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center justify-between p-4 bg-black-400/50 rounded-lg border border-gold-500/20"
                >
                  <div>
                    <p className="font-mono text-gold-300">Block #{block.height}</p>
                    <p className="text-sm text-gold-600">{timeText}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-gold-400 font-bold">{block.reward} DNZ</p>
                    <p className="text-xs text-gold-600">Reward</p>
                  </div>
                </motion.div>
              );
            })
          ) : isActive ? (
            <div className="p-4 text-center text-gold-600">
              No blocks found yet. Keep mining!
            </div>
          ) : (
            <div className="p-4 text-center text-gold-600">
              Start mining to find blocks
            </div>
          )}
        </div>
      </div>
    </div>
  );
}